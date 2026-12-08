  // ==== animale: gatti ====
  // Gatti: un salotto visto dall'alto. Parquet a listoni, un tappeto con la cornice, i
  // cuscini dove i gatti dormono, gomitoli che rotolano quando li si tocca e lasciano il
  // filo, le tane dei topi nei muri ai bordi. I topi arrivati con un clic corrono verso
  // la tana più sicura, a zig-zag, lontano dai gatti.
  // la tana dove conviene andare: vicina al topo, lontana dai gatti
  function tanaSicura(s, m, w, sp) {
    var best = null, bs = 1e9;
    for (var k = 0; k < s.tane.length; k++) {
      var h = s.tane[k], d = Math.sqrt((h.x - m.x) * (h.x - m.x) + (h.y - m.y) * (h.y - m.y)), gatto = 1e9;
      for (var n = 0; n < w.creatures.length; n++) {
        var c = w.creatures[n];
        if (c.kind !== sp || c.dying || c.perched) continue;
        gatto = Math.min(gatto, Math.sqrt((h.x - c.x) * (h.x - c.x) + (h.y - c.y) * (h.y - c.y)));
      }
      var v = d - 0.7 * Math.min(gatto, 40);
      if (v < bs) { bs = v; best = h; }
    }
    return best;
  }
  // un topolino di poche celle: corpo, testa a punta, orecchie, coda
  function disegnaTopo(w, m, C, A) {
    var cs = Math.cos(m.th), sn = Math.sin(m.th), R = 6, x0 = Math.floor(m.x - R), y0 = Math.floor(m.y - R), k = 1 / 1.5;
    for (var j = y0; j <= y0 + 2 * R; j++) {
      for (var i = x0; i <= x0 + 2 * R; i++) {
        var dx = i + 0.5 - m.x, dy = j + 0.5 - m.y, u = (dx * cs + dy * sn) * k, v = (dy * cs - dx * sn) * k, av = v < 0 ? -v : v;
        var col = -1, val = 0.8;
        if (u > 0.5 && u < 1.9 && av < 0.6 * (1.9 - u)) { col = u > 1.5 ? 14 : 12; val = 0.85; }   // testa e naso
        else if ((u - 0.35) * (u - 0.35) + (av - 0.62) * (av - 0.62) < 0.2) { col = 14; val = 0.7; } // orecchie
        else if ((u + 0.25) * (u + 0.25) / 1.44 + v * v / 0.56 < 1) { col = u < -0.6 ? 13 : 12; val = 0.85; } // corpo
        else if (u < -1.2 && u > -3.8 && Math.abs(v - 0.5 * Math.sin(m.ph * 0.4 + u * 1.3) * (-1.2 - u) * 0.4) < 0.42) { col = 14; val = 0.4; } // coda
        if (col >= 0) w.put(i, j, val, C + col, A, true);
      }
    }
  }
  SCENES.gatti = {
    // 0 giunti del parquet, 1 venature, 2 tappeto rosso, 3 cornice oro, 4 tappeto blu,
    // 5-7 cuscini, 8-9 gomitoli, 10 tana, 11 bordo della tana, 12-13 topo, 14 rosa
    pal: ['#3a281a', '#6b4a2e', '#8f3b3b', '#d6a54e', '#3d5c8c', '#6b7cff', '#d0648f', '#4fae57',
          '#e45bd0', '#5aa7ff', '#0e0b08', '#9a7a52', '#b9bcc6', '#7d818d', '#f4a6c8'],
    init: function (w) {
      var s = { pav: [], tappeto: [], cuscini: [], gomitoli: [], tane: [], topi: [], filo: [], celle: [] }, i, j, k, n;
      // parquet: listoni orizzontali alti 4 righe, giunti sfalsati, qualche venatura
      for (j = 0; j < w.rows; j++) {
        var fila = Math.floor(j / 4), riga = j % 4, sfasa = Math.floor(hash2(fila, 7) * 26);
        for (i = 0; i < w.cols; i++) {
          var h = hash2(i * 5 + 11, j * 7 + 3);
          if (riga === 3) { if (h < 0.6) s.pav.push(i, j, 0.1 + 0.08 * h, 0, 0.7); }
          else if ((i + sfasa) % 26 === 0) s.pav.push(i, j, 0.12, 0, 0.7);
          else if (Math.sin(i * 0.31 + fila * 2.1 + Math.sin(i * 0.05 + fila) * 3) > 0.985 && h < 0.7) s.pav.push(i, j, 0.09, 1, 0.6);
        }
      }
      // il tappeto ovale, intrecciato: anelli di tre colori, tenui, in un posto a caso
      var cx = w.cols * (0.3 + 0.4 * w.rnd()), cy = w.rows * (0.35 + 0.3 * w.rnd());
      var hw = Math.min(w.cols * 0.24, 36), hh = Math.min(w.rows * 0.26, 17);
      for (j = Math.floor(cy - hh); j <= Math.ceil(cy + hh); j++) {
        for (i = Math.floor(cx - hw); i <= Math.ceil(cx + hw); i++) {
          var ex = (i + 0.5 - cx) / hw, ey = (j + 0.5 - cy) / hh, e = Math.sqrt(ex * ex + ey * ey);
          if (e >= 1) continue;
          var anello = Math.floor(e * 9), h2 = hash2(i * 3 + 1, j * 13 + 7);
          // la treccia: una cella sì e una no lungo ogni anello, l'anello di fuori pieno
          if (anello < 8 && (h2 < 0.45 || (i + j + anello) % 2)) continue;
          s.tappeto.push(i, j, anello === 8 ? 0.26 : 0.12 + 0.08 * h2, [2, 3, 4][anello % 3], anello === 8 ? 0.7 : 0.6);
        }
      }
      // le tane dei topi: nel muro, ai bordi (una in basso, una a sinistra, una a destra)
      s.tane.push({ x: w.cols * (0.15 + 0.7 * w.rnd()), y: w.rows - 0.5, th: -Math.PI / 2 });
      s.tane.push({ x: 0.5, y: w.rows * (0.2 + 0.6 * w.rnd()), th: 0 });
      s.tane.push({ x: w.cols - 0.5, y: w.rows * (0.2 + 0.6 * w.rnd()), th: Math.PI });
      if (w.cols > 150) s.tane.push({ x: w.cols * (0.15 + 0.7 * w.rnd()), y: 0.5, th: Math.PI / 2 });
      s.tane.forEach(function (h) {
        for (var jj = Math.floor(h.y - 3); jj <= h.y + 3; jj++) {
          for (var ii = Math.floor(h.x - 3); ii <= h.x + 3; ii++) {
            var dx = ii + 0.5 - h.x, dy = jj + 0.5 - h.y, d = Math.sqrt(dx * dx + dy * dy);
            if (dx * Math.cos(h.th) + dy * Math.sin(h.th) < -0.2) continue;
            if (d < 1.9) s.celle.push(ii, jj, 0.08, 10, 1);
            else if (d < 2.8) s.celle.push(ii, jj, 0.4, 11, 0.85);
          }
        }
      });
      // cuscini tondi (dove dormono i gatti)
      n = clamp(Math.round(w.cols * w.rows / 2200), 3, 7);
      for (k = 0; k < n; k++) {
        var r = 2.7 + w.rnd() * 1.1, p = place(w, r + 1, s.cuscini, 4);
        s.cuscini.push({ x: p.x, y: p.y, r: r, col: 5 + Math.floor(w.rnd() * 3), taken: null });
      }
      s.cuscini.forEach(function (q) {
        for (var jj = Math.floor(q.y - q.r - 1); jj <= q.y + q.r + 1; jj++) {
          for (var ii = Math.floor(q.x - q.r - 1); ii <= q.x + q.r + 1; ii++) {
            var dx = ii + 0.5 - q.x, dy = jj + 0.5 - q.y, d = Math.sqrt(dx * dx + dy * dy) / q.r;
            if (d >= 1) continue;
            // il bordo imbottito, la cucitura, il bottone in mezzo
            var v = d > 0.78 ? 0.36 : Math.abs(d - 0.5) < 0.1 ? 0.12 : d < 0.18 ? 0.4 : 0.2;
            s.celle.push(ii, jj, v, q.col, 0.75);
          }
        }
      });
      // gomitoli
      for (k = 0, n = w.cols * w.rows > 6000 ? 2 : 1; k < n; k++) {
        var gp = place(w, 2, s.cuscini, 3);
        s.gomitoli.push({ x: gp.x, y: gp.y, vx: 0, vy: 0, r: 1.4, rot: 0, col: 8 + k, strada: 0 });
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      var sp = this, cs = w.creatures, C = this.c0 + this.sc0, k, n, c;
      // di ritorno dopo un altro sfondo: i topi di allora non ci sono più
      if (s.ultimo !== undefined && t - s.ultimo > 1) s.topi = s.topi.filter(function (m) { return m.nato >= s.ultimo; });
      s.ultimo = t;
      // gomitoli: rotolano, rallentano, rimbalzano sui muri, lasciano il filo
      for (k = 0; k < s.gomitoli.length; k++) {
        var g = s.gomitoli[k];
        for (n = 0; n < cs.length; n++) {
          c = cs[n];
          if (c.kind !== sp || c.dying || c.perched || c.sp < 0.5) continue;
          var dx = g.x - c.x, dy = g.y - c.y, R = g.r + c.S * 0.3, d2 = dx * dx + dy * dy;
          if (d2 < R * R && d2 > 1e-4) { var d = Math.sqrt(d2); g.vx += dx / d * c.sp * 2 * dt; g.vy += dy / d * c.sp * 2 * dt; }
        }
        var att = Math.pow(0.35, dt);
        g.vx *= att; g.vy *= att;
        g.x += g.vx * dt; g.y += g.vy * dt;
        if (g.x < 1.5) { g.x = 1.5; g.vx = Math.abs(g.vx) * 0.6; } else if (g.x > w.cols - 1.5) { g.x = w.cols - 1.5; g.vx = -Math.abs(g.vx) * 0.6; }
        if (g.y < 1.5) { g.y = 1.5; g.vy = Math.abs(g.vy) * 0.6; } else if (g.y > w.rows - 1.5) { g.y = w.rows - 1.5; g.vy = -Math.abs(g.vy) * 0.6; }
        var v = Math.sqrt(g.vx * g.vx + g.vy * g.vy);
        g.rot += v * dt / g.r;
        if ((g.strada += v * dt) > 0.9) { g.strada = 0; s.filo.push({ x: g.x, y: g.y, col: g.col, age: 0 }); }
      }
      for (k = s.filo.length - 1; k >= 0; k--) if ((s.filo[k].age += dt) > 40) s.filo.splice(k, 1);
      if (s.filo.length > 240) s.filo.splice(0, s.filo.length - 240);
      // topi
      for (k = s.topi.length - 1; k >= 0; k--) {
        var m = s.topi[k];
        m.ph += dt * (6 + m.sp * 2);
        if (m.preso) {
          // in bocca a un gatto: lo muove lui (se il gatto se ne va, il topo è libero)
          if (m.preso.dying || m.preso.preso !== m) m.preso = null;
          else continue;
        }
        if (m.dentro > 0) { if ((m.dentro += dt) > 0.6) s.topi.splice(k, 1); continue; }
        m.a = Math.min(1, m.a + dt * 4);
        if (m.libero > 0) m.libero -= dt;
        if (!m.tana || (m.scegli -= dt) <= 0) { m.tana = tanaSicura(s, m, w, sp); m.scegli = 1.2; }
        var hx = m.tana.x - m.x, hy = m.tana.y - m.y, hd = Math.sqrt(hx * hx + hy * hy) || 1, ax = hx / hd, ay = hy / hd, paura = 0;
        for (n = 0; n < cs.length; n++) {
          c = cs[n];
          if (c.kind !== sp || c.dying || c.perched) continue;
          var ex = m.x - c.x, ey = m.y - c.y, e = Math.sqrt(ex * ex + ey * ey) || 1, Rg = 5 + c.S;
          if (e < Rg) { var f = (1 - e / Rg) * 2.4; ax += ex / e * f; ay += ey / e * f; paura = Math.max(paura, 1 - e / Rg); }
        }
        // a zig-zag, di più se un gatto è vicino
        var zz = Math.sin(t * 6.5 + m.seed * 20) * (0.25 + 0.9 * paura);
        steer(m, Math.atan2(ay, ax) + zz, 10, dt);
        var vv = m.a < 1 ? 2 : 7 + 5 * paura + (m.prese >= 3 ? 2 : 0);
        m.sp += (vv - m.sp) * Math.min(1, 6 * dt);
        advance(m, dt);
        m.x = clamp(m.x, 0.5, w.cols - 0.5); m.y = clamp(m.y, 0.5, w.rows - 0.5);
        if (hd < 1.4) { m.dentro = 0.01; w.ripple(m.tana.x, m.tana.y, 2.4, 0.6, C + 11); }
        else if (t - m.nato > 90) m.dentro = 0.01;
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0, k;
      drawCells(w, s.pav, C, A);
      drawCells(w, s.tappeto, C, A);
      for (k = 0; k < s.filo.length; k++) {
        var f = s.filo[k];
        w.put(Math.floor(f.x), Math.floor(f.y), 0.2, C + f.col, A * 0.7 * (1 - f.age / 40));
      }
      drawCells(w, s.celle, C, A);
      for (k = 0; k < s.gomitoli.length; k++) {
        var g = s.gomitoli[k];
        for (var j = Math.floor(g.y - 2); j <= g.y + 2; j++) {
          for (var i = Math.floor(g.x - 2); i <= g.x + 2; i++) {
            var dx = i + 0.5 - g.x, dy = j + 0.5 - g.y, d = Math.sqrt(dx * dx + dy * dy) / g.r;
            if (d >= 1) continue;
            // i giri del filo, che girano con il gomitolo
            var giro = Math.sin((dx * Math.cos(g.rot) + dy * Math.sin(g.rot)) * 4);
            w.put(i, j, giro > 0.3 ? 0.75 : 0.5, C + g.col, A);
          }
        }
      }
    },
    over: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      for (var k = 0; k < s.topi.length; k++) {
        var m = s.topi[k];
        disegnaTopo(w, m, C, A * m.a * (m.dentro > 0 ? Math.max(0, 1 - m.dentro * 2) : 1));
      }
    },
    spots: function (w, s) { return s.cuscini; }
  };
  // ==== fine gatti ====

