  /* ------------------------------------------------------------------ */
  /* Orologio (solo nella versione sfondo): sette segmenti fatti con gli  */
  /* stessi caratteri degli animali, data sotto, una lettera per casella. */
  /* ------------------------------------------------------------------ */

  Zoo.prototype.layoutClock = function () {
    if (!this.clockOn) return;
    var cols = this.cols, rows = this.rows, o = this.clockOpz;
    var k = o.dimensione === 'piccolo' ? 0.7 : o.dimensione === 'grande' ? 1.4 : 1;
    var H = clamp(Math.round(0.13 * Math.min(cols, rows) * k), Math.round(11 * k), Math.round(24 * k));
    var pixel = o.stile === 'pixel';
    // a puntini: un numero intero di celle per puntino, almeno 1 (piccolo), 2 (medio) o 3 (grande)
    if (pixel) H = 7 * Math.max(o.dimensione === 'piccolo' ? 1 : o.dimensione === 'grande' ? 3 : 2, Math.round(H / 7));
    var W = pixel ? Math.round(H * 5 / 7) : Math.round(H * 0.56);
    var r = pixel ? H / 7 * 0.5 : Math.max(o.stile === 'sottile' ? 0.6 : 0.9, H * (o.stile === 'sottile' ? 0.05 : o.stile === 'grassetto' ? 0.12 : 0.08));
    var gap = Math.max(2, Math.round(H * 0.2)), cb = Math.max(5, Math.round(H * 0.55)) | 1;
    var dm = Math.max(1, Math.ceil(20 / this.cell * Math.sqrt(k))), dg = Math.max(2, Math.round(H * 0.22));
    // con un altro fuso la riga sotto c'è sempre: almeno la città, se no non si sa che ora è
    var riga = o.data || !!o.fuso;
    var alto = H + (riga ? dg + dm : 0), total = W * 4 + gap * 2 + cb;
    // in alto e in basso non proprio sul bordo: lì ci sono barre, dock e widget
    var f = o.posizione === 'alto' ? 0.14 : o.posizione === 'basso' ? 0.84 : 0.5;
    var x0 = Math.round((cols - total) / 2), y0 = Math.round((rows - alto) * f);
    var xs = [x0, x0 + W + gap, x0 + 2 * W + gap + cb, x0 + 3 * W + 2 * gap + cb];
    this.clock = {
      H: H, W: W, r: r, xs: xs, y0: y0, dm: dm, dateY: y0 + H + dg, pixel: pixel, data: riga,
      colonX: x0 + 2 * W + gap + cb / 2, cx: x0 + total / 2, cy: 0, dateX: 0, box: null,
      seg: xs.map(function (ox) { return segments(ox, y0, W, H, r); })
    };
    if (!this.clockStr) this.readClock();
    this.clockBox();
  };

  // ingombro di orologio + data, in celle
  Zoo.prototype.clockBox = function () {
    var C = this.clock, riga = this.rigaSotto(), n = riga ? riga.length * C.dm : 0;
    C.dateX = Math.round(C.cx - n / 2);
    var b = C.box = {
      x0: Math.min(C.xs[0], C.dateX) - 1, y0: C.y0 - 1,
      x1: Math.max(C.xs[3] + C.W, C.dateX + n) + 1, y1: riga ? C.dateY + C.dm + 1 : C.y0 + C.H + 1
    };
    C.cy = (b.y0 + b.y1) / 2;
  };

  // la riga sotto l'ora: la sveglia che suona, se no la data (o la città), se c'è, con gli auguri
  Zoo.prototype.rigaSotto = function () {
    if (this.svegliaFino) return this.svegliaStr;
    if (!this.clock || !this.clock.data) return '';
    // l'ultimo minuto dell'anno il conto alla rovescia, a Natale e Capodanno gli auguri (feste.js)
    if (!this.festaTesto || !this.clockOpz.data) return this.dateStr;
    return this.festaSolo ? this.festaTesto : this.dateStr + ' · ' + this.festaTesto;
  };

  // La sveglia (dal programma): per `secondi` le cifre lampeggiano, dall'orologio partono onde
  // e gli animali se ne accorgono; sotto l'ora "SVEGLIA 07:30 · testo". Un clic la ferma
  Zoo.prototype.sveglia = function (ora, testo, secondi) {
    this.svegliaFino = Date.now() + 1000 * clamp(+secondi || 60, 5, 600);
    this.svegliaStr = ('SVEGLIA ' + String(ora || '').slice(0, 5) + (testo ? ' · ' + String(testo) : '')).toUpperCase().slice(0, 44);
    this.svegliaOnda = 0;
    if (this.clock) this.clockBox();
    this.overKey = '';
  };
  Zoo.prototype.fermaSveglia = function () {
    if (!this.svegliaFino) return;
    this.svegliaFino = 0;
    if (this.clock) this.clockBox();
    this.overKey = '';
  };
  Zoo.prototype.passoSveglia = function (dt) {
    if (Date.now() >= this.svegliaFino) { this.fermaSveglia(); return; }
    if ((this.svegliaOnda -= dt) > 0) return;
    this.svegliaOnda = 2.4;
    if (this.clock) { this.clockStartle(); return; }
    // senza orologio: le onde dal centro, e gli animali scappano via da lì
    var cx = this.cols / 2, cy = this.rows / 2;
    this.ripple(cx, cy, Math.min(this.cols, this.rows) * 0.45, 1.8, this.species ? this.species.cd : 0);
    this.creatures.forEach(function (c) {
      if (c.dying || c.perched) return;
      c.flee = Math.max(c.flee, 0.5);
      c.fleeTh = Math.atan2(c.y - cy, c.x - cx);
    });
  };

  // legge l'ora (nel fuso dello schermo, se ne ha uno); true se il minuto è cambiato
  Zoo.prototype.readClock = function () {
    var d = this.adesso(), o = this.clockOpz, z = o.fuso ? formatoFuso(o.fuso) : null, giorno = d, hh = d.getHours(), mm = d.getMinutes();
    if (z) {
      var p = {};
      z.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
      hh = +p.hour % 24; mm = +p.minute;
      // il giorno di là, per il nome del giorno e del mese
      giorno = new Date(+p.year, +p.month - 1, +p.day, 12);
    }
    var s = ('0' + hh).slice(-2) + ('0' + mm).slice(-2);
    this.clockMs = d.getMilliseconds();
    if (s === this.clockStr) return false;
    this.clockPrev = this.clockStr || s;
    this.clockStr = s;
    var data = giorno.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase();
    var citta = z ? (o.citta || o.fuso.split('/').pop().replace(/_/g, ' ')).toUpperCase() : '';
    this.dateStr = !citta ? data : o.data ? data + ' · ' + citta : citta;
    return true;
  };

  Zoo.prototype.updateClock = function () {
    if (!this.readClock()) return;
    this.clockT0 = this.t; // le cifre cambiate si ricompongono
    this.clockBox();
    this.clockStartle();
  };

  // Accende o spegne l'orologio al centro. Spento: niente cifre né data, nessuno ci gira
  // intorno o ci si posa, e la scenografia (fiori, canne, sassi, nidi…) può usare il centro.
  Zoo.prototype.setClock = function (on) {
    on = !!on;
    if (on === this.clockOn) return;
    this.clockOn = on;
    this.clockStr = ''; // riacceso dopo ore o giorni: ora e data si rileggono da capo
    this.rifaiOrologio();
  };

  // L'aspetto dell'orologio: { stile, dimensione, posizione, colore, data } (vedi OROLOGIO; quello
  // che manca o non si conosce resta com'era)
  Zoo.prototype.setClockStyle = function (o) {
    o = o || {};
    var opz = this.clockOpz, nuove = {};
    Object.keys(OROLOGIO).forEach(function (k) { nuove[k] = OROLOGIO[k].indexOf(o[k]) >= 0 ? o[k] : opz[k]; });
    nuove.data = o.data === undefined ? opz.data : o.data === true || o.data === 'true';
    // il fuso orario di questo schermo ('' = quello del PC) e la città, scritta sotto l'ora
    var fuso = o.fuso === undefined ? opz.fuso : typeof o.fuso === 'string' && o.fuso && formatoFuso(o.fuso) ? o.fuso : '';
    nuove.fuso = fuso;
    nuove.citta = !fuso ? '' : o.citta === undefined && fuso === opz.fuso ? opz.citta : String(o.citta || '').slice(0, 24);
    if (JSON.stringify(nuove) === JSON.stringify(opz)) return;
    var colore = nuove.colore !== opz.colore;
    // ora e data (e la città) si rileggono da capo
    if (nuove.fuso !== opz.fuso || nuove.citta !== opz.citta || nuove.data !== opz.data) this.clockStr = '';
    this.clockOpz = nuove;
    if (colore) this.buildAtlas(); // un colore che prima non era nell'atlante
    if (this.clockOn) this.rifaiOrologio();
  };

  // il colore delle cifre nella tavolozza
  Zoo.prototype.coloreCifre = function () {
    var c = this.clockOpz.colore;
    return c === 'animale' ? (this.species ? this.species.cd : 2) : CIFRE[c] || 2;
  };

  // l'orologio si rifà da capo (acceso, spento, un altro aspetto): anche la scenografia, che
  // gli lascia il posto, e chi ci era posato
  Zoo.prototype.rifaiOrologio = function () {
    this.clock = null;
    this.clockT0 = -1;
    this.layoutClock();
    this.scn = null; // la scenografia si rifà, con o senza il posto per l'orologio
    this.creatures.forEach(function (c) { c.goal = null; c.spot = null; c.perched = false; });
    this.ridisegna();
    // in pausa non arrivano fotogrammi: senza questo resterebbe l'immagine di prima
    if (!this.running) this.render();
  };

  // intensità di una cella per la cifra ch in posizione k: >0 acceso, -1 segmento spento
  Zoo.prototype.digitV = function (k, ch, px, py) {
    var C = this.clock;
    if (C.pixel) {
      // a puntini: il puntino della griglia 5×7 sotto la cella, acceso o spento
      var pw = C.W / 5, ph = C.H / 7, bx = Math.floor((px - C.xs[k]) / pw), by = Math.floor((py - C.y0) / ph);
      if (bx < 0 || by < 0 || bx > 4 || by > 6) return 0;
      var ddx = (px - C.xs[k]) / pw - bx - 0.5, ddy = (py - C.y0) / ph - by - 0.5, dd = ddx * ddx + ddy * ddy;
      if (dd > 0.2) return 0;
      return (PIXEL[ch] || PIXEL[0])[by].charAt(bx) === '1' ? 0.98 - dd : -1;
    }
    var sg = C.seg[k], lit = DIGITS[ch] || '', r = C.r, dl = 1e9, dg = 1e9;
    for (var s = 0; s < 7; s++) {
      var q = sg[s], d = segD(px, py, q[0], q[1], q[2], q[3]);
      if (lit.indexOf(SEGS.charAt(s)) >= 0) { if (d < dl) dl = d; } else if (d < dg) dg = d;
    }
    if (dl < r) return 0.98 - 0.4 * (dl / r) * (dl / r);
    return dg < r * 0.75 ? -1 : 0;
  };

  Zoo.prototype.drawClock = function () {
    var C = this.clock, H = C.H, W = C.W, i, j, k, cc = this.coloreCifre();
    var p = this.clockT0 < 0 ? 1 : clamp((this.t - this.clockT0) / 0.9, 0, 1);
    // con la sveglia che suona le cifre lampeggiano
    var lampo = this.svegliaFino && Math.floor(Date.now() / 400) % 2 ? 0.3 : 1;
    for (k = 0; k < 4; k++) {
      var nd = +this.clockStr.charAt(k), od = +this.clockPrev.charAt(k), mix = od !== nd && p < 1;
      for (j = C.y0 - 1; j <= C.y0 + H; j++) {
        for (i = C.xs[k] - 1; i <= C.xs[k] + W; i++) {
          var h = mix ? hash2(i * 7 + 3, j * 13 + 5) : 0;
          var v = this.digitV(k, mix && h > p ? od : nd, i + 0.5, j + 0.5);
          if (mix && v > 0 && Math.abs(h - p) < 0.14) v = 0.35 + 0.65 * this.rnd(); // bordo che scintilla
          if (v > 0) this.put(i, j, v, cc, lampo);
          else if (v < 0) this.put(i, j, 0.1, 3, 0.4);
        }
      }
    }
    // i due punti: un battito a ogni secondo, nel colore dell'animale
    var beat = 1 - this.clockMs / 1000, pulse = 0.35 + 0.65 * beat * beat;
    var col = this.species ? this.species.cd : 2, rr = C.r * 1.3, cx = C.colonX;
    for (var n = 0; n < 2; n++) {
      var cy = C.y0 + H * (n ? 0.7 : 0.3);
      for (j = Math.floor(cy - rr); j <= Math.floor(cy + rr); j++) {
        for (i = Math.floor(cx - rr); i <= Math.floor(cx + rr); i++) {
          var dx = i + 0.5 - cx, dy = j + 0.5 - cy, q = (dx * dx + dy * dy) / (rr * rr);
          if (q < 1) this.put(i, j, 0.95 - 0.35 * q, col, pulse);
        }
      }
    }
  };

  /* ---- gli animali e l'orologio ---- */

  // distanza (in celle) dal riquadro dell'orologio e normale verso l'esterno
  var _bd = { d: 0, nx: 0, ny: -1 };
  Zoo.prototype.boxDist = function (x, y) {
    var b = this.clock.box, px = clamp(x, b.x0, b.x1), py = clamp(y, b.y0, b.y1);
    var dx = x - px, dy = y - py, d = Math.sqrt(dx * dx + dy * dy);
    if (d > 1e-6) { _bd.d = d; _bd.nx = dx / d; _bd.ny = dy / d; return _bd; }
    // dentro: si esce dal lato più vicino
    var l = x - b.x0, r = b.x1 - x, t = y - b.y0, u = b.y1 - y, m = Math.min(l, r, t, u);
    _bd.d = -m;
    _bd.nx = m === l ? -1 : m === r ? 1 : 0;
    _bd.ny = _bd.nx ? 0 : m === t ? -1 : 1;
    return _bd;
  };

  // Cambia il minuto: un'onda parte dall'orologio, chi è posato riparte,
  // chi è vicino si spaventa (le koi scattano, le rane saltano via).
  Zoo.prototype.clockStartle = function () {
    var C = this.clock, b = C.box, self = this, reach = C.H * 1.5;
    this.ripple(C.cx, C.cy, (b.x1 - b.x0) * 0.62, 1.6, this.species ? this.species.cd : 0);
    this.creatures.forEach(function (c) {
      if (c.dying) return;
      var bd = self.boxDist(c.x, c.y);
      // chi è sull'orologio riparte sempre; chi è su un fiore o un nido solo se è vicino
      if (c.goal) { if (!c.spot || bd.d <= reach) self.unperch(c); return; }
      if (bd.d > reach) return;
      c.fleeTh = Math.atan2(bd.ny, bd.nx) + (self.rnd() - 0.5) * 0.6;
      c.flee = 0.5 + 0.6 * (1 - Math.max(0, bd.d) / reach);
      self.scare(c);
    });
  };

