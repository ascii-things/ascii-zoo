//! Il menu dell'icona. Dalla 0.16 è piccolo: Impostazioni… ed Esci (più la versione nuova,
//! quando c'è); tutte le impostazioni sono nella finestra (shared/impostazioni.rs). Su Windows
//! e macOS il clic sinistro sull'icona apre direttamente la finestra e il menu è sul destro;
//! su Linux l'icona (AppIndicator) non riceve clic e il clic apre questo menu.

use super::*;

/// "Schermo 1, principale (2560×1600)"
pub(super) fn nome_schermo(n: usize, s: &Schermo) -> String {
    let principale = if n == 0 { ", principale" } else { "" };
    format!("Schermo {}{principale} ({}×{})", n + 1, s.larghezza, s.altezza)
}

pub struct Menus {
    /// "Impostazioni…": la finestra con tutte le impostazioni
    pub impostazioni: IconMenuItem,
    pub esci: IconMenuItem,
    /// in cima al menu, solo quando su GitHub c'è una versione più nuova (vedi
    /// Core::mostra_aggiornamento): apre la pagina per scaricarla
    pub(super) aggiornamento: IconMenuItem,
    pub(super) aggiornamento_riga: PredefinedMenuItem,
}

/// icona dell'area di notifica / barra dei menu: una piccola koi arancione e bianca
pub fn tray_icon_image() -> Icon {
    let (px, n) = icona_rgba();
    Icon::from_rgba(px, n, n).expect("icona")
}

/// la koi dell'icona, 32×32 RGBA (anche per la finestra delle impostazioni)
pub fn icona_rgba() -> (Vec<u8>, u32) {
    const N: u32 = 32;
    let mut px = vec![0u8; (N * N * 4) as usize];
    for y in 0..N {
        for x in 0..N {
            let (fx, fy) = (x as f32 - 15.5, y as f32 - 15.5);
            // corpo ellittico + coda a sinistra
            let body = (fx / 12.0).powi(2) + (fy / 7.5).powi(2) <= 1.0 && fx > -9.0;
            let tail = fx <= -8.0 && fx >= -15.0 && fy.abs() <= (-8.0 - fx) * 0.9 + 1.0;
            if !(body || tail) {
                continue;
            }
            let spot = ((fx - 2.0) / 5.0).powi(2) + ((fy + 1.5) / 3.5).powi(2) <= 1.0;
            let eye = (fx - 8.0).powi(2) + (fy + 2.0).powi(2) <= 1.6;
            let (r, g, b) = if eye { (20, 20, 30) } else if spot { (246, 242, 233) } else { (255, 143, 46) };
            let i = ((y * N + x) * 4) as usize;
            px[i..i + 4].copy_from_slice(&[r, g, b, 255]);
        }
    }
    (px, N)
}

/// Linux con GNOME: l'app è stata aggiornata ma GNOME usa ancora l'estensione di prima (la
/// carica solo all'accesso): in cima al menu una riga dice di uscire e rientrare. Si sceglie
/// prima di Core::new (vedi linux.rs).
pub(super) static ESTENSIONE_VECCHIA: std::sync::OnceLock<()> = std::sync::OnceLock::new();

#[cfg(target_os = "linux")]
pub fn estensione_vecchia() {
    let _ = ESTENSIONE_VECCHIA.set(());
}

/// Linux: una riga grigia in cima al menu con qualcosa che manca per lo sfondo (es. su
/// Hyprland senza gtk-layer-shell). Come ESTENSIONE_VECCHIA, si sceglie prima di Core::new.
pub(super) static AVVISO_IN_CIMA: std::sync::OnceLock<String> = std::sync::OnceLock::new();

#[cfg(target_os = "linux")]
pub fn avviso_in_cima(testo: &str) {
    let _ = AVVISO_IN_CIMA.set(testo.to_string());
}

pub(super) fn build_menu() -> (Menu, Menus) {
    let menu = Menu::new();
    if ESTENSIONE_VECCHIA.get().is_some() {
        let _ = menu.append(&MenuItem::new("Esci e rientra nella sessione per finire l'aggiornamento", false, None));
        let _ = menu.append(&PredefinedMenuItem::separator());
    }
    if let Some(testo) = AVVISO_IN_CIMA.get() {
        let _ = menu.append(&MenuItem::new(testo, false, None));
        let _ = menu.append(&PredefinedMenuItem::separator());
    }
    let m = Menus {
        impostazioni: IconMenuItem::new(voce("Impostazioni…"), true, None, None),
        esci: IconMenuItem::new(voce("Esci"), true, None, None),
        aggiornamento: IconMenuItem::new(voce("È uscita una versione nuova: scaricala…"), true, None, None),
        aggiornamento_riga: PredefinedMenuItem::separator(),
    };
    let _ = menu.append(&m.impostazioni);
    let _ = menu.append(&PredefinedMenuItem::separator());
    let _ = menu.append(&m.esci);
    // le icone colorate (macOS; su Windows le disegna menu_disegno_win.rs)
    for v in [&m.impostazioni, &m.esci, &m.aggiornamento] {
        v.set_icon(icona_voce(&v.text()));
    }
    (menu, m)
}

/// L'icona colorata di una voce (icone.rs) per macOS: 36 pixel, 18 punti sugli schermi
/// Retina. Su Windows il menu lo disegniamo noi (menu_disegno_win.rs) con le stesse icone
/// alla misura dello schermo; su Linux le icone non arrivano al menu (vedi `voce`).
pub(super) fn icona_voce(testo: &str) -> Option<tray_icon::menu::Icon> {
    if !cfg!(target_os = "macos") {
        return None;
    }
    let n = 36;
    let px = crate::icone::disegna(crate::icone::per_voce(testo)?, n)?;
    tray_icon::menu::Icon::from_rgba(px, n as u32, n as u32).ok()
}

/// Il nome di una voce del menu. Su Linux il menu lo disegna il sistema (GNOME, KDE, la barra
/// di Hyprland o sway) da quello che libayatana-appindicator esporta su D-Bus, che delle voci
/// di muda porta solo nome e spunta, non l'icona: lì il colore lo dà un'emoji davanti al nome
/// delle voci principali. Non con l'estensione di GNOME di prima in memoria (vedi
/// ESTENSIONE_VECCHIA), che riconosce il menu dai nomi.
pub fn voce(testo: &str) -> String {
    #[cfg(target_os = "linux")]
    if ESTENSIONE_VECCHIA.get().is_none() {
        if let Some(k) = crate::icone::per_voce(testo) {
            return format!("{}  {testo}", crate::icone::emoji(k));
        }
    }
    testo.to_string()
}
