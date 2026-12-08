  // ==== animale: rane ====
  SPECIES.push({
    id: 'rane', label: 'Rane', dot: '#6fdc44',
    pal: ['#f6ffe9', '#a2ec6c', '#62cf3c', '#3c9a2c'],
    dens: 620, min: 6, max: 22, smin: 5, smax: 15, off: -0.3, rad: 1.08,
    perch: 0.5,
    spawn: function (c, w) {
      c.th = w.rnd() * TAU; c.state = 0; c.timer = w.rnd() * 4; c.air = 0; c.pend = 0; c.u = 0;
    },
    update: function (c, dt, t, w) {
      c.ph += 2.4 * dt;
      if (c.perched) return; // seduta sull'orologio
      if (c.state === 0) {
        c.timer -= dt;
        if (c.timer <= 0) {
          var hop;
          if (c.pend > 0) {
            c.th = c.fleeTh + (w.rnd() - 0.5) * 0.9; hop = c.S * (3.6 + w.rnd() * 2); c.pend--;
          } else if (c.goal) {
            // salto mirato su un segmento acceso
            var gx = c.goal.x - c.x, gy = c.goal.y - c.y;
            c.th = Math.atan2(gy, gx); hop = Math.max(0.2, Math.min(Math.sqrt(gx * gx + gy * gy), c.S * 3.6));
          } else {
            c.th += (w.rnd() - 0.5) * 2.6; hop = c.S * (1.6 + w.rnd() * 2.2);
          }
          // se non vuole posarsi, non atterra sull'orologio
          if (w.clock && !c.goal &&
              w.boxDist(c.x + Math.cos(c.th) * hop, c.y + Math.sin(c.th) * hop).d < c.S * 0.45) {
            c.th = Math.atan2(c.y - w.clock.cy, c.x - w.clock.cx) + (w.rnd() - 0.5) * 1.2;
          }
          c.state = 1; c.u = 0; c.hop = hop; c.dur = 0.36 + hop * 0.006;
          c.x0 = c.x; c.y0 = c.y;
        }
      } else {
        c.u += dt / c.dur;
        var u = c.u >= 1 ? 1 : c.u;
        var e = u * u * (3 - 2 * u);
        c.x = c.x0 + Math.cos(c.th) * c.hop * e;
        c.y = c.y0 + Math.sin(c.th) * c.hop * e;
        c.air = Math.sin(Math.PI * u);
        if (c.u >= 1) {
          c.state = 0; c.air = 0;
          c.timer = c.pend > 0 ? 0.05 + w.rnd() * 0.12 : c.goal ? 0.25 + w.rnd() * 0.5 : 0.7 + w.rnd() * 4.2;
        }
      }
    },
    poke: function (c, x, y, w) {
      var dx = c.x - x, dy = c.y - y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > w.pokeR) return;
      c.fleeTh = Math.atan2(dy, dx);
      c.pend = d < w.pokeR * 0.5 ? 2 : 1;
      if (c.state === 0) c.timer = Math.min(c.timer, w.rnd() * 0.18);
    },
    shape: function (x, y, c, o) {
      var e = c.air, k = 1 + 0.22 * e;
      x /= k; y /= k;
      var ay = y < 0 ? -y : y, mt = c.mt;
      var ex = x - 0.34, ey = ay - 0.15;
      if (ex * ex + ey * ey < Math.max(0.0058, mt * mt * 0.6)) { o.v = 1; o.c = 0; return; }
      var hx = (x - 0.27) / 0.17, hy = y / 0.2;
      if (hx * hx + hy * hy < 1) { o.v = 0.9; o.c = 1; return; }
      var bx = x / (0.3 + 0.07 * e), by = y / (0.25 - 0.04 * e);
      var d = bx * bx + by * by;
      if (d < 1) {
        o.v = 0.95 - 0.3 * d;
        var sd = c.seed * 30;
        o.c = Math.sin(x * 21 + sd) * Math.cos(y * 19 + sd * 1.3) > 0.45 ? 3 : 2;
        return;
      }
      // zampe posteriori: piegate da ferma, distese in salto
      var kx = lerp(-0.04, -0.56, e), ky = lerp(0.37, 0.21, e);
      var fx = lerp(-0.3, -0.98, e), fy = lerp(0.39, 0.25, e);
      var lt = Math.max(0.07, mt);
      if (segD(x, ay, -0.2, 0.16, kx, ky) < lt || segD(x, ay, kx, ky, fx, fy) < lt * 0.85) {
        o.v = 0.7; o.c = 3; return;
      }
      if (segD(x, ay, fx, fy, fx - 0.1, fy + 0.1) < lt * 0.7) { o.v = 0.55; o.c = 3; return; }
      if (segD(x, ay, 0.14, 0.2, lerp(0.33, 0.08, e), lerp(0.36, 0.31, e)) < Math.max(0.05, mt * 0.9)) {
        o.v = 0.6; o.c = 3;
      }
    }
  });
  // ==== fine rane ====

