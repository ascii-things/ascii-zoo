  // ==== animale: farfalle ====
  // Farfalle: un prato visto dall'alto. I fiori ondeggiano al vento, si scostano
  // e si aprono quando una farfalla ci passa vicino; ci si posano sopra.
  SCENES.farfalle = {
    pal: ['#24452c', '#3f7a45', '#f4a6c8', '#f6f2e9', '#c4a3f0', '#ffd447', '#ff9a5a'],
    init: function (w) {
      var s = { flowers: [], grass: [] }, n = clamp(Math.round(w.cols * w.rows / 900), 8, 32);
      var petals = [2, 3, 4, 6];
      for (var k = 0; k < n; k++) {
        var r = 2.4 + w.rnd() * 1.8, p = place(w, r, s.flowers, 2);
        s.flowers.push({ x0: p.x, y0: p.y, x: p.x, y: p.y, r: r, rot: w.rnd() * TAU, petal: petals[Math.floor(w.rnd() * 4)],
                         ph: w.rnd() * TAU, dx: 0, dy: 0, vx: 0, vy: 0, open: 0.5, glow: 0, taken: null });
      }
      for (var j = 0; j < w.rows; j++) {
        for (var i = 0; i < w.cols; i++) {
          var h = hash2(i * 3 + 7, j * 5 + 1);
          if (h < 0.05) s.grass.push(i, j, 0.1 + h * 2.4, h < 0.018 ? 1 : 0, 0.55);
        }
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      var sp = this, cs = w.creatures;
      for (var q = 0; q < s.flowers.length; q++) {
        var f = s.flowers[q], near = 0;
        for (var n = 0; n < cs.length; n++) {
          var c = cs[n];
          if (c.kind !== sp || c.dying || c.perched) continue;
          var dx = f.x - c.x, dy = f.y - c.y, d2 = dx * dx + dy * dy;
          if (d2 < 16 && d2 > 1e-4) {
            var d = Math.sqrt(d2), push = (1 - d / 4) * (2 + c.sp) * 1.4;
            f.vx += dx / d * push * dt; f.vy += dy / d * push * dt;
            near = Math.max(near, 1 - d / 4);
          }
        }
        spring(f, 'dx', 'vx', Math.sin(t * 0.7 + f.ph) * 0.18, 14, 3.5, dt);
        spring(f, 'dy', 'vy', Math.cos(t * 0.55 + f.ph * 1.3) * 0.12, 14, 3.5, dt);
        f.dx = clamp(f.dx, -1.2, 1.2); f.dy = clamp(f.dy, -1.2, 1.2);
        f.x = f.x0 + f.dx; f.y = f.y0 + f.dy;
        f.open += ((f.taken ? 1 : 0.45 + 0.55 * near) - f.open) * Math.min(1, 2 * dt);
        f.glow = f.taken && f.taken.perched ? Math.min(1, f.glow + dt) : Math.max(0, f.glow - dt * 0.5);
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      drawCells(w, s.grass, C, A);
      for (var q = 0; q < s.flowers.length; q++) {
        var f = s.flowers[q], R = f.r * (0.62 + 0.38 * f.open);
        var i0 = Math.floor(f.x - R), i1 = Math.ceil(f.x + R), j0 = Math.floor(f.y - R), j1 = Math.ceil(f.y + R);
        for (var j = j0; j <= j1; j++) {
          for (var i = i0; i <= i1; i++) {
            var dx = i + 0.5 - f.x, dy = j + 0.5 - f.y, d = Math.sqrt(dx * dx + dy * dy) / R;
            if (d >= 1) continue;
            if (d < 0.3) { w.put(i, j, 0.75 + 0.2 * f.glow, C + 5, A * 0.9); continue; }
            var lobe = 0.5 + 0.5 * Math.abs(Math.cos(2.5 * (Math.atan2(dy, dx) - f.rot)));
            if (d < lobe) w.put(i, j, 0.45 + 0.25 * (1 - d) + 0.15 * f.glow, C + f.petal, A * (0.78 + 0.2 * f.glow));
          }
        }
      }
    },
    spots: function (w, s) { return s.flowers; },
    kick: function (f, w) { f.vx += (w.rnd() - 0.5) * 5; f.vy += (w.rnd() - 0.5) * 5; }
  };
  // ==== fine farfalle ====

