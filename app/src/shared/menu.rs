//! Il menu dell'icona: le voci (Menus), come si costruisce e come cambia con gli schermi.

use super::*;

/// Mette in `sub` le voci `testa` (prima la prima, una linea, poi le altre) e poi due
/// sottomenu, "Animali" e "Paesaggi", con una voce per ogni sfondo. Restituisce tutte le
/// voci nell'ordine di `testa` e poi di `specie()`, che è quello delle posizioni: la voce
/// `scelta` ha la spunta. `spunta(i)` dice se lo sfondo i ha la spunta (per la rotazione).
pub(super) fn voci_sfondo(sub: &Submenu, testa: &[&str], spunta: impl Fn(usize) -> bool) -> Vec<CheckMenuItem> {
    let mut voci = Vec::new();
    for (k, nome) in testa.iter().enumerate() {
        let v = CheckMenuItem::new(*nome, true, spunta(k), None);
        let _ = sub.append(&v);
        if k == 0 {
            let _ = sub.append(&PredefinedMenuItem::separator());
        }
        voci.push(v);
    }
    let animali = Submenu::new("Animali", true);
    let paesaggi = Submenu::new("Paesaggi", true);
    for (i, s) in specie().iter().enumerate() {
        let v = CheckMenuItem::new(s.nome, true, spunta(testa.len() + i), None);
        let _ = if s.paesaggio { paesaggi.append(&v) } else { animali.append(&v) };
        voci.push(v);
    }
    let _ = sub.append(&animali);
    let _ = sub.append(&paesaggi);
    voci
}
/// Mette in `sub` i sottomenu "Animali" e "Paesaggi" di "In rotazione", con una spunta per
/// sfondo; `dentro(id)`: se è in rotazione. Restituisce le voci nell'ordine di `specie()`.
pub(super) fn voci_rotazione(sub: &Submenu, dentro: impl Fn(&str) -> bool) -> Vec<CheckMenuItem> {
    let animali = Submenu::new("Animali", true);
    let paesaggi = Submenu::new("Paesaggi", true);
    let voci = specie()
        .iter()
        .map(|s| {
            let v = CheckMenuItem::new(s.nome, true, dentro(s.id), None);
            let _ = if s.paesaggio { paesaggi.append(&v) } else { animali.append(&v) };
            v
        })
        .collect();
    let _ = sub.append(&animali);
    let _ = sub.append(&paesaggi);
    voci
}

/// gli sfondi senza la spunta, cioè quelli tolti dalla rotazione (voci di voci_rotazione)
pub(super) fn escluse(voci: &[CheckMenuItem]) -> Vec<String> {
    specie().iter().zip(voci).filter(|(_, v)| !v.is_checked()).map(|(s, _)| s.id.to_string()).collect()
}

/// mette le spunte di "In rotazione" (voci di voci_rotazione) secondo `escluse`
pub(super) fn segna_rotazione(voci: &[CheckMenuItem], escluse: &[String]) {
    for (s, v) in specie().iter().zip(voci) {
        spunta(v, !escluse.iter().any(|e| e == s.id));
    }
}

/// Mette o toglie la spunta solo se cambia: segna_menu rimette tutte le voci a ogni cambio, e
/// su Linux ogni voce cambiata va al menu su D-Bus
pub(super) fn spunta(voce: &CheckMenuItem, si: bool) {
    if voce.is_checked() != si {
        voce.set_checked(si);
    }
}

/// con due o più schermi, il sottomenu per tutti e la prima voce di quelli di ogni schermo
pub(super) const TUTTI_GLI_SCHERMI: &str = "Tutti gli schermi";
pub(super) const COME_TUTTI: &str = "Come \"Tutti gli schermi\"";

/// "Sfondo" > uno schermo (con due o più schermi): cosa mostra e cosa fa girare
pub struct SfondoSchermo {
    pub(super) id: String,
    /// "Come \"Tutti gli schermi\"", "A rotazione", poi uno per sfondo (ordine di specie())
    pub(super) voci: Vec<CheckMenuItem>,
    /// "In rotazione" > "Come \"Tutti gli schermi\"": spuntata se lo schermo non ha una lista sua
    pub(super) rot_come: CheckMenuItem,
    /// "In rotazione" > una spunta per sfondo (ordine di specie())
    pub(super) rot: Vec<CheckMenuItem>,
}

/// Riempie il menu "Sfondo" per questi schermi. Con uno solo: "A rotazione", "Animali" e
/// "Paesaggi" (uno sfondo fisso) e "In rotazione" (quali girano) stanno lì. Con due o più
/// stanno in "Tutti gli schermi", e ogni schermo ha un sottomenu uguale, con in più "Come
/// \"Tutti gli schermi\"" (anche dentro "In rotazione"). In fondo la cartella delle scene.
pub(super) fn riempi_sfondo(m: &mut Menus, cfg: &Config, schermi: &[Schermo]) {
    while m.sfondo_sub.remove_at(0).is_some() {}
    let tutti = (schermi.len() >= 2).then(|| Submenu::new(TUTTI_GLI_SCHERMI, true));
    let dove = tutti.as_ref().unwrap_or(&m.sfondo_sub);
    m.animali = voci_sfondo(dove, &["A rotazione"], |i| i as u32 == cfg.animale);
    let _ = dove.append(&PredefinedMenuItem::separator());
    let rot = Submenu::new("In rotazione", true);
    m.rot_specie = voci_rotazione(&rot, |id| !cfg.rotazione_escluse.iter().any(|e| e == id));
    let _ = dove.append(&rot);
    m.sfondo_schermi.clear();
    if let Some(tutti) = &tutti {
        let _ = m.sfondo_sub.append(tutti);
        for (n, s) in schermi.iter().enumerate() {
            let sub = Submenu::new(nome_schermo(n, s), true);
            let attuale = cfg.animale_schermi.get(&s.id).map(|a| *a as usize + 1).unwrap_or(0);
            let voci = voci_sfondo(&sub, &[COME_TUTTI, "A rotazione"], |k| k == attuale);
            let _ = sub.append(&PredefinedMenuItem::separator());
            let rot = Submenu::new("In rotazione", true);
            let proprie = cfg.rotazione_escluse_schermi.get(&s.id);
            let rot_come = CheckMenuItem::new(COME_TUTTI, true, proprie.is_none(), None);
            let _ = rot.append(&rot_come);
            let _ = rot.append(&PredefinedMenuItem::separator());
            let escluse = proprie.unwrap_or(&cfg.rotazione_escluse);
            let rot_voci = voci_rotazione(&rot, |id| !escluse.iter().any(|e| e == id));
            let _ = sub.append(&rot);
            let _ = m.sfondo_sub.append(&sub);
            m.sfondo_schermi.push(SfondoSchermo { id: s.id.clone(), voci, rot_come, rot: rot_voci });
        }
    }
    let _ = m.sfondo_sub.append(&PredefinedMenuItem::separator());
    let _ = m.sfondo_sub.append(&m.foto_sub);
    let _ = m.sfondo_sub.append(&m.scene_cartella);
}

/// "Orologio" > uno schermo (con due o più schermi): un sottomenu per gruppo di gruppi_orologio
pub struct OrologioSchermo {
    pub(super) id: String,
    /// (chiave, scelte, voci): la prima voce è "Come \"Tutti gli schermi\"", poi una per scelta
    pub(super) gruppi: Vec<(&'static str, &'static [(&'static str, &'static str)], Vec<CheckMenuItem>)>,
}

/// "Schermo 1, principale (2560×1600)"
pub(super) fn nome_schermo(n: usize, s: &Schermo) -> String {
    let principale = if n == 0 { ", principale" } else { "" };
    format!("Schermo {}{principale} ({}×{})", n + 1, s.larghezza, s.altezza)
}

pub struct Menus {
    pub animali: Vec<CheckMenuItem>,
    /// "Rotazione > Spenta": spuntata quando c'è un animale fisso
    pub rot_spenta: CheckMenuItem,
    pub rot_tempi: Vec<CheckMenuItem>,
    /// "In rotazione" (per tutti gli schermi), ordine di specie()
    pub rot_specie: Vec<CheckMenuItem>,
    pub nomi: Vec<MenuItem>,
    /// il menu "Sfondo" (vedi riempi_sfondo) e, con due o più schermi, i sottomenu degli schermi
    pub(super) sfondo_sub: Submenu,
    pub(super) sfondo_schermi: Vec<SfondoSchermo>,
    /// "Impostazioni…": la finestra con tutte le impostazioni (shared/impostazioni.rs)
    pub impostazioni: IconMenuItem,
    /// "Apri la cartella delle scene…" in fondo al menu "Sfondo"
    pub scene_cartella: IconMenuItem,
    /// il sottomenu "La tua foto", sopra "Apri la cartella delle scene…"
    pub(super) foto_sub: Submenu,
    /// "La tua foto > Scegli la foto…"
    pub foto_scegli: MenuItem,
    /// "La tua foto > Scegli una cartella di foto…"
    pub foto_scegli_cartella: MenuItem,
    /// "Una foto sola" o "Dalla cartella …" (grigia, dice com'è adesso)
    pub foto_dove: MenuItem,
    /// "La tua foto > Foto successiva" (con una cartella)
    pub foto_successiva: MenuItem,
    /// "La tua foto > Cambia foto": un intervallo per voce di FOTO_MINUTI
    pub foto_ogni: Vec<CheckMenuItem>,
    pub nota: MenuItem,
    pub conto: MenuItem,
    pub statistiche: CheckMenuItem,
    /// "Statistiche per nerd": (id della voce, voce)
    pub nerd: Vec<(&'static str, CheckMenuItem)>,
    pub musica: CheckMenuItem,
    /// "Aspetto": dimensione, cornice, sfondo pieno
    pub dimensioni: Vec<CheckMenuItem>,
    pub cornici: Vec<CheckMenuItem>,
    pub sfondo_pieno: CheckMenuItem,
    pub angoli: Vec<CheckMenuItem>,
    pub temi: Vec<CheckMenuItem>,
    /// "Fotogrammi al secondo", stesso ordine di FOTOGRAMMI
    pub fotogrammi: Vec<CheckMenuItem>,
    /// "Pomodoro": il titolo (Windows, macOS) e la prima voce, non cliccabile, mostrano fase e
    /// minuti rimasti; poi Avvia/Pausa/Riprendi
    pub pomodoro_sub: Submenu,
    pub pomodoro_stato: MenuItem,
    pub pomodoro_avvia: MenuItem,
    pub pomodoro_salta: MenuItem,
    pub pomodoro_ferma: MenuItem,
    pub pomodoro_durate: Vec<CheckMenuItem>,
    pub pomodoro_lunga: CheckMenuItem,
    pub widget_sub: Submenu,
    /// "Widget > Schermo": (valore, voce); i primi due sono principale e tutti
    pub widget_schermi: Vec<(String, CheckMenuItem)>,
    pub(super) widget_schermi_fissi: Vec<(String, CheckMenuItem)>,
    pub clic: CheckMenuItem,
    /// "Gli animali notano il puntatore"
    pub puntatore: CheckMenuItem,
    /// "Orologio" (riempi_orologio, poi di nuovo quando cambiano gli schermi)
    pub(super) orologio_sub: Submenu,
    /// "Orologio > Mostra l'orologio" (con due o più schermi in "Tutti gli schermi")
    pub orologio: CheckMenuItem,
    /// "Orologio": le scelte dei sottomenu di OROLOGIO, (gruppo, posizione nel gruppo, voce)
    pub orologio_scelte: Vec<(usize, usize, CheckMenuItem)>,
    /// "Orologio > Data sotto l'ora"
    pub orologio_data: CheckMenuItem,
    /// "Orologio" > ogni schermo, con due o più schermi
    pub(super) orologio_schermi: Vec<OrologioSchermo>,
    /// "Orologio > Sveglia: …" (chiede l'ora e il testo) e "Sveglia ogni giorno", in fondo
    pub sveglia: MenuItem,
    pub sveglia_ogni: CheckMenuItem,
    /// "Neve durante le feste"
    pub neve: CheckMenuItem,
    pub koi: CheckMenuItem,
    pub batteria: CheckMenuItem,
    pub schermo: CheckMenuItem,
    pub coperto: CheckMenuItem,
    pub avvio: CheckMenuItem,
    /// "Usa come screensaver…" (Windows e macOS)
    pub salvaschermo: MenuItem,
    /// Windows e macOS, sottomenu "Screensaver": la scena (id, voce; "rotazione" = tutte) e
    /// "Prova adesso" (su Linux il sottomenu è in salvaschermo_linux.rs)
    #[cfg(any(windows, target_os = "macos"))]
    pub(super) salva_scene: Vec<(&'static str, CheckMenuItem)>,
    #[cfg(any(windows, target_os = "macos"))]
    pub(super) salva_prova: MenuItem,
    pub foto: IconMenuItem,
    pub ricarica: IconMenuItem,
    pub esci: IconMenuItem,
    /// in cima al menu, solo quando su GitHub c'è una versione più nuova (vedi
    /// Core::mostra_aggiornamento): apre la pagina per scaricarla
    pub(super) aggiornamento: IconMenuItem,
    pub(super) aggiornamento_riga: PredefinedMenuItem,
    /// "Avvisa quando esce una versione nuova"
    pub aggiornamenti: CheckMenuItem,
    /// "Avvisa anche con una notifica a ogni accensione" (grigia con l'avviso spento)
    pub notifica: CheckMenuItem,
}

/// testo scelto dall'utente dentro una voce di menu
pub(super) fn nel_menu(s: &str) -> String {
    // nei menu di Windows "&" sottolinea la lettera dopo: va raddoppiata
    if cfg!(windows) {
        s.replace('&', "&&")
    } else {
        s.to_string()
    }
}

pub(super) fn etichetta_nota(nota: &str) -> String {
    if nota.is_empty() {
        return "Nota: (nessuna)…".into();
    }
    let corta: String = nota.chars().take(24).collect();
    let altro = if nota.chars().count() > 24 { "…" } else { "" };
    format!("Nota: {}{altro}…", nel_menu(&corta))
}

pub(super) fn etichetta_sveglia(cfg: &Config) -> String {
    if cfg.sveglia.is_empty() {
        return "Sveglia: (spenta)…".into();
    }
    let testo = if cfg.sveglia_testo.is_empty() { String::new() } else { format!(" {}", nel_menu(&cfg.sveglia_testo)) };
    format!("Sveglia: {}{testo}…", cfg.sveglia)
}

pub(super) fn etichetta_conto(cfg: &Config) -> String {
    if cfg.conto_data.is_empty() {
        return "Conto alla rovescia: (spento)…".into();
    }
    format!("Conto alla rovescia: {} {}…", nel_menu(&cfg.conto_etichetta), data_italiana(&cfg.conto_data))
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

/// voce del menu dei nomi: "Koi: KARPISA…" oppure "Farfalle: (nessuno)…"
pub fn etichetta_nome(label: &str, nome: &str) -> String {
    let nome = if nome.is_empty() { "(nessuno)".to_string() } else { nel_menu(nome) };
    format!("{label}: {nome}…")
}

/// Linux con GNOME: l'app è stata aggiornata ma GNOME usa ancora l'estensione di prima (la
/// carica solo all'accesso). Quella della 0.7.0 riconosce il menu di ASCII Zoo solo dalla voce
/// "Animale" (linux/gnome/…/menu.js), e senza di lei i sottomenu si aprono in una striscia di
/// pochi pixel: finché non si esce e rientra il sottomenu "Sfondo" si chiama come allora, e in
/// cima al menu c'è una riga che lo dice. Si sceglie prima di Core::new (vedi linux.rs).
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

/// il titolo del sottomenu "Sfondo" (vedi ESTENSIONE_VECCHIA)
pub(super) fn titolo_sfondo() -> &'static str {
    if ESTENSIONE_VECCHIA.get().is_some() {
        "Animale"
    } else {
        "Sfondo"
    }
}

/// Riempie il menu "Orologio" per questi schermi, come riempi_sfondo. Con uno solo: acceso o
/// spento, un sottomenu per ogni gruppo di OROLOGIO, la data. Con due o più questi stanno in
/// "Tutti gli schermi" (e valgono anche per lo screensaver), e ogni schermo ha un sottomenu
/// per gruppo di gruppi_orologio, con in più "Come \"Tutti gli schermi\"". Un valore
/// sconosciuto nella config vale come quello di serie (la pagina fa lo stesso)
pub(super) fn riempi_orologio(m: &mut Menus, cfg: &Config, schermi: &[Schermo]) {
    while m.orologio_sub.remove_at(0).is_some() {}
    let tutti = (schermi.len() >= 2).then(|| Submenu::new(TUTTI_GLI_SCHERMI, true));
    let dove = tutti.as_ref().unwrap_or(&m.orologio_sub);
    m.orologio = CheckMenuItem::new("Mostra l'orologio", true, cfg.orologio, None);
    m.orologio_data = CheckMenuItem::new("Data sotto l'ora", true, cfg.orologio_data, None);
    m.orologio_scelte.clear();
    let _ = dove.append(&m.orologio);
    let _ = dove.append(&PredefinedMenuItem::separator());
    let mut c = cfg.clone();
    for (g, (nome, scelte)) in OROLOGIO.iter().enumerate() {
        let gruppo = Submenu::new(*nome, true);
        let attuale = orologio_cfg(&mut c, g).clone();
        let di_serie = if g == 1 { "medio" } else { scelte[0].0 };
        let attuale = if scelte.iter().any(|s| s.0 == attuale) { attuale } else { di_serie.to_string() };
        for (k, (valore, etichetta)) in scelte.iter().enumerate() {
            let item = CheckMenuItem::new(*etichetta, true, *valore == attuale, None);
            let _ = gruppo.append(&item);
            m.orologio_scelte.push((g, k, item));
        }
        let _ = dove.append(&gruppo);
    }
    let _ = dove.append(&m.orologio_data);
    m.orologio_schermi.clear();
    // la sveglia, in fondo (dopo gli schermi): voci nuove, come quelle qui sopra
    m.sveglia = MenuItem::new(etichetta_sveglia(cfg), true, None);
    m.sveglia_ogni = CheckMenuItem::new("Sveglia ogni giorno", true, cfg.sveglia_ogni_giorno, None);
    let sveglia = |m: &Menus| {
        let _ = m.orologio_sub.append(&PredefinedMenuItem::separator());
        let _ = m.orologio_sub.append(&m.sveglia);
        let _ = m.orologio_sub.append(&m.sveglia_ogni);
    };
    let Some(tutti) = &tutti else {
        sveglia(m);
        return;
    };
    let _ = m.orologio_sub.append(tutti);
    for (n, s) in schermi.iter().enumerate() {
        let sub = Submenu::new(nome_schermo(n, s), true);
        let sue = cfg.orologio_schermi.get(&s.id);
        let mut gruppi = Vec::new();
        for (chiave, nome, scelte) in gruppi_orologio() {
            let gruppo = Submenu::new(nome, true);
            let suo = sue.and_then(|x| x.get(chiave)).map(String::as_str);
            let attuale = scelte.iter().position(|v| Some(v.0) == suo).map_or(0, |k| k + 1);
            let prima = if chiave == "fuso" { COME_IL_PC } else { COME_TUTTI };
            let voci: Vec<CheckMenuItem> = std::iter::once(prima)
                .chain(scelte.iter().map(|v| v.1))
                .enumerate()
                .map(|(k, nome)| CheckMenuItem::new(nome, true, k == attuale, None))
                .collect();
            let _ = gruppo.append(&voci[0]);
            let _ = gruppo.append(&PredefinedMenuItem::separator());
            for v in &voci[1..] {
                let _ = gruppo.append(v);
            }
            let _ = sub.append(&gruppo);
            if chiave == "mostra" {
                let _ = sub.append(&PredefinedMenuItem::separator());
            }
            gruppi.push((chiave, scelte, voci));
        }
        let _ = m.orologio_sub.append(&sub);
        m.orologio_schermi.push(OrologioSchermo { id: s.id.clone(), gruppi });
    }
    sveglia(m);
}

pub(super) fn build_menu(cfg: &Config, solo_windows: bool) -> (Menu, Menus) {
    let menu = Menu::new();
    if ESTENSIONE_VECCHIA.get().is_some() {
        let _ = menu.append(&MenuItem::new("Esci e rientra nella sessione per finire l'aggiornamento", false, None));
        let _ = menu.append(&PredefinedMenuItem::separator());
    }
    if let Some(testo) = AVVISO_IN_CIMA.get() {
        let _ = menu.append(&MenuItem::new(testo, false, None));
        let _ = menu.append(&PredefinedMenuItem::separator());
    }

    // "Sfondo": cosa si vede e cosa gira (riempi_sfondo, poi di nuovo quando cambiano gli schermi)
    let sub = Submenu::new(voce(titolo_sfondo()), true);
    let scene_cartella = IconMenuItem::new(voce("Apri la cartella delle scene…"), true, None, None);

    let rot = Submenu::new(voce("Rotazione"), true);
    // spenta = uno sfondo fisso (scelto in "Sfondo", o quello che si vede quando si spegne)
    let rot_spenta = CheckMenuItem::new("Spenta: resta lo sfondo di adesso", true, cfg.animale != 0, None);
    let _ = rot.append(&rot_spenta);
    let rot_tempi: Vec<CheckMenuItem> = INTERVALLI
        .iter()
        .map(|(s, name)| CheckMenuItem::new(*name, true, cfg.animale == 0 && *s == cfg.rotazione_secondi, None))
        .collect();
    for item in &rot_tempi {
        let _ = rot.append(item);
    }

    let nomi_sub = Submenu::new(voce("Nomi degli animali"), true);
    // solo gli animali: un paesaggio non ha un animale più grande a cui dare un nome
    let nomi: Vec<MenuItem> = con_nome()
        .map(|s| MenuItem::new(etichetta_nome(s.nome, cfg.nomi.get(s.id).map(String::as_str).unwrap_or("")), true, None))
        .collect();
    for item in &nomi {
        let _ = nomi_sub.append(item);
    }

    let widget = Submenu::new(voce("Widget"), true);
    let nota = MenuItem::new(etichetta_nota(&cfg.nota), true, None);
    let conto = MenuItem::new(etichetta_conto(cfg), true, None);
    let statistiche = CheckMenuItem::new("CPU, RAM e batteria", true, cfg.widget_statistiche, None);
    let nerd_sub = Submenu::new("Statistiche per nerd", true);
    let nerd: Vec<(&'static str, CheckMenuItem)> = nerd::VOCI
        .iter()
        .filter(|(id, _)| nerd::disponibile(id))
        .map(|(id, name)| (*id, CheckMenuItem::new(*name, true, cfg.widget_nerd.iter().any(|x| x == id), None)))
        .collect();
    for (_, item) in &nerd {
        let _ = nerd_sub.append(item);
    }
    let aspetto = Submenu::new("Aspetto", true);
    let _ = aspetto.append(&MenuItem::new("Dimensione:", false, None));
    let dimensioni: Vec<CheckMenuItem> = DIMENSIONI
        .iter()
        .map(|(id, name)| CheckMenuItem::new(*name, true, cfg.widget_dimensione == *id, None))
        .collect();
    for item in &dimensioni {
        let _ = aspetto.append(item);
    }
    let _ = aspetto.append(&PredefinedMenuItem::separator());
    let _ = aspetto.append(&MenuItem::new("Cornice:", false, None));
    let cornici: Vec<CheckMenuItem> = CORNICI
        .iter()
        .map(|(id, name)| CheckMenuItem::new(*name, true, cfg.widget_cornice == *id, None))
        .collect();
    for item in &cornici {
        let _ = aspetto.append(item);
    }
    let _ = aspetto.append(&PredefinedMenuItem::separator());
    let sfondo_pieno = CheckMenuItem::new("Sfondo pieno dietro i riquadri", true, cfg.widget_sfondo_pieno, None);
    let _ = aspetto.append(&sfondo_pieno);
    let angoli: Vec<CheckMenuItem> = ANGOLI
        .iter()
        .map(|(id, name)| CheckMenuItem::new(*name, true, cfg.widget_angolo == *id, None))
        .collect();
    let _ = widget.append(&nota);
    let _ = widget.append(&conto);
    let _ = widget.append(&statistiche);
    let _ = widget.append(&nerd_sub);
    let musica = CheckMenuItem::new("In riproduzione", true, cfg.widget_musica, None);
    let _ = widget.append(&musica);
    let _ = widget.append(&PredefinedMenuItem::separator());
    let _ = widget.append(&aspetto);
    let _ = widget.append(&PredefinedMenuItem::separator());
    let _ = widget.append(&MenuItem::new("Posizione:", false, None));
    for item in &angoli {
        let _ = widget.append(item);
    }
    let _ = widget.append(&PredefinedMenuItem::separator());
    let _ = widget.append(&MenuItem::new("Schermo:", false, None));
    let widget_schermi = vec![
        (PRINCIPALE.to_string(), CheckMenuItem::new("Schermo principale", true, true, None)),
        (TUTTI.to_string(), CheckMenuItem::new("Tutti gli schermi", true, false, None)),
    ];
    for (_, item) in &widget_schermi {
        let _ = widget.append(item);
    }
    // gli schermi veri si aggiungono con set_schermi

    let pomodoro_sub = Submenu::new(voce("Pomodoro"), true);
    let pomodoro_stato = MenuItem::new("Fermo", false, None);
    let pomodoro_avvia = MenuItem::new("Avvia", true, None);
    let pomodoro_salta = MenuItem::new("Salta fase", false, None);
    let pomodoro_ferma = MenuItem::new("Ferma", false, None);
    let pomodoro_durate: Vec<CheckMenuItem> = POMODORI
        .iter()
        .map(|(l, p, _, name)| CheckMenuItem::new(*name, true, cfg.pomodoro_lavoro == *l && cfg.pomodoro_pausa == *p, None))
        .collect();
    let pomodoro_lunga = CheckMenuItem::new("Pausa lunga ogni 4 pomodori", true, cfg.pomodoro_ogni > 0, None);
    let _ = pomodoro_sub.append(&pomodoro_stato);
    let _ = pomodoro_sub.append(&pomodoro_avvia);
    let _ = pomodoro_sub.append(&pomodoro_salta);
    let _ = pomodoro_sub.append(&pomodoro_ferma);
    let _ = pomodoro_sub.append(&PredefinedMenuItem::separator());
    for item in &pomodoro_durate {
        let _ = pomodoro_sub.append(item);
    }
    let _ = pomodoro_sub.append(&pomodoro_lunga);

    let tema_sub = Submenu::new(voce("Tema"), true);
    // un valore sconosciuto nella config vale come "scuro"
    let tema_cfg = if TEMI.iter().any(|t| t.0 == cfg.tema) { cfg.tema.as_str() } else { "scuro" };
    let temi: Vec<CheckMenuItem> =
        TEMI.iter().map(|(id, name)| CheckMenuItem::new(*name, true, tema_cfg == *id, None)).collect();
    for item in &temi {
        let _ = tema_sub.append(item);
    }

    let fotogrammi_sub = Submenu::new(voce("Fotogrammi al secondo"), true);
    // un valore che non è nel menu vale come 30
    let fps_cfg = if FOTOGRAMMI.iter().any(|f| f.0 == cfg.fotogrammi) { cfg.fotogrammi } else { 30 };
    let fotogrammi: Vec<CheckMenuItem> =
        FOTOGRAMMI.iter().map(|(n, name)| CheckMenuItem::new(*name, true, fps_cfg == *n, None)).collect();
    for item in &fotogrammi {
        let _ = fotogrammi_sub.append(item);
    }

    let avvio_label = if cfg!(windows) { "Avvia con Windows" } else { "Apri al login" };
    let mut m = Menus {
        animali: Vec::new(),
        rot_spenta,
        rot_tempi,
        rot_specie: Vec::new(),
        nomi,
        sfondo_sub: sub,
        sfondo_schermi: Vec::new(),
        scene_cartella,
        impostazioni: IconMenuItem::new(voce("Impostazioni…"), true, None, None),
        foto_sub: Submenu::new(voce("La tua foto"), true),
        foto_scegli: MenuItem::new("Scegli la foto…", true, None),
        foto_scegli_cartella: MenuItem::new("Scegli una cartella di foto…", true, None),
        foto_dove: MenuItem::new("Una foto sola", false, None),
        foto_successiva: MenuItem::new("Foto successiva", false, None),
        foto_ogni: FOTO_MINUTI.iter().map(|(m, n)| CheckMenuItem::new(*n, false, *m == cfg.foto_minuti, None)).collect(),
        nota,
        conto,
        statistiche,
        nerd,
        musica,
        dimensioni,
        cornici,
        sfondo_pieno,
        angoli,
        temi,
        fotogrammi,
        pomodoro_sub,
        pomodoro_stato,
        pomodoro_avvia,
        pomodoro_salta,
        pomodoro_ferma,
        pomodoro_durate,
        pomodoro_lunga,
        widget_sub: widget,
        widget_schermi,
        widget_schermi_fissi: Vec::new(),
        clic: CheckMenuItem::new("Clic sul desktop agli animali", true, cfg.clic_desktop, None),
        puntatore: CheckMenuItem::new("Gli animali notano il puntatore", true, cfg.puntatore, None),
        orologio_sub: Submenu::new(voce("Orologio"), true),
        orologio: CheckMenuItem::new("Mostra l'orologio", true, cfg.orologio, None),
        orologio_scelte: Vec::new(),
        orologio_data: CheckMenuItem::new("Data sotto l'ora", true, cfg.orologio_data, None),
        orologio_schermi: Vec::new(),
        sveglia: MenuItem::new(etichetta_sveglia(cfg), true, None),
        sveglia_ogni: CheckMenuItem::new("Sveglia ogni giorno", true, cfg.sveglia_ogni_giorno, None),
        neve: CheckMenuItem::new("Neve durante le feste (1/12 – 6/1)", true, cfg.neve_feste, None),
        koi: CheckMenuItem::new("Koi nello stagno in carica (con \"A rotazione\")", true, cfg.koi_in_carica, None),
        batteria: CheckMenuItem::new("Pausa a batteria", true, cfg.pausa_batteria, None),
        schermo: CheckMenuItem::new("Pausa con app a schermo intero", true, cfg.pausa_schermo_intero, None),
        coperto: CheckMenuItem::new("Pausa quando le finestre coprono il desktop", true, cfg.pausa_coperto, None),
        avvio: CheckMenuItem::new(avvio_label, true, autostart::enabled(), None),
        #[cfg(target_os = "linux")]
        salvaschermo: MenuItem::new("Usa come screensaver…", true, None),
        // su Windows e macOS sta nel sottomenu "Screensaver", sotto la scelta della scena
        #[cfg(windows)]
        salvaschermo: MenuItem::new("Attiva come screensaver di Windows…", true, None),
        #[cfg(target_os = "macos")]
        salvaschermo: MenuItem::new("Attiva come screensaver di macOS…", true, None),
        #[cfg(any(windows, target_os = "macos"))]
        salva_scene: {
            let scelta = ascii_dreams::Config::carica().scena;
            let scelta = if ascii_dreams::scene().iter().any(|s| s.0 == scelta) { scelta } else { "rotazione".into() };
            std::iter::once(("rotazione", "Tutte, una dopo l'altra"))
                .chain(ascii_dreams::scene().iter().map(|&(id, nome)| (id, nome_salvaschermo(id).unwrap_or(nome))))
                .map(|(id, nome)| (id, CheckMenuItem::new(nome, true, id == scelta, None)))
                .collect()
        },
        #[cfg(any(windows, target_os = "macos"))]
        salva_prova: MenuItem::new("Prova adesso", true, None),
        foto: IconMenuItem::new(voce("Salva una foto dello sfondo"), true, None, None),
        ricarica: IconMenuItem::new(voce("Ricarica sfondo"), true, None, None),
        esci: IconMenuItem::new(voce("Esci"), true, None, None),
        aggiornamento: IconMenuItem::new(voce("È uscita una versione nuova: scaricala…"), true, None, None),
        aggiornamento_riga: PredefinedMenuItem::separator(),
        aggiornamenti: CheckMenuItem::new("Avvisa quando esce una versione nuova", true, cfg.controlla_aggiornamenti, None),
        notifica: CheckMenuItem::new(
            "Avvisa anche con una notifica a ogni accensione",
            cfg.controlla_aggiornamenti,
            cfg.notifica_aggiornamenti,
            None,
        ),
    };
    // gli schermi veri arrivano con set_schermi: per ora come con uno solo
    // "La tua foto": una foto, o una cartella con le foto a turno
    let _ = m.foto_sub.append(&m.foto_scegli);
    let _ = m.foto_sub.append(&m.foto_scegli_cartella);
    let _ = m.foto_sub.append(&PredefinedMenuItem::separator());
    let _ = m.foto_sub.append(&m.foto_dove);
    let _ = m.foto_sub.append(&m.foto_successiva);
    let cambia = Submenu::new("Cambia foto", true);
    for item in &m.foto_ogni {
        let _ = cambia.append(item);
    }
    let _ = m.foto_sub.append(&cambia);
    riempi_sfondo(&mut m, cfg, &[]);
    let _ = menu.append(&m.sfondo_sub);
    let _ = menu.append(&rot);
    let _ = menu.append(&nomi_sub);
    let _ = menu.append(&m.widget_sub);
    let _ = menu.append(&m.pomodoro_sub);
    let _ = menu.append(&tema_sub);
    let _ = menu.append(&fotogrammi_sub);
    riempi_orologio(&mut m, cfg, &[]);
    let _ = menu.append(&m.orologio_sub);
    let _ = menu.append(&m.neve);
    let _ = menu.append(&m.koi);
    let _ = menu.append(&m.clic);
    let _ = menu.append(&m.puntatore);
    let _ = menu.append(&PredefinedMenuItem::separator());
    let _ = menu.append(&m.batteria);
    let _ = menu.append(&m.schermo);
    let _ = menu.append(&m.coperto);
    let _ = menu.append(&m.avvio);
    let _ = menu.append(&m.aggiornamenti);
    let _ = menu.append(&m.notifica);
    // Windows e macOS: un sottomenu, la scena si sceglie da qui (Linux ha il suo, con i minuti)
    #[cfg(target_os = "linux")]
    let _ = solo_windows;
    #[cfg(any(windows, target_os = "macos"))]
    if solo_windows {
        let salva_sub = Submenu::new(voce("Screensaver"), true);
        for (_, v) in &m.salva_scene {
            let _ = salva_sub.append(v);
        }
        let _ = salva_sub.append(&PredefinedMenuItem::separator());
        let _ = salva_sub.append(&m.salva_prova);
        let _ = salva_sub.append(&m.salvaschermo);
        let _ = menu.append(&salva_sub);
    }
    let _ = menu.append(&PredefinedMenuItem::separator());
    let _ = menu.append(&m.impostazioni);
    let _ = menu.append(&m.foto);
    let _ = menu.append(&m.ricarica);
    let _ = menu.append(&m.esci);
    // le icone colorate delle voci principali (e di due voci di "Sfondo")
    for v in menu.items().iter().chain(&[MenuItemKind::Submenu(m.foto_sub.clone()), MenuItemKind::Icon(m.scene_cartella.clone())]) {
        match v {
            MenuItemKind::Submenu(s) => s.set_icon(icona_voce(&s.text())),
            MenuItemKind::Icon(i) => i.set_icon(icona_voce(&i.text())),
            _ => {}
        }
    }
    m.aggiornamento.set_icon(icona_voce(&m.aggiornamento.text()));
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
