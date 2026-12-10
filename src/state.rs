//! Plugin state: the V-160HD pool, the keys on the deck, and the open inspectors.

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use roland_rs::devices::v160hd::TallyState;
use streamdeck_plugin::{async_trait, CommandSender, PluginService, Target};
use tokio::sync::mpsc;
use tokio::sync::oneshot;

use crate::actions::{build_job, DeviceJob, Gesture, SELECT_PGM, SELECT_PST};
use crate::pool::{ConnectionStatus, EndpointKey, Pool, Work};
use crate::settings::{ActionSettings, EndpointInfo, PiMessage, PiOut};
use crate::tally::{image_data_uri, TallyBinding, TallyLight};

/// Official `0C00xx` tally map: HDMI 00–07, SDI 08–0F, Still 10–1F, Input 20–33.
const TALLY_SLOTS: usize = 0x34;

type StatusEvent = (EndpointKey, ConnectionStatus);
type IdleEvent = (EndpointKey, u64);
type TallyEvent = (EndpointKey, Vec<(u8, TallyState)>);

#[derive(Clone)]
struct KeyWatch {
    endpoint: Option<EndpointKey>,
    binding: TallyBinding,
}

struct Inner {
    pool: Mutex<Pool>,
    open_pi: Mutex<HashMap<String, String>>,
    watches: Mutex<HashMap<String, KeyWatch>>,
    tally_states: Mutex<HashMap<EndpointKey, [TallyState; TALLY_SLOTS]>>,
    last_light: Mutex<HashMap<String, Option<TallyLight>>>,
    sender: Mutex<Option<CommandSender>>,
    status_rx: Mutex<Option<mpsc::UnboundedReceiver<StatusEvent>>>,
    idle_rx: Mutex<Option<mpsc::UnboundedReceiver<IdleEvent>>>,
    tally_rx: Mutex<Option<mpsc::UnboundedReceiver<TallyEvent>>>,
    log_rx: Mutex<Option<mpsc::UnboundedReceiver<String>>>,
}

/// Shared plugin state handed to every action.
#[derive(Clone)]
pub struct AppState {
    inner: Arc<Inner>,
}

impl Default for AppState {
    fn default() -> Self {
        let (status_tx, status_rx) = mpsc::unbounded_channel();
        let (idle_tx, idle_rx) = mpsc::unbounded_channel();
        let (tally_tx, tally_rx) = mpsc::unbounded_channel();
        let (log_tx, log_rx) = mpsc::unbounded_channel();
        Self {
            inner: Arc::new(Inner {
                pool: Mutex::new(Pool::new(status_tx, idle_tx, tally_tx, log_tx)),
                open_pi: Mutex::new(HashMap::new()),
                watches: Mutex::new(HashMap::new()),
                tally_states: Mutex::new(HashMap::new()),
                last_light: Mutex::new(HashMap::new()),
                sender: Mutex::new(None),
                status_rx: Mutex::new(Some(status_rx)),
                idle_rx: Mutex::new(Some(idle_rx)),
                tally_rx: Mutex::new(Some(tally_rx)),
                log_rx: Mutex::new(Some(log_rx)),
            }),
        }
    }
}

#[async_trait]
impl PluginService for AppState {
    async fn start(&self, sender: CommandSender) -> streamdeck_plugin::Result<()> {
        *self.inner.sender.lock().unwrap() = Some(sender);
        let state = self.clone();
        tokio::spawn(async move { state.pump().await });
        Ok(())
    }
}

impl AppState {
    fn out(&self) -> Option<CommandSender> {
        self.inner.sender.lock().unwrap().clone()
    }

    /// Drains the pool events the old `select!` loop used to handle.
    async fn pump(&self) {
        let status_rx = self.inner.status_rx.lock().unwrap().take();
        let idle_rx = self.inner.idle_rx.lock().unwrap().take();
        let tally_rx = self.inner.tally_rx.lock().unwrap().take();
        let log_rx = self.inner.log_rx.lock().unwrap().take();
        let (Some(mut status_rx), Some(mut idle_rx), Some(mut tally_rx), Some(mut log_rx)) =
            (status_rx, idle_rx, tally_rx, log_rx)
        else {
            return;
        };
        loop {
            tokio::select! {
                status = status_rx.recv() => {
                    let Some((key, status)) = status else { break };
                    self.on_status(key, status);
                }
                idle = idle_rx.recv() => {
                    let Some((key, generation)) = idle else { break };
                    self.inner.pool.lock().unwrap().apply_idle(key, generation);
                }
                tally = tally_rx.recv() => {
                    let Some((key, updates)) = tally else { break };
                    self.on_tally(key, updates);
                }
                log = log_rx.recv() => {
                    let Some(message) = log else { break };
                    self.log(&message);
                }
            }
        }
    }

    pub fn log(&self, message: &str) {
        crate::plugin_log::write_line(message);
        if let Some(sender) = self.out() {
            let _ = sender.log_message(&format!("[v160hd] {message}"));
        }
    }

    pub fn watch_key(&self, action: &str, context: &str, settings: &ActionSettings) {
        let endpoint = EndpointKey::from_settings(settings);
        let binding = TallyBinding::from_action(action, settings);
        if settings.should_connect() {
            let mut pool = self.inner.pool.lock().unwrap();
            pool.pin(context, endpoint.clone());
        }
        self.inner
            .watches
            .lock()
            .unwrap()
            .insert(context.to_string(), KeyWatch { endpoint, binding });
        self.refresh_tally_image(context);
    }

    pub fn unwatch_key(&self, context: &str) {
        self.inner.watches.lock().unwrap().remove(context);
        self.inner.last_light.lock().unwrap().remove(context);
        self.inner.pool.lock().unwrap().unpin(context);
    }

    pub fn pi_opened(&self, action: &str, context: &str) {
        self.inner
            .open_pi
            .lock()
            .unwrap()
            .insert(context.to_string(), action.to_string());
        let known = self
            .inner
            .pool
            .lock()
            .unwrap()
            .status_for_context(context)
            .is_some();
        if !known {
            if let Some(sender) = self.out() {
                let _ = sender.get_settings(context, None);
            }
        }
        self.push_status(context);
    }

    pub fn pi_closed(&self, context: &str) {
        self.inner.open_pi.lock().unwrap().remove(context);
    }

    pub fn on_pi_message(&self, action: &str, context: &str, payload: PiMessage) {
        if payload.property_inspector.as_deref() == Some("propertyInspectorConnected") {
            self.inner
                .open_pi
                .lock()
                .unwrap()
                .insert(context.to_string(), action.to_string());
            self.push_status(context);
            return;
        }
        if payload.command.as_deref() == Some("test_connection") {
            self.start_ver_test(action, context, payload);
        }
    }

    fn start_ver_test(&self, action: &str, context: &str, payload: PiMessage) {
        let host = payload.host.unwrap_or_default();
        let host = host.trim().to_string();
        let password = payload.password.unwrap_or_else(|| "0000".to_string());
        if host.is_empty() {
            self.push_status_value(context, "Enter a host".to_string());
            return;
        }
        self.log(&format!(
            "test_connection host={host} password_len={}",
            password.len()
        ));
        self.push_status_value(context, "Testing…".to_string());
        // V-160HD allows one TCP client. Never open a second probe socket.
        let key = EndpointKey::new(&host, &password);
        let tx = self.inner.pool.lock().unwrap().sender(&key);
        let state = self.clone();
        let action = action.to_string();
        let context = context.to_string();
        tokio::spawn(async move {
            let (ok, status) = pool_probe(tx).await;
            state.log(&format!(
                "test_connection result host={host} ok={ok} {status}"
            ));
            if ok {
                state.commit_connection(&context, host, password);
            }
            state
                .inner
                .open_pi
                .lock()
                .unwrap()
                .insert(context.clone(), action);
            state.to_pi(&context, &PiOut::test_result(status, ok));
        });
    }

    fn commit_connection(&self, context: &str, host: String, password: String) {
        let key = EndpointKey::new(host, password);
        if let Some(watch) = self.inner.watches.lock().unwrap().get_mut(context) {
            watch.endpoint = Some(key.clone());
        }
        self.inner.pool.lock().unwrap().pin(context, Some(key));
        self.refresh_tally_image(context);
    }

    fn on_tally(&self, key: EndpointKey, updates: Vec<(u8, TallyState)>) {
        {
            let mut states = self.inner.tally_states.lock().unwrap();
            let slot = states
                .entry(key.clone())
                .or_insert([TallyState::Off; TALLY_SLOTS]);
            for (index, state) in updates {
                if let Some(entry) = slot.get_mut(index as usize) {
                    *entry = state;
                }
            }
        }
        let contexts = self.inner.pool.lock().unwrap().contexts_for(&key);
        for context in contexts {
            self.refresh_tally_image(&context);
        }
    }

    fn refresh_tally_image(&self, context: &str) {
        let watch = self.inner.watches.lock().unwrap().get(context).cloned();
        let Some(watch) = watch else {
            return;
        };
        let light = match (
            watch.binding.watches_tally(),
            watch.binding.source,
            watch.endpoint.as_ref(),
        ) {
            (true, Some(index), Some(endpoint)) => self
                .inner
                .tally_states
                .lock()
                .unwrap()
                .get(endpoint)
                .and_then(|states| states.get(index as usize).copied())
                .and_then(|state| watch.binding.check.light(state)),
            _ => None,
        };
        {
            let last = self.inner.last_light.lock().unwrap();
            if last.get(context) == Some(&light) {
                return;
            }
        }
        let previous = self
            .inner
            .last_light
            .lock()
            .unwrap()
            .insert(context.to_string(), light);
        let image = match light {
            Some(light) => Some(image_data_uri(light)),
            None if previous.flatten().is_some() => Some(String::new()),
            None => return,
        };
        if let Some(sender) = self.out() {
            let _ = sender.set_image(context, image.as_deref(), Target::HardwareAndSoftware, None);
        }
    }

    fn on_status(&self, key: EndpointKey, status: ConnectionStatus) {
        let contexts = {
            let mut pool = self.inner.pool.lock().unwrap();
            pool.set_status(key.clone(), status.clone());
            pool.contexts_for(&key)
        };
        if matches!(status, ConnectionStatus::Retrying { .. }) {
            self.inner.tally_states.lock().unwrap().remove(&key);
            for context in &contexts {
                self.refresh_tally_image(context);
            }
        }
        for context in contexts {
            self.push_status_value(&context, status.label());
        }
    }

    pub fn push_status(&self, context: &str) {
        let label = self
            .inner
            .pool
            .lock()
            .unwrap()
            .status_for_context(context)
            .map(ConnectionStatus::label)
            .unwrap_or_else(|| "Not connected".to_string());
        self.push_status_value(context, label);
    }

    fn push_status_value(&self, context: &str, label: String) {
        let action = self.inner.open_pi.lock().unwrap().get(context).cloned();
        let Some(action) = action else {
            return;
        };
        let endpoints: Vec<EndpointInfo> = self
            .inner
            .pool
            .lock()
            .unwrap()
            .endpoint_list()
            .into_iter()
            .map(|(key, status)| EndpointInfo {
                host: key.host,
                password: key.password,
                status,
            })
            .collect();
        let _ = action;
        self.to_pi(context, &PiOut::state(label, endpoints));
    }

    pub fn run_action(
        &self,
        action: &str,
        context: &str,
        settings: &ActionSettings,
        gesture: Gesture,
    ) {
        let job = match build_job(action, settings, gesture) {
            Ok(Some(job)) => job,
            Ok(None) => return,
            Err(e) => {
                self.log(&format!("action error {action}: {e}"));
                if gesture == Gesture::Down {
                    self.alert(context);
                }
                return;
            }
        };
        let Some(key) = EndpointKey::from_settings(settings) else {
            if gesture == Gesture::Down {
                self.alert(context);
            }
            return;
        };
        let tx = self.inner.pool.lock().unwrap().sender(&key);
        let state = self.clone();
        let context = context.to_string();
        let show_feedback = gesture == Gesture::Down || matches!(job, DeviceJob::Write(_));
        let skip_ok = action == SELECT_PGM || action == SELECT_PST;
        tokio::spawn(async move {
            let (reply_tx, reply_rx) = oneshot::channel();
            if tx
                .send(Work::Exec {
                    job,
                    reply: reply_tx,
                })
                .is_err()
            {
                if show_feedback {
                    state.alert(&context);
                }
                return;
            }
            match reply_rx.await {
                Ok(Ok(())) => {
                    if show_feedback && gesture_show_ok(gesture) && !skip_ok {
                        state.ok(&context);
                    }
                }
                Ok(Err(e)) => {
                    state.log(&format!("command error: {e}"));
                    if show_feedback {
                        state.alert(&context);
                    }
                }
                Err(_) => {
                    if show_feedback {
                        state.alert(&context);
                    }
                }
            }
        });
    }

    fn ok(&self, context: &str) {
        if let Some(sender) = self.out() {
            let _ = sender.show_ok(context);
        }
    }

    fn alert(&self, context: &str) {
        if let Some(sender) = self.out() {
            let _ = sender.show_alert(context);
        }
    }

    fn to_pi(&self, context: &str, payload: &PiOut) {
        if let Some(sender) = self.out() {
            if let Ok(value) = serde_json::to_value(payload) {
                let _ = sender.send_to_property_inspector(context, &value);
            }
        }
    }
}

fn gesture_show_ok(gesture: Gesture) -> bool {
    gesture == Gesture::Down
}

async fn pool_probe(tx: mpsc::UnboundedSender<Work>) -> (bool, String) {
    let (reply_tx, reply_rx) = oneshot::channel();
    if tx.send(Work::Probe { reply: reply_tx }).is_err() {
        return (false, "Failed (not connected)".to_string());
    }
    match reply_rx.await {
        Ok(Ok(())) => (true, "Connected".to_string()),
        Ok(Err(e)) => {
            crate::plugin_log::write_line(&format!("pool_probe error={e}"));
            (false, format!("Failed ({e})"))
        }
        Err(_) => (false, "Failed (not connected)".to_string()),
    }
}
