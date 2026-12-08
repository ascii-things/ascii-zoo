//! Windows: il menu dell'icona disegnato da noi, più colorato di quello di sistema.
//!
//! Il menu resta quello di Windows (lo costruisce muda, lo apre tray-icon con TrackPopupMenu,
//! menu_win.rs lo tiene aperto sulle spunte): tastiera, sottomenu e posizione non cambiano.
//! Cambia solo come si disegna ogni voce: prima che un menu o un sottomenu si apra
//! (WM_INITMENUPOPUP alla finestra di tray-icon, che lo possiede) le sue voci diventano
//! "owner-draw", e Windows chiede a noi quanto sono grandi (WM_MEASUREITEM) e di disegnarle
//! (WM_DRAWITEM). Si rifà a ogni apertura perché muda rifà alcune voci (quelle degli
//! schermi) e ne cambia i nomi (il pomodoro).
//!
//! L'aspetto: fondo scuro (o chiaro, come le app di Windows), le icone colorate di icone.rs
//! accanto alle voci principali, e ogni voce principale ha un suo colore che vale anche nei
//! suoi sottomenu: la voce sotto il mouse in un riquadro arrotondato di quel colore, le spunte
//! in un tondo di quel colore, i titoletti ("Dimensione:", "Posizione:") scritti di quel
//! colore. Le forme si disegnano con i bordi sfumati in un'immagine della voce, poi il testo
//! con il carattere dei menu di Windows, e l'immagine va nel menu in un colpo (niente
//! sfarfallio). Il bordo dei menu di Windows 11 prende il colore del fondo.

use std::cell::RefCell;
use std::collections::{HashMap, HashSet};

use windows::core::PWSTR;
use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM};
use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_BORDER_COLOR};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::UI::Controls::{DRAWITEMSTRUCT, MEASUREITEMSTRUCT, ODS_CHECKED, ODS_DISABLED, ODS_GRAYED, ODS_SELECTED, ODT_MENU};
use windows::Win32::UI::HiDpi::{GetDpiForMonitor, SystemParametersInfoForDpi, MDT_EFFECTIVE_DPI};
use windows::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};
use windows::Win32::UI::WindowsAndMessaging::*;

use crate::icone;
use crate::shared::zoo_log;

/// il colore delle voci principali senza icona (le spunte del primo livello): l'arancione
/// della koi dell'icona
const KOI: [u8; 3] = [255, 143, 46];

/// i colori del menu in un tema
struct Tavolozza {
    fondo: [u8; 3],
    testo: [u8; 3],
    /// testo della voce sotto il mouse
    testo_sopra: [u8; 3],
    spento: [u8; 3],
    riga: [u8; 3],
    freccia: [u8; 3],
    bordo: [u8; 3],
    /// quanto colore della voce nel riquadro sotto il mouse
    evidenzia: f32,
    scuro: bool,
}

const SCURO: Tavolozza = Tavolozza {
    fondo: [32, 33, 46],
    testo: [236, 238, 246],
    testo_sopra: [255, 255, 255],
    spento: [124, 128, 148],
    riga: [58, 60, 80],
    freccia: [160, 164, 184],
    bordo: [62, 64, 86],
    evidenzia: 0.34,
    scuro: true,
};

const CHIARO: Tavolozza = Tavolozza {
    fondo: [250, 250, 253],
    testo: [30, 32, 44],
    testo_sopra: [20, 22, 32],
    spento: [148, 151, 166],
    riga: [226, 227, 236],
    freccia: [110, 114, 130],
    bordo: [212, 214, 226],
    evidenzia: 0.24,
    scuro: false,
};

/// una voce già vista: dove sta e cosa mostra
struct Voce {
    hm: isize,
    pos: u32,
    testo: String,
    separatore: bool,
    sottomenu: bool,
    icona: Option<&'static str>,
    accento: [u8; 3],
}

#[derive(Default)]
struct Stato {
    /// voci note: l'indice + 1 è il dwItemData della voce
    voci: Vec<Voce>,
    indici: HashMap<(isize, u32), usize>,
    /// il colore di ogni sottomenu (quello della voce che lo apre)
    accenti: HashMap<isize, [u8; 3]>,
    /// il menu principale
    radice: isize,
    dpi: u32,
    scuro: bool,
    fondo: Option<(HBRUSH, [u8; 3])>,
    /// carattere dei menu per dpi (normale)
    font: Option<(u32, HFONT)>,
    /// icone pronte: (chiave, pixel) → BGRA premoltiplicato
    icone: HashMap<(&'static str, usize), Vec<u8>>,
    /// finestre dei menu a cui si è già dato il colore del bordo (fino alla chiusura)
    bordi: HashSet<isize>,
}

thread_local! {
    static STATO: RefCell<Stato> = RefCell::new(Stato::default());
}

const SOTTOCLASSE: usize = 0x5A00;

/// Da chiamare una volta con la finestra di tray-icon (che possiede il menu) e il menu
pub fn prepara(tray: HWND, radice: isize) {
    // ASCII_ZOO_MENU_CLASSICO=1: il menu di Windows di sempre (per confrontare)
    if std::env::var_os("ASCII_ZOO_MENU_CLASSICO").is_some_and(|v| v == "1") {
        zoo_log!("menu: quello di Windows (ASCII_ZOO_MENU_CLASSICO)");
        return;
    }
    STATO.with(|s| s.borrow_mut().radice = radice);
    let ok = unsafe { SetWindowSubclass(tray, Some(sottoclasse), SOTTOCLASSE, 0) }.as_bool();
    zoo_log!("menu: disegnato da ASCII Zoo {}", if ok { "sì" } else { "NO (resta quello di Windows)" });
}

unsafe extern "system" fn sottoclasse(h: HWND, msg: u32, wp: WPARAM, lp: LPARAM, _id: usize, _dati: usize) -> LRESULT {
    match msg {
        WM_INITMENUPOPUP => prepara_menu(HMENU(wp.0 as *mut _)),
        WM_MEASUREITEM if lp.0 != 0 => {
            let mi = &mut *(lp.0 as *mut MEASUREITEMSTRUCT);
            if mi.CtlType == ODT_MENU && misura(mi) {
                return LRESULT(1);
            }
        }
        WM_DRAWITEM if lp.0 != 0 => {
            let di = &*(lp.0 as *const DRAWITEMSTRUCT);
            if di.CtlType == ODT_MENU && disegna(di) {
                return LRESULT(1);
            }
        }
        WM_EXITMENULOOP => STATO.with(|s| s.borrow_mut().bordi.clear()),
        _ => {}
    }
    DefSubclassProc(h, msg, wp, lp)
}

fn tavolozza(scuro: bool) -> &'static Tavolozza {
    if scuro {
        &SCURO
    } else {
        &CHIARO
    }
}

fn colorref(c: [u8; 3]) -> COLORREF {
    COLORREF(c[0] as u32 | (c[1] as u32) << 8 | (c[2] as u32) << 16)
}

fn mescola(a: [u8; 3], b: [u8; 3], k: f32) -> [u8; 3] {
    [0, 1, 2].map(|i| (a[i] as f32 + (b[i] as f32 - a[i] as f32) * k).round() as u8)
}

/// luminosità percepita (0..1)
fn luce(c: [u8; 3]) -> f32 {
    (0.299 * c[0] as f32 + 0.587 * c[1] as f32 + 0.114 * c[2] as f32) / 255.0
}

/// Il testo di una voce (vuoto se non ne ha)
unsafe fn testo_voce(hm: HMENU, pos: u32) -> String {
    let mut mi = MENUITEMINFOW { cbSize: size_of::<MENUITEMINFOW>() as u32, fMask: MIIM_STRING, ..Default::default() };
    if GetMenuItemInfoW(hm, pos, true, &mut mi).is_err() || mi.cch == 0 {
        return String::new();
    }
    let mut buf = vec![0u16; mi.cch as usize + 1];
    mi.dwTypeData = PWSTR(buf.as_mut_ptr());
    mi.cch = buf.len() as u32;
    if GetMenuItemInfoW(hm, pos, true, &mut mi).is_err() {
        return String::new();
    }
    String::from_utf16_lossy(&buf[..(mi.cch as usize).min(buf.len())])
}

/// i dpi dello schermo dove si apre il menu (quello del puntatore)
unsafe fn dpi_qui() -> u32 {
    let mut p = POINT::default();
    let _ = GetCursorPos(&mut p);
    let (mut x, mut y) = (96, 96);
    if GetDpiForMonitor(MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST), MDT_EFFECTIVE_DPI, &mut x, &mut y).is_err() {
        return 96;
    }
    x.max(96)
}

/// Le voci del menu `hm` diventano disegnate da noi (vedi l'inizio del file)
unsafe fn prepara_menu(hm: HMENU) {
    STATO.with(|s| {
        let Ok(mut s) = s.try_borrow_mut() else { return };
        let s = &mut *s;
        let radice = hm.0 as isize == s.radice;
        if radice {
            // il menu principale si apre: tema e dpi di adesso
            s.scuro = crate::tema::scuro().unwrap_or(true);
            s.dpi = dpi_qui();
            s.bordi.clear();
        }
        let t = tavolozza(s.scuro);
        if s.fondo.is_none_or(|f| f.1 != t.fondo) {
            if let Some((b, _)) = s.fondo.take() {
                let _ = DeleteObject(b.into());
            }
            s.fondo = Some((CreateSolidBrush(colorref(t.fondo)), t.fondo));
        }
        let fondo = s.fondo.map(|f| f.0).unwrap_or_default();
        let info = MENUINFO { cbSize: size_of::<MENUINFO>() as u32, fMask: MIM_BACKGROUND, hbrBack: fondo, ..Default::default() };
        let _ = SetMenuInfo(hm, &info);
        let accento_menu = s.accenti.get(&(hm.0 as isize)).copied().unwrap_or(KOI);
        for pos in 0..GetMenuItemCount(Some(hm)).max(0) as u32 {
            let mut mi = MENUITEMINFOW {
                cbSize: size_of::<MENUITEMINFOW>() as u32,
                fMask: MIIM_FTYPE | MIIM_SUBMENU | MIIM_DATA,
                ..Default::default()
            };
            if GetMenuItemInfoW(hm, pos, true, &mut mi).is_err() {
                continue;
            }
            let chiave = (hm.0 as isize, pos);
            // il nome: se Windows non lo dà più (voce già disegnata da noi), quello di prima
            let testo = match testo_voce(hm, pos) {
                t if t.is_empty() => s.indici.get(&chiave).map(|&k| s.voci[k].testo.clone()).unwrap_or_default(),
                t => t,
            };
            let separatore = mi.fType.0 & MFT_SEPARATOR.0 != 0;
            let icona = if separatore { None } else { icone::per_voce(&testo) };
            let accento = if radice { icona.map(icone::colore).unwrap_or(KOI) } else { accento_menu };
            let sottomenu = !mi.hSubMenu.is_invalid();
            if sottomenu {
                s.accenti.insert(mi.hSubMenu.0 as isize, accento);
            }
            let voce = Voce { hm: chiave.0, pos, testo, separatore, sottomenu, icona, accento };
            let k = match s.indici.get(&chiave) {
                Some(&k) => {
                    s.voci[k] = voce;
                    k
                }
                None => {
                    s.voci.push(voce);
                    let k = s.voci.len() - 1;
                    s.indici.insert(chiave, k);
                    k
                }
            };
            // ogni volta: così Windows rimisura la voce (dpi o nome cambiati)
            let nuova = MENUITEMINFOW {
                cbSize: size_of::<MENUITEMINFOW>() as u32,
                fMask: MIIM_FTYPE | MIIM_DATA,
                fType: MENU_ITEM_TYPE(mi.fType.0 | MFT_OWNERDRAW.0),
                dwItemData: k + 1,
                ..Default::default()
            };
            let _ = SetMenuItemInfoW(hm, pos, true, &nuova);
        }
    });
}

/// misure in pixel per questi dpi
struct Misure {
    s: f32,
    alto: i32,
    alto_riga: i32,
    x_icona: f32,
    icona: usize,
    x_testo: i32,
    destra: i32,
}

fn misure(dpi: u32) -> Misure {
    let s = dpi as f32 / 96.0;
    let px = |v: f32| (v * s).round() as i32;
    Misure {
        s,
        alto: px(28.0),
        alto_riga: px(9.0),
        x_icona: 12.0 * s,
        icona: px(16.0).max(16) as usize,
        x_testo: px(42.0),
        destra: px(34.0),
    }
}

/// il carattere dei menu di Windows per questi dpi (Segoe UI 9 punti, se non è cambiato)
unsafe fn font(s: &mut Stato) -> HFONT {
    if let Some((d, f)) = s.font {
        if d == s.dpi {
            return f;
        }
        let _ = DeleteObject(f.into());
    }
    let mut ncm = NONCLIENTMETRICSW { cbSize: size_of::<NONCLIENTMETRICSW>() as u32, ..Default::default() };
    let lf = if SystemParametersInfoForDpi(SPI_GETNONCLIENTMETRICS.0, ncm.cbSize, Some(&mut ncm as *mut _ as *mut _), 0, s.dpi).is_ok() {
        ncm.lfMenuFont
    } else {
        let mut lf = LOGFONTW { lfHeight: -(12 * s.dpi as i32) / 96, lfWeight: 400, ..Default::default() };
        for (i, c) in "Segoe UI".encode_utf16().enumerate() {
            lf.lfFaceName[i] = c;
        }
        lf
    };
    let f = CreateFontIndirectW(&lf);
    s.font = Some((s.dpi, f));
    f
}

unsafe fn misura(mi: &mut MEASUREITEMSTRUCT) -> bool {
    STATO.with(|s| {
        let Ok(mut s) = s.try_borrow_mut() else { return false };
        let s = &mut *s;
        let Some(k) = mi.itemData.checked_sub(1).filter(|k| *k < s.voci.len()) else { return false };
        let m = misure(s.dpi);
        if s.voci[k].separatore {
            mi.itemHeight = m.alto_riga as u32;
            mi.itemWidth = 1;
            return true;
        }
        let f = font(s);
        let testo: Vec<u16> = s.voci[k].testo.encode_utf16().collect();
        let dc = GetDC(None);
        let prima = SelectObject(dc, f.into());
        let mut sz = SIZE::default();
        let _ = GetTextExtentPoint32W(dc, &testo, &mut sz);
        SelectObject(dc, prima);
        ReleaseDC(None, dc);
        mi.itemHeight = m.alto.max(sz.cy + (8.0 * m.s) as i32) as u32;
        // Windows aggiunge già lo spazio della spunta: qui solo testo, icona e freccia
        mi.itemWidth = (m.x_testo + sz.cx + m.destra) as u32;
        true
    })
}

/// L'immagine di una voce (BGRA, dall'alto in basso) dove si disegnano le forme sfumate
struct Immagine<'a> {
    px: &'a mut [u8],
    w: i32,
    h: i32,
}

impl Immagine<'_> {
    fn pieno(&mut self, c: [u8; 3]) {
        for q in self.px.chunks_exact_mut(4) {
            q.copy_from_slice(&[c[2], c[1], c[0], 255]);
        }
    }

    /// colora la forma (distanza in pixel, negativa dentro) nel riquadro x0..x1, y0..y1
    fn forma(&mut self, c: [u8; 3], a: f32, (x0, y0, x1, y1): (f32, f32, f32, f32), d: impl Fn(icone::Punto) -> f32) {
        let (xa, ya) = ((x0.floor() as i32).max(0), (y0.floor() as i32).max(0));
        let (xb, yb) = ((x1.ceil() as i32).min(self.w), (y1.ceil() as i32).min(self.h));
        for y in ya..yb {
            for x in xa..xb {
                let k = (0.5 - d((x as f32 + 0.5, y as f32 + 0.5))).clamp(0.0, 1.0) * a;
                if k > 0.0 {
                    let i = ((y * self.w + x) * 4) as usize;
                    for (j, ch) in [c[2], c[1], c[0]].into_iter().enumerate() {
                        let v = self.px[i + j] as f32;
                        self.px[i + j] = (v + (ch as f32 - v) * k).round() as u8;
                    }
                }
            }
        }
    }

    /// un'icona RGBA n×n in (x, y)
    fn icona(&mut self, rgba: &[u8], n: usize, x: i32, y: i32, a: f32) {
        for j in 0..n as i32 {
            for i in 0..n as i32 {
                let (px, py) = (x + i, y + j);
                if px < 0 || py < 0 || px >= self.w || py >= self.h {
                    continue;
                }
                let q = &rgba[((j * n as i32 + i) * 4) as usize..][..4];
                let k = q[3] as f32 / 255.0 * a;
                if k <= 0.0 {
                    continue;
                }
                let o = ((py * self.w + px) * 4) as usize;
                for (jj, ch) in [q[2], q[1], q[0]].into_iter().enumerate() {
                    let v = self.px[o + jj] as f32;
                    self.px[o + jj] = (v + (ch as f32 - v) * k).round() as u8;
                }
            }
        }
    }
}

unsafe fn disegna(di: &DRAWITEMSTRUCT) -> bool {
    STATO.with(|s| {
        let Ok(mut s) = s.try_borrow_mut() else { return false };
        let s = &mut *s;
        let Some(k) = di.itemData.checked_sub(1).filter(|k| *k < s.voci.len()) else { return false };
        let t = tavolozza(s.scuro);
        let m = misure(s.dpi);
        let rc = di.rcItem;
        let (w, h) = (rc.right - rc.left, rc.bottom - rc.top);
        if w <= 0 || h <= 0 {
            return true;
        }
        // il bordo di Windows 11 del colore del fondo (una volta per finestra)
        let finestra = WindowFromDC(di.hDC);
        if !finestra.is_invalid() && s.bordi.insert(finestra.0 as isize) {
            let c = colorref(t.bordo);
            let _ = DwmSetWindowAttribute(finestra, DWMWA_BORDER_COLOR, &c as *const _ as *const _, 4);
        }
        // il nome di adesso (il pomodoro lo cambia mentre il menu è aperto)
        let (hm, pos) = (s.voci[k].hm, s.voci[k].pos);
        let ora = testo_voce(HMENU(hm as *mut _), pos);
        if !ora.is_empty() && ora != s.voci[k].testo {
            s.voci[k].testo = ora;
        }
        let f = font(s);
        let v = &s.voci[k];
        let stato = di.itemState;
        let spenta = stato.0 & (ODS_GRAYED.0 | ODS_DISABLED.0) != 0;
        let sopra = stato.0 & ODS_SELECTED.0 != 0 && !spenta;
        let spuntata = stato.0 & ODS_CHECKED.0 != 0;

        let dc = CreateCompatibleDC(Some(di.hDC));
        let bmi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w,
                biHeight: -h,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut bits = std::ptr::null_mut();
        let Ok(bmp) = CreateDIBSection(Some(dc), &bmi, DIB_RGB_COLORS, &mut bits, None, 0) else {
            let _ = DeleteDC(dc);
            return false;
        };
        let vecchia = SelectObject(dc, bmp.into());
        let mut im = Immagine { px: std::slice::from_raw_parts_mut(bits as *mut u8, (w * h * 4) as usize), w, h };
        im.pieno(t.fondo);
        let (wf, hf, s1) = (w as f32, h as f32, m.s);
        if v.separatore {
            let y = (hf / 2.0).floor();
            let spessore = s1.round().max(1.0);
            im.forma(t.riga, 1.0, (0.0, y, wf, y + spessore), |p| {
                if p.0 > 12.0 * s1 && p.0 < wf - 12.0 * s1 && p.1 >= y && p.1 < y + spessore {
                    -1.0
                } else {
                    1.0
                }
            });
        } else {
            let accento = v.accento;
            if sopra {
                let c = mescola(t.fondo, accento, t.evidenzia);
                let (x0, y0, x1, y1, r) = (4.0 * s1, 1.5 * s1, wf - 4.0 * s1, hf - 1.5 * s1, 5.0 * s1);
                im.forma(c, 1.0, (0.0, 0.0, wf, hf), |p| icone::riquadro(p, x0, y0, x1, y1, r));
            }
            let (cx, cy) = (m.x_icona + m.icona as f32 / 2.0, hf / 2.0);
            if spuntata {
                // un tondo del colore della voce con la spunta
                let r = 7.5 * s1;
                im.forma(accento, if spenta { 0.4 } else { 1.0 }, (cx - r - 1.0, cy - r - 1.0, cx + r + 1.0, cy + r + 1.0), |p| icone::cerchio(p, (cx, cy), r));
                let segno = if luce(accento) > 0.62 { [28, 30, 42] } else { [255, 255, 255] };
                let (a, b, c) = ((cx - 3.4 * s1, cy + 0.1 * s1), (cx - 1.0 * s1, cy + 2.5 * s1), (cx + 3.5 * s1, cy - 2.6 * s1));
                let lw = 1.7 * s1;
                im.forma(segno, 1.0, (cx - r, cy - r, cx + r, cy + r), |p| icone::tratto(p, a, b, lw).min(icone::tratto(p, b, c, lw)));
            } else if let Some(chiave) = v.icona {
                let n = m.icona;
                let ic = s.icone.entry((chiave, n)).or_insert_with(|| icone::disegna(chiave, n).unwrap_or_default());
                if ic.len() == n * n * 4 {
                    let (x, y) = ((cx - n as f32 / 2.0).round() as i32, (cy - n as f32 / 2.0).round() as i32);
                    im.icona(ic, n, x, y, if spenta { 0.45 } else { 1.0 });
                }
            }
            if v.sottomenu {
                // la freccia del sottomenu: una V coricata
                let (ax, ay) = (wf - 17.0 * s1, hf / 2.0);
                let c = if sopra { if t.scuro { mescola(accento, [255, 255, 255], 0.35) } else { mescola(accento, [0, 0, 0], 0.25) } } else { t.freccia };
                let (p1, p2, p3) = ((ax - 1.8 * s1, ay - 4.0 * s1), (ax + 2.2 * s1, ay), (ax - 1.8 * s1, ay + 4.0 * s1));
                let lw = 1.5 * s1;
                im.forma(c, 1.0, (ax - 4.0 * s1, ay - 6.0 * s1, ax + 4.0 * s1, ay + 6.0 * s1), |p| icone::tratto(p, p1, p2, lw).min(icone::tratto(p, p2, p3, lw)));
            }
            // il testo: i titoletti ("Posizione:") del colore della parte di menu
            let titoletto = spenta && v.testo.ends_with(':');
            let colore = if titoletto {
                if t.scuro { mescola(accento, t.fondo, 0.1) } else { mescola(accento, [0, 0, 0], 0.35) }
            } else if spenta {
                t.spento
            } else if sopra {
                t.testo_sopra
            } else {
                t.testo
            };
            let prima = SelectObject(dc, f.into());
            SetBkMode(dc, TRANSPARENT);
            SetTextColor(dc, colorref(colore));
            let mut testo: Vec<u16> = v.testo.encode_utf16().collect();
            let mut r = RECT { left: m.x_testo, top: 0, right: w - m.destra + (8.0 * s1) as i32, bottom: h };
            DrawTextW(dc, &mut testo, &mut r, DT_SINGLELINE | DT_VCENTER | DT_LEFT | DT_END_ELLIPSIS | DT_HIDEPREFIX | DT_NOCLIP);
            SelectObject(dc, prima);
        }
        let _ = BitBlt(di.hDC, rc.left, rc.top, w, h, Some(dc), 0, 0, SRCCOPY);
        SelectObject(dc, vecchia);
        let _ = DeleteObject(bmp.into());
        let _ = DeleteDC(dc);
        // la freccia di sistema dei sottomenu non va disegnata sopra la nostra
        let _ = ExcludeClipRect(di.hDC, rc.left, rc.top, rc.right, rc.bottom);
        true
    })
}
