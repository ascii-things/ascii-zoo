//! Una notifica di sistema (per ora solo "È uscita la versione…", vedi Core::giro): oltre alla
//! voce in cima al menu, che si vede solo aprendolo. Una sola volta per versione.
//!
//! - Windows: una notifica di Windows (toast). Un programma senza installer la può mandare
//!   se il suo AppUserModelID è registrato in HKCU\Software\Classes\AppUserModelId (nome e
//!   icona che Windows mostra); cliccandola Windows apre il link (`activationType="protocol"`).
//! - macOS: `display notification` di AppleScript (osascript, incluso in macOS).
//! - Linux: org.freedesktop.Notifications sul bus di sessione (GNOME, KDE, e su Hyprland o sway
//!   il demone delle notifiche, es. mako, dunst, swaync o quello di MacShell); cliccandola
//!   (l'azione "default") si apre il link.

use crate::shared::zoo_log;

/// Mostra la notifica; `link`: cosa aprire se la si clicca (dove si può)
pub fn mostra(titolo: &str, testo: &str, link: &str) {
    match sistema::mostra(titolo, testo, link) {
        Ok(()) => zoo_log!("notifica: \"{titolo}: {testo}\" mostrata"),
        Err(e) => zoo_log!("notifica: \"{titolo}: {testo}\" non mostrata ({e})"),
    }
}

#[cfg(windows)]
mod sistema {
    use windows::core::HSTRING;
    use windows::Data::Xml::Dom::XmlDocument;
    use windows::UI::Notifications::{ToastNotification, ToastNotificationManager};

    /// l'AppUserModelID con cui Windows riconosce le notifiche di ASCII Zoo
    const AUMID: &str = "AsciiZoo.AsciiZoo";

    /// i caratteri speciali dell'XML
    fn xml(s: &str) -> String {
        s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
    }

    /// il nome con cui la notifica compare (e l'icona: quella dell'exe)
    fn registra() -> std::io::Result<()> {
        use winreg::enums::HKEY_CURRENT_USER;
        let (k, _) = winreg::RegKey::predef(HKEY_CURRENT_USER).create_subkey(format!("Software\\Classes\\AppUserModelId\\{AUMID}"))?;
        k.set_value("DisplayName", &"ASCII Zoo")?;
        if let Ok(exe) = std::env::current_exe() {
            k.set_value("IconUri", &exe.to_string_lossy().to_string())?;
        }
        Ok(())
    }

    pub fn mostra(titolo: &str, testo: &str, link: &str) -> Result<(), String> {
        // le classi di WinRT vogliono COM acceso nel thread (all'avvio può non esserlo ancora);
        // "già acceso" va bene uguale
        unsafe {
            use windows::Win32::System::Com::{CoInitializeEx, COINIT_APARTMENTTHREADED};
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        }
        registra().map_err(|e| format!("registro: {e}"))?;
        let doc = XmlDocument::new().map_err(|e| e.to_string())?;
        let contenuto = format!(
            "<toast activationType=\"protocol\" launch=\"{}\"><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text></binding></visual></toast>",
            xml(link),
            xml(titolo),
            xml(testo)
        );
        doc.LoadXml(&HSTRING::from(contenuto)).map_err(|e| e.to_string())?;
        let toast = ToastNotification::CreateToastNotification(&doc).map_err(|e| e.to_string())?;
        ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(AUMID))
            .and_then(|n| n.Show(&toast))
            .map_err(|e| e.to_string())
    }
}

#[cfg(target_os = "macos")]
mod sistema {
    const SCRIPT: &str = r#"on run argv
  display notification (item 2 of argv) with title (item 1 of argv)
end run"#;

    /// (il link no: una notifica di AppleScript cliccata apre Script Editor, non il link)
    pub fn mostra(titolo: &str, testo: &str, _link: &str) -> Result<(), String> {
        let s = std::process::Command::new("/usr/bin/osascript")
            .arg("-e")
            .arg(SCRIPT)
            .arg(titolo)
            .arg(testo)
            .status()
            .map_err(|e| e.to_string())?;
        if s.success() {
            Ok(())
        } else {
            Err(format!("osascript: {s}"))
        }
    }
}

#[cfg(target_os = "linux")]
mod sistema {
    use gtk::glib::prelude::*;
    use gtk::{gio, glib};
    use std::sync::atomic::{AtomicU32, Ordering};
    use std::sync::Mutex;

    const NOME: &str = "org.freedesktop.Notifications";
    const PERCORSO: &str = "/org/freedesktop/Notifications";

    /// la notifica mostrata (il suo numero) e il link da aprire se la si clicca
    static ULTIMA: AtomicU32 = AtomicU32::new(0);
    static LINK: Mutex<String> = Mutex::new(String::new());

    pub fn mostra(titolo: &str, testo: &str, link: &str) -> Result<(), String> {
        let bus = gio::bus_get_sync(gio::BusType::Session, gio::Cancellable::NONE).map_err(|e| e.to_string())?;
        ascolta(&bus);
        if let Ok(mut l) = LINK.lock() {
            *l = link.to_string();
        }
        let azioni = ["default", "Scarica"];
        let suggerimenti = glib::VariantDict::new(None);
        suggerimenti.insert_value("desktop-entry", &"ascii-zoo".to_variant());
        // (susssasa{sv}i): nome, sostituisce, icona, titolo, testo, azioni, suggerimenti, durata
        let args = glib::Variant::tuple_from_iter([
            "ASCII Zoo".to_variant(),
            0u32.to_variant(),
            "ascii-zoo".to_variant(),
            titolo.to_variant(),
            testo.to_variant(),
            azioni[..].to_variant(),
            suggerimenti.end(),
            (-1i32).to_variant(),
        ]);
        let r = bus
            .call_sync(
                Some(NOME),
                PERCORSO,
                NOME,
                "Notify",
                Some(&args),
                glib::VariantTy::new("(u)").ok(),
                gio::DBusCallFlags::NONE,
                2000,
                gio::Cancellable::NONE,
            )
            .map_err(|e| e.to_string())?;
        if let Some((id,)) = r.get::<(u32,)>() {
            ULTIMA.store(id, Ordering::SeqCst);
        }
        Ok(())
    }

    /// una volta sola: quando si clicca la notifica (ActionInvoked) si apre il link
    fn ascolta(bus: &gio::DBusConnection) {
        static FATTO: std::sync::OnceLock<()> = std::sync::OnceLock::new();
        FATTO.get_or_init(|| {
            let _ = bus.signal_subscribe(
                Some(NOME),
                Some(NOME),
                Some("ActionInvoked"),
                Some(PERCORSO),
                None,
                gio::DBusSignalFlags::NONE,
                |_, _, _, _, _, v| {
                    let Some((id, _azione)) = v.get::<(u32, String)>() else { return };
                    if id != 0 && id == ULTIMA.load(Ordering::SeqCst) {
                        let link = LINK.lock().map(|l| l.clone()).unwrap_or_default();
                        if !link.is_empty() {
                            let _ = std::process::Command::new("xdg-open").arg(link).spawn();
                        }
                    }
                },
            );
        });
    }

}
