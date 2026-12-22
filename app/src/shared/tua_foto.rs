//! "La tua foto": la foto (o la cartella di foto) scelta, ridotta dalla pagina e salvata.

use super::*;

/// ogni quanto si cerca di nuovo una cartella di foto che non c'è
pub(super) const RIPROVA_CARTELLA: std::time::Duration = std::time::Duration::from_secs(60);

impl Core {
    /// La tua foto per la pagina ('' = nessuna)
    pub fn js_foto(&self) -> String {
        let url = serde_json::to_string(self.foto.as_deref().unwrap_or("")).unwrap_or_else(|_| "''".into());
        format!("window.zooSetting && zooSetting('foto', {url})")
    }

    /// La posizione di "La tua foto" tra gli sfondi (come `animale`: 1.., 0 = rotazione)
    pub(super) fn posizione_foto() -> u32 {
        specie().iter().position(|s| s.id == crate::foto_sfondo::ID).map_or(0, |i| i as u32 + 1)
    }

    /// "Scegli la foto…": la finestra per scegliere il file, poi la pagina la riduce. Una foto
    /// sola: la cartella, se c'era, non si usa più
    pub(super) fn scegli_foto(&mut self) -> Esito {
        let Some(p) = dialog::scegli_foto() else { return Esito::Niente };
        self.usa_cartella(None);
        self.prendi_foto(&p, Arrivo::Scelta)
    }

    /// "Scegli una cartella di foto…": le sue immagini a turno, a partire da subito
    pub(super) fn scegli_cartella(&mut self, dir: Option<std::path::PathBuf>) -> Esito {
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

    /// la cartella delle foto (None = una foto sola), nelle impostazioni
    pub(super) fn usa_cartella(&mut self, c: Option<crate::foto_sfondo::Cartella>) {
        self.cfg.foto_cartella = c.as_ref().map(|c| c.dir.to_string_lossy().into_owned()).unwrap_or_default();
        self.foto_cartella = c;
        self.foto_cambio = std::time::Instant::now() + self.ogni_foto();
        self.cfg.save();
    }

    /// ogni quanto cambia la foto della cartella (ASCII_ZOO_FOTO_OGNI_SECONDI per le prove)
    pub(super) fn ogni_foto(&self) -> std::time::Duration {
        let prova = std::env::var("ASCII_ZOO_FOTO_OGNI_SECONDI").ok().and_then(|s| s.parse::<u64>().ok());
        std::time::Duration::from_secs(prova.unwrap_or(self.cfg.foto_minuti.max(1) as u64 * 60))
    }

    /// la prossima foto della cartella (una che non si legge si salta)
    pub(super) fn foto_successiva(&mut self, arrivo: Arrivo) -> Esito {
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

    pub(super) fn prendi_foto(&mut self, p: &std::path::Path, arrivo: Arrivo) -> Esito {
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
    pub(super) fn foto_visibile(&self) -> bool {
        let p = Self::posizione_foto();
        // schermo per schermo: ognuno può avere il suo sfondo e la sua lista in rotazione
        self.schermi.iter().any(|s| match self.animale_di(&s.id) {
            0 => !self.escluse_di(&s.id).iter().any(|e| e == crate::foto_sfondo::ID),
            a => a == p,
        })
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
            // la cartella che all'avvio non c'era (un disco esterno, una cartella di rete montata
            // dopo): si riprova ogni tanto, se no le foto non cambiavano più fino al riavvio
            if self.foto_cartella.is_none() && !self.cfg.foto_cartella.is_empty() && std::time::Instant::now() >= self.foto_cambio {
                self.foto_cartella = crate::foto_sfondo::Cartella::apri(std::path::Path::new(&self.cfg.foto_cartella));
                match &self.foto_cartella {
                    Some(c) => zoo_log!("la tua foto: la cartella {} adesso c'è ({} immagini)", c.dir.display(), c.quante()),
                    None => self.foto_cambio = std::time::Instant::now() + RIPROVA_CARTELLA,
                }
            }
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
                // scelta dalla finestra (una foto o una cartella): si vede subito, "La tua foto"
                // diventa lo sfondo (di tutti gli schermi che non ne hanno uno loro); quella
                // che cambia da sola prende solo il posto di quella di prima
                if self.foto_arrivo != Arrivo::Automatica {
                    let p = Self::posizione_foto();
                    self.cfg.animale = p;
                    // anche sugli schermi che avevano uno sfondo loro: la foto scelta si vede ovunque
                    self.cfg.animale_schermi.values_mut().for_each(|a| *a = p);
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
}
