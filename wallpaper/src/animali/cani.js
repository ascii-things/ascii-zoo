  // ==== animale: cani ====
  // Cani: in un giardino visti dall'alto. Vanno in giro col naso a terra, si siedono scodinzolando,
  // ogni tanto trottano da un'altra parte o si sdraiano davanti alla cuccia o all'ombra di un
  // cespuglio. Al clic arriva una pallina: i cani vicini ci corrono (a volte fanno a gara), chi
  // arriva primo la prende in bocca, se la porta in giro tutto contento e poi la lascia.
  // c.state: 0 annusa, 1 seduto, 2 trotta, 3 sdraiato; c.palla: la pallina che insegue o che ha
  // in bocca (s.palle, vedi SCENES.cani); c.coda: angolo della coda.
  // la pallina libera più vicina: una lanciata da poco, o (ogni tanto, per giocare) una ferma
  // sul prato; non quella appena lasciata
  function pallaVicina(s, c, r, w, dt) {
    if (c.nonPalla > 0) return null;
    var best = r * r, p = null, gioca = w.rnd() < dt * 0.03;
    for (var i = 0; i < s.palle.length; i++) {
      var b = s.palle[i];
      if (b.preso || (w.t - b.nata > 12 && !gioca)) continue;
      var d2 = (b.x - c.x) * (b.x - c.x) + (b.y - c.y) * (b.y - c.y);
      if (d2 < best) { best = d2; p = b; }
    }
    return p;
  }
  // il colore del pelo: parte 0 corpo, 1 testa, 2 orecchie, 3 muso, 4 coda, 5 zampe
  function mantoCane(c, parte, x, y) {
    var ay = y < 0 ? -y : y;
    switch (c.coat) {
      case 0: return [0, 0, 1, 2, 1, 2][parte];                                   // dorato
      case 1:                                                                    // dalmata
        if (parte === 2) return 4;
        return Math.sin(x * 47 + c.seed * 20) * Math.sin(y * 53 + c.seed * 31) > 0.55 ? 4 : 3;
      case 2: return parte === 3 || parte === 5 || (parte === 0 && ay < 0.04) ? 5 : 4;             // nero
      case 3:                                                                    // segugio
        if (parte === 0) return x > -0.22 && x < 0.12 && ay < 0.11 ? 4 : 6;
        return [6, 6, 7, 3, 3, 3][parte];
      default:                                                                   // bianco e nero
        if (parte === 0) return x > 0.16 ? 3 : 4;
        if (parte === 1) return ay < 0.03 ? 3 : 4;
        return [4, 4, 4, 3, 3, 3][parte];
    }
  }

  SPECIES.push({
    id: 'cani', label: 'Cani', dot: '#d9a441',
    // 0 dorato, 1 dorato scuro, 2 dorato chiaro, 3 bianco, 4 nero, 5 nero lucido, 6 fulvo,
    // 7 marrone, 8 naso, 9 lingua, 10 collare
    pal: ['#d9a441', '#a8762a', '#f0cf86', '#f3f0e8', '#2d2d33', '#55555f', '#c4843e', '#7a4a26',
          '#151518', '#f27a8a', '#d6403a'],
    dens: 2600, min: 2, max: 6, smin: 14, smax: 21, off: 0.02, rad: 0.72,
    sosta: [12, 18], // sdraiati davanti alla cuccia o all'ombra
    clicTesto: 'una pallina da prendere',
    clic: function (w, x, y, s) {
      w.ripple(x, y, 3, 0.6, 0);
      if (!s || !s.palle) return;
      // al massimo 3 palline: la più vecchia (non in bocca a nessuno) se ne va
      if (s.palle.length >= 3) {
        for (var k = 0; k < s.palle.length; k++) if (!s.palle[k].preso) { s.palle.splice(k, 1); break; }
        if (s.palle.length >= 3) return;
      }
      var a = w.rnd() * TAU, v = 4 + w.rnd() * 5;
      s.palle.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, preso: null, salto: 1, ferma: 0, nata: w.t });
    },
    spawn: function (c, w) {
      c.th = w.rnd() * TAU; c.hd = c.th; c.state = 0; c.timer = 2 + w.rnd() * 4; c.coda = 0; c.codaPh = w.rnd() * TAU;
      c.testa = 0; c.naso = 0; c.sit = 0; c.giu = 0; c.palla = null; c.porta = 0; c.lingua = 0;
      var r = w.rnd();
      c.coat = r < 0.3 ? 0 : r < 0.48 ? 1 : r < 0.64 ? 2 : r < 0.82 ? 3 : 4;
    },
    sveglia: function (c, w) { c.state = 1; c.timer = 1 + w.rnd() * 2; c.giu = 0.6; },
    update: function (c, dt, t, w) {
      var s = w.sceneSp === c.kind ? w.sceneData(c.kind) : null, target = 0, testa = 0, naso = 0, contento = 0.3;
      if (c.perched) {
        // sdraiato al suo posto: la testa sulle zampe, la coda ferma
        c.sp = 0; c.giu = Math.min(1, c.giu + dt * 1.5); c.sit = 0; c.coda += (0 - c.coda) * dt;
        if (s && pallaVicina(s, c, w.pokeR * 1.6, w, 0)) { w.release(c); c.cool = 10; } // una pallina: in piedi!
        return;
      }
      c.giu = Math.max(0, c.giu - dt * 2.5);
      if (c.nonPalla > 0) c.nonPalla -= dt;
      var b = c.palla;
      if (b && (s ? s.palle.indexOf(b) < 0 : true)) b = c.palla = null;
      if (b && b.preso && b.preso !== c) b = c.palla = null; // l'ha presa un altro
      if (!b && s && !(c.flee > 0)) {
        var p = pallaVicina(s, c, w.pokeR * 1.7, w, dt);
        if (p) { b = c.palla = p; if (c.goal) w.release(c); }
      }
      if (b && b.preso === c) {
        // in bocca: in giro tutto contento, poi la lascia
        b.x = c.x + Math.cos(c.th) * c.S * 0.55; b.y = c.y + Math.sin(c.th) * c.S * 0.55;
        contento = 1;
        if ((c.porta -= dt) <= 0) {
          b.preso = null; b.vx = Math.cos(c.th) * 2; b.vy = Math.sin(c.th) * 2; b.ferma = 0; c.palla = null; c.nonPalla = 10;
          c.state = 1; c.timer = 2 + w.rnd() * 3; c.cool = Math.max(c.cool, 6);
        } else {
          if ((c.timer -= dt) <= 0) { c.hd = c.th + (w.rnd() - 0.5) * 2.4; c.timer = 1 + w.rnd() * 1.5; }
          // resta nel giardino: vicino al bordo torna verso il centro
          if (c.x < c.S || c.x > w.cols - c.S || c.y < c.S * 0.6 || c.y > w.rows - c.S * 0.6) c.hd = Math.atan2(w.rows / 2 - c.y, w.cols / 2 - c.x);
          steer(c, c.hd, 2.5, dt); target = 5 + 3 * c.z;
        }
      } else if (b) {
        // di corsa alla pallina, puntando dove sta andando
        c.cool = Math.max(c.cool, 5);
        var px = b.x + b.vx * 0.3, py = b.y + b.vy * 0.3, dx = px - c.x, dy = py - c.y;
        steer(c, Math.atan2(dy, dx), 6, dt); target = 15 + 7 * c.z; contento = 1; c.lingua = 1;
        var mx = c.x + Math.cos(c.th) * c.S * 0.5, my = c.y + Math.sin(c.th) * c.S * 0.5, reach = Math.max(1.4, c.S * 0.12);
        if ((b.x - mx) * (b.x - mx) + (b.y - my) * (b.y - my) < reach * reach) {
          b.preso = c; c.porta = 5 + w.rnd() * 5; c.timer = 0.5; c.hd = c.th + Math.PI * (w.rnd() < 0.5 ? 0.7 : -0.7);
          w.ripple(b.x, b.y, 2, 0.5, 0);
        }
      } else if (c.goal) {
        // verso la cuccia o l'ombra, al passo
        goTo(c, 3, 3 + 2 * c.z, 0.6, 3, dt);
        c.ph += dt * c.sp * 1.1; c.codaPh += dt * 4; c.coda = 0.35 * Math.sin(c.codaPh);
        return;
      } else if (c.flee > 0) {
        steer(c, c.fleeTh, 5, dt); target = 9 + 4 * c.z;
      } else {
        if ((c.timer -= dt) <= 0) {
          var r = w.rnd();
          if (r < 0.4) { c.state = 0; c.timer = 3 + w.rnd() * 6; c.hd = c.th + (w.rnd() - 0.5) * 1.5; }
          else if (r < 0.7) { c.state = 1; c.timer = 3 + w.rnd() * 6; }
          else if (r < 0.9) { c.state = 2; c.timer = 2 + w.rnd() * 3; c.hd = Math.atan2(w.rows * (0.15 + 0.7 * w.rnd()) - c.y, w.cols * (0.1 + 0.8 * w.rnd()) - c.x); }
          else { c.state = 3; c.timer = 6 + w.rnd() * 10; }
        }
        if (c.state === 0) {
          // col naso a terra, a zig-zag
          c.hd += (w.rnd() - 0.5) * 1.5 * dt;
          steer(c, c.hd + 0.4 * Math.sin(t * 1.3 + c.seed * 9), 1.5, dt); target = 1.4 + 1.4 * c.z; naso = 1;
          testa = 0.35 * Math.sin(t * 2.1 + c.seed * 7);
        } else if (c.state === 1) {
          testa = 0.5 * Math.sin(t * 0.5 + c.seed * 5) * Math.sin(t * 0.21 + c.seed); contento = 0.6;
        } else if (c.state === 2) {
          steer(c, c.hd, 2.5, dt); target = 5 + 3 * c.z; contento = 0.7;
        } else {
          c.giu = Math.min(1, c.giu + dt * 3);
        }
      }
      var seduto = !b && c.state === 1 && !(c.flee > 0) ? 1 : 0;
      if (seduto || (!b && c.state === 3)) target = 0;
      c.sit += (seduto - c.sit) * Math.min(1, 4 * dt);
      c.testa += (testa - c.testa) * Math.min(1, 5 * dt);
      c.naso += (naso - c.naso) * Math.min(1, 4 * dt);
      c.lingua = Math.max(0, c.lingua - dt * 0.3);
      c.sp += (target - c.sp) * Math.min(1, (target > c.sp ? 3 : 5) * dt);
      c.ph += dt * c.sp * 1.1;
      // la coda: più è contento, più scodinzola
      c.codaPh += dt * (4 + 10 * contento);
      c.coda = (0.15 + 0.5 * contento) * Math.sin(c.codaPh) * (c.state === 3 && !b ? 0.2 : 1);
      advance(c, dt);
    },
    shape: function (x, y, c, o) {
      var mt = c.mt, ay = y < 0 ? -y : y, giu = c.giu, sit = c.sit;
      // la testa: gira sul collo, col naso a terra va un po' avanti
      var nx = 0.26, ca = Math.cos(c.testa), sa = Math.sin(c.testa);
      var hx = nx + (x - nx) * ca + y * sa - 0.04 * c.naso + 0.04 * giu, hy = -(x - nx) * sa + y * ca, ahy = hy < 0 ? -hy : hy;
      if (hx > 0.26) {
        // il muso, il naso, la lingua quando corre
        if (hx > 0.47 && hx < 0.55 && ahy < Math.max(0.035, mt * 0.5)) { o.v = 0.9; o.c = 8; return; }
        if (hx > 0.4 && hx < 0.5 && ahy < 0.06) { o.v = 0.8; o.c = mantoCane(c, 3, hx, hy); return; }
        if (c.lingua > 0.3 && hx > 0.5 && hx < 0.58 && hy > -0.03 && hy < 0.035) { o.v = 0.85; o.c = 9; return; }
        // le orecchie, che pendono ai lati
        var ox = (hx - 0.31) / 0.08, oy = (ahy - 0.125) / 0.06;
        if (ox * ox + oy * oy < 1) { o.v = 0.75; o.c = mantoCane(c, 2, hx, hy); return; }
        var dhx = (hx - 0.37) / 0.125, dhy = hy / 0.105;
        if (dhx * dhx + dhy * dhy < 1) {
          if (ahy > 0.035 && ahy < 0.07 && hx > 0.38 && hx < 0.42) { o.v = 1; o.c = 8; return; } // occhi
          o.v = 0.9; o.c = mantoCane(c, 1, hx, hy); return;
        }
      }
      // il collare
      if (x > 0.2 && x < 0.25 && ay < 0.1) { o.v = 0.85; o.c = 10; return; }
      // il corpo: da seduto il dietro si accorcia
      var dietro = -0.3 + 0.12 * sit, bx = (x - (0.25 + dietro) / 2) / ((0.25 - dietro) / 2), by = y / (0.15 + 0.02 * giu), b = bx * bx + by * by;
      if (b < 1) { o.v = 0.9 - 0.25 * b; o.c = mantoCane(c, 0, x, y); return; }
      // le zampe: si vedono di lato quando cammina, davanti quando è sdraiato
      if (giu > 0.5 && x > 0.25 && x < 0.42 && ay > 0.05 && ay < 0.1) { o.v = 0.7; o.c = mantoCane(c, 5, x, y); return; }
      if (c.sp > 0.5 && ay > 0.14 && ay < 0.2) {
        var pz = Math.sin(c.ph * 2.2) * 0.06;
        if (Math.abs(x - 0.12 - pz) < 0.04 || Math.abs(x + 0.2 + pz) < 0.04) { o.v = 0.65; o.c = mantoCane(c, 5, x, y); return; }
      }
      // la coda, che scodinzola
      var cx = x - dietro, ct = Math.cos(c.coda), st = Math.sin(c.coda), tx = -(cx * ct + y * st), ty = -cx * st + y * ct;
      if (tx > 0 && tx < 0.26 && Math.abs(ty) < Math.max(0.03, mt * 0.5)) { o.v = 0.7; o.c = mantoCane(c, 4, x, y); }
    }
  });
  // ==== fine cani ====

