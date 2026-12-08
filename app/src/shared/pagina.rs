//! La pagina dello sfondo nella WebView: le regole (CSP, navigazione) e gli script per le impostazioni.

use super::*;

pub const JS_STOP: &str = "window.asciiZoo && window.asciiZoo.stop()";
pub const JS_START: &str = "window.asciiZoo && window.asciiZoo.start()";

/// Regole per la pagina dentro l'app: niente rete e niente moduli verso fuori. Le scene
/// dell'utente sono codice scritto da altri e la pagina conosce la nota e le statistiche
/// del PC: così non possono mandarle da nessuna parte. Tutto quello che serve allo
/// sfondo (caratteri, atlante) è già nella pagina o fatto al volo (data:, blob:).
pub(super) const CSP: &str = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; \
                   img-src data: blob:; font-src data:; connect-src 'none'; media-src 'none'; \
                   frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'";

/// lo sfondo con le regole qui sopra e, prima del motore, le scene dell'utente
pub(super) fn html_app() -> &'static str {
    static PAGINA: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    PAGINA.get_or_init(|| {
        let meta = format!("<meta charset=\"utf-8\">\n<meta http-equiv=\"Content-Security-Policy\" content=\"{CSP}\">");
        let mut html = HTML.replacen("<meta charset=\"utf-8\">", &meta, 1);
        let scene = crate::scene::script();
        if let Some(i) = html.find("<script>") {
            html.insert_str(i, &scene);
        }
        html
    })
}

/// risposta della pagina: la richiesta del protocollo "zoo" restituisce sempre lo sfondo
pub fn pagina() -> wry::http::Response<std::borrow::Cow<'static, [u8]>> {
    wry::http::Response::builder()
        .header("Content-Type", "text/html; charset=utf-8")
        .header("Content-Security-Policy", CSP)
        .body(std::borrow::Cow::Borrowed(html_app().as_bytes()))
        .unwrap()
}

/// la WebView resta sulla pagina dello sfondo: nessun link o script la porta altrove
pub fn navigazione_permessa(url: String) -> bool {
    url.starts_with(URL) || url.starts_with("zoo://")
}

/// `in_carica`: alimentatore collegato E c'è una batteria (un PC fisso non è mai "in carica",
/// se no con "Koi nello stagno in carica" le koi non lascerebbero mai il posto alla rotazione)
pub fn js_in_carica(in_carica: bool) -> String {
    format!("window.zooSetting && zooSetting('inCarica', {in_carica})")
}

/// valori di CPU, RAM e batteria per il widget "pc" e delle statistiche per nerd
pub fn js_statistiche(v: &serde_json::Value) -> String {
    format!("window.zooSetting && zooSetting('statistiche', {v})")
}
