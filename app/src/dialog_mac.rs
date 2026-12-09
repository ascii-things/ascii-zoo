//! macOS: le finestre per scegliere la foto o la cartella di La tua foto, e un avviso, con
//! i dialoghi standard di AppleScript (osascript, incluso in macOS).
//!
//! I testi passano come argomenti, mai dentro il testo dello script: virgolette o altri
//! caratteri non possono cambiarne il senso.

use std::process::Command;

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
