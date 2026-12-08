  // ==== animale: granchi ====
  SPECIES.push({
    id: 'granchi', label: 'Granchi', dot: '#ff6a52',
    pal: ['#fff0e6', '#ff9a78', '#ee5540', '#b0342c'],
    dens: 430, min: 8, max: 30, smin: 4.2, smax: 8, off: 0.08, rad: 0.72,
    spawn: function (c, w) {
      c.th = w.rnd() * TAU; c.thT = c.th; c.dir = w.rnd() < 0.5 ? -1 : 1;
      c.state = w.rnd() < 0.6 ? 1 : 0; c.timer = w.rnd() * 2.5; c.leg = w.rnd() * 6; c.claw = w.rnd() * 6;
    },
    update: function (c, dt, t, w) {
      var fl = c.flee > 0;
      c.timer -= dt;
      if (fl) { c.state = 1; if (c.timer < c.flee) c.timer = c.flee; }
      if (c.timer <= 0) {
        if (c.state === 1) { c.state = 0; c.timer = 0.4 + w.rnd() * 1.8; }
        else {
          c.state = 1; c.timer = 0.9 + w.rnd() * 2.8;
          if (w.rnd() < 0.5) c.dir = -c.dir;
          c.thT = c.th + (w.rnd() - 0.5) * 1.5;
        }
      }
      steer(c, c.thT, fl ? 6 : 1.6, dt);
      var target = c.state === 1 ? (2.4 + 3.4 * c.z) * (fl ? 3.4 : 1) : 0;
      c.sp += (target - c.sp) * Math.min(1, 8 * dt);
      c.leg += (4 + c.sp * 3.2) * dt * (c.state === 1 ? 1 : 0.1);
      c.claw += (c.state === 1 ? 1.5 : 5) * dt;
      // i granchi camminano di lato
      c.x += -Math.sin(c.th) * c.dir * c.sp * dt;
      c.y += Math.cos(c.th) * c.dir * c.sp * dt;
    },
    poke: function (c, x, y, w) {
      if (!defaultPoke(c, x, y, w)) return;
      var a = c.fleeTh;
      var dot = -Math.sin(c.th) * Math.cos(a) + Math.cos(c.th) * Math.sin(a);
      c.dir = dot >= 0 ? 1 : -1;
      c.thT = a - c.dir * Math.PI / 2;
    },
    shape: function (x, y, c, o) {
      var ay = y < 0 ? -y : y, sg = y < 0 ? -1 : 1, mt = c.mt;
      var ex = x - 0.25, ey = ay - 0.1;
      if (ex * ex + ey * ey < 0.0026) { o.v = 1; o.c = 0; return; }
      var bx = x / 0.2, by = y / 0.31;
      var d = bx * bx + by * by;
      if (d < 1) { o.v = 0.96 - 0.3 * d; o.c = d < 0.25 ? 1 : d < 0.78 ? 2 : 3; return; }
      var open = 0.5 + 0.5 * Math.sin(c.claw + sg);
      var cy = 0.31 - 0.03 * open;
      var qx = (x - 0.43) / 0.13, qy = (ay - cy) / 0.1;
      if (qx * qx + qy * qy < 1) {
        if (x > 0.42 && Math.abs(ay - cy) < 0.035 * open) return;
        o.v = 0.9; o.c = 1; return;
      }
      if (segD(x, ay, 0.12, 0.25, 0.34, 0.35) < Math.max(0.05, mt * 0.8)) { o.v = 0.75; o.c = 2; return; }
      var lt = Math.max(0.035, mt * 0.75);
      for (var k = 0; k < 3; k++) {
        var rx = -0.13 + k * 0.1;
        var tip = rx * 1.9 - 0.05 + 0.07 * Math.sin(c.leg + k * 2.1 + (sg > 0 ? 0 : Math.PI));
        if (segD(x, ay, rx, 0.25, tip, 0.56) < lt) { o.v = 0.6; o.c = 3; return; }
      }
    }
  });
  // ==== fine granchi ====

