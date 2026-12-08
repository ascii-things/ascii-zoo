  // ==== animale: rane ====
  // Rane: prato con ciuffi d'erba, sassi (ci si siedono), pozzanghere (schizzi
  // quando ci atterrano) e lucciole che scappano dalle rane, o finiscono mangiate.
  SCENES.rane = {
    pal: ['#24452c', '#4f8a3f', '#6d7280', '#a3a8b4', '#46703a', '#24506b', '#7cc4e0', '#e9ff7a'],
    init: function (w) {
      var s = { tufts: [], stones: [], puddles: [], flies: [], cells: [] }, k, n;
      n = clamp(Math.round(w.cols * w.rows / 3200), 3, 8);
      for (k = 0; k < n; k++) {
        var r = 2 + w.rnd() * 1.4, p = place(w, r, s.stones, 4);
        s.stones.push({ x: p.x, y: p.y, r: r, p1: w.rnd() * TAU, p2: w.rnd() * TAU, moss: w.rnd() < 0.6, taken: null });
      }
      n = clamp(Math.round(w.cols * w.rows / 6000), 2, 4);
      for (k = 0; k < n; k++) {
        var rx = 4 + w.rnd() * 4, pp = place(w, rx, s.stones.concat(s.puddles), 3);
        s.puddles.push({ x: pp.x, y: pp.y, r: rx, rx: rx, ry: rx * (0.5 + w.rnd() * 0.2) });
      }
      var avoid = s.stones.concat(s.puddles);
      n = clamp(Math.round(w.cols * w.rows / 180), 25, 160);
      for (k = 0; k < n; k++) {
        var tp = place(w, 1.5, avoid, 0.5), blades = [];
        for (var b = 0, nb = 4 + Math.floor(w.rnd() * 3); b < nb; b++) blades.push(w.rnd() * TAU, 1.2 + w.rnd() * 1.6);
        s.tufts.push({ x: tp.x, y: tp.y, ph: w.rnd() * TAU, blades: blades, dark: w.rnd() < 0.5 });
      }
      s.stones.forEach(function (o) { rockCells(w, o, s.cells, 2, 3, 4); });
      n = clamp(Math.round(w.cols * w.rows / 900), 8, 28);
      for (k = 0; k < n; k++) s.flies.push({ x: w.rnd() * w.cols, y: w.rnd() * w.rows, vx: 0, vy: 0, ph: w.rnd() * TAU, rate: 1.5 + w.rnd() * 2, off: 0 });
      return s;
    },
    tick: function (w, dt, t, s) {
      var sp = this, cs = w.creatures, C = this.c0 + this.sc0, q, n, c;
      for (n = 0; n < cs.length; n++) {
        c = cs[n];
        if (c.kind !== sp || c.dying) continue;
        var landed = c._air > 0 && !(c.air > 0);
        c._air = c.air;
        if (!landed) continue;
        for (q = 0; q < s.puddles.length; q++) {
          var pd = s.puddles[q], ex = (c.x - pd.x) / pd.rx, ey = (c.y - pd.y) / pd.ry;
          if (ex * ex + ey * ey < 1) w.ripple(c.x, c.y, 2.5 + c.S * 0.25, 1.2, C + 6); // splash!
        }
        for (q = 0; q < s.flies.length; q++) {
          var fl = s.flies[q];
          if (fl.off > 0) continue;
          var dx = fl.x - c.x, dy = fl.y - c.y;
          if (dx * dx + dy * dy < 6 && w.rnd() < 0.5) { fl.off = 6 + w.rnd() * 8; w.ripple(fl.x, fl.y, 1.6, 0.5, C + 7); }
        }
      }
      for (q = 0; q < s.flies.length; q++) {
        var f = s.flies[q];
        if (f.off > 0) {
          if ((f.off -= dt) <= 0) { f.x = w.rnd() * w.cols; f.y = w.rnd() * w.rows; }
          continue;
        }
        f.vx += (w.rnd() - 0.5) * 3 * dt; f.vy += (w.rnd() - 0.5) * 3 * dt;
        for (n = 0; n < cs.length; n++) {
          c = cs[n];
          if (c.kind !== sp || c.dying) continue;
          var ddx = f.x - c.x, ddy = f.y - c.y, d2 = ddx * ddx + ddy * ddy;
          if (d2 < 25 && d2 > 1e-4) { var d = Math.sqrt(d2); f.vx += ddx / d * 4 * dt; f.vy += ddy / d * 4 * dt; }
        }
        var sv = Math.sqrt(f.vx * f.vx + f.vy * f.vy);
        if (sv > 2.2) { f.vx *= 2.2 / sv; f.vy *= 2.2 / sv; }
        f.vx *= Math.pow(0.6, dt); f.vy *= Math.pow(0.6, dt);
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (w.clock) { var bd = w.boxDist(f.x, f.y); if (bd.d < 1) { f.x += bd.nx * dt * 3; f.y += bd.ny * dt * 3; f.vx += bd.nx; f.vy += bd.ny; } }
        if (f.x < -2) f.x = w.cols + 2; else if (f.x > w.cols + 2) f.x = -2;
        if (f.y < -2) f.y = w.rows + 2; else if (f.y > w.rows + 2) f.y = -2;
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0, q, i, j;
      for (q = 0; q < s.puddles.length; q++) {
        var p = s.puddles[q];
        for (j = Math.floor(p.y - p.ry); j <= Math.ceil(p.y + p.ry); j++) {
          for (i = Math.floor(p.x - p.rx); i <= Math.ceil(p.x + p.rx); i++) {
            var ex = (i + 0.5 - p.x) / p.rx, ey = (j + 0.5 - p.y) / p.ry, e = ex * ex + ey * ey;
            if (e >= 1) continue;
            var sh = Math.sin(i * 0.5 + t * 1.3 + j * 0.8);
            w.put(i, j, 0.16 + 0.1 * sh, C + (e < 0.75 && sh > 0.6 ? 6 : 5), A * 0.7);
          }
        }
      }
      for (q = 0; q < s.tufts.length; q++) {
        var tf = s.tufts[q], sway = Math.sin(t * 1.1 + tf.ph) * 0.25, col = C + (tf.dark ? 0 : 1);
        w.put(Math.floor(tf.x), Math.floor(tf.y), 0.3, col, A * 0.7);
        for (var b = 0; b < tf.blades.length; b += 2) {
          var a = tf.blades[b] + sway, L = tf.blades[b + 1];
          for (var e2 = 0.8; e2 <= L; e2 += 0.8) w.put(Math.floor(tf.x + Math.cos(a) * e2), Math.floor(tf.y + Math.sin(a) * e2), 0.24 + 0.08 * (1 - e2 / L), col, A * 0.65);
        }
      }
      drawCells(w, s.cells, C, A);
    },
    over: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      for (var q = 0; q < s.flies.length; q++) {
        var f = s.flies[q];
        if (f.off > 0) continue;
        var b = Math.max(0, Math.sin(t * f.rate + f.ph));
        b = b * b * b;
        if (b > 0.05) w.put(Math.floor(f.x), Math.floor(f.y), 0.45 + 0.45 * b, C + 7, A * b);
      }
    },
    spots: function (w, s) { return s.stones; }
  };
  // ==== fine rane ====

