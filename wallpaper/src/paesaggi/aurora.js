  // ==== paesaggio: aurora ====
  // Aurora: tende di luce verde e viola che ondeggiano sopra le montagne, stelle che
  // brillano e un lago che riflette tutto.
  scena({
    id: 'aurora', nome: 'Aurora',
    colori: ['#46ff96', '#28dcbe', '#5a8cff', '#be5ae6', '#c8d2ff', '#788cb4', '#d2dcf0', '#2a3248', '#3c5078'],
    puntino: '#46ff96',
    init: function (w) {
      var s = { stelle: [], creste: [] };
      var n = Math.round(w.cols * w.rows / 50), x;
      for (var k = 0; k < n; k++) s.stelle.push(Math.floor(w.rnd() * w.cols), Math.floor(w.rnd() * w.rows * 0.55), w.rnd() * TAU, 0.5 + 2 * w.rnd());
      // il profilo delle montagne (fisso)
      var lago = Math.floor(w.rows * 0.78);
      for (x = 0; x < w.cols; x++) s.creste.push(Math.min(lago - 1, Math.floor(w.rows * 0.58 + (frattale(x * 0.035, 11, 4) - 0.5) * w.rows * 0.36)));
      return s;
    },
    disegna: function (w, t, A, s) {
      var C = this.c0, W = w.cols, H = w.rows, lago = Math.floor(H * 0.78), x, y, k;
      for (k = 0; k < s.stelle.length; k += 4) {
        if (s.stelle[k + 1] >= s.creste[s.stelle[k]]) continue;
        var l = 0.5 + 0.5 * Math.sin(t * s.stelle[k + 3] + s.stelle[k + 2]);
        w.put(s.stelle[k], s.stelle[k + 1], l > 0.6 ? 0.35 : 0.12, C + 4, A * (l > 0.6 ? 0.6 : 0.35));
      }
      // le tende: per ogni colonna un bordo in basso che ondeggia e una luce che sale;
      // il cielo acceso si ricorda per il riflesso nel lago
      var cielo = s.cielo && s.cielo.length === W * H ? s.cielo : (s.cielo = new Float32Array(W * H));
      cielo.fill(0);
      var tt = Math.floor(t * 6) / 6; // le tende si muovono a scatti piccoli: meno celle da ridisegnare
      for (x = 0; x < W; x++) {
        var forza = clamp((frattale(x * 0.018 + tt * 0.025, tt * 0.04, 3) - 0.3) * 2.8, 0, 1);
        if (forza <= 0) continue;
        var bordo = H * 0.4 + (frattale(x * 0.012, tt * 0.05 + 3, 3) - 0.5) * H * 0.3;
        var lungo = H * (0.16 + 0.26 * forza), raggio = 0.55 + 0.45 * rumore(x * 0.45, tt * 0.8);
        var tinta = rumore(x * 0.05, tt * 0.1) * 0.15;
        for (k = 0; k < lungo; k++) {
          y = Math.floor(bordo) - k;
          if (y < 0 || y >= s.creste[x]) continue;
          var f = 1 - k / lungo, luce = forza * Math.pow(f, 1.3) * raggio;
          if (luce < 0.06) continue;
          luce = Math.round(luce * 6) / 6;
          var col = Math.min(3, Math.floor(((1 - f) * 0.9 + tinta) * 4));
          w.put(x, y, luce, C + col, A * Math.min(1, luce * 2));
          cielo[y * W + x] = luce + col * 2; // luce (0..1) + colore, per il riflesso
        }
      }
      // le montagne: la cresta, un po' di neve sulle cime più alte, il fianco scuro
      for (x = 0; x < W; x++) {
        var cima = s.creste[x], prima = s.creste[Math.max(0, x - 1)], dopo = s.creste[Math.min(W - 1, x + 1)];
        w.put(x, cima, prima > cima && dopo > cima ? 0.7 : 0.5, C + 5, A * 0.7);
        if (cima < H * 0.45) w.put(x, cima + 1, 0.35, C + 6, A * 0.5);
        for (y = cima + 2; y < lago; y += 2) if (hash2(x, y) < 0.35) w.put(x, y, 0.2, C + 7, A * 0.8);
      }
      // il lago riflette il cielo capovolto, increspato
      for (y = lago; y < H; y++) {
        var src = lago - 1 - (y - lago);
        for (x = 0; x < W; x++) {
          var sx = Math.floor(x + (rumore(x * 0.2, y * 0.9 + tt * 0.7) - 0.5) * 3);
          var c = src >= 0 && sx >= 0 && sx < W ? cielo[src * W + sx] : 0;
          if (c > 0.06) {
            var cc = Math.floor(c / 2), lu = c - cc * 2;
            w.put(x, y, lu * 0.6, C + cc, A * Math.min(1, lu * 0.9));
          } else if (rumore(x * 0.3, y * 1.7 + tt * 0.5) > 0.72) {
            w.put(x, y, 0.15, C + 8, A * 0.4);
          }
        }
      }
    }
  });
  // ==== fine aurora ====

