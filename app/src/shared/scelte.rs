//! Le scelte fisse delle impostazioni (intervalli, temi, orologio, widget, pomodoro…): (valore, nome).

use super::*;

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
pub(super) const SI_NO: &[(&str, &str)] = &[("si", "Sì"), ("no", "No")];

/// "Fuso orario" di uno schermo: un'altra città, con il suo nome sotto l'ora (il fuso come
/// lo conosce Intl nella pagina; da ovest a est). Solo per schermo: lo screensaver segue
/// "Tutti gli schermi" e resta all'ora del PC
pub(super) const FUSI: &[(&str, &str)] = &[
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
pub(super) const COME_IL_PC: &str = "Come il PC";

/// i gruppi dell'orologio di uno schermo: (chiave in Config::orologio_schermi, nome del
/// sottomenu, scelte (valore, nome nel menu)); in mezzo quelli di OROLOGIO
pub(super) fn gruppi_orologio() -> Vec<(&'static str, &'static str, &'static [(&'static str, &'static str)])> {
    let mut v = vec![("mostra", "Mostra l'orologio", SI_NO)];
    for (chiave, (nome, scelte)) in ["stile", "dimensione", "posizione", "colore"].into_iter().zip(OROLOGIO.iter()) {
        v.push((chiave, *nome, *scelte));
    }
    v.push(("data", "Data sotto l'ora", SI_NO));
    v.push(("fuso", "Fuso orario", FUSI));
    v
}


/// la scelta di un gruppo di OROLOGIO nelle impostazioni
pub(super) fn orologio_cfg(cfg: &mut Config, gruppo: usize) -> &mut String {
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

/// l'ambiente sotto il cielo di Giorno e notte (finestra Impostazioni… > Sfondo): (valore per
/// la pagina e per Config, nome). La città è il paesaggio Città di notte
pub const AMBIENTI: [(&str, &str); 6] = [
    ("colline", "Colline"),
    ("montagna", "Montagna"),
    ("pianura", "Pianura"),
    ("mare", "Mare"),
    ("deserto", "Deserto"),
    ("paese", "Paese"),
];

/// "La tua foto > Cambia foto": (minuti, nome nel menu)
pub const FOTO_MINUTI: [(u32, &str); 5] =
    [(5, "Ogni 5 minuti"), (15, "Ogni 15 minuti"), (30, "Ogni 30 minuti"), (60, "Ogni ora"), (1440, "Ogni giorno")];

/// le durate del pomodoro scelte nella config
pub(super) fn durate(cfg: &Config) -> Durate {
    Durate::minuti(cfg.pomodoro_lavoro, cfg.pomodoro_pausa, cfg.pomodoro_lunga, cfg.pomodoro_ogni)
}
