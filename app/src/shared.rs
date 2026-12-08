//! Tutto quello che è uguale su Windows, macOS e Linux: lo sfondo incorporato, le
//! specie, il menu dell'icona e cosa fare quando si sceglie una voce.

use tray_icon::menu::{CheckMenuItem, IconMenuItem, Menu, MenuItem, MenuItemKind, PredefinedMenuItem, Submenu};
use tray_icon::Icon;

use crate::config::{
    autostart, data_italiana, leggi_data, pulisci_nome, pulisci_testo, Config, ETICHETTA_MAX, NOME_MAX, NOTA_MAX,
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

/// gli animali di serie, nello stesso ordine della pagina: (id, nome nel menu)
pub const SPECIE: [(&str, &str); 14] = [
    ("farfalle", "Farfalle"),
    ("meduse", "Meduse"),
    ("libellule", "Libellule"),
    ("koi", "Koi"),
    ("rane", "Rane"),
    ("aironi", "Aironi"),
    ("granchi", "Granchi"),
    ("cavalli", "Cavalli"),
    ("anatre", "Anatre"),
    ("gatti", "Gatti"),
    ("topi", "Topi"),
    ("uccellini", "Uccellini"),
    ("api", "Api"),
    ("cani", "Cani"),
];

/// i paesaggi di serie, dopo gli animali nella pagina: sfondi senza animali, gli stessi
/// dello screensaver (dreams/), con gli stessi id. (id, nome nel menu)
pub const PAESAGGI: [(&str, &str); 10] = [
    ("stelle", "Stelle"),
    ("pioggia", "Pioggia e lampi"),
    ("fuoco", "Falò"),
    ("aurora", "Aurora"),
    ("vita", "Gioco della vita"),
    ("mare", "Mare di notte"),
    ("inverno", "Inverno"),
    // la foto scelta dall'utente, fatta di caratteri (foto_sfondo.rs); non è nello screensaver
    (crate::foto_sfondo::ID, "La tua foto"),
    // il cielo di adesso (il sole dove è davvero); non è nello screensaver
    ("giorno", "Giorno e notte"),
    // palazzi con le finestre che si accendono e si spengono con l'ora vera; non è nello screensaver
    ("citta", "Città di notte"),
];

/// una voce del menu "Sfondo": un animale o un paesaggio
#[derive(Clone, Copy, Debug)]
pub struct Sfondo {
    pub id: &'static str,
    pub nome: &'static str,
    /// true = nel sottomenu "Paesaggi", false = in "Animali"
    pub paesaggio: bool,
}

/// tutto quello che c'è nel menu "Sfondo", nello stesso ordine in cui la pagina lo mette in
/// SPECIES (la posizione è quella che va in `animale` nelle impostazioni): gli animali di
/// serie, i paesaggi di serie e poi le scene dell'utente (cartella `scene`)
pub fn specie() -> &'static [Sfondo] {
    static TUTTE: std::sync::OnceLock<Vec<Sfondo>> = std::sync::OnceLock::new();
    TUTTE.get_or_init(|| {
        specie_di_serie()
            // un file con l'id di uno sfondo di serie ne prende il posto (e il nome)
            .map(|(id, nome, paesaggio)| match crate::scene::tutte().iter().find(|s| s.sostituisce && s.id == id) {
                Some(s) => Sfondo { id, nome: s.nome.as_str(), paesaggio },
                None => Sfondo { id, nome, paesaggio },
            })
            .chain(
                crate::scene::tutte()
                    .iter()
                    .filter(|s| !s.sostituisce)
                    .map(|s| Sfondo { id: s.id.as_str(), nome: s.nome.as_str(), paesaggio: s.paesaggio }),
            )
            .collect()
    })
}

/// gli sfondi di serie, nell'ordine della pagina: (id, nome, paesaggio)
pub fn specie_di_serie() -> impl Iterator<Item = (&'static str, &'static str, bool)> {
    SPECIE.iter().map(|&(id, nome)| (id, nome, false)).chain(PAESAGGI.iter().map(|&(id, nome)| (id, nome, true)))
}

/// true se l'id è di uno sfondo di serie (animale o paesaggio)
pub fn di_serie(id: &str) -> bool {
    specie_di_serie().any(|s| s.0 == id)
}

/// gli animali (con un nome da dare all'animale più grande): le posizioni di "Nomi degli animali"
fn con_nome() -> impl Iterator<Item = &'static Sfondo> {
    specie().iter().filter(|s| !s.paesaggio)
}

/// Mette in `sub` le voci `testa` (prima la prima, una linea, poi le altre) e poi due
/// sottomenu, "Animali" e "Paesaggi", con una voce per ogni sfondo. Restituisce tutte le
/// voci nell'ordine di `testa` e poi di `specie()`, che è quello delle posizioni: la voce
/// `scelta` ha la spunta. `spunta(i)` dice se lo sfondo i ha la spunta (per la rotazione).
fn voci_sfondo(sub: &Submenu, testa: &[&str], spunta: impl Fn(usize) -> bool) -> Vec<CheckMenuItem> {
    let mut voci = Vec::new();
    for (k, nome) in testa.iter().enumerate() {
        let v = CheckMenuItem::new(*nome, true, spunta(k), None);
        let _ = sub.append(&v);
        if k == 0 {
            let _ = sub.append(&PredefinedMenuItem::separator());
        }
        voci.push(v);
    }
    let animali = Submenu::new("Animali", true);
    let paesaggi = Submenu::new("Paesaggi", true);
    for (i, s) in specie().iter().enumerate() {
        let v = CheckMenuItem::new(s.nome, true, spunta(testa.len() + i), None);
        let _ = if s.paesaggio { paesaggi.append(&v) } else { animali.append(&v) };
        voci.push(v);
    }
    let _ = sub.append(&animali);
    let _ = sub.append(&paesaggi);
    voci
}
/// Mette in `sub` i sottomenu "Animali" e "Paesaggi" di "In rotazione", con una spunta per
/// sfondo; `dentro(id)`: se è in rotazione. Restituisce le voci nell'ordine di `specie()`.
fn voci_rotazione(sub: &Submenu, dentro: impl Fn(&str) -> bool) -> Vec<CheckMenuItem> {
    let animali = Submenu::new("Animali", true);
    let paesaggi = Submenu::new("Paesaggi", true);
    let voci = specie()
        .iter()
        .map(|s| {
            let v = CheckMenuItem::new(s.nome, true, dentro(s.id), None);
            let _ = if s.paesaggio { paesaggi.append(&v) } else { animali.append(&v) };
            v
        })
        .collect();
    let _ = sub.append(&animali);
    let _ = sub.append(&paesaggi);
    voci
}

/// gli sfondi senza la spunta, cioè quelli tolti dalla rotazione (voci di voci_rotazione)
fn escluse(voci: &[CheckMenuItem]) -> Vec<String> {
    specie().iter().zip(voci).filter(|(_, v)| !v.is_checked()).map(|(s, _)| s.id.to_string()).collect()
}

/// mette le spunte di "In rotazione" (voci di voci_rotazione) secondo `escluse`
fn segna_rotazione(voci: &[CheckMenuItem], escluse: &[String]) {
    for (s, v) in specie().iter().zip(voci) {
        v.set_checked(!escluse.iter().any(|e| e == s.id));
    }
}

/// con due o più schermi, il sottomenu per tutti e la prima voce di quelli di ogni schermo
const TUTTI_GLI_SCHERMI: &str = "Tutti gli schermi";
const COME_TUTTI: &str = "Come \"Tutti gli schermi\"";

/// "Sfondo" > uno schermo (con due o più schermi): cosa mostra e cosa fa girare
pub struct SfondoSchermo {
    id: String,
    /// "Come \"Tutti gli schermi\"", "A rotazione", poi uno per sfondo (ordine di specie())
    voci: Vec<CheckMenuItem>,
    /// "In rotazione" > "Come \"Tutti gli schermi\"": spuntata se lo schermo non ha una lista sua
    rot_come: CheckMenuItem,
    /// "In rotazione" > una spunta per sfondo (ordine di specie())
    rot: Vec<CheckMenuItem>,
}

/// Riempie il menu "Sfondo" per questi schermi. Con uno solo: "A rotazione", "Animali" e
/// "Paesaggi" (uno sfondo fisso) e "In rotazione" (quali girano) stanno lì. Con due o più
/// stanno in "Tutti gli schermi", e ogni schermo ha un sottomenu uguale, con in più "Come
/// \"Tutti gli schermi\"" (anche dentro "In rotazione"). In fondo la cartella delle scene.
fn riempi_sfondo(m: &mut Menus, cfg: &Config, schermi: &[Schermo]) {
    while m.sfondo_sub.remove_at(0).is_some() {}
    let tutti = (schermi.len() >= 2).then(|| Submenu::new(TUTTI_GLI_SCHERMI, true));
    let dove = tutti.as_ref().unwrap_or(&m.sfondo_sub);
    m.animali = voci_sfondo(dove, &["A rotazione"], |i| i as u32 == cfg.animale);
    let _ = dove.append(&PredefinedMenuItem::separator());
    let rot = Submenu::new("In rotazione", true);
    m.rot_specie = voci_rotazione(&rot, |id| !cfg.rotazione_escluse.iter().any(|e| e == id));
    let _ = dove.append(&rot);
    m.sfondo_schermi.clear();
    if let Some(tutti) = &tutti {
        let _ = m.sfondo_sub.append(tutti);
        for (n, s) in schermi.iter().enumerate() {
            let sub = Submenu::new(nome_schermo(n, s), true);
            let attuale = cfg.animale_schermi.get(&s.id).map(|a| *a as usize + 1).unwrap_or(0);
            let voci = voci_sfondo(&sub, &[COME_TUTTI, "A rotazione"], |k| k == attuale);
            let _ = sub.append(&PredefinedMenuItem::separator());
            let rot = Submenu::new("In rotazione", true);
            let proprie = cfg.rotazione_escluse_schermi.get(&s.id);
            let rot_come = CheckMenuItem::new(COME_TUTTI, true, proprie.is_none(), None);
            let _ = rot.append(&rot_come);
            let _ = rot.append(&PredefinedMenuItem::separator());
            let escluse = proprie.unwrap_or(&cfg.rotazione_escluse);
            let rot_voci = voci_rotazione(&rot, |id| !escluse.iter().any(|e| e == id));
            let _ = sub.append(&rot);
            let _ = m.sfondo_sub.append(&sub);
            m.sfondo_schermi.push(SfondoSchermo { id: s.id.clone(), voci, rot_come, rot: rot_voci });
        }
    }
    let _ = m.sfondo_sub.append(&PredefinedMenuItem::separator());
    let _ = m.sfondo_sub.append(&m.foto_sub);
    let _ = m.sfondo_sub.append(&m.scene_cartella);
}

/// ogni quanto cambia animale "a rotazione"
pub const INTERVALLI: [(u32, &str); 7] = [
    (30, "Ogni 30 secondi"),
    (60, "Ogni minuto"),
    (120, "Ogni 2 minuti"),
    (300, "Ogni 5 minuti"),
    (600, "Ogni 10 minuti"),
    (1800, "Ogni 30 minuti"),
    (3600, "Ogni ora"),
];

/// dove stanno i widget: (valore per la pagina, nome nel menu)
pub const ANGOLI: [(&str, &str); 4] = [
    ("basso-destra", "In basso a destra"),
    ("basso-sinistra", "In basso a sinistra"),
    ("alto-destra", "In alto a destra"),
    ("alto-sinistra", "In alto a sinistra"),
];

/// il tema dello sfondo: (valore in Config, nome nel menu)
pub const TEMI: [(&str, &str); 3] = [("scuro", "Scuro"), ("chiaro", "Chiaro"), ("sistema", "Come il sistema")];
/// fotogrammi al secondo dello sfondo: (valore in Config, nome nel menu). Meno fotogrammi,
/// meno lavoro per CPU e GPU: conta sui portatili e con la scala frazionaria di GNOME, dove
/// lo sfondo si disegna più grande dello schermo
pub const FOTOGRAMMI: [(u32, &str); 3] = [(30, "30 (più fluido)"), (20, "20"), (15, "15 (più leggero)")];

/// l'aspetto dell'orologio, un sottomenu per gruppo: (nome del sottomenu, scelte (valore per la
/// pagina e per Config, nome nel menu)); la prima scelta è quella di serie, tranne la dimensione
pub const OROLOGIO: [(&str, &[(&str, &str)]); 4] = [
    ("Stile delle cifre", &[("segmenti", "Sette segmenti"), ("sottile", "Sottile"), ("grassetto", "Grassetto"), ("pixel", "Pixel (a puntini)")]),
    ("Dimensione", &[("piccolo", "Piccolo"), ("medio", "Medio"), ("grande", "Grande")]),
    ("Posizione", &[("centro", "Al centro"), ("alto", "In alto"), ("basso", "In basso")]),
    ("Colore", &[("bianco", "Bianco"), ("animale", "Come l'animale"), ("ambra", "Ambra"), ("verde", "Verde"), ("azzurro", "Azzurro")]),
];

/// "Mostra l'orologio" e "Data sotto l'ora" di uno schermo (Config::orologio_schermi)
const SI_NO: &[(&str, &str)] = &[("si", "Sì"), ("no", "No")];

/// "Fuso orario" di uno schermo: un'altra città, con il suo nome sotto l'ora (il fuso come
/// lo conosce Intl nella pagina; da ovest a est). Solo per schermo: lo screensaver segue
/// "Tutti gli schermi" e resta all'ora del PC
const FUSI: &[(&str, &str)] = &[
    ("America/Los_Angeles", "Los Angeles"),
    ("America/Mexico_City", "Città del Messico"),
    ("America/Chicago", "Chicago"),
    ("America/New_York", "New York"),
    ("America/Sao_Paulo", "San Paolo"),
    ("America/Argentina/Buenos_Aires", "Buenos Aires"),
    ("UTC", "UTC"),
    ("Europe/London", "Londra"),
    ("Europe/Rome", "Roma"),
    ("Africa/Cairo", "Il Cairo"),
    ("Europe/Moscow", "Mosca"),
    ("Asia/Dubai", "Dubai"),
    ("Asia/Kolkata", "Nuova Delhi"),
    ("Asia/Singapore", "Singapore"),
    ("Asia/Shanghai", "Pechino"),
    ("Asia/Tokyo", "Tokyo"),
    ("Australia/Sydney", "Sydney"),
    ("Pacific/Auckland", "Auckland"),
];

/// la prima voce di "Fuso orario" (un gruppo che "Tutti gli schermi" non ha)
const COME_IL_PC: &str = "Come il PC";

/// i gruppi dell'orologio di uno schermo: (chiave in Config::orologio_schermi, nome del
/// sottomenu, scelte (valore, nome nel menu)); in mezzo quelli di OROLOGIO
fn gruppi_orologio() -> Vec<(&'static str, &'static str, &'static [(&'static str, &'static str)])> {
    let mut v = vec![("mostra", "Mostra l'orologio", SI_NO)];
    for (chiave, (nome, scelte)) in ["stile", "dimensione", "posizione", "colore"].into_iter().zip(OROLOGIO.iter()) {
        v.push((chiave, *nome, *scelte));
    }
    v.push(("data", "Data sotto l'ora", SI_NO));
    v.push(("fuso", "Fuso orario", FUSI));
    v
}

/// "Orologio" > uno schermo (con due o più schermi): un sottomenu per gruppo di gruppi_orologio
pub struct OrologioSchermo {
    id: String,
    /// (chiave, scelte, voci): la prima voce è "Come \"Tutti gli schermi\"", poi una per scelta
    gruppi: Vec<(&'static str, &'static [(&'static str, &'static str)], Vec<CheckMenuItem>)>,
}

/// la scelta di un gruppo di OROLOGIO nelle impostazioni
fn orologio_cfg(cfg: &mut Config, gruppo: usize) -> &mut String {
    match gruppo {
        0 => &mut cfg.orologio_stile,
        1 => &mut cfg.orologio_dimensione,
        2 => &mut cfg.orologio_posizione,
        _ => &mut cfg.orologio_colore,
    }
}

/// aspetto dei widget: (valore per la pagina, nome nel menu)
pub const DIMENSIONI: [(&str, &str); 3] = [("piccoli", "Piccoli"), ("normali", "Normali"), ("grandi", "Grandi")];
pub const CORNICI: [(&str, &str); 3] = [
    ("ascii", "+-- ASCII --+"),
    ("linee", "┌── Linee ──┐"),
    ("arrotondata", "╭── Arrotondata ──╮"),
];

/// durate del pomodoro: (minuti di lavoro, di pausa, di pausa lunga, nome nel menu)
pub const POMODORI: [(u32, u32, u32, &str); 2] =
    [(25, 5, 15, "25 min di lavoro, 5 di pausa"), (50, 10, 30, "50 min di lavoro, 10 di pausa")];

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

pub const JS_STOP: &str = "window.asciiZoo && window.asciiZoo.stop()";
pub const JS_START: &str = "window.asciiZoo && window.asciiZoo.start()";

/// Regole per la pagina dentro l'app: niente rete e niente moduli verso fuori. Le scene
/// dell'utente sono codice scritto da altri e la pagina conosce la nota e le statistiche
/// del PC: così non possono mandarle da nessuna parte. Tutto quello che serve allo
/// sfondo (caratteri, atlante) è già nella pagina o fatto al volo (data:, blob:).
const CSP: &str = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; \
                   img-src data: blob:; font-src data:; connect-src 'none'; media-src 'none'; \
                   frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'";

/// lo sfondo con le regole qui sopra e, prima del motore, le scene dell'utente
fn html_app() -> &'static str {
    static PAGINA: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    PAGINA.get_or_init(|| {
        let meta = format!("<meta charset=\"utf-8\">\n<meta http-equiv=\"Content-Security-Policy\" content=\"{CSP}\">");
        let mut html = HTML.replacen("<meta charset=\"utf-8\">", &meta, 1);
        let scene = crate::scene::script();
        if let Some(i) = html.find("<script>") {
            html.insert_str(i, &scene);
        }
        html
    })
}

/// risposta della pagina: la richiesta del protocollo "zoo" restituisce sempre lo sfondo
pub fn pagina() -> wry::http::Response<std::borrow::Cow<'static, [u8]>> {
    wry::http::Response::builder()
        .header("Content-Type", "text/html; charset=utf-8")
        .header("Content-Security-Policy", CSP)
        .body(std::borrow::Cow::Borrowed(html_app().as_bytes()))
        .unwrap()
}

/// la WebView resta sulla pagina dello sfondo: nessun link o script la porta altrove
pub fn navigazione_permessa(url: String) -> bool {
    url.starts_with(URL) || url.starts_with("zoo://")
}

/// `in_carica`: alimentatore collegato E c'è una batteria (un PC fisso non è mai "in carica",
/// se no con "Koi nello stagno in carica" le koi non lascerebbero mai il posto alla rotazione)
pub fn js_in_carica(in_carica: bool) -> String {
    format!("window.zooSetting && zooSetting('inCarica', {in_carica})")
}

/// valori di CPU, RAM e batteria per il widget "pc" e delle statistiche per nerd
pub fn js_statistiche(v: &serde_json::Value) -> String {
    format!("window.zooSetting && zooSetting('statistiche', {v})")
}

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

/// "Schermo 1, principale (2560×1600)"
fn nome_schermo(n: usize, s: &Schermo) -> String {
    let principale = if n == 0 { ", principale" } else { "" };
    format!("Schermo {}{principale} ({}×{})", n + 1, s.larghezza, s.altezza)
}

pub struct Menus {
    pub animali: Vec<CheckMenuItem>,
    /// "Rotazione > Spenta": spuntata quando c'è un animale fisso
    pub rot_spenta: CheckMenuItem,
    pub rot_tempi: Vec<CheckMenuItem>,
    /// "In rotazione" (per tutti gli schermi), ordine di specie()
    pub rot_specie: Vec<CheckMenuItem>,
    pub nomi: Vec<MenuItem>,
    /// il menu "Sfondo" (vedi riempi_sfondo) e, con due o più schermi, i sottomenu degli schermi
    sfondo_sub: Submenu,
    sfondo_schermi: Vec<SfondoSchermo>,
    /// "Apri la cartella delle scene…" in fondo al menu "Sfondo"
    pub scene_cartella: IconMenuItem,
    /// il sottomenu "La tua foto", sopra "Apri la cartella delle scene…"
    foto_sub: Submenu,
    /// "La tua foto > Scegli la foto…"
    pub foto_scegli: MenuItem,
    /// "La tua foto > Scegli una cartella di foto…"
    pub foto_scegli_cartella: MenuItem,
    /// "Una foto sola" o "Dalla cartella …" (grigia, dice com'è adesso)
    pub foto_dove: MenuItem,
    /// "La tua foto > Foto successiva" (con una cartella)
    pub foto_successiva: MenuItem,
    /// "La tua foto > Cambia foto": un intervallo per voce di FOTO_MINUTI
    pub foto_ogni: Vec<CheckMenuItem>,
    pub nota: MenuItem,
    pub conto: MenuItem,
    pub statistiche: CheckMenuItem,
    /// "Statistiche per nerd": (id della voce, voce)
    pub nerd: Vec<(&'static str, CheckMenuItem)>,
    pub musica: CheckMenuItem,
    /// "Aspetto": dimensione, cornice, sfondo pieno
    pub dimensioni: Vec<CheckMenuItem>,
    pub cornici: Vec<CheckMenuItem>,
    pub sfondo_pieno: CheckMenuItem,
    pub angoli: Vec<CheckMenuItem>,
    pub temi: Vec<CheckMenuItem>,
    /// "Fotogrammi al secondo", stesso ordine di FOTOGRAMMI
    pub fotogrammi: Vec<CheckMenuItem>,
    /// "Pomodoro": il titolo (Windows, macOS) e la prima voce, non cliccabile, mostrano fase e
    /// minuti rimasti; poi Avvia/Pausa/Riprendi
    pub pomodoro_sub: Submenu,
    pub pomodoro_stato: MenuItem,
    pub pomodoro_avvia: MenuItem,
    pub pomodoro_salta: MenuItem,
    pub pomodoro_ferma: MenuItem,
    pub pomodoro_durate: Vec<CheckMenuItem>,
    pub pomodoro_lunga: CheckMenuItem,
    pub widget_sub: Submenu,
    /// "Widget > Schermo": (valore, voce); i primi due sono principale e tutti
    pub widget_schermi: Vec<(String, CheckMenuItem)>,
    widget_schermi_fissi: Vec<(String, CheckMenuItem)>,
    pub clic: CheckMenuItem,
    /// "Gli animali notano il puntatore"
    pub puntatore: CheckMenuItem,
    /// "Orologio" (riempi_orologio, poi di nuovo quando cambiano gli schermi)
    orologio_sub: Submenu,
    /// "Orologio > Mostra l'orologio" (con due o più schermi in "Tutti gli schermi")
    pub orologio: CheckMenuItem,
    /// "Orologio": le scelte dei sottomenu di OROLOGIO, (gruppo, posizione nel gruppo, voce)
    pub orologio_scelte: Vec<(usize, usize, CheckMenuItem)>,
    /// "Orologio > Data sotto l'ora"
    pub orologio_data: CheckMenuItem,
    /// "Orologio" > ogni schermo, con due o più schermi
    orologio_schermi: Vec<OrologioSchermo>,
    /// "Orologio > Sveglia: …" (chiede l'ora e il testo) e "Sveglia ogni giorno", in fondo
    pub sveglia: MenuItem,
    pub sveglia_ogni: CheckMenuItem,
    /// "Neve durante le feste"
    pub neve: CheckMenuItem,
    pub koi: CheckMenuItem,
    pub batteria: CheckMenuItem,
    pub schermo: CheckMenuItem,
    pub coperto: CheckMenuItem,
    pub avvio: CheckMenuItem,
    /// "Usa come screensaver…" (Windows e macOS)
    pub salvaschermo: MenuItem,
    /// Windows e macOS, sottomenu "Screensaver": la scena (id, voce; "rotazione" = tutte) e
    /// "Prova adesso" (su Linux il sottomenu è in salvaschermo_linux.rs)
    #[cfg(any(windows, target_os = "macos"))]
    salva_scene: Vec<(&'static str, CheckMenuItem)>,
    #[cfg(any(windows, target_os = "macos"))]
    salva_prova: MenuItem,
    pub foto: IconMenuItem,
    pub ricarica: IconMenuItem,
    pub esci: IconMenuItem,
    /// in cima al menu, solo quando su GitHub c'è una versione più nuova (vedi
    /// Core::mostra_aggiornamento): apre la pagina per scaricarla
    aggiornamento: IconMenuItem,
    aggiornamento_riga: PredefinedMenuItem,
    /// "Avvisa quando esce una versione nuova"
    pub aggiornamenti: CheckMenuItem,
    /// "Avvisa anche con una notifica a ogni accensione" (grigia con l'avviso spento)
    pub notifica: CheckMenuItem,
}

/// cosa deve fare il programma dopo una voce del menu
/// Da dove viene la foto che la pagina sta preparando
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Arrivo {
    /// scelta dal menu ("Scegli la foto…"): diventa lo sfondo, e un errore si dice
    Scelta,
    /// dalla cartella appena scelta, o "Foto successiva": diventa lo sfondo; un file che non va si salta
    DallaCartella,
    /// la cartella che cambia da sola: prende solo il posto della foto di prima
    Automatica,
}

/// "La tua foto > Cambia foto": (minuti, nome nel menu)
pub const FOTO_MINUTI: [(u32, &str); 5] =
    [(5, "Ogni 5 minuti"), (15, "Ogni 15 minuti"), (30, "Ogni 30 minuti"), (60, "Ogni ora"), (1440, "Ogni giorno")];

pub enum Esito {
    /// impostazione cambiata (e salvata): manda lo script alle pagine, se c'è, e ricontrolla le pause
    Cambiato(Option<String>),
    /// cambiato qualcosa che dipende dallo schermo: a ogni pagina va mandato js_schermo
    Schermi,
    Ricarica,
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

/// impostazioni + menu: la logica del menu, senza finestre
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
    /// ultimo titolo del sottomenu "Pomodoro" (si cambia solo quando cambia)
    pomodoro_titolo: String,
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
}

/// "Rotazione > Spenta": le risposte delle pagine (id dello schermo → sfondo mostrato, 1.. come
/// `animale`), quante se ne aspettano e da quando
struct Fermo {
    attese: usize,
    arrivate: std::collections::BTreeMap<String, u32>,
    da: std::time::Instant,
}

/// lo sfondo che la pagina mostra adesso: 1.. come `animale` nelle impostazioni (0 = non si sa)
const JS_ANIMALE: &str = "(function () { try { return window.AsciiZoo && window.asciiZoo && window.asciiZoo.species \
    ? AsciiZoo.SPECIES.indexOf(asciiZoo.species) + 1 : 0; } catch (e) { return 0; } })()";

impl Core {
    /// `solo_windows`: se mostrare la voce dello screensaver (Windows e macOS)
    pub fn new(solo_windows: bool) -> (Self, Menu) {
        let mut cfg = Config::load();
        // posizioni nel menu "Animale": un file di scena tolto dalla cartella può lasciarle
        // fuori lista, e allora si torna alla rotazione (solo in memoria finché non cambia altro)
        let voci = specie().len() as u32;
        if cfg.animale > voci {
            cfg.animale = 0;
        }
        cfg.animale_schermi.retain(|_, a| *a <= voci);
        let (menu, menus) = build_menu(&cfg, solo_windows);
        let pomodoro = Pomodoro::new(durate(&cfg));
        let mut core = Self {
            cfg,
            menus,
            schermi: Vec::new(),
            tema_pagina: "scuro",
            nerd: Nerd::default(),
            musica: Riproduzione::default(),
            pomodoro,
            pomodoro_titolo: String::new(),
            animale_mostrato: Default::default(),
            menu: menu.clone(),
            controllo: Default::default(),
            avviso_nel_menu: false,
            notifica: Default::default(),
            foto: crate::foto_sfondo::carica(),
            foto_da_ridurre: None,
            foto_in_arrivo: None,
            foto_prova: std::env::var_os("ASCII_ZOO_FOTO_PROVA").map(Into::into),
            foto_arrivo: Arrivo::Scelta,
            foto_cartella: None,
            foto_cambio: std::time::Instant::now(),
        };
        // la cartella delle foto: se c'è ancora, si riparte da lì (la foto di adesso resta finché
        // non è ora di cambiarla); se è sparita resta l'ultima foto
        if !core.cfg.foto_cartella.is_empty() {
            core.foto_cartella = crate::foto_sfondo::Cartella::apri(std::path::Path::new(&core.cfg.foto_cartella));
            core.foto_cambio = std::time::Instant::now() + core.ogni_foto();
        }
        core.segna_foto();
        core.orologio_al_salvaschermo();
        core.mostra_aggiornamento();
        core.tema_pagina = core.tema_ora();
        zoo_log!("tema: {} (alla pagina: {})", core.cfg.tema, core.tema_pagina);
        (core, menu)
    }

    /// Il tema da mandare alle pagine adesso. Con "Come il sistema" lo si chiede al sistema
    /// (registro di Windows, aspetto di macOS, portale o impostazioni di GNOME su Linux).
    fn tema_ora(&self) -> &'static str {
        match self.cfg.tema.as_str() {
            "chiaro" => "chiaro",
            "sistema" => match tema::scuro() {
                Some(true) => "scuro",
                Some(false) => "chiaro",
                None => "auto",
            },
            _ => "scuro",
        }
    }

    pub fn js_tema(&self) -> String {
        format!("window.zooSetting && zooSetting('tema', '{}')", self.tema_pagina)
    }

    /// puntatore e clic per la pagina (i clic contano solo dove la pagina li riceve: Linux, modo strato)
    pub fn js_puntatore(&self) -> String {
        format!(
            "if (window.zooSetting) {{ zooSetting('puntatore', {}); zooSetting('clic', {}); }}",
            self.cfg.puntatore, self.cfg.clic_desktop
        )
    }

    /// La tua foto per la pagina ('' = nessuna)
    pub fn js_foto(&self) -> String {
        let url = serde_json::to_string(self.foto.as_deref().unwrap_or("")).unwrap_or_else(|_| "''".into());
        format!("window.zooSetting && zooSetting('foto', {url})")
    }

    /// La posizione di "La tua foto" nel menu "Sfondo" (come `animale`: 1.., 0 = rotazione)
    fn posizione_foto() -> u32 {
        specie().iter().position(|s| s.id == crate::foto_sfondo::ID).map_or(0, |i| i as u32 + 1)
    }

    /// "Scegli la foto…": la finestra per scegliere il file, poi la pagina la riduce. Una foto
    /// sola: la cartella, se c'era, non si usa più
    fn scegli_foto(&mut self) -> Esito {
        let Some(p) = dialog::scegli_foto() else { return Esito::Niente };
        self.usa_cartella(None);
        self.prendi_foto(&p, Arrivo::Scelta)
    }

    /// "Scegli una cartella di foto…": le sue immagini a turno, a partire da subito
    fn scegli_cartella(&mut self, dir: Option<std::path::PathBuf>) -> Esito {
        let Some(dir) = dir.or_else(dialog::scegli_cartella) else { return Esito::Niente };
        match crate::foto_sfondo::Cartella::apri(&dir) {
            Some(c) => {
                zoo_log!("la tua foto: cartella {} ({} immagini)", dir.display(), c.quante());
                self.usa_cartella(Some(c));
                self.foto_successiva(Arrivo::DallaCartella)
            }
            None => {
                dialog::avviso("ASCII Zoo", &format!("La tua foto: nella cartella {} non trovo immagini (JPEG, PNG, WebP, GIF, BMP).", dir.display()));
                Esito::Niente
            }
        }
    }

    /// la cartella delle foto (None = una foto sola), nelle impostazioni e nel menu
    fn usa_cartella(&mut self, c: Option<crate::foto_sfondo::Cartella>) {
        self.cfg.foto_cartella = c.as_ref().map(|c| c.dir.to_string_lossy().into_owned()).unwrap_or_default();
        self.foto_cartella = c;
        self.foto_cambio = std::time::Instant::now() + self.ogni_foto();
        self.cfg.save();
        self.segna_foto();
    }

    /// le voci di "La tua foto" che servono solo con una cartella
    fn segna_foto(&self) {
        let m = &self.menus;
        let c = self.foto_cartella.as_ref();
        m.foto_dove.set_text(match c {
            Some(c) => format!("Dalla cartella {}", c.dir.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()),
            None => "Una foto sola".to_string(),
        });
        m.foto_successiva.set_enabled(c.is_some());
        for (item, (minuti, _)) in m.foto_ogni.iter().zip(FOTO_MINUTI.iter()) {
            item.set_enabled(c.is_some());
            item.set_checked(*minuti == self.cfg.foto_minuti);
        }
    }

    /// ogni quanto cambia la foto della cartella (ASCII_ZOO_FOTO_OGNI_SECONDI per le prove)
    fn ogni_foto(&self) -> std::time::Duration {
        let prova = std::env::var("ASCII_ZOO_FOTO_OGNI_SECONDI").ok().and_then(|s| s.parse::<u64>().ok());
        std::time::Duration::from_secs(prova.unwrap_or(self.cfg.foto_minuti.max(1) as u64 * 60))
    }

    /// la prossima foto della cartella (una che non si legge si salta)
    fn foto_successiva(&mut self, arrivo: Arrivo) -> Esito {
        self.foto_cambio = std::time::Instant::now() + self.ogni_foto();
        let quante = self.foto_cartella.as_ref().map_or(0, |c| c.quante()).max(1);
        for _ in 0..quante {
            let Some(p) = self.foto_cartella.as_mut().and_then(|c| c.prossima()) else { break };
            if let Esito::RiduciFoto = self.prendi_foto(&p, arrivo) {
                return Esito::RiduciFoto;
            }
        }
        zoo_log!("la tua foto: nella cartella non c'è nessuna immagine che si possa leggere");
        Esito::Niente
    }

    fn prendi_foto(&mut self, p: &std::path::Path, arrivo: Arrivo) -> Esito {
        match crate::foto_sfondo::leggi(p) {
            Ok(url) => {
                zoo_log!("la tua foto: {} ({} caratteri da ridurre)", p.display(), url.len());
                self.foto_da_ridurre = Some(url);
                self.foto_arrivo = arrivo;
                Esito::RiduciFoto
            }
            Err(e) => {
                zoo_log!("la tua foto: {}: {e}", p.display());
                // solo per una foto scelta: dalla cartella si passa alla prossima senza disturbare
                if arrivo == Arrivo::Scelta {
                    dialog::avviso("ASCII Zoo", &format!("La tua foto: {e}."));
                }
                Esito::Niente
            }
        }
    }

    /// Manda la foto scelta alla pagina del primo schermo, che la riduce (foto_sfondo.rs)
    pub fn riduci_foto(&mut self, webview: Option<&wry::WebView>) {
        let Some(url) = self.foto_da_ridurre.take() else { return };
        let Some(wv) = webview else {
            if self.foto_arrivo == Arrivo::Scelta {
                dialog::avviso("ASCII Zoo", "La tua foto: non c'è nessuno sfondo aperto che possa prepararla.");
            }
            return;
        };
        match crate::foto_sfondo::riduci(wv, &url) {
            Ok(()) => self.foto_in_arrivo = Some(crate::foto_sfondo::InArrivo::nuova()),
            Err(e) => zoo_log!("la tua foto: la pagina non la prende: {e}"),
        }
    }

    /// "La tua foto" si può vedere adesso: è lo sfondo (di tutti o di uno schermo) oppure è
    /// in rotazione
    fn foto_visibile(&self) -> bool {
        let p = Self::posizione_foto();
        self.cfg.animale == p
            || self.cfg.animale_schermi.values().any(|a| *a == p)
            || (self.gira_qualcosa() && !self.cfg.rotazione_escluse.iter().any(|e| e == crate::foto_sfondo::ID))
    }

    /// A ogni giro: se la pagina ha finito di ridurre la foto la si salva e la si mostra (se
    /// scelta dal menu diventa anche lo sfondo); con una cartella, quando è ora, la prossima.
    /// Restituisce lo script per tutte le pagine (poi va mandato anche js_schermo)
    pub fn foto_pronta(&mut self, webview: Option<&wry::WebView>) -> Option<String> {
        if let Some(p) = self.foto_prova.as_ref().filter(|_| webview.is_some() && ms_dall_avvio() > 5000).cloned() {
            self.foto_prova = None;
            let esito = if p.is_dir() { self.scegli_cartella(Some(p)) } else { self.prendi_foto(&p, Arrivo::Scelta) };
            if let Esito::RiduciFoto = esito {
                self.riduci_foto(webview);
            }
            return None;
        }
        if self.foto_in_arrivo.is_none() {
            // la cartella: la prossima foto, solo se La tua foto si può vedere
            let ora = self.foto_cartella.is_some() && std::time::Instant::now() >= self.foto_cambio;
            if ora && self.foto_visibile() && webview.is_some() {
                if let Esito::RiduciFoto = self.foto_successiva(Arrivo::Automatica) {
                    self.riduci_foto(webview);
                }
            } else if ora {
                self.foto_cambio = std::time::Instant::now() + self.ogni_foto();
            }
            return None;
        }
        let esito = self.foto_in_arrivo.as_mut()?.giro(webview)?;
        self.foto_in_arrivo = None;
        let salvata = esito.and_then(|url| crate::foto_sfondo::salva(&url).map(|_| url));
        match salvata {
            Ok(url) => {
                self.foto = Some(url);
                // scelta dal menu (una foto o una cartella): si vede subito, "La tua foto"
                // diventa lo sfondo (di tutti gli schermi che non ne hanno uno loro); quella
                // che cambia da sola prende solo il posto di quella di prima
                if self.foto_arrivo != Arrivo::Automatica {
                    let p = Self::posizione_foto();
                    self.cfg.animale = p;
                    // anche sugli schermi che avevano uno sfondo loro: la foto scelta si vede ovunque
                    self.cfg.animale_schermi.values_mut().for_each(|a| *a = p);
                    self.segna_animale();
                    self.segna_sfondo_schermi();
                    self.cfg.save();
                }
                Some(self.js_foto())
            }
            Err(e) => {
                zoo_log!("la tua foto: {e}");
                if self.foto_arrivo == Arrivo::Scelta {
                    dialog::avviso("ASCII Zoo", &format!("La tua foto: {e}."));
                } else {
                    // dalla cartella: al prossimo giro la prossima
                    self.foto_cambio = std::time::Instant::now();
                }
                None
            }
        }
    }

    /// Con "Come il sistema", da chiamare ogni pochi secondi: lo script per le pagine se il
    /// tema del sistema è cambiato dall'ultima volta, se no None.
    pub fn tema_cambiato(&mut self) -> Option<String> {
        if self.cfg.tema != "sistema" {
            return None;
        }
        let ora = self.tema_ora();
        if ora == self.tema_pagina {
            return None;
        }
        zoo_log!("tema del sistema: {ora}");
        self.tema_pagina = ora;
        Some(self.js_tema())
    }

    /// i nomi come oggetto JSON: serde_json mette gli escape, quindi apostrofi e
    /// virgolette nei nomi non rompono lo script
    pub fn js_nomi(&self) -> String {
        let nomi = serde_json::to_string(&self.cfg.nomi).unwrap_or_else(|_| "{}".into());
        format!("window.zooSetting && zooSetting('nomi', {nomi})")
    }

    /// ASCII_ZOO_FOTOGRAMMI=n (da 2 a 60) vale più del menu, senza cambiare le impostazioni:
    /// per linux/prestazioni.sh, che misura a 30, 15 e 5 fotogrammi al secondo
    pub fn js_fotogrammi(&self) -> String {
        let n = std::env::var("ASCII_ZOO_FOTOGRAMMI")
            .ok()
            .and_then(|v| v.parse::<u32>().ok())
            .filter(|n| (2..=60).contains(n))
            .unwrap_or(self.cfg.fotogrammi);
        format!("window.zooSetting && zooSetting('fps', {n})")
    }

    /// L'orologio di uno schermo: acceso o spento e l'aspetto (stile, dimensione, posizione,
    /// colore, data, fuso orario), con le scelte sue se ci sono due o più schermi
    fn orologio_di(&self, schermo: &str) -> (bool, serde_json::Value) {
        let c = &self.cfg;
        let sue = if self.schermi.len() >= 2 { c.orologio_schermi.get(schermo) } else { None };
        let suo = |k: &str| sue.and_then(|x| x.get(k)).map(String::as_str);
        let si = |k: &str, tutti: bool| suo(k).map_or(tutti, |v| v == "si");
        let fuso = suo("fuso").and_then(|f| FUSI.iter().find(|x| x.0 == f));
        let v = serde_json::json!({
            "stile": suo("stile").unwrap_or(&c.orologio_stile),
            "dimensione": suo("dimensione").unwrap_or(&c.orologio_dimensione),
            "posizione": suo("posizione").unwrap_or(&c.orologio_posizione),
            "colore": suo("colore").unwrap_or(&c.orologio_colore),
            "data": si("data", c.orologio_data),
            "fuso": fuso.map_or("", |f| f.0),
            "citta": fuso.map_or("", |f| f.1),
        });
        (si("mostra", c.orologio), v)
    }

    pub fn js_orologio(&self, schermo: &str) -> String {
        format!("window.zooSetting && zooSetting('orologio', {})", self.orologio_di(schermo).0)
    }

    /// Windows e macOS: lo screensaver (il .scr, o il modulo di macOS) legge le sue impostazioni
    /// da screensaver.json; il suo orologio prende lo stesso aspetto di quello dello sfondo. Si
    /// scrive solo se cambia qualcosa (con l'orologio di serie il file non serve). Su Linux
    /// l'aspetto arriva allo screensaver come argomento (salvaschermo_linux.rs)
    #[cfg(any(windows, target_os = "macos"))]
    fn orologio_al_salvaschermo(&self) {
        let (mut c, k) = (ascii_dreams::Config::carica(), &self.cfg);
        if (&c.orologio_stile, &c.orologio_dimensione, &c.orologio_colore, c.orologio_data)
            == (&k.orologio_stile, &k.orologio_dimensione, &k.orologio_colore, k.orologio_data)
        {
            return;
        }
        c.orologio_stile = k.orologio_stile.clone();
        c.orologio_dimensione = k.orologio_dimensione.clone();
        c.orologio_colore = k.orologio_colore.clone();
        c.orologio_data = k.orologio_data;
        if let Err(e) = c.salva() {
            zoo_log!("screensaver: l'orologio non è salvato: {e}");
        }
    }
    #[cfg(target_os = "linux")]
    fn orologio_al_salvaschermo(&self) {}

    /// l'aspetto dell'orologio di uno schermo (stile, dimensione, posizione, colore, data, fuso)
    pub fn js_orologio_aspetto(&self, schermo: &str) -> String {
        format!("window.zooSetting && zooSetting('orologioAspetto', {})", self.orologio_di(schermo).1)
    }

    /// la neve delle feste; ASCII_ZOO_NEVE=sempre la fa cadere anche fuori stagione (per le prove)
    pub fn js_neve(&self) -> String {
        let v = if !self.cfg.neve_feste {
            "false"
        } else if std::env::var("ASCII_ZOO_NEVE").as_deref() == Ok("sempre") {
            "'sempre'"
        } else {
            "true"
        };
        format!("window.zooSetting && zooSetting('neve', {v})")
    }

    pub fn js_rotazione(&self, schermo: &str) -> String {
        let escluse = self.escluse_di(schermo);
        let specie: Vec<&str> = specie().iter().map(|s| s.id).filter(|id| !escluse.iter().any(|e| e == id)).collect();
        let rot = serde_json::json!({ "secondi": self.cfg.rotazione_secondi, "specie": specie });
        format!("window.zooSetting && zooSetting('rotazione', {rot})")
    }

    /// i widget si vedono su questo schermo?
    fn widget_qui(&self, schermo: &str) -> bool {
        let scelta = self.cfg.widget_schermo.as_str();
        if scelta == TUTTI {
            return true;
        }
        // schermo scelto non collegato (o "principale"): vale il principale
        let scelta_c = self.schermi.iter().any(|s| s.id == scelta);
        if scelta_c {
            scelta == schermo
        } else {
            self.schermi.first().is_none_or(|s| s.id == schermo)
        }
    }

    /// i widget per uno schermo (spenti dove non devono vedersi)
    pub fn js_widget(&self, schermo: &str) -> String {
        let c = &self.cfg;
        let qui = self.widget_qui(schermo);
        let conto = (qui && !c.conto_data.is_empty())
            .then(|| serde_json::json!({ "data": c.conto_data, "etichetta": c.conto_etichetta }));
        let nerd: Vec<&str> =
            if qui { c.widget_nerd.iter().map(String::as_str).filter(|id| nerd::disponibile(id)).collect() } else { Vec::new() };
        let w = serde_json::json!({
            "qui": qui,
            "nota": if qui { c.nota.as_str() } else { "" },
            "conto": conto,
            "statistiche": qui && c.widget_statistiche,
            "nerd": nerd,
            "musica": qui && c.widget_musica,
            "angolo": c.widget_angolo,
            "dimensione": c.widget_dimensione,
            "cornice": c.widget_cornice,
            "sfondo": if c.widget_sfondo_pieno { "pieno" } else { "trasparente" },
        });
        format!("window.zooSetting && zooSetting('widget', {w})")
    }

    /// Il giro periodico dei widget (ogni ~2 secondi, dal controllo delle pause di ogni
    /// piattaforma): restituisce gli script da mandare a tutte le pagine. `visibile`: c'è
    /// almeno uno schermo non in pausa; se no non si legge niente.
    pub fn giro(&mut self, stats: &mut Stats, visibile: bool) -> Vec<String> {
        let mut js = Vec::new();
        let c = &self.cfg;
        let nerd_su = c.widget_nerd.iter().any(|id| nerd::disponibile(id));
        if visibile && (c.widget_statistiche || nerd_su) {
            let mut v = serde_json::Map::new();
            if c.widget_statistiche {
                if let serde_json::Value::Object(m) = stats.leggi() {
                    v = m;
                }
            }
            self.nerd.leggi(&c.widget_nerd, &mut v);
            js.push(js_statistiche(&v.into()));
        } else if !nerd_su {
            // spente: sysinfo libera quello che aveva
            self.nerd.leggi(&[], &mut serde_json::Map::new());
        }
        js.extend(self.musica.giro(self.cfg.widget_musica, visibile));
        // il pomodoro va avanti anche con lo sfondo in pausa: il tempo passa lo stesso
        if self.pomodoro.controlla(adesso_ms()) {
            js.push(self.js_pomodoro());
        }
        self.aggiorna_menu_pomodoro();
        js.extend(self.controlla_sveglia());
        if let Some(v) = self.controllo.giro(self.cfg.controlla_aggiornamenti, self.cfg.aggiornamenti_ultimo) {
            // (la versione finta delle prove non resta nelle impostazioni)
            if crate::aggiornamenti::finta().is_none() {
                self.cfg.aggiornamenti_ultimo = crate::aggiornamenti::adesso();
                self.cfg.versione_disponibile = v;
                self.cfg.save();
            }
        }
        // anche a ogni giro: su Windows la voce non si mette né si toglie a menu aperto
        self.mostra_aggiornamento();
        js
    }

    /// la voce "È uscita la versione…" in cima al menu: c'è solo se l'ultima versione trovata
    /// su GitHub è più nuova di questa (e l'avviso è acceso)
    fn mostra_aggiornamento(&mut self) {
        let finta = crate::aggiornamenti::finta();
        let v = finta.as_ref().unwrap_or(&self.cfg.versione_disponibile);
        let mostra = self.cfg.controlla_aggiornamenti && crate::aggiornamenti::piu_nuova(v);
        // anche una notifica di sistema, una volta in ogni avvio (riprovando finché il
        // sistema non la mostra)
        self.notifica.giro((mostra && self.cfg.notifica_aggiornamenti).then_some(v.as_str()));
        let m = &self.menus;
        if mostra {
            m.aggiornamento.set_text(voce(&format!("È uscita la versione {v}: scaricala…")));
        }
        if mostra == self.avviso_nel_menu {
            return;
        }
        // Windows: cambiare le voci di un menu mentre TrackPopupMenu lo mostra lo lascia
        // disegnato a metà; lo si fa al prossimo giro, a menu chiuso
        #[cfg(windows)]
        if crate::win::menu::aperto() {
            return;
        }
        if mostra {
            let r = self.menu.insert(&m.aggiornamento, 0).and_then(|_| self.menu.insert(&m.aggiornamento_riga, 1));
            zoo_log!("aggiornamenti: nel menu la versione {v} ({r:?})");
        } else {
            let r = self.menu.remove(&m.aggiornamento).and_then(|_| self.menu.remove(&m.aggiornamento_riga));
            zoo_log!("aggiornamenti: voce tolta dal menu ({r:?})");
        }
        self.avviso_nel_menu = mostra;
    }

    /// zooSetting('pomodoro', …): a tutte le pagine; lo mostrano quelle con i widget
    pub fn js_pomodoro(&self) -> String {
        format!("window.zooSetting && zooSetting('pomodoro', {})", self.pomodoro.json())
    }

    /// Testi delle voci del pomodoro, aggiornati al minuto: "Pomodoro: lavoro, 23 min" nel
    /// titolo del sottomenu, "Lavoro: ancora 23 min" nella prima voce (su Linux il titolo di
    /// un sottomenu non si può cambiare: muda mette l'etichetta dentro un contenitore GTK) e
    /// Avvia, Pausa o Riprendi nella seconda.
    fn aggiorna_menu_pomodoro(&mut self) {
        let p = &self.pomodoro;
        let minuti = p.rimasto(adesso_ms()).map(|ms| ms.div_ceil(60_000));
        let fase = p.fase.nome();
        let (titolo, stato, voce) = match (p.stato, minuti) {
            (Stato::InCorso { .. }, Some(m)) => {
                (format!("Pomodoro: {fase}, {m} min"), format!("{}: ancora {m} min", maiuscola(fase)), "Pausa")
            }
            (Stato::InPausa { .. }, Some(m)) => (
                format!("Pomodoro: {fase} in pausa, {m} min"),
                format!("{} in pausa: mancano {m} min", maiuscola(fase)),
                "Riprendi",
            ),
            _ => ("Pomodoro".to_string(), "Fermo".to_string(), "Avvia"),
        };
        if titolo == self.pomodoro_titolo {
            return;
        }
        let m = &self.menus;
        m.pomodoro_sub.set_text(self::voce(&titolo));
        m.pomodoro_stato.set_text(&stato);
        m.pomodoro_avvia.set_text(voce);
        let attivo = p.stato != Stato::Fermo;
        m.pomodoro_salta.set_enabled(attivo);
        m.pomodoro_ferma.set_enabled(attivo);
        self.pomodoro_titolo = titolo;
    }

    /// l'animale di uno schermo: il suo, se scelto, se no quello di "Animale"
    /// (con un solo schermo vale sempre quello di "Sfondo": non c'è un menu per lo schermo)
    pub fn animale_di(&self, schermo: &str) -> u32 {
        let suo = if self.schermi.len() >= 2 { self.cfg.animale_schermi.get(schermo) } else { None };
        suo.copied().unwrap_or(self.cfg.animale)
    }

    /// gli sfondi tolti dalla rotazione su uno schermo: i suoi, se li ha (e ci sono due o più
    /// schermi), se no quelli di tutti
    fn escluse_di(&self, schermo: &str) -> &[String] {
        let sue = if self.schermi.len() >= 2 { self.cfg.rotazione_escluse_schermi.get(schermo) } else { None };
        sue.unwrap_or(&self.cfg.rotazione_escluse)
    }

    /// le impostazioni che cambiano da schermo a schermo (e la rotazione, che cambia insieme
    /// all'animale quando si sceglie "Rotazione > Spenta" o un intervallo): widget, orologio,
    /// sfondo
    pub fn js_schermo(&self, schermo: &str) -> [String; 5] {
        [
            self.js_widget(schermo),
            self.js_rotazione(schermo),
            self.js_orologio_aspetto(schermo),
            self.js_orologio(schermo),
            format!("window.zooSetting && zooSetting('animale', {})", self.animale_di(schermo)),
        ]
    }

    /// le spunte di "Animale" e "Rotazione" secondo la configurazione: con un animale fisso
    /// la rotazione è "Spenta", se no è spuntato il suo intervallo
    fn segna_animale(&self) {
        let m = &self.menus;
        for (k, item) in m.animali.iter().enumerate() {
            item.set_checked(k as u32 == self.cfg.animale);
        }
        m.rot_spenta.set_checked(self.cfg.animale != 0);
        for (item, (secondi, _)) in m.rot_tempi.iter().zip(INTERVALLI.iter()) {
            item.set_checked(self.cfg.animale == 0 && *secondi == self.cfg.rotazione_secondi);
        }
    }

    /// "Rotazione > Spenta": c'è qualcosa che gira? Tutti gli schermi ("A rotazione") o, con
    /// due o più schermi, uno con "A rotazione" suo
    fn gira_qualcosa(&self) -> bool {
        self.cfg.animale == 0 || (self.schermi.len() >= 2 && self.cfg.animale_schermi.values().any(|a| *a == 0))
    }

    /// "Rotazione > Spenta": chiede a ogni schermo (id, pagina) che sfondo mostra; le risposte
    /// arrivano dopo e le applica `risposta_animale`
    pub fn chiedi_animale<'a>(&self, pagine: impl Iterator<Item = (&'a str, &'a wry::WebView)>) {
        let pagine: Vec<_> = pagine.collect();
        if let Ok(mut m) = self.animale_mostrato.lock() {
            *m = Some(Fermo { attese: pagine.len(), arrivate: Default::default(), da: std::time::Instant::now() });
        }
        for (id, webview) in pagine {
            let mostrato = self.animale_mostrato.clone();
            let id = id.to_string();
            let fatto = webview.evaluate_script_with_callback(JS_ANIMALE, move |r| {
                let i = r.trim().parse::<u32>().unwrap_or(0);
                if (1..=specie().len() as u32).contains(&i) {
                    if let Ok(mut m) = mostrato.lock() {
                        if let Some(f) = m.as_mut() {
                            f.arrivate.insert(id.clone(), i);
                        }
                    }
                }
            });
            if let Err(e) = fatto {
                zoo_log!("rotazione: la pagina non risponde: {e}");
            }
        }
    }

    /// Le risposte di `chiedi_animale`, quando sono arrivate tutte (o dopo un secondo quelle che
    /// ci sono): ogni schermo resta sullo sfondo che mostrava. "Tutti gli schermi" prende
    /// quello del primo schermo; un altro schermo che ne mostrava uno diverso (la sua lista in
    /// rotazione, la sua "A rotazione") lo tiene come scelta sua. true = le pagine vanno
    /// aggiornate (`js_schermo`)
    pub fn risposta_animale(&mut self) -> bool {
        let fermo = {
            let Ok(mut m) = self.animale_mostrato.lock() else { return false };
            let Some(f) = m.as_ref() else { return false };
            let tutte = f.arrivate.len() >= f.attese;
            let tardi = f.da.elapsed() > std::time::Duration::from_secs(1);
            if !tutte && !tardi {
                return false;
            }
            let f = m.take();
            match f {
                Some(f) if !f.arrivate.is_empty() => f,
                _ => {
                    zoo_log!("rotazione: nessuna pagina ha detto che sfondo mostra");
                    return false;
                }
            }
        };
        let primo = self.schermi.first().and_then(|s| fermo.arrivate.get(&s.id)).or_else(|| fermo.arrivate.values().next());
        if self.cfg.animale == 0 {
            if let Some(&i) = primo {
                self.cfg.animale = i;
            }
        }
        if self.schermi.len() >= 2 {
            for (id, &i) in &fermo.arrivate {
                let tiene = match self.cfg.animale_schermi.get(id) {
                    Some(0) => true,
                    None => i != self.cfg.animale,
                    Some(_) => false,
                };
                if tiene {
                    self.cfg.animale_schermi.insert(id.clone(), i);
                }
            }
        }
        for (id, i) in &fermo.arrivate {
            zoo_log!("rotazione spenta: {id} resta su {}", specie().get(*i as usize - 1).map(|s| s.id).unwrap_or("?"));
        }
        self.segna_animale();
        self.segna_sfondo_schermi();
        self.cfg.save();
        true
    }

    /// le spunte di "Sfondo" > ogni schermo secondo la configurazione
    fn segna_sfondo_schermi(&self) {
        for ss in &self.menus.sfondo_schermi {
            let attuale = self.cfg.animale_schermi.get(&ss.id).map(|a| *a as usize + 1).unwrap_or(0);
            for (j, v) in ss.voci.iter().enumerate() {
                v.set_checked(j == attuale);
            }
        }
    }

    /// Le impostazioni di uno schermo come script che la WebView esegue prima della pagina
    /// (`with_initialization_script`): la pagina le applica prima del primo fotogramma
    /// (ZOO_INIZIO), così lo sfondo compare già con il tema, lo sfondo scelto, l'orologio e i
    /// widget giusti, invece di partire con quelli di serie e cambiarli appena caricato. Le
    /// stesse impostazioni arrivano comunque a pagina caricata (push_settings).
    pub fn script_iniziale(&self, schermo: &str) -> String {
        let in_carica = crate::power::on_ac() && crate::power::ha_batteria();
        let mut s = String::from("window.ZOO_INIZIO = function () {\n");
        for c in self.js_tutto(in_carica, schermo) {
            s.push_str("  try { ");
            s.push_str(&c);
            s.push_str("; } catch (e) {}\n");
        }
        s.push_str("};\n");
        s
    }

    /// tutte le impostazioni di uno schermo, da mandare quando la sua pagina ha finito di caricare
    /// (`in_carica`: vedi js_in_carica)
    pub fn js_tutto(&self, in_carica: bool, schermo: &str) -> Vec<String> {
        let mut v = vec![
            self.js_tema(),
            self.js_fotogrammi(),
            // su Linux i fotogrammi agganciati agli aggiornamenti dello schermo: il timer di
            // WebKitGTK è impreciso e l'animazione scattava (vedi _loop nella pagina)
            format!("window.zooSetting && zooSetting('vsync', {})", cfg!(target_os = "linux")),
            self.js_nomi(),
            self.js_rotazione(schermo),
            self.js_neve(),
            format!(
                "if (window.zooSetting) {{ zooSetting('inCarica', {in_carica}); zooSetting('koiInCarica', {}); }}",
                self.cfg.koi_in_carica
            ),
        ];
        v.push(self.js_foto());
        v.push(self.js_puntatore());
        // per le prove: Giorno e notte a un'altra ora (ASCII_ZOO_ORA=06:30 o "veloce")
        if let Ok(ora) = std::env::var("ASCII_ZOO_ORA") {
            v.push(format!("window.zooSetting && zooSetting('oraFinta', {})", serde_json::to_string(&ora).unwrap_or_default()));
        }
        v.extend(self.js_schermo(schermo));
        // quello che vive nel programma e non nella pagina: torna dopo "Ricarica sfondo"
        v.push(self.musica.js_attuale());
        v.push(self.js_pomodoro());
        v
    }

    /// Gli schermi collegati, il principale per primo. Rifà le voci del menu che
    /// dipendono dagli schermi (solo se sono cambiati).
    pub fn set_schermi(&mut self, schermi: Vec<Schermo>) {
        if schermi == self.schermi {
            return;
        }
        let m = &mut self.menus;
        for (id, item) in m.widget_schermi.drain(..) {
            if id == PRINCIPALE || id == TUTTI {
                m.widget_schermi_fissi.push((id, item));
            } else {
                let _ = m.widget_sub.remove(&item);
            }
        }
        m.widget_schermi.append(&mut m.widget_schermi_fissi);
        for (n, s) in schermi.iter().enumerate() {
            let item = CheckMenuItem::new(nome_schermo(n, s), true, false, None);
            let _ = m.widget_sub.append(&item);
            m.widget_schermi.push((s.id.clone(), item));
        }
        riempi_sfondo(m, &self.cfg, &schermi);
        riempi_orologio(m, &self.cfg, &schermi);
        self.schermi = schermi;
        self.segna_widget_schermo();
    }

    /// mette la spunta sulla voce giusta di "Widget > Schermo"
    fn segna_widget_schermo(&self) {
        let scelta = &self.cfg.widget_schermo;
        let esiste = self.schermi.iter().any(|s| &s.id == scelta) || scelta == TUTTI;
        for (id, item) in &self.menus.widget_schermi {
            item.set_checked(if esiste { id == scelta } else { id == PRINCIPALE });
        }
    }

    pub fn on_menu(&mut self, id: &str) -> Esito {
        let m = &self.menus;
        if id == m.scene_cartella.id().0 {
            crate::scene::apri_cartella();
            return Esito::Niente;
        }
        if id == m.foto_scegli.id().0 {
            return self.scegli_foto();
        }
        if id == m.foto_scegli_cartella.id().0 {
            return self.scegli_cartella(None);
        }
        if id == m.foto_successiva.id().0 {
            return self.foto_successiva(Arrivo::DallaCartella);
        }
        if let Some(i) = m.foto_ogni.iter().position(|x| x.id().0 == id) {
            self.cfg.foto_minuti = FOTO_MINUTI[i].0;
            self.foto_cambio = std::time::Instant::now() + self.ogni_foto();
            self.cfg.save();
            self.segna_foto();
            return Esito::Niente;
        }
        if id == m.aggiornamento.id().0 {
            crate::aggiornamenti::apri_pagina();
            return Esito::Niente;
        }
        if id == m.aggiornamenti.id().0 {
            self.cfg.controlla_aggiornamenti = m.aggiornamenti.is_checked();
            m.notifica.set_enabled(self.cfg.controlla_aggiornamenti);
            self.mostra_aggiornamento();
            self.cfg.save();
            return Esito::Niente;
        }
        if id == m.notifica.id().0 {
            self.cfg.notifica_aggiornamenti = m.notifica.is_checked();
            self.cfg.save();
            return Esito::Niente;
        }
        if id == m.sveglia.id().0 {
            if self.chiedi_sveglia() {
                self.menus.sveglia.set_text(etichetta_sveglia(&self.cfg));
                self.cfg.save();
            }
            return Esito::Niente;
        }
        if id == m.sveglia_ogni.id().0 {
            self.cfg.sveglia_ogni_giorno = m.sveglia_ogni.is_checked();
            self.cfg.save();
            return Esito::Niente;
        }
        #[cfg(any(windows, target_os = "macos"))]
        if let Some(i) = m.salva_scene.iter().position(|(_, v)| v.id().0 == id) {
            // la scena dello screensaver: va nelle sue impostazioni (screensaver.json, che
            // su macOS il modulo legge anche dalla sua sandbox: vedi dreams/src/config.rs)
            for (k, (_, v)) in m.salva_scene.iter().enumerate() {
                v.set_checked(k == i);
            }
            let mut c = ascii_dreams::Config::carica();
            c.scena = m.salva_scene[i].0.to_string();
            if let Err(e) = c.salva() {
                zoo_log!("screensaver: impostazioni non salvate: {e}");
            }
            return Esito::Niente;
        }
        #[cfg(windows)]
        if id == m.salva_prova.id().0 {
            // lo screensaver si chiude se non è in primo piano: dopo il clic sul menu
            // l'app può darglielo
            if let Ok(exe) = std::env::current_exe() {
                if let Ok(figlio) = std::process::Command::new(exe).arg("/s").spawn() {
                    unsafe {
                        let _ = windows::Win32::UI::WindowsAndMessaging::AllowSetForegroundWindow(figlio.id());
                    }
                }
            }
            return Esito::Niente;
        }
        // macOS: il modulo dello screensaver, a tutto schermo, in un processo a parte (mac.rs)
        #[cfg(target_os = "macos")]
        if id == m.salva_prova.id().0 {
            if let Ok(exe) = std::env::current_exe() {
                if let Err(e) = std::process::Command::new(exe).arg("--salvaschermo").spawn() {
                    zoo_log!("screensaver: non parte: {e}");
                }
            }
            return Esito::Niente;
        }
        if let Some(i) = m.animali.iter().position(|x| x.id().0 == id) {
            // "La tua foto" senza una foto: prima la si sceglie (poi diventa lo sfondo)
            if i as u32 == Self::posizione_foto() && self.foto.is_none() {
                self.segna_animale();
                return self.scegli_foto();
            }
            self.cfg.animale = i as u32;
            self.segna_animale();
            self.cfg.save();
            return Esito::Schermi;
        }
        // "Rotazione > Spenta": resta l'animale di adesso, che sa solo la pagina. Le spunte
        // restano com'erano finché non risponde (il menu le cambia da solo al clic)
        if m.rot_spenta.id().0 == id {
            self.segna_animale();
            return if self.gira_qualcosa() { Esito::FermaRotazione } else { Esito::Niente };
        }
        // un intervallo: la rotazione riparte, se era spenta
        if let Some(i) = m.rot_tempi.iter().position(|x| x.id().0 == id) {
            self.cfg.rotazione_secondi = INTERVALLI[i].0;
            self.cfg.animale = 0;
            self.segna_animale();
            self.cfg.save();
            return Esito::Schermi;
        }
        if let Some(i) = m.widget_schermi.iter().position(|x| x.1.id().0 == id) {
            self.cfg.widget_schermo = m.widget_schermi[i].0.clone();
            self.segna_widget_schermo();
            self.cfg.save();
            return Esito::Schermi;
        }
        // "Sfondo" > uno schermo: cosa mostra
        if let Some((ss, k)) = m.sfondo_schermi.iter().find_map(|ss| ss.voci.iter().position(|x| x.id().0 == id).map(|k| (ss, k))) {
            for (j, v) in ss.voci.iter().enumerate() {
                v.set_checked(j == k);
            }
            if k == 0 {
                self.cfg.animale_schermi.remove(&ss.id);
            } else {
                self.cfg.animale_schermi.insert(ss.id.clone(), k as u32 - 1);
            }
            self.cfg.save();
            return Esito::Schermi;
        }
        // "In rotazione" per tutti gli schermi: lo seguono anche gli schermi senza una lista sua
        if let Some(i) = m.rot_specie.iter().position(|x| x.id().0 == id) {
            // almeno uno sfondo deve restare in rotazione
            if !m.rot_specie.iter().any(|x| x.is_checked()) {
                m.rot_specie[i].set_checked(true);
            }
            self.cfg.rotazione_escluse = escluse(&m.rot_specie);
            for ss in m.sfondo_schermi.iter().filter(|ss| !self.cfg.rotazione_escluse_schermi.contains_key(&ss.id)) {
                segna_rotazione(&ss.rot, &self.cfg.rotazione_escluse);
            }
            self.cfg.save();
            return Esito::Schermi;
        }
        // "In rotazione" di uno schermo > "Come \"Tutti gli schermi\"": da spuntata, lo schermo
        // prende una lista sua (per ora uguale); da tolta, torna a seguire quella di tutti
        if let Some(ss) = m.sfondo_schermi.iter().find(|ss| ss.rot_come.id().0 == id) {
            if self.cfg.rotazione_escluse_schermi.remove(&ss.id).is_some() {
                segna_rotazione(&ss.rot, &self.cfg.rotazione_escluse);
            } else {
                self.cfg.rotazione_escluse_schermi.insert(ss.id.clone(), self.cfg.rotazione_escluse.clone());
            }
            ss.rot_come.set_checked(!self.cfg.rotazione_escluse_schermi.contains_key(&ss.id));
            self.cfg.save();
            return Esito::Schermi;
        }
        // "In rotazione" di uno schermo: uno sfondo (lo schermo ha da adesso una lista sua)
        if let Some((ss, i)) = m.sfondo_schermi.iter().find_map(|ss| ss.rot.iter().position(|x| x.id().0 == id).map(|i| (ss, i))) {
            if !ss.rot.iter().any(|x| x.is_checked()) {
                ss.rot[i].set_checked(true);
            }
            self.cfg.rotazione_escluse_schermi.insert(ss.id.clone(), escluse(&ss.rot));
            ss.rot_come.set_checked(false);
            self.cfg.save();
            return Esito::Schermi;
        }
        // "Orologio" > uno schermo: una scelta sua, o di nuovo come tutti
        if let Some((os, g, k)) = m.orologio_schermi.iter().find_map(|os| {
            os.gruppi.iter().enumerate().find_map(|(g, gr)| gr.2.iter().position(|x| x.id().0 == id).map(|k| (os, g, k)))
        }) {
            let (chiave, scelte, voci) = &os.gruppi[g];
            for (j, v) in voci.iter().enumerate() {
                v.set_checked(j == k);
            }
            let sue = self.cfg.orologio_schermi.entry(os.id.clone()).or_default();
            if k == 0 {
                sue.remove(*chiave);
            } else {
                sue.insert(chiave.to_string(), scelte[k - 1].0.to_string());
            }
            if sue.is_empty() {
                self.cfg.orologio_schermi.remove(&os.id);
            }
            self.cfg.save();
            return Esito::Schermi;
        }
        // i widget e l'orologio cambiano da schermo a schermo: si rimandano a ognuno i suoi
        let mut per_schermo = false;
        let js = if let Some(i) = m.nomi.iter().position(|x| x.id().0 == id) {
            let Some(&Sfondo { id: sid, nome: label, .. }) = con_nome().nth(i) else { return Esito::Niente };
            let attuale = self.cfg.nomi.get(sid).cloned().unwrap_or_default();
            let domanda = format!("Nome per {} (vuoto = nessun nome):", label.to_lowercase());
            let Some(nuovo) = dialog::chiedi_nome("ASCII Zoo", &domanda, &attuale, NOME_MAX) else {
                return Esito::Niente; // annullato: non cambia niente
            };
            let nuovo = pulisci_nome(&nuovo);
            self.menus.nomi[i].set_text(etichetta_nome(label, &nuovo));
            self.cfg.nomi.insert(sid.to_string(), nuovo);
            Some(self.js_nomi())
        } else if id == m.nota.id().0 {
            let Some(nuova) = dialog::chiedi_nome(
                "ASCII Zoo",
                "Nota da mostrare sul desktop (vuoto = nessuna nota):",
                &self.cfg.nota,
                NOTA_MAX,
            ) else {
                return Esito::Niente;
            };
            self.cfg.nota = pulisci_testo(&nuova, NOTA_MAX);
            self.menus.nota.set_text(etichetta_nota(&self.cfg.nota));
            {
                per_schermo = true;
                None
            }
        } else if id == m.conto.id().0 {
            if !self.chiedi_conto() {
                return Esito::Niente;
            }
            self.menus.conto.set_text(etichetta_conto(&self.cfg));
            {
                per_schermo = true;
                None
            }
        } else if id == m.statistiche.id().0 {
            self.cfg.widget_statistiche = m.statistiche.is_checked();
            {
                per_schermo = true;
                None
            }
        } else if [&m.pomodoro_avvia, &m.pomodoro_salta, &m.pomodoro_ferma].iter().any(|x| x.id().0 == id) {
            let ora = adesso_ms();
            if id == m.pomodoro_avvia.id().0 {
                self.pomodoro.avvia_pausa_riprendi(ora);
            } else if id == m.pomodoro_salta.id().0 {
                self.pomodoro.salta(ora);
            } else {
                self.pomodoro.ferma();
            }
            self.aggiorna_menu_pomodoro();
            // niente da salvare: il pomodoro non sopravvive alla chiusura del programma
            return Esito::Cambiato(Some(self.js_pomodoro()));
        } else if let Some(i) = m.pomodoro_durate.iter().position(|x| x.id().0 == id) {
            let (lavoro, pausa, lunga, _) = POMODORI[i];
            (self.cfg.pomodoro_lavoro, self.cfg.pomodoro_pausa, self.cfg.pomodoro_lunga) = (lavoro, pausa, lunga);
            for (k, item) in self.menus.pomodoro_durate.iter().enumerate() {
                item.set_checked(k == i);
            }
            self.pomodoro.set_durate(durate(&self.cfg));
            None
        } else if id == m.pomodoro_lunga.id().0 {
            self.cfg.pomodoro_ogni = if m.pomodoro_lunga.is_checked() { 4 } else { 0 };
            self.pomodoro.set_durate(durate(&self.cfg));
            None
        } else if id == m.musica.id().0 {
            self.cfg.widget_musica = m.musica.is_checked();
            {
                per_schermo = true;
                None
            }
        } else if m.nerd.iter().any(|(_, item)| item.id().0 == id) {
            self.cfg.widget_nerd =
                m.nerd.iter().filter(|(_, item)| item.is_checked()).map(|(nid, _)| nid.to_string()).collect();
            {
                per_schermo = true;
                None
            }
        } else if let Some(i) = m.dimensioni.iter().position(|x| x.id().0 == id) {
            self.cfg.widget_dimensione = DIMENSIONI[i].0.to_string();
            for (k, item) in self.menus.dimensioni.iter().enumerate() {
                item.set_checked(k == i);
            }
            {
                per_schermo = true;
                None
            }
        } else if let Some(i) = m.cornici.iter().position(|x| x.id().0 == id) {
            self.cfg.widget_cornice = CORNICI[i].0.to_string();
            for (k, item) in self.menus.cornici.iter().enumerate() {
                item.set_checked(k == i);
            }
            {
                per_schermo = true;
                None
            }
        } else if id == m.sfondo_pieno.id().0 {
            self.cfg.widget_sfondo_pieno = m.sfondo_pieno.is_checked();
            {
                per_schermo = true;
                None
            }
        } else if let Some(i) = m.angoli.iter().position(|x| x.id().0 == id) {
            self.cfg.widget_angolo = ANGOLI[i].0.to_string();
            for (k, item) in self.menus.angoli.iter().enumerate() {
                item.set_checked(k == i);
            }
            {
                per_schermo = true;
                None
            }
        } else if let Some(i) = m.temi.iter().position(|x| x.id().0 == id) {
            self.cfg.tema = TEMI[i].0.to_string();
            for (k, item) in self.menus.temi.iter().enumerate() {
                item.set_checked(k == i);
            }
            self.tema_pagina = self.tema_ora();
            Some(self.js_tema())
        } else if let Some(i) = m.fotogrammi.iter().position(|x| x.id().0 == id) {
            self.cfg.fotogrammi = FOTOGRAMMI[i].0;
            for (k, item) in self.menus.fotogrammi.iter().enumerate() {
                item.set_checked(k == i);
            }
            Some(self.js_fotogrammi())
        } else if id == m.clic.id().0 {
            self.cfg.clic_desktop = m.clic.is_checked();
            Some(self.js_puntatore())
        } else if id == m.puntatore.id().0 {
            self.cfg.puntatore = m.puntatore.is_checked();
            Some(self.js_puntatore())
        } else if id == m.orologio.id().0 {
            self.cfg.orologio = m.orologio.is_checked();
            per_schermo = true;
            None
        } else if let Some(&(g, k, _)) = m.orologio_scelte.iter().find(|x| x.2.id().0 == id) {
            *orologio_cfg(&mut self.cfg, g) = OROLOGIO[g].1[k].0.to_string();
            for (g2, k2, item) in &self.menus.orologio_scelte {
                if *g2 == g {
                    item.set_checked(*k2 == k);
                }
            }
            self.orologio_al_salvaschermo();
            per_schermo = true;
            None
        } else if id == m.orologio_data.id().0 {
            self.cfg.orologio_data = m.orologio_data.is_checked();
            self.orologio_al_salvaschermo();
            per_schermo = true;
            None
        } else if id == m.neve.id().0 {
            self.cfg.neve_feste = m.neve.is_checked();
            Some(self.js_neve())
        } else if id == m.koi.id().0 {
            self.cfg.koi_in_carica = m.koi.is_checked();
            Some(format!("window.zooSetting && zooSetting('koiInCarica', {})", self.cfg.koi_in_carica))
        } else if id == m.batteria.id().0 {
            self.cfg.pausa_batteria = m.batteria.is_checked();
            None
        } else if id == m.schermo.id().0 {
            self.cfg.pausa_schermo_intero = m.schermo.is_checked();
            None
        } else if id == m.coperto.id().0 {
            self.cfg.pausa_coperto = m.coperto.is_checked();
            None
        } else if id == m.avvio.id().0 {
            autostart::set(m.avvio.is_checked());
            m.avvio.set_checked(autostart::enabled());
            return Esito::Niente;
        } else if id == m.salvaschermo.id().0 {
            return Esito::Salvaschermo;
        } else if id == m.foto.id().0 {
            return Esito::Foto;
        } else if id == m.ricarica.id().0 {
            return Esito::Ricarica;
        } else if id == m.esci.id().0 {
            return Esito::Esci;
        } else {
            return Esito::Niente;
        };
        self.cfg.save();
        if per_schermo {
            return Esito::Schermi;
        }
        Esito::Cambiato(js)
    }
}

impl Core {
    /// chiede l'ora della sveglia (vuoto = spenta) e cosa scriverci; false se si annulla
    fn chiedi_sveglia(&mut self) -> bool {
        let mut domanda = "Sveglia: a che ora? (es. 7:30; vuoto = spegni la sveglia)";
        let mut scritta = if self.cfg.sveglia.is_empty() { "7:30".to_string() } else { self.cfg.sveglia.clone() };
        let minuti = loop {
            let Some(r) = dialog::chiedi_nome("ASCII Zoo", domanda, &scritta, 5) else {
                return false;
            };
            if r.trim().is_empty() {
                self.cfg.sveglia.clear();
                zoo_log!("sveglia: spenta");
                return true;
            }
            if let Some(m) = crate::sveglia::leggi(&r) {
                break m;
            }
            domanda = "Ora non valida. Scrivila come ore:minuti, es. 7:30 o 18:05:";
            scritta = r;
        };
        // il testo: annullare qui lascia quello di prima
        if let Some(t) = dialog::chiedi_nome("ASCII Zoo", "Per cosa? (facoltativo, es. riunione)", &self.cfg.sveglia_testo, ETICHETTA_MAX)
        {
            self.cfg.sveglia_testo = pulisci_testo(&t, ETICHETTA_MAX);
        }
        self.cfg.sveglia = crate::sveglia::scrivi(minuti);
        // un'ora appena passata non suona subito (ma all'ora di adesso sì)
        let adesso = crate::sveglia::minuti_adesso();
        self.cfg.sveglia_suonata = if crate::sveglia::gia_passata(minuti, adesso) { crate::aggiornamenti::adesso() } else { 0 };
        zoo_log!("sveglia: alle {} \"{}\", ogni giorno {}", self.cfg.sveglia, self.cfg.sveglia_testo, self.cfg.sveglia_ogni_giorno);
        true
    }

    /// A ogni giro: è l'ora della sveglia? Allora notifica, lo script per le pagine e, se non
    /// suona ogni giorno, la sveglia si spegne
    fn controlla_sveglia(&mut self) -> Option<String> {
        let minuti = crate::sveglia::leggi(&self.cfg.sveglia)?;
        let ora = crate::aggiornamenti::adesso();
        let ultima = self.cfg.sveglia_suonata;
        let da_quanto = (ultima > 0).then(|| ora.saturating_sub(ultima));
        if !crate::sveglia::deve_suonare(minuti, crate::sveglia::minuti_adesso(), da_quanto) {
            return None;
        }
        let quando = crate::sveglia::scrivi(minuti);
        let testo = self.cfg.sveglia_testo.clone();
        zoo_log!("sveglia: suona ({quando} \"{testo}\")");
        self.cfg.sveglia_suonata = ora;
        if !self.cfg.sveglia_ogni_giorno {
            self.cfg.sveglia.clear();
        }
        self.cfg.save();
        self.menus.sveglia.set_text(etichetta_sveglia(&self.cfg));
        let corpo = if testo.is_empty() { format!("Sono le {quando}.") } else { testo.clone() };
        crate::notifica::una(&format!("Sveglia delle {quando}"), &corpo, "sveglia");
        let v = serde_json::json!({ "ora": quando, "testo": testo, "secondi": crate::sveglia::SECONDI });
        Some(format!("window.zooSetting && zooSetting('sveglia', {v})"))
    }

    /// chiede etichetta e data del conto alla rovescia; false se si annulla
    fn chiedi_conto(&mut self) -> bool {
        let attuale = if self.cfg.conto_etichetta.is_empty() { "esame" } else { &self.cfg.conto_etichetta };
        let Some(etichetta) = dialog::chiedi_nome("ASCII Zoo", "Conto alla rovescia: per cosa?", attuale, ETICHETTA_MAX)
        else {
            return false;
        };
        let mut domanda = "Che giorno? (es. 25/12/2026; vuoto = spegni il conto alla rovescia)";
        let mut data = data_italiana(&self.cfg.conto_data);
        loop {
            let Some(scritta) = dialog::chiedi_nome("ASCII Zoo", domanda, &data, 10) else {
                return false;
            };
            if scritta.trim().is_empty() {
                self.cfg.conto_data.clear();
                break;
            }
            if let Some(iso) = leggi_data(&scritta) {
                self.cfg.conto_data = iso;
                break;
            }
            domanda = "Data non valida. Scrivila come giorno/mese/anno, es. 25/12/2026:";
            data = scritta;
        }
        self.cfg.conto_etichetta = pulisci_testo(&etichetta, ETICHETTA_MAX);
        true
    }
}

/// millisecondi dall'epoch, come Date.now() nella pagina
pub fn adesso_ms() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// "pausa lunga" → "Pausa lunga"
fn maiuscola(s: &str) -> String {
    let mut c = s.chars();
    c.next().map(|p| p.to_uppercase().chain(c).collect()).unwrap_or_default()
}

/// le durate del pomodoro scelte nella config
fn durate(cfg: &Config) -> Durate {
    Durate::minuti(cfg.pomodoro_lavoro, cfg.pomodoro_pausa, cfg.pomodoro_lunga, cfg.pomodoro_ogni)
}

/// testo scelto dall'utente dentro una voce di menu
fn nel_menu(s: &str) -> String {
    // nei menu di Windows "&" sottolinea la lettera dopo: va raddoppiata
    if cfg!(windows) {
        s.replace('&', "&&")
    } else {
        s.to_string()
    }
}

fn etichetta_nota(nota: &str) -> String {
    if nota.is_empty() {
        return "Nota: (nessuna)…".into();
    }
    let corta: String = nota.chars().take(24).collect();
    let altro = if nota.chars().count() > 24 { "…" } else { "" };
    format!("Nota: {}{altro}…", nel_menu(&corta))
}

fn etichetta_sveglia(cfg: &Config) -> String {
    if cfg.sveglia.is_empty() {
        return "Sveglia: (spenta)…".into();
    }
    let testo = if cfg.sveglia_testo.is_empty() { String::new() } else { format!(" {}", nel_menu(&cfg.sveglia_testo)) };
    format!("Sveglia: {}{testo}…", cfg.sveglia)
}

fn etichetta_conto(cfg: &Config) -> String {
    if cfg.conto_data.is_empty() {
        return "Conto alla rovescia: (spento)…".into();
    }
    format!("Conto alla rovescia: {} {}…", nel_menu(&cfg.conto_etichetta), data_italiana(&cfg.conto_data))
}

/// icona dell'area di notifica / barra dei menu: una piccola koi arancione e bianca
pub fn tray_icon_image() -> Icon {
    const N: u32 = 32;
    let mut px = vec![0u8; (N * N * 4) as usize];
    for y in 0..N {
        for x in 0..N {
            let (fx, fy) = (x as f32 - 15.5, y as f32 - 15.5);
            // corpo ellittico + coda a sinistra
            let body = (fx / 12.0).powi(2) + (fy / 7.5).powi(2) <= 1.0 && fx > -9.0;
            let tail = fx <= -8.0 && fx >= -15.0 && fy.abs() <= (-8.0 - fx) * 0.9 + 1.0;
            if !(body || tail) {
                continue;
            }
            let spot = ((fx - 2.0) / 5.0).powi(2) + ((fy + 1.5) / 3.5).powi(2) <= 1.0;
            let eye = (fx - 8.0).powi(2) + (fy + 2.0).powi(2) <= 1.6;
            let (r, g, b) = if eye { (20, 20, 30) } else if spot { (246, 242, 233) } else { (255, 143, 46) };
            let i = ((y * N + x) * 4) as usize;
            px[i..i + 4].copy_from_slice(&[r, g, b, 255]);
        }
    }
    Icon::from_rgba(px, N, N).expect("icona")
}

/// voce del menu dei nomi: "Koi: KARPISA…" oppure "Farfalle: (nessuno)…"
pub fn etichetta_nome(label: &str, nome: &str) -> String {
    let nome = if nome.is_empty() { "(nessuno)".to_string() } else { nel_menu(nome) };
    format!("{label}: {nome}…")
}

/// i nomi italiani delle scene dello screensaver (in dreams/ sono in inglese, per la
/// finestra delle impostazioni di Windows)
pub fn nome_salvaschermo(id: &str) -> Option<&'static str> {
    PAESAGGI.iter().find(|n| n.0 == id).map(|n| n.1)
}

/// Linux con GNOME: l'app è stata aggiornata ma GNOME usa ancora l'estensione di prima (la
/// carica solo all'accesso). Quella della 0.7.0 riconosce il menu di ASCII Zoo solo dalla voce
/// "Animale" (linux/gnome/…/menu.js), e senza di lei i sottomenu si aprono in una striscia di
/// pochi pixel: finché non si esce e rientra il sottomenu "Sfondo" si chiama come allora, e in
/// cima al menu c'è una riga che lo dice. Si sceglie prima di Core::new (vedi linux.rs).
static ESTENSIONE_VECCHIA: std::sync::OnceLock<()> = std::sync::OnceLock::new();

#[cfg(target_os = "linux")]
pub fn estensione_vecchia() {
    let _ = ESTENSIONE_VECCHIA.set(());
}

/// Linux: una riga grigia in cima al menu con qualcosa che manca per lo sfondo (es. su
/// Hyprland senza gtk-layer-shell). Come ESTENSIONE_VECCHIA, si sceglie prima di Core::new.
static AVVISO_IN_CIMA: std::sync::OnceLock<String> = std::sync::OnceLock::new();

#[cfg(target_os = "linux")]
pub fn avviso_in_cima(testo: &str) {
    let _ = AVVISO_IN_CIMA.set(testo.to_string());
}

/// il titolo del sottomenu "Sfondo" (vedi ESTENSIONE_VECCHIA)
fn titolo_sfondo() -> &'static str {
    if ESTENSIONE_VECCHIA.get().is_some() {
        "Animale"
    } else {
        "Sfondo"
    }
}

/// Riempie il menu "Orologio" per questi schermi, come riempi_sfondo. Con uno solo: acceso o
/// spento, un sottomenu per ogni gruppo di OROLOGIO, la data. Con due o più questi stanno in
/// "Tutti gli schermi" (e valgono anche per lo screensaver), e ogni schermo ha un sottomenu
/// per gruppo di gruppi_orologio, con in più "Come \"Tutti gli schermi\"". Un valore
/// sconosciuto nella config vale come quello di serie (la pagina fa lo stesso)
fn riempi_orologio(m: &mut Menus, cfg: &Config, schermi: &[Schermo]) {
    while m.orologio_sub.remove_at(0).is_some() {}
    let tutti = (schermi.len() >= 2).then(|| Submenu::new(TUTTI_GLI_SCHERMI, true));
    let dove = tutti.as_ref().unwrap_or(&m.orologio_sub);
    m.orologio = CheckMenuItem::new("Mostra l'orologio", true, cfg.orologio, None);
    m.orologio_data = CheckMenuItem::new("Data sotto l'ora", true, cfg.orologio_data, None);
    m.orologio_scelte.clear();
    let _ = dove.append(&m.orologio);
    let _ = dove.append(&PredefinedMenuItem::separator());
    let mut c = cfg.clone();
    for (g, (nome, scelte)) in OROLOGIO.iter().enumerate() {
        let gruppo = Submenu::new(*nome, true);
        let attuale = orologio_cfg(&mut c, g).clone();
        let di_serie = if g == 1 { "medio" } else { scelte[0].0 };
        let attuale = if scelte.iter().any(|s| s.0 == attuale) { attuale } else { di_serie.to_string() };
        for (k, (valore, etichetta)) in scelte.iter().enumerate() {
            let item = CheckMenuItem::new(*etichetta, true, *valore == attuale, None);
            let _ = gruppo.append(&item);
            m.orologio_scelte.push((g, k, item));
        }
        let _ = dove.append(&gruppo);
    }
    let _ = dove.append(&m.orologio_data);
    m.orologio_schermi.clear();
    // la sveglia, in fondo (dopo gli schermi): voci nuove, come quelle qui sopra
    m.sveglia = MenuItem::new(etichetta_sveglia(cfg), true, None);
    m.sveglia_ogni = CheckMenuItem::new("Sveglia ogni giorno", true, cfg.sveglia_ogni_giorno, None);
    let sveglia = |m: &Menus| {
        let _ = m.orologio_sub.append(&PredefinedMenuItem::separator());
        let _ = m.orologio_sub.append(&m.sveglia);
        let _ = m.orologio_sub.append(&m.sveglia_ogni);
    };
    let Some(tutti) = &tutti else {
        sveglia(m);
        return;
    };
    let _ = m.orologio_sub.append(tutti);
    for (n, s) in schermi.iter().enumerate() {
        let sub = Submenu::new(nome_schermo(n, s), true);
        let sue = cfg.orologio_schermi.get(&s.id);
        let mut gruppi = Vec::new();
        for (chiave, nome, scelte) in gruppi_orologio() {
            let gruppo = Submenu::new(nome, true);
            let suo = sue.and_then(|x| x.get(chiave)).map(String::as_str);
            let attuale = scelte.iter().position(|v| Some(v.0) == suo).map_or(0, |k| k + 1);
            let prima = if chiave == "fuso" { COME_IL_PC } else { COME_TUTTI };
            let voci: Vec<CheckMenuItem> = std::iter::once(prima)
                .chain(scelte.iter().map(|v| v.1))
                .enumerate()
                .map(|(k, nome)| CheckMenuItem::new(nome, true, k == attuale, None))
                .collect();
            let _ = gruppo.append(&voci[0]);
            let _ = gruppo.append(&PredefinedMenuItem::separator());
            for v in &voci[1..] {
                let _ = gruppo.append(v);
            }
            let _ = sub.append(&gruppo);
            if chiave == "mostra" {
                let _ = sub.append(&PredefinedMenuItem::separator());
            }
            gruppi.push((chiave, scelte, voci));
        }
        let _ = m.orologio_sub.append(&sub);
        m.orologio_schermi.push(OrologioSchermo { id: s.id.clone(), gruppi });
    }
    sveglia(m);
}

fn build_menu(cfg: &Config, solo_windows: bool) -> (Menu, Menus) {
    let menu = Menu::new();
    if ESTENSIONE_VECCHIA.get().is_some() {
        let _ = menu.append(&MenuItem::new("Esci e rientra nella sessione per finire l'aggiornamento", false, None));
        let _ = menu.append(&PredefinedMenuItem::separator());
    }
    if let Some(testo) = AVVISO_IN_CIMA.get() {
        let _ = menu.append(&MenuItem::new(testo, false, None));
        let _ = menu.append(&PredefinedMenuItem::separator());
    }

    // "Sfondo": cosa si vede e cosa gira (riempi_sfondo, poi di nuovo quando cambiano gli schermi)
    let sub = Submenu::new(voce(titolo_sfondo()), true);
    let scene_cartella = IconMenuItem::new(voce("Apri la cartella delle scene…"), true, None, None);

    let rot = Submenu::new(voce("Rotazione"), true);
    // spenta = uno sfondo fisso (scelto in "Sfondo", o quello che si vede quando si spegne)
    let rot_spenta = CheckMenuItem::new("Spenta: resta lo sfondo di adesso", true, cfg.animale != 0, None);
    let _ = rot.append(&rot_spenta);
    let rot_tempi: Vec<CheckMenuItem> = INTERVALLI
        .iter()
        .map(|(s, name)| CheckMenuItem::new(*name, true, cfg.animale == 0 && *s == cfg.rotazione_secondi, None))
        .collect();
    for item in &rot_tempi {
        let _ = rot.append(item);
    }

    let nomi_sub = Submenu::new(voce("Nomi degli animali"), true);
    // solo gli animali: un paesaggio non ha un animale più grande a cui dare un nome
    let nomi: Vec<MenuItem> = con_nome()
        .map(|s| MenuItem::new(etichetta_nome(s.nome, cfg.nomi.get(s.id).map(String::as_str).unwrap_or("")), true, None))
        .collect();
    for item in &nomi {
        let _ = nomi_sub.append(item);
    }

    let widget = Submenu::new(voce("Widget"), true);
    let nota = MenuItem::new(etichetta_nota(&cfg.nota), true, None);
    let conto = MenuItem::new(etichetta_conto(cfg), true, None);
    let statistiche = CheckMenuItem::new("CPU, RAM e batteria", true, cfg.widget_statistiche, None);
    let nerd_sub = Submenu::new("Statistiche per nerd", true);
    let nerd: Vec<(&'static str, CheckMenuItem)> = nerd::VOCI
        .iter()
        .filter(|(id, _)| nerd::disponibile(id))
        .map(|(id, name)| (*id, CheckMenuItem::new(*name, true, cfg.widget_nerd.iter().any(|x| x == id), None)))
        .collect();
    for (_, item) in &nerd {
        let _ = nerd_sub.append(item);
    }
    let aspetto = Submenu::new("Aspetto", true);
    let _ = aspetto.append(&MenuItem::new("Dimensione:", false, None));
    let dimensioni: Vec<CheckMenuItem> = DIMENSIONI
        .iter()
        .map(|(id, name)| CheckMenuItem::new(*name, true, cfg.widget_dimensione == *id, None))
        .collect();
    for item in &dimensioni {
        let _ = aspetto.append(item);
    }
    let _ = aspetto.append(&PredefinedMenuItem::separator());
    let _ = aspetto.append(&MenuItem::new("Cornice:", false, None));
    let cornici: Vec<CheckMenuItem> = CORNICI
        .iter()
        .map(|(id, name)| CheckMenuItem::new(*name, true, cfg.widget_cornice == *id, None))
        .collect();
    for item in &cornici {
        let _ = aspetto.append(item);
    }
    let _ = aspetto.append(&PredefinedMenuItem::separator());
    let sfondo_pieno = CheckMenuItem::new("Sfondo pieno dietro i riquadri", true, cfg.widget_sfondo_pieno, None);
    let _ = aspetto.append(&sfondo_pieno);
    let angoli: Vec<CheckMenuItem> = ANGOLI
        .iter()
        .map(|(id, name)| CheckMenuItem::new(*name, true, cfg.widget_angolo == *id, None))
        .collect();
    let _ = widget.append(&nota);
    let _ = widget.append(&conto);
    let _ = widget.append(&statistiche);
    let _ = widget.append(&nerd_sub);
    let musica = CheckMenuItem::new("In riproduzione", true, cfg.widget_musica, None);
    let _ = widget.append(&musica);
    let _ = widget.append(&PredefinedMenuItem::separator());
    let _ = widget.append(&aspetto);
    let _ = widget.append(&PredefinedMenuItem::separator());
    let _ = widget.append(&MenuItem::new("Posizione:", false, None));
    for item in &angoli {
        let _ = widget.append(item);
    }
    let _ = widget.append(&PredefinedMenuItem::separator());
    let _ = widget.append(&MenuItem::new("Schermo:", false, None));
    let widget_schermi = vec![
        (PRINCIPALE.to_string(), CheckMenuItem::new("Schermo principale", true, true, None)),
        (TUTTI.to_string(), CheckMenuItem::new("Tutti gli schermi", true, false, None)),
    ];
    for (_, item) in &widget_schermi {
        let _ = widget.append(item);
    }
    // gli schermi veri si aggiungono con set_schermi

    let pomodoro_sub = Submenu::new(voce("Pomodoro"), true);
    let pomodoro_stato = MenuItem::new("Fermo", false, None);
    let pomodoro_avvia = MenuItem::new("Avvia", true, None);
    let pomodoro_salta = MenuItem::new("Salta fase", false, None);
    let pomodoro_ferma = MenuItem::new("Ferma", false, None);
    let pomodoro_durate: Vec<CheckMenuItem> = POMODORI
        .iter()
        .map(|(l, p, _, name)| CheckMenuItem::new(*name, true, cfg.pomodoro_lavoro == *l && cfg.pomodoro_pausa == *p, None))
        .collect();
    let pomodoro_lunga = CheckMenuItem::new("Pausa lunga ogni 4 pomodori", true, cfg.pomodoro_ogni > 0, None);
    let _ = pomodoro_sub.append(&pomodoro_stato);
    let _ = pomodoro_sub.append(&pomodoro_avvia);
    let _ = pomodoro_sub.append(&pomodoro_salta);
    let _ = pomodoro_sub.append(&pomodoro_ferma);
    let _ = pomodoro_sub.append(&PredefinedMenuItem::separator());
    for item in &pomodoro_durate {
        let _ = pomodoro_sub.append(item);
    }
    let _ = pomodoro_sub.append(&pomodoro_lunga);

    let tema_sub = Submenu::new(voce("Tema"), true);
    // un valore sconosciuto nella config vale come "scuro"
    let tema_cfg = if TEMI.iter().any(|t| t.0 == cfg.tema) { cfg.tema.as_str() } else { "scuro" };
    let temi: Vec<CheckMenuItem> =
        TEMI.iter().map(|(id, name)| CheckMenuItem::new(*name, true, tema_cfg == *id, None)).collect();
    for item in &temi {
        let _ = tema_sub.append(item);
    }

    let fotogrammi_sub = Submenu::new(voce("Fotogrammi al secondo"), true);
    // un valore che non è nel menu vale come 30
    let fps_cfg = if FOTOGRAMMI.iter().any(|f| f.0 == cfg.fotogrammi) { cfg.fotogrammi } else { 30 };
    let fotogrammi: Vec<CheckMenuItem> =
        FOTOGRAMMI.iter().map(|(n, name)| CheckMenuItem::new(*name, true, fps_cfg == *n, None)).collect();
    for item in &fotogrammi {
        let _ = fotogrammi_sub.append(item);
    }

    let avvio_label = if cfg!(windows) { "Avvia con Windows" } else { "Apri al login" };
    let mut m = Menus {
        animali: Vec::new(),
        rot_spenta,
        rot_tempi,
        rot_specie: Vec::new(),
        nomi,
        sfondo_sub: sub,
        sfondo_schermi: Vec::new(),
        scene_cartella,
        foto_sub: Submenu::new(voce("La tua foto"), true),
        foto_scegli: MenuItem::new("Scegli la foto…", true, None),
        foto_scegli_cartella: MenuItem::new("Scegli una cartella di foto…", true, None),
        foto_dove: MenuItem::new("Una foto sola", false, None),
        foto_successiva: MenuItem::new("Foto successiva", false, None),
        foto_ogni: FOTO_MINUTI.iter().map(|(m, n)| CheckMenuItem::new(*n, false, *m == cfg.foto_minuti, None)).collect(),
        nota,
        conto,
        statistiche,
        nerd,
        musica,
        dimensioni,
        cornici,
        sfondo_pieno,
        angoli,
        temi,
        fotogrammi,
        pomodoro_sub,
        pomodoro_stato,
        pomodoro_avvia,
        pomodoro_salta,
        pomodoro_ferma,
        pomodoro_durate,
        pomodoro_lunga,
        widget_sub: widget,
        widget_schermi,
        widget_schermi_fissi: Vec::new(),
        clic: CheckMenuItem::new("Clic sul desktop agli animali", true, cfg.clic_desktop, None),
        puntatore: CheckMenuItem::new("Gli animali notano il puntatore", true, cfg.puntatore, None),
        orologio_sub: Submenu::new(voce("Orologio"), true),
        orologio: CheckMenuItem::new("Mostra l'orologio", true, cfg.orologio, None),
        orologio_scelte: Vec::new(),
        orologio_data: CheckMenuItem::new("Data sotto l'ora", true, cfg.orologio_data, None),
        orologio_schermi: Vec::new(),
        sveglia: MenuItem::new(etichetta_sveglia(cfg), true, None),
        sveglia_ogni: CheckMenuItem::new("Sveglia ogni giorno", true, cfg.sveglia_ogni_giorno, None),
        neve: CheckMenuItem::new("Neve durante le feste (1/12 – 6/1)", true, cfg.neve_feste, None),
        koi: CheckMenuItem::new("Koi nello stagno in carica (con \"A rotazione\")", true, cfg.koi_in_carica, None),
        batteria: CheckMenuItem::new("Pausa a batteria", true, cfg.pausa_batteria, None),
        schermo: CheckMenuItem::new("Pausa con app a schermo intero", true, cfg.pausa_schermo_intero, None),
        coperto: CheckMenuItem::new("Pausa quando le finestre coprono il desktop", true, cfg.pausa_coperto, None),
        avvio: CheckMenuItem::new(avvio_label, true, autostart::enabled(), None),
        #[cfg(target_os = "linux")]
        salvaschermo: MenuItem::new("Usa come screensaver…", true, None),
        // su Windows e macOS sta nel sottomenu "Screensaver", sotto la scelta della scena
        #[cfg(windows)]
        salvaschermo: MenuItem::new("Attiva come screensaver di Windows…", true, None),
        #[cfg(target_os = "macos")]
        salvaschermo: MenuItem::new("Attiva come screensaver di macOS…", true, None),
        #[cfg(any(windows, target_os = "macos"))]
        salva_scene: {
            let scelta = ascii_dreams::Config::carica().scena;
            let scelta = if ascii_dreams::scene().iter().any(|s| s.0 == scelta) { scelta } else { "rotazione".into() };
            std::iter::once(("rotazione", "Tutte, una dopo l'altra"))
                .chain(ascii_dreams::scene().iter().map(|&(id, nome)| (id, nome_salvaschermo(id).unwrap_or(nome))))
                .map(|(id, nome)| (id, CheckMenuItem::new(nome, true, id == scelta, None)))
                .collect()
        },
        #[cfg(any(windows, target_os = "macos"))]
        salva_prova: MenuItem::new("Prova adesso", true, None),
        foto: IconMenuItem::new(voce("Salva una foto dello sfondo"), true, None, None),
        ricarica: IconMenuItem::new(voce("Ricarica sfondo"), true, None, None),
        esci: IconMenuItem::new(voce("Esci"), true, None, None),
        aggiornamento: IconMenuItem::new(voce("È uscita una versione nuova: scaricala…"), true, None, None),
        aggiornamento_riga: PredefinedMenuItem::separator(),
        aggiornamenti: CheckMenuItem::new("Avvisa quando esce una versione nuova", true, cfg.controlla_aggiornamenti, None),
        notifica: CheckMenuItem::new(
            "Avvisa anche con una notifica a ogni accensione",
            cfg.controlla_aggiornamenti,
            cfg.notifica_aggiornamenti,
            None,
        ),
    };
    // gli schermi veri arrivano con set_schermi: per ora come con uno solo
    // "La tua foto": una foto, o una cartella con le foto a turno
    let _ = m.foto_sub.append(&m.foto_scegli);
    let _ = m.foto_sub.append(&m.foto_scegli_cartella);
    let _ = m.foto_sub.append(&PredefinedMenuItem::separator());
    let _ = m.foto_sub.append(&m.foto_dove);
    let _ = m.foto_sub.append(&m.foto_successiva);
    let cambia = Submenu::new("Cambia foto", true);
    for item in &m.foto_ogni {
        let _ = cambia.append(item);
    }
    let _ = m.foto_sub.append(&cambia);
    riempi_sfondo(&mut m, cfg, &[]);
    let _ = menu.append(&m.sfondo_sub);
    let _ = menu.append(&rot);
    let _ = menu.append(&nomi_sub);
    let _ = menu.append(&m.widget_sub);
    let _ = menu.append(&m.pomodoro_sub);
    let _ = menu.append(&tema_sub);
    let _ = menu.append(&fotogrammi_sub);
    riempi_orologio(&mut m, cfg, &[]);
    let _ = menu.append(&m.orologio_sub);
    let _ = menu.append(&m.neve);
    let _ = menu.append(&m.koi);
    let _ = menu.append(&m.clic);
    let _ = menu.append(&m.puntatore);
    let _ = menu.append(&PredefinedMenuItem::separator());
    let _ = menu.append(&m.batteria);
    let _ = menu.append(&m.schermo);
    let _ = menu.append(&m.coperto);
    let _ = menu.append(&m.avvio);
    let _ = menu.append(&m.aggiornamenti);
    let _ = menu.append(&m.notifica);
    // Windows e macOS: un sottomenu, la scena si sceglie da qui (Linux ha il suo, con i minuti)
    #[cfg(target_os = "linux")]
    let _ = solo_windows;
    #[cfg(any(windows, target_os = "macos"))]
    if solo_windows {
        let salva_sub = Submenu::new(voce("Screensaver"), true);
        for (_, v) in &m.salva_scene {
            let _ = salva_sub.append(v);
        }
        let _ = salva_sub.append(&PredefinedMenuItem::separator());
        let _ = salva_sub.append(&m.salva_prova);
        let _ = salva_sub.append(&m.salvaschermo);
        let _ = menu.append(&salva_sub);
    }
    let _ = menu.append(&PredefinedMenuItem::separator());
    let _ = menu.append(&m.foto);
    let _ = menu.append(&m.ricarica);
    let _ = menu.append(&m.esci);
    // le icone colorate delle voci principali (e di due voci di "Sfondo")
    for v in menu.items().iter().chain(&[MenuItemKind::Submenu(m.foto_sub.clone()), MenuItemKind::Icon(m.scene_cartella.clone())]) {
        match v {
            MenuItemKind::Submenu(s) => s.set_icon(icona_voce(&s.text())),
            MenuItemKind::Icon(i) => i.set_icon(icona_voce(&i.text())),
            _ => {}
        }
    }
    m.aggiornamento.set_icon(icona_voce(&m.aggiornamento.text()));
    (menu, m)
}

/// L'icona colorata di una voce (icone.rs) per macOS: 36 pixel, 18 punti sugli schermi
/// Retina. Su Windows il menu lo disegniamo noi (menu_disegno_win.rs) con le stesse icone
/// alla misura dello schermo; su Linux le icone non arrivano al menu (vedi `voce`).
fn icona_voce(testo: &str) -> Option<tray_icon::menu::Icon> {
    if !cfg!(target_os = "macos") {
        return None;
    }
    let n = 36;
    let px = crate::icone::disegna(crate::icone::per_voce(testo)?, n)?;
    tray_icon::menu::Icon::from_rgba(px, n as u32, n as u32).ok()
}

/// Il nome di una voce del menu. Su Linux il menu lo disegna il sistema (GNOME, KDE, la barra
/// di Hyprland o sway) da quello che libayatana-appindicator esporta su D-Bus, che delle voci
/// di muda porta solo nome e spunta, non l'icona: lì il colore lo dà un'emoji davanti al nome
/// delle voci principali. Non con l'estensione di GNOME di prima in memoria (vedi
/// ESTENSIONE_VECCHIA), che riconosce il menu dai nomi.
pub fn voce(testo: &str) -> String {
    #[cfg(target_os = "linux")]
    if ESTENSIONE_VECCHIA.get().is_none() {
        if let Some(k) = crate::icone::per_voce(testo) {
            return format!("{}  {testo}", crate::icone::emoji(k));
        }
    }
    testo.to_string()
}
