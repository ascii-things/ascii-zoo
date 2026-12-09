//! Windows: il menu dell'icona (clic destro), disegnato da noi (menu_disegno_win.rs).
//!
//! Dalla 0.16 il menu ha solo Impostazioni… ed Esci (più la versione nuova, quando c'è): le
//! impostazioni sono nella finestra, che si apre anche con il clic sinistro sull'icona. Non
//! serve più tenere aperto il menu dopo una spunta. Qui restano le finestre del menu che
//! servono al disegno e alla prova in CI, e `aperto()`.

use std::sync::atomic::{AtomicIsize, Ordering};

use tray_icon::menu::{ContextMenu, Menu};
use tray_icon::TrayIcon;
use windows::core::w;
use windows::Win32::Foundation::HWND;
use windows::Win32::System::Threading::GetCurrentProcessId;
use windows::Win32::UI::WindowsAndMessaging::*;

use crate::shared::zoo_log;

/// la finestra nascosta di tray-icon: riceve il WM_COMMAND del menu (muda la sottoclassa)
static TRAY: AtomicIsize = AtomicIsize::new(0);
/// il menu come lo mostra tray-icon (serve solo alla prova in CI)
static HMENU_TRAY: AtomicIsize = AtomicIsize::new(0);

/// prova in CI: apri il menu nel punto (x, y) in wParam e lParam, con ASCII_ZOO_PROVA_MENU=1
pub const WM_PROVA_MENU: u32 = WM_APP + 2;

/// da chiamare una volta, dopo aver creato l'icona
pub fn prepara(menu: &Menu, tray: &TrayIcon) {
    TRAY.store(tray.window_handle() as isize, Ordering::SeqCst);
    HMENU_TRAY.store(menu.hpopupmenu(), Ordering::SeqCst);
    super::disegno::prepara(HWND(tray.window_handle() as *mut _), menu.hpopupmenu());
}

/// le finestre dei menu aperti (classe "#32768") di questo programma
unsafe fn finestre_menu() -> Vec<HWND> {
    let mut v = Vec::new();
    let mut dopo = None;
    while let Ok(h) = FindWindowExW(None, dopo, w!("#32768"), None) {
        dopo = Some(h);
        let mut pid = 0;
        GetWindowThreadProcessId(h, Some(&mut pid));
        if pid == GetCurrentProcessId() && IsWindowVisible(h).as_bool() {
            v.push(h);
        }
    }
    v
}

/// il menu dell'icona è aperto adesso
pub fn aperto() -> bool {
    unsafe { !finestre_menu().is_empty() }
}

/// Prova in CI: apre il menu come fa tray-icon dopo un clic destro sull'icona (stessa
/// chiamata, stessa finestra), per quando l'icona non si può cliccare davvero.
pub unsafe fn apri_per_prova(x: i32, y: i32) {
    if std::env::var_os("ASCII_ZOO_PROVA_MENU").is_none_or(|v| v != "1") {
        return;
    }
    zoo_log!("prova: apro il menu in {x}, {y}");
    let tray = HWND(TRAY.load(Ordering::SeqCst) as *mut _);
    let _ = SetForegroundWindow(tray);
    let hm = HMENU(HMENU_TRAY.load(Ordering::SeqCst) as *mut _);
    let _ = TrackPopupMenu(hm, TPM_BOTTOMALIGN | TPM_LEFTALIGN, x, y, None, tray, None);
}
