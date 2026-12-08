  // ==== paesaggio: stelle ====
  // Stelle: si vola tra le stelle, che arrivano dal centro, crescono e lasciano una scia;
  // ogni tanto una stella cadente. (Lo stesso paesaggio dello screensaver, dreams/.)
  scena({
    id: 'stelle', nome: 'Stelle',
    colori: ['#dce6ff', '#b4c8ff', '#ffecc8', '#ffd2aa', '#7896ff', '#ffffff'],
    puntino: '#b4c8ff',
    init: function (w) {
      var s = { stelle: [], cadente: null };
      var n = clamp(Math.round(w.cols * w.rows / 16), 60, 900);
      for (var k = 0; k < n; k++) s.stelle.push(this.stella(w, 0.05 + 0.95 * w.rnd()));
      return s;
    },
    stella: function (w, z) {
      return { x: w.rnd() * 2 - 1, y: w.rnd() * 2 - 1, z: z, c: w.rnd() < 0.8 ? Math.floor(w.rnd() * 2) : 2 + Math.floor(w.rnd() * 2) };
    },
    tick: function (w, dt, t, s) {
      var vel = 0.05 * (1 + 0.4 * Math.sin(t * 0.07));
      s.vel = vel;
      for (var k = 0; k < s.stelle.length; k++) {
        var st = s.stelle[k];
        st.z -= vel * dt;
        if (st.z <= 0.03) s.stelle[k] = this.stella(w, 1);
      }
      if (!s.cadente && w.rnd() < dt / 12) {
        var sx = w.rnd() < 0.5;
        s.cadente = { x: (sx ? 0 : 0.5) * w.cols + w.rnd() * w.cols * 0.5, y: w.rnd() * w.rows * 0.3,
                      vx: (sx ? 1 : -1) * w.cols * 0.5, vy: w.rows * 0.3, vita: 1.3 };
      }
      if (s.cadente) {
        var c = s.cadente;
        c.x += c.vx * dt; c.y += c.vy * dt; c.vita -= dt;
        if (c.vita <= 0) s.cadente = null;
      }
    },
    disegna: function (w, t, A, s) {
      var C = this.c0, cx = w.cols / 2, cy = w.rows / 2, sc = Math.max(w.cols, w.rows) * 0.3;
      var ang = t * 0.012, sa = Math.sin(ang), ca = Math.cos(ang), vel = s.vel || 0.05;
      for (var k = 0; k < s.stelle.length; k++) {
        var st = s.stelle[k], z = Math.max(0.03, st.z);
        var rx = st.x * ca - st.y * sa, ry = st.x * sa + st.y * ca;
        var x = cx + rx / z * sc, y = cy + ry / z * sc;
        if (x < 0 || y < 0 || x >= w.cols || y >= w.rows) { s.stelle[k] = this.stella(w, 1); continue; }
        var vicino = 1 - z, luce = Math.max(0.35, Math.pow(vicino, 1.1));
        // pochi gradini di luminosità: le celle cambiano meno spesso
        var v = z > 0.7 ? 0.3 : z > 0.45 ? 0.55 : z > 0.22 ? 0.8 : 1;
        if (z < 0.4) {
          // la scia: da dove era poco fa a dove è adesso
          var z2 = z + vel * 0.6, px = cx + rx / z2 * sc, py = cy + ry / z2 * sc;
          var passi = Math.min(8, Math.ceil(Math.max(Math.abs(x - px), Math.abs(y - py))));
          for (var p = 1; p <= passi; p++) {
            var f = p / (passi + 1);
            w.put(Math.floor(px + (x - px) * f), Math.floor(py + (y - py) * f), 0.2, C + 4, A * luce * f * 0.8);
          }
        }
        w.put(Math.floor(x), Math.floor(y), v, C + st.c, A * Math.round(luce * 4) / 4);
      }
      if (s.cadente) {
        var c = s.cadente, l = Math.min(1, c.vita);
        for (var q = 0; q < 10; q++) {
          var g = q / 10;
          w.put(Math.floor(c.x - c.vx * g * 0.1), Math.floor(c.y - c.vy * g * 0.1), q ? 0.5 - g * 0.4 : 0.9, C + (q ? 4 : 5), A * l * (1 - g));
        }
      }
    }
  });
  // ==== fine stelle ====

