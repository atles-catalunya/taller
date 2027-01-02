#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{Emitter, Manager, menu::{MenuBuilder, MenuItem, SubmenuBuilder}};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

// The renderer cannot choose an arbitrary disk path: all writes go through a native Save dialog.
#[tauri::command]
async fn save_json(app: tauri::AppHandle, filename: String, contents: String) -> Result<bool, String> {
    if filename.len() > 180 || !filename.ends_with(".json") ||
        !filename.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.') {
        return Err("Nom de fitxer no vàlid.".into());
    }
    if contents.len() > 32 * 1024 * 1024 || serde_json::from_str::<serde_json::Value>(&contents).is_err() {
        return Err("El fitxer JSON no és vàlid o és massa gran.".into());
    }
    tauri::async_runtime::spawn_blocking(move || -> Result<bool, String> {
        let chosen = app.dialog().file().set_file_name(filename)
            .add_filter("JSON d'Atles", &["json"]).blocking_save_file();
        let Some(chosen) = chosen else { return Ok(false) };
        let path = chosen.into_path().map_err(|e| e.to_string())?;
        if path.extension().and_then(|e| e.to_str()) != Some("json") {
            return Err("Tria un fitxer amb extensió .json.".into());
        }
        std::fs::write(path, contents.as_bytes()).map_err(|e| e.to_string())?;
        Ok(true)
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn open_external(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let parsed = reqwest::Url::parse(&url).map_err(|_| "Enllaç no vàlid".to_string())?;
    if !matches!(parsed.scheme(), "https" | "http") || parsed.host_str().is_none() ||
        !parsed.username().is_empty() || parsed.password().is_some() {
        return Err("Només es poden obrir enllaços web.".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

// Read-only CORS fallback for the public catalogue. No credentials, arbitrary URLs, or redirects.
#[tauri::command]
async fn catalogue_json(path: String) -> Result<String, String> {
    let record_path = path.strip_prefix("/data/taller/").and_then(|s| s.strip_suffix(".json"))
        .is_some_and(|s| s.len() == 20 && s.bytes().all(|c| c.is_ascii_digit()));
    if !record_path && !matches!(path.as_str(), "/iiif/catalogue.json" | "/edificis.json" |
        "/data/edificis-referencies.json" | "/data/editorial.json" | "/data/edificis.json") {
        return Err("Ruta del catàleg no autoritzada.".into());
    }
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(20))
        .build().map_err(|e| e.to_string())?;
    let mut resp = client.get(format!("https://atles.es{path}"))
        .send().await.map_err(|e| e.to_string())?.error_for_status().map_err(|e| e.to_string())?;
    if !resp.status().is_success() {return Err("Resposta del catàleg no vàlida.".into());}
    let mut bytes = Vec::new();
    while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
        if bytes.len() + chunk.len() > 50 * 1024 * 1024 {return Err("Resposta massa gran.".into());}
        bytes.extend_from_slice(&chunk);
    }
    let body = String::from_utf8(bytes).map_err(|e| e.to_string())?;
    serde_json::from_str::<serde_json::Value>(&body).map_err(|_| "Resposta JSON no vàlida.".to_string())?;
    Ok(body)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![save_json, open_external, catalogue_json])
        .setup(|app| {
            let config = &app.config().app.windows[0];
            tauri::webview::WebviewWindowBuilder::from_config(app, config)?
                .on_navigation(|url| url.scheme() == "tauri" && url.host_str() == Some("localhost")
                    || (matches!(url.scheme(), "http" | "https") && url.host_str() == Some("tauri.localhost")))
                .on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny)
                .build()?;
            let open = MenuItem::with_id(app, "open-record", "Obre una fitxa…", true, Some("CmdOrCtrl+O"))?;
            let save = MenuItem::with_id(app, "save", "Desa l’esborrany", true, Some("CmdOrCtrl+S"))?;
            let export = MenuItem::with_id(app, "export", "Exporta els canvis…", true, Some("CmdOrCtrl+Shift+E"))?;
            let import = MenuItem::with_id(app, "import", "Importa una proposta…", true, Some("CmdOrCtrl+Shift+I"))?;
            let catalogue = MenuItem::with_id(app, "catalogue", "Obre el catàleg", true, None::<&str>)?;
            let undo = MenuItem::with_id(app, "undo", "Desfés", true, Some("CmdOrCtrl+Z"))?;
            let redo = MenuItem::with_id(app, "redo", "Refés", true, Some("CmdOrCtrl+Shift+Z"))?;
            let inspector = MenuItem::with_id(app, "inspector", "Mostra / amaga l’inspector", true, Some("CmdOrCtrl+Alt+I"))?;
            let fit = MenuItem::with_id(app, "fit", "Enquadra la làmina", true, Some("CmdOrCtrl+0"))?;
            let app_menu = SubmenuBuilder::new(app, "Taller")
                .about(None).separator().hide().hide_others().show_all().separator().quit().build()?;
            let file_menu = SubmenuBuilder::new(app, "Fitxer")
                .item(&open).item(&catalogue).separator().item(&save).item(&import).item(&export).build()?;
            let edit_menu = SubmenuBuilder::new(app, "Edició")
                .item(&undo).item(&redo).separator().cut().copy().paste().select_all().build()?;
            let view_menu = SubmenuBuilder::new(app, "Visualització")
                .item(&fit).item(&inspector).build()?;
            let window_menu = SubmenuBuilder::new(app, "Finestra").minimize().maximize().close_window().build()?;
            app.set_menu(MenuBuilder::new(app).items(&[&app_menu, &file_menu, &edit_menu, &view_menu, &window_menu]).build()?)?;
            app.on_menu_event(|app, event| {
                let id = event.id().0.as_str();
                if matches!(id, "open-record"|"save"|"export"|"import"|"catalogue"|"undo"|"redo"|"inspector"|"fit") {
                    let _ = app.emit_to("main", "desktop-menu", id);
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("No s'ha pogut iniciar Taller");
}
