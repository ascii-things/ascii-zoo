  // ==== animale: api ====
  // Api: ronzano a zig-zag sopra un prato, si posano sui fiori a prendere il polline (le zampe
  // si fanno gialle) e lo portano all'arnia, dove entrano e dopo un po' escono di nuovo. Al
  // clic sboccia un fiore: le api vicine ci vanno subito.
  // c.carico: polline da portare all'arnia; c.dentro: secondi che restano nell'arnia.
  // un posto libero su un fiore sbocciato da poco, vicino
  function fioreNuovo(s, c, r) {
    var best = r * r, p = null;
    for (var i = 0; i < s.fiori.length; i++) {
      var f = s.fiori[i];
      if (!f.clic || f.cresce < 0.8 || f.appassisce > 0) continue;
      for (var k = 0; k < f.posti.length; k++) {
        var q = f.posti[k];
        if (q.taken) continue;
        var d2 = (q.x - c.x) * (q.x - c.x) + (q.y - c.y) * (q.y - c.y);
        if (d2 < best) { best = d2; p = q; }
      }
    }
    return p;
  }

  SPECIES.push({
    id: 'api', label: 'Api', dot: '#ffc21a',
    // 0 giallo, 1 nero, 2 ali, 3 ali chiare, 4 polline, 5 testa scura
    pal: ['#ffc21a', '#2b2620', '#bcd4ec', '#eef6ff', '#ffe066', '#3a3128'],
    dens: 520, min: 6, max: 26, smin: 7, smax: 10, off: 0, rad: 0.8,
    perch: 1, sosta: [2.5, 4],
    clicTesto: 'sboccia un fiore',
    clic: function (w, x, y, s) {
      w.ripple(x, y, 4, 0.6, 0);
      if (!s || !s.fiori) return;
      // al massimo 10 fiori del clic: il più vecchio appassisce
      var nuovi = s.fiori.filter(function (f) { return f.clic && !(f.appassisce > 0); });
      if (nuovi.length >= 10) nuovi[0].appassisce = 0.01;
      var r = 2.4 + w.rnd() * 1.2, tipo = s.prossimoTipo = ((s.prossimoTipo || 0) + 1) % 4, f = { x: x, y: y, r: r, tipo: tipo, rot: w.rnd() * TAU, cresce: 0, appassisce: 0, clic: true, posti: [] };
      for (var k = 0; k < 3; k++) {
        var a = f.rot + k / 3 * TAU;
        f.posti.push({ x: x + Math.cos(a) * r * 0.45, y: y + Math.sin(a) * r * 0.45, th: a + Math.PI, taken: null, fiore: f });
      }
      s.fiori.push(f);
    },
    spawn: function (c, w) {
      c.th = w.rnd() * TAU; c.hd = c.th; c.carico = false; c.dentro = 0; c.zig = w.rnd() * TAU;
    },
    sveglia: function (c, w) {
      // dal fiore: col polline, verso l'arnia
      c.carico = true; c.flee = 0.3; c.fleeTh = c.th + Math.PI + (w.rnd() - 0.5);
    },
    update: function (c, dt, t, w) {
      var s = w.sceneSp === c.kind ? w.sceneData(c.kind) : null, target, v;
      c.ph += dt * 40; // le ali
      if (c.perched) { c.sp = 0; c.th += Math.sin(t * 3 + c.seed * 9) * dt * 0.8; return; }
      if (c.dentro > 0) {
        // nell'arnia: non si vede; poi esce dall'ingresso
        c.a = 0; c.sp = 0;
        if ((c.dentro -= dt) <= 0 && s && s.arnia) {
          c.x = s.arnia.ix; c.y = s.arnia.iy; c.th = s.arnia.th + (w.rnd() - 0.5) * 0.8; c.hd = c.th; c.carico = false;
        } else return;
      }
      if (c.goal) {
        // verso il fiore (o l'orologio), ronzando
        steer(c, Math.atan2(c.goal.y - c.y, c.goal.x - c.x) + Math.sin(t * 9 + c.seed * 20) * 0.3, 8, dt);
        var d = Math.sqrt((c.goal.x - c.x) * (c.goal.x - c.x) + (c.goal.y - c.y) * (c.goal.y - c.y));
        c.sp += (Math.min(11 + 5 * c.z, 0.5 + d * 2.5) - c.sp) * Math.min(1, 8 * dt);
        advance(c, dt);
        return;
      }
      // un fiore appena sbocciato vicino: subito lì
      var p = s && s.fiori && !c.carico ? fioreNuovo(s, c, w.pokeR * 2) : null;
      if (p && !(c.flee > 0)) { p.taken = c; c.spot = p; c.goal = p; c.gtime = 0; return; }
      if (c.flee > 0) { steer(c, c.fleeTh, 8, dt); target = 14 + 5 * c.z; }
      else if (c.carico && s && s.arnia) {
        // il polline all'arnia: dritta all'ingresso, poi dentro
        var ax = s.arnia.ix - c.x, ay = s.arnia.iy - c.y, ad = Math.sqrt(ax * ax + ay * ay);
        steer(c, Math.atan2(ay, ax) + Math.sin(t * 8 + c.seed * 13) * 0.25, 6, dt);
        target = Math.min(12 + 4 * c.z, 1 + ad * 3);
        if (ad < 1) { c.dentro = 2 + w.rnd() * 6; c.sp = 0; return; }
      } else {
        // a zig-zag: la direzione cambia piano, con un tremolio
        c.hd += (w.rnd() - 0.5) * 2.2 * dt;
        if (s && s.arnia && w.rnd() < dt * 0.04) c.hd = Math.atan2(s.arnia.iy - c.y, s.arnia.ix - c.x) + Math.PI + (w.rnd() - 0.5) * 2;
        steer(c, c.hd + Math.sin(t * 6 + c.zig) * 0.9, 6, dt);
        target = 6 + 4 * c.z + 2 * Math.sin(t * 3 + c.seed * 9);
      }
      c.sp += (target - c.sp) * Math.min(1, 6 * dt);
      advance(c, dt);
    },
    shape: function (x, y, c, o) {
      var mt = c.mt, ay = y < 0 ? -y : y;
      // le ali: due per lato, trasparenti, che vibrano (avanti e indietro)
      var batte = c.perched ? 0.04 * Math.sin(c.ph * 0.15) : 0.08 * Math.sin(c.ph);
      var wx = x - 0.02 - batte, wy = ay - 0.2, w1 = (wx * wx) / (0.2 * 0.2) + (wy * wy) / (0.12 * 0.12);
      var wx2 = x + 0.12 - batte * 0.6, wy2 = ay - 0.15, w2 = (wx2 * wx2) / (0.12 * 0.12) + (wy2 * wy2) / (0.08 * 0.08);
      // il corpo: testa, torace, addome a strisce
      if (x > 0.17 && x < 0.32 && ay < Math.max(0.09, mt * 0.5)) {
        if (x > 0.28 && ay > 0.04 && ay < 0.09) { o.v = 0.6; o.c = 1; return; } // antenne
        o.v = 0.85; o.c = 5; return;
      }
      var tx = (x - 0.09) / 0.1, ty = y / 0.12;
      if (tx * tx + ty * ty < 1) { o.v = 0.8; o.c = 1; if (c.carico && ay > 0.07) { o.v = 0.9; o.c = 4; } return; }
      var bx = (x + 0.15) / 0.2, by = y / 0.15, b = bx * bx + by * by;
      if (b < 1) {
        var banda = ((x + 0.36) / 0.08) % 1 > 0.62;
        o.v = 0.9 - 0.2 * b; o.c = banda ? 1 : 0;
        if (x < -0.33) { o.v = 0.7; o.c = 1; } // il pungiglione
        return;
      }
      if (c.carico && ay > 0.1 && ay < 0.18 && x > -0.08 && x < 0.04) { o.v = 0.95; o.c = 4; return; } // polline sulle zampe
      if (w1 < 1 || w2 < 1) { o.v = 0.2 + 0.15 * Math.min(w1, w2); o.c = 2; }
    }
  });
  // ==== fine api ====

