// No console window behind the game in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // The whole game is the web build in ../dist, embedded in the executable: nothing is loaded from the network.
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar El Bosque de Lola");
}
