//! Orologio grande sopra la scena, con lo stesso aspetto scelto per l'orologio dello sfondo
//! (menu "Orologio" dell'app): stile delle cifre (sette segmenti, sottile, grassetto o a
//! puntini 5×7), dimensione, colore e data. Le celle sono alte il doppio della larghezza: le
//! cifre si disegnano su un riquadro largo il doppio in celle. A differenza dello sfondo non
//! sta fermo: si sposta piano rimbalzando sui bordi, così niente resta fermo nello stesso punto
//! dello schermo (la "Posizione" del menu qui non conta).

use crate::config::Config;
use crate::grid::Griglia;

const CIFRE: [[&str; 7]; 11] = [
    ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
    ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    ["00000", "00100", "00100", "00000", "00100", "00100", "00000"], // due punti
];

/// i segmenti accesi per ogni cifra (a in alto, poi in senso orario, g in mezzo)
const SEGMENTI: [&str; 10] = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];

const GIORNI: [&str; 7] = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const MESI: [&str; 12] = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

#[derive(Clone, Copy)]
pub struct Ora {
    pub ore: u32,
    pub minuti: u32,
    pub secondi: u32,
    pub giorno_settimana: u32,
    pub giorno: u32,
    pub mese: u32,
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum Stile {
    Segmenti,
    Sottile,
    Grassetto,
    Pixel,
}

pub struct Orologio {
    x: f32,
    y: f32,
    vx: f32,
    vy: f32,
    stile: Stile,
    /// altezza delle cifre in righe
    alto: i32,
    colore: String,
    data: bool,
}

/// il colore delle cifre; "animale" (come nello sfondo: il colore dello sfondo che si vede)
/// qui è il colore della scena
fn colore(nome: &str, scena: &str) -> [u8; 3] {
    match nome {
        "ambra" => [255, 198, 110],
        "verde" => [134, 242, 166],
        "azzurro" => [143, 211, 255],
        "animale" => match scena {
            "stelle" => [180, 200, 255],
            "pioggia" => [150, 185, 235],
            "fuoco" => [255, 170, 80],
            "aurora" => [70, 255, 150],
            "vita" => [120, 230, 160],
            "mare" => [235, 228, 190],
            _ => [235, 240, 255],
        },
        _ => [235, 240, 255],
    }
}

/// distanza del punto (px, py) dal segmento a-b
fn distanza(px: f32, py: f32, a: [f32; 4]) -> f32 {
    let (vx, vy) = (a[2] - a[0], a[3] - a[1]);
    let l = vx * vx + vy * vy;
    let t = if l > 0.0 { (((px - a[0]) * vx + (py - a[1]) * vy) / l).clamp(0.0, 1.0) } else { 0.0 };
    let (dx, dy) = (px - a[0] - vx * t, py - a[1] - vy * t);
    (dx * dx + dy * dy).sqrt()
}

/// Una cella della cifra `c` (0..9, 10 = due punti) nel punto (u, v) del suo riquadro (0..1):
/// > 0 accesa (quanto), < 0 spenta ma visibile appena (il segmento o il puntino spento), 0 vuota
fn cella(stile: Stile, c: usize, u: f32, v: f32) -> f32 {
    if stile == Stile::Pixel || c == 10 {
        let (bx, by) = ((u * 5.0).floor() as usize, (v * 7.0).floor() as usize);
        let acceso = CIFRE[c].get(by).and_then(|r| r.as_bytes().get(bx)) == Some(&b'1');
        return if acceso { 0.92 } else if c == 10 { 0.0 } else { -1.0 };
    }
    // sette segmenti come nello sfondo: riquadro largo 0,56 e alto 1, tratto di raggio r
    let r = match stile {
        Stile::Sottile => 0.05,
        Stile::Grassetto => 0.12,
        _ => 0.08,
    };
    let (w, px, py) = (0.56, u * 0.56, v);
    let (x0, x1, y0, y1, ym, g) = (r, w - r, r, 1.0 - r, 0.5, r * 0.6);
    let seg = [
        [x0 + g, y0, x1 - g, y0],
        [x1, y0 + g, x1, ym - g],
        [x1, ym + g, x1, y1 - g],
        [x0 + g, y1, x1 - g, y1],
        [x0, ym + g, x0, y1 - g],
        [x0, y0 + g, x0, ym - g],
        [x0 + g, ym, x1 - g, ym],
    ];
    let accesi = SEGMENTI[c];
    let (mut dl, mut ds) = (f32::MAX, f32::MAX);
    for (k, s) in seg.iter().enumerate() {
        let d = distanza(px, py, *s);
        if accesi.contains((b'a' + k as u8) as char) {
            dl = dl.min(d);
        } else {
            ds = ds.min(d);
        }
    }
    if dl < r {
        0.98 - 0.4 * (dl / r) * (dl / r)
    } else if ds < r * 0.75 {
        -1.0
    } else {
        0.0
    }
}

impl Orologio {
    pub fn new(seme: u64, cfg: &Config) -> Self {
        // partenza e direzione diverse per ogni schermo
        let a = (seme % 628) as f32 / 100.0;
        let (sx, sy) = (if seme % 2 == 0 { 1.0 } else { -1.0 }, if seme % 3 == 0 { 1.0 } else { -1.0 });
        let stile = match cfg.orologio_stile.as_str() {
            "sottile" => Stile::Sottile,
            "grassetto" => Stile::Grassetto,
            "pixel" => Stile::Pixel,
            _ => Stile::Segmenti,
        };
        Orologio {
            x: 1.0 + (seme % 97) as f32,
            y: 1.0 + (seme / 97 % 41) as f32,
            vx: sx * a.cos().abs().max(0.4) * 0.7,
            vy: sy * a.sin().abs().max(0.4) * 0.35,
            stile,
            alto: match cfg.orologio_dimensione.as_str() {
                "piccolo" => 7,
                "grande" => 14,
                _ => 10,
            },
            colore: cfg.orologio_colore.clone(),
            data: cfg.orologio_data,
        }
    }

    /// `scena`: l'id della scena che si vede (per il colore "animale")
    pub fn disegna(&mut self, g: &mut Griglia, ora: Ora, dt: f32, scena: &str) {
        let testo = [ora.ore / 10, ora.ore % 10, 10, ora.minuti / 10, ora.minuti % 10];
        let h = self.alto.min(g.h as i32 / 3).max(5);
        // larghezza in celle (alte il doppio): a puntini 5 su 7, a segmenti 0,56 dell'altezza
        let lc = if self.stile == Stile::Pixel { (h * 10 + 3) / 7 } else { ((h as f32) * 0.56 * 2.0).round() as i32 };
        let ld = (h * 4 + 3) / 7; // i due punti, stretti
        let spazio = (h / 4).max(2);
        let largo = lc * 4 + ld + spazio * 4;
        let alto = h + if self.data { 2 } else { 0 };
        let (mw, mh) = (g.w as i32 - largo - 2, g.h as i32 - alto - 1);
        if mw <= 1 || mh <= 1 {
            return;
        }
        // rimbalzo lento
        self.x += self.vx * dt;
        self.y += self.vy * dt;
        if self.x < 1.0 || self.x > mw as f32 {
            self.vx = -self.vx;
            self.x = self.x.clamp(1.0, mw as f32);
        }
        if self.y < 1.0 || self.y > mh as f32 {
            self.vy = -self.vy;
            self.y = self.y.clamp(1.0, mh as f32);
        }
        let (ox, oy) = (self.x as i32, self.y as i32);
        // spazio pulito dietro l'orologio, così si legge sempre
        for y in oy - 1..oy + alto + 1 {
            for x in ox - 2..ox + largo + 2 {
                g.metti(x, y, b' ', [0, 0, 0], 0.0, 0.0);
            }
        }
        let col = colore(&self.colore, scena);
        let lampeggia = ora.secondi % 2 == 0;
        let mut bx = ox;
        for &c in testo.iter() {
            let larga = if c == 10 { ld } else { lc };
            for r in 0..h {
                for k in 0..larga {
                    let (u, v) = ((k as f32 + 0.5) / larga as f32, (r as f32 + 0.5) / h as f32);
                    let val = cella(self.stile, c as usize, u, v);
                    let (x, y) = (bx + k, oy + r);
                    if val > 0.0 {
                        let luce = if c == 10 && !lampeggia { 0.35 } else { val };
                        g.metti(x, y, b'#', col, luce, 0.55);
                    } else if val < 0.0 {
                        g.metti(x, y, b'.', col, 0.07, 0.0);
                    }
                }
            }
            bx += larga + spazio;
        }
        if self.data {
            let data = format!(
                "{}  {}  {}",
                GIORNI[ora.giorno_settimana as usize % 7],
                ora.giorno,
                MESI[(ora.mese as usize + 11) % 12]
            );
            let spaziata: String = data.chars().flat_map(|c| [c, ' ']).collect();
            let dx = ox + (largo - spaziata.len() as i32) / 2;
            g.testo(dx, oy + h + 1, spaziata.trim_end(), [170, 180, 210], 0.6, 0.2);
        }
    }
}

#[cfg(test)]
mod prove {
    use super::*;

    #[test]
    fn otto_tutto_acceso() {
        // al centro del segmento in mezzo dell'8 la cella è accesa, nell'1 no
        assert!(cella(Stile::Segmenti, 8, 0.5, 0.5) > 0.0);
        assert!(cella(Stile::Segmenti, 1, 0.5, 0.5) <= 0.0);
        assert!(cella(Stile::Pixel, 8, 0.5, 0.05) > 0.0);
        assert!(cella(Stile::Pixel, 1, 0.05, 0.05) < 0.0);
    }
}
