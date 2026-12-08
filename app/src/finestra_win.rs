//! La finestra "Impostazioni…" su Windows: una finestra normale con dentro la WebView2 della
//! pagina delle impostazioni (shared/impostazioni.rs). Su Linux e macOS è finestra.rs.
//!
//! I messaggi della pagina arrivano mentre Windows consegna i messaggi della finestra, magari
//! con l'App già in uso (win.rs la tiene in un RefCell): si mettono in coda e si avvisa la
//! finestra di controllo (WM_IMPOSTAZIONI), che li passa a `Core::dalla_finestra` appena può.
//! Lo stesso per la chiusura: la WebView si butta via fuori dalla procedura della finestra.

use std::cell::RefCell;
use std::num::NonZeroIsize;
use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};

use raw_window_handle::{HandleError, HasWindowHandle, RawWindowHandle, Win32WindowHandle, WindowHandle};
use windows::core::{w, BOOL};
use windows::Win32::Foundation::{HINSTANCE, HWND, LPARAM, LRESULT, POINT, RECT, WPARAM};
use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWINDOWATTRIBUTE};
use windows::Win32::Graphics::Gdi::{GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTOPRIMARY};
use windows::Win32::UI::HiDpi::{GetDpiForMonitor, GetDpiForWindow, MDT_EFFECTIVE_DPI};
use windows::Win32::UI::WindowsAndMessaging::*;
use wry::{WebContext, WebView, WebViewBuilder};

use crate::shared::{self, zoo_log};

/// alla finestra di controllo: ci sono messaggi della pagina, o la finestra è stata chiusa
pub const WM_IMPOSTAZIONI: u32 = WM_APP + 4;

pub const TITOLO: &str = "Impostazioni di ASCII Zoo";
/// grandezza all'apertura e minima, in pixel a 96 dpi
const GRANDEZZA: (i32, i32) = (880, 640);
const MINIMA: (i32, i32) = (600, 440);

/// la finestra di controllo di win.rs, a cui avvisare
static CTL: AtomicIsize = AtomicIsize::new(0);
/// la X della finestra è stata premuta
static CHIUSA: AtomicBool = AtomicBool::new(false);

thread_local! {
    /// i messaggi della pagina ancora da leggere (tutto succede sul thread dell'interfaccia)
    static MESSAGGI: RefCell<Vec<String>> = const { RefCell::new(Vec::new()) };
}

struct Host(HWND);
impl HasWindowHandle for Host {
    fn window_handle(&self) -> Result<WindowHandle<'_>, HandleError> {
        let raw = Win32WindowHandle::new(NonZeroIsize::new(self.0 .0 as isize).ok_or(HandleError::Unavailable)?);
        Ok(unsafe { WindowHandle::borrow_raw(RawWindowHandle::Win32(raw)) })
    }
}

pub struct Finestra {
    /// Option: nel drop la WebView va via prima della finestra
    webview: Option<WebView>,
    hwnd: HWND,
    icone: [HICON; 2],
    ultimo: String,
    /// la barra del titolo è scura (segue il tema della pagina)
    scura: bool,
    /// chiusa con la X, quando: la pagina manda quello che ha in sospeso, poi va via (vedi `chiudi`)
    chiusura: Option<std::time::Instant>,
}

/// la barra del titolo scura o chiara (DWMWA_USE_IMMERSIVE_DARK_MODE)
unsafe fn barra_scura(hwnd: HWND, scura: bool) {
    let si = BOOL(scura as i32);
    let _ = DwmSetWindowAttribute(hwnd, DWMWINDOWATTRIBUTE(20), &si as *const BOOL as *const _, 4);
}

fn avvisa() {
    let ctl = CTL.load(Ordering::SeqCst);
    if ctl != 0 {
        unsafe {
            let _ = PostMessageW(Some(HWND(ctl as *mut _)), WM_IMPOSTAZIONI, WPARAM(0), LPARAM(0));
        }
    }
}

unsafe extern "system" fn procedura(hwnd: HWND, msg: u32, wp: WPARAM, lp: LPARAM) -> LRESULT {
    match msg {
        WM_CLOSE => {
            // la si nasconde subito; WebView e finestra le butta via win.rs quando la pagina ha
            // mandato quello che aveva in sospeso (vedi `chiusa` e `Finestra::chiudi`)
            let _ = ShowWindow(hwnd, SW_HIDE);
            CHIUSA.store(true, Ordering::SeqCst);
            avvisa();
            LRESULT(0)
        }
        WM_GETMINMAXINFO => {
            let dpi = GetDpiForWindow(hwnd).max(96) as i32;
            let mmi = &mut *(lp.0 as *mut MINMAXINFO);
            mmi.ptMinTrackSize = POINT { x: MINIMA.0 * dpi / 96, y: MINIMA.1 * dpi / 96 };
            LRESULT(0)
        }
        WM_DPICHANGED => {
            // un altro schermo, un'altra scala: Windows suggerisce dove e quanto grande
            let r = &*(lp.0 as *const RECT);
            let _ = SetWindowPos(hwnd, None, r.left, r.top, r.right - r.left, r.bottom - r.top, SWP_NOZORDER | SWP_NOACTIVATE);
            LRESULT(0)
        }
        _ => DefWindowProcW(hwnd, msg, wp, lp),
    }
}

/// la koi dell'icona come HICON (32×32)
unsafe fn icona() -> Option<HICON> {
    let (px, n) = shared::icona_rgba();
    // BGRA, e la maschera AND tutta a zero (conta l'alfa)
    let bgra: Vec<u8> = px.chunks(4).flat_map(|c| [c[2], c[1], c[0], c[3]]).collect();
    let and = vec![0u8; (n * n / 8) as usize];
    CreateIcon(None, n as i32, n as i32, 1, 32, and.as_ptr(), bgra.as_ptr()).ok()
}

impl Finestra {
    /// Apre la finestra, al centro dello schermo con il puntatore. `ctl`: la finestra di
    /// controllo (riceve WM_IMPOSTAZIONI); `profilo`: la cartella della WebView2, la stessa
    /// degli sfondi
    pub fn apri(hinst: HINSTANCE, ctl: HWND, scuro: bool, profilo: Option<std::path::PathBuf>) -> Option<Self> {
        CTL.store(ctl.0 as isize, Ordering::SeqCst);
        CHIUSA.store(false, Ordering::SeqCst);
        unsafe {
            static REGISTRATA: std::sync::Once = std::sync::Once::new();
            REGISTRATA.call_once(|| {
                RegisterClassW(&WNDCLASSW {
                    lpfnWndProc: Some(procedura),
                    hInstance: hinst,
                    lpszClassName: w!("AsciiZooImpostazioni"),
                    hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(),
                    ..Default::default()
                });
            });
            // lo schermo con il puntatore: lì, al centro, alla sua scala
            let mut p = POINT::default();
            let _ = GetCursorPos(&mut p);
            let mon = MonitorFromPoint(p, MONITOR_DEFAULTTOPRIMARY);
            let mut mi = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
            let _ = GetMonitorInfoW(mon, &mut mi);
            let (mut dx, mut dy) = (96u32, 96u32);
            let _ = GetDpiForMonitor(mon, MDT_EFFECTIVE_DPI, &mut dx, &mut dy);
            let area = mi.rcWork;
            let (aw, ah) = (area.right - area.left, area.bottom - area.top);
            let w = (GRANDEZZA.0 * dx as i32 / 96).min(aw);
            let h = (GRANDEZZA.1 * dx as i32 / 96).min(ah);
            let titolo: Vec<u16> = TITOLO.encode_utf16().chain([0]).collect();
            let hwnd = CreateWindowExW(
                WINDOW_EX_STYLE::default(),
                w!("AsciiZooImpostazioni"),
                windows::core::PCWSTR(titolo.as_ptr()),
                WS_OVERLAPPEDWINDOW,
                area.left + (aw - w) / 2,
                area.top + (ah - h) / 2,
                w,
                h,
                None,
                None,
                Some(hinst),
                None,
            )
            .map_err(|e| zoo_log!("impostazioni: la finestra non si apre: {e}"))
            .ok()?;
            let icone = [icona().unwrap_or_default(), icona().unwrap_or_default()];
            SendMessageW(hwnd, WM_SETICON, Some(WPARAM(ICON_BIG as usize)), Some(LPARAM(icone[0].0 as isize)));
            SendMessageW(hwnd, WM_SETICON, Some(WPARAM(ICON_SMALL as usize)), Some(LPARAM(icone[1].0 as isize)));
            // la barra del titolo scura, se la pagina è scura
            barra_scura(hwnd, scuro);
            let mut contesto = WebContext::new(profilo);
            let (r, g, b, a) = shared::fondo_impostazioni(scuro);
            let built = WebViewBuilder::new_with_web_context(&mut contesto)
                .with_custom_protocol("impostazioni".into(), |_id, _req| shared::pagina_impostazioni())
                .with_navigation_handler(shared::navigazione_impostazioni)
                .with_new_window_req_handler(|_, _| wry::NewWindowResponse::Deny)
                .with_url(shared::URL_IMPOSTAZIONI)
                .with_background_color((r, g, b, a))
                .with_devtools(false)
                .with_ipc_handler(|req| {
                    MESSAGGI.with(|m| m.borrow_mut().push(req.into_body()));
                    avvisa();
                })
                .build(&Host(hwnd));
            let webview = match built {
                Ok(v) => v,
                Err(e) => {
                    zoo_log!("impostazioni: la WebView non parte: {e}");
                    let _ = DestroyWindow(hwnd);
                    for i in icone {
                        if !i.is_invalid() {
                            let _ = DestroyIcon(i);
                        }
                    }
                    return None;
                }
            };
            let _ = ShowWindow(hwnd, SW_SHOW);
            let _ = SetForegroundWindow(hwnd);
            let _ = webview.focus();
            zoo_log!("impostazioni: finestra aperta");
            Some(Self { webview: Some(webview), hwnd, icone, ultimo: String::new(), scura: scuro, chiusura: None })
        }
    }

    /// Chiusa con la X (già nascosta da WM_CLOSE): la WebView resta finché la pagina non ha
    /// mandato quello che aveva in sospeso (un testo scritto e non ancora mandato) e poi
    /// {"azione": "chiudi"} (Esito::ChiudiImpostazioni); se non risponde, `scaduta`
    pub fn chiudi(&mut self) {
        if self.chiusura.is_none() {
            if let Some(w) = &self.webview {
                let _ = w.evaluate_script(shared::JS_CHIUDI_IMPOSTAZIONI);
            }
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
        unsafe {
            if IsIconic(self.hwnd).as_bool() {
                let _ = ShowWindow(self.hwnd, SW_RESTORE);
            }
            let _ = ShowWindow(self.hwnd, SW_SHOW);
            let _ = SetForegroundWindow(self.hwnd);
        }
    }

    /// Manda lo stato alla pagina; se non è cambiato dall'ultima volta, solo con `sempre`
    pub fn aggiorna(&mut self, stato: &serde_json::Value, sempre: bool) {
        let s = stato.to_string();
        if !sempre && s == self.ultimo {
            return;
        }
        if let Some(w) = &self.webview {
            let _ = w.evaluate_script(&shared::js_stato_impostazioni(&s));
        }
        self.ultimo = s;
        // il tema cambiato: anche la barra del titolo ("auto" = il sistema non si sa: scura)
        let scura = stato["tema"].as_str() != Some("chiaro");
        if scura != self.scura {
            self.scura = scura;
            unsafe {
                barra_scura(self.hwnd, scura);
                // la barra si ridisegna al prossimo cambio di attivazione: la si forza
                let _ = SetWindowPos(self.hwnd, None, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
        }
    }
}

impl Drop for Finestra {
    fn drop(&mut self) {
        self.webview = None;
        unsafe {
            let _ = DestroyWindow(self.hwnd);
            for i in self.icone {
                if !i.is_invalid() {
                    let _ = DestroyIcon(i);
                }
            }
        }
        zoo_log!("impostazioni: finestra chiusa");
    }
}

/// true (una volta) se la finestra è stata chiusa con la X
pub fn chiusa() -> bool {
    CHIUSA.swap(false, Ordering::SeqCst)
}

/// i messaggi arrivati dalla pagina, da passare a `Core::dalla_finestra`
pub fn messaggi() -> Vec<String> {
    MESSAGGI.with(|m| std::mem::take(&mut *m.borrow_mut()))
}
