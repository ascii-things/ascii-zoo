  // ==== animale: aironi ====
  SPECIES.push({
    id: 'aironi', label: 'Aironi', dot: '#e6e9f0',
    pal: ['#fbfcff', '#cfd4de', '#858b99', '#f0483e', '#5d6270'],
    dens: 640, min: 6, max: 20, smin: 4.6, smax: 12.5, off: 0, rad: 0.92,
    spawn: function (c, w) {
      c.home = FLOW + (w.rnd() - 0.5) * 0.45; c.th = c.home; c.rate = 2 + w.rnd() * 1.2;
    },
    update: function (c, dt, t, w) {
      // sul nido le ali si chiudono piano
      c.fold = (c.fold || 0) + ((c.perched ? 1 : 0) - (c.fold || 0)) * Math.min(1, 2.5 * dt);
      if (c.perched) { c.ph += c.rate * 0.12 * dt; c.sp = 0; return; }
      var fl = c.flee > 0;
      c.ph += c.rate * (fl ? 2.4 : 1) * dt;
      if (c.goal && !fl) { goTo(c, 2.4, 4.5 + 7 * c.z, 0.8, 2.5, dt); return; }
      if (fl) steer(c, c.fleeTh, 2.6, dt);
      else steer(c, c.home + Math.sin(t * 0.3 + c.seed * 5) * 0.18, 0.7, dt);
      var target = (4.5 + 7 * c.z) * (fl ? 2.3 : 1);
      c.sp += (target - c.sp) * Math.min(1, 2.5 * dt);
      advance(c, dt);
    },
    shape: function (x, y, c, o, h) {
      var ay = y < 0 ? -y : y, mt = c.mt;
      if (ay < Math.max(0.03, mt)) {
        if (x > 0.57 && x < 0.69) { o.v = 1; o.c = 3; return; }
        if (x >= 0.69 && x < 0.82) { o.v = 0.45; o.c = 2; return; }
        if (x > 0.12 && x <= 0.57) { o.v = 0.82; o.c = 0; return; }
        if (x < -0.2 && x > -0.78 && h > 0.35) { o.v = 0.3; o.c = 4; return; }
      }
      var bx = x / 0.22, by = y / 0.075;
      if (bx * bx + by * by < 1) { o.v = 0.95; o.c = 0; return; }
      var f = Math.cos(c.ph), fold = c.fold || 0;
      var span = 0.72 * (0.74 + 0.26 * Math.abs(f)) * (1 - 0.62 * fold);
      var d = segD(x, ay, 0.02, 0.05, -0.12 - 0.13 * f * (1 - fold) - 0.22 * fold, span);
      var t = segT(), chord = Math.max(lerp(0.13, 0.05, t), mt);
      if (d < chord) {
        o.v = 0.92 - 0.3 * t - 0.25 * (d / chord);
        o.c = t > 0.66 ? 2 : (d / chord > 0.6 ? 1 : 0);
      }
    }
  });
  // ==== fine aironi ====

