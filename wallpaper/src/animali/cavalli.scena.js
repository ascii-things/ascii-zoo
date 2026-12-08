  // ==== animale: cavalli ====
  // Cavalli: prateria con l'erba mossa dal vento (le raffiche passano come onde
  // chiare che piegano i fili), fiori di campo e una staccionata in basso, a tratti.
  // Al galoppo i cavalli alzano la polvere.
  SCENES.cavalli = {
    pal: ['#2b4a2a', '#4f7d38', '#b4c46a', '#f4f0e0', '#ffd447', '#b48ce6', '#6e5236', '#a5804f', '#b49a78'],
    init: function (w) {
      var s = { flowers: [], cells: [], dust: [], row: new Float32Array(w.rows), col: new Float32Array(w.cols), amp: new Float32Array(w.cols) };
      var b = w.clock ? w.clock.box : null, fy = w.rows - 4, bi = [], bj = [], bh = [], i, j, k;
      for (j = 1; j < fy; j++) {
        s.row[j] = Math.sin(j * 0.045) * 1.6 + j * 0.03; // fronti delle raffiche un po' curvi
        for (i = 0; i < w.cols; i++) {
          var h = hash2(i * 5 + 11, j * 7 + 3);
          if (h >= 0.065) continue;
          if (b && i >= b.x0 - 1 && i <= b.x1 + 1 && j >= b.y0 - 1 && j <= b.y1 + 2) continue;
          bi.push(i); bj.push(j); bh.push(h < 0.01 ? 3 : h < 0.035 ? 2 : 1);
        }
      }
      s.bi = Int16Array.from(bi); s.bj = Int16Array.from(bj); s.bh = Uint8Array.from(bh);
      var n = clamp(Math.round(w.cols * w.rows / 420), 10, 48), fc = [3, 3, 4, 4, 5];
      for (k = 0; k < n; k++) {
        var p = place(w, 1.2, s.flowers, 2.5);
        if (p.y < fy - 1) s.flowers.push({ x: Math.floor(p.x), y: Math.floor(p.y), r: 1.2, c: fc[Math.floor(w.rnd() * fc.length)], h: w.rnd() < 0.5 ? 1 : 2 });
      }
      // staccionata: tratti con un palo ogni 6 celle e due traverse, e qualche varco
      for (i = Math.floor(w.rnd() * 8); i < w.cols - 3;) {
        var len = 18 + Math.floor(w.rnd() * 26), end = Math.min(w.cols - 1, i + len);
        for (k = i; k <= end; k++) {
          var post = (k - i) % 6 === 0 || k === end;
          if (post) for (j = fy; j < w.rows; j++) s.cells.push(k, j, j === fy ? 0.6 : 0.48, j === fy ? 7 : 6, 0.9);
          else {
            s.cells.push(k, fy, 0.4, 7, 0.8, k, fy + 2, 0.34, 6, 0.75);
            if (hash2(k, 77) < 0.3) s.cells.push(k, w.rows - 1, 0.16, 1, 0.6); // erba ai piedi
          }
        }
        i = end + 6 + Math.floor(w.rnd() * 16);
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      var sp = this, cs = w.creatures, D = s.dust, q;
      for (q = 0; q < cs.length; q++) {
        var c = cs[q];
        if (c.kind !== sp || c.dying || c.sp < c.S * 1.1) continue;
        c._du = (c._du || 0) + c.sp * dt;
        if (c._du < 1.2) continue;
        c._du = 0;
        if (D.length < 160) {
          D.push({ x: c.x - c.face * c.S * (0.1 + 0.4 * w.rnd()), y: c.y + c.S * 0.48, vx: -c.face * (1 + w.rnd() * 2),
                   vy: -0.4 - w.rnd() * 0.8, age: 0, life: 0.8 + w.rnd() * 0.7 });
        }
      }
      for (q = D.length - 1; q >= 0; q--) {
        var d = D[q];
        d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= Math.pow(0.4, dt);
        if (d.age > d.life) D.splice(q, 1);
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0, R = s.row, K = s.col, M = s.amp, BI = s.bi, BJ = s.bj, BH = s.bh, i, j, n, g;
      // il vento soffia verso destra: raffiche che vanno e vengono
      for (i = 0; i < w.cols; i++) { K[i] = i * 0.075 - t * 1.25; M[i] = 0.55 + 0.45 * Math.sin(i * 0.017 - t * 0.23); }
      for (n = 0; n < BI.length; n++) {
        i = BI[n]; j = BJ[n];
        g = Math.sin(K[i] + R[j]) * M[i];
        // fili piegati dal vento: nella raffica si coricano e mostrano il verde chiaro
        var hgt = BH[n], hi = g > 0.45, lean = g > -0.35 ? 1 : 0;
        w.put(i, j, 0.15, C + (hgt === 1 ? 0 : 1), A * 0.7);
        if (hgt > 1) w.put(i + lean, j - 1, hi ? 0.3 : 0.2, C + (hi ? 2 : 1), A * 0.75);
        if (hgt > 2) w.put(i + lean + (g > 0.1 ? 1 : 0), j - (g > 0.6 ? 1 : 2), hi ? 0.3 : 0.18, C + (hi ? 2 : 1), A * 0.7);
      }
      for (n = 0; n < s.flowers.length; n++) {
        var f = s.flowers[n];
        g = Math.sin(K[f.x] + R[f.y]) * M[f.x];
        for (j = 0; j < f.h; j++) w.put(f.x, f.y - j, 0.2, C + 1, A * 0.7);
        w.put(f.x + (g > 0.4 ? 1 : 0), f.y - f.h, 0.55, C + f.c, A * 0.85);
      }
      drawCells(w, s.cells, C, A);
    },
    over: function (w, t, A, s) {
      var C = this.c0 + this.sc0, D = s.dust;
      for (var q = 0; q < D.length; q++) {
        var d = D[q], u = d.age / d.life;
        w.put(Math.floor(d.x), Math.floor(d.y), 0.08 + 0.3 * (1 - u), C + 8, A * 0.8 * (1 - u));
      }
    }
  };
  // ==== fine cavalli ====

