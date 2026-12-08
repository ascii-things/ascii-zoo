  // ==== animale: topi ====
  // Topi: visti dall'alto, in una dispensa. Corrono a scatti e si fermano ad annusare,
  // ogni tanto vanno a rosicchiare i chicchi caduti dai sacchi. Al clic arriva un pezzo di
  // formaggio: i topi vicini corrono a mangiarlo tutti intorno, finché non ne resta niente.
  // c.state: 0 fermo, 1 corre. c.coat: il pelo. Il formaggio sta nello stato della scena
  // (s.formaggi), vedi SCENES.topi.
  // il formaggio più vicino, se ne è rimasto
  function formaggioVicino(s, c, r) {
    var best = r * r, f = null;
    for (var i = 0; i < s.formaggi.length; i++) {
      var q = s.formaggi[i];
      if (q.q <= 0.04) continue;
      var d2 = (q.x - c.x) * (q.x - c.x) + (q.y - c.y) * (q.y - c.y);
      if (d2 < best) { best = d2; f = q; }
    }
    return f;
  }
  // il gatto in visita è entrato ed è abbastanza vicino da far paura?
  function topoImpaurito(s, c) {
    var g = s.gatto && s.gatto.c;
    if (!g || g.a < 0.3) return false;
    var dx = g.x - c.x, dy = g.y - c.y;
    return dx * dx + dy * dy < 60 * 60;
  }
  // via nella tana più vicina; dentro non si vede; quando il gatto se ne va si esce, uno alla volta
  function nellaTana(c, dt, w, s) {
    if (!c.tana) {
      var best = 1e9;
      for (var k = 0; k < s.tane.length; k++) {
        var h = s.tane[k], d2 = (h.x - c.x) * (h.x - c.x) + (h.y - c.y) * (h.y - c.y);
        if (d2 < best) { best = d2; c.tana = h; }
      }
      if (c.perched || c.goal) w.release(c);
      c.flee = 0; c.nib = 0;
    }
    var h = c.tana;
    if (c.nascosto) {
      c.a = 0; c.sp = 0; c.x = h.x; c.y = h.y;
      if (s.gatto) { c.fuori = 0.5 + 4 * w.rnd(); return; }
      if ((c.fuori -= dt) > 0) return;
      // fuori: dalla tana verso la stanza, con un po' di prudenza
      c.nascosto = false; c.tana = null; c.th = h.th + (w.rnd() - 0.5) * 0.8;
      c.x = h.x + Math.cos(h.th) * 1.5; c.y = h.y + Math.sin(h.th) * 1.5;
      c.state = 1; c.timer = 0.4 + w.rnd() * 0.6; c.cool = 3;
      return;
    }
    var dx = h.x - c.x, dy = h.y - c.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1.2) { c.nascosto = true; c.fuori = 1; w.ripple(h.x, h.y, 2, 0.5, 0); return; }
    steer(c, Math.atan2(dy, dx), 12, dt);
    c.sp += (Math.min(14 + 6 * c.z, 2 + d * 4) - c.sp) * Math.min(1, 10 * dt);
    c.ph += dt * (2 + c.sp * 1.4); c.testa *= 0.9;
    advance(c, dt);
  }
  // colore del pelo (parte: 0 corpo, 1 testa)
  function pelo(c, x, y, parte) {
    var ay = y < 0 ? -y : y;
    switch (c.coat) {
      case 0: return parte === 0 && ay < 0.05 && x < 0.1 ? 1 : 0; // grigio, la riga scura sulla schiena
      case 1: return parte === 0 && ay < 0.06 ? 3 : 2;            // marrone
      case 2: return 4;                                            // bianco
      default: return parte === 0 && ay > 0.09 ? 2 : 5;            // fulvo
    }
  }

  SPECIES.push({
    id: 'topi', label: 'Topi', dot: '#cdb89a',
    // 0 grigio, 1 grigio scuro, 2 marrone, 3 marrone scuro, 4 bianco, 5 fulvo, 6 rosa, 7 occhi
    pal: ['#a9aebb', '#6f7482', '#a37a58', '#6e4f38', '#eeeae2', '#d2ae78', '#f2a0b8', '#e8505a'],
    dens: 420, min: 8, max: 32, smin: 8, smax: 14, off: -0.28, rad: 0.76,
    sosta: [3, 6], // quanto rosicchiano i chicchi
    clicTesto: 'un pezzo di formaggio',
    clic: function (w, x, y, s) {
      w.ripple(x, y, 5, 0.7, 1);
      if (!s || !s.formaggi) return;
      if (s.formaggi.length >= 5) s.formaggi.shift();
      s.formaggi.push({ x: x, y: y, r: 4.2 + w.rnd() * 1.4, rot: w.rnd() * TAU, q: 1, nato: w.t, seme: Math.floor(w.rnd() * 997) });
    },
    spawn: function (c, w) {
      c.th = w.rnd() * TAU; c.state = 0; c.timer = w.rnd() * 1.5; c.nib = 0; c.naso = w.rnd() * TAU;
      c.posto = w.rnd() * TAU; c.testa = 0;
      var r = w.rnd();
      c.coat = r < 0.45 ? 0 : r < 0.75 ? 1 : r < 0.85 ? 2 : 3;
    },
    update: function (c, dt, t, w) {
      var s = w.sceneSp === c.kind ? w.sceneData(c.kind) : null, target = 0, testa = 0;
      c.naso += dt * 15;
      // il gatto in visita (vedi SCENES.topi): di corsa nella tana più vicina, e fuori quando se ne va
      if (s && s.tane && (c.nascosto || topoImpaurito(s, c))) { nellaTana(c, dt, w, s); return; }
      c.tana = null;
      if (c.perched) { c.sp = 0; c.nib = 1; c.testa = 0.15 * Math.sin(t * 2 + c.seed * 9); return; } // rosicchia i chicchi
      var f = s && s.formaggi && !(c.flee > 0) ? formaggioVicino(s, c, w.pokeR * 1.3) : null;
      c.nib = Math.max(0, c.nib - dt * 3);
      if (c.flee > 0) {
        // spavento (scatta il minuto): di corsa via
        steer(c, c.fleeTh, 10, dt); target = 13 + 6 * c.z; c.state = 1; c.timer = 0.3;
      } else if (f) {
        if (c.goal) w.release(c);
        c.cool = Math.max(c.cool, 3);
        // un posto intorno al formaggio, ognuno il suo
        var R = f.r * (0.35 + 0.4 * Math.sqrt(f.q)) + c.S * 0.38;
        var gx = f.x + Math.cos(c.posto) * R, gy = f.y + Math.sin(c.posto) * R, dx = gx - c.x, dy = gy - c.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > 0.7) { steer(c, Math.atan2(dy, dx), 10, dt); target = Math.min(10 + 5 * c.z, 1 + d * 4); }
        else {
          // ci si è: muso verso il formaggio, e si rosicchia
          steer(c, Math.atan2(f.y - c.y, f.x - c.x), 6, dt);
          c.nib = 1; f.q -= dt * 0.007;
          if (w.rnd() < dt * 0.6) s.briciole.push({ x: c.x + Math.cos(c.th) * c.S * 0.45 + (w.rnd() - 0.5) * 2, y: c.y + Math.sin(c.th) * c.S * 0.45 + (w.rnd() - 0.5) * 2, age: 0 });
        }
      } else if (c.goal) {
        goTo(c, 9, 6 + 4 * c.z, 2, 6, dt);
        return;
      } else {
        // a scatti: una corsa breve, poi fermo ad annusare
        if ((c.timer -= dt) <= 0) {
          if (c.state === 1) { c.state = 0; c.timer = 0.4 + w.rnd() * 1.8; }
          else { c.state = 1; c.timer = 0.25 + w.rnd() * 0.8; c.th += (w.rnd() - 0.5) * (w.rnd() < 0.3 ? 3.5 : 1.4); }
        }
        if (c.state === 1) target = 8 + 7 * c.z;
        else testa = 0.35 * Math.sin(t * 2.3 + c.seed * 11); // annusa intorno
      }
      c.testa += (testa - c.testa) * Math.min(1, 8 * dt);
      c.sp += (target - c.sp) * Math.min(1, 12 * dt);
      c.ph += dt * (2 + c.sp * 1.4);
      advance(c, dt);
    },
    shape: function (x, y, c, o) {
      var mt = c.mt, ay = y < 0 ? -y : y;
      // la testa gira intorno al collo; rosicchiando va avanti e indietro
      var nx = 0.12, ca = Math.cos(c.testa), sa = Math.sin(c.testa);
      var hx = nx + (x - nx) * ca + y * sa - c.nib * 0.025 * (1 + Math.sin(c.naso * 1.6)), hy = -(x - nx) * sa + y * ca, ahy = hy < 0 ? -hy : hy;
      if (hx > 0.08) {
        // naso, che fiuta
        var nz = 0.43 + 0.012 * Math.sin(c.naso);
        if (hx > nz - 0.05 && hx < nz && ahy < Math.max(0.03, mt * 0.5)) { o.v = 0.9; o.c = 6; return; }
        if (mt < 0.06 && Math.abs(hx - 0.29) < 0.025 && Math.abs(ahy - 0.06) < 0.022) { o.v = 1; o.c = c.coat === 2 ? 7 : 1; return; }
        // orecchie tonde, rosa dentro
        var ex = (hx - 0.17) / 0.08, ey = (ahy - 0.11) / 0.085, de = ex * ex + ey * ey;
        if (de < 1) { o.v = 0.85; o.c = de < 0.4 ? 6 : pelo(c, hx, hy, 1); return; }
        // la testa: a goccia, la punta al naso
        if (hx < nz) {
          var u = (nz - hx) / (nz - 0.1), half = 0.115 * Math.pow(Math.min(1, u), 0.65);
          if (ahy < Math.max(half, mt * 0.45)) { o.v = 0.92 - 0.15 * (1 - u); o.c = pelo(c, hx, hy, 1); return; }
        }
      }
      // corpo: a pera, più largo dietro
      var bx = (x + 0.06) / 0.25, by = y / (x < 0 ? 0.155 : 0.13), db = bx * bx + by * by;
      if (db < 1) { o.v = 0.9 - 0.3 * db; o.c = pelo(c, x, y, 0); return; }
      // zampette ai lati, solo correndo
      if (c.sp > 1 && ay > 0.1 && ay < 0.17) {
        var px = Math.sin(c.ph * 2) * 0.05;
        if (Math.abs(x - 0.07 - px) < 0.035 || Math.abs(x + 0.17 + px) < 0.035) { o.v = 0.6; o.c = 6; return; }
      }
      // coda: lunga e sottile, ondeggia
      if (x < -0.27 && x > -1) {
        var u2 = (-0.27 - x) / 0.73, yc = (0.1 * Math.sin(c.ph * 0.6 - u2 * 4) + 0.05 * Math.sin(c.seed * 20)) * u2;
        if (Math.abs(y - yc) < Math.max(0.022 * (1 - 0.5 * u2), mt * 0.55)) { o.v = 0.55 - 0.25 * u2; o.c = 6; }
      }
    }
  });
  // ==== fine topi ====

