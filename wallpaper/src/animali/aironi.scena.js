  // ==== animale: aironi ====
  // Aironi: nidi di rametti con le uova. Gli aironi ci tornano, chiudono le ali
  // e covano; dopo un po' di cova le uova si schiudono.
  SCENES.aironi = {
    pal: ['#5a3d24', '#8f6a42', '#c9a77a', '#e4edf2', '#9fd0e0', '#ffe08a', '#ff9a3c', '#2c3a2c'],
    init: function (w) {
      var s = { nests: [], cells: [] }, n = clamp(Math.round(w.cols * w.rows / 4500), 2, 6);
      for (var k = 0; k < n; k++) {
        var r = 3.6 + w.rnd() * 1.6, p = place(w, r, s.nests, 6), eggs = [], ne = 2 + Math.floor(w.rnd() * 2);
        for (var e = 0; e < ne; e++) { var a = e / ne * TAU + w.rnd(); eggs.push(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24); }
        s.nests.push({ x: p.x, y: p.y, r: r, eggs: eggs, warm: 0, chicks: false, taken: null });
      }
      for (var j = 0; j < w.rows; j++) {
        for (var i = 0; i < w.cols; i++) if (hash2(i * 11 + 2, j * 7 + 9) < 0.025) s.cells.push(i, j, 0.09, 7, 0.5);
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      for (var q = 0; q < s.nests.length; q++) {
        var n = s.nests[q];
        if (n.taken && n.taken.perched) n.warm += dt;
        if (!n.chicks && n.warm > 25) { n.chicks = true; w.ripple(n.x, n.y, n.r + 2, 1, this.c0 + this.sc0 + 5); }
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      drawCells(w, s.cells, C, A);
      for (var q = 0; q < s.nests.length; q++) {
        var n = s.nests[q], R = n.r;
        for (var j = Math.floor(n.y - R); j <= Math.ceil(n.y + R); j++) {
          for (var i = Math.floor(n.x - R); i <= Math.ceil(n.x + R); i++) {
            var dx = i + 0.5 - n.x, dy = j + 0.5 - n.y, d = Math.sqrt(dx * dx + dy * dy) / R;
            if (d >= 1) continue;
            if (d > 0.52) w.put(i, j, 0.4 + 0.2 * hash2(i, j), C + (hash2(i * 7, j * 3) < 0.5 ? 0 : 1), A * 0.9);
            else w.put(i, j, 0.26, C + 2, A * 0.8);
          }
        }
        for (var e = 0; e < n.eggs.length; e += 2) {
          var ex = n.x + n.eggs[e], ey = n.y + n.eggs[e + 1];
          if (n.chicks) {
            w.put(Math.floor(ex), Math.floor(ey), 0.7, C + 5, A);
            if (Math.sin(t * 6 + e * 1.7) > 0.3) w.put(Math.floor(ex + 1), Math.floor(ey), 0.6, C + 6, A); // pio pio
          } else {
            w.put(Math.floor(ex), Math.floor(ey), 0.62, C + (e % 4 ? 4 : 3), A);
          }
        }
      }
    },
    spots: function (w, s) { return s.nests; }
  };
  // ==== fine aironi ====

