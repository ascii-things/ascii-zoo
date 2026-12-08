  // ==== paesaggio: fuoco ====
  // Falò: il fuoco a propagazione di calore, con le braci che salgono, la legna e i sassi.
  scena({
    id: 'fuoco', nome: 'Falò',
    colori: ['#3c0804', '#aa1e08', '#eb5a14', '#ffa028', '#ffe178', '#fffaeb', '#ff9632', '#784623', '#c8642a', '#6e6e78'],
    puntino: '#ffa028',
    init: function (w) {
      var W = w.cols, H = w.rows;
      return { calore: new Float32Array(W * (H + 2)), braci: [], resto: 0 };
    },
    // un passo della simulazione, a ritmo fisso (30 al secondo)
    simula: function (w, s, t) {
      var W = w.cols, H = w.rows, cal = s.calore, base = Math.floor(H * 0.88), centro = W / 2;
      var largo = Math.max(6, W * 0.15), x, y;
      for (y = base; y < base + 2; y++) {
        for (x = 0; x < W; x++) {
          var d = Math.abs((x - centro) / largo), forza = Math.max(0, 1 - d * d);
          cal[y * W + x] = w.rnd() < 0.7 ? Math.min(1, forza * (0.7 + 0.6 * rumore(x * 0.35, t * 3))) : 0;
        }
      }
      var raffredda = 2.6 / H, vento = (rumore(t * 0.3, 7) - 0.5) * 1.5;
      for (y = 0; y < base; y++) {
        for (x = 0; x < W; x++) {
          var sx = Math.round(x + vento * w.rnd());
          var a = clamp(sx - 1, 0, W - 1), b = clamp(sx, 0, W - 1), c = clamp(sx + 1, 0, W - 1);
          var r1 = (y + 1) * W, r2 = Math.min(H + 1, y + 2) * W;
          var v = (cal[r1 + a] + cal[r1 + b] + cal[r1 + c] + cal[r2 + b]) / 4 - raffredda * (0.6 + w.rnd() * 0.8);
          cal[y * W + x] = v > 0 ? v : 0;
        }
      }
      if (w.rnd() < 0.3 && s.braci.length < 60) {
        s.braci.push({ x: centro + (w.rnd() - 0.5) * largo * 1.2, y: base * 0.75, vx: (w.rnd() - 0.5) * 6, vita: 1.5 + 2.5 * w.rnd() });
      }
    },
    tick: function (w, dt, t, s) {
      s.resto = Math.min(s.resto + dt, 4 / 30);
      while (s.resto >= 1 / 30) { this.simula(w, s, t); s.resto -= 1 / 30; }
      for (var k = s.braci.length - 1; k >= 0; k--) {
        var b = s.braci[k];
        b.y -= 6 * dt; b.x += (b.vx + Math.sin(t * 2 + b.y * 0.3) * 2) * dt; b.vita -= dt;
        if (b.vita <= 0 || b.y < 0) s.braci.splice(k, 1);
      }
    },
    disegna: function (w, t, A, s) {
      var C = this.c0, W = w.cols, H = w.rows, base = Math.floor(H * 0.88), cal = s.calore, x, y;
      for (y = 0; y < base; y++) {
        for (x = 0; x < W; x++) {
          var v = cal[y * W + x];
          if (v <= 0.05) continue;
          // sei colori dal rosso scuro al bianco; la luce a gradini
          w.put(x, y, Math.round(Math.pow(v, 0.8) * 8) / 8, C + Math.min(5, Math.floor(v * 6)), A * Math.min(1, Math.round(v * 1.6 * 4) / 4 + 0.25));
        }
      }
      for (var k = 0; k < s.braci.length; k++) {
        var b = s.braci[k], f = Math.min(1, b.vita / 2);
        w.put(Math.floor(b.x), Math.floor(b.y), f > 0.6 ? 0.7 : 0.3, C + 6, A * f);
      }
      // la legna: tronchi incrociati, accesi dalle braci
      var centro = Math.floor(W / 2), largo = Math.floor(W * 0.11);
      for (var i = 0; i < 4 && base + i < H; i++) {
        y = base + i;
        for (x = centro - largo + i * 2; x < centro + largo - i * 2; x++) {
          var acceso = cal[base * W + clamp(x, 0, W - 1)];
          w.put(x, y, (x + y) % 7 === 0 ? 0.45 : i === 0 ? 0.3 : 0.8, acceso > 0.5 ? C + 8 : C + 7, A * (0.6 + acceso * 0.4), true);
        }
      }
      // i sassi intorno
      var sassi = [centro - largo - 3, centro - largo - 1, centro + largo, centro + largo + 2];
      for (var q = 0; q < sassi.length; q++) {
        y = base + 2 + (q % 2);
        w.put(sassi[q], y, 0.6, C + 9, A * 0.7);
        w.put(sassi[q] + 1, y, 0.6, C + 9, A * 0.7);
      }
    }
  });
  // ==== fine fuoco ====

