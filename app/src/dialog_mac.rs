//! Finestrella per scrivere il nome di un animale su macOS: una finestra di
//! dialogo standard di AppleScript (osascript, incluso in macOS).
//!
//! Domanda e nome attuale passano come argomenti, mai dentro il testo dello
//! script: virgolette o altri caratteri nel nome non possono cambiarne il senso.

use std::process::Command;

const SCRIPT: &str = r#"on run argv
  set risposta to display dialog (item 2 of argv) default answer (item 3 of argv) with title (item 1 of argv) buttons {"Annulla", "OK"} default button "OK" cancel button "Annulla"
  return text returned of risposta
end run"#;

/// None se si preme Annulla (il nome resta com'era)
pub fn chiedi_nome(titolo: &str, domanda: &str, attuale: &str, max: usize) -> Option<String> {
    let out = Command::new("/usr/bin/osascript")
        .arg("-e")
        .arg(SCRIPT)
        .arg(titolo)
        .arg(domanda)
        .arg(attuale)
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let testo = String::from_utf8_lossy(&out.stdout);
    Some(testo.trim_end_matches(['\n', '\r']).chars().take(max).collect())
}

const SCEGLI: &str = r#"on run argv
  set f to choose file with prompt (item 1 of argv) of type {"public.image"}
  return POSIX path of f
end run"#;

/// "Scegli la foto…": la finestra di sistema per scegliere un'immagine; None se si annulla
pub fn scegli_foto() -> Option<std::path::PathBuf> {
    let out = Command::new("/usr/bin/osascript")
        .arg("-e")
        .arg(SCEGLI)
        .arg("Scegli la foto per lo sfondo di ASCII Zoo")
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let p = String::from_utf8_lossy(&out.stdout).trim_end_matches(['\n', '\r']).to_string();
    (!p.is_empty()).then(|| p.into())
}

const AVVISO: &str = r#"on run argv
  display alert (item 1 of argv) message (item 2 of argv) as warning buttons {"OK"} default button "OK"
end run"#;

/// un messaggio con OK
pub fn avviso(titolo: &str, testo: &str) {
    let _ = Command::new("/usr/bin/osascript").arg("-e").arg(AVVISO).arg(titolo).arg(testo).status();
}

const SCEGLI_CARTELLA: &str = r#"on run argv
  set f to choose folder with prompt (item 1 of argv)
  return POSIX path of f
end run"#;

/// "Scegli una cartella di foto…": la finestra di sistema per scegliere una cartella
pub fn scegli_cartella() -> Option<std::path::PathBuf> {
    let out = Command::new("/usr/bin/osascript")
        .arg("-e")
        .arg(SCEGLI_CARTELLA)
        .arg("Scegli la cartella delle foto per lo sfondo di ASCII Zoo")
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let p = String::from_utf8_lossy(&out.stdout).trim_end_matches(['\n', '\r']).to_string();
    (!p.is_empty()).then(|| p.into())
}
