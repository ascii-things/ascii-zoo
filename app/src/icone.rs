//! Le icone colorate delle voci principali del menu dell'icona (Sfondo, Orologio, Widget,
//! Pomodoro, Esci…), disegnate qui come l'icona della koi: forme semplici su un riquadro di
//! 16×16 unità, campionate alla dimensione che serve (16 pixel al 100%, 32 sugli schermi
//! Retina o al 200%) con i bordi sfumati. Su Windows le disegna il menu fatto da noi
//! (menu_disegno_win.rs), su macOS stanno nelle voci (immagine di NSMenuItem).
//!
//! Il colore principale di ogni icona è anche il colore della sua parte di menu su Windows
//! (evidenziazione e spunte dei sottomenu).

/// i colori delle icone (e delle parti del menu)
pub const CORALLO: [u8; 3] = [255, 138, 92];
pub const CIELO: [u8; 3] = [90, 184, 255];
pub const ROSA: [u8; 3] = [255, 126, 182];
pub const VIOLA: [u8; 3] = [167, 139, 250];
pub const MENTA: [u8; 3] = [79, 220, 154];
pub const AMBRA: [u8; 3] = [255, 194, 61];
pub const POMODORO: [u8; 3] = [255, 90, 79];
pub const FOGLIA: [u8; 3] = [76, 209, 122];
pub const SOLE: [u8; 3] = [255, 210, 87];
pub const INDACO: [u8; 3] = [91, 108, 255];
pub const ACQUA: [u8; 3] = [51, 214, 192];
pub const LAVANDA: [u8; 3] = [165, 139, 255];
pub const ROSSO: [u8; 3] = [255, 107, 107];
pub const ACCIAIO: [u8; 3] = [148, 170, 204];
const BIANCO: [u8; 3] = [255, 255, 255];

/// L'icona di una voce del menu dal suo nome (quello scritto in shared.rs): la chiave per
/// `disegna` e `colore`. Il titolo del pomodoro cambia (fase e minuti), quello
/// dell'aggiornamento anche (la versione): lì conta l'inizio.
pub fn per_voce(testo: &str) -> Option<&'static str> {
    Some(match testo {
        "Sfondo" | "Animale" => "sfondo",
        "Rotazione" => "rotazione",
        "Nomi degli animali" => "nomi",
        "Widget" => "widget",
        "Tema" => "tema",
        "Fotogrammi al secondo" => "fotogrammi",
        "Orologio" => "orologio",
        "Screensaver" | "Usa come screensaver…" => "screensaver",
        "Salva una foto dello sfondo" => "foto",
        "Ricarica sfondo" => "ricarica",
        "Esci" => "esci",
        "La tua foto" => "la_tua_foto",
        "Apri la cartella delle scene…" => "cartella",
        "Impostazioni…" => "impostazioni",
        t if t.starts_with("Pomodoro") => "pomodoro",
        t if t.starts_with("È uscita") => "aggiornamento",
        _ => return None,
    })
}

/// Linux: l'emoji al posto dell'icona (vedi shared::voce)
#[cfg_attr(not(target_os = "linux"), allow(dead_code))]
pub fn emoji(chiave: &str) -> &'static str {
    match chiave {
        "sfondo" => "🐾",
        "rotazione" => "🔀",
        "nomi" => "🏷️",
        "widget" => "🧩",
        "pomodoro" => "🍅",
        "tema" => "🌓",
        "fotogrammi" => "🎞️",
        "orologio" => "🕒",
        "screensaver" => "🌙",
        "foto" => "📷",
        "ricarica" => "🔄",
        "esci" => "🚪",
        "aggiornamento" => "🎁",
        "la_tua_foto" => "🖼️",
        "cartella" => "📂",
        "impostazioni" => "⚙️",
        _ => "✨",
    }
}

/// il colore principale dell'icona (la parte di menu su Windows)
#[cfg_attr(not(windows), allow(dead_code))]
pub fn colore(chiave: &str) -> [u8; 3] {
    match chiave {
        "sfondo" => CORALLO,
        "rotazione" => CIELO,
        "nomi" => ROSA,
        "widget" => VIOLA,
        "pomodoro" => POMODORO,
        "tema" => SOLE,
        "fotogrammi" => ACQUA,
        "orologio" => CIELO,
        "screensaver" => LAVANDA,
        "foto" => ROSA,
        "ricarica" => MENTA,
        "esci" => ROSSO,
        "aggiornamento" => AMBRA,
        "la_tua_foto" => FOGLIA,
        "cartella" => AMBRA,
        "impostazioni" => ACCIAIO,
        _ => SOLE,
    }
}

/// Un riquadro di n×n pixel RGBA (non premoltiplicati), trasparente
struct Tela {
    n: usize,
    /// rgba in 0..1, colore premoltiplicato per alfa mentre si disegna
    px: Vec<[f32; 4]>,
}

pub(crate) type Punto = (f32, f32);

fn lunghezza(x: f32, y: f32) -> f32 {
    (x * x + y * y).sqrt()
}

/// distanza dal cerchio (negativa dentro)
pub(crate) fn cerchio(p: Punto, c: Punto, r: f32) -> f32 {
    lunghezza(p.0 - c.0, p.1 - c.1) - r
}

/// distanza dal rettangolo (x0, y0)-(x1, y1) con gli angoli arrotondati di raggio r
pub(crate) fn riquadro(p: Punto, x0: f32, y0: f32, x1: f32, y1: f32, r: f32) -> f32 {
    let (cx, cy, hx, hy) = ((x0 + x1) / 2.0, (y0 + y1) / 2.0, (x1 - x0) / 2.0 - r, (y1 - y0) / 2.0 - r);
    let (qx, qy) = ((p.0 - cx).abs() - hx, (p.1 - cy).abs() - hy);
    lunghezza(qx.max(0.0), qy.max(0.0)) + qx.max(qy).min(0.0) - r
}

/// distanza dal tratto a-b largo w, con le punte arrotondate
pub(crate) fn tratto(p: Punto, a: Punto, b: Punto, w: f32) -> f32 {
    let (vx, vy, px, py) = (b.0 - a.0, b.1 - a.1, p.0 - a.0, p.1 - a.1);
    let l = vx * vx + vy * vy;
    let t = if l > 0.0 { ((px * vx + py * vy) / l).clamp(0.0, 1.0) } else { 0.0 };
    lunghezza(px - vx * t, py - vy * t) - w / 2.0
}

/// distanza dall'arco di cerchio largo w tra gli angoli da e a (gradi, in senso orario
/// partendo da destra: y va in giù), con le punte arrotondate
fn arco(p: Punto, c: Punto, r: f32, w: f32, da: f32, a: f32) -> f32 {
    let (dx, dy) = (p.0 - c.0, p.1 - c.1);
    let mut ang = dy.atan2(dx).to_degrees();
    while ang < da {
        ang += 360.0;
    }
    if ang <= a {
        return (lunghezza(dx, dy) - r).abs() - w / 2.0;
    }
    let punta = |g: f32| (c.0 + r * g.to_radians().cos(), c.1 + r * g.to_radians().sin());
    let (e1, e2) = (punta(da), punta(a));
    cerchio(p, e1, w / 2.0).min(cerchio(p, e2, w / 2.0))
}

/// distanza dal poligono (punti in ordine)
fn poligono(p: Punto, v: &[Punto]) -> f32 {
    let mut d = f32::MAX;
    let mut dentro = false;
    let mut j = v.len() - 1;
    for i in 0..v.len() {
        let (a, b) = (v[i], v[j]);
        let (ex, ey, wx, wy) = (b.0 - a.0, b.1 - a.1, p.0 - a.0, p.1 - a.1);
        let t = ((wx * ex + wy * ey) / (ex * ex + ey * ey)).clamp(0.0, 1.0);
        d = d.min(lunghezza(wx - ex * t, wy - ey * t));
        if (a.1 > p.1) != (b.1 > p.1) && p.0 < (b.0 - a.0) * (p.1 - a.1) / (b.1 - a.1) + a.0 {
            dentro = !dentro;
        }
        j = i;
    }
    if dentro {
        -d
    } else {
        d
    }
}

impl Tela {
    fn new(n: usize) -> Self {
        Tela { n, px: vec![[0.0; 4]; n * n] }
    }

    /// quanto è coperto il pixel dalla forma (distanza in unità del riquadro di 16)
    fn copertura(&self, d: f32) -> f32 {
        let s = self.n as f32 / 16.0;
        (0.5 - d * s).clamp(0.0, 1.0)
    }

    /// colora la forma (con trasparenza `a`) sopra quello che c'è già
    fn colora(&mut self, c: [u8; 3], a: f32, forma: impl Fn(Punto) -> f32) {
        let s = 16.0 / self.n as f32;
        for y in 0..self.n {
            for x in 0..self.n {
                let p = ((x as f32 + 0.5) * s, (y as f32 + 0.5) * s);
                let k = self.copertura(forma(p)) * a;
                if k <= 0.0 {
                    continue;
                }
                let q = &mut self.px[y * self.n + x];
                for i in 0..3 {
                    q[i] = c[i] as f32 / 255.0 * k + q[i] * (1.0 - k);
                }
                q[3] = k + q[3] * (1.0 - k);
            }
        }
    }

    /// toglie la forma (diventa trasparente)
    fn buca(&mut self, forma: impl Fn(Punto) -> f32) {
        let s = 16.0 / self.n as f32;
        for y in 0..self.n {
            for x in 0..self.n {
                let p = ((x as f32 + 0.5) * s, (y as f32 + 0.5) * s);
                let k = 1.0 - self.copertura(forma(p));
                self.px[y * self.n + x].iter_mut().for_each(|v| *v *= k);
            }
        }
    }

    /// RGBA a 8 bit, non premoltiplicato
    fn rgba(&self) -> Vec<u8> {
        let mut v = Vec::with_capacity(self.n * self.n * 4);
        for q in &self.px {
            let a = q[3];
            for i in 0..3 {
                v.push(if a > 0.0 { (q[i] / a * 255.0).round().clamp(0.0, 255.0) as u8 } else { 0 });
            }
            v.push((a * 255.0).round() as u8);
        }
        v
    }
}

/// una freccia che gira (Rotazione, Ricarica): arco con una punta
fn freccia_tonda(t: &mut Tela, c: [u8; 3], da: f32, a: f32) {
    let centro = (8.0, 8.0);
    t.colora(c, 1.0, |p| arco(p, centro, 5.0, 1.9, da, a));
    let g = a.to_radians();
    let (ux, uy) = (g.cos(), g.sin()); // verso l'esterno
    let (tx, ty) = (-uy, ux); // avanti, in senso orario
    let e = (8.0 + 5.0 * ux, 8.0 + 5.0 * uy);
    let punta = [
        (e.0 + ux * 2.6, e.1 + uy * 2.6),
        (e.0 - ux * 2.6, e.1 - uy * 2.6),
        (e.0 + tx * 3.0, e.1 + ty * 3.0),
    ];
    t.colora(c, 1.0, |p| poligono(p, &punta) - 0.3);
}

/// L'icona `chiave` (vedi per_voce) di n×n pixel, RGBA non premoltiplicato; None se non c'è
pub fn disegna(chiave: &str, n: usize) -> Option<Vec<u8>> {
    let mut t = Tela::new(n.max(8));
    match chiave {
        "sfondo" => {
            // un'impronta
            t.colora(CORALLO, 1.0, |p| riquadro(p, 4.3, 8.4, 11.7, 14.2, 2.9));
            for c in [(3.2, 7.0), (6.2, 3.9), (9.8, 3.9), (12.8, 7.0)] {
                t.colora(CORALLO, 1.0, |p| cerchio(p, c, 1.65));
            }
        }
        "rotazione" => freccia_tonda(&mut t, CIELO, 30.0, 300.0),
        "ricarica" => freccia_tonda(&mut t, MENTA, -60.0, 210.0),
        "nomi" => {
            // un'etichetta col buco
            let v = [(1.8, 4.8), (9.4, 4.8), (14.4, 8.0), (9.4, 11.2), (1.8, 11.2)];
            t.colora(ROSA, 1.0, |p| poligono(p, &v) - 0.7);
            t.buca(|p| cerchio(p, (10.2, 8.0), 1.2));
        }
        "widget" => {
            let r = 1.5;
            t.colora(VIOLA, 1.0, |p| riquadro(p, 1.8, 1.8, 7.3, 7.3, r));
            t.colora(MENTA, 1.0, |p| riquadro(p, 8.7, 1.8, 14.2, 7.3, r));
            t.colora(AMBRA, 1.0, |p| riquadro(p, 1.8, 8.7, 7.3, 14.2, r));
            t.colora(CIELO, 1.0, |p| riquadro(p, 8.7, 8.7, 14.2, 14.2, r));
        }
        "pomodoro" => {
            t.colora(POMODORO, 1.0, |p| cerchio(p, (8.0, 9.2), 5.8));
            t.colora(BIANCO, 0.45, |p| cerchio(p, (5.6, 7.4), 1.1));
            t.colora(FOGLIA, 1.0, |p| tratto(p, (5.0, 3.9), (11.0, 3.9), 1.8));
            t.colora(FOGLIA, 1.0, |p| tratto(p, (8.0, 1.4), (8.0, 4.4), 1.6));
        }
        "tema" => {
            // metà sole e metà notte
            t.colora(INDACO, 1.0, |p| cerchio(p, (8.0, 8.0), 6.2));
            t.colora(SOLE, 1.0, |p| cerchio(p, (8.0, 8.0), 6.2).max(p.0 - 8.0));
        }
        "fotogrammi" => {
            // una pellicola con il tasto play
            t.colora(ACQUA, 1.0, |p| riquadro(p, 1.6, 2.6, 14.4, 13.4, 1.8));
            for y in [4.4, 8.0, 11.6] {
                t.buca(|p| riquadro(p, 2.7, y - 0.75, 4.2, y + 0.75, 0.35));
                t.buca(|p| riquadro(p, 11.8, y - 0.75, 13.3, y + 0.75, 0.35));
            }
            let v = [(6.4, 5.4), (10.6, 8.0), (6.4, 10.6)];
            t.colora(BIANCO, 1.0, |p| poligono(p, &v) - 0.3);
        }
        "orologio" => {
            t.colora(CIELO, 1.0, |p| cerchio(p, (8.0, 8.0), 6.6));
            t.colora(BIANCO, 1.0, |p| tratto(p, (8.0, 8.0), (8.0, 4.0), 1.6));
            t.colora(BIANCO, 1.0, |p| tratto(p, (8.0, 8.0), (10.9, 9.7), 1.6));
        }
        "screensaver" => {
            // la luna e due stelle
            t.colora(LAVANDA, 1.0, |p| cerchio(p, (7.0, 8.6), 5.8).max(-cerchio(p, (10.4, 6.0), 4.6)));
            t.colora(SOLE, 1.0, |p| cerchio(p, (12.2, 3.4), 1.0));
            t.colora(SOLE, 1.0, |p| cerchio(p, (14.0, 8.2), 0.75));
        }
        "foto" => {
            // una macchina fotografica
            t.colora(ROSA, 1.0, |p| riquadro(p, 1.4, 4.6, 14.6, 13.6, 2.0));
            t.colora(ROSA, 1.0, |p| riquadro(p, 4.8, 2.6, 9.4, 5.6, 0.9));
            t.colora(BIANCO, 1.0, |p| (cerchio(p, (8.0, 9.1), 2.9)).abs() - 0.75);
            t.colora(BIANCO, 0.9, |p| cerchio(p, (12.4, 6.6), 0.7));
        }
        "esci" => {
            t.colora(ROSSO, 1.0, |p| arco(p, (8.0, 8.6), 5.4, 1.9, -50.0, 230.0));
            t.colora(ROSSO, 1.0, |p| tratto(p, (8.0, 1.8), (8.0, 7.6), 1.9));
        }
        "aggiornamento" => {
            // una stella
            let v: Vec<Punto> = (0..10)
                .map(|k| {
                    let g = (k as f32 * 36.0 - 90.0).to_radians();
                    let r = if k % 2 == 0 { 6.9 } else { 3.0 };
                    (8.0 + r * g.cos(), 8.6 + r * g.sin())
                })
                .collect();
            t.colora(AMBRA, 1.0, |p| poligono(p, &v) - 0.5);
        }
        "la_tua_foto" => {
            // un quadro: cielo, sole e monti
            let cornice = |p: Punto| riquadro(p, 1.4, 2.4, 14.6, 13.6, 1.8);
            t.colora([110, 150, 235], 1.0, cornice);
            t.colora(SOLE, 1.0, |p| cerchio(p, (11.0, 5.8), 1.6));
            let v = [(1.0, 14.0), (6.0, 7.2), (9.0, 10.6), (11.0, 8.6), (15.0, 14.0)];
            t.colora(FOGLIA, 1.0, |p| poligono(p, &v).max(cornice(p)));
        }
        "cartella" => {
            t.colora(AMBRA, 1.0, |p| riquadro(p, 1.4, 2.8, 7.4, 6.4, 1.0));
            t.colora(AMBRA, 1.0, |p| riquadro(p, 1.4, 4.6, 14.6, 13.4, 1.5));
            t.colora([255, 214, 130], 1.0, |p| riquadro(p, 1.4, 6.6, 14.6, 13.4, 1.5));
        }
        "impostazioni" => {
            // un ingranaggio: 8 denti, il buco in mezzo
            let v: Vec<Punto> = (0..32)
                .map(|k| {
                    let g = (k as f32 * 11.25 - 5.6).to_radians();
                    let r = if k % 4 < 2 { 7.2 } else { 5.3 };
                    (8.0 + r * g.cos(), 8.0 + r * g.sin())
                })
                .collect();
            t.colora(ACCIAIO, 1.0, |p| poligono(p, &v) - 0.2);
            t.buca(|p| cerchio(p, (8.0, 8.0), 2.3));
        }
        _ => return None,
    }
    Some(t.rgba())
}

/// tutte le chiavi, per le prove
#[cfg(test)]
pub const TUTTE: [&str; 16] = [
    "sfondo", "rotazione", "nomi", "widget", "pomodoro", "tema", "fotogrammi", "orologio", "screensaver", "foto",
    "ricarica", "esci", "aggiornamento", "la_tua_foto", "cartella", "impostazioni",
];

#[cfg(test)]
mod prove {
    use super::*;

    #[test]
    fn ogni_icona_si_vede() {
        for k in TUTTE {
            for n in [16, 20, 24, 32] {
                let px = disegna(k, n).unwrap();
                assert_eq!(px.len(), n * n * 4);
                let piene = px.chunks(4).filter(|c| c[3] > 200).count();
                assert!(piene > n * n / 8, "{k} a {n} pixel: solo {piene} pixel pieni");
            }
        }
        assert!(disegna("niente", 16).is_none());
    }

    #[test]
    fn voci_del_menu() {
        assert_eq!(per_voce("Sfondo"), Some("sfondo"));
        assert_eq!(per_voce("Pomodoro"), Some("pomodoro"));
        assert_eq!(per_voce("È uscita la versione 0.13.0: scaricala…"), Some("aggiornamento"));
        assert_eq!(per_voce("Neve durante le feste (1/12 – 6/1)"), None);
    }

    /// ICONE=cartella cargo test -- --ignored icone_su_file: ogni icona in RGBA grezzo, da
    /// guardare con `convert -size NxN -depth 8 rgba:FILE icona.png`
    #[test]
    #[ignore]
    fn icone_su_file() {
        let dir = std::env::var("ICONE").unwrap_or_else(|_| ".".into());
        for k in TUTTE {
            for n in [16, 32, 64] {
                std::fs::write(format!("{dir}/{k}-{n}.rgba"), disegna(k, n).unwrap()).unwrap();
            }
        }
    }
}
