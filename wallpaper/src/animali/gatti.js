  // ==== animale: gatti ====
  // Gatti: visti dall'alto, in un salotto. Camminano piano, si siedono a lavarsi, ogni
  // tanto uno fa una corsa pazza o va a dare una zampata al gomitolo; dormono
  // acciambellati sui cuscini. Al clic arriva un topo: i gatti vicini lo rincorrono, lo
  // prendono, ci giocano un po' e lo lasciano andare, finché il topo non trova una tana
  // (un topo che passa vicino a un gatto che dorme lo sveglia).
  // c.state: 0 cammina, 1 seduto, 2 corsa pazza, 3 verso il gomitolo. c.coat: il mantello.
  // I topi stanno nello stato della scena (s.topi), vedi SCENES.gatti.
  // il topo più vicino da rincorrere: non in bocca a un gatto, non nella tana, non appena lasciato
  function topoDaPrendere(s, c, r) {
    var best = r * r, m = null;
    for (var i = 0; i < s.topi.length; i++) {
      var q = s.topi[i];
      if (q.preso || q.dentro > 0 || q.libero > 0 || q.prese >= 3) continue;
      var d2 = (q.x - c.x) * (q.x - c.x) + (q.y - c.y) * (q.y - c.y);
      if (d2 < best) { best = d2; m = q; }
    }
    return m;
  }
  // il gatto apre la bocca: il topo scappa, con un attimo di vantaggio
  function lasciaTopo(c, m, w) {
    m.preso = null; c.preso = null; m.libero = 0.7; m.sp = 4;
    m.th = c.th + (w.rnd() < 0.5 ? -1 : 1) * (0.8 + w.rnd() * 1.2);
    // dopo due prese il gioco stufa
    c.noia = m.prese >= 2 ? 8 + w.rnd() * 8 : 0.5 + w.rnd() * 0.7;
    c.state = 1; c.timer = 0.8 + w.rnd() * 1.2;
  }
  // colore del mantello in un punto (parte: 0 corpo, 1 testa, 2 coda, 3 zampe, 4 orecchie)
  function mantello(c, x, y, parte) {
    var sd = c.seed * 50, ay = y < 0 ? -y : y;
    var riga = Math.sin(x * 34 + Math.sin(y * 9 + sd) * 0.8 + sd) > 0.4;
    switch (c.coat) {
      case 0: return parte === 3 || (parte === 1 && x > 0.44) ? 0 : riga && ay > 0.025 ? 2 : 1; // rosso tigrato
      case 1: return parte === 3 ? 0 : riga && ay > 0.025 ? 4 : 3;                              // grigio tigrato
      case 2: return parte === 4 ? 6 : 5;                                                        // nero
      case 3: return parte === 4 ? 11 : 0;                                                       // bianco
      case 4: {                                                                                  // tricolore
        var n = Math.sin(x * 9 + sd) * Math.cos(y * 11 + sd * 0.7) + 0.6 * Math.sin(x * 4.3 - y * 5 + sd * 1.3);
        return parte === 3 ? 0 : n > 0.5 ? 1 : n < -0.55 ? 5 : 0;
      }
      case 5: return parte === 3 || (parte === 1 && x > 0.43) || (parte === 0 && x > 0.17 && ay < 0.08) ? 0 : 5; // con lo sparato
      default: return parte === 0 || (parte === 1 && x < 0.38) ? 7 : 8;                          // siamese
    }
  }
  // dentro il triangolo abc?
  function nelTriangolo(px, py, ax, ay, bx, by, cx, cy) {
    var d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
    var d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
    var d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  }
  // la coda come spezzata di 7 punti (coordinate della forma), rifatta a ogni fotogramma
  function codaMicio(c) {
    var P = c.coda || (c.coda = new Float32Array(14)), si = c.sit, base = -0.27 + 0.05 * si, L = 0.52;
    var lato = c.lato, sw = Math.sin(c.tailPh);
    for (var k = 0; k < 7; k++) {
      var u = k / 6;
      // in piedi: dietro, piegata a uncino verso un lato, ondeggia; seduto: avvolta intorno al
      // corpo, la punta che batte
      var wx = base - L * u * (1 - 0.25 * u * u), wy = 0.14 * Math.sin(c.tailPh * 0.8 - u * 2.4) * u + lato * 0.2 * u * u * u;
      var a = Math.PI - lato * (0.3 + 2.2 * u), R = 0.17 + 0.05 * u;
      var sx = -0.06 + Math.cos(a) * R, sy = Math.sin(a) * R + (u > 0.8 ? lato * 0.04 * sw : 0);
      P[k * 2] = lerp(wx, sx, si); P[k * 2 + 1] = lerp(wy, sy, si);
    }
    // il riquadro della coda: fuori non si cerca neanche
    var B = c.codaB || (c.codaB = [0, 0, 0, 0]);
    B[0] = B[1] = P[0]; B[2] = B[3] = P[1];
    for (k = 1; k < 7; k++) {
      B[0] = Math.min(B[0], P[k * 2]); B[1] = Math.max(B[1], P[k * 2]);
      B[2] = Math.min(B[2], P[k * 2 + 1]); B[3] = Math.max(B[3], P[k * 2 + 1]);
    }
  }
  function distCoda(c, x, y) {
    var P = c.coda, B = c.codaB, best = 9, m = 0.08;
    if (x < B[0] - m || x > B[1] + m || y < B[2] - m || y > B[3] + m) return best;
    for (var k = 0; k < 6; k++) {
      var d = segD(x, y, P[k * 2], P[k * 2 + 1], P[k * 2 + 2], P[k * 2 + 3]);
      if (d < best) best = d;
    }
    return best;
  }
  // acciambellato sul cuscino: una palla con la testa infilata nella coda. Il corpo più
  // tenue, testa e coda più accese: così si distinguono anche con il mantello tutto uguale
  function micioDorme(x, y, c, o) {
    var r = 0.26 * (1 + 0.025 * Math.sin(c.ph)), d = Math.sqrt(x * x + y * y), a = Math.atan2(y, x);
    var ta = 0.55, ox = Math.cos(ta), oy = Math.sin(ta), hx = ox * 0.2, hy = oy * 0.2;
    // orecchie, in fuori
    if (nelTriangolo(x, y, hx + ox * 0.07 - oy * 0.1, hy + oy * 0.07 + ox * 0.1, hx + ox * 0.2 - oy * 0.04, hy + oy * 0.2 + ox * 0.04,
                     hx + ox * 0.12 - oy * 0.15, hy + oy * 0.12 + ox * 0.15)) { o.v = 0.85; o.c = mantello(c, 0.4, 0, 4); return; }
    var ex = x - hx, ey = y - hy, dh = (ex * ex + ey * ey) / 0.0121;
    if (dh < 1) { o.v = 1 - 0.15 * dh; o.c = mantello(c, 0.4, ex, 1); return; }
    // la coda lungo il bordo, dalla schiena fino al muso
    var da = angDiff(a, ta + 0.45);
    if (da > 0 && da < 2.7 && Math.abs(d - r + 0.02) < Math.max(0.05, c.mt * 0.6)) { o.v = 0.95; o.c = mantello(c, -0.5, 0, 2); return; }
    if (d < r) { o.v = 0.5 + 0.2 * (1 - d / r); o.c = mantello(c, x * 0.9, y, 0); }
  }

  SPECIES.push({
    id: 'gatti', label: 'Gatti', dot: '#f2a144',
    // 0 bianco, 1 rosso, 2 strisce rosse, 3 grigio, 4 strisce grigie, 5 nero, 6 nero scuro,
    // 7 crema, 8 bruno (siamese), 9 occhi verdi, 10 occhi gialli, 11 naso rosa
    pal: ['#f4efe6', '#f2a144', '#c0641f', '#a8aebb', '#6c7282', '#5a6072', '#3c404d', '#ecd6aa', '#7a5a40',
          '#a6e86a', '#ffcf4a', '#f4a6c8'],
    dens: 1100, min: 4, max: 13, smin: 10, smax: 18, off: -0.18, rad: 0.82,
    sosta: [14, 22], // tanto quanto dormono su un cuscino (secondi)
    clicTesto: 'arriva un topo',
    clic: function (w, x, y, s) {
      w.ripple(x, y, 4, 0.6, 0);
      if (!s || !s.topi || s.topi.length >= 6) return;
      s.topi.push({ x: x, y: y, th: w.rnd() * TAU, sp: 0, ph: 0, seed: w.rnd(), nato: w.t, a: 0,
                    preso: null, tieni: 0, prese: 0, libero: 0.5, tana: null, scegli: 0, dentro: 0 });
    },
    spawn: function (c, w) {
      c.th = w.rnd() * TAU; c.hd = c.th; c.state = 0; c.timer = 1 + w.rnd() * 5;
      c.curl = 0; c.sit = 0; c.lato = w.rnd() < 0.5 ? -1 : 1; c.tailPh = w.rnd() * TAU; c.gait = 0;
      c.testa = 0; c.lecca = 0; c.noia = 0; c.preso = null;
      var r = w.rnd();
      c.coat = r < 0.22 ? 0 : r < 0.4 ? 1 : r < 0.56 ? 2 : r < 0.66 ? 3 : r < 0.78 ? 4 : r < 0.9 ? 5 : 6;
    },
    sveglia: function (c, w) {
      // dal cuscino: si stira, si siede un attimo e poi va
      c.state = 1; c.timer = 1.2 + w.rnd() * 2; c.flee = 0;
    },
    update: function (c, dt, t, w) {
      var s = w.sceneSp === c.kind ? w.sceneData(c.kind) : null, target = 0, testa = 0, m = null;
      c.tailPh += dt * (c.sit > 0.5 ? 1.2 : 2 + c.sp * 0.25);
      if (c.noia > 0) c.noia -= dt;
      if (c.perched) {
        c.curl = Math.min(1, c.curl + dt * 1.2); c.sp = 0; c.ph += dt * 1.4; c.sit = 0;
        // un topo che passa vicino lo sveglia
        if (s && s.topi && c.curl > 0.9 && topoDaPrendere(s, c, c.S * 1.1)) { w.release(c); c.cool = 12; c.noia = 0; }
        codaMicio(c);
        return;
      }
      c.curl = Math.max(0, c.curl - dt * 1.6);
      if (c.preso && (c.preso.preso !== c || c.flee > 0 || (c.preso.tieni -= dt) <= 0)) lasciaTopo(c, c.preso, w);
      if (c.preso) {
        // il topo in bocca: seduto, la coda che batte
        m = c.preso; c.sit = Math.min(1, c.sit + dt * 3);
        m.x = c.x + Math.cos(c.th) * 0.55 * c.S; m.y = c.y + Math.sin(c.th) * 0.55 * c.S; m.th = c.th + 0.6 * Math.sin(t * 5);
      } else if (c.curl > 0.3) {
        // si sta alzando
      } else if (c.flee > 0) {
        // spavento (scatta il minuto): un balzo via
        steer(c, c.fleeTh, 6, dt); target = 12 + 6 * c.z; c.state = 0; c.timer = 0.5;
      } else if (s && s.topi && c.noia <= 0 && (m = topoDaPrendere(s, c, w.pokeR * 1.25))) {
        if (c.goal) w.release(c);
        c.cool = Math.max(c.cool, 4);
        // punta dove il topo sta andando
        var px = m.x + Math.cos(m.th) * m.sp * 0.25, py = m.y + Math.sin(m.th) * m.sp * 0.25;
        steer(c, Math.atan2(py - c.y, px - c.x), 7, dt);
        target = 10 + 6 * c.z;
        var mx = c.x + Math.cos(c.th) * 0.5 * c.S, my = c.y + Math.sin(c.th) * 0.5 * c.S, reach = Math.max(1.3, c.S * 0.17);
        if ((m.x - mx) * (m.x - mx) + (m.y - my) * (m.y - my) < reach * reach) {
          // preso
          m.preso = c; m.tieni = 1.2 + w.rnd() * 1.6; m.prese++; c.preso = m;
          w.ripple(m.x, m.y, 1.5 + c.S * 0.2, 0.6, 0);
        }
        c.state = 0; c.timer = 1;
      } else if (c.goal) {
        // verso un cuscino
        c.sit = Math.max(0, c.sit - dt * 3);
        goTo(c, 3, 2.5 + 2.5 * c.z, 0.5, 2.5, dt);
        c.gait += dt * c.sp / (0.55 * c.S) * TAU;
        codaMicio(c);
        return;
      } else {
        if ((c.timer -= dt) <= 0) {
          var r = w.rnd();
          // più seduti che in giro: sono gatti
          if (c.state !== 1 && r < 0.6) { c.state = 1; c.timer = 5 + w.rnd() * 10; c.lato = w.rnd() < 0.5 ? -1 : 1; }
          else if (r < 0.86) {
            c.state = 0; c.timer = 2 + w.rnd() * 5;
            // di solito verso un punto qualsiasi del salotto
            if (w.rnd() < 0.7) c.hd = Math.atan2(w.rows * (0.1 + 0.8 * w.rnd()) - c.y, w.cols * (0.1 + 0.8 * w.rnd()) - c.x);
            else c.hd = c.th + (w.rnd() - 0.5) * 2;
          } else if (r < 0.92 && s && s.gomitoli && s.gomitoli.length) { c.state = 3; c.timer = 8; }
          else { c.state = 2; c.timer = 0.8 + w.rnd() * 1.2; c.hd = w.rnd() * TAU; }
        }
        if (c.state === 0) {
          c.hd += (w.rnd() - 0.5) * 0.8 * dt;
          steer(c, c.hd, 1.3, dt); target = 1.6 + 2.2 * c.z;
        } else if (c.state === 1) {
          // seduto: si guarda intorno, ogni tanto si lecca una zampa
          if (c.lecca > 0) { c.lecca -= dt; testa = c.lato * 1.1 + 0.18 * Math.sin(t * 11); }
          else {
            testa = 0.55 * Math.sin(t * 0.6 + c.seed * 9) * Math.sin(t * 0.23 + c.seed * 3);
            if (w.rnd() < dt * 0.15) c.lecca = 1.5 + w.rnd() * 2;
          }
        } else if (c.state === 2) {
          steer(c, c.hd, 5, dt); target = 13 + 6 * c.z; testa = 0;
        } else {
          // una zampata al gomitolo più vicino
          var g = null, gd = 1e9;
          for (var k = 0; s && s.gomitoli && k < s.gomitoli.length; k++) {
            var gg = s.gomitoli[k], d2 = (gg.x - c.x) * (gg.x - c.x) + (gg.y - c.y) * (gg.y - c.y);
            if (d2 < gd) { gd = d2; g = gg; }
          }
          if (!g) c.timer = 0;
          else {
            steer(c, Math.atan2(g.y - c.y, g.x - c.x), 4, dt); target = 4 + 4 * c.z;
            if (Math.sqrt(gd) < g.r + c.S * 0.5) {
              var a = c.th + (w.rnd() - 0.5) * 1.2, f = 7 + w.rnd() * 6;
              g.vx += Math.cos(a) * f; g.vy += Math.sin(a) * f;
              c.state = 1; c.timer = 1.5 + w.rnd() * 2.5; c.lato = w.rnd() < 0.5 ? -1 : 1;
            }
          }
        }
      }
      var seduto = c.preso || c.curl > 0.3 || (c.state === 1 && !(c.flee > 0) && !m) ? 1 : 0;
      if (seduto) target = 0;
      c.sit += (seduto - c.sit) * Math.min(1, (seduto ? 2.5 : 5) * dt);
      c.testa += (testa - c.testa) * Math.min(1, 6 * dt);
      c.sp += (target - c.sp) * Math.min(1, (target > c.sp ? 4 : 6) * dt);
      c.gait += dt * c.sp / (0.55 * c.S) * TAU;
      advance(c, dt);
      codaMicio(c);
    },
    shape: function (x, y, c, o) {
      if (c.curl > 0.5) { micioDorme(x, y, c, o); return; }
      var mt = c.mt, si = c.sit, ay = y < 0 ? -y : y;
      // la testa, girata di c.testa intorno al collo
      var nx = 0.22, ca = Math.cos(c.testa), sa = Math.sin(c.testa);
      var hx = nx + (x - nx) * ca + y * sa, hy = -(x - nx) * sa + y * ca, ahy = hy < 0 ? -hy : hy;
      if (hx > 0.18) {
        if (mt < 0.07) {
          var ex = hx - 0.425, ey = ahy - 0.055;
          if (ex * ex + ey * ey < 0.0011) { o.v = 1; o.c = c.coat === 2 || c.coat === 5 ? 10 : 9; return; }
          if (hx > 0.465 && hx < 0.5 && ahy < 0.02) { o.v = 0.9; o.c = 11; return; }
        }
        var qx = (hx - 0.37) / 0.13, qy = hy / 0.14, dq = qx * qx + qy * qy;
        if (dq < 1) { o.v = 0.95 - 0.25 * dq; o.c = mantello(c, hx, hy, 1); return; }
        // orecchie: triangoli in fuori e un po' in avanti
        if (nelTriangolo(hx, ahy, 0.27, 0.08, 0.43, 0.1, 0.34, 0.23)) { o.v = 0.85; o.c = mantello(c, hx, hy, 4); return; }
        // il collo
        if (hx < 0.3 && ahy < 0.12 - 0.15 * (hx - 0.18)) { o.v = 0.9; o.c = mantello(c, hx, hy, 0); return; }
      }
      // corpo: seduto è più corto e più tondo dietro
      var bcx = -0.02 - 0.08 * si, brx = 0.29 - 0.08 * si, bry = (0.16 + 0.035 * si) * (x < bcx ? 1.06 : 1);
      var bx = (x - bcx) / brx, by = y / bry, db = bx * bx + by * by;
      if (db < 1) { o.v = 0.92 - 0.3 * db; o.c = mantello(c, x, y, 0); return; }
      // zampe: in piedi ai lati del corpo, che vanno avanti e indietro; seduto le due davanti
      var pr = Math.max(0.045, mt * 0.55), k, px, py;
      if (si < 0.5) {
        for (k = 0; k < 4; k++) {
          var fase = c.gait + (k === 0 || k === 3 ? 0 : Math.PI);
          px = (k < 2 ? 0.17 : -0.19) + 0.06 * Math.sin(fase) * Math.min(1, c.sp);
          py = (k % 2 ? 1 : -1) * 0.15;
          if ((x - px) * (x - px) + (y - py) * (y - py) < pr * pr) { o.v = 0.8; o.c = mantello(c, x, y, 3); return; }
        }
      } else {
        px = 0.19 - 0.08 * si; py = 0.06;
        if ((x - px - 0.05) * (x - px - 0.05) + (ay - py) * (ay - py) < pr * pr) { o.v = 0.8; o.c = mantello(c, x, y, 3); return; }
      }
      // coda
      if (c.coda) {
        var dc = distCoda(c, x, y);
        if (dc < Math.max(0.038, mt * 0.6)) { o.v = 0.75; o.c = mantello(c, -0.5, y, 2); }
      }
    }
  });
  // ==== fine gatti ====

