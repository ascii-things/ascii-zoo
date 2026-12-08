  // ==== animale: farfalle ====
  SPECIES.push({
    id: 'farfalle', label: 'Farfalle', dot: '#5aa7ff',
    pal: ['#eaf4ff', '#a9d6ff', '#58a4ff', '#2f66d0'],
    dens: 560, min: 7, max: 26, smin: 3.6, smax: 11, off: 0, rad: 0.78,
    perch: 0.5, // si posano sull'orologio se la taglia è sotto 0.5 × altezza cifre
    spawn: function (c, w) {
      c.th = w.rnd() * TAU; c.rate = 8 + w.rnd() * 5; c.dth = 0;
    },
    update: function (c, dt, t, w) {
      if (c.perched) { c.ph += c.rate * 0.12 * dt; c.sp = 0; return; } // ali che si aprono piano
      var fl = c.flee > 0;
      c.ph += c.rate * (fl ? 1.9 : 1) * dt;
      if (c.goal && !fl) { goTo(c, 6, 2.2 + 3.8 * c.z, 1.2, 5, dt); return; }
      c.dth += (w.rnd() - 0.5) * 10 * dt;
      c.dth *= Math.pow(0.2, dt);
      if (fl) steer(c, c.fleeTh, 7, dt);
      else c.th += (c.dth + Math.sin(t * 0.9 + c.seed * 9) * 0.6) * dt;
      var base = (2.2 + 3.8 * c.z) * (1 + 0.45 * Math.sin(c.ph));
      c.sp += ((fl ? base * 3.6 : base) - c.sp) * Math.min(1, 5 * dt);
      advance(c, dt);
    },
    shape: function (x, y, c, o) {
      var ay = y < 0 ? -y : y;
      if (ay < Math.max(0.045, c.mt * 0.9) && x > -0.34 && x < 0.36) { o.v = 0.7; o.c = 3; return; }
      var f = 0.22 + 0.78 * Math.abs(Math.cos(c.ph));
      var wy = ay / f;
      var ax = (x - 0.2) / 0.24, bx = (wy - 0.36) / 0.3;
      var d1 = ax * ax + bx * bx;
      ax = (x + 0.24) / 0.17; bx = (wy - 0.24) / 0.19;
      var d2 = ax * ax + bx * bx;
      var d = d1 < d2 ? d1 : d2;
      if (d < 1) {
        o.v = 1 - 0.5 * d;
        o.c = d < 0.3 ? 1 : d < 0.8 ? 2 : 3;
      }
    }
  });
  // ==== fine farfalle ====

