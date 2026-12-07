//! Finestrella per scrivere il nome di un animale su Linux: zenity (GNOME, incluso
//! in Ubuntu) oppure kdialog (KDE).
//!
//! Domanda e nome attuale passano come argomenti, mai attraverso una shell:
//! virgolette o altri caratteri nel nome non possono cambiarne il senso.

use std::process::Command;

/// zenity legge --text come markup Pango: & < > vanno scritti come entità
fn markup(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;")
}

/// None se si preme Annulla o se non c'è nessuno dei due programmi
pub fn chiedi_nome(titolo: &str, domanda: &str, attuale: &str, max: usize) -> Option<String> {
    let zenity = Command::new("zenity")
        .args(["--entry", "--title", titolo, "--text", &markup(domanda), "--entry-text", attuale])
        .output();
    let out = match zenity {
        Ok(o) => o,
        Err(_) => Command::new("kdialog").args(["--title", titolo, "--inputbox", domanda, attuale]).output().ok()?,
    };
    if !out.status.success() {
        return None;
    }
    let testo = String::from_utf8_lossy(&out.stdout);
    Some(testo.trim_end_matches(['\n', '\r']).chars().take(max).collect())
}

/// "Scegli la foto…": la finestra per scegliere un'immagine (zenity o kdialog); None se si
/// annulla o se non c'è nessuno dei due programmi
pub fn scegli_foto() -> Option<std::path::PathBuf> {
    let zenity = Command::new("zenity")
        .args([
            "--file-selection",
            "--title",
            "Scegli la foto per lo sfondo",
            "--file-filter",
            "Immagini | *.jpg *.jpeg *.png *.webp *.gif *.bmp *.avif *.JPG *.JPEG *.PNG *.WEBP",
            "--file-filter",
            "Tutti i file | *",
        ])
        .output();
    let out = match zenity {
        Ok(o) => o,
        Err(_) => Command::new("kdialog")
            .args(["--title", "Scegli la foto per lo sfondo", "--getopenfilename", "~", "image/jpeg image/png image/webp image/gif image/bmp"])
            .output()
            .ok()?,
    };
    if !out.status.success() {
        return None;
    }
    let p = String::from_utf8_lossy(&out.stdout).trim_end_matches(['\n', '\r']).to_string();
    (!p.is_empty()).then(|| p.into())
}

/// un messaggio con OK (zenity o kdialog)
pub fn avviso(titolo: &str, testo: &str) {
    let zenity = Command::new("zenity").args(["--warning", "--title", titolo, "--text", &markup(testo)]).status();
    if zenity.is_err() {
        let _ = Command::new("kdialog").args(["--title", titolo, "--sorry", testo]).status();
    }
}

/// "Scegli una cartella di foto…": la finestra per scegliere una cartella (zenity o kdialog)
pub fn scegli_cartella() -> Option<std::path::PathBuf> {
    let zenity = Command::new("zenity")
        .args(["--file-selection", "--directory", "--title", "Scegli la cartella delle foto per lo sfondo"])
        .output();
    let out = match zenity {
        Ok(o) => o,
        Err(_) => Command::new("kdialog")
            .args(["--title", "Scegli la cartella delle foto per lo sfondo", "--getexistingdirectory", "~"])
            .output()
            .ok()?,
    };
    if !out.status.success() {
        return None;
    }
    let p = String::from_utf8_lossy(&out.stdout).trim_end_matches(['\n', '\r']).to_string();
    (!p.is_empty()).then(|| p.into())
}
