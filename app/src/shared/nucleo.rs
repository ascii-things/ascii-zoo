//! Core: le impostazioni mandate alle pagine, il giro ogni ~2 s, il pomodoro, gli schermi.

use super::*;

/// "pausa lunga" → "Pausa lunga"
pub(super) fn maiuscola(s: &str) -> String {
    let mut c = s.chars();
    c.next().map(|p| p.to_uppercase().chain(c).collect()).unwrap_or_default()
}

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
            anteprima: None,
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
    pub(super) fn tema_ora(&self) -> &'static str {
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
    pub(super) fn orologio_di(&self, schermo: &str) -> (bool, serde_json::Value) {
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
    pub(super) fn orologio_al_salvaschermo(&self) {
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
    pub(super) fn orologio_al_salvaschermo(&self) {}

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
    pub(super) fn widget_qui(&self, schermo: &str) -> bool {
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
    pub(super) fn mostra_aggiornamento(&mut self) {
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
    pub(super) fn aggiorna_menu_pomodoro(&mut self) {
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
        v.push(self.js_posto());
        v.push(self.js_ambiente());
        // Giorno e notte a un'altra ora: l'anteprima della finestra delle impostazioni, se c'è,
        // anche a una pagina ricaricata; se no per le prove ASCII_ZOO_ORA=06:30 o "veloce"
        if let Some(ora) = self.anteprima.clone().or_else(|| std::env::var("ASCII_ZOO_ORA").ok()) {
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
    pub(super) fn segna_widget_schermo(&self) {
        let scelta = &self.cfg.widget_schermo;
        let esiste = self.schermi.iter().any(|s| &s.id == scelta) || scelta == TUTTI;
        for (id, item) in &self.menus.widget_schermi {
            spunta(item, if esiste { id == scelta } else { id == PRINCIPALE });
        }
    }
}
