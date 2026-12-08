  // ==== animale: cani ====
  // Cani: un giardino visto dall'alto. Il prato tagliato a strisce, la cuccia con il tetto
  // rosso, la ciotola dell'acqua, un osso, qualche cespuglio e le pietre di un vialetto. I cani
  // si sdraiano davanti alla cuccia e all'ombra dei cespugli. Le palline del clic rimbalzano,
  // rotolano e si fermano; quella in bocca a un cane va con lui.
  SCENES.cani = {
    // 0 prato scuro, 1 prato chiaro, 2 fiorellini, 3 tetto, 4 tetto scuro, 5 legno della cuccia,
    // 6 ciotola, 7 acqua, 8 osso, 9 cespuglio scuro, 10 cespuglio, 11 pietra, 12 pallina, 13 ombra
    pal: ['#2f5a2e', '#4a8a3e', '#f2e8a0', '#c0442e', '#8a2e22', '#9a6a3c', '#a9b0bc', '#5aa0e0',
          '#efe9da', '#2a5530', '#3f7a3c', '#8d8a82', '#d9f24a', '#1c2a1e'],
    tondi: [12], // le palline: sempre "o"
    init: function (w) {
      var s = { prato: [], celle: [], posti: [], ostacoli: [], palle: [] }, i, j, k;
      // il prato a strisce (il tosaerba), con qualche fiorellino
      var L = Math.max(5, Math.round(w.rows / 9));
      for (j = 0; j < w.rows; j++) {
        var chiara = Math.floor(j / L) % 2 === 0;
        for (i = 0; i < w.cols; i++) {
          var h = hash2(i * 3 + 5, j * 7 + 1);
          if (h < (chiara ? 0.16 : 0.08)) s.prato.push(i, j, chiara ? 0.16 + 0.1 * h : 0.12, chiara ? 1 : 0, chiara ? 0.75 : 0.6);
          else if (h > 0.996) s.prato.push(i, j, 0.5, 2, 0.8);
        }
      }
      // la cuccia: tetto a due falde (visto da sopra), l'apertura verso il basso
      var cw = Math.round(clamp(w.cols * 0.08, 9, 14)), ch = Math.round(cw * 0.7), pc = place(w, cw * 0.7 + 2, [], 4);
      var cx = Math.round(pc.x - cw / 2), cy = Math.round(pc.y - ch / 2);
      for (j = 0; j < ch; j++) {
        for (i = 0; i < cw; i++) {
          var colmo = Math.abs(i - (cw - 1) / 2) < 0.6, bordo = j === ch - 1;
          s.celle.push(cx + i, cy + j, colmo ? 0.6 : bordo ? 0.3 : 0.42 + 0.08 * (j % 2), colmo ? 4 : bordo ? 5 : (i < cw / 2 ? 3 : 4), 1);
        }
      }
      s.ostacoli.push({ x: pc.x, y: pc.y, r: cw * 0.5 });
      s.posti.push({ x: pc.x, y: cy + ch + 3, th: Math.PI / 2, taken: null });
      // la ciotola e l'osso, accanto alla cuccia
      var bx = cx + cw + 3, by = cy + ch - 1;
      for (j = -2; j <= 2; j++) for (i = -2; i <= 2; i++) {
        var d = Math.sqrt(i * i + j * j);
        if (d < 1.3) s.celle.push(bx + i, by + j, 0.5, 7, 0.9); else if (d < 2.3) s.celle.push(bx + i, by + j, 0.55, 6, 0.9);
      }
      var ox = Math.floor(w.cols * (0.1 + 0.8 * w.rnd())), oy = Math.floor(w.rows * (0.1 + 0.8 * w.rnd()));
      [[0, 0], [1, 0], [2, 0], [-1, -1], [-1, 1], [3, -1], [3, 1]].forEach(function (q) { s.celle.push(ox + q[0], oy + q[1], 0.6, 8, 0.9); });
      // i cespugli, con l'ombra dove si sdraiano
      var n = clamp(Math.round(w.cols * w.rows / 4000), 2, 4);
      s.cespugli = [];
      for (k = 0; k < n; k++) {
        var r = 3.5 + w.rnd() * 2.5, p = place(w, r + 2, s.ostacoli, 4);
        s.cespugli.push({ x: p.x, y: p.y, r: r });
        s.ostacoli.push({ x: p.x, y: p.y, r: r * 0.8 });
        for (j = Math.floor(p.y - r - 1); j <= p.y + r + 1; j++) {
          for (i = Math.floor(p.x - r - 1); i <= p.x + r + 1; i++) {
            var dx = i + 0.5 - p.x, dy = j + 0.5 - p.y, dd = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
            var orlo = r * (0.85 + 0.15 * frattale(Math.cos(a) * 2 + k * 7, Math.sin(a) * 2, 2));
            if (dd < orlo) s.celle.push(i, j, 0.3 + 0.2 * (-dx - dy) / (r * 2) + 0.15 * frattale(i * 0.6, j * 0.6, 2), frattale(i * 0.5, j * 0.5, 2) > 0.55 ? 10 : 9, 1);
            else if (dd < orlo + 1.5 && dx + dy > 0) s.celle.push(i, j, 0.1, 13, 0.8); // l'ombra, in basso a destra
          }
        }
        s.posti.push({ x: p.x + r * 0.9, y: p.y + r * 0.9, th: w.rnd() * TAU, taken: null });
      }
      // le pietre del vialetto: una curva attraverso il prato
      var y0 = w.rows * (0.2 + 0.6 * w.rnd()), amp = w.rows * 0.15, fase = w.rnd() * TAU;
      for (var x = 2; x < w.cols; x += 6) {
        var py = y0 + amp * Math.sin(x * 0.04 + fase);
        if (w.clock && w.boxDist(x, py).d < 3) continue;
        for (j = -1; j <= 1; j++) for (i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 3) s.celle.push(Math.floor(x + i), Math.floor(py + j), 0.3 + 0.1 * hash2(x + i, j), 11, 0.85);
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      // le palline: rimbalzano un poco (si vedono più grandi in aria), rotolano e si fermano
      for (var k = 0; k < s.palle.length; k++) {
        var b = s.palle[k];
        if (b.preso) continue;
        b.salto = Math.max(0, b.salto - dt * 1.4);
        b.x += b.vx * dt; b.y += b.vy * dt;
        var attrito = Math.pow(0.45, dt);
        b.vx *= attrito; b.vy *= attrito;
        if (b.x < 1) { b.x = 1; b.vx = Math.abs(b.vx); } else if (b.x > w.cols - 1) { b.x = w.cols - 1; b.vx = -Math.abs(b.vx); }
        if (b.y < 1) { b.y = 1; b.vy = Math.abs(b.vy); } else if (b.y > w.rows - 1) { b.y = w.rows - 1; b.vy = -Math.abs(b.vy); }
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      drawCells(w, s.prato, C, A);
      drawCells(w, s.celle, C, A);
    },
    // le palline sopra i cani (quella in bocca si vede)
    over: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      for (var k = 0; k < s.palle.length; k++) {
        var b = s.palle[k], i = Math.floor(b.x), j = Math.floor(b.y);
        w.put(i, j, 0.9, C + 12, A, true);
        if (b.salto > 0.3 || b.preso) { w.put(i + 1, j, 0.7, C + 12, A, true); w.put(i, j + 1, 0.7, C + 12, A, true); w.put(i + 1, j + 1, 0.7, C + 12, A, true); }
        else if (!b.preso) w.put(i + 1, j + 1, 0.12, C + 13, A * 0.8); // l'ombra
      }
    },
    spots: function (w, s) { return s.posti; },
    obstacles: function (w, s) { return s.ostacoli; }
  };
  // ==== fine cani ====

