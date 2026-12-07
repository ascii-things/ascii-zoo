//! Linux, modo "strato": Hyprland, sway, niri, river, Wayfire, labwc, COSMIC… cioè i
//! compositori Wayland con il protocollo wlr-layer-shell. Lì uno sfondo animato è una
//! superficie nello strato più basso (background), sotto le finestre e sotto le barre, ed è
//! quello che fanno swaybg, hyprpaper, awww e mpvpaper. Una finestra X11 di tipo "desktop"
//! (il modo X11 di linux.rs) lì non resta sotto: diventa una finestra come le altre.
//!
//! Lo strato lo dà gtk-layer-shell (libgtk-layer-shell.so.0, pacchetto `libgtk-layer-shell0`
//! su Debian/Ubuntu, `gtk-layer-shell` su Arch e Fedora), che si carica a mano all'avvio:
//! l'app non dipende da lei e su GNOME, KDE o X11 non serve. La versione per GTK 3 non
//! intercetta libwayland (lo fa solo quella per GTK 4): basta caricarla prima che la
//! finestra compaia.

use std::ffi::{c_char, c_int, c_void, CString};
use std::sync::OnceLock;

use gtk::glib::translate::ToGlibPtr;
use gtk::prelude::*;

const LIBRERIA: &str = "libgtk-layer-shell.so.0";

/// il nome dello strato: per le regole del compositor (es. `layerrule` di Hyprland)
pub const NOME: &str = "ascii-zoo";

type Finestra = *mut c_void;

/// le funzioni di gtk-layer-shell che servono (le stesse dalla 0.1)
struct Funzioni {
    is_supported: unsafe extern "C" fn() -> c_int,
    init_for_window: unsafe extern "C" fn(Finestra),
    set_layer: unsafe extern "C" fn(Finestra, c_int),
    set_anchor: unsafe extern "C" fn(Finestra, c_int, c_int),
    set_exclusive_zone: unsafe extern "C" fn(Finestra, c_int),
    set_keyboard_interactivity: unsafe extern "C" fn(Finestra, c_int),
    set_namespace: unsafe extern "C" fn(Finestra, *const c_char),
    set_monitor: unsafe extern "C" fn(Finestra, *mut c_void),
}

// GtkLayerShellLayer e GtkLayerShellEdge
const STRATO_SFONDO: c_int = 0;
const BORDI: [c_int; 4] = [0, 1, 2, 3]; // sinistra, destra, alto, basso

/// una funzione della libreria, del tipo `T` (un puntatore a funzione `extern "C"`)
///
/// SAFETY: `lib` viene da dlopen e `T` è il tipo giusto della funzione `nome`
unsafe fn simbolo<T: Copy>(lib: *mut c_void, nome: &str) -> Option<T> {
    let s = CString::new(nome).ok()?;
    let p = libc::dlsym(lib, s.as_ptr());
    if p.is_null() || std::mem::size_of::<T>() != std::mem::size_of::<*mut c_void>() {
        return None;
    }
    Some(std::mem::transmute_copy::<*mut c_void, T>(&p))
}

fn carica() -> Option<Funzioni> {
    let nome = CString::new(LIBRERIA).ok()?;
    // SAFETY: dlopen/dlsym con nomi validi e i tipi delle funzioni di gtk-layer-shell (vedi
    // gtk-layer-shell.h); la libreria resta caricata fino alla fine
    unsafe {
        let lib = libc::dlopen(nome.as_ptr(), libc::RTLD_NOW | libc::RTLD_LOCAL);
        if lib.is_null() {
            return None;
        }
        Some(Funzioni {
            is_supported: simbolo(lib, "gtk_layer_is_supported")?,
            init_for_window: simbolo(lib, "gtk_layer_init_for_window")?,
            set_layer: simbolo(lib, "gtk_layer_set_layer")?,
            set_anchor: simbolo(lib, "gtk_layer_set_anchor")?,
            set_exclusive_zone: simbolo(lib, "gtk_layer_set_exclusive_zone")?,
            set_keyboard_interactivity: simbolo(lib, "gtk_layer_set_keyboard_interactivity")?,
            set_namespace: simbolo(lib, "gtk_layer_set_namespace")?,
            set_monitor: simbolo(lib, "gtk_layer_set_monitor")?,
        })
    }
}

fn funzioni() -> Option<&'static Funzioni> {
    static F: OnceLock<Option<Funzioni>> = OnceLock::new();
    F.get_or_init(carica).as_ref()
}

/// gtk-layer-shell c'è (si può caricare)
pub fn libreria() -> bool {
    funzioni().is_some()
}

fn desktop_contiene(nome: &str) -> bool {
    std::env::var("XDG_CURRENT_DESKTOP").is_ok_and(|d| d.split(':').any(|x| x.eq_ignore_ascii_case(nome)))
}

/// la sessione è di KDE: lì le finestre X11 di tipo "desktop" funzionano, si resta su X11
fn kde() -> bool {
    desktop_contiene("KDE")
}

/// Hyprland (anche senza XDG_CURRENT_DESKTOP: lo dice la sua variabile)
pub fn hyprland() -> bool {
    std::env::var_os("HYPRLAND_INSTANCE_SIGNATURE").is_some() || desktop_contiene("Hyprland")
}

/// Prima che parta GTK: sotto Wayland, fuori da GNOME e KDE, si prova lo strato.
/// ASCII_ZOO_SFONDO=strato lo chiede ovunque, ASCII_ZOO_SFONDO=x11 mai; anche GDK_BACKEND
/// messo a mano su qualcosa che non comincia con "wayland" vuol dire X11.
pub fn da_provare(gnome: bool) -> bool {
    if std::env::var_os("WAYLAND_DISPLAY").is_none() {
        return false;
    }
    match std::env::var("ASCII_ZOO_SFONDO").as_deref() {
        Ok("x11") => return false,
        Ok("strato") => {}
        _ => {
            if gnome || kde() {
                return false;
            }
            if let Ok(b) = std::env::var("GDK_BACKEND") {
                if !b.split(',').next().is_some_and(|x| matches!(x.trim(), "wayland" | "*" | "")) {
                    return false;
                }
            }
        }
    }
    true
}

/// Dopo che GTK è partito (su Wayland): il compositor ha davvero wlr-layer-shell
pub fn supportato() -> bool {
    // SAFETY: GTK è inizializzato (lo fa l'event loop di tao prima di chiamare qui)
    funzioni().is_some_and(|f| unsafe { (f.is_supported)() != 0 })
}

/// Fa della finestra, che non deve essere ancora comparsa, lo sfondo dello schermo
/// `monitor`: strato background, attaccata ai quattro bordi, sotto le barre (zona esclusiva
/// -1: arriva fin sotto la barra di MacShell, che è trasparente), senza tastiera.
pub fn prepara(gw: &gtk::ApplicationWindow, monitor: Option<&gtk::gdk::Monitor>) -> bool {
    let Some(f) = funzioni() else { return false };
    if gw.window().is_some() {
        // già realizzata: gtk-layer-shell non potrebbe più cambiarle ruolo
        return false;
    }
    let w: *mut gtk::ffi::GtkWindow = gw.upcast_ref::<gtk::Window>().to_glib_none().0;
    let w = w as Finestra;
    let nome = CString::new(NOME).unwrap_or_default();
    // SAFETY: `w` è una GtkWindow viva e non ancora realizzata; il monitor è un GdkMonitor vivo
    unsafe {
        (f.init_for_window)(w);
        (f.set_layer)(w, STRATO_SFONDO);
        for b in BORDI {
            (f.set_anchor)(w, b, 1);
        }
        (f.set_exclusive_zone)(w, -1);
        (f.set_keyboard_interactivity)(w, 0);
        (f.set_namespace)(w, nome.as_ptr());
        if let Some(m) = monitor {
            let m: *mut gtk::gdk::ffi::GdkMonitor = m.to_glib_none().0;
            (f.set_monitor)(w, m as *mut c_void);
        }
    }
    true
}

/// Un'uscita (schermo) come la vede il compositor, in pixel logici: per dare agli schermi il
/// nome del connettore ("eDP-1": GTK 3 sotto Wayland sa solo il modello), e su Hyprland per i
/// margini delle barre e le app a schermo intero.
#[derive(Debug, Clone, PartialEq)]
pub struct Uscita {
    pub nome: String,
    pub x: i32,
    pub y: i32,
    /// sull'area di lavoro visibile c'è una finestra a schermo intero (solo Hyprland)
    pub intero: bool,
    /// spazio tenuto dalle barre: alto, destra, basso, sinistra (solo Hyprland)
    pub riservato: Option<[i32; 4]>,
}

/// Il socket di Hyprland per i comandi (quello di `hyprctl`)
fn socket_hyprland() -> Option<std::path::PathBuf> {
    let firma = std::env::var_os("HYPRLAND_INSTANCE_SIGNATURE")?;
    let runtime = std::env::var_os("XDG_RUNTIME_DIR").map(std::path::PathBuf::from);
    [runtime.map(|r| r.join("hypr")), Some("/tmp/hypr".into())]
        .into_iter()
        .flatten()
        .map(|d| d.join(&firma).join(".socket.sock"))
        .find(|p| p.exists())
}

/// Un comando a Hyprland, risposta in JSON ("j/monitors", "j/workspaces", "j/layers")
fn hyprctl(comando: &str) -> Option<serde_json::Value> {
    use std::io::{Read, Write};
    let mut s = std::os::unix::net::UnixStream::connect(socket_hyprland()?).ok()?;
    let limite = Some(std::time::Duration::from_millis(300));
    s.set_read_timeout(limite).ok()?;
    s.set_write_timeout(limite).ok()?;
    s.write_all(comando.as_bytes()).ok()?;
    let mut risposta = Vec::new();
    s.read_to_end(&mut risposta).ok()?;
    serde_json::from_slice(&risposta).ok()
}

/// Un messaggio a sway (protocollo di i3: "i3-ipc", lunghezza, tipo; la risposta uguale)
fn swaymsg(tipo: u32) -> Option<serde_json::Value> {
    use std::io::{Read, Write};
    let mut s = std::os::unix::net::UnixStream::connect(std::env::var_os("SWAYSOCK")?).ok()?;
    let limite = Some(std::time::Duration::from_millis(300));
    s.set_read_timeout(limite).ok()?;
    s.set_write_timeout(limite).ok()?;
    let mut msg = b"i3-ipc".to_vec();
    msg.extend_from_slice(&0u32.to_ne_bytes());
    msg.extend_from_slice(&tipo.to_ne_bytes());
    s.write_all(&msg).ok()?;
    let mut testa = [0u8; 14];
    s.read_exact(&mut testa).ok()?;
    let n = u32::from_ne_bytes(testa[6..10].try_into().ok()?) as usize;
    let mut corpo = vec![0u8; n];
    s.read_exact(&mut corpo).ok()?;
    serde_json::from_slice(&corpo).ok()
}

fn numero(v: &serde_json::Value) -> i32 {
    v.as_f64().map_or(0, |n| n.round() as i32)
}

/// Le uscite secondo il compositor (Hyprland o sway; altrove None)
pub fn uscite() -> Option<Vec<Uscita>> {
    if socket_hyprland().is_some() {
        let monitor = hyprctl("j/monitors")?;
        let aree = hyprctl("j/workspaces").unwrap_or_default();
        let intero = |id: &serde_json::Value| {
            aree.as_array().is_some_and(|a| {
                a.iter().any(|w| w["id"] == *id && w["hasfullscreen"].as_bool().unwrap_or(false))
            })
        };
        return Some(
            monitor
                .as_array()?
                .iter()
                .map(|m| {
                    // "reserved": sinistra, alto, destra, basso
                    let r = m["reserved"].as_array().filter(|r| r.len() == 4).map(|r| [numero(&r[1]), numero(&r[2]), numero(&r[3]), numero(&r[0])]);
                    Uscita {
                        nome: m["name"].as_str().unwrap_or_default().to_string(),
                        x: numero(&m["x"]),
                        y: numero(&m["y"]),
                        intero: intero(&m["activeWorkspace"]["id"]),
                        riservato: r,
                    }
                })
                .collect(),
        );
    }
    // sway: GET_OUTPUTS (3)
    let uscite = swaymsg(3)?;
    Some(
        uscite
            .as_array()?
            .iter()
            .filter(|u| u["active"].as_bool().unwrap_or(true))
            .map(|u| Uscita {
                nome: u["name"].as_str().unwrap_or_default().to_string(),
                x: numero(&u["rect"]["x"]),
                y: numero(&u["rect"]["y"]),
                intero: false,
                riservato: None,
            })
            .collect(),
    )
}

/// Hyprland: gli schermi su cui un'altra superficie dello strato più basso (awww, swaybg,
/// hyprpaper, mpvpaper…) sta sopra la nostra. Nello stesso strato vince chi è comparso per
/// ultimo: MacShell all'avvio di Hyprland lancia awww-daemon, e se ASCII Zoo parte prima (o
/// awww riparte) lo sfondo resta sotto l'immagine di awww. Lo si vede qui e si ricompare.
pub fn coperti_da_altri_sfondi() -> Vec<String> {
    let Some(strati) = hyprctl("j/layers") else { return Vec::new() };
    let Some(schermi) = strati.as_object() else { return Vec::new() };
    let pid = std::process::id() as u64;
    schermi
        .iter()
        .filter(|(_, v)| {
            let sfondo = v["levels"]["0"].as_array();
            let nostro = |l: &serde_json::Value| l["namespace"] == NOME && l["pid"].as_u64() == Some(pid);
            sfondo.is_some_and(|l| l.iter().any(nostro) && !l.last().is_some_and(nostro))
        })
        .map(|(nome, _)| nome.clone())
        .collect()
}

/// i compositori dove una finestra X11 di tipo "desktop" non resta sotto (diventa una
/// finestra come le altre): lì senza gtk-layer-shell meglio nessuno sfondo
pub fn senza_x11() -> bool {
    hyprland()
        || ["sway", "river", "niri", "Wayfire", "labwc", "dwl", "wlroots", "Hyprland"].iter().any(|d| desktop_contiene(d))
        || std::env::var_os("SWAYSOCK").is_some()
        || std::env::var_os("NIRI_SOCKET").is_some()
}
