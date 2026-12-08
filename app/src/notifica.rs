//! Le notifiche di sistema: "È uscita la versione…" (vedi Avviso), oltre alla voce in cima al
//! menu, che si vede solo aprendolo; e la sveglia (`una`, vedi sveglia.rs). A ogni avvio del programma (quindi a
//! ogni accensione del PC), finché il sistema non dice di averla mostrata: all'accesso il
//! programma che mostra le notifiche può non esserci ancora, e si riprova. Si spegne dal
//! menu ("Avvisa anche con una notifica a ogni accensione").
//!
//! - Windows: una notifica di Windows (toast). Un programma senza installer la può mandare
//!   se il suo AppUserModelID è registrato in HKCU\Software\Classes\AppUserModelId (nome e
//!   icona che Windows mostra); cliccandola Windows apre il link (`activationType="protocol"`).
//!   Mostrata = Show riuscito con le notifiche accese per ASCII Zoo, nessun Failed dopo, e
//!   non finita subito nel centro notifiche senza comparire (Non disturbare: Windows 11 lo
//!   accende anche da solo, es. nella prima ora dopo un aggiornamento). Con un'app a schermo
//!   intero, una presentazione o il PC bloccato si aspetta (al massimo 15 minuti di fila; per
//!   lo schermo intero solo se lo vede anche power::fullscreen_monitor). Ogni notifica nuova prende il
//!   posto della precedente nel centro notifiche (stesso Tag e Group).
//! - macOS: `display notification` di AppleScript (osascript, incluso in macOS). Mostrata =
//!   osascript finito bene (di più macOS non dice).
//! - Linux: org.freedesktop.Notifications sul bus di sessione (GNOME, KDE, e su Hyprland o sway
//!   il demone delle notifiche, es. mako, dunst, swaync o quello di MacShell); cliccandola
//!   (l'azione "default") si apre il link. Mostrata = il demone ha risposto con il suo numero.

use crate::shared::zoo_log;
use std::sync::mpsc::{channel, Receiver, TryRecvError};
use std::time::{Duration, Instant};

/// perché non è stata mostrata
#[derive(Debug)]
pub enum Errore {
    /// le notifiche di ASCII Zoo sono spente nel sistema: riprovare non serve (lo sa dire
    /// solo Windows)
    #[cfg_attr(not(windows), allow(dead_code))]
    Spente(String),
    /// il sistema non era pronto, o ha detto di no: si riprova
    Riprova(String),
    /// il sistema adesso non mostra notifiche (Windows: un'app a schermo intero, una
    /// presentazione, il PC bloccato): si riprova tra un minuto, senza contare il tentativo
    #[cfg_attr(not(windows), allow(dead_code))]
    Dopo(String),
}

/// com'è andata: arriva su un canale, anche più tardi (Linux risponde dopo; su Windows dopo
/// l'Ok può arrivare un Err, se Windows poi non riesce a mostrarla)
pub type Esito = Result<(), Errore>;

/// dopo l'avvio si aspetta un po': all'accesso il desktop e il suo programma delle notifiche
/// possono non esserci ancora (con ASCII_ZOO_AGGIORNAMENTI_SUBITO, per le prove, subito)
const DOPO_L_AVVIO: Duration = Duration::from_secs(30);
/// per quanto si ascolta ancora il sistema dopo un tentativo (Windows: Failed dopo Show)
const ASCOLTA: Duration = Duration::from_secs(20);
/// quante volte si prova, in un avvio (all'inizio ogni 30 secondi, poi più di rado)
const TENTATIVI: u32 = 20;

/// con Errore::Dopo
const DOPO: Duration = Duration::from_secs(60);
/// dopo tanta attesa (Errore::Dopo di fila) la si manda lo stesso: al peggio Windows la mette
/// nel centro notifiche, e si vede la campanella. Così un "adesso no" che non finisce mai (o
/// che Windows dice per sbaglio) non la ferma per sempre
const DOPO_AL_MASSIMO: Duration = Duration::from_secs(15 * 60);

/// tra un tentativo non riuscito e il prossimo: 30 s, 1 min, 2 min, poi ogni 5 minuti
fn attesa(tentativi: u32) -> Duration {
    Duration::from_secs(match tentativi {
        0 | 1 => 30,
        2 => 60,
        3 => 120,
        _ => 300,
    })
}

/// un tentativo: per quale versione, dove arriva la risposta del sistema, quando è partito,
/// se una risposta è già arrivata
struct Tentativo {
    versione: String,
    rx: Receiver<Esito>,
    partito: Instant,
    risposto: bool,
}

/// La notifica di una versione nuova: una volta in ogni avvio del programma, riprovando
/// finché il sistema non la mostra
pub struct Avviso {
    avvio: Instant,
    /// la versione già annunciata in questo avvio (o per cui non si riprova più)
    fatta: Option<String>,
    /// l'ultimo tentativo, finché si ascolta ancora la risposta
    in_corso: Option<Tentativo>,
    /// i tentativi non riusciti per questa versione, e prima di quando non si riprova
    tentativi: u32,
    non_prima: Option<Instant>,
    /// da quando il sistema dice "adesso no" (Errore::Dopo di fila)
    in_attesa_dal: Option<Instant>,
}

impl Default for Avviso {
    fn default() -> Self {
        Self { avvio: Instant::now(), fatta: None, in_corso: None, tentativi: 0, non_prima: None, in_attesa_dal: None }
    }
}

impl Avviso {
    /// A ogni giro (~2 s). `versione`: la versione nuova da annunciare, None se non ce n'è
    /// (o l'avviso è spento): allora non si fa niente.
    pub fn giro(&mut self, versione: Option<&str>) {
        self.risposte();
        let Some(v) = versione else { return };
        if self.fatta.as_deref() == Some(v) || self.in_corso.as_ref().is_some_and(|t| t.versione == v) {
            return;
        }
        let subito = std::env::var_os("ASCII_ZOO_AGGIORNAMENTI_SUBITO").is_some();
        if (!subito && self.avvio.elapsed() < DOPO_L_AVVIO) || self.non_prima.is_some_and(|t| Instant::now() < t) {
            return;
        }
        if self.in_corso.is_some() {
            // la risposta per un'altra versione non interessa più
            self.in_corso = None;
            self.tentativi = 0;
            self.in_attesa_dal = None;
        }
        let (tx, rx) = channel();
        let testo = if cfg!(target_os = "macos") {
            format!("È uscita la versione {v}: la scarichi dalla prima voce del menu dell'icona.")
        } else {
            format!("È uscita la versione {v}: un clic qui per scaricarla (o la prima voce del menu dell'icona).")
        };
        let forza = self.in_attesa_dal.is_some_and(|t| t.elapsed() >= DOPO_AL_MASSIMO);
        zoo_log!("notifica: versione {v}, tentativo {}{}", self.tentativi + 1, if forza { ", dopo tanta attesa senza aspettare ancora" } else { "" });
        sistema::mostra("ASCII Zoo", &testo, crate::aggiornamenti::PAGINA, "aggiornamenti", forza, tx);
        self.in_corso = Some(Tentativo { versione: v.to_string(), rx, partito: Instant::now(), risposto: false });
        self.risposte();
    }

    /// le risposte del sistema arrivate finora
    fn risposte(&mut self) {
        let Some(t) = &mut self.in_corso else { return };
        let v = t.versione.clone();
        loop {
            let r = match t.rx.try_recv() {
                Ok(r) => r,
                Err(TryRecvError::Empty) if t.partito.elapsed() <= ASCOLTA => return,
                Err(e) => {
                    // nessuna risposta in tempo (o nessuna e basta): si riprova
                    if !t.risposto {
                        zoo_log!("notifica: nessuna risposta dal sistema ({e:?}), si riprova");
                        self.tentativi += 1;
                        self.non_prima = Some(Instant::now() + attesa(self.tentativi));
                    }
                    self.in_corso = None;
                    return;
                }
            };
            t.risposto = true;
            if !matches!(r, Err(Errore::Dopo(_))) {
                self.in_attesa_dal = None;
            }
            match r {
                Ok(()) => {
                    zoo_log!("notifica: versione {v} mostrata");
                    self.fatta = Some(v.clone());
                    self.tentativi = 0;
                    self.non_prima = None;
                }
                Err(Errore::Dopo(e)) => {
                    zoo_log!("notifica: versione {v} non ancora, {e}: si riprova tra {} s", DOPO.as_secs());
                    self.non_prima = Some(Instant::now() + DOPO);
                    self.in_attesa_dal.get_or_insert_with(Instant::now);
                }
                Err(Errore::Spente(e)) => {
                    zoo_log!("notifica: versione {v} non mostrata, {e}: non si riprova");
                    self.fatta = Some(v.clone());
                }
                Err(Errore::Riprova(e)) => {
                    self.tentativi += 1;
                    if self.tentativi >= TENTATIVI {
                        zoo_log!("notifica: versione {v} non mostrata ({e}), {} tentativi: basta per questo avvio", self.tentativi);
                        self.fatta = Some(v.clone());
                    } else {
                        let dopo = attesa(self.tentativi);
                        zoo_log!("notifica: versione {v} non mostrata ({e}), si riprova tra {} s", dopo.as_secs());
                        self.fatta = None;
                        self.non_prima = Some(Instant::now() + dopo);
                    }
                }
            }
        }
    }
}

/// Una notifica e basta (la sveglia): subito, senza aspettare che il sistema dica di mostrarle
/// e senza riprovare, senza link da aprire; `tag`: le notifiche con lo stesso tag si
/// sostituiscono (Windows). Nel log com'è andata, se il sistema lo dice subito
pub fn una(titolo: &str, testo: &str, tag: &str) {
    let (tx, rx) = channel();
    sistema::mostra(titolo, testo, "", tag, true, tx);
    match rx.try_recv() {
        Ok(Ok(())) => zoo_log!("notifica: \"{titolo}\" mostrata"),
        Ok(Err(e)) => zoo_log!("notifica: \"{titolo}\" non mostrata ({e:?})"),
        Err(_) => zoo_log!("notifica: \"{titolo}\" mandata"),
    }
}

#[cfg(windows)]
mod sistema {
    use super::{Errore, Esito};
    use crate::shared::zoo_log;
    use std::sync::mpsc::Sender;
    use windows::core::HSTRING;
    use windows::Data::Xml::Dom::XmlDocument;
    use windows::Foundation::TypedEventHandler;
    use windows::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_APP, QUNS_BUSY, QUNS_NOT_PRESENT, QUNS_PRESENTATION_MODE, QUNS_QUIET_TIME,
        QUNS_RUNNING_D3D_FULL_SCREEN,
    };
    use windows::UI::Notifications::{
        NotificationSetting, ToastDismissalReason, ToastDismissedEventArgs, ToastFailedEventArgs, ToastNotification,
        ToastNotificationManager,
    };

    /// sparita da sola prima di così: non è mai comparsa (il fumetto resta almeno 5 secondi)
    const SUBITO: std::time::Duration = std::time::Duration::from_millis(3000);

    /// l'AppUserModelID con cui Windows riconosce le notifiche di ASCII Zoo
    const AUMID: &str = "AsciiZoo.AsciiZoo";

    thread_local! {
        /// l'ultima notifica, tenuta viva finché Windows può ancora dire com'è andata
        static ULTIMA: std::cell::RefCell<Option<ToastNotification>> = const { std::cell::RefCell::new(None) };
    }

    /// i caratteri speciali dell'XML
    fn xml(s: &str) -> String {
        s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
    }

    /// il nome con cui la notifica compare (e l'icona: quella dell'exe)
    fn registra() -> std::io::Result<()> {
        use winreg::enums::HKEY_CURRENT_USER;
        let (k, _) = winreg::RegKey::predef(HKEY_CURRENT_USER).create_subkey(format!("Software\\Classes\\AppUserModelId\\{AUMID}"))?;
        k.set_value("DisplayName", &"ASCII Zoo")?;
        if let Ok(exe) = std::env::current_exe() {
            k.set_value("IconUri", &exe.to_string_lossy().to_string())?;
        }
        Ok(())
    }

    fn riprova(e: windows::core::Error) -> Errore {
        Errore::Riprova(e.to_string())
    }

    /// `link`: cosa aprire se la si clicca ("" = niente); `tag`: prende il posto di quella con
    /// lo stesso tag nel centro notifiche; `forza`: senza aspettare che Windows dica di mostrarle
    pub fn mostra(titolo: &str, testo: &str, link: &str, tag: &str, forza: bool, esito: Sender<Esito>) {
        let r = prova(titolo, testo, link, tag, forza, &esito);
        let _ = esito.send(r);
    }

    fn prova(titolo: &str, testo: &str, link: &str, tag: &str, forza: bool, esito: &Sender<Esito>) -> Esito {
        // le classi di WinRT vogliono COM acceso nel thread (all'avvio può non esserlo ancora);
        // "già acceso" va bene uguale
        unsafe {
            use windows::Win32::System::Com::{CoInitializeEx, COINIT_APARTMENTTHREADED};
            let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        }
        // Windows adesso non farebbe comparire niente: si aspetta (ASCII_ZOO_NOTIFICA_SENZA_ATTESA,
        // per le prove: la si manda lo stesso)
        let stato = unsafe { SHQueryUserNotificationState() };
        zoo_log!("notifica: stato di Windows {:?}", stato.as_ref().map(|s| s.0));
        let attende = !forza && std::env::var_os("ASCII_ZOO_NOTIFICA_SENZA_ATTESA").is_none();
        if let Some(s) = stato.as_ref().ok().filter(|_| attende) {
            let perche = match *s {
                QUNS_NOT_PRESENT => Some("PC bloccato o salvaschermo"),
                // solo se lo vede anche la pausa dello sfondo: non che conti lo sfondo stesso
                QUNS_BUSY | QUNS_RUNNING_D3D_FULL_SCREEN | QUNS_APP if crate::power::fullscreen_monitor().is_some() => {
                    Some("un'app a schermo intero")
                }
                QUNS_PRESENTATION_MODE => Some("modalità presentazione"),
                QUNS_QUIET_TIME => Some("ora tranquilla di Windows"),
                _ => None,
            };
            if let Some(p) = perche {
                return Err(Errore::Dopo(p.into()));
            }
        }
        registra().map_err(|e| Errore::Riprova(format!("registro: {e}")))?;
        let avvisi = ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(AUMID)).map_err(riprova)?;
        // spente nelle impostazioni di Windows: Show riuscirebbe, ma non si vedrebbe niente
        match avvisi.Setting() {
            Ok(NotificationSetting::Enabled) | Err(_) => {}
            Ok(s) => {
                return Err(Errore::Spente(
                    match s {
                        NotificationSetting::DisabledForApplication => "notifiche spente per ASCII Zoo nelle impostazioni di Windows",
                        NotificationSetting::DisabledForUser => "notifiche spente nelle impostazioni di Windows",
                        NotificationSetting::DisabledByGroupPolicy => "notifiche spente dall'amministratore",
                        _ => "notifiche spente",
                    }
                    .into(),
                ))
            }
        }
        let doc = XmlDocument::new().map_err(riprova)?;
        // senza link un clic la chiude e basta
        let apre = if link.is_empty() { String::new() } else { format!(" activationType=\"protocol\" launch=\"{}\"", xml(link)) };
        let contenuto = format!(
            "<toast{apre}><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text></binding></visual></toast>",
            xml(titolo),
            xml(testo)
        );
        doc.LoadXml(&HSTRING::from(contenuto)).map_err(riprova)?;
        let toast = ToastNotification::CreateToastNotification(&doc).map_err(riprova)?;
        // al posto di quella di prima, se c'è ancora nel centro notifiche
        let _ = toast.SetTag(&HSTRING::from(tag));
        let _ = toast.SetGroup(&HSTRING::from(tag));
        // Windows non è riuscito a mostrarla (dopo Show): si riprova
        let tx = esito.clone();
        let _ = toast.Failed(&TypedEventHandler::<ToastNotification, ToastFailedEventArgs>::new(move |_, a| {
            let codice = a.as_ref().and_then(|a| a.ErrorCode().ok()).map(|c| format!("{:#010x}", c.0 as u32)).unwrap_or_default();
            let _ = tx.send(Err(Errore::Riprova(format!("Windows non l'ha mostrata {codice}"))));
            Ok(())
        }));
        // Come se ne è andata. Sparita da sola subito: Windows l'ha messa nel centro notifiche
        // senza farla comparire (Non disturbare), e si riprova
        let tx = esito.clone();
        let partita = std::time::Instant::now();
        let _ = toast.Dismissed(&TypedEventHandler::<ToastNotification, ToastDismissedEventArgs>::new(move |_, a| {
            if let Some(r) = a.as_ref().and_then(|a| a.Reason().ok()) {
                let ms = partita.elapsed().as_millis();
                if r == ToastDismissalReason::TimedOut && partita.elapsed() < SUBITO {
                    let _ = tx.send(Err(Errore::Riprova(format!(
                        "dopo {ms} ms era già nel centro notifiche, senza comparire (Non disturbare?)"
                    ))));
                } else {
                    let come = match r {
                        ToastDismissalReason::UserCanceled => "chiusa con un clic",
                        ToastDismissalReason::TimedOut => "sparita da sola, resta nel centro notifiche",
                        _ => "tolta",
                    };
                    zoo_log!("notifica: {come}, dopo {ms} ms");
                }
            }
            Ok(())
        }));
        avvisi.Show(&toast).map_err(riprova)?;
        ULTIMA.with(|u| *u.borrow_mut() = Some(toast));
        Ok(())
    }
}

#[cfg(target_os = "macos")]
mod sistema {
    use super::{Errore, Esito};
    use std::sync::mpsc::Sender;

    const SCRIPT: &str = r#"on run argv
  display notification (item 2 of argv) with title (item 1 of argv)
end run"#;

    /// (il link no: una notifica di AppleScript cliccata apre Script Editor, non il link)
    pub fn mostra(titolo: &str, testo: &str, _link: &str, _tag: &str, _forza: bool, esito: Sender<Esito>) {
        let r = std::process::Command::new("/usr/bin/osascript")
            .arg("-e")
            .arg(SCRIPT)
            .arg(titolo)
            .arg(testo)
            .status()
            .map_err(|e| Errore::Riprova(e.to_string()))
            .and_then(|s| if s.success() { Ok(()) } else { Err(Errore::Riprova(format!("osascript: {s}"))) });
        let _ = esito.send(r);
    }
}

#[cfg(target_os = "linux")]
mod sistema {
    use super::{Errore, Esito};
    use gtk::glib::prelude::*;
    use gtk::{gio, glib};
    use std::sync::atomic::{AtomicU32, Ordering};
    use std::sync::mpsc::Sender;
    use std::sync::Mutex;

    const NOME: &str = "org.freedesktop.Notifications";
    const PERCORSO: &str = "/org/freedesktop/Notifications";

    /// la notifica mostrata (il suo numero) e il link da aprire se la si clicca
    static ULTIMA: AtomicU32 = AtomicU32::new(0);
    static LINK: Mutex<String> = Mutex::new(String::new());

    /// La risposta arriva dopo, dal ciclo di GTK: niente attese qui. Senza nessun demone delle
    /// notifiche (all'accesso su Hyprland o sway può partire dopo di noi) D-Bus risponde
    /// subito con un errore, e si riprova.
    /// Senza link niente azioni (e il link della notifica di prima resta quello); la sveglia
    /// (`tag` "sveglia") è urgente: molti demoni la lasciano lì finché non la si chiude.
    pub fn mostra(titolo: &str, testo: &str, link: &str, tag: &str, _forza: bool, esito: Sender<Esito>) {
        let bus = match gio::bus_get_sync(gio::BusType::Session, gio::Cancellable::NONE) {
            Ok(b) => b,
            Err(e) => {
                let _ = esito.send(Err(Errore::Riprova(e.to_string())));
                return;
            }
        };
        let con_link = !link.is_empty();
        if con_link {
            ascolta(&bus);
            if let Ok(mut l) = LINK.lock() {
                *l = link.to_string();
            }
        }
        let azioni: &[&str] = if con_link { &["default", "Scarica"] } else { &[] };
        let suggerimenti = glib::VariantDict::new(None);
        suggerimenti.insert_value("desktop-entry", &"ascii-zoo".to_variant());
        if tag == "sveglia" {
            suggerimenti.insert_value("urgency", &2u8.to_variant());
        }
        // (susssasa{sv}i): nome, sostituisce, icona, titolo, testo, azioni, suggerimenti, durata
        let args = glib::Variant::tuple_from_iter([
            "ASCII Zoo".to_variant(),
            0u32.to_variant(),
            "ascii-zoo".to_variant(),
            titolo.to_variant(),
            testo.to_variant(),
            azioni.to_variant(),
            suggerimenti.end(),
            (-1i32).to_variant(),
        ]);
        bus.call(
            Some(NOME),
            PERCORSO,
            NOME,
            "Notify",
            Some(&args),
            glib::VariantTy::new("(u)").ok(),
            gio::DBusCallFlags::NONE,
            10_000,
            gio::Cancellable::NONE,
            move |r| {
                let r = match r {
                    Ok(v) => match v.get::<(u32,)>() {
                        Some((id,)) => {
                            if con_link {
                                ULTIMA.store(id, Ordering::SeqCst);
                            }
                            Ok(())
                        }
                        None => Err(Errore::Riprova("risposta strana dal demone".into())),
                    },
                    Err(e) => Err(Errore::Riprova(e.to_string())),
                };
                let _ = esito.send(r);
            },
        );
    }

    /// una volta sola: quando si clicca la notifica (ActionInvoked) si apre il link
    fn ascolta(bus: &gio::DBusConnection) {
        static FATTO: std::sync::OnceLock<()> = std::sync::OnceLock::new();
        FATTO.get_or_init(|| {
            let _ = bus.signal_subscribe(
                Some(NOME),
                Some(NOME),
                Some("ActionInvoked"),
                Some(PERCORSO),
                None,
                gio::DBusSignalFlags::NONE,
                |_, _, _, _, _, v| {
                    let Some((id, _azione)) = v.get::<(u32, String)>() else { return };
                    if id != 0 && id == ULTIMA.load(Ordering::SeqCst) {
                        let link = LINK.lock().map(|l| l.clone()).unwrap_or_default();
                        if !link.is_empty() {
                            let _ = std::process::Command::new("xdg-open").arg(link).spawn();
                        }
                    }
                },
            );
        });
    }
}
