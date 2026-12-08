  // ==== paesaggio: pioggia ====
  // Pioggia e lampi: gocce col vento, schizzi e cerchi nelle pozzanghere, ogni tanto un
  // fulmine che illumina tutto.
  scena({
    id: 'pioggia', nome: 'Pioggia e lampi',
    colori: ['#96b9eb', '#506e96', '#3c5578', '#bec8ff', '#f0f4ff', '#6f8fbf'],
    puntino: '#96b9eb',
    init: function (w) {
      var s = { gocce: [], cerchi: [], fulmine: null, lampo: 0, prossimo: 6 + 8 * w.rnd() };
      var n = clamp(Math.round(w.cols * w.rows / 34), 30, 600);
      for (var k = 0; k < n; k++) {
        var v = 0.9 + 0.5 * w.rnd();
        s.gocce.push({ x: w.rnd() * w.cols, y: w.rnd() * w.rows, v: v, lungo: v > 1.2 ? 3 : 2 });
      }
      return s;
    },
    fulmine: function (w, terra) {
      var punti = [], x = Math.floor(w.cols * (0.15 + 0.7 * w.rnd())), rami = [];
      for (var y = 0; y < terra; y++) {
        x += Math.floor(w.rnd() * 3) - 1;
        punti.push(x, y);
        if (w.rnd() < 0.06 && y < terra - 4) rami.push(x, y, w.rnd() < 0.5 ? -1 : 1);
      }
      for (var r = 0; r < rami.length; r += 3) {
        var rx = rami[r], lungo = 3 + Math.floor(w.rnd() * 6);
        for (var yy = rami[r + 1] + 1; yy < Math.min(terra, rami[r + 1] + lungo); yy++) { rx += rami[r + 2]; punti.push(rx, yy); }
      }
      return { punti: punti, vita: 0.45 };
    },
    tick: function (w, dt, t, s) {
      var terra = Math.floor(w.rows * 0.86), caduta = w.rows * 0.8;
      s.vento = Math.sin(t * 0.05) * 0.35 + Math.sin(t * 0.31) * 0.08;
      s.lampo = Math.max(0, s.lampo - dt * 2.2);
      for (var k = 0; k < s.gocce.length; k++) {
        var g = s.gocce[k];
        g.y += caduta * g.v * dt;
        g.x += s.vento * caduta * g.v * dt * 0.5;
        if (g.y >= terra) {
          if (s.cerchi.length < 100 && w.rnd() < 0.2) s.cerchi.push({ x: Math.floor(g.x), eta: 0 });
          g.y = -w.rnd() * w.rows * 0.3;
          g.x = w.cols * (w.rnd() * 1.4 - 0.2);
        }
      }
      for (var c = s.cerchi.length - 1; c >= 0; c--) { s.cerchi[c].eta += dt; if (s.cerchi[c].eta > 0.9) s.cerchi.splice(c, 1); }
      s.prossimo -= dt;
      if (s.prossimo <= 0) { s.fulmine = this.fulmine(w, terra); s.lampo = 1; s.prossimo = 9 + 16 * w.rnd(); }
      if (s.fulmine) { s.fulmine.vita -= dt; if (s.fulmine.vita <= 0) s.fulmine = null; }
    },
    disegna: function (w, t, A, s) {
      var C = this.c0, terra = Math.floor(w.rows * 0.86), x, y, k;
      // il lampo: lo schermo si illumina di puntini
      if (s.lampo > 0.05) {
        var la = A * Math.round(s.lampo * 4) / 4 * 0.35;
        for (y = 0; y < terra; y += 2) for (x = (y * 3) % 5; x < w.cols; x += 5) w.put(x, y, 0.1, C + 3, la);
      }
      var luce = A * (0.75 + s.lampo * 0.25);
      for (k = 0; k < s.gocce.length; k++) {
        var g = s.gocce[k];
        for (var q = 0; q < g.lungo; q++) {
          var f = 1 - q / (g.lungo + 0.5);
          w.put(Math.floor(g.x - s.vento * q * 0.5), Math.floor(g.y) - q, q ? 0.3 : 0.6, C, Math.min(1, luce * f * (g.v - 0.1)));
        }
      }
      // la superficie dell'acqua e il terreno bagnato
      var chiaro = A * (s.lampo > 0.3 ? 0.75 : 0.45);
      for (x = 0; x < w.cols; x++) {
        var n = rumore(x * 0.15, t * 0.6);
        w.put(x, terra, n > 0.62 ? 0.55 : n > 0.4 ? 0.35 : 0.2, C + 1, chiaro);
        for (y = terra + 1; y < w.rows; y++) {
          var d = (y - terra) / (w.rows - terra);
          if (rumore(x * 0.4, y * 1.3 + Math.floor(t * 2) * 0.2) > 0.55 + d * 0.2) w.put(x, y, 0.15, C + 2, A * 0.5);
        }
      }
      // schizzi e cerchi
      for (k = 0; k < s.cerchi.length; k++) {
        var c = s.cerchi[k];
        if (c.eta < 0.12) {
          w.put(c.x, terra - 1, 0.6, C, A * 0.8);
          w.put(c.x - 1, terra - 2, 0.2, C, A * 0.5);
          w.put(c.x + 1, terra - 2, 0.2, C, A * 0.5);
        } else {
          var r = Math.floor(c.eta * 5), fa = A * 0.6 * (1 - c.eta / 0.9);
          w.put(c.x - r - 1, terra, 0.4, C + 5, fa, true);
          w.put(c.x + r + 1, terra, 0.4, C + 5, fa, true);
        }
      }
      // il fulmine tremola: acceso, spento, acceso
      var fu = s.fulmine;
      if (fu && (fu.vita > 0.3 || (fu.vita > 0.12 && fu.vita < 0.22))) {
        for (k = 0; k < fu.punti.length; k += 2) w.put(fu.punti[k], fu.punti[k + 1], 0.95, C + 4, A, true);
      }
    }
  });
  // ==== fine pioggia ====

