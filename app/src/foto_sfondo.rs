//! "La tua foto": una foto scelta dall'utente diventa uno sfondo fatto di caratteri (il
//! paesaggio "foto" della pagina, che la disegna con 16 colori presi dalla foto stessa).
//!
//! 1. "Sfondo > Scegli la foto…" apre la finestra di sistema per scegliere un file
//!    (dialog_*.rs); il file si legge qui, fino a 25 MB, e diventa un data URL;
//! 2. la pagina del primo schermo lo riduce a 960 pixel sul lato lungo, in JPEG
//!    (`zooFotoRiduci`): così vanno tutti i formati che la WebView sa leggere, e il browser la
//!    gira già come va (le foto del telefono dicono come sono state scattate, EXIF). Il
//!    risultato lo mette in `window.zooFotoRidotta`, che si va a leggere a ogni giro;
//! 3. la foto ridotta (100–300 KB) si salva accanto alle impostazioni (`foto.jpg`), e da lì
//!    va a ogni pagina, anche nello script iniziale: `zooSetting('foto', 'data:image/jpeg…')`.
//!
//! La foto non esce mai dal PC: la pagina, nell'app, non può usare la rete.

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use crate::shared::zoo_log;

/// l'id del paesaggio nella pagina e in shared::PAESAGGI
pub const ID: &str = "foto";
/// una foto più grande di così non la si legge (una foto del telefono è sui 3–8 MB)
const MAX_BYTE: u64 = 25 * 1024 * 1024;
/// quanto aspettare la pagina che riduce la foto
const ATTESA: Duration = Duration::from_secs(30);
const JPEG: &str = "data:image/jpeg;base64,";

/// la foto ridotta, accanto alle impostazioni
pub fn file() -> PathBuf {
    crate::config::cartella().join("foto.jpg")
}

/// la foto salvata, come data URL per la pagina (None se non c'è)
pub fn carica() -> Option<String> {
    let dati = std::fs::read(file()).ok()?;
    dati.starts_with(&[0xFF, 0xD8, 0xFF]).then(|| format!("{JPEG}{}", base64(&dati)))
}

/// il tipo dell'immagine dai primi byte (non dall'estensione del file)
fn tipo(d: &[u8]) -> Option<&'static str> {
    if d.starts_with(&[0xFF, 0xD8, 0xFF]) {
        Some("image/jpeg")
    } else if d.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some("image/png")
    } else if d.starts_with(b"GIF8") {
        Some("image/gif")
    } else if d.len() > 12 && &d[..4] == b"RIFF" && &d[8..12] == b"WEBP" {
        Some("image/webp")
    } else if d.starts_with(b"BM") {
        Some("image/bmp")
    } else if d.len() > 12 && &d[4..8] == b"ftyp" && [b"avif", b"avis"].iter().any(|t| &d[8..12] == *t) {
        Some("image/avif")
    } else if d.len() > 12 && &d[4..8] == b"ftyp" && [b"heic", b"heix", b"mif1", b"msf1"].iter().any(|t| &d[8..12] == *t) {
        // le foto dell'iPhone: le legge solo WebKit su macOS; altrove la pagina dirà che non va
        Some("image/heic")
    } else {
        None
    }
}

/// Il file scelto, come data URL; Err con il motivo da mostrare
pub fn leggi(p: &Path) -> Result<String, String> {
    let quanto = std::fs::metadata(p).map_err(|e| format!("non riesco a leggere il file ({e})"))?.len();
    if quanto > MAX_BYTE {
        return Err(format!("il file è troppo grande ({} MB, al massimo 25)", quanto / (1024 * 1024)));
    }
    let dati = std::fs::read(p).map_err(|e| format!("non riesco a leggere il file ({e})"))?;
    let t = tipo(&dati).ok_or("non sembra un'immagine (vanno JPEG, PNG, WebP, GIF e BMP)")?;
    Ok(format!("data:{t};base64,{}", base64(&dati)))
}

/// Manda alla pagina la foto da ridurre (vedi `InArrivo`)
pub fn riduci(webview: &wry::WebView, url: &str) -> Result<(), String> {
    let arg = serde_json::to_string(url).map_err(|e| e.to_string())?;
    webview
        .evaluate_script(&format!("window.zooFotoRiduci ? zooFotoRiduci({arg}) : ''"))
        .map_err(|e| e.to_string())
}

/// Una foto che la pagina sta riducendo: a ogni giro si chiede se ha finito
pub struct InArrivo {
    da: Instant,
    risultato: Arc<Mutex<Option<String>>>,
}

impl InArrivo {
    pub fn nuova() -> Self {
        InArrivo { da: Instant::now(), risultato: Arc::new(Mutex::new(None)) }
    }

    /// Some(Ok(data URL della foto ridotta)) o Some(Err(motivo)) quando ha finito; None se
    /// la pagina non ha ancora finito (e glielo si chiede di nuovo)
    pub fn giro(&mut self, webview: Option<&wry::WebView>) -> Option<Result<String, String>> {
        if let Some(r) = self.risultato.lock().ok().and_then(|mut m| m.take()) {
            return Some(match r.strip_prefix("errore: ") {
                Some(motivo) => Err(format!("non riesco ad aprire questa immagine ({motivo})")),
                None if r.starts_with(JPEG) => Ok(r),
                None => Err("non riesco ad aprire questa immagine".into()),
            });
        }
        if self.da.elapsed() > ATTESA {
            return Some(Err("lo sfondo non ha risposto in tempo".into()));
        }
        let slot = self.risultato.clone();
        let fatto = webview?.evaluate_script_with_callback("window.zooFotoRidotta || ''", move |json| {
            // serde_json, non a mano: macOS scrive "/" come "\/"
            let s: String = serde_json::from_str(&json).unwrap_or_default();
            if !s.is_empty() {
                if let Ok(mut m) = slot.lock() {
                    *m = Some(s);
                }
            }
        });
        if let Err(e) = fatto {
            zoo_log!("la tua foto: la pagina non risponde: {e}");
        }
        None
    }
}

/// Salva la foto ridotta (un data URL JPEG) al posto di quella di prima
pub fn salva(url: &str) -> Result<(), String> {
    let dati = url.strip_prefix(JPEG).and_then(crate::foto::base64).ok_or("la foto ridotta non è un JPEG")?;
    let p = file();
    if let Some(dir) = p.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    // prima un file a parte, poi al posto di quello vecchio: mai una foto a metà
    let nuovo = p.with_extension("jpg.nuovo");
    std::fs::write(&nuovo, &dati).map_err(|e| e.to_string())?;
    std::fs::rename(&nuovo, &p).map_err(|e| e.to_string())?;
    zoo_log!("la tua foto: salvata in {} ({} byte)", p.display(), dati.len());
    Ok(())
}

/// base64 standard, con "=" alla fine (quello dei data URL)
fn base64(d: &[u8]) -> String {
    const A: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut s = String::with_capacity(d.len().div_ceil(3) * 4);
    for pezzo in d.chunks(3) {
        let b = [pezzo[0], *pezzo.get(1).unwrap_or(&0), *pezzo.get(2).unwrap_or(&0)];
        let n = (b[0] as u32) << 16 | (b[1] as u32) << 8 | b[2] as u32;
        for k in 0..4 {
            if k <= pezzo.len() {
                s.push(A[(n >> (18 - 6 * k) & 63) as usize] as char);
            } else {
                s.push('=');
            }
        }
    }
    s
}

#[cfg(test)]
mod prove {
    use super::*;

    #[test]
    fn base64_andata_e_ritorno() {
        for d in [&b""[..], b"a", b"ab", b"abc", b"abcd", &[0xFF, 0xD8, 0xFF, 0x00, 0x10]] {
            assert_eq!(crate::foto::base64(&base64(d)).as_deref(), Some(d));
        }
        assert_eq!(base64(b"Man"), "TWFu");
        assert_eq!(base64(b"Ma"), "TWE=");
        assert_eq!(base64(b"M"), "TQ==");
    }

    #[test]
    fn tipi() {
        assert_eq!(tipo(&[0xFF, 0xD8, 0xFF, 0xE0]), Some("image/jpeg"));
        assert_eq!(tipo(b"\x89PNG\r\n\x1a\n...."), Some("image/png"));
        assert_eq!(tipo(b"RIFF\0\0\0\0WEBPVP8 "), Some("image/webp"));
        assert_eq!(tipo(b"\0\0\0\x18ftypheic\0\0"), Some("image/heic"));
        assert_eq!(tipo(b"<html>"), None);
    }
}

/// le immagini che si possono provare a mostrare (le altre la pagina non le legge)
fn immagine(p: &Path) -> bool {
    let est = p.extension().and_then(|e| e.to_str()).map(|e| e.to_ascii_lowercase()).unwrap_or_default();
    matches!(est.as_str(), "jpg" | "jpeg" | "png" | "webp" | "gif" | "bmp" | "avif")
        || (cfg!(target_os = "macos") && matches!(est.as_str(), "heic" | "heif"))
}

/// Una cartella di foto che cambiano da sole: le immagini in ordine sparso, e quando sono
/// finite la cartella si rilegge (così si vedono anche quelle aggiunte nel frattempo)
pub struct Cartella {
    pub dir: PathBuf,
    file: Vec<PathBuf>,
    prossima: usize,
}

impl Cartella {
    /// None se la cartella non c'è o non ha immagini
    pub fn apri(dir: &Path) -> Option<Cartella> {
        let mut c = Cartella { dir: dir.to_path_buf(), file: Vec::new(), prossima: 0 };
        c.rileggi();
        (!c.file.is_empty()).then_some(c)
    }

    fn rileggi(&mut self) {
        let mut file: Vec<PathBuf> = std::fs::read_dir(&self.dir)
            .map(|d| d.flatten().map(|e| e.path()).filter(|p| p.is_file() && immagine(p)).collect())
            .unwrap_or_default();
        file.sort();
        // in ordine sparso (un mescolamento qualsiasi, non serve un generatore vero)
        let mut seme = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(7, |d| d.as_nanos() as u64) | 1;
        for i in (1..file.len()).rev() {
            seme ^= seme << 13;
            seme ^= seme >> 7;
            seme ^= seme << 17;
            file.swap(i, (seme % (i as u64 + 1)) as usize);
        }
        self.file = file;
        self.prossima = 0;
    }

    /// quante immagini ci sono adesso
    pub fn quante(&self) -> usize {
        self.file.len()
    }

    /// la prossima immagine (None se la cartella è sparita o è vuota)
    pub fn prossima(&mut self) -> Option<PathBuf> {
        if self.prossima >= self.file.len() {
            self.rileggi();
        }
        let p = self.file.get(self.prossima).cloned();
        self.prossima += 1;
        p
    }
}
