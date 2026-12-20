mod research;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(research::LocalResearch::default())
        .invoke_handler(tauri::generate_handler![
            research::research_configured,
            research::ask_research,
            research::ensure_local_research
        ])
        .build(tauri::generate_context!())
        .expect("failed to run CiteScholora")
        .run(|app, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                app.state::<research::LocalResearch>().stop();
            }
        });
}
