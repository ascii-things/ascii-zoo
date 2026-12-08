  // ==== animale: uccellini ====
  // Uccellini: passeri, cinciallegre e pettirossi in una piazza vista dall'alto. Saltellano a
  // piccoli balzi, si fermano a beccare, ogni tanto volano su una panchina, sul bordo della
  // fontana o su un albero. Al clic arrivano le briciole: corrono tutti a beccarle. Quando
  // scatta il minuto quelli vicini all'orologio volano via.
  // c.vola: ali aperte (0..1); c.salto: tempo che resta del balzo; c.picchi: becchi da dare;
  // c.coat: 0 passero, 1 cinciallegra, 2 pettirosso.
  // la briciola più vicina
  function briciolaVicina(w, c, r) {
    var best = r * r, f = null;
    for (var i = 0; i < w.food.length; i++) {
      var q = w.food[i];
      if (q.eaten) continue;
      var d2 = (q.x - c.x) * (q.x - c.x) + (q.y - c.y) * (q.y - c.y);
      if (d2 < best) { best = d2; f = q; }
    }
    return f;
  }
  // colori delle piume: parte 0 dorso, 1 ali, 2 testa, 3 guance/faccia, 4 coda
  function piuma(c, parte, x, y, h) {
    switch (c.coat) {
      case 1: return [5, 8, 6, 7, 8][parte];                       // cinciallegra
      case 2: return [9, 11, parte === 2 && x > 0.3 ? 10 : 9, 10, 11][parte]; // pettirosso
      default:                                                     // passero, con le striature
        if (parte === 0) return h < 0.3 ? 1 : 0;
        return [0, h < 0.45 ? 1 : 12, 2, 3, 12][parte];
    }
  }

  SPECIES.push({
    id: 'uccellini', label: 'Uccellini', dot: '#e8783a',
    // 0 dorso del passero, 1 striature, 2 testa grigia, 3 guance chiare, 4 becco e occhi, 5 dorso
    // della cinciallegra, 6 testa nera, 7 bianco, 8 ali grigio-azzurre, 9 dorso del pettirosso,
    // 10 arancio, 11 ali brune, 12 coda bruna
    pal: ['#a87445', '#5c3c22', '#8f939c', '#e0d2b8', '#2a2a2e', '#94b04e', '#26282e', '#f3f3ef',
          '#7590b4', '#8f7752', '#ee7d3c', '#6e5a3a', '#6b4b30'],
    dens: 420, min: 8, max: 30, smin: 8, smax: 12, off: -0.02, rad: 0.95,
    feeds: true, perch: 1.1,
    sosta: [4, 8], // quanto restano su una panchina o sul bordo della fontana
    spawn: function (c, w) {
      c.th = w.rnd() * TAU; c.vola = 0; c.salto = 0; c.picchi = 0; c.becca = 0; c.timer = w.rnd();
      c.testa = 0; c.volo = 0; c.vx = 0; c.vy = 0;
      var r = w.rnd();
      c.coat = r < 0.6 ? 0 : r < 0.82 ? 1 : 2;
      c.bright = 0.6 + 0.4 * c.z; // piccoli: anche i lontani si devono leggere sul selciato
    },
    update: function (c, dt, t, w) {
      var target = 0, ali = 0;
      c.becca = Math.max(0, c.becca - dt * 5);
      if (c.perched) {
        // posato: si guarda intorno, ogni tanto si liscia le piume
        c.sp = 0; c.vola = Math.max(0, c.vola - dt * 5);
        c.testa = 0.5 * Math.sin(t * 0.9 + c.seed * 7) * (Math.sin(t * 0.37 + c.seed * 3) > 0 ? 1 : 0.2);
        return;
      }
      if (c.goal) {
        // in volo verso la panchina, la fontana, l'albero o l'orologio
        c.vola = Math.min(1, c.vola + dt * 6); c.ph += dt * 34;
        goTo(c, 7, 14 + 6 * c.z, 1.8, 10, dt);
        return;
      }
      if (c.flee > 0) {
        // spavento: via in volo
        c.volo = Math.max(c.volo, 1.2 + w.rnd() * 0.8); c.hd = c.fleeTh + (w.rnd() - 0.5) * 0.6;
      }
      if (c.volo > 0) {
        // un volo corto: ali aperte, poi si posa
        c.volo -= dt; ali = 1;
        steer(c, c.hd, 5, dt); target = 15 + 6 * c.z; c.ph += dt * 34;
      } else {
        var f = briciolaVicina(w, c, w.pokeR * 1.6);
        if ((c.timer -= dt) <= 0) {
          var r = w.rnd();
          if (f) {
            // verso la briciola, a balzi fitti; arrivati si becca
            var dx = f.x - c.x, dy = f.y - c.y, d = Math.sqrt(dx * dx + dy * dy);
            if (d < Math.max(0.9, c.S * 0.35)) { f.eaten = true; c.picchi = 2; c.becca = 1; c.timer = 0.35 + w.rnd() * 0.3; }
            else { c.th = Math.atan2(dy, dx) + (w.rnd() - 0.5) * 0.4; c.salto = Math.min(0.16, d / 40 + 0.06); c.timer = 0.12 + w.rnd() * 0.12; }
          } else if (r < 0.5) {
            c.th += (w.rnd() - 0.5) * (w.rnd() < 0.2 ? 3 : 1.2); c.salto = 0.1 + w.rnd() * 0.06; c.timer = 0.25 + w.rnd() * 0.55;
          } else if (r < 0.8) {
            c.picchi = 2 + Math.floor(w.rnd() * 3); c.timer = 0.9 + w.rnd() * 0.8;
          } else if (r < 0.985) {
            c.timer = 0.6 + w.rnd() * 1.4; c.guarda = (w.rnd() - 0.5) * 1.6;
          } else {
            // un volo da un'altra parte della piazza
            c.volo = 0.8 + w.rnd() * 1.4; c.hd = w.rnd() * TAU;
          }
        }
        if (c.salto > 0) { c.salto -= dt; target = 9 + 4 * c.z; c.guarda = 0; }
        if (c.picchi > 0 && c.becca <= 0.05) { c.picchi--; c.becca = 1; }
      }
      c.vola += (ali - c.vola) * Math.min(1, (ali ? 8 : 5) * dt);
      c.testa += ((c.guarda || 0) - c.testa) * Math.min(1, 8 * dt);
      // a balzi: la velocità arriva e se ne va di colpo (in volo più dolce)
      c.sp += (target - c.sp) * Math.min(1, (ali ? 6 : 30) * dt);
      advance(c, dt);
    },
    shape: function (x, y, c, o, h) {
      var mt = c.mt, ay = y < 0 ? -y : y, v = c.vola;
      // le ali aperte, che battono
      if (v > 0.05) {
        var sp = (0.3 + 0.7 * Math.abs(Math.sin(c.ph))) * 0.55 * v, u = (ay - 0.07) / Math.max(sp, 0.01);
        if (u > 0 && u < 1 && x < 0.13 - 0.08 * u && x > -0.13 - 0.12 * u + 0.1 * u * u) {
          o.v = 0.8 - 0.25 * u; o.c = piuma(c, 1, x, y, h); return;
        }
      }
      // la testa, che gira e becca
      var bx = 0.22 + 0.07 * c.becca, ca = Math.cos(c.testa), sa = Math.sin(c.testa);
      var hx = (x - 0.1) * ca + y * sa + 0.1, hy = -(x - 0.1) * sa + y * ca, ahy = hy < 0 ? -hy : hy;
      if (hx > bx + 0.1 && hx < bx + 0.21 && ahy < Math.max(0.05 - (hx - bx - 0.1) * 0.2, mt * 0.45)) { o.v = 0.85; o.c = 4; return; }
      var dhx = hx - bx, dh = dhx * dhx + hy * hy;
      if (dh < 0.15 * 0.15) {
        if (ahy > 0.06 && ahy < 0.11 && dhx > 0.01 && dhx < 0.07) { o.v = 1; o.c = 4; return; } // occhi
        var faccia = c.coat === 1 ? (ahy > 0.06 && dhx < 0.05 ? 3 : 2) : c.coat === 2 ? (dhx > -0.02 ? 3 : 2) : (ahy > 0.085 ? 3 : 2);
        o.v = 0.9; o.c = piuma(c, faccia, hx, hy, h); return;
      }
      // il corpo: una goccia; ali chiuse sui lati, più scure
      var ex = (x + 0.04) / 0.27, ey = y / (x > -0.04 ? 0.21 : 0.21 - (-0.04 - x) * 0.3), de = ex * ex + ey * ey;
      if (de < 1) {
        var ala = ay > 0.1 && x < 0.08;
        o.v = 0.9 - 0.25 * de; o.c = piuma(c, ala ? 1 : 0, x, y, h); return;
      }
      // la coda
      if (x < -0.28 && x > -0.5 && ay < Math.max(0.06 + 0.12 * (-0.28 - x), mt * 0.5)) { o.v = 0.7; o.c = piuma(c, 4, x, y, h); }
    }
  });
  // ==== fine uccellini ====

