  // ==== animale: anatre ====
  // Anatre: lo stagno visto dall'alto. In basso la riva (fango, erba e canne con le
  // pannocchie che ondeggiano); sull'acqua riflessi, ninfee che si scostano quando
  // un'anatra ci passa in mezzo, e la scia a V dietro ogni anatra.
  SCENES.anatre = {
    pal: ['#1f4a66', '#3f86b0', '#a8dcf0', '#4fae57', '#2f7a3a', '#f8f4ec', '#ffd447', '#6f9a4a', '#8a5a33', '#7a6448', '#3d6a35'],
    init: function (w) {
      var s = { bank: [], reeds: [], pads: [], wake: [], row: new Float32Array(w.rows), shore: new Float32Array(w.cols) };
      var gi = [], gj = [], i, j, k, n;
      for (i = 0; i < w.cols; i++) {
        var sy = s.shore[i] = shoreY(w, i);
        for (j = 0; j < w.rows; j++) {
          var h = hash2(i * 3 + 17, j * 11 + 7);
          if (j + 0.5 < sy) { if (h < 0.07 && j + 1.5 < sy) { gi.push(i); gj.push(j); } continue; }
          // riva: un orlo di fango, poi l'erba
          if (j - sy < 1) s.bank.push(i, j, 0.3 + 0.15 * h, 9, 0.85);
          else if (h < 0.22) s.bank.push(i, j, 0.1 + 0.5 * h, h < 0.06 ? 7 : 10, 0.65);
        }
      }
      s.gi = Int16Array.from(gi); s.gj = Int16Array.from(gj);
      // canne a ciuffi lungo la riva, piegate verso l'acqua
      n = clamp(Math.round(w.cols / 15), 4, 18);
      for (k = 0; k < n; k++) {
        var x = (k + 0.2 + w.rnd() * 0.6) * w.cols / n, bl = [];
        for (var b = 0, nb = 6 + Math.floor(w.rnd() * 5); b < nb; b++) {
          bl.push((w.rnd() - 0.5) * 3, -Math.PI / 2 + (w.rnd() - 0.5) * 1.5, 3 + w.rnd() * 4, w.rnd() < 0.5 ? 1 : 0);
        }
        s.reeds.push({ x: x, y: shoreY(w, x) + 0.8, bl: bl, ph: w.rnd() * TAU });
      }
      // ninfee lontane dall'orologio e dalla riva
      n = clamp(Math.round(w.cols * w.rows / 1500), 4, 12);
      for (k = 0; k < n; k++) {
        var r = 1.6 + w.rnd() * 1.6, p = place(w, r, s.pads, 1.5);
        if (p.y + r < shoreY(w, p.x) - 2) {
          s.pads.push({ x0: p.x, y0: p.y, x: p.x, y: p.y, r: r, rot: w.rnd() * TAU, flower: w.rnd() < 0.35, dx: 0, dy: 0, vx: 0, vy: 0 });
        }
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      var sp = this, cs = w.creatures, W = s.wake, q, n, c;
      // la scia: a ogni tratto di strada due increspature che si allontanano ai lati
      for (n = 0; n < cs.length; n++) {
        c = cs[n];
        if (c.kind !== sp || c.dying || c.sp < 0.3) continue;
        c._wk = (c._wk || 0) + c.sp * dt;
        if (c._wk < 0.6 || W.length > 420) continue;
        c._wk = 0;
        var cx = Math.cos(c.th), cy = Math.sin(c.th), bx = c.x - cx * c.S * 0.3, by = c.y - cy * c.S * 0.3, sv = 0.5 + c.sp * 0.25;
        for (var sd = -1; sd <= 1; sd += 2) {
          W.push({ x: bx - cy * sd * c.S * 0.15, y: by + cx * sd * c.S * 0.15, vx: -cy * sd * sv - cx * 0.3, vy: cx * sd * sv - cy * 0.3,
                   age: 0, life: 1.4 + c.S * 0.08 });
        }
      }
      for (q = W.length - 1; q >= 0; q--) {
        var p = W[q];
        p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.age > p.life) W.splice(q, 1);
      }
      // ninfee: le anatre le spostano, poi piano tornano a posto
      for (q = 0; q < s.pads.length; q++) {
        var pd = s.pads[q];
        for (n = 0; n < cs.length; n++) {
          c = cs[n];
          if (c.kind !== sp || c.dying) continue;
          var dx = pd.x - c.x, dy = pd.y - c.y, R = pd.r + c.S * 0.3, d2 = dx * dx + dy * dy;
          if (d2 < R * R && d2 > 1e-4) {
            var d = Math.sqrt(d2), push = (1 - d / R) * (1 + c.sp) * 3 * dt;
            pd.vx += dx / d * push; pd.vy += dy / d * push;
          }
        }
        spring(pd, 'dx', 'vx', 0, 2, 1.8, dt); spring(pd, 'dy', 'vy', 0, 2, 1.8, dt);
        pd.dx = clamp(pd.dx, -4, 4); pd.dy = clamp(pd.dy, -4, 4);
        pd.x = pd.x0 + pd.dx; pd.y = pd.y0 + pd.dy;
      }
      // ogni tanto un pesce viene a galla
      if (w.rnd() < dt * 0.12) {
        var fx = w.rnd() * w.cols, fy = w.rnd() * (shoreY(w, fx) - 3);
        if (!w.clock || w.boxDist(fx, fy).d > 3) w.ripple(fx, fy, 2 + w.rnd() * 2, 1.4, this.c0 + this.sc0 + 1);
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0, GI = s.gi, GJ = s.gj, R = s.row, i, j, n, q;
      // riflessi che scorrono piano
      for (j = 0; j < w.rows; j++) R[j] = t * 0.7 + Math.sin(j * 0.21 + t * 0.25) * 1.4;
      for (n = 0; n < GI.length; n++) {
        i = GI[n]; j = GJ[n];
        var g = Math.sin(i * 0.15 + j * 0.55 + R[j]);
        if (g > 0.8) w.put(i, j, 0.1 + (g - 0.8) * 0.8, C + (g > 0.94 ? 2 : 1), A * 0.6);
      }
      // l'acqua che lambisce la riva
      for (i = 0; i < w.cols; i++) {
        var lap = Math.sin(t * 1.3 + i * 0.45);
        if (lap > 0.2) w.put(i, Math.floor(s.shore[i] - 0.5), 0.1 + 0.12 * lap, C + (lap > 0.8 ? 2 : 1), A * 0.6);
      }
      for (q = 0; q < s.wake.length; q++) {
        var p = s.wake[q], u = p.age / p.life;
        w.put(Math.floor(p.x), Math.floor(p.y), 0.12 + 0.2 * (1 - u), C + (u < 0.35 ? 2 : 1), A * 0.75 * (1 - u));
      }
      for (q = 0; q < s.pads.length; q++) {
        var pd = s.pads[q], r = pd.r;
        for (j = Math.floor(pd.y - r); j <= Math.ceil(pd.y + r); j++) {
          for (i = Math.floor(pd.x - r); i <= Math.ceil(pd.x + r); i++) {
            var dx = i + 0.5 - pd.x, dy = j + 0.5 - pd.y, d = Math.sqrt(dx * dx + dy * dy) / r;
            if (d > 1) continue;
            if (d > 0.15 && Math.abs(angDiff(Math.atan2(dy, dx), pd.rot)) < 0.35) continue; // la tacca della foglia
            var col = d > 0.78 ? 4 : 3, v = 0.42 + 0.2 * (1 - d);
            if (pd.flower && d < 0.48) { col = d < 0.2 ? 6 : 5; v = 0.8; }
            w.put(i, j, v, C + col, A * 0.85);
          }
        }
      }
      drawCells(w, s.bank, C, A);
      for (q = 0; q < s.reeds.length; q++) {
        var rd = s.reeds[q], sway = Math.sin(t * 0.9 + rd.ph) * 0.12 + Math.sin(t * 2.1 + rd.ph * 3) * 0.04;
        for (var b = 0; b < rd.bl.length; b += 4) {
          var x0 = rd.x + rd.bl[b], a = rd.bl[b + 1] + sway, L = rd.bl[b + 2], ca = Math.cos(a), sa = Math.sin(a);
          for (var e = 0.7; e <= L; e += 0.7) w.put(Math.floor(x0 + ca * e), Math.floor(rd.y + sa * e), 0.26 + 0.12 * e / L, C + 7, A * 0.8);
          if (rd.bl[b + 3]) { // la pannocchia in cima
            w.put(Math.floor(x0 + ca * (L + 0.7)), Math.floor(rd.y + sa * (L + 0.7)), 0.62, C + 8, A * 0.9);
            w.put(Math.floor(x0 + ca * (L + 1.4)), Math.floor(rd.y + sa * (L + 1.4)), 0.55, C + 8, A * 0.9);
          }
        }
      }
    }
  };
  // ==== fine anatre ====

