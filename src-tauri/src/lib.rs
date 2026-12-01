#[tauri::command]
async fn list_endpoints() -> Result<Vec<port_inspector::Endpoint>, String> {
    tauri::async_runtime::spawn_blocking(port_inspector::list_endpoints)
        .await
        .map_err(|error| format!("Could not finish reading local sockets: {error}"))?
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![list_endpoints])
        .run(tauri::generate_context!())
        .expect("could not start Port Manager");
}
