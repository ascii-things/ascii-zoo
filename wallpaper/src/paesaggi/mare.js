  // ==== paesaggio: mare ====
  // Mare di notte: la luna con i crateri, nuvole che le passano davanti, il riflesso che
  // tremola sulle onde e una barchetta a vela che attraversa.
  scena({
    id: 'mare', nome: 'Mare di notte',
    colori: ['#c8d2ff', '#787d96', '#fffae1', '#c8c4aa', '#fff0be', '#4678aa', '#325a8c', '#5a6e96', '#aa9678'],
    puntino: '#fffae1',
    init: function (w) {
      var s = { stelle: [], barca: w.cols * (w.rnd() * 0.5) - 10 };
      for (var k = 0; k < w.cols * w.rows / 70; k++) s.stelle.push(Math.floor(w.rnd() * w.cols), Math.floor(w.rnd() * w.rows * 0.5), w.rnd() * TAU);
      return s;
    },
    tick: function (w, dt, t, s) {
      s.barca += dt * 1.2;
      if (s.barca > w.cols + 12) s.barca = -12 - w.rnd() * w.cols * 0.5;
    },
    disegna: function (w, t, A, s) {
      var C = this.c0, W = w.cols, H = w.rows, oriz = Math.floor(H * 0.55), x, y, k;
      var lx = W * 0.72, ly = H * 0.22, r = Math.max(3, H * 0.1), tt = Math.floor(t * 8) / 8;
      for (k = 0; k < s.stelle.length; k += 3) {
        if (s.stelle[k + 1] >= oriz - 1) continue;
        var l = Math.sin(t * 1.3 + s.stelle[k + 2]) > 0 ? 0.45 : 0.25;
        w.put(s.stelle[k], s.stelle[k + 1], 0.12, C, A * l);
      }
      // nuvole lente (ricalcolate 8 volte al secondo); la luna resta davanti
      if (s.tNuvole !== tt || !s.nuvole || s.nuvole.length !== W * oriz) {
        s.tNuvole = tt;
        if (!s.nuvole || s.nuvole.length !== W * oriz) s.nuvole = new Float32Array(W * oriz);
        for (y = 0; y < oriz - 2; y++) for (x = 0; x < W; x++) s.nuvole[y * W + x] = frattale(x * 0.03 - tt * 0.04, y * 0.12, 4);
      }
      for (y = 0; y < oriz - 2; y++) {
        for (x = 0; x < W; x++) {
          var n = s.nuvole[y * W + x];
          if (n > 0.62) {
            var dens = Math.min(1, (n - 0.62) * 4);
            w.put(x, y, dens > 0.5 ? 0.4 : 0.15, C + 1, A * (dens > 0.5 ? 0.55 : 0.35));
          }
        }
      }
      // la luna: un disco con i crateri
      for (y = Math.floor(ly - r); y <= ly + r; y++) {
        for (x = Math.floor(lx - r); x <= lx + r; x++) {
          var d = Math.sqrt((x - lx) * (x - lx) + (y - ly) * (y - ly)) / r;
          if (d > 1) continue;
          var cratere = frattale(x * 0.35, y * 0.35, 3);
          w.put(x, y, cratere > 0.62 ? 0.55 : cratere > 0.5 ? 0.75 : 0.95, C + (cratere > 0.6 ? 3 : 2), A * (0.95 * (1 - Math.pow(d, 6)) + 0.05), true);
        }
      }
      // le onde, più grandi e più chiare man mano che si avvicinano, e il riflesso della luna
      for (y = oriz + 1; y < H; y++) {
        var dd = (y - oriz) / Math.max(1, H - oriz), freq = 0.5 - dd * 0.35, largo = r * (1 + dd * 2.5);
        for (x = 0; x < W; x++) {
          var dx = Math.abs(x - lx);
          if (dx < largo) {
            var trem = rumore(x * 0.6, y * 1.1 + tt * 2.2);
            if (trem > 0.42 + dx / largo * 0.4) { w.put(x, y, trem > 0.7 ? 0.7 : 0.4, C + 4, A * (trem > 0.7 ? 0.95 : 0.7)); continue; }
          }
          var v = Math.sin(x * freq + tt * (0.8 + dd) + y * 1.7) * 0.6 + (rumore(x * 0.08, y * 0.5 + tt * 0.3) - 0.5) * 1.2;
          if (v > 0.55) w.put(x, y, 0.35, C + 5, A * (0.35 + 0.35 * dd));
          else if (v > 0.2) w.put(x, y, 0.15, C + 6, A * (0.25 + 0.3 * dd));
        }
      }
      for (x = 0; x < W; x++) if (Math.abs(x - lx) > r * 1.2) w.put(x, oriz, 0.2, C + 7, A * 0.6);
      // la barchetta, scura contro il riflesso
      var barca = ['    |\\    ', '    | \\   ', '  __|__\\_ ', '  \\_____/ '];
      var by = oriz + Math.floor((H - oriz) * 0.3) - barca.length, dondolo = Math.round(Math.sin(t * 1.1) * 0.6);
      for (var i = 0; i < barca.length; i++) {
        for (var j = 0; j < barca[i].length; j++) {
          var ch = barca[i].charAt(j), bx = Math.floor(s.barca) + j, yy = by + i + (i >= 2 ? 0 : Math.min(0, dondolo));
          if (ch !== ' ') w.put(bx, yy, ch === '_' ? 0.45 : 0.75, C + 8, A * 0.9, true);
          else if (i >= 2 && j > 1 && j < 9) w.put(bx, yy, 0.05, C + 6, 0, true);
        }
      }
    }
  });
  // ==== fine mare ====

