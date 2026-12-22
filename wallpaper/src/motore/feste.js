  /* Le feste, oltre alla neve (neve.js): dall'8 dicembre al 6 gennaio le luci sugli abeti di
     Inverno e in Città di notte; dalle 17 della vigilia a tutto Natale ogni pochi minuti passa
     la slitta di Babbo Natale, dalle 17 del 5 gennaio a tutto il 6 la Befana; l'ultimo minuto
     dell'anno il conto alla rovescia sotto l'ora, poi un quarto d'ora di fuochi d'artificio.
     Vale la data dello schermo: con un altro fuso orario Capodanno arriva quando arriva là.
     Si spengono con la neve ("Neve e feste"). Per le prove: index.html?data=2026-12-31T23:59:30 */

  // l'ora di adesso; per le prove spostata di `scarto` millisecondi (?data=…)
  Zoo.prototype.adesso = function () { return new Date(Date.now() + (this.scarto || 0)); };

  // i disegni: una lettera per cella, il colore in FESTE. Guardano a destra
  var RENNA = [
    ['.....m.m', '......mm', '......mmr', '.mmmmmm..', '..mmmmm..', '..m...m..', '.m.....m.'],
    ['.....m.m', '......mm', '......mmr', '.mmmmmm..', '..mmmmm..', '...m.m...', '...m.m...']
  ];
  var SLITTA = [
    '.......rrr....',
    '......wrrrr...',
    '.oo.....pp....',
    'oooo....ww....',
    'ovvo...rrrr...',
    'rooo..rrrrwpoo',
    'rrrrrrrrrrrr.r',
    '.rrrrrrrrrrrrr',
    '..rrrrrrrrrrr.',
    '...o......o..o',
    '.oooooooooooo.'
  ];
  var BEFANA = [
    '.........vvv.....',
    '........vvvvv....',
    '........vpppp....',
    '.oo.....rrpp.....',
    'oooo...rrrrr.....',
    'ommo..vvvvvppp...',
    'ooo...vvvvvv.....',
    'g.g..vvvvvvvv....',
    'ggggmmmmmmmmmmmmm',
    'ggg....vv..mm....',
    'g.g..............'
  ];
  // dove passerebbero in casa o sott'acqua
  var SENZA_SLITTA = { meduse: 1, gatti: 1, topi: 1 };

  // Che festa è alla data d: { luci, passa: 'slitta' | 'befana' | '', conto: secondi all'anno
  // nuovo (0 = niente), fuochi: quanti al secondo, augurio }
  function festaDi(d) {
    var g = (d.getMonth() + 1) * 100 + d.getDate(), h = d.getHours(), m = d.getMinutes();
    var f = { luci: g >= 1208 || g <= 106, passa: '', conto: 0, fuochi: 0, augurio: '' };
    if ((g === 1224 && h >= 17) || g === 1225) f.passa = 'slitta';
    if ((g === 105 && h >= 17) || g === 106) f.passa = 'befana';
    if (g === 1225) f.augurio = 'BUON NATALE';
    if (g === 101) f.augurio = 'BUON ANNO';
    if (g === 1231 && h === 23 && m === 59) f.conto = 60 - d.getSeconds();
    if (g === 101 && h === 0 && m < 15) f.fuochi = m < 2 ? 1.8 : m < 10 ? 0.7 : 0.25;
    return f;
  }
  // la data di questo schermo: quella del suo fuso orario, se ne ha uno
  Zoo.prototype.dataSchermo = function () {
    var d = this.adesso(), z = this.clockOpz.fuso ? formatoFuso(this.clockOpz.fuso) : null, p = {};
    if (!z) return d;
    z.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
    return new Date(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, d.getSeconds());
  };
  // le luci delle feste: i loro colori nella tavolozza (assoluti), o null se non è il momento
  Zoo.prototype.luci = function () { return this.festa && this.festa.luci ? LUCI : null; };

  // la festa di adesso, riletta quando cambia il secondo
  Zoo.prototype.leggiFesta = function () {
    var sec = Math.floor(this.adesso().getTime() / 1000);
    if (sec === this.festaSec && this.neveOpz === this.festaOpz) return;
    this.festaSec = sec;
    this.festaOpz = this.neveOpz;
    var f = this.neveOpz ? festaDi(this.dataSchermo()) : null, testo = '', anno;
    if (f && this.neveOpz === 'sempre') f.luci = true;
    this.festa = f;
    if (f && f.conto) {
      anno = this.dataSchermo().getFullYear() + 1;
      testo = f.conto + (f.conto === 1 ? ' SECONDO AL ' : ' SECONDI AL ') + anno;
    } else if (f) testo = f.augurio;
    if (testo !== (this.festaTesto || '')) {
      this.festaTesto = testo;
      this.festaSolo = !!(f && f.conto); // il conto prende il posto della data, l'augurio la segue
      if (this.clock) this.clockBox();
    }
  };

  Zoo.prototype.passoFeste = function (dt) {
    this.leggiFesta();
    var f = this.festa, sp = this.species, k;
    // chi passa in cielo: la prima volta dopo qualche secondo, poi ogni 2-5 minuti
    var chi = f && sp && !SENZA_SLITTA[sp.base || sp.id] ? f.passa : '';
    if (this.passa) {
      var p = this.passa;
      p.x += p.v * dt;
      p.eta += dt;
      if (p.v > 0 ? p.x > this.cols + 2 : p.x + p.largo < -2) this.passa = null;
    } else if (!chi) this.passaTra = 6;
    else if ((this.passaTra = (this.passaTra === undefined ? 6 : this.passaTra) - dt) <= 0) {
      var destra = this.rnd() < 0.5, largo = chi === 'slitta' ? 52 : 17;
      // in alto; se l'orologio è lì, dietro le cifre (put scarta quello che è meno acceso)
      this.passa = { chi: chi, largo: largo, x: destra ? -largo : this.cols, v: (destra ? 1 : -1) * (11 + 4 * this.rnd()),
                     y: Math.round(this.rows * (0.07 + 0.1 * this.rnd())), eta: 0, f: this.rnd() * TAU };
      this.passaTra = 120 + 180 * this.rnd();
    }
    // i fuochi d'artificio: un razzo che sale, poi le scintille
    var fu = this.fuochi || (this.fuochi = []);
    if (f && f.fuochi && fu.length < 9 && this.rnd() < f.fuochi * dt) {
      fu.push({ x: this.cols * (0.06 + 0.88 * this.rnd()), y: this.rows * (0.1 + 0.3 * this.rnd()), eta: -0.9,
                r: 7 + 7 * this.rnd(), c: Math.floor(this.rnd() * 6), c2: Math.floor(this.rnd() * 6), seme: Math.floor(this.rnd() * 1000) });
    }
    for (k = fu.length - 1; k >= 0; k--) if ((fu[k].eta += dt) > 2.4) fu.splice(k, 1);
  };

  // un disegno in (x, y); v < 0 = verso sinistra, specchiato
  Zoo.prototype.timbro = function (righe, x, y, largo, v) {
    for (var j = 0; j < righe.length; j++) {
      for (var i = 0; i < righe[j].length; i++) {
        var c = FESTE[righe[j].charAt(i)];
        if (c) this.put(Math.floor(v > 0 ? x + i : x + largo - 1 - i), y + j, 0.8 + 0.1 * hash2(i, j), c, 1);
      }
    }
  };
  Zoo.prototype.disegnaPassa = function () {
    var p = this.passa, k, verso = p.v > 0 ? 1 : -1, self = this;
    // la x di un pezzo che comincia a `da` celle dalla coda ed è largo `l`
    var dove = function (da, l) { return p.v > 0 ? p.x + da : p.x + p.largo - da - l; };
    var su = function (da) { return Math.round(p.y + 1.6 * Math.sin(p.eta * 1.5 + p.f - da * 0.06)); };
    // la polvere di stelle dietro
    var coda = p.v > 0 ? p.x : p.x + p.largo;
    for (k = 0; k < 26; k++) {
      var via = k * 0.9 + 0.5, h = hash2(k, Math.floor(p.eta * 7));
      if (h < 0.25 + k * 0.02) continue;
      this.put(Math.floor(coda - verso * via), su(-via) + 7 + Math.floor((hash2(k * 7, 3) - 0.5) * (2 + k * 0.25)), 0.85 - k * 0.025, FESTE.o, 1 - k / 28);
    }
    if (p.chi === 'befana') { this.timbro(BEFANA, dove(0, 17), su(0), 17, p.v); return; }
    this.timbro(SLITTA, dove(0, 14), su(0), 14, p.v);
    // le redini e tre renne, l'ultima (la prima della fila) è quella col naso rosso
    for (k = 0; k < 3; k++) {
      var da = 18 + k * 12;
      for (var i = da - 4; i < da + 1; i++) self.put(Math.floor(dove(i, 1)), su(i) + 5, 0.3, FESTE.o, 0.8);
      var r = RENNA[Math.floor(p.eta * 5 + k * 0.5) % 2];
      this.timbro(k === 2 ? r : r.map(function (s) { return s.replace('r', 'm'); }), dove(da, 9), su(da) + 2, 9, p.v);
    }
  };
  Zoo.prototype.disegnaFuochi = function () {
    for (var k = 0; k < this.fuochi.length; k++) {
      var f = this.fuochi[k], e = f.eta, j;
      if (e < 0) {
        // il razzo sale dal basso e rallenta
        var u = -e / 0.9, y = f.y + (this.rows - f.y) * u * u;
        for (j = 0; j < 4; j++) this.put(Math.floor(f.x), Math.floor(y + j), 0.8 - 0.18 * j, FESTE.o, 1 - 0.2 * j);
        continue;
      }
      var a = clamp((2.4 - e) / 1.3, 0, 1), apre = 1 - Math.pow(1 - Math.min(1, e / 1.1), 3), cade = e * e * 1.1;
      if (e < 0.18) for (j = 0; j < 9; j++) this.put(Math.floor(f.x) + j % 3 - 1, Math.floor(f.y) + Math.floor(j / 3) - 1, 1, FESTE.w, 1);
      for (var giro = 0; giro < 3; giro++) {
        var n = [26, 18, 9][giro], r = f.r * [1, 0.66, 0.33][giro] * apre;
        for (j = 0; j < n; j++) {
          if (hash2(j + giro * 40, f.seme + Math.floor(e * 10)) > 0.3 + a) continue; // scintilla e si spegne
          var an = (j + 0.6 * hash2(j, f.seme)) / n * TAU, rr = r * (0.88 + 0.2 * hash2(f.seme, j));
          this.put(Math.floor(f.x + Math.cos(an) * rr), Math.floor(f.y + Math.sin(an) * rr + cade), 0.6 + 0.35 * a, LUCI[giro === 1 ? f.c2 : f.c], a);
        }
      }
    }
  };
  Zoo.prototype.disegnaFeste = function () {
    if (this.fuochi && this.fuochi.length) this.disegnaFuochi();
    if (this.passa) this.disegnaPassa();
  };

