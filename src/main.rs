use streamdeck_plugin::Plugin;
use v160hd_plugin::state::AppState;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    v160hd_plugin::force_link();
    Plugin::builder(std::env::args().skip(1))
        .state(AppState::default())
        .add_registered_actions()
        .run()
        .await?;
    Ok(())
}
