//! Gli sfondi di serie (animali e paesaggi, nell'ordine della pagina) e le scene dell'utente.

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
pub(super) fn con_nome() -> impl Iterator<Item = &'static Sfondo> {
    specie().iter().filter(|s| !s.paesaggio)
}

/// i nomi italiani delle scene dello screensaver (in dreams/ sono in inglese, per la
/// finestra delle impostazioni di Windows)
pub fn nome_salvaschermo(id: &str) -> Option<&'static str> {
    PAESAGGI.iter().find(|n| n.0 == id).map(|n| n.1)
}
