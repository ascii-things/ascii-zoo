  // ==== animale: granchi ====
  // Granchi: sabbia con le increspature, conchiglie, sassi (da aggirare) e
  // le impronte che i granchi lasciano camminando, che il tempo cancella.
  SCENES.granchi = {
    pal: ['#7d6848', '#c2a574', '#6d7280', '#a3a8b4', '#46503d', '#f1d9c4', '#e89aa8', '#a88c62'],
    init: function (w) {
      var s = { sand: [], rocks: [], cells: [], prints: [] }, i, j, k, n;
      for (j = 0; j < w.rows; j++) {
        for (i = 0; i < w.cols; i++) {
          var rr = Math.sin(i * 0.21 + j * 0.05 + Math.sin(j * 0.12 + i * 0.01) * 2.2), h = hash2(i * 7 + 3, j * 11 + 5);
          if (rr > 0.93 && h < 0.4) s.sand.push(i, j, 0.12 + (rr - 0.93) * 1.6, 1, 0.55);
          else if (h < 0.012) s.sand.push(i, j, 0.07, 0, 0.5);
        }
      }
      n = clamp(Math.round(w.cols * w.rows / 2600), 3, 9);
      for (k = 0; k < n; k++) {
        var r = 2.2 + w.rnd() * 3.2, p = place(w, r, s.rocks, 3);
        s.rocks.push({ x: p.x, y: p.y, r: r, p1: w.rnd() * TAU, p2: w.rnd() * TAU, moss: w.rnd() < 0.5 });
      }
      n = clamp(Math.round(w.cols * w.rows / 3000), 3, 9);
      for (k = 0; k < n; k++) {
        var sp2 = place(w, 1, s.rocks, 2), sc = w.rnd() < 0.5 ? 5 : 6;
        s.sand.push(Math.floor(sp2.x), Math.floor(sp2.y), 0.55, sc, 0.9, Math.floor(sp2.x) + 1, Math.floor(sp2.y), 0.4, sc, 0.8);
      }
      s.rocks.forEach(function (o) { rockCells(w, o, s.cells, 2, 3, 4); });
      return s;
    },
    tick: function (w, dt, t, s) {
      var sp = this, cs = w.creatures, q;
      for (q = 0; q < cs.length; q++) {
        var c = cs[q];
        if (c.kind !== sp || c.dying || c.sp < 0.5) continue;
        c._pt = (c._pt || 0) + dt * c.sp;
        if (c._pt < 1.6) continue;
        c._pt = 0;
        // un'impronta per lato, perpendicolare al passo
        var nx = Math.cos(c.th) * c.S * 0.32, ny = Math.sin(c.th) * c.S * 0.32;
        s.prints.push({ x: c.x + nx, y: c.y + ny, age: 0 }, { x: c.x - nx, y: c.y - ny, age: 0 });
      }
      for (q = s.prints.length - 1; q >= 0; q--) if ((s.prints[q].age += dt) > 12) s.prints.splice(q, 1);
      if (s.prints.length > 300) s.prints.splice(0, s.prints.length - 300);
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      drawCells(w, s.sand, C, A);
      for (var q = 0; q < s.prints.length; q++) {
        var p = s.prints[q];
        w.put(Math.floor(p.x), Math.floor(p.y), 0.14, C + 7, A * 0.7 * (1 - p.age / 12));
      }
      drawCells(w, s.cells, C, A);
    },
    obstacles: function (w, s) { return s.rocks; }
  };
  // ==== fine granchi ====

