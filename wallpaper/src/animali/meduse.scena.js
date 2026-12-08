  // ==== animale: meduse ====
  // Meduse: fondale con raggi di luce che scendono e bolle che salgono.
  // Le meduse spostano le bolle; contro l'orologio le bolle scoppiano.
  SCENES.meduse = {
    pal: ['#bfe8ff', '#16304f', '#2f5f8f'],
    init: function (w) {
      var s = { bubbles: [], rays: [], acc: 0 };
      for (var j = 0; j < w.rows; j++) {
        for (var i = 0; i < w.cols; i++) if (hash2(i * 13 + 5, j * 3 + 11) < 0.07) s.rays.push(i, j);
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      var sp = this, cs = w.creatures, C = this.c0 + this.sc0, b, q;
      s.acc += dt * w.cols * 0.012;
      while (s.acc >= 1 && s.bubbles.length < 260) {
        s.acc -= 1;
        var r = 0.3 + Math.pow(w.rnd(), 3) * 1.4;
        s.bubbles.push({ x: w.rnd() * w.cols, y: w.rows + 1 + w.rnd() * 3, r: r, vy: -(1.3 + w.rnd() * 1.2) * (1 + r * 0.6),
                         ph: w.rnd() * TAU, amp: 0.3 + w.rnd() * 0.6, vx: 0 });
      }
      if (s.acc > 1) s.acc = 1;
      for (q = s.bubbles.length - 1; q >= 0; q--) {
        b = s.bubbles[q];
        b.y += b.vy * dt;
        b.x += (Math.sin(t * 1.8 + b.ph) * b.amp + b.vx) * dt;
        b.vx *= Math.pow(0.2, dt);
        for (var n = 0; n < cs.length; n++) {
          var c = cs[n];
          if (c.kind !== sp || c.dying) continue;
          var dx = b.x - c.x, dy = b.y - c.y, R = c.S * 0.5 + b.r, d2 = dx * dx + dy * dy;
          if (d2 < R * R && d2 > 1e-4) { var d = Math.sqrt(d2); b.vx += dx / d * 8 * dt * (1 + c.sp); }
        }
        var pop = b.y < -2;
        if (!pop && w.clock && w.boxDist(b.x, b.y).d < b.r) { pop = true; w.ripple(b.x, b.y, 1.2 + b.r, 0.6, C); }
        if (pop) s.bubbles.splice(q, 1);
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0, rays = s.rays;
      for (var k = 0; k < rays.length; k += 2) {
        var i = rays[k], j = rays[k + 1], band = Math.sin((i * 0.9 - j * 0.45) * 0.07 + t * 0.12);
        if (band > 0.8) w.put(i, j, 0.08 + (band - 0.8) * 0.5, C + (band > 0.93 ? 2 : 1), A * 0.5);
      }
    },
    over: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      for (var q = 0; q < s.bubbles.length; q++) {
        var b = s.bubbles[q];
        if (b.r < 0.8) { w.put(Math.floor(b.x), Math.floor(b.y), b.r < 0.5 ? 0.3 : 0.62, C, A * 0.75); continue; }
        var n = Math.ceil(TAU * b.r * 1.6);
        for (var k = 0; k < n; k++) {
          var a = k / n * TAU;
          w.put(Math.floor(b.x + Math.cos(a) * b.r), Math.floor(b.y + Math.sin(a) * b.r), 0.3, C, A * 0.7);
        }
        w.put(Math.floor(b.x - b.r * 0.4), Math.floor(b.y - b.r * 0.4), 0.62, C, A * 0.8); // riflesso
      }
    }
  };
  // ==== fine meduse ====

