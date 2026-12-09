  function Zoo(canvas, glow, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.glow = glow || null;
    this.gctx = glow ? glow.getContext('2d') : null;
    this.font = opts.font || '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
    this.speed = opts.speed == null ? 1 : opts.speed;
    this.fps = opts.fps || 0;
    this.vsync = false; // vedi _loop
    this.creatures = [];
    this.food = [];
    this.ripples = [];
    this.species = null;
    this.t = 0;
    this.frameNo = 0;
    this.last = 0;
    this.out = { v: 0, c: 0 };
    this.rgb = PALETTE.map(hexRgb);
    this.grgb = this.rgb.map(satura);
    this.chiaro = false;
    this.tc = TEMI.scuro;
    this.neveOpz = true; // la neve delle feste (vedi neveFeste): accesa anche nel browser
    this.neveA = 0;
    this._seed = (Date.now() ^ 0x9e3779b9) >>> 0;
    this.running = false;
    this._tick = this._tick.bind(this);
    this._loop = this._loop.bind(this);
    this._timer = 0;
    // terzo strato sopra la griglia: data e nomi, ridisegnati solo quando cambiano
    var ov = document.createElement('canvas');
    ov.setAttribute('aria-hidden', 'true');
    ov.style.pointerEvents = 'none';
    if (canvas.parentNode) canvas.parentNode.insertBefore(ov, canvas.nextSibling);
    this.over = ov;
    this.octx = ov.getContext('2d');
    this.overKey = '';
    this.overRects = [];
    this.names = { koi: 'KARPISA' };
    this.named = null;
    this.clockOn = !!opts.clock;
    this.clockOpz = { stile: 'segmenti', dimensione: 'medio', posizione: 'centro', colore: 'bianco', data: true, fuso: '', citta: '' };
    // la sveglia che suona: fino a quando (Date.now(), 0 = niente) e cosa c'è scritto sotto l'ora
    this.svegliaFino = 0;
    this.svegliaStr = '';
    this.svegliaOnda = 0;
    this.clock = null;
    this.clockStr = '';
    this.clockPrev = '';
    this.dateStr = '';
    this.clockT0 = -1;
    this.clockMs = 0;
    this.resize();
  }

  Zoo.SPECIES = SPECIES;
  Zoo.TEMPI = TEMPI;

  Zoo.prototype.rnd = function () {
    // mulberry32
    var t = (this._seed += 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  Zoo.prototype.resize = function (w, h) {
    w = w || global.innerWidth || 1280;
    h = h || global.innerHeight || 720;
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var cell = clamp(Math.round(w / 128), 8, 14);
    var tile = Math.max(6, Math.round(cell * dpr));
    var oldCols = this.cols, oldRows = this.rows;
    this.cell = tile / dpr;
    this.tile = tile;
    this.cols = Math.ceil(w / this.cell);
    this.rows = Math.ceil(h / this.cell);
    if (global.zooNota) global.zooNota('resize del motore: ' + w + 'x' + h + ', canvas svuotato');
    this.canvas.width = this.cols * tile;
    this.canvas.height = this.rows * tile;
    this.canvas.style.width = this.cols * this.cell + 'px';
    this.canvas.style.height = this.rows * this.cell + 'px';
    this.over.width = this.canvas.width;
    this.over.height = this.canvas.height;
    this.over.style.width = this.canvas.style.width;
    this.over.style.height = this.canvas.style.height;
    var n = this.cols * this.rows;
    this.bv = new Float32Array(n);
    this.ba = new Float32Array(n);
    this.bw = new Float32Array(n);
    // l'indice del colore nella tavolozza: più di 256 colori (tutte le specie e i paesaggi)
    this.bc = new Uint16Array(n);
    this.stamp = new Int32Array(n).fill(-1);
    this.touched = new Int32Array(n);
    this.nt = 0;
    // cosa mostra adesso ogni cella del canvas (-1 = niente) e quali sono accese
    this.shown = new Int32Array(n).fill(-1);
    this.shownList = new Int32Array(n);
    this.ns = 0;
    this.overKey = '';
    this.overRects = [];
    this.pokeR = Math.max(this.cols, this.rows) * 0.45;
    this.layoutClock();
    if (this.glow) {
      this.glow.width = this.cols;
      this.glow.height = this.rows;
      // grande una cella per pixel e ingrandito con transform (vedi #glow nel CSS)
      this.glow.style.width = this.cols + 'px';
      this.glow.style.height = this.rows + 'px';
      this.glow.style.transformOrigin = '0 0';
      this.glow.style.transform = 'scale(' + this.cell + ')';
      this.gimg = this.gctx.createImageData(this.cols, this.rows);
    }
    this.buildAtlas();
    if (oldCols && this.creatures.length) {
      var sx = this.cols / oldCols, sy = this.rows / oldRows;
      // l'orologio si è spostato: chi era posato o in arrivo riparte
      this.creatures.forEach(function (c) { c.x *= sx; c.y *= sy; c.goal = null; c.spot = null; c.perched = false; });
      this.food.length = 0;
      this.ripples.length = 0;
      this.populate(true);
    }
    return this.cell;
  };

  // L'atlante dei caratteri (un riquadro per colore, carattere e intensità) va rifatto: lo si
  // rifà una volta sola, al prossimo fotogramma, anche se lo si chiede più volte (all'avvio lo
  // chiedevano la misura della finestra, il font, il tema: quattro atlanti, quasi un secondo)
  Zoo.prototype.buildAtlas = function () {
    this.atlasSporco = true;
  };

  // I colori che servono adesso: quelli comuni (onda, cibo, cifre, segmenti spenti) e quelli
  // di ogni specie che si vede (l'animale di adesso, quello che sta sparendo, la scenografia
  // che sfuma). I colori di una specie vanno da c0 a cd, il pallino, uno dopo l'altro.
  Zoo.prototype.coloriInUso = function () {
    var usa = new Uint8Array(PALETTE.length), specie = [this.species, this.sceneSp], i, k;
    for (i = 0; i < 5; i++) usa[i] = 1;
    for (i = 0; i < this.creatures.length; i++) specie.push(this.creatures[i].kind);
    if (this.sceneSp && this.sceneSp.ospiti) this.sceneSp.ospiti.forEach(function (id) { specie.push(byId(id)); });
    for (k = 0; k < specie.length; k++) {
      var sp = specie[k];
      if (!sp || usa[sp.cd]) continue;
      for (i = sp.c0; i <= sp.cd; i++) usa[i] = 1;
    }
    // il colore delle cifre, dopo le specie: con "Come l'animale" è il pallino della specie, e
    // segnato prima avrebbe fatto saltare tutti i suoi colori (vedi usa[sp.cd] qui sopra)
    usa[this.coloreCifre()] = 1;
    return usa;
  };

  // L'atlante con solo i colori in uso (this.riga: colore della tavolozza → riga dell'atlante,
  // -1 se non c'è): una quarantina di righe invece di tutte le specie (più di 200), sei volte
  // più veloce da fare e da copiare. Cambiando sfondo si rifà con quelle del nuovo.
  Zoo.prototype.faiAtlante = function () {
    var t0 = ora(), tile = this.tile, usa = this.coloriInUso(), n = 0, ci;
    var riga = this.riga && this.riga.length === PALETTE.length ? this.riga : (this.riga = new Int16Array(PALETTE.length));
    for (ci = 0; ci < PALETTE.length; ci++) riga[ci] = usa[ci] ? n++ : -1;
    var a = document.createElement('canvas');
    a.width = LEVELS * 2 * tile;
    a.height = n * tile;
    var g = a.getContext('2d');
    var gap = Math.max(1, Math.round(tile * 0.07));
    g.font = '500 ' + Math.round(tile * 0.95) + 'px ' + this.font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // scuro: carattere più chiaro del suo riquadro; chiaro: carattere più scuro, riquadro più leggero
    var to = this.chiaro ? 16 : 255, mix = this.chiaro ? 0.32 : 0.34, tf = this.chiaro ? 0.5 : 1;
    for (ci = 0; ci < PALETTE.length; ci++) {
      if (riga[ci] < 0) continue;
      var rgb = this.rgb[ci];
      var bright = 'rgb(' + Math.round(lerp(rgb[0], to, mix)) + ',' +
        Math.round(lerp(rgb[1], to, mix)) + ',' + Math.round(lerp(rgb[2], to, mix)) + ')';
      for (var r = 0; r < 2; r++) {
        var ramp = r ? RAMP_B : RAMP_A;
        for (var l = 0; l < LEVELS; l++) {
          var x = (r * LEVELS + l) * tile, y = riga[ci] * tile;
          var fill = (0.07 + 0.68 * Math.pow(l / (LEVELS - 1), 1.4)) * tf;
          g.fillStyle = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + fill.toFixed(3) + ')';
          g.fillRect(x + gap, y + gap, tile - gap * 2, tile - gap * 2);
          g.fillStyle = bright;
          g.fillText(ramp.charAt(l), x + tile / 2, y + tile / 2 + tile * 0.03);
        }
      }
    }
    this.atlas = a;
    this.atlasSporco = false;
    // fatto con il font vero? (se no, quando arriva l'atlante si rifà: vedi la pagina)
    this.atlasFont = !!(document.fonts && document.fonts.check && document.fonts.check(g.font));
    // Per disegnare si usa una copia dell'atlante come immagine (un PNG decodificato), non il
    // canvas: in WebKitGTK disegnare da un canvas accelerato crea, aspetta e distrugge un
    // fence della GPU a ogni drawImage (un migliaio a fotogramma, circa un quarto della CPU
    // della pagina), un'immagine va sulla GPU una volta sola. Finché non è pronta si usa il
    // canvas. MAI un canvas con willReadFrequently al suo posto: WebKitGTK ricaricherebbe
    // l'atlante intero sulla GPU a ogni drawImage (gigabyte di memoria in pochi secondi).
    var self = this, img = new Image();
    img.onload = function () {
      if (self.atlas !== a) return; // nel frattempo l'atlante è stato rifatto
      self.atlas = img;
      self.ridisegna();
      // in pausa non arrivano fotogrammi: si ridisegna subito (vedi setTema)
      if (!self.running) { self.render(); self.render(); }
    };
    img.src = a.toDataURL('image/png');
    this.invalidate(); // caratteri nuovi (es. il font è arrivato): si ridisegna tutto
    TEMPI.atlanti++; TEMPI.atlante_ms += Math.round(ora() - t0); TEMPI.righe = n;
    if (global.zooNota) global.zooNota('atlante rifatto: ' + n + ' righe, ' + Math.round(ora() - t0) + ' ms');
  };

  // Tema chiaro o scuro: i colori sono "cotti" nell'atlante dei caratteri, che si rifà.
  // La tavolozza chiara si calcola la prima volta, quando tutte le specie ci sono già.
  Zoo.prototype.setTema = function (chiaro) {
    chiaro = !!chiaro;
    if (chiaro === this.chiaro) return;
    this.chiaro = chiaro;
    this.tc = chiaro ? TEMI.chiaro : TEMI.scuro;
    if (chiaro && !this.rgbChiaro) this.rgbChiaro = PALETTE.map(function (h) { return inChiaro(hexRgb(h)); });
    this.rgb = chiaro ? this.rgbChiaro : PALETTE.map(hexRgb);
    this.grgb = this.rgb.map(satura);
    this.buildAtlas();
    // in pausa non arrivano fotogrammi: si ridisegna subito (due volte: il bagliore si
    // aggiorna un fotogramma sì e uno no)
    if (!this.running) { this.render(); this.render(); }
  };

  // colore della tavolozza nel tema attuale, es. per il pallino di una specie
  Zoo.prototype.colore = function (ci) { return rgbHex(this.rgb[ci]); };

  // Colori di uno sfondo cambiati mentre gira (La tua foto: i 16 colori presi dalla foto), e
  // il colore del pallino. Cambiano la tavolozza e i colori già pronti per i due temi; poi
  // l'atlante si rifà, come cambiando tema.
  Zoo.prototype.ricolora = function (sp, colori, puntino) {
    var self = this, cambiati = 0;
    function metti(i, h) {
      if (!COLORE.test(h) || PALETTE[i] === h) return;
      PALETTE[i] = h;
      if (self.rgbChiaro) self.rgbChiaro[i] = inChiaro(hexRgb(h));
      if (self.rgb) {
        if (self.rgb !== self.rgbChiaro) self.rgb[i] = hexRgb(h);
        if (self.grgb) self.grgb[i] = satura(self.rgb[i]);
      }
      cambiati++;
    }
    (colori || []).slice(0, sp.pal.length).forEach(function (h, k) {
      metti(sp.c0 + k, h);
      if (COLORE.test(h)) sp.pal[k] = h;
    });
    if (puntino) { metti(sp.cd, puntino); if (COLORE.test(puntino)) sp.dot = puntino; }
    if (cambiati) this.buildAtlas();
  };

  // La tua foto: l'immagine già caricata che lo sfondo "foto" disegna in caratteri (null =
  // nessuna). La scena si rifà con la foto nuova.
  Zoo.prototype.setFoto = function (img) {
    this.fotoImg = img || null;
    if (this.scn) delete this.scn.foto;
  };

  // Il puntatore sopra il desktop (pixel CSS dello schermo; null = non c'è, è su una finestra):
  // gli animali se ne accorgono (vedi attenzione). Spento con setPuntatoreOn(false)
  Zoo.prototype.setPuntatore = function (x, y) {
    if (x === null || x === undefined || !isFinite(x) || !isFinite(y) || this.puntOn === false) { this.punt = null; return; }
    var nx = x / this.cell, ny = y / this.cell, p = this.punt;
    // fermo non conta: interessa il puntatore che si muove (vedi attenzione)
    if (p && Math.abs(p.x - nx) < 0.3 && Math.abs(p.y - ny) < 0.3) return;
    this.punt = { x: nx, y: ny, t: this.t };
    this.mosse = (this.mosse || 0) + 1; // per il log del programma
  };
  Zoo.prototype.setPuntatoreOn = function (on) {
    this.puntOn = !!on;
    if (!on) this.punt = null;
  };

  // Come reagisce ogni animale al puntatore che si muove lì vicino: chi lo segue senza finirci
  // sopra (i gatti come il puntino di un laser), chi scappa. Chi è posato, scappa già o sta
  // sparendo lo lascia stare; un puntatore fermo da 4 secondi non interessa più.
  var PUNTATORE = {
    farfalle: 'segue', libellule: 'segue', api: 'segue', meduse: 'segue', koi: 'segue', anatre: 'segue', cani: 'segue',
    gatti: 'segue', uccellini: 'scappa', rane: 'scappa', granchi: 'scappa', aironi: 'scappa', topi: 'scappa', cavalli: 'scappa'
  };
  Zoo.prototype.attenzione = function (c, dt) {
    var p = this.punt, modo = PUNTATORE[c.kind.base];
    if (!modo || c.perched || c.dying || c.flee > 0.3 || this.t - p.t > 4) return;
    var dx = p.x - c.x, dy = p.y - c.y, d = Math.sqrt(dx * dx + dy * dy), R = Math.max(14, c.S * 6);
    var verso = Math.atan2(dy, dx);
    if (modo === 'scappa') {
      if (d < R * 0.6) { c.flee = Math.max(c.flee, 0.5); c.fleeTh = verso + Math.PI; }
    } else if (d < R && d > c.S * 1.5) steer(c, verso, 2.5, dt);
  };

  // L'ora per i paesaggi che la seguono (Giorno e notte): quella vera, oppure per le prove e
  // l'anteprima un'ora fissa di oggi ("06:30") o un giorno intero ogni due minuti ("veloce").
  // Con un posto scelto (setPosto) l'ora fissa è quella del posto, solare vera (le 12 = il sole
  // al punto più alto lì: con l'equazione del tempo, come in sole() di Giorno e notte); se no
  // quella del PC
  Zoo.prototype.oraCielo = function () {
    var f = this.oraFinta, d = new Date();
    if (f === 'veloce') return new Date(d.getTime() + (d.getTime() % 120000) * 719);
    var m = /^(\d{1,2}):(\d{2})$/.exec(f || '');
    if (m && this.postoScelto) {
      var oggi = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
      var B = TAU / 365 * ((oggi - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000 - 81);
      var eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
      // 4 minuti per grado di longitudine, meno l'equazione del tempo
      var minuti = (+m[1]) * 60 + (+m[2]) - this.postoScelto[1] * 4 - eot;
      return new Date(oggi + minuti * 60000);
    }
    if (m) d.setHours(+m[1], +m[2], 0, 0);
    return d;
  };

  // Dove sei, per il sole e la luna (Giorno e notte, Città di notte): [latitudine, longitudine]
  // scelti nell'app, o null = dal fuso orario del PC (vedi posto() di Giorno e notte)
  Zoo.prototype.setPosto = function (p) {
    var ok = Array.isArray(p) && p.length === 2 && isFinite(p[0]) && isFinite(p[1]) &&
      Math.abs(+p[0]) <= 90 && Math.abs(+p[1]) <= 180;
    this.postoScelto = ok ? [+p[0], +p[1]] : null;
  };

  // dimentica cosa c'è sul canvas: al prossimo fotogramma si ridisegna tutto
  Zoo.prototype.invalidate = function () {
    if (!this.shown) return;
    if (global.zooNota) global.zooNota('invalidate (canvas svuotato)');
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.shown.fill(-1);
    this.ns = 0;
    this.overKey = '';
  };

  // Ogni cella si ridisegna al prossimo fotogramma, sopra quello che c'è: a differenza di
  // invalidate il canvas non resta vuoto fino ad allora (il browser lo mostrerebbe: un lampo
  // nero). Serve anche quando il browser ha perso un pezzo del canvas senza dirlo: si
  // ridisegnano solo le celle cambiate, e quelle ferme (La tua foto è quasi tutta ferma)
  // resterebbero buchi neri. Lo si fa alla ripresa, quando la pagina torna visibile e ogni minuto
  Zoo.prototype.ridisegna = function () {
    if (!this.shown) return;
    this.shown.fill(-2); // né spenta (-1) né una cella vera: si ridisegna, o si cancella
    this.overKey = '';
  };

  Zoo.prototype.target = function (sp) {
    return clamp(Math.round(this.cols * this.rows / sp.dens), sp.min, sp.max);
  };

  Zoo.prototype.make = function (sp, delay) {
    var u = Math.pow(this.rnd(), 1.7);
    var c = {
      kind: sp, seed: this.rnd(), z: 0.3 + 0.7 * u, S: lerp(sp.smin, sp.smax, u),
      x: this.rnd() * this.cols, y: this.rnd() * this.rows,
      th: 0, sp: 0, ph: this.rnd() * TAU, a: -delay, dying: false,
      flee: 0, fleeTh: 0, mt: 0,
      goal: null, spot: null, perched: false, cool: this.rnd() * 8, gtime: 0, ptime: 0
    };
    // non nasce sopra l'orologio
    for (var n = 0; this.clock && n < 12 && this.boxDist(c.x, c.y).d < c.S * 0.6; n++) {
      c.x = this.rnd() * this.cols; c.y = this.rnd() * this.rows;
    }
    c.bright = 0.42 + 0.58 * c.z;
    sp.spawn(c, this);
    return c;
  };

  // porta il numero di animali vivi al valore giusto per lo schermo
  Zoo.prototype.populate = function (quick) {
    var sp = this.species;
    if (!sp) return;
    var alive = this.creatures.filter(function (c) { return c.kind === sp && !c.dying; });
    var want = this.target(sp), i;
    for (i = alive.length; i < want; i++) this.creatures.push(this.make(sp, quick ? 0 : 0.25 + this.rnd() * 0.5));
    for (i = want; i < alive.length; i++) alive[i].dying = true;
    this.creatures.sort(function (a, b) { return a.z - b.z; });
  };

  Zoo.prototype.setMode = function (id) {
    var sp = null;
    for (var i = 0; i < SPECIES.length; i++) if (SPECIES[i].id === id) sp = SPECIES[i];
    if (!sp || sp === this.species) return !!sp;
    this.creatures.forEach(function (c) { c.dying = true; });
    this.food.forEach(function (f) { f.life = Math.min(f.life, f.age + 0.4); });
    this.species = sp;
    if (global.zooNota) global.zooNota('sfondo: ' + id);
    this.populate(false);
    return true;
  };

  // All'avvio: niente dissolvenza (animali e scenografia ci mettono più di un secondo a
  // comparire), il primo sfondo è già tutto lì. Chi era già sparito o stava sparendo (un
  // altro sfondo scelto prima di partire) se ne va subito.
  Zoo.prototype.subito = function () {
    this.creatures = this.creatures.filter(function (c) { return !c.dying; });
    this.creatures.forEach(function (c) { c.a = 1; });
    this.sceneSp = this.species && this.species.under ? this.species : null;
    this.sceneA = this.sceneSp ? 1 : 0;
    this.neveA = this.neveVuole() ? 1 : 0;
  };

