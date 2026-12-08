  // ==== animale: meduse ====
  SPECIES.push({
    id: 'meduse', label: 'Meduse', dot: '#e45bd0',
    pal: ['#ffd9f7', '#ee6fdc', '#b03aa6', '#8d86a6'],
    dens: 720, min: 6, max: 20, smin: 3.6, smax: 11, off: -0.95, rad: 1.5,
    spawn: function (c, w) {
      c.home = FLOW + (w.rnd() - 0.5) * 0.5; c.th = c.home; c.rate = 1.9 + w.rnd() * 0.9;
    },
    update: function (c, dt, t, w) {
      var fl = c.flee > 0;
      c.ph += c.rate * (fl ? 2.2 : 1) * dt;
      if (fl) steer(c, c.fleeTh, 3.5, dt);
      else steer(c, c.home + Math.sin(t * 0.4 + c.seed * 7) * 0.25, 0.8, dt);
      var push = Math.max(0, Math.sin(c.ph));
      var target = (0.9 + 2.6 * c.z) * (0.45 + 1.5 * push) * (fl ? 3 : 1);
      c.sp += (target - c.sp) * Math.min(1, 3 * dt);
      advance(c, dt);
    },
    shape: function (x, y, c, o, h) {
      var p = Math.sin(c.ph);
      if (x >= -0.12) {
        var rx = 0.44 * (1 - 0.12 * p), ry = 0.48 * (1 + 0.14 * p);
        var d = (x / rx) * (x / rx) + (y / ry) * (y / ry);
        if (d < 1) {
          o.v = 1 - 0.45 * d;
          o.c = x < -0.04 ? 2 : (x > 0.12 && d < 0.42) ? 0 : d < 0.8 ? 1 : 2;
        }
        return;
      }
      if (x < -2.3 || h < 0.38) return;
      var spread = 0.16 * (1 + 0.12 * p), fade = 1 + x / 2.3;
      var th = Math.max(0.05, c.mt);
      for (var k = -2; k <= 2; k++) {
        var wig = 0.035 * Math.sin(x * 5 + c.ph * 1.5 + k * 1.7) * -x;
        if (Math.abs(y - k * spread - wig) < th) {
          o.v = 0.05 + 0.13 * fade; o.c = 3; return;
        }
      }
    }
  });
  // ==== fine meduse ====

