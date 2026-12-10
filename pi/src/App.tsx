import { useEffect, useState } from "react";
import {
  usePluginMessage,
  useSendToPlugin,
  useSettings,
  useStreamDeck
} from "@mikanseilaboratory/streamdeck-pi-client";
import { DEFAULTS, FIELDS, type Field, type Settings } from "./fields";

const PREFIX = "dev.mikanseilaboratory.roland.v160hd.";

type EndpointInfo = { host: string; password: string; status: string };

type Payload = {
  status?: string;
  tested?: boolean;
  endpoints?: EndpointInfo[];
};

const endpointValue = (endpoint: EndpointInfo) => `${endpoint.host}\t${endpoint.password || "0000"}`;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="row">
      <label>{label}</label>
      <div className="control">{children}</div>
    </div>
  );
}

function Control({
  field,
  value,
  onChange
}: {
  field: Field;
  value: string;
  onChange: (next: string) => void;
}) {
  if (field.kind === "checkbox") {
    return (
      <input type="checkbox" checked={value === "true"} onChange={(event) => onChange(String(event.target.checked))} />
    );
  }
  if (field.kind === "select") {
    return (
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {(field.options ?? []).map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      type={field.kind === "number" ? "number" : "text"}
      value={value}
      placeholder={field.placeholder}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function App() {
  const deck = useStreamDeck();
  const action = useSettings<Settings & { tally_check?: string }>({ ...DEFAULTS, tally_check: "pgm" } as never);
  const send = useSendToPlugin();
  const [status, setStatus] = useState("Not connected");
  const [endpoints, setEndpoints] = useState<EndpointInfo[]>([]);
  const [hostDraft, setHostDraft] = useState("");
  const [passwordDraft, setPasswordDraft] = useState("0000");

  const short = (deck.actionInfo?.action ?? "").replace(PREFIX, "");
  const settings = action.settings as Record<string, string>;

  const write = (patch: Record<string, string>) =>
    action.setSettings((previous) => ({ ...previous, ...patch }) as never);

  useEffect(() => {
    send({ property_inspector: "propertyInspectorConnected" });
  }, [send]);

  useEffect(() => {
    setHostDraft(settings.host ?? "");
    setPasswordDraft(settings.password || "0000");
  }, [settings.host, settings.password]);

  usePluginMessage((payload: Payload) => {
    if (payload.status) setStatus(payload.status);
    if (payload.endpoints) setEndpoints(payload.endpoints);
    if (payload.tested === true) {
      write({ host: hostDraft.trim(), password: passwordDraft || "0000", connection_verified: "true" });
    }
  });

  const manual = settings.connection_mode !== "saved";
  const visible = FIELDS.filter((field) => field.actions.includes(short));
  const options: [string, string][] = [
    ["manual", "Enter IP"],
    ...endpoints.map((endpoint): [string, string] => [endpointValue(endpoint), `${endpoint.host} · ${endpoint.status}`])
  ];
  const current = settings.connection_mode === "saved" ? `${settings.host}\t${settings.password || "0000"}` : "manual";

  return (
    <div>
      <h1>Roland V-160HD</h1>

      <Row label="Connection">
        <select
          value={options.some(([value]) => value === current) ? current : "manual"}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "manual") {
              write({ connection_mode: "manual" });
              return;
            }
            const [host, password] = next.split("\t");
            setHostDraft(host);
            setPasswordDraft(password || "0000");
            write({ connection_mode: "saved", host, password: password || "0000", connection_verified: "true" });
          }}
        >
          {options.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Row>

      <Row label="Status">
        <span className="status">{status}</span>
      </Row>

      {manual && (
        <>
          <Row label="Host">
            <input
              value={hostDraft}
              placeholder="192.168.2.254"
              onChange={(event) => {
                setHostDraft(event.target.value);
                write({ connection_mode: "manual", connection_verified: "false" });
              }}
            />
          </Row>
          <Row label="Network password">
            <input
              value={passwordDraft}
              onChange={(event) => {
                setPasswordDraft(event.target.value);
                write({ connection_mode: "manual", connection_verified: "false" });
              }}
            />
          </Row>
          <Row label="">
            <button
              type="button"
              onClick={() => {
                setStatus("Testing…");
                write({ host: hostDraft.trim(), password: passwordDraft || "0000", connection_verified: "false" });
                send({ command: "test_connection", host: hostDraft.trim(), password: passwordDraft || "0000" });
              }}
            >
              Test connection
            </button>
          </Row>
        </>
      )}

      {visible.map((field) => (
        <Row key={field.key} label={field.label}>
          <Control
            field={field}
            value={settings[field.key] ?? ""}
            onChange={(next) => write({ [field.key]: next })}
          />
        </Row>
      ))}

      <p className="hint">Settings save as you change them.</p>
    </div>
  );
}