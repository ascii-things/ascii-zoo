  // ==== animale: libellule ====
  SPECIES.push({
    id: 'libellule', label: 'Libellule', dot: '#3fe0b0',
    pal: ['#f2fff9', '#62f0b4', '#27b99a', '#8fe6cf', '#3d8f86'],
    dens: 600, min: 7, max: 22, smin: 4.2, smax: 10, off: -0.85, rad: 1.9,
    perch: 0.65,
    spawn: function (c, w) {
      c.home = FLOW + (w.rnd() - 0.5) * 0.9; c.th = c.home;
      c.state = w.rnd() < 0.7 ? 1 : 0; c.timer = w.rnd() * 1.5; c.next = c.th;
    },
    update: function (c, dt, t, w) {
      if (c.perched) { c.ph += 5 * dt; c.sp = 0; return; } // posata: le ali vibrano appena
      c.ph += 38 * dt;
      if (c.goal && !(c.flee > 0)) { c.state = 1; goTo(c, 9, 9 + 13 * c.z, 2.5, 7, dt); c.next = c.th; return; }
      c.timer -= dt;
      if (c.flee > 0) { c.state = 1; c.next = c.fleeTh; if (c.timer < c.flee) c.timer = c.flee; }
      if (c.timer <= 0) {
        if (c.state === 1) { c.state = 0; c.timer = 0.35 + w.rnd() * 1.2; }
        else {
          c.state = 1; c.timer = 0.6 + w.rnd() * 1.6;
          c.next = w.rnd() < 0.8 ? c.home + (w.rnd() - 0.5) * 1.7 : w.rnd() * TAU;
        }
      }
      steer(c, c.next, c.state === 1 ? 9 : 3, dt);
      var target = c.state === 1 ? (9 + 13 * c.z) * (c.flee > 0 ? 1.6 : 1) : 0.5;
      c.sp += (target - c.sp) * Math.min(1, (c.state === 1 ? 7 : 4) * dt);
      advance(c, dt);
    },
    shape: function (x, y, c, o, h) {
      var ay = y < 0 ? -y : y, mt = c.mt;
      var hx = x - 0.3;
      if (hx * hx + y * y < Math.max(0.008, mt * mt * 0.5)) { o.v = 1; o.c = 0; return; }
      var tx = (x - 0.14) / 0.16, ty = y / 0.09;
      if (tx * tx + ty * ty < 1) { o.v = 0.92; o.c = 1; return; }
      if (ay < Math.max(0.035, mt)) {
        if (x > -0.95 && x < 0.05) { o.v = 0.62; o.c = 2; return; }
        var tl = 0.3 + c.sp * 0.07;
        if (x <= -0.95 && x > -0.95 - tl && h > 0.45) {
          o.v = 0.04 + 0.16 * (1 + (x + 0.95) / tl); o.c = 4; return;
        }
      }
      if (ay > 0.05 && ay < 0.64) {
        var taper = 1 - (ay / 0.64) * (ay / 0.64);
        var th = Math.max(0.03 + 0.09 * taper, mt * 0.7);
        var fore = Math.abs(x - (0.22 + 0.16 * ay));
        var hind = Math.abs(x - (0.02 - 0.3 * ay));
        if ((fore < th || hind < th) && h > 0.18) {
          o.v = 0.42 + 0.22 * Math.sin(c.ph + ay * 9); o.c = 3;
        }
      }
    }
  });
  // ==== fine libellule ====

