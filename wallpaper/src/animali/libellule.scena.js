  // ==== animale: libellule ====
  // Libellule: canne palustri che salgono dal bordo in basso, sopra una
  // striscia d'acqua. Ondeggiano; quando una libellula si posa la punta si piega.
  SCENES.libellule = {
    pal: ['#2f5a33', '#5f8f46', '#6b4226', '#9a6a3c', '#24506b', '#5f9fbf'],
    init: function (w) {
      var s = { reeds: [] }, nc = clamp(Math.round(w.cols / 22), 3, 12), b = w.clock ? w.clock.box : null;
      for (var k = 0; k < nc; k++) {
        var cx = (k + 0.2 + w.rnd() * 0.6) * w.cols / nc, ns = 3 + Math.floor(w.rnd() * 4);
        for (var m = 0; m < ns; m++) {
          var x0 = cx + (w.rnd() - 0.5) * 7, h = w.rows * (0.15 + w.rnd() * 0.25);
          if (b && x0 > b.x0 - 4 && x0 < b.x1 + 4) h = Math.max(w.rows * 0.07, Math.min(h, w.rows - b.y1 - 4));
          s.reeds.push({ x0: x0, h: h, lean: (w.rnd() - 0.5) * 0.22, head: w.rnd() < 0.55, ph: w.rnd() * TAU,
                         leaf: w.rnd() < 0.5 ? -1 : 1, bend: 0, vb: 0, x: x0, y: w.rows - h, th: -Math.PI / 2, taken: null });
        }
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      var sp = this, cs = w.creatures;
      for (var q = 0; q < s.reeds.length; q++) {
        var r = s.reeds[q], wind = Math.sin(t * 0.6 + r.ph) * 0.7 + Math.sin(t * 1.7 + r.ph * 2) * 0.15;
        var load = r.taken && r.taken.perched ? 0.9 * (r.lean >= 0 ? 1 : -1) : 0;
        for (var n = 0; n < cs.length; n++) {
          var c = cs[n];
          if (c.kind !== sp || c.dying || c.perched) continue;
          var dx = r.x - c.x, dy = r.y - c.y;
          if (dx * dx + dy * dy < 9) r.vb += (dx >= 0 ? 1 : -1) * c.sp * 0.6 * dt;
        }
        spring(r, 'bend', 'vb', wind + load, 5, 1.6, dt);
        r.x = r.x0 + r.lean * r.h + r.bend;
        r.y = w.rows - r.h + (load ? 0.4 : 0);
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0, rows = w.rows, i, j;
      // acqua in basso
      var band = Math.max(2, Math.round(rows * 0.04));
      for (j = rows - band; j < rows; j++) {
        for (i = 0; i < w.cols; i++) {
          if (hash2(i * 5, j * 3) > 0.3) continue;
          var sh = Math.sin(i * 0.3 + t * 1.2 + j * 1.7);
          w.put(i, j, 0.1 + 0.08 * sh, C + (sh > 0.6 ? 5 : 4), A * 0.5);
        }
      }
      for (var q = 0; q < s.reeds.length; q++) {
        var r = s.reeds[q];
        for (var e = 0; e <= r.h; e += 0.6) {
          var f = e / r.h, px = r.x0 + r.lean * e + r.bend * f * f, py = rows - e;
          if (r.head && f > 0.7 && f < 0.88) {
            w.put(Math.floor(px), Math.floor(py), 0.62, C + (f < 0.79 ? 2 : 3), A * 0.9);
            w.put(Math.floor(px + 0.6), Math.floor(py), 0.5, C + 2, A * 0.8);
          } else {
            w.put(Math.floor(px), Math.floor(py), 0.32 + 0.14 * f, C + (hash2(q, Math.floor(e)) < 0.5 ? 0 : 1), A * 0.75);
          }
          // una foglia lunga che si stacca in basso
          if (f < 0.45) w.put(Math.floor(px + r.leaf * e * 0.45), Math.floor(py + e * 0.1), 0.24, C + 1, A * 0.55);
        }
      }
    },
    spots: function (w, s) { return s.reeds; },
    kick: function (r) { r.vb += (r.lean >= 0 ? -1 : 1) * 3; }
  };
  // ==== fine libellule ====

