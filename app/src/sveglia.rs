//! La sveglia (Orologio > Sveglia…): all'ora scelta, sullo sfondo, le cifre dell'orologio
//! lampeggiano, dall'orologio partono onde, gli animali se ne accorgono e sotto l'ora c'è
//! "SVEGLIA 07:30 · testo"; in più una notifica di sistema. Una volta sola (poi si spegne)
//! oppure ogni giorno. Il programma guarda l'ora a ogni giro (~2 s, vedi Core::giro).
//!
//! Se il PC era spento o sospeso all'ora della sveglia, suona ancora se si riaccende entro
//! RITARDO_MAX minuti; più tardi no (una sveglia delle 7 alle 11 non serve). L'ultima volta
//! che ha suonato è nelle impostazioni: un riavvio nello stesso minuto non la fa suonare due volte.

/// fino a quanti minuti dopo l'ora scelta suona ancora
pub const RITARDO_MAX: u32 = 10;
/// per quanti secondi suona sullo sfondo (un clic sul desktop la ferma prima)
pub const SECONDI: u32 = 60;

/// "7:30", "07:30", "7.30", "730", "0730" → minuti dalla mezzanotte
pub fn leggi(s: &str) -> Option<u32> {
    let s = s.trim();
    let (h, m) = match s.split_once([':', '.']) {
        Some((h, m)) => (h, m),
        None if s.len() >= 3 && s.len() <= 4 && s.chars().all(|c| c.is_ascii_digit()) => s.split_at(s.len() - 2),
        None => return None,
    };
    if h.is_empty() || h.len() > 2 || m.len() != 2 {
        return None;
    }
    let (h, m) = (h.parse::<u32>().ok()?, m.parse::<u32>().ok()?);
    (h < 24 && m < 60).then_some(h * 60 + m)
}

/// minuti dalla mezzanotte → "07:30"
pub fn scrivi(m: u32) -> String {
    format!("{:02}:{:02}", m / 60 % 24, m % 60)
}

/// l'ora locale adesso, in minuti dalla mezzanotte
pub fn minuti_adesso() -> u32 {
    let o = ascii_dreams::ora_adesso();
    o.ore * 60 + o.minuti
}

/// quanti minuti sono passati dall'ultima ora della sveglia (0 = è proprio adesso)
fn ritardo(sveglia: u32, adesso: u32) -> u32 {
    (adesso + 1440 - sveglia % 1440) % 1440
}

/// Deve suonare adesso? `sveglia` e `adesso` in minuti dalla mezzanotte; `da_quanto`: secondi
/// da quando ha suonato l'ultima volta (None = mai, o la sveglia è nuova)
pub fn deve_suonare(sveglia: u32, adesso: u32, da_quanto: Option<u64>) -> bool {
    ritardo(sveglia, adesso) < RITARDO_MAX && da_quanto.is_none_or(|s| s >= (RITARDO_MAX as u64 + 1) * 60)
}

/// Una sveglia appena scelta per un'ora già passata da poco (meno di RITARDO_MAX minuti) non
/// deve suonare subito: vale come già suonata. All'ora di adesso (stesso minuto) sì
pub fn gia_passata(sveglia: u32, adesso: u32) -> bool {
    let r = ritardo(sveglia, adesso);
    (1..RITARDO_MAX).contains(&r)
}

#[cfg(test)]
mod test {
    use super::*;

    #[test]
    fn ore_scritte() {
        assert_eq!(leggi("7:30"), Some(450));
        assert_eq!(leggi(" 07:30 "), Some(450));
        assert_eq!(leggi("7.30"), Some(450));
        assert_eq!(leggi("730"), Some(450));
        assert_eq!(leggi("0730"), Some(450));
        assert_eq!(leggi("23:59"), Some(1439));
        assert_eq!(leggi("0:00"), Some(0));
        for no in ["", "7", "24:00", "7:60", "7:3", "123:00", "ab:cd", "7:30:00", "12345"] {
            assert_eq!(leggi(no), None, "{no}");
        }
        assert_eq!(scrivi(450), "07:30");
        assert_eq!(scrivi(1439), "23:59");
    }

    #[test]
    fn quando_suona() {
        let s = 7 * 60 + 30;
        // all'ora giusta e fino a 9 minuti dopo, non prima né più tardi
        assert!(deve_suonare(s, s, None));
        assert!(deve_suonare(s, s + 9, None));
        assert!(!deve_suonare(s, s + 10, None));
        assert!(!deve_suonare(s, s - 1, None));
        // già suonata da poco: no; ieri: sì
        assert!(!deve_suonare(s, s + 1, Some(60)));
        assert!(deve_suonare(s, s, Some(24 * 3600)));
        // a cavallo della mezzanotte
        assert!(deve_suonare(23 * 60 + 55, 2, None));
        assert!(!deve_suonare(23 * 60 + 55, 2, Some(7 * 60)));
        // scelta adesso per un'ora appena passata: come già suonata; per adesso: suona
        assert!(gia_passata(s, s + 3));
        assert!(!gia_passata(s, s));
        assert!(!gia_passata(s, s + 30));
    }
}
