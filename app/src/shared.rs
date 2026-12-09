//! Tutto quello che è uguale su Windows, macOS e Linux: lo sfondo incorporato, le
//! specie, il menu dell'icona e cosa fare quando si sceglie una voce.
//!
//! Qui ci sono le strutture (Core, Esito, Schermo) e il log; il resto è nei moduli:
//! - `sfondi`: gli sfondi di serie e le scene dell'utente
//! - `scelte`: le scelte fisse delle impostazioni (temi, intervalli, orologio, widget…)
//! - `pagina`: la pagina dello sfondo (regole, script)
//! - `menu`: il menu dell'icona
//! - `nucleo`: Core, le impostazioni mandate alle pagine e il giro ogni ~2 s
//! - `rotazione`: lo sfondo di ogni schermo
//! - `tua_foto`: "La tua foto"
//! - `azioni`: le voci del menu dell'icona e i pulsanti della finestra "Impostazioni…"
//! - `impostazioni`: ogni cambio per valore, e la finestra "Impostazioni…"

use tray_icon::menu::{IconMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tray_icon::Icon;

use crate::config::{
    autostart, leggi_data, pulisci_nome, pulisci_testo, Config, ETICHETTA_MAX, NOTA_MAX,
};
use crate::{dialog, tema};
use crate::nerd::{self, Nerd};
use crate::pomodoro::{Durate, Pomodoro, Stato};
use crate::riproduzione::Riproduzione;
use crate::stats::Stats;

pub static HTML: &str = include_str!("../assets/ascii-zoo-wallpaper.html");

/// indirizzo della pagina: wry su Windows trasforma "zoo://" in http://zoo.localhost/
#[cfg(windows)]
pub const URL: &str = "http://zoo.localhost/";
#[cfg(not(windows))]
pub const URL: &str = "zoo://localhost/";

/// ASCII_ZOO_LOG=1: scrive su stderr cosa succede (pause, schermi, clic), per le prove e la CI
pub fn log_attivo() -> bool {
    static ATTIVO: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ATTIVO.get_or_init(|| std::env::var_os("ASCII_ZOO_LOG").is_some_and(|v| !v.is_empty() && v != "0"))
}

/// quando è partito il programma (main): per i tempi dell'avvio nel log
static AVVIO: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();
pub fn segna_avvio() {
    AVVIO.get_or_init(std::time::Instant::now);
}
/// millisecondi dall'avvio del programma
pub fn ms_dall_avvio() -> u128 {
    AVVIO.get_or_init(std::time::Instant::now).elapsed().as_millis()
}

/// una riga di log, solo con ASCII_ZOO_LOG=1
macro_rules! zoo_log {
    ($($a:tt)*) => {
        if $crate::shared::log_attivo() {
            eprintln!("ascii-zoo: {}", format_args!($($a)*));
        }
    };
}
pub(crate) use zoo_log;

/// Nel log (solo con ASCII_ZOO_LOG=1), a pagina caricata: quanti fotogrammi ha già disegnato
/// e da quanti millisecondi c'è la pagina, per vedere quanto ci mette lo sfondo a comparire
pub fn log_pagina_pronta(webview: &wry::WebView, schermo: &str) {
    if !log_attivo() {
        return;
    }
    let schermo = schermo.to_string();
    let quando = ms_dall_avvio();
    let _ = webview.evaluate_script_with_callback(
        "(function () { try { return [asciiZoo.frameNo, Math.round(performance.now()), asciiZoo.species.id, \
         asciiZoo.chiaro ? 'chiaro' : 'scuro', JSON.stringify(AsciiZoo.TEMPI)].join(' '); } catch (e) { return '?'; } })()",
        move |r| {
            let r = r.trim_matches('"').to_string();
            let mut p = r.split(' ');
            match (p.next(), p.next(), p.next(), p.next(), p.next()) {
                (Some(f), Some(t), Some(sfondo), Some(tema), tempi) => zoo_log!(
                    "avvio: schermo {schermo}: pagina caricata a {quando} ms dall'avvio; la pagina c'è da {t} ms, ha già \
                     disegnato {f} fotogrammi, mostra {sfondo}, tema {tema}; tempi nella pagina {}",
                    tempi.unwrap_or("?").replace("\\\"", "")
                ),
                _ => zoo_log!("avvio: schermo {schermo}: pagina caricata a {quando} ms dall'avvio ({r})"),
            }
        },
    );
}

mod azioni;
mod impostazioni;
mod menu;
mod nucleo;
mod pagina;
mod rotazione;
mod scelte;
mod sfondi;
mod tua_foto;

pub use impostazioni::*;
pub use menu::*;
pub use pagina::*;
pub use scelte::*;
pub use sfondi::*;
use rotazione::*;

/// uno schermo collegato: id stabile (nome del dispositivo) e dimensioni
#[derive(Clone, PartialEq, Debug)]
pub struct Schermo {
    pub id: String,
    pub larghezza: u32,
    pub altezza: u32,
}

/// valori speciali di "Widget > Schermo"
pub const PRINCIPALE: &str = "";
pub const TUTTI: &str = "*";

/// Da dove viene la foto che la pagina sta preparando
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Arrivo {
    /// scelta dalla finestra ("Scegli la foto…"): diventa lo sfondo, e un errore si dice
    Scelta,
    /// dalla cartella appena scelta, o "Foto successiva": diventa lo sfondo; un file che non va si salta
    DallaCartella,
    /// la cartella che cambia da sola: prende solo il posto della foto di prima
    Automatica,
}

/// cosa deve fare il programma dopo una voce del menu
pub enum Esito {
    /// impostazione cambiata (e salvata): manda lo script alle pagine, se c'è, e ricontrolla le pause
    Cambiato(Option<String>),
    /// cambiato qualcosa che dipende dallo schermo: a ogni pagina va mandato js_schermo
    Schermi,
    Ricarica,
    /// aprire la finestra delle impostazioni (o portarla davanti, se è già aperta)
    Impostazioni,
    /// la pagina delle impostazioni ha mandato tutto: la finestra che si sta chiudendo va via
    ChiudiImpostazioni,
    /// installare lo screensaver e aprire le sue impostazioni di sistema
    Salvaschermo,
    /// salvare una foto di ogni schermo (vedi `foto::scatta`)
    Foto,
    /// La tua foto: farla ridurre alla pagina del primo schermo (`Core::riduci_foto`); il
    /// risultato lo prende `Core::foto_pronta`
    RiduciFoto,
    /// "Rotazione > Spenta": chiedere alla pagina del primo schermo quale animale mostra
    /// (`Core::chiedi_animale`); la risposta la applica `Core::risposta_animale`
    FermaRotazione,
    Esci,
    Niente,
}

/// le impostazioni e cosa farne, senza finestre
pub struct Core {
    pub cfg: Config,
    pub menus: Menus,
    /// gli schermi collegati, il principale per primo
    pub schermi: Vec<Schermo>,
    /// il tema mandato alle pagine: "scuro", "chiaro" o "auto" (sistema non riconosciuto:
    /// decide la pagina con prefers-color-scheme)
    tema_pagina: &'static str,
    /// le statistiche per nerd (sysinfo), lette solo quando servono
    nerd: Nerd,
    /// widget "In riproduzione": il thread che chiede ai lettori cosa suona
    musica: Riproduzione,
    /// il pomodoro, uno solo per tutti gli schermi
    pomodoro: Pomodoro,
    /// "Avvia con Windows" / "Apri al login" è acceso (lo sa il sistema: letto all'avvio e
    /// a ogni cambio, non a ogni stato della finestra)
    avvio: bool,
    /// "Rotazione > Spenta": gli sfondi che le pagine dicono di mostrare, man mano che rispondono
    animale_mostrato: std::sync::Arc<std::sync::Mutex<Option<Fermo>>>,
    /// il menu dell'icona (per la voce dell'aggiornamento, che compare e scompare)
    menu: Menu,
    /// il controllo della versione su GitHub, una volta al giorno
    controllo: crate::aggiornamenti::Controllo,
    /// la voce dell'aggiornamento è nel menu
    avviso_nel_menu: bool,
    /// la notifica di sistema della versione nuova, a ogni avvio
    notifica: crate::notifica::Avviso,
    /// La tua foto: quella salvata, come data URL per le pagine
    foto: Option<String>,
    /// La tua foto: il file appena scelto (data URL), da mandare alla pagina perché lo riduca
    foto_da_ridurre: Option<String>,
    /// La tua foto: la pagina la sta riducendo
    foto_in_arrivo: Option<crate::foto_sfondo::InArrivo>,
    /// ASCII_ZOO_FOTO_PROVA (prove automatiche): la foto (o la cartella) da prendere all'avvio,
    /// come scelta dal menu
    foto_prova: Option<std::path::PathBuf>,
    /// da dove viene la foto che la pagina sta preparando
    foto_arrivo: Arrivo,
    /// La tua foto da una cartella: le immagini a turno
    foto_cartella: Option<crate::foto_sfondo::Cartella>,
    /// quando cambiare la foto della cartella
    foto_cambio: std::time::Instant,
    /// la finestra delle impostazioni mostra Giorno e notte a quest'ora ("07:30"; vedi
    /// fine_anteprima): anche a una pagina ricaricata
    anteprima: Option<String>,
}

/// millisecondi dall'epoch, come Date.now() nella pagina
pub fn adesso_ms() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}
