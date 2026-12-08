//! Cosa fare quando si sceglie una voce del menu, e le domande (sveglia, conto alla rovescia).

use super::*;

impl Core {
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

    /// chiede l'ora della sveglia (vuoto = spenta) e cosa scriverci; false se si annulla
    pub(super) fn chiedi_sveglia(&mut self) -> bool {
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
    pub(super) fn controlla_sveglia(&mut self) -> Option<String> {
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
    pub(super) fn chiedi_conto(&mut self) -> bool {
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
