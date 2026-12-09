  var Zoo = window.AsciiZoo, SPECIES = Zoo.SPECIES;
  var root = document.documentElement;
  var wallpaper = root.hasAttribute('data-sfondo');
  var KEY = 'asciizoo.v1';
  var $ = function (id) { return document.getElementById(id); };

  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
  var state = {
    mode: typeof saved.mode === 'string' ? saved.mode : '',
    name: typeof saved.name === 'string' ? saved.name : '',
    auto: !!saved.auto
  };
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* senza memoria va bene lo stesso */ }
  }

  function known(id) { return SPECIES.some(function (s) { return s.id === id; }); }
  function fromHash() { return decodeURIComponent((location.hash || '').replace(/^#/, '')).toLowerCase(); }

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canvas = $('zoo');
  var zoo = new Zoo(canvas, $('glow'), { fps: wallpaper ? 30 : 0, speed: reduced ? 0.4 : 1, clock: wallpaper });

  function fit() {
    var cell = zoo.resize(root.clientWidth, root.clientHeight);
    root.style.setProperty('--cell', cell + 'px');
  }
  fit();
  if (document.fonts && document.fonts.load) {
    // il font è nella pagina e di solito c'è già al primo atlante: lo si rifà solo se mancava
    document.fonts.load('500 12px "IBM Plex Mono"').then(function () { if (!zoo.atlasFont) zoo.buildAtlas(); }, function () {});
  }
  // Il browser può perdere i canvas (la GPU si riavvia, il PC esce dalla sospensione): li
  // ridà vuoti, e si rifà tutto, anche l'atlante. Quando la pagina torna visibile, e
  // dopo una pausa (vedi start), ogni cella si ridisegna comunque
  function ridisegnaOra() { if (!zoo.running) { zoo.render(); zoo.render(); } }
  canvas.addEventListener('contextrestored', function () { zoo.buildAtlas(); zoo.invalidate(); ridisegnaOra(); });
  zoo.over.addEventListener('contextrestored', function () { zoo.ridisegna(); ridisegnaOra(); });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { zoo.ridisegna(); ridisegnaOra(); }
  });
  // Prova del lampo nero (Windows): un diario degli eventi che possono lasciare lo sfondo vuoto
  // per un attimo, con l'ora. L'app, con ASCII_ZOO_LOG=1, lo legge ogni 2 secondi e lo mette nel log
  var diario = [];
  function nota(cosa) {
    var d = new Date(), z = function (n, k) { return String(n).padStart(k || 2, '0'); };
    if (diario.length < 300) diario.push(z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()) + '.' + z(d.getMilliseconds(), 3) + ' ' + cosa);
  }
  window.zooNota = nota;
  window.zooDiario = function () { var d = diario.join('\n'); diario = []; return d; };
  [['canvas', canvas], ['sopra', zoo.over], ['alone', $('glow')]].forEach(function (c) {
    if (!c[1]) return;
    c[1].addEventListener('contextlost', function () { nota(c[0] + ': contextlost (la GPU ha perso il canvas)'); });
    c[1].addEventListener('contextrestored', function () { nota(c[0] + ': contextrestored'); });
  });
  document.addEventListener('visibilitychange', function () { nota('pagina ' + (document.hidden ? 'nascosta' : 'visibile')); });
  window.addEventListener('resize', function () { nota('resize ' + innerWidth + 'x' + innerHeight + ', dpr ' + devicePixelRatio); });
  nota('diario acceso');
  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fit, 120);
  });

  /* ---- animali ---- */
  var nav = $('modes'), hint = $('hint'), buttons = {};
  var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  SPECIES.forEach(function (sp, i) {
    // una linea fra gli animali e i paesaggi
    if (sp.paesaggio && i && !SPECIES[i - 1].paesaggio) {
      var sep = document.createElement('span');
      sep.className = 'sep';
      sep.setAttribute('aria-hidden', 'true');
      nav.appendChild(sep);
    }
    var b = document.createElement('button');
    b.type = 'button';
    b.style.setProperty('--dot', sp.dot);
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-label', sp.label);
    b.title = sp.label + ' (' + (i + 1) + ')';
    var s = document.createElement('span');
    s.textContent = sp.label;
    b.appendChild(s);
    b.addEventListener('click', function () { setMode(sp.id); });
    nav.appendChild(b);
    buttons[sp.id] = b;
  });

  function setMode(id, keepHash) {
    if (!known(id)) return;
    if (!zoo.species || zoo.species.id !== id) sinceSwitch = 0;
    zoo.setMode(id);
    state.mode = id;
    save();
    var sp = zoo.species;
    Object.keys(buttons).forEach(function (k) { buttons[k].setAttribute('aria-pressed', k === id ? 'true' : 'false'); });
    root.style.setProperty('--accent', zoo.colore(sp.cd)); // il pallino, nel colore del tema
    var act = touch ? 'Tocca' : 'Clic';
    var tasti = touch ? '' : 'tasti 1–' + Math.min(9, SPECIES.length) + ': cambia sfondo';
    hint.textContent = sp.paesaggio ? tasti :
      (sp.clicTesto ? act + ': ' + sp.clicTesto : sp.feeds ? act + ': dai da mangiare alle ' + sp.label.toLowerCase() : act + ': si disperdono') +
      (tasti ? ' · ' + tasti : '');
    if (!keepHash && fromHash() !== id) {
      try { location.replace('#' + id); } catch (e) { /* non indispensabile */ }
    }
  }

  var fixed = known(fromHash());
  setMode(fixed ? fromHash() : known(state.mode) ? state.mode : SPECIES[0].id, true);
  window.addEventListener('hashchange', function () {
    var h = fromHash();
    if (known(h) && h !== state.mode) setMode(h, true);
  });

  var clicPagina = true;
  canvas.addEventListener('pointerdown', function (e) {
    if (e.button || !clicPagina) return;
    var r = canvas.getBoundingClientRect();
    zoo.poke(e.clientX - r.left, e.clientY - r.top);
    closePanel();
  });
  // come sfondo niente menu del tasto destro: su Hyprland e sway (modo strato) i clic sul
  // desktop arrivano proprio alla pagina, e WebKit mostrerebbe "Ricarica"
  if (wallpaper) document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* Rotazione: ogni quanti secondi e quali animali (impostabili dal programma).
     Se l'animale mostrato viene tolto dalla rotazione si passa subito al prossimo. */
  var ALL = SPECIES.map(function (s) { return s.id; });
  var rotSec = 120, rotList = ALL.slice(), sinceSwitch = 0;
  // "La tua foto" gira solo quando c'è una foto (se no sarebbe una cornice vuota)
  function conFoto(id) { return id !== 'foto' || !!zoo.fotoImg; }
  function inRotation(id) { return rotList.indexOf(id) >= 0 && conFoto(id); }
  function nextMode() {
    var i = SPECIES.indexOf(zoo.species);
    for (var k = 1; k <= SPECIES.length; k++) {
      var id = SPECIES[(i + k) % SPECIES.length].id;
      if (wallpaper ? inRotation(id) : conFoto(id)) { setMode(id, wallpaper); return; }
    }
  }
  setInterval(function () {
    var on = wallpaper ? !fixed : state.auto;
    if (!on || document.hidden) return;
    sinceSwitch++;
    if (wallpaper && !inRotation(zoo.species.id)) nextMode();
    else if (sinceSwitch >= (wallpaper ? rotSec : 60)) nextMode();
  }, 1000);

  /* Impostazioni dello sfondo, inviate dal programma: zooSetting(nome, valore).
     0 = a rotazione, 1..9 = un solo animale fisso. */
  /* Con il caricatore collegato: koi nello stagno (se l'opzione è attiva). */
  var pref = 0, koiAC = true, charging = false, hashFixed = fixed;
  // "in carica" lo dice il programma, se c'è (sa anche se il PC ha una batteria): da allora
  // la batteria del browser non conta più
  var caricaDalProgramma = false;
  function applyChoice() {
    // la scelta esplicita nel menu vince; le koi in carica valgono solo "a rotazione"
    if (pref > 0 && pref <= SPECIES.length) { fixed = true; setMode(SPECIES[pref - 1].id, true); }
    else if (koiAC && charging) { fixed = true; setMode('koi', true); }
    else fixed = hashFixed;
  }
  function asObject(val) {
    if (typeof val !== 'string') return val || {};
    try { return JSON.parse(val) || {}; } catch (e) { return {}; }
  }
  /* La tua foto (lo sfondo "foto"): dal programma, zooSetting('foto', 'data:image/…'), già
     ridotta (vedi zooFotoRiduci). */
  var fotoUrl = '';
  function impostaFoto(url) {
    if (typeof url !== 'string' || url.indexOf('data:image/') !== 0) url = '';
    if (url === fotoUrl) return;
    fotoUrl = url;
    if (!url) { zoo.setFoto(null); return; }
    var img = new Image();
    img.onload = function () { if (fotoUrl === url) zoo.setFoto(img); };
    img.onerror = function () { if (fotoUrl === url) zoo.setFoto(null); };
    img.src = url;
  }
  // una foto qualsiasi (anche di 12 megapixel) ridotta a 960 pixel sul lato lungo, in JPEG:
  // basta per i caratteri anche su uno schermo 4K. Il browser la gira già come va (EXIF)
  function riduciFoto(url, fatto) {
    var img = new Image();
    img.onload = function () {
      var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, 960 / Math.max(w, h, 1));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      var g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      try { fatto(c.toDataURL('image/jpeg', 0.88)); } catch (e) { fatto('errore: ' + e.message); }
    };
    img.onerror = function () { fatto('errore: formato non riconosciuto'); };
    img.src = url;
  }
  // Dal programma: riduce la foto scelta (un data URL) e mette il risultato in
  // window.zooFotoRidotta ('data:image/jpeg…' o 'errore: …'), che il programma va a leggere
  window.zooFotoRiduci = function (url) {
    window.zooFotoRidotta = '';
    riduciFoto(url, function (r) { window.zooFotoRidotta = r; });
    return 'ok';
  };
  /* Clic sul desktop, passato dal programma (pixel CSS dello schermo). */
  window.zooPoke = function (x, y) { if (isFinite(x) && isFinite(y)) zoo.poke(+x, +y); };
  /* Il puntatore sopra il desktop, dal programma (pixel CSS dello schermo; null = altrove);
     nel browser e su Hyprland o sway (modo strato) arriva direttamente alla pagina. */
  window.zooPuntatore = function (x, y) { zoo.setPuntatore(x === null ? null : +x, y === null ? null : +y); };
  canvas.addEventListener('pointermove', function (e) {
    var r = canvas.getBoundingClientRect();
    zoo.setPuntatore(e.clientX - r.left, e.clientY - r.top);
  });
  canvas.addEventListener('pointerleave', function () { zoo.setPuntatore(null); });

