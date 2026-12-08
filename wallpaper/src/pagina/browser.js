  /* ---- saluto ---- */
  var greeting = $('greeting'), clock = $('clock');
  function tick() {
    var d = new Date(), h = d.getHours();
    var late = h < 5 || h >= 23;
    var g = late ? 'Ancora in piedi' : h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
    greeting.textContent = g + (state.name ? ', ' + state.name : '') + (late ? '?' : '');
    clock.textContent =
      d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '') +
      ' · ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  }
  tick();
  setInterval(tick, 15000);

  /* ---- ricerca ---- */
  var form = $('search'), input = $('q'), link = $('search-link');
  var framed = true;
  try { framed = window.top !== window.self; } catch (e) { framed = true; }

  function go(url, label) {
    if (framed) {
      // dentro una pagina incorporata non si può navigare: si offre il link
      link.href = url;
      link.textContent = label + ' ↗';
      link.hidden = false;
      link.focus();
    } else {
      location.assign(url);
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (!q) return;
    if (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/i.test(q)) {
      go(/^https?:\/\//i.test(q) ? q : 'https://' + q, 'Apri ' + q);
      return;
    }
    var api = typeof browser !== 'undefined' && browser.search ? browser.search : null;
    if (api) {
      // nell'estensione: motore di ricerca predefinito di Firefox
      if (api.query) api.query({ text: q, disposition: 'CURRENT_TAB' });
      else api.search({ query: q });
      return;
    }
    go('https://duckduckgo.com/?q=' + encodeURIComponent(q), 'Cerca «' + q + '» su DuckDuckGo');
  });
  input.addEventListener('input', function () { link.hidden = true; });

  /* ---- impostazioni ---- */
  var ui = $('ui'), panel = $('panel'), gear = $('gear');
  var nameInput = $('name'), autoInput = $('auto');
  nameInput.value = state.name;
  autoInput.checked = state.auto;

  function closePanel() {
    if (!panel) return; // versione sfondo: nessun pannello
    panel.hidden = true;
    gear.setAttribute('aria-expanded', 'false');
  }
  function setBare(on) {
    ui.classList.toggle('bare', on);
    gear.setAttribute('aria-label', on ? "Mostra l'interfaccia" : 'Impostazioni');
    gear.title = on ? "Mostra l'interfaccia (H)" : 'Impostazioni';
    if (on) closePanel();
  }
  setBare(false);

  gear.addEventListener('click', function () {
    if (ui.classList.contains('bare')) { setBare(false); return; }
    panel.hidden = !panel.hidden;
    gear.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
    if (!panel.hidden) nameInput.focus();
  });
  nameInput.addEventListener('input', function () {
    state.name = nameInput.value.trim();
    save();
    tick();
  });
  autoInput.addEventListener('change', function () {
    state.auto = autoInput.checked;
    save();
  });
  $('hide').addEventListener('click', function () { setBare(true); });
  $('foto').addEventListener('click', function () { closePanel(); scaricaFoto(); });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closePanel();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      return;
    }
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.length === 1 && e.key >= '1' && e.key <= '9' && +e.key <= SPECIES.length) {
      setMode(SPECIES[+e.key - 1].id);
    } else if (e.key === 'h' || e.key === 'H') {
      setBare(!ui.classList.contains('bare'));
    } else if (e.key === '/') {
      e.preventDefault();
      setBare(false);
      input.focus();
    }
  });
