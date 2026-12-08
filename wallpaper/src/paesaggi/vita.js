  // ==== paesaggio: vita ====
  // Gioco della vita: le cellule di Conway cambiano colore invecchiando e lasciano una scia
  // quando muoiono; se il mondo si ferma, arriva una pioggia di cellule nuove.
  scena({
    id: 'vita', nome: 'Gioco della vita',
    colori: ['#78ffe6', '#5adc78', '#e6e65a', '#ff8c50', '#e65ac8', '#5a78a0'],
    puntino: '#5adc78',
    init: function (w) {
      var n = w.cols * w.rows, s = { viva: new Uint8Array(n), eta: new Uint16Array(n), scia: new Float32Array(n),
                                     resto: 0, storia: [], semina: 25 };
      for (var i = 0; i < n; i++) s.viva[i] = w.rnd() < 0.18 ? 1 : 0;
      return s;
    },
    // una macchia di cellule a caso in un punto a caso
    semina: function (w, s) {
      var W = w.cols, H = w.rows, r = Math.max(3, Math.floor(H / 6)), cx = Math.floor(w.rnd() * W), cy = Math.floor(w.rnd() * H);
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r * r || w.rnd() >= 0.4) continue;
          var i = ((cy + dy + H) % H) * W + (cx + dx + W) % W;
          if (!s.viva[i]) { s.viva[i] = 1; s.eta[i] = 0; }
        }
      }
    },
    generazione: function (w, s) {
      var W = w.cols, H = w.rows, viva = s.viva, nuova = new Uint8Array(W * H), quante = 0;
      for (var y = 0; y < H; y++) {
        var su = ((y + H - 1) % H) * W, qui = y * W, giu = ((y + 1) % H) * W;
        for (var x = 0; x < W; x++) {
          var sx = (x + W - 1) % W, dx = (x + 1) % W;
          var n = viva[su + sx] + viva[su + x] + viva[su + dx] + viva[qui + sx] + viva[qui + dx] + viva[giu + sx] + viva[giu + x] + viva[giu + dx];
          nuova[qui + x] = n === 3 || (n === 2 && viva[qui + x]) ? 1 : 0;
        }
      }
      for (var i = 0; i < W * H; i++) {
        if (nuova[i]) { quante++; s.eta[i] = viva[i] ? Math.min(65535, s.eta[i] + 1) : 0; }
        else if (viva[i]) s.scia[i] = 1;
      }
      s.viva = nuova;
      s.storia.push(quante);
      if (s.storia.length > 40) s.storia.shift();
      var fermo = s.storia.length === 40 && s.storia.every(function (q) { return Math.abs(q - quante) <= 6; });
      if (fermo || quante < W * H / 60) { this.semina(w, s); s.storia.length = 0; }
    },
    tick: function (w, dt, t, s) {
      s.resto = Math.min(s.resto + dt, 0.5);
      while (s.resto >= 1 / 8) { this.generazione(w, s); s.resto -= 1 / 8; }
      s.semina -= dt;
      if (s.semina <= 0) { this.semina(w, s); s.semina = 15 + 20 * w.rnd(); }
      for (var i = 0; i < s.scia.length; i++) if (s.scia[i] > 0) s.scia[i] = Math.max(0, s.scia[i] - dt * 0.8);
    },
    disegna: function (w, t, A, s) {
      var C = this.c0, W = w.cols, H = w.rows;
      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var i = y * W + x;
          if (s.viva[i]) {
            var e = s.eta[i];
            w.put(x, y, e < 2 ? 0.45 : e < 20 ? 0.7 : 0.9, C + Math.min(4, Math.floor(e / 12)), A * 0.9);
          } else if (s.scia[i] > 0.05) {
            w.put(x, y, 0.1, C + 5, A * Math.ceil(s.scia[i] * 3) / 3 * 0.4);
          }
        }
      }
    }
  });
  // ==== fine vita ====

