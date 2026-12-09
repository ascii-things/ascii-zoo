//! Le impostazioni cambiate per valore, e la finestra "Impostazioni…".
//!
//! `imposta(chiave, valore)` è la strada di ogni cambio, dal menu e dalla finestra: controlla
//! il valore, lo mette nella config e la salva, rimette le spunte del menu come dice la config
//! (`segna_menu`) e dice cosa mandare alle pagine degli sfondi (Esito).
//!
//! La finestra è una pagina (assets/impostazioni.html) in una WebView: riceve tutto lo stato
//! (`stato_impostazioni`) e per ogni cambio manda un messaggio JSON (`dalla_finestra`):
//! `{"chiave": "tema", "valore": "chiaro"}` oppure `{"azione": "scegli_foto"}`. I messaggi
//! vengono da una pagina nostra, ma li si controlla lo stesso: una chiave o un valore che non
//! sono tra quelli possibili non cambiano niente.

use super::*;
use serde_json::{json, Value};

/// la pagina della finestra, incorporata nell'eseguibile
static PAGINA_IMPOSTAZIONI: &str = include_str!("../../assets/impostazioni.html");

/// indirizzo della pagina delle impostazioni (protocollo "impostazioni": come per lo sfondo,
/// wry su Windows lo trasforma in http://impostazioni.localhost/)
#[cfg(windows)]
pub const URL_IMPOSTAZIONI: &str = "http://impostazioni.localhost/";
#[cfg(not(windows))]
pub const URL_IMPOSTAZIONI: &str = "impostazioni://localhost/";

/// la pagina non carica niente da fuori e non va da nessuna parte
const CSP_IMPOSTAZIONI: &str = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; \
                                img-src data:; font-src data:; connect-src 'none'; media-src 'none'; \
                                frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'";

/// la risposta del protocollo "impostazioni": sempre la pagina della finestra
pub fn pagina_impostazioni() -> wry::http::Response<std::borrow::Cow<'static, [u8]>> {
    wry::http::Response::builder()
        .header("Content-Type", "text/html; charset=utf-8")
        .header("Content-Security-Policy", CSP_IMPOSTAZIONI)
        .body(std::borrow::Cow::Borrowed(PAGINA_IMPOSTAZIONI.as_bytes()))
        .unwrap()
}

/// la WebView delle impostazioni resta sulla sua pagina
pub fn navigazione_impostazioni(url: String) -> bool {
    url.starts_with(URL_IMPOSTAZIONI) || url.starts_with("impostazioni://")
}

/// il fondo della pagina delle impostazioni prima che si disegni (come in impostazioni.html)
pub fn fondo_impostazioni(scuro: bool) -> (u8, u8, u8, u8) {
    if scuro {
        (21, 23, 30, 255)
    } else {
        (246, 246, 249, 255)
    }
}

/// ASCII_ZOO_IMPOSTAZIONI_PROVA=tema (prove automatiche): la finestra si apre all'avvio e la
/// pagina fa da sola un cambio con un clic sui suoi controlli (vedi provaCI in impostazioni.html):
/// "tema", "cielo", oppure un elenco JSON di messaggi da mandare come se li mandasse la pagina
pub fn prova_impostazioni() -> Option<String> {
    std::env::var("ASCII_ZOO_IMPOSTAZIONI_PROVA").ok().filter(|v| !v.is_empty())
}

/// lo script che fa mandare alla pagina delle impostazioni quello che ha in sospeso (un testo
/// scritto e non ancora mandato), e poi {"azione": "chiudi"}: la finestra si chiude dopo
pub const JS_CHIUDI_IMPOSTAZIONI: &str =
    "window.zooImpostazioniChiudi ? zooImpostazioniChiudi() : window.ipc.postMessage('{\"azione\":\"chiudi\"}')";

/// lo script che dà lo stato alla pagina delle impostazioni
pub fn js_stato_impostazioni(stato: &str) -> String {
    format!("window.zooImpostazioni && zooImpostazioni({stato})")
}

/// le impostazioni con un sì/no: (chiave, voce del menu)
fn spunte(m: &Menus) -> [(&'static str, &CheckMenuItem); 17] {
    [
        ("statistiche", &m.statistiche),
        ("musica", &m.musica),
        ("widget_sfondo_pieno", &m.sfondo_pieno),
        ("pomodoro_lunga", &m.pomodoro_lunga),
        ("clic", &m.clic),
        ("puntatore", &m.puntatore),
        ("orologio", &m.orologio),
        ("orologio_data", &m.orologio_data),
        ("sveglia_ogni", &m.sveglia_ogni),
        ("neve", &m.neve),
        ("koi", &m.koi),
        ("pausa_batteria", &m.batteria),
        ("pausa_schermo_intero", &m.schermo),
        ("pausa_coperto", &m.coperto),
        ("avvio", &m.avvio),
        ("aggiornamenti", &m.aggiornamenti),
        ("notifica", &m.notifica),
    ]
}

/// "07:30" o "" (spenta) → Some(Some(minuti)) / Some(None); None se non è un'ora
fn ora_sveglia(s: &str) -> Option<Option<u32>> {
    if s.trim().is_empty() {
        return Some(None);
    }
    crate::sveglia::leggi(s).map(Some)
}

/// l'id di uno schermo collegato in `{"schermo": id}`
fn schermo_di(schermi: &[Schermo], v: &Value) -> Option<String> {
    let s = v["schermo"].as_str()?;
    schermi.iter().any(|x| x.id == s).then(|| s.to_string())
}

fn lista_di_id(v: &Value) -> Option<Vec<String>> {
    v.as_array()?.iter().map(|x| x.as_str().map(str::to_string)).collect()
}

/// [(valore, nome)] → [[valore, nome]] per la pagina
fn coppie<A: serde::Serialize, B: serde::Serialize>(v: &[(A, B)]) -> Value {
    json!(v.iter().map(|(a, b)| json!([a, b])).collect::<Vec<_>>())
}

impl Core {
    /// la finestra delle impostazioni è scura? (come lo sfondo; senza un tema riconosciuto, sì)
    pub fn impostazioni_scure(&self) -> bool {
        self.tema_pagina != "chiaro"
    }

    /// il posto scelto per Giorno e notte e Città di notte ([lat, lon], o null = dal fuso del PC)
    pub fn js_posto(&self) -> String {
        let v = self.cfg.posto.as_ref().map_or(Value::Null, |p| json!([p.lat, p.lon]));
        format!("window.zooSetting && zooSetting('posto', {v})")
    }

    /// l'ambiente di Giorno e notte ("colline" se non è uno di AMBIENTI)
    pub fn js_ambiente(&self) -> String {
        let a = AMBIENTI.iter().find(|a| a.0 == self.cfg.ambiente).map_or("colline", |a| a.0);
        format!("window.zooSetting && zooSetting('ambiente', {})", json!(a))
    }

    /// Finita l'anteprima di un'altra ora (finestra chiusa): lo script che rimette l'ora vera
    /// (o quella delle prove, ASCII_ZOO_ORA)
    pub fn fine_anteprima(&mut self) -> Option<String> {
        self.anteprima.take()?;
        let ora = std::env::var("ASCII_ZOO_ORA").unwrap_or_default();
        Some(format!("window.zooSetting && zooSetting('oraFinta', {})", json!(ora)))
    }

    /// Il valore di una voce del menu con una spunta o una scelta: (chiave, valore) per
    /// `imposta`. Le voci con una spunta sono già cambiate quando arriva il clic.
    pub(super) fn da_voce(&self, id: &str) -> Option<(&'static str, Value)> {
        let m = &self.menus;
        if let Some((k, item)) = spunte(m).into_iter().find(|(_, item)| item.id().0 == id) {
            return Some((k, json!(item.is_checked())));
        }
        let scelta = |voci: &[CheckMenuItem]| voci.iter().position(|x| x.id().0 == id);
        if let Some(i) = scelta(&m.temi) {
            return Some(("tema", json!(TEMI[i].0)));
        }
        if let Some(i) = scelta(&m.fotogrammi) {
            return Some(("fotogrammi", json!(FOTOGRAMMI[i].0)));
        }
        if let Some(i) = scelta(&m.dimensioni) {
            return Some(("widget_dimensione", json!(DIMENSIONI[i].0)));
        }
        if let Some(i) = scelta(&m.cornici) {
            return Some(("widget_cornice", json!(CORNICI[i].0)));
        }
        if let Some(i) = scelta(&m.angoli) {
            return Some(("widget_angolo", json!(ANGOLI[i].0)));
        }
        if let Some(i) = scelta(&m.pomodoro_durate) {
            return Some(("pomodoro_durate", json!(POMODORI[i].0)));
        }
        if let Some(i) = scelta(&m.rot_tempi) {
            return Some(("rotazione_secondi", json!(INTERVALLI[i].0)));
        }
        if let Some(i) = scelta(&m.foto_ogni) {
            return Some(("foto_minuti", json!(FOTO_MINUTI[i].0)));
        }
        if let Some(i) = m.widget_schermi.iter().position(|x| x.1.id().0 == id) {
            return Some(("widget_schermo", json!(m.widget_schermi[i].0)));
        }
        if m.nerd.iter().any(|(_, item)| item.id().0 == id) {
            let scelte: Vec<&str> = m.nerd.iter().filter(|(_, item)| item.is_checked()).map(|(nid, _)| *nid).collect();
            return Some(("nerd", json!(scelte)));
        }
        if let Some(&(g, k, _)) = m.orologio_scelte.iter().find(|x| x.2.id().0 == id) {
            return Some((["orologio_stile", "orologio_dimensione", "orologio_posizione", "orologio_colore"][g], json!(OROLOGIO[g].1[k].0)));
        }
        if m.rot_specie.iter().any(|x| x.id().0 == id) {
            return Some(("rotazione_escluse", json!(escluse(&m.rot_specie))));
        }
        // uno schermo: cosa mostra, i suoi sfondi in rotazione, il suo orologio
        for ss in &m.sfondo_schermi {
            if let Some(k) = scelta(&ss.voci) {
                // 0 = come tutti, poi come `animale` (0 = a rotazione, 1.. = uno sfondo)
                let animale = (k > 0).then(|| k as u32 - 1);
                return Some(("schermo_sfondo", json!({ "schermo": ss.id, "animale": animale })));
            }
            if ss.rot_come.id().0 == id {
                // spuntata = di nuovo come tutti; tolta = una lista sua, per ora uguale
                let escluse = (!ss.rot_come.is_checked()).then(|| self.cfg.rotazione_escluse.clone());
                return Some(("schermo_rotazione", json!({ "schermo": ss.id, "escluse": escluse })));
            }
            if scelta(&ss.rot).is_some() {
                return Some(("schermo_rotazione", json!({ "schermo": ss.id, "escluse": escluse(&ss.rot) })));
            }
        }
        for os in &m.orologio_schermi {
            for (chiave, scelte, voci) in &os.gruppi {
                if let Some(k) = scelta(voci) {
                    let valore = (k > 0).then(|| scelte[k - 1].0);
                    return Some(("schermo_orologio", json!({ "schermo": os.id, "chiave": chiave, "valore": valore })));
                }
            }
        }
        #[cfg(any(windows, target_os = "macos"))]
        if let Some(i) = m.salva_scene.iter().position(|(_, v)| v.id().0 == id) {
            return Some(("salvaschermo_scena", json!(m.salva_scene[i].0)));
        }
        None
    }

    /// Cambia un'impostazione (vedi in cima). Un valore che non va non cambia niente (e le
    /// spunte del menu tornano come dice la config).
    pub(super) fn imposta(&mut self, chiave: &str, v: &Value) -> Esito {
        let esito = self.applica(chiave, v);
        if esito.is_none() {
            zoo_log!("impostazioni: {chiave} = {v}: non va, niente di cambiato");
        }
        self.segna_menu();
        esito.unwrap_or(Esito::Niente)
    }

    /// il lavoro di `imposta`: None se la chiave o il valore non vanno
    fn applica(&mut self, chiave: &str, v: &Value) -> Option<Esito> {
        let c = &mut self.cfg;
        // una scelta tra quelle di una lista: il valore, se c'è
        fn tra<'a, T: PartialEq + ?Sized, N>(lista: &'a [(&'a T, N)], x: &T) -> Option<&'a T> {
            lista.iter().find(|s| s.0 == x).map(|s| s.0)
        }
        let testo = v.as_str();
        let si = v.as_bool();
        let numero = v.as_u64().and_then(|n| u32::try_from(n).ok());
        let esito = match chiave {
            // con un sì o un no
            "statistiche" => {
                c.widget_statistiche = si?;
                Esito::Schermi
            }
            "musica" => {
                c.widget_musica = si?;
                Esito::Schermi
            }
            "widget_sfondo_pieno" => {
                c.widget_sfondo_pieno = si?;
                Esito::Schermi
            }
            "orologio" => {
                c.orologio = si?;
                Esito::Schermi
            }
            "orologio_data" => {
                c.orologio_data = si?;
                self.orologio_al_salvaschermo();
                Esito::Schermi
            }
            "sveglia_ogni" => {
                c.sveglia_ogni_giorno = si?;
                Esito::Niente
            }
            "neve" => {
                c.neve_feste = si?;
                Esito::Cambiato(Some(self.js_neve()))
            }
            "koi" => {
                c.koi_in_carica = si?;
                Esito::Cambiato(Some(format!("window.zooSetting && zooSetting('koiInCarica', {})", c.koi_in_carica)))
            }
            "clic" => {
                c.clic_desktop = si?;
                Esito::Cambiato(Some(self.js_puntatore()))
            }
            "puntatore" => {
                c.puntatore = si?;
                Esito::Cambiato(Some(self.js_puntatore()))
            }
            "pausa_batteria" => {
                c.pausa_batteria = si?;
                Esito::Cambiato(None)
            }
            "pausa_schermo_intero" => {
                c.pausa_schermo_intero = si?;
                Esito::Cambiato(None)
            }
            "pausa_coperto" => {
                c.pausa_coperto = si?;
                Esito::Cambiato(None)
            }
            "pomodoro_lunga" => {
                c.pomodoro_ogni = if si? { 4 } else { 0 };
                self.pomodoro.set_durate(durate(&self.cfg));
                Esito::Cambiato(None)
            }
            "aggiornamenti" => {
                c.controlla_aggiornamenti = si?;
                self.mostra_aggiornamento();
                Esito::Niente
            }
            "notifica" => {
                c.notifica_aggiornamenti = si?;
                Esito::Niente
            }
            // non è nella config: è l'avvio automatico del sistema
            "avvio" => {
                autostart::set(si?);
                self.menus.avvio.set_checked(autostart::enabled());
                return Some(Esito::Niente);
            }
            // una scelta da una lista
            "tema" => {
                c.tema = tra(&TEMI, testo?)?.to_string();
                self.tema_pagina = self.tema_ora();
                Esito::Cambiato(Some(self.js_tema()))
            }
            "fotogrammi" => {
                let n = numero?;
                c.fotogrammi = FOTOGRAMMI.iter().find(|f| f.0 == n)?.0;
                Esito::Cambiato(Some(self.js_fotogrammi()))
            }
            "widget_dimensione" => {
                c.widget_dimensione = tra(&DIMENSIONI, testo?)?.to_string();
                Esito::Schermi
            }
            "widget_cornice" => {
                c.widget_cornice = tra(&CORNICI, testo?)?.to_string();
                Esito::Schermi
            }
            "widget_angolo" => {
                c.widget_angolo = tra(&ANGOLI, testo?)?.to_string();
                Esito::Schermi
            }
            "widget_schermo" => {
                let s = testo?;
                if s != PRINCIPALE && s != TUTTI && !self.schermi.iter().any(|x| x.id == s) {
                    return None;
                }
                c.widget_schermo = s.to_string();
                Esito::Schermi
            }
            "nerd" => {
                let scelte = lista_di_id(v)?;
                // nell'ordine del menu, solo quelle che ci sono su questo sistema
                c.widget_nerd = crate::nerd::VOCI
                    .iter()
                    .filter(|(id, _)| crate::nerd::disponibile(id) && scelte.iter().any(|s| s == id))
                    .map(|(id, _)| id.to_string())
                    .collect();
                Esito::Schermi
            }
            "pomodoro_durate" => {
                let (lavoro, pausa, lunga, _) = *POMODORI.iter().find(|p| Some(p.0) == numero)?;
                (c.pomodoro_lavoro, c.pomodoro_pausa, c.pomodoro_lunga) = (lavoro, pausa, lunga);
                self.pomodoro.set_durate(durate(&self.cfg));
                Esito::Cambiato(None)
            }
            "orologio_stile" | "orologio_dimensione" | "orologio_posizione" | "orologio_colore" => {
                let g = ["orologio_stile", "orologio_dimensione", "orologio_posizione", "orologio_colore"]
                    .iter()
                    .position(|k| *k == chiave)?;
                *orologio_cfg(c, g) = tra(OROLOGIO[g].1, testo?)?.to_string();
                self.orologio_al_salvaschermo();
                Esito::Schermi
            }
            "foto_minuti" => {
                let n = numero?;
                c.foto_minuti = FOTO_MINUTI.iter().find(|f| f.0 == n)?.0;
                self.foto_cambio = std::time::Instant::now() + self.ogni_foto();
                Esito::Niente
            }
            // lo sfondo
            "animale" => {
                let a = numero?;
                if a > specie().len() as u32 {
                    return None;
                }
                // "La tua foto" senza una foto: prima la si sceglie (poi diventa lo sfondo)
                if a == Self::posizione_foto() && self.foto.is_none() {
                    self.segna_menu();
                    return Some(self.scegli_foto());
                }
                c.animale = a;
                Esito::Schermi
            }
            "rotazione_secondi" => {
                let n = numero?;
                c.rotazione_secondi = INTERVALLI.iter().find(|x| x.0 == n)?.0;
                // la rotazione riparte, se era spenta
                c.animale = 0;
                Esito::Schermi
            }
            "rotazione_escluse" => {
                let lista = lista_di_id(v)?;
                // almeno uno sfondo deve restare in rotazione
                if specie().iter().all(|s| lista.iter().any(|x| x == s.id)) {
                    return None;
                }
                c.rotazione_escluse = specie().iter().filter(|s| lista.iter().any(|x| x == s.id)).map(|s| s.id.to_string()).collect();
                Esito::Schermi
            }
            "schermo_sfondo" => {
                let s = schermo_di(&self.schermi, v)?;
                match &v["animale"] {
                    Value::Null => {
                        c.animale_schermi.remove(&s);
                    }
                    a => {
                        let a = a.as_u64().and_then(|n| u32::try_from(n).ok()).filter(|&n| n <= specie().len() as u32)?;
                        c.animale_schermi.insert(s, a);
                    }
                }
                Esito::Schermi
            }
            "schermo_rotazione" => {
                let s = schermo_di(&self.schermi, v)?;
                match &v["escluse"] {
                    Value::Null => {
                        c.rotazione_escluse_schermi.remove(&s);
                    }
                    l => {
                        let lista = lista_di_id(l)?;
                        if specie().iter().all(|x| lista.iter().any(|y| y == x.id)) {
                            return None;
                        }
                        let lista = specie().iter().filter(|x| lista.iter().any(|y| y == x.id)).map(|x| x.id.to_string()).collect();
                        c.rotazione_escluse_schermi.insert(s, lista);
                    }
                }
                Esito::Schermi
            }
            "schermo_orologio" => {
                let s = schermo_di(&self.schermi, v)?;
                let chiave = v["chiave"].as_str()?;
                let (chiave, _, scelte) = gruppi_orologio().into_iter().find(|g| g.0 == chiave)?;
                // il valore prima di toccare la config: uno che non va non lascia niente
                let valore = match &v["valore"] {
                    Value::Null => None,
                    x => Some(tra(scelte, x.as_str()?)?),
                };
                let sue = c.orologio_schermi.entry(s.clone()).or_default();
                match valore {
                    None => {
                        sue.remove(chiave);
                    }
                    Some(valore) => {
                        sue.insert(chiave.to_string(), valore.to_string());
                    }
                }
                if sue.is_empty() {
                    c.orologio_schermi.remove(&s);
                }
                Esito::Schermi
            }
            // testi
            "nome" => {
                let id = v["id"].as_str()?;
                let sfondo = con_nome().find(|s| s.id == id)?;
                let nome = pulisci_nome(v["nome"].as_str()?);
                c.nomi.insert(sfondo.id.to_string(), nome);
                Esito::Cambiato(Some(self.js_nomi()))
            }
            "nota" => {
                c.nota = pulisci_testo(testo?, NOTA_MAX);
                Esito::Schermi
            }
            "conto" => {
                let data = v["data"].as_str()?;
                let etichetta = pulisci_testo(v["etichetta"].as_str()?, ETICHETTA_MAX);
                c.conto_data = if data.trim().is_empty() { String::new() } else { leggi_data(data)? };
                c.conto_etichetta = etichetta;
                Esito::Schermi
            }
            "sveglia" => {
                let minuti = ora_sveglia(v["ora"].as_str()?)?;
                let testo = v["testo"].as_str().map(|t| pulisci_testo(t, ETICHETTA_MAX));
                self.metti_sveglia(minuti, testo);
                Esito::Niente
            }
            "ambiente" => {
                c.ambiente = tra(&AMBIENTI, testo?)?.to_string();
                Esito::Cambiato(Some(self.js_ambiente()))
            }
            "posto" => {
                c.posto = match v {
                    Value::Null => None,
                    p => {
                        let (lat, lon) = (p["lat"].as_f64()?, p["lon"].as_f64()?);
                        if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
                            return None;
                        }
                        let nome = pulisci_testo(p["nome"].as_str().unwrap_or(""), ETICHETTA_MAX);
                        Some(crate::config::Posto { lat, lon, nome })
                    }
                };
                Esito::Cambiato(Some(self.js_posto()))
            }
            #[cfg(any(windows, target_os = "macos"))]
            "salvaschermo_scena" => {
                let id = testo?;
                let i = self.menus.salva_scene.iter().position(|(sid, _)| *sid == id)?;
                // va nelle impostazioni dello screensaver (screensaver.json, che su macOS il
                // modulo legge anche dalla sua sandbox: vedi dreams/src/config.rs)
                let mut s = ascii_dreams::Config::carica();
                s.scena = self.menus.salva_scene[i].0.to_string();
                if let Err(e) = s.salva() {
                    zoo_log!("screensaver: impostazioni non salvate: {e}");
                }
                for (k, (_, voce)) in self.menus.salva_scene.iter().enumerate() {
                    voce.set_checked(k == i);
                }
                return Some(Esito::Niente);
            }
            _ => return None,
        };
        self.cfg.save();
        Some(esito)
    }

    /// La sveglia scelta (dal menu o dalla finestra): None = spenta. Un'ora appena passata non
    /// suona subito (ma all'ora di adesso sì). `testo` None = resta quello di prima
    pub(super) fn metti_sveglia(&mut self, minuti: Option<u32>, testo: Option<String>) {
        if let Some(t) = testo {
            self.cfg.sveglia_testo = t;
        }
        let Some(minuti) = minuti else {
            self.cfg.sveglia.clear();
            zoo_log!("sveglia: spenta");
            return;
        };
        self.cfg.sveglia = crate::sveglia::scrivi(minuti);
        let adesso = crate::sveglia::minuti_adesso();
        self.cfg.sveglia_suonata = if crate::sveglia::gia_passata(minuti, adesso) { crate::aggiornamenti::adesso() } else { 0 };
        zoo_log!("sveglia: alle {} \"{}\", ogni giorno {}", self.cfg.sveglia, self.cfg.sveglia_testo, self.cfg.sveglia_ogni_giorno);
    }

    /// Rimette le spunte e i testi del menu come dice la config (dopo un cambio dalla
    /// finestra, o un valore rifiutato). Le voci che non cambiano restano come sono (`spunta`).
    pub(super) fn segna_menu(&self) {
        let (m, c) = (&self.menus, &self.cfg);
        let bool_di = |k: &str| match k {
            "statistiche" => Some(c.widget_statistiche),
            "musica" => Some(c.widget_musica),
            "widget_sfondo_pieno" => Some(c.widget_sfondo_pieno),
            "pomodoro_lunga" => Some(c.pomodoro_ogni > 0),
            "clic" => Some(c.clic_desktop),
            "puntatore" => Some(c.puntatore),
            "orologio" => Some(c.orologio),
            "orologio_data" => Some(c.orologio_data),
            "sveglia_ogni" => Some(c.sveglia_ogni_giorno),
            "neve" => Some(c.neve_feste),
            "koi" => Some(c.koi_in_carica),
            "pausa_batteria" => Some(c.pausa_batteria),
            "pausa_schermo_intero" => Some(c.pausa_schermo_intero),
            "pausa_coperto" => Some(c.pausa_coperto),
            "aggiornamenti" => Some(c.controlla_aggiornamenti),
            "notifica" => Some(c.notifica_aggiornamenti),
            // l'avvio automatico lo sa il sistema: la voce si rimette quando cambia
            _ => None,
        };
        for (k, item) in spunte(m) {
            if let Some(b) = bool_di(k) {
                spunta(item, b);
            }
        }
        m.notifica.set_enabled(c.controlla_aggiornamenti);
        let segna = |voci: &[CheckMenuItem], scelta: &dyn Fn(usize) -> bool| {
            for (k, item) in voci.iter().enumerate() {
                spunta(item, scelta(k));
            }
        };
        // un valore che non è nella lista vale come quello di serie, come quando si fa il menu
        let tema = if TEMI.iter().any(|t| t.0 == c.tema) { c.tema.as_str() } else { "scuro" };
        segna(&m.temi, &|k| TEMI[k].0 == tema);
        let fps = if FOTOGRAMMI.iter().any(|f| f.0 == c.fotogrammi) { c.fotogrammi } else { 30 };
        segna(&m.fotogrammi, &|k| FOTOGRAMMI[k].0 == fps);
        segna(&m.dimensioni, &|k| DIMENSIONI[k].0 == c.widget_dimensione);
        segna(&m.cornici, &|k| CORNICI[k].0 == c.widget_cornice);
        segna(&m.angoli, &|k| ANGOLI[k].0 == c.widget_angolo);
        segna(&m.pomodoro_durate, &|k| POMODORI[k].0 == c.pomodoro_lavoro && POMODORI[k].1 == c.pomodoro_pausa);
        for (id, item) in &m.nerd {
            spunta(item, c.widget_nerd.iter().any(|x| x == id));
        }
        let mut copia = c.clone();
        let attuali: Vec<String> = (0..OROLOGIO.len()).map(|g| orologio_cfg(&mut copia, g).clone()).collect();
        for (g, k, item) in &m.orologio_scelte {
            let attuale = &attuali[*g];
            let di_serie = if *g == 1 { "medio" } else { OROLOGIO[*g].1[0].0 };
            let attuale = if OROLOGIO[*g].1.iter().any(|s| s.0 == attuale) { attuale.as_str() } else { di_serie };
            spunta(item, OROLOGIO[*g].1[*k].0 == attuale);
        }
        for os in &m.orologio_schermi {
            let sue = c.orologio_schermi.get(&os.id);
            for (chiave, scelte, voci) in &os.gruppi {
                let suo = sue.and_then(|x| x.get(*chiave)).map(String::as_str);
                let attuale = scelte.iter().position(|v| Some(v.0) == suo).map_or(0, |k| k + 1);
                segna(voci, &|k| k == attuale);
            }
        }
        // lo sfondo: tutti gli schermi, ogni schermo, la rotazione, la foto
        self.segna_animale();
        self.segna_sfondo_schermi();
        segna_rotazione(&m.rot_specie, &c.rotazione_escluse);
        for ss in &m.sfondo_schermi {
            let sua = c.rotazione_escluse_schermi.get(&ss.id);
            spunta(&ss.rot_come, sua.is_none());
            segna_rotazione(&ss.rot, sua.unwrap_or(&c.rotazione_escluse));
        }
        self.segna_foto();
        self.segna_widget_schermo();
        // i testi (solo quelli cambiati: su Linux ogni testo nuovo va al menu su D-Bus)
        let testo = |item: &MenuItem, t: String| {
            if item.text() != t {
                item.set_text(t);
            }
        };
        for (item, s) in m.nomi.iter().zip(con_nome()) {
            testo(item, etichetta_nome(s.nome, c.nomi.get(s.id).map(String::as_str).unwrap_or("")));
        }
        testo(&m.nota, etichetta_nota(&c.nota));
        testo(&m.conto, etichetta_conto(c));
        testo(&m.sveglia, etichetta_sveglia(c));
    }

    /// Un messaggio della finestra delle impostazioni (vedi in cima)
    pub fn dalla_finestra(&mut self, messaggio: &str) -> Esito {
        let Ok(v) = serde_json::from_str::<Value>(messaggio) else {
            zoo_log!("impostazioni: messaggio non valido dalla finestra");
            return Esito::Niente;
        };
        if let Some(chiave) = v["chiave"].as_str() {
            zoo_log!("impostazioni: dalla finestra {chiave} = {}", v["valore"]);
            return self.imposta(chiave, &v["valore"]);
        }
        let azione = v["azione"].as_str().unwrap_or("");
        if azione == "anteprima" {
            // Giorno e notte e Città di notte a un'altra ora, finché si muove il cursore
            // (non si salva: alla chiusura della finestra torna l'ora vera)
            let ora = v["ora"].as_str().filter(|o| crate::sveglia::leggi(o).is_some());
            zoo_log!("impostazioni: anteprima del cielo {}", ora.unwrap_or("finita"));
            return match ora {
                Some(o) => {
                    self.anteprima = Some(o.to_string());
                    Esito::Cambiato(Some(format!("window.zooSetting && zooSetting('oraFinta', {})", json!(o))))
                }
                None => self.fine_anteprima().map_or(Esito::Niente, |js| Esito::Cambiato(Some(js))),
            };
        }
        if azione == "chiudi" {
            // la pagina ha mandato quello che aveva in sospeso: la finestra si può buttare via
            return Esito::ChiudiImpostazioni;
        }
        if azione == "log" {
            // le prove automatiche: la pagina dice cosa fa
            zoo_log!("impostazioni: dalla pagina: {}", v["testo"].as_str().unwrap_or(""));
            return Esito::Niente;
        }
        zoo_log!("impostazioni: dalla finestra azione {azione}");
        match azione {
            "esci" => return Esito::Esci,
            // "Tieni questo sfondo": resta quello di adesso, che sa solo la pagina (risposta_animale)
            "ferma_rotazione" => return if self.gira_qualcosa() { Esito::FermaRotazione } else { Esito::Niente },
            _ => {}
        }
        let m = &self.menus;
        // le azioni con una voce del menu fanno quello che fa la voce
        let voce = match azione {
            "scegli_foto" => Some(m.foto_scegli.id()),
            "scegli_cartella" => Some(m.foto_scegli_cartella.id()),
            "foto_successiva" => Some(m.foto_successiva.id()),
            "apri_scene" => Some(m.scene_cartella.id()),
            "salva_foto" => Some(m.foto.id()),
            "ricarica" => Some(m.ricarica.id()),
            "salvaschermo" => Some(m.salvaschermo.id()),
            "pomodoro_avvia" => Some(m.pomodoro_avvia.id()),
            "pomodoro_salta" => m.pomodoro_salta.is_enabled().then(|| m.pomodoro_salta.id()),
            "pomodoro_ferma" => m.pomodoro_ferma.is_enabled().then(|| m.pomodoro_ferma.id()),
            "scarica_aggiornamento" => Some(m.aggiornamento.id()),
            #[cfg(any(windows, target_os = "macos"))]
            "prova_salvaschermo" => Some(m.salva_prova.id()),
            _ => None,
        };
        match voce {
            Some(id) => {
                let id = id.0.clone();
                self.on_menu(&id)
            }
            None => Esito::Niente,
        }
    }

    /// Tutto quello che serve alla finestra delle impostazioni: le scelte possibili e quelle
    /// fatte. Senza valori che cambiano da soli (il pomodoro ha la fine, non i minuti che
    /// mancano): chi lo manda può confrontarlo con quello di prima e mandarlo solo se cambia.
    pub fn stato_impostazioni(&self) -> Value {
        let (m, c) = (&self.menus, &self.cfg);
        let nomi: Vec<&str> = con_nome().map(|s| s.id).collect();
        let sfondi: Vec<Value> = specie()
            .iter()
            .map(|s| {
                json!({
                    "id": s.id,
                    "nome": s.nome,
                    "paesaggio": s.paesaggio,
                    "di_serie": di_serie(s.id),
                    "nome_animale": nomi.contains(&s.id).then(|| c.nomi.get(s.id).cloned().unwrap_or_default()),
                })
            })
            .collect();
        let schermi: Vec<Value> =
            self.schermi.iter().enumerate().map(|(n, s)| json!({ "id": s.id, "nome": nome_schermo(n, s) })).collect();
        let gruppi: Vec<Value> = gruppi_orologio()
            .into_iter()
            .map(|(chiave, nome, scelte)| json!({ "chiave": chiave, "nome": nome, "scelte": coppie(scelte) }))
            .collect();
        let nerd: Vec<Value> =
            crate::nerd::VOCI.iter().filter(|(id, _)| crate::nerd::disponibile(id)).map(|(id, n)| json!([id, n])).collect();
        let sistema = if cfg!(windows) {
            "windows"
        } else if cfg!(target_os = "macos") {
            "macos"
        } else {
            "linux"
        };
        #[cfg(any(windows, target_os = "macos"))]
        let salvaschermo = json!({
            "scene": m.salva_scene.iter().map(|(id, v)| json!([id, v.text()])).collect::<Vec<_>>(),
            "scena": m.salva_scene.iter().find(|(_, v)| v.is_checked()).map(|(id, _)| *id),
        });
        #[cfg(target_os = "linux")]
        let salvaschermo = Value::Null;
        let finta = crate::aggiornamenti::finta();
        let nuova = finta.as_ref().unwrap_or(&c.versione_disponibile);
        let cfg = json!({
            "animale": c.animale,
            "rotazione_secondi": c.rotazione_secondi,
            "rotazione_escluse": c.rotazione_escluse,
            "animale_schermi": c.animale_schermi,
            "rotazione_escluse_schermi": c.rotazione_escluse_schermi,
            "nota": c.nota,
            "conto_data": c.conto_data,
            "conto_etichetta": c.conto_etichetta,
            "statistiche": c.widget_statistiche,
            "nerd": c.widget_nerd,
            "musica": c.widget_musica,
            "widget_dimensione": c.widget_dimensione,
            "widget_cornice": c.widget_cornice,
            "widget_sfondo_pieno": c.widget_sfondo_pieno,
            "widget_angolo": c.widget_angolo,
            "widget_schermo": c.widget_schermo,
            "pomodoro_durate": c.pomodoro_lavoro,
            "pomodoro_lunga": c.pomodoro_ogni > 0,
            "clic": c.clic_desktop,
            "puntatore": c.puntatore,
            "orologio": c.orologio,
            "orologio_stile": c.orologio_stile,
            "orologio_dimensione": c.orologio_dimensione,
            "orologio_posizione": c.orologio_posizione,
            "orologio_colore": c.orologio_colore,
            "orologio_data": c.orologio_data,
            "orologio_schermi": c.orologio_schermi,
            "sveglia": c.sveglia,
            "sveglia_testo": c.sveglia_testo,
            "sveglia_ogni": c.sveglia_ogni_giorno,
            "foto_minuti": c.foto_minuti,
            "neve": c.neve_feste,
            "koi": c.koi_in_carica,
            "tema": c.tema,
            "fotogrammi": c.fotogrammi,
            "pausa_batteria": c.pausa_batteria,
            "pausa_schermo_intero": c.pausa_schermo_intero,
            "pausa_coperto": c.pausa_coperto,
            "aggiornamenti": c.controlla_aggiornamenti,
            "notifica": c.notifica_aggiornamenti,
            "salvaschermo_minuti": c.salvaschermo_minuti,
            "posto": c.posto,
            "ambiente": AMBIENTI.iter().find(|a| a.0 == c.ambiente).map_or("colline", |a| a.0),
            "salvaschermo_scena": c.salvaschermo_scena,
        });
        let scelte = json!({
            "intervalli": coppie(&INTERVALLI),
            "temi": coppie(&TEMI),
            "fotogrammi": coppie(&FOTOGRAMMI),
            "dimensioni": coppie(&DIMENSIONI),
            "cornici": coppie(&CORNICI),
            "angoli": coppie(&ANGOLI),
            "foto_minuti": coppie(&FOTO_MINUTI),
            "ambienti": coppie(&AMBIENTI),
            "pomodori": POMODORI.iter().map(|p| json!([p.0, p.3])).collect::<Vec<_>>(),
            "orologio": gruppi,
            "nerd": nerd,
        });
        let pomodoro = self.pomodoro.json();
        json!({
            "sistema": sistema,
            "tema": self.tema_pagina,
            "versione": env!("CARGO_PKG_VERSION"),
            "versione_nuova": (c.controlla_aggiornamenti && crate::aggiornamenti::piu_nuova(nuova)).then_some(nuova),
            "schermi": schermi,
            "sfondi": sfondi,
            "scelte": scelte,
            "foto": {
                "c_e": self.foto.is_some(),
                "posizione": Self::posizione_foto(),
                "cartella": self.foto_cartella.as_ref().map(|f| f.dir.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()),
            },
            "pomodoro": {
                "stato": m.pomodoro_stato.text(),
                "avvia": m.pomodoro_avvia.text(),
                "attivo": m.pomodoro_ferma.is_enabled(),
                "fine": pomodoro.get("fine").cloned().unwrap_or(Value::Null),
            },
            "salvaschermo": salvaschermo,
            "prova": prova_impostazioni(),
            "anteprima": self.anteprima.is_some(),
            "avvio": m.avvio.is_checked(),
            "avvio_nome": m.avvio.text(),
            "cfg": cfg,
        })
    }
}

#[cfg(test)]
mod prove {
    use super::*;

    #[test]
    fn ore_della_sveglia() {
        assert_eq!(ora_sveglia(""), Some(None));
        assert_eq!(ora_sveglia("07:30"), Some(Some(450)));
        assert_eq!(ora_sveglia("25:00"), None);
    }

    #[test]
    fn pagina_impostazioni_con_regole() {
        // la pagina c'è e risponde con le sue regole; la navigazione resta lì
        let r = pagina_impostazioni();
        assert!(r.headers().get("Content-Security-Policy").is_some());
        assert!(PAGINA_IMPOSTAZIONI.contains("zooImpostazioni"));
        assert!(navigazione_impostazioni(URL_IMPOSTAZIONI.to_string()));
        assert!(!navigazione_impostazioni("https://example.com/".to_string()));
    }
}
