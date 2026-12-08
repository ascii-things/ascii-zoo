//! La finestra "Impostazioni…" su Linux e macOS: una finestra di tao con dentro la WebView
//! della pagina delle impostazioni (shared/impostazioni.rs). Su Windows è finestra_win.rs.
//!
//! La pagina manda un messaggio per ogni cambio (`manda`, chiamata da wry sul thread
//! principale); chi apre la finestra lo passa a `Core::dalla_finestra` e poi le rimanda lo
//! stato con `aggiorna`. Chiusa la finestra, la si butta via (WebView compresa): non resta
//! niente in memoria finché non la si riapre.

use tao::dpi::LogicalSize;
use tao::event_loop::EventLoopWindowTarget;
#[cfg(target_os = "linux")]
use tao::platform::unix::WindowExtUnix;
use tao::window::{Icon, Window, WindowBuilder, WindowId};
#[cfg(target_os = "linux")]
use wry::WebViewBuilderExtUnix;
use wry::{WebView, WebViewBuilder};

use crate::shared::{self, zoo_log};

pub const TITOLO: &str = "Impostazioni di ASCII Zoo";
/// grandezza all'apertura e minima, in punti
pub const GRANDEZZA: (f64, f64) = (880.0, 640.0);
pub const MINIMA: (f64, f64) = (600.0, 440.0);

pub struct Finestra {
    // la WebView va via prima della finestra (i campi si buttano nell'ordine in cui sono scritti)
    webview: WebView,
    window: Window,
    /// l'ultimo stato mandato alla pagina
    ultimo: String,
    /// chiusa con la X, quando: la pagina manda quello che ha in sospeso, poi va via (vedi `chiudi`)
    chiusura: Option<std::time::Instant>,
}

impl Finestra {
    /// Apre la finestra; `manda` riceve i messaggi della pagina
    pub fn apri<T: 'static>(target: &EventLoopWindowTarget<T>, scuro: bool, manda: impl Fn(String) + 'static) -> Option<Self> {
        let (px, n) = shared::icona_rgba();
        let window = WindowBuilder::new()
            .with_title(TITOLO)
            .with_inner_size(LogicalSize::new(GRANDEZZA.0, GRANDEZZA.1))
            .with_min_inner_size(LogicalSize::new(MINIMA.0, MINIMA.1))
            .with_window_icon(Icon::from_rgba(px, n, n).ok())
            .with_visible(false)
            .build(target)
            .map_err(|e| zoo_log!("impostazioni: la finestra non si apre: {e}"))
            .ok()?;
        let builder = WebViewBuilder::new()
            .with_custom_protocol("impostazioni".into(), |_id, _req| shared::pagina_impostazioni())
            .with_navigation_handler(shared::navigazione_impostazioni)
            .with_new_window_req_handler(|_, _| wry::NewWindowResponse::Deny)
            .with_url(shared::URL_IMPOSTAZIONI)
            .with_background_color(shared::fondo_impostazioni(scuro))
            .with_devtools(false)
            .with_ipc_handler(move |req| manda(req.into_body()));
        #[cfg(target_os = "linux")]
        let webview = window.default_vbox().map(|v| builder.build_gtk(v));
        #[cfg(target_os = "macos")]
        let webview = Some(builder.build(&window));
        let webview = match webview {
            Some(Ok(w)) => w,
            Some(Err(e)) => {
                zoo_log!("impostazioni: la WebView non parte: {e}");
                return None;
            }
            None => return None,
        };
        window.set_visible(true);
        window.set_focus();
        zoo_log!("impostazioni: finestra aperta");
        Some(Self { webview, window, ultimo: String::new(), chiusura: None })
    }

    pub fn id(&self) -> WindowId {
        self.window.id()
    }

    /// Chiusa con la X: la finestra sparisce subito, ma la WebView resta finché la pagina non ha
    /// mandato quello che aveva in sospeso (un testo scritto e non ancora mandato) e poi
    /// {"azione": "chiudi"} (Esito::ChiudiImpostazioni); se non risponde, `scaduta`
    pub fn chiudi(&mut self) {
        if self.chiusura.is_none() {
            self.window.set_visible(false);
            let _ = self.webview.evaluate_script(shared::JS_CHIUDI_IMPOSTAZIONI);
            self.chiusura = Some(std::time::Instant::now());
        }
    }

    /// si sta chiudendo (vedi `chiudi`)
    pub fn in_chiusura(&self) -> bool {
        self.chiusura.is_some()
    }

    /// chiusa da più di un secondo e mezzo senza risposta della pagina: va buttata via lo stesso
    pub fn scaduta(&self) -> bool {
        self.chiusura.is_some_and(|t| t.elapsed() > std::time::Duration::from_millis(1500))
    }

    /// già aperta: la si rimette davanti
    pub fn davanti(&self) {
        self.window.set_minimized(false);
        self.window.set_visible(true);
        self.window.set_focus();
    }

    /// Manda lo stato alla pagina; se non è cambiato dall'ultima volta, solo con `sempre`
    pub fn aggiorna(&mut self, stato: &serde_json::Value, sempre: bool) {
        let s = stato.to_string();
        if !sempre && s == self.ultimo {
            return;
        }
        let _ = self.webview.evaluate_script(&shared::js_stato_impostazioni(&s));
        self.ultimo = s;
    }
}
