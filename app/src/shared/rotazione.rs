//! Lo sfondo di ogni schermo: rotazione, sfondo fisso, "Rotazione > Spenta".

use super::*;

/// "Rotazione > Spenta": le risposte delle pagine (id dello schermo → sfondo mostrato, 1.. come
/// `animale`), quante se ne aspettano e da quando
pub(super) struct Fermo {
    pub(super) attese: usize,
    pub(super) arrivate: std::collections::BTreeMap<String, u32>,
    pub(super) da: std::time::Instant,
}

/// lo sfondo che la pagina mostra adesso: 1.. come `animale` nelle impostazioni (0 = non si sa)
pub(super) const JS_ANIMALE: &str = "(function () { try { return window.AsciiZoo && window.asciiZoo && window.asciiZoo.species \
    ? AsciiZoo.SPECIES.indexOf(asciiZoo.species) + 1 : 0; } catch (e) { return 0; } })()";

impl Core {
    /// l'animale di uno schermo: il suo, se scelto, se no quello di "Animale"
    /// (con un solo schermo vale sempre quello di "Sfondo": non c'è un menu per lo schermo)
    pub fn animale_di(&self, schermo: &str) -> u32 {
        let suo = if self.schermi.len() >= 2 { self.cfg.animale_schermi.get(schermo) } else { None };
        suo.copied().unwrap_or(self.cfg.animale)
    }

    /// gli sfondi tolti dalla rotazione su uno schermo: i suoi, se li ha (e ci sono due o più
    /// schermi), se no quelli di tutti
    pub(super) fn escluse_di(&self, schermo: &str) -> &[String] {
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
    pub(super) fn segna_animale(&self) {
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
    pub(super) fn gira_qualcosa(&self) -> bool {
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
    pub(super) fn segna_sfondo_schermi(&self) {
        for ss in &self.menus.sfondo_schermi {
            let attuale = self.cfg.animale_schermi.get(&ss.id).map(|a| *a as usize + 1).unwrap_or(0);
            for (j, v) in ss.voci.iter().enumerate() {
                v.set_checked(j == attuale);
            }
        }
    }
}
