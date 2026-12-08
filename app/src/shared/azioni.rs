//! Cosa fare quando si sceglie una voce del menu, e le domande (sveglia, conto alla rovescia).

use super::*;

impl Core {
    /// Una voce del menu. Quelle con una spunta o una scelta passano da `imposta` (come la
    /// finestra delle impostazioni); qui restano le azioni e le voci che chiedono qualcosa.
    pub fn on_menu(&mut self, id: &str) -> Esito {
        if let Some((chiave, valore)) = self.da_voce(id) {
            return self.imposta(chiave, &valore);
        }
        let m = &self.menus;
        if id == m.impostazioni.id().0 {
            return Esito::Impostazioni;
        }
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
        if id == m.aggiornamento.id().0 {
            crate::aggiornamenti::apri_pagina();
            return Esito::Niente;
        }
        if id == m.sveglia.id().0 {
            if self.chiedi_sveglia() {
                self.menus.sveglia.set_text(etichetta_sveglia(&self.cfg));
                self.cfg.save();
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
            return self.imposta("animale", &serde_json::json!(i));
        }
        // "Rotazione > Spenta": resta l'animale di adesso, che sa solo la pagina. Le spunte
        // restano com'erano finché non risponde (il menu le cambia da solo al clic)
        if m.rot_spenta.id().0 == id {
            self.segna_animale();
            return if self.gira_qualcosa() { Esito::FermaRotazione } else { Esito::Niente };
        }
        if let Some(i) = m.nomi.iter().position(|x| x.id().0 == id) {
            let Some(&Sfondo { id: sid, nome: label, .. }) = con_nome().nth(i) else { return Esito::Niente };
            let attuale = self.cfg.nomi.get(sid).cloned().unwrap_or_default();
            let domanda = format!("Nome per {} (vuoto = nessun nome):", label.to_lowercase());
            let Some(nuovo) = dialog::chiedi_nome("ASCII Zoo", &domanda, &attuale, NOME_MAX) else {
                return Esito::Niente; // annullato: non cambia niente
            };
            return self.imposta("nome", &serde_json::json!({ "id": sid, "nome": nuovo }));
        }
        if id == m.nota.id().0 {
            let Some(nuova) = dialog::chiedi_nome(
                "ASCII Zoo",
                "Nota da mostrare sul desktop (vuoto = nessuna nota):",
                &self.cfg.nota,
                NOTA_MAX,
            ) else {
                return Esito::Niente;
            };
            return self.imposta("nota", &serde_json::json!(nuova));
        }
        if id == m.conto.id().0 {
            if !self.chiedi_conto() {
                return Esito::Niente;
            }
            self.menus.conto.set_text(etichetta_conto(&self.cfg));
            self.cfg.save();
            return Esito::Schermi;
        }
        if [&m.pomodoro_avvia, &m.pomodoro_salta, &m.pomodoro_ferma].iter().any(|x| x.id().0 == id) {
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
        }
        if id == m.salvaschermo.id().0 {
            return Esito::Salvaschermo;
        }
        if id == m.foto.id().0 {
            return Esito::Foto;
        }
        if id == m.ricarica.id().0 {
            return Esito::Ricarica;
        }
        if id == m.esci.id().0 {
            return Esito::Esci;
        }
        Esito::Niente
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
                self.metti_sveglia(None, None);
                return true;
            }
            if let Some(m) = crate::sveglia::leggi(&r) {
                break m;
            }
            domanda = "Ora non valida. Scrivila come ore:minuti, es. 7:30 o 18:05:";
            scritta = r;
        };
        // il testo: annullare qui lascia quello di prima
        let testo = dialog::chiedi_nome("ASCII Zoo", "Per cosa? (facoltativo, es. riunione)", &self.cfg.sveglia_testo, ETICHETTA_MAX)
            .map(|t| pulisci_testo(&t, ETICHETTA_MAX));
        self.metti_sveglia(Some(minuti), testo);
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
