//! Cosa fare con una voce del menu dell'icona e con le azioni della finestra delle
//! impostazioni (i pulsanti: scegli la foto, ricarica, pomodoro…), e la sveglia che suona.

use super::*;

impl Core {
    /// Una voce del menu dell'icona (Impostazioni…, Esci, la versione nuova)
    pub fn on_menu(&mut self, id: &str) -> Esito {
        let m = &self.menus;
        if id == m.impostazioni.id().0 {
            return Esito::Impostazioni;
        }
        if id == m.aggiornamento.id().0 {
            crate::aggiornamenti::apri_pagina();
            return Esito::Niente;
        }
        if id == m.esci.id().0 {
            return Esito::Esci;
        }
        Esito::Niente
    }

    /// Un pulsante della finestra delle impostazioni (`{"azione": "…"}`)
    pub(super) fn azione(&mut self, azione: &str) -> Esito {
        match azione {
            "esci" => Esito::Esci,
            // "Tieni questo sfondo": resta quello di adesso, che sa solo la pagina (risposta_animale)
            "ferma_rotazione" => {
                if self.gira_qualcosa() {
                    Esito::FermaRotazione
                } else {
                    Esito::Niente
                }
            }
            "scegli_foto" => self.scegli_foto(),
            "scegli_cartella" => self.scegli_cartella(None),
            "foto_successiva" => self.foto_successiva(Arrivo::DallaCartella),
            "apri_scene" => {
                crate::scene::apri_cartella();
                Esito::Niente
            }
            "salva_foto" => Esito::Foto,
            "ricarica" => Esito::Ricarica,
            "salvaschermo" => Esito::Salvaschermo,
            "scarica_aggiornamento" => {
                crate::aggiornamenti::apri_pagina();
                Esito::Niente
            }
            "pomodoro_avvia" | "pomodoro_salta" | "pomodoro_ferma" => {
                let ora = adesso_ms();
                let attivo = self.pomodoro.stato != Stato::Fermo;
                match azione {
                    "pomodoro_avvia" => self.pomodoro.avvia_pausa_riprendi(ora),
                    "pomodoro_salta" if attivo => self.pomodoro.salta(ora),
                    "pomodoro_ferma" if attivo => self.pomodoro.ferma(),
                    _ => return Esito::Niente,
                }
                // niente da salvare: il pomodoro non sopravvive alla chiusura del programma
                Esito::Cambiato(Some(self.js_pomodoro()))
            }
            // Windows: lo screensaver si chiude se non è in primo piano, l'app glielo può dare
            #[cfg(windows)]
            "prova_salvaschermo" => {
                if let Ok(exe) = std::env::current_exe() {
                    if let Ok(figlio) = std::process::Command::new(exe).arg("/s").spawn() {
                        unsafe {
                            let _ = windows::Win32::UI::WindowsAndMessaging::AllowSetForegroundWindow(figlio.id());
                        }
                    }
                }
                Esito::Niente
            }
            // macOS: il modulo dello screensaver, a tutto schermo, in un processo a parte (mac.rs)
            #[cfg(target_os = "macos")]
            "prova_salvaschermo" => {
                if let Ok(exe) = std::env::current_exe() {
                    if let Err(e) = std::process::Command::new(exe).arg("--salvaschermo").spawn() {
                        zoo_log!("screensaver: non parte: {e}");
                    }
                }
                Esito::Niente
            }
            _ => Esito::Niente,
        }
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
        let corpo = if testo.is_empty() { format!("Sono le {quando}.") } else { testo.clone() };
        crate::notifica::una(&format!("Sveglia delle {quando}"), &corpo, "sveglia");
        let v = serde_json::json!({ "ora": quando, "testo": testo, "secondi": crate::sveglia::SECONDI });
        Some(format!("window.zooSetting && zooSetting('sveglia', {v})"))
    }
}
