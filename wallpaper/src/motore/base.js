  // tempi dell'avvio (ms dall'inizio della pagina), per il log del programma: vedi Zoo.TEMPI
  var ora = function () { return global.performance ? global.performance.now() : 0; };
  var TEMPI = { motore: Math.round(ora()), atlanti: 0, atlante_ms: 0 };

  var TAU = Math.PI * 2;
  var FLOW = -Math.PI / 4; // direzione "di corrente": in alto a destra
  var RAMP_A = '.,:-~;=+*oxX%#&@';
  var RAMP_B = "`'.:_!|/<>aeO08$";
  var LEVELS = 16;

  // Colori comuni a tutte le modalità: 0 = onda del clic, 1 = cibo,
  // 2 = cifre dell'orologio, 3 = segmenti spenti
  // comuni a tutti: 0 onda, 1 cibo, 2 cifre, 3 segmenti spenti, 4 neve delle feste (vedi neveFeste)
  var PALETTE = ['#aab3c5', '#f0d9a0', '#e6e9f2', '#4a5064', '#eef3ff'];
  // i colori dell'orologio che si possono scegliere (2 = bianco, quello di sempre; "animale" =
  // il colore del pallino della specie): vanno nella tavolozza dopo quelli comuni
  var CIFRE = { bianco: 2, ambra: PALETTE.push('#ffc66e') - 1, verde: PALETTE.push('#86f2a6') - 1, azzurro: PALETTE.push('#8fd3ff') - 1 };
  // i colori delle feste (vedi feste.js), per lettera dei disegni: rosso, bianco, marrone, oro,
  // pelle, viola, grigio; e quelli delle luci e dei fuochi
  var FESTA0 = PALETTE.length, FESTE = {};
  [['r', '#ff4d4d'], ['w', '#fff6ea'], ['m', '#c08a52'], ['o', '#ffd257'], ['p', '#ffc9a3'], ['v', '#a884e8'], ['g', '#d8b56a'],
   ['V', '#5fe08a'], ['a', '#6fb8ff'], ['f', '#ff8ad0']].forEach(function (c) { FESTE[c[0]] = PALETTE.push(c[1]) - 1; });
  var FESTA1 = PALETTE.length, LUCI = [FESTE.r, FESTE.o, FESTE.V, FESTE.a, FESTE.f, FESTE.w];
  // Orologio a puntini (stile "pixel"): le cifre su una griglia 5×7, una riga per stringa
  var PIXEL = [
    ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
    ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    ['01110', '10001', '10001', '01111', '00001', '00010', '01100']
  ];
  // le scelte dell'orologio e i valori di serie
  var OROLOGIO = {
    stile: ['segmenti', 'sottile', 'grassetto', 'pixel'], dimensione: ['medio', 'piccolo', 'grande'],
    posizione: ['centro', 'alto', 'basso'], colore: ['bianco', 'animale', 'ambra', 'verde', 'azzurro']
  };

  // Un formato di Intl per il fuso orario z (es. 'Asia/Tokyo'), fatto una volta sola; null se
  // il browser non lo conosce (allora l'orologio resta all'ora del PC)
  var FORMATI = {};
  function formatoFuso(z) {
    if (!Object.prototype.hasOwnProperty.call(FORMATI, z)) {
      try {
        FORMATI[z] = new Intl.DateTimeFormat('en-US', {
          timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
        });
      } catch (e) { FORMATI[z] = null; }
    }
    return FORMATI[z];
  }

  // Orologio a sette segmenti (a..g): quali segmenti accende ogni cifra
  var DIGITS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
  var SEGS = 'abcdefg';
  // segmenti di una cifra larga W e alta H celle, tratto di raggio r
  function segments(ox, oy, W, H, r) {
    var x0 = ox + r, x1 = ox + W - r, y0 = oy + r, y1 = oy + H - r, ym = oy + H / 2, g = r * 0.6;
    return [
      [x0 + g, y0, x1 - g, y0], [x1, y0 + g, x1, ym - g], [x1, ym + g, x1, y1 - g],
      [x0 + g, y1, x1 - g, y1], [x0, ym + g, x0, y1 - g], [x0, y0 + g, x0, ym - g],
      [x0 + g, ym, x1 - g, ym]
    ];
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function angDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
  function hash2(i, j) {
    var n = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function steer(c, target, rate, dt) {
    c.th += clamp(angDiff(target, c.th), -rate * dt, rate * dt);
  }
  // distanza punto-segmento; segT() dà poi la posizione lungo il segmento (0..1)
  var _t = 0;
  function segD(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay;
    var t = ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    _t = t;
    var dx = px - ax - vx * t, dy = py - ay - vy * t;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function segT() { return _t; }
  // rumore morbido 2D (0..1) e la sua somma a più ottave: per le cose che ondeggiano
  // (nuvole, onde, l'aurora). Lo stesso di dreams/src/grid.rs.
  function liscia(t) { return t * t * (3 - 2 * t); }
  function rumore(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = liscia(x - xi), yf = liscia(y - yi);
    var a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    var ab = a + (b - a) * xf, cd = c + (d - c) * xf;
    return ab + (cd - ab) * yf;
  }
  function frattale(x, y, ottave) {
    var tot = 0, amp = 1, freq = 1, norm = 0;
    for (var i = 0; i < ottave; i++) { tot += rumore(x * freq, y * freq) * amp; norm += amp; amp *= 0.5; freq *= 2; }
    return tot / norm;
  }
  function advance(c, dt) {
    c.x += Math.cos(c.th) * c.sp * dt;
    c.y += Math.sin(c.th) * c.sp * dt;
  }
  // volo verso un punto (l'orologio), rallentando all'arrivo
  function goTo(c, turn, vmax, k, acc, dt) {
    var dx = c.goal.x - c.x, dy = c.goal.y - c.y, d = Math.sqrt(dx * dx + dy * dy);
    steer(c, Math.atan2(dy, dx), turn, dt);
    var v = Math.min(vmax, 0.5 + d * k);
    c.sp += (v - c.sp) * Math.min(1, acc * dt);
    advance(c, dt);
  }
  function defaultPoke(c, x, y, w) {
    var dx = c.x - x, dy = c.y - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > w.pokeR) return false;
    c.flee = 0.8 + 0.9 * (1 - d / w.pokeR);
    c.fleeTh = d < 0.01 ? w.rnd() * TAU : Math.atan2(dy, dx);
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Specie. Coordinate locali: x in avanti, y di lato, unità = taglia. */
  /* shape() scrive o.v (intensità 0..1) e o.c (indice colore locale).   */
  /* ------------------------------------------------------------------ */

  var SPECIES = [];

