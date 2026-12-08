  // ==== animale: uccellini ====
  // Uccellini: una piazza vista dall'alto. Il selciato a ventaglio, una fontana tonda con
  // l'acqua che tremola e lo zampillo, una panchina, uno o due alberi (le chiome viste da
  // sopra) e qualche foglia caduta. Gli uccellini si posano sul bordo della fontana, sulla
  // panchina e sulle chiome.
  SCENES.uccellini = {
    // 0 pietra scura, 1 pietra chiara, 2 fughe, 3 pietra della fontana, 4 acqua, 5 acqua chiara,
    // 6 legno della panchina, 7 ferro, 8 chioma scura, 9 chioma chiara, 10-11 foglie cadute
    pal: ['#3d4047', '#5b5f69', '#27292e', '#9a9ea8', '#2f6fb0', '#9ccbf2', '#a3713f', '#30333a',
          '#2c6638', '#4e9a48', '#c98d38', '#b5533a'],
    init: function (w) {
      var s = { selciato: [], celle: [], posti: [], ostacoli: [], fontana: null }, i, j, k;
      // il selciato: archi intorno a centri sparsi (i ventagli dei sampietrini)
      var P = 9;
      function centro(a, b) { return [(a + 0.5 + 0.25 * (hash2(a * 7 + 3, b * 5 + 1) - 0.5)) * P * 1.6, (b + 0.5 + 0.25 * (hash2(a * 3 + 9, b * 11 + 2) - 0.5)) * P]; }
      for (j = 0; j < w.rows; j++) {
        for (i = 0; i < w.cols; i++) {
          var ga = Math.floor((i + 0.5) / (P * 1.6)), gb = Math.floor((j + 0.5) / P), d1 = 1e9, d2 = 1e9;
          for (var b = -1; b <= 1; b++) {
            for (var a = -1; a <= 1; a++) {
              var p = centro(ga + a, gb + b), dx = i + 0.5 - p[0], dy = (j + 0.5 - p[1]) * 1.6, d = Math.sqrt(dx * dx + dy * dy);
              if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
            }
          }
          var h = hash2(i * 5 + 1, j * 9 + 4), arco = (d1 / 2.1) % 1;
          if (d2 - d1 < 0.9 || arco < 0.2) { if (h < 0.6) s.selciato.push(i, j, 0.1 + 0.05 * h, 2, 0.8); }
          else if (h < 0.05) s.selciato.push(i, j, 0.1 + h * 2, h < 0.02 ? 1 : 0, 0.6);
        }
      }
      // la fontana: un anello di pietra, l'acqua dentro, lo zampillo nel mezzo
      var r = clamp(Math.min(w.cols, w.rows) * 0.11, 5, 9), pf = place(w, r + 2, [], 4);
      s.fontana = { x: pf.x, y: pf.y, r: r };
      s.ostacoli.push({ x: pf.x, y: pf.y, r: r - 0.5 });
      for (j = Math.floor(pf.y - r - 1); j <= pf.y + r + 1; j++) {
        for (i = Math.floor(pf.x - r - 1); i <= pf.x + r + 1; i++) {
          var fd = Math.sqrt((i + 0.5 - pf.x) * (i + 0.5 - pf.x) + (j + 0.5 - pf.y) * (j + 0.5 - pf.y));
          if (fd < r + 0.6 && fd >= r - 1.1) s.celle.push(i, j, 0.45 + 0.15 * hash2(i, j) + (i + j < pf.x + pf.y ? 0.08 : 0), 3, 0.95);
        }
      }
      for (k = 0; k < 6; k++) {
        var an = k / 6 * TAU + 0.3;
        s.posti.push({ x: pf.x + Math.cos(an) * (r + 0.2), y: pf.y + Math.sin(an) * (r + 0.2), th: an + Math.PI, taken: null });
      }
      // la panchina: assi di legno, i piedi di ferro
      var bw = Math.round(clamp(w.cols * 0.08, 9, 14)), pb = place(w, bw * 0.6 + 1, s.ostacoli.concat([s.fontana]), 4);
      var bx = Math.round(pb.x - bw / 2), by = Math.round(pb.y - 1);
      for (j = 0; j < 3; j++) {
        for (i = 0; i < bw; i++) {
          var ferro = i === 0 || i === bw - 1;
          s.celle.push(bx + i, by + j, ferro ? 0.45 : j === 1 ? 0.3 : 0.5 + 0.1 * hash2(bx + i, j), ferro ? 7 : 6, 1);
        }
      }
      s.ostacoli.push({ x: pb.x, y: pb.y, r: bw * 0.4 });
      for (k = 0; k < 3; k++) s.posti.push({ x: bx + 2 + k * (bw - 4) / 2, y: by + 0.5, th: -Math.PI / 2 + (k - 1) * 0.4, taken: null });
      // gli alberi: chiome tonde, con il bordo frastagliato e la luce da in alto a sinistra
      s.chiome = [];
      var na = w.cols * w.rows > 6000 ? 2 : 1;
      for (k = 0; k < na; k++) {
        var rc = clamp(Math.min(w.cols, w.rows) * 0.1, 5, 9), pc = place(w, rc + 1, s.ostacoli.concat([s.fontana]), 2);
        s.chiome.push({ x: pc.x, y: pc.y, r: rc });
        s.posti.push({ x: pc.x - rc * 0.3, y: pc.y - rc * 0.2, th: w.rnd() * TAU, taken: null });
        s.posti.push({ x: pc.x + rc * 0.35, y: pc.y + rc * 0.25, th: w.rnd() * TAU, taken: null });
      }
      // foglie cadute
      for (k = 0; k < w.cols * w.rows / 260; k++) {
        var fx = Math.floor(w.rnd() * w.cols), fy = Math.floor(w.rnd() * w.rows);
        s.celle.push(fx, fy, 0.35 + 0.2 * w.rnd(), w.rnd() < 0.6 ? 10 : 11, 0.7);
      }
      return s;
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0, f = s.fontana, i, j;
      drawCells(w, s.selciato, C, A);
      drawCells(w, s.celle, C, A);
      // l'acqua: onde che girano piano, ricalcolate 6 volte al secondo
      var tt = Math.floor(t * 6) / 6, r = f.r - 1.1;
      for (j = Math.floor(f.y - r); j <= f.y + r; j++) {
        for (i = Math.floor(f.x - r); i <= f.x + r; i++) {
          var dx = i + 0.5 - f.x, dy = j + 0.5 - f.y, d = Math.sqrt(dx * dx + dy * dy);
          if (d >= r) continue;
          var onda = Math.sin(d * 1.6 - tt * 3) * 0.5 + rumore(i * 0.4 + tt * 0.5, j * 0.4) - 0.5;
          if (d < 1.3) w.put(i, j, 0.7 + 0.2 * Math.sin(tt * 9 + i), C + 5, A);
          else w.put(i, j, onda > 0.35 ? 0.45 : 0.22, onda > 0.35 ? C + 5 : C + 4, A * (onda > 0.35 ? 0.8 : 0.7));
        }
      }
      // gli schizzi dello zampillo
      for (var k = 0; k < 5; k++) {
        var a = hash2(k, Math.floor(t * 4)) * TAU, rr = 1.5 + 1.5 * hash2(k + 9, Math.floor(t * 4));
        w.put(Math.floor(f.x + Math.cos(a) * rr), Math.floor(f.y + Math.sin(a) * rr), 0.6, C + 5, A * 0.8);
      }
    },
    // le chiome sopra gli uccellini che passano sotto (quelli posati in cima si disegnano sopra:
    // put tiene la cella più luminosa)
    over: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      for (var k = 0; k < s.chiome.length; k++) {
        var q = s.chiome[k], R = q.r + 1;
        for (var j = Math.floor(q.y - R); j <= q.y + R; j++) {
          for (var i = Math.floor(q.x - R); i <= q.x + R; i++) {
            var dx = i + 0.5 - q.x, dy = j + 0.5 - q.y, d = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
            var bordo = q.r * (0.85 + 0.15 * frattale(Math.cos(a) * 2 + k * 5, Math.sin(a) * 2 + t * 0.05, 2));
            if (d >= bordo) continue;
            var luce = (-dx - dy) / (q.r * 1.4), foglia = frattale(i * 0.5, j * 0.5, 2);
            w.put(i, j, 0.28 + 0.2 * luce + 0.15 * foglia, foglia + 0.2 * luce > 0.55 ? C + 9 : C + 8, A * 0.9);
          }
        }
      }
    },
    spots: function (w, s) { return s.posti; },
    obstacles: function (w, s) { return s.ostacoli; }
  };
  // ==== fine uccellini ====
