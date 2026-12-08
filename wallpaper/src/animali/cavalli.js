  // ==== animale: cavalli ====
  // Cavalli: visti di profilo, come in una prateria guardata da lontano. Non ruotano
  // come gli altri: c.face (1 = verso destra, -1 = verso sinistra) dice dove guardano,
  // c.mv è la pendenza del cammino (vanno quasi in orizzontale) e c.th resta
  // orizzontale, inclinato solo dal beccheggio del galoppo. Nella forma y va verso il
  // basso: per chi guarda a sinistra si ribalta, così è allo specchio e non capovolto.
  // Andature (c.mode): 0 pascola, 1 passo, 2 trotto, 3 galoppo (solo se spaventati).
  var HORSE_V = [0, 0.3, 0.8, 1.9]; // velocità di ogni andatura, in corpi al secondo
  // fase di ogni zampa (× π): anteriore vicina, anteriore lontana, posteriore vicina, posteriore lontana
  var GAIT_WALK = [0.5, 1.5, 0, 1], GAIT_TROT = [0, 1, 1, 0], GAIT_GALLOP = [0.8, 1.05, 0, 0.2];
  // mantelli (indici di pal): chiaro, base, ombra, crini, parte bassa delle zampe, zoccoli
  var COATS = [
    [1, 2, 3, 4, 4, 4], // baio
    [1, 2, 3, 3, 2, 4], // sauro
    [0, 5, 1, 0, 5, 4], // palomino
    [0, 6, 7, 0, 6, 7], // grigio
    [2, 3, 4, 4, 4, 4], // baio scuro
    [0, 0, 6, 4, 0, 4]  // pezzato: macchie di baio sul bianco
  ];

  // La posa, calcolata una volta per fotogramma (la forma la legge per ogni cella):
  // 0-4 collo (base, direzione, lunghezza), 5-9 testa (nuca, direzione, lunghezza),
  // 10-11 punta delle orecchie, 12-13 occhio, 14 sobbalzo del corpo, 15-22 coda (4 punti),
  // 23-46 zampe, 6 numeri l'una (spalla o anca, ginocchio, zoccolo)
  function horsePose(c, t) {
    var G = c.G, vr = c.sp / c.S, ph = c.ph, k;
    var gw = clamp((vr - 0.4) / 0.35, 0, 1), gg = clamp((vr - 1.1) / 0.55, 0, 1), mov = clamp(vr / 0.12, 0, 1);
    var bob = -(0.012 + 0.02 * gw) * Math.abs(Math.sin(ph)) * mov - 0.04 * gg * Math.max(0, Math.sin(ph + 1));
    var nod = (0.05 * (1 - gg) * Math.sin(2 * ph) + 0.1 * gg * Math.sin(ph + 0.6)) * mov;
    var munch = 0.07 * c.gz * Math.sin(t * 3.1 + c.seed * 17); // strappa l'erba
    var na = lerp(lerp(-1.05, -0.78, gg), 0.8, c.gz) + nod;
    var ha = lerp(lerp(0.85, 0.55, gg), 1.4, c.gz) + nod * 0.5 + munch;
    G[0] = 0.23; G[1] = -0.04 + bob; G[2] = Math.cos(na); G[3] = Math.sin(na); G[4] = 0.42;
    G[5] = G[0] + G[2] * 0.42; G[6] = G[1] + G[3] * 0.42;
    G[7] = Math.cos(ha); G[8] = Math.sin(ha); G[9] = 0.27;
    var ea = ha - 1.95 - 0.45 * gg; // al galoppo le orecchie vanno indietro
    G[10] = G[5] - 0.015 + Math.cos(ea) * 0.1; G[11] = G[6] + Math.sin(ea) * 0.1;
    G[12] = G[5] + G[7] * 0.08 + G[8] * 0.014; G[13] = G[6] + G[8] * 0.08 - G[7] * 0.014;
    G[14] = bob;
    // coda: pende e scaccia le mosche da fermo, si alza al trotto, vola al galoppo
    var lift = 0.25 * gw + 0.85 * gg;
    var a = 0.55 + 0.9 * lift + (1 - lift) * 0.3 * Math.sin(t * 1.3 + c.seed * 7) * (0.4 + 0.6 * c.gz);
    var tx = -0.36, ty = -0.1 + bob;
    G[15] = tx; G[16] = ty;
    for (k = 0; k < 3; k++) {
      tx -= Math.sin(a) * 0.14; ty += Math.cos(a) * 0.14;
      G[17 + k * 2] = tx; G[18 + k * 2] = ty;
      a += -0.2 * (1 - lift) + 0.18 * gg * Math.sin(c.mph * 2 - k * 1.3);
    }
    // zampe: oscillano avanti e indietro; quella che torna avanti si piega
    var amp = (0.32 + 0.16 * gw + 0.3 * gg) * mov, flex = (0.6 + 0.25 * gw + 0.5 * gg) * mov;
    for (k = 0; k < 4; k++) {
      var fore = k < 2, b = 23 + k * 6;
      var p = ph + lerp(lerp(GAIT_WALK[k], GAIT_TROT[k], gw), GAIT_GALLOP[k], gg) * Math.PI;
      var th = amp * Math.sin(p) - (fore ? 0 : 0.22), bend = flex * Math.max(0, Math.cos(p));
      var lo = fore ? th - bend : th + 0.3 - bend * 0.7; // garretto: la parte bassa torna in avanti
      var jx = fore ? 0.21 : -0.23, jy = (fore ? 0.05 : 0.03) + bob;
      var kx = jx + Math.sin(th) * 0.23, ky = jy + Math.cos(th) * 0.23;
      G[b] = jx; G[b + 1] = jy; G[b + 2] = kx; G[b + 3] = ky;
      G[b + 4] = kx + Math.sin(lo) * 0.23; G[b + 5] = ky + Math.cos(lo) * 0.23;
    }
    c.pitch = 0.07 * gg * Math.sin(ph + 0.3);
  }
  function horseLeg(x, y, c, o, k, near) {
    var G = c.G, b = 23 + k * 6, K = COATS[c.kind2], mt = c.mt;
    if (segD(x, y, G[b], G[b + 1], G[b + 2], G[b + 3]) < Math.max(0.058 - 0.02 * segT(), mt * 0.8)) {
      o.v = near ? 0.85 : 0.55; o.c = near ? K[1] : K[2]; return true;
    }
    if (segD(x, y, G[b + 2], G[b + 3], G[b + 4], G[b + 5]) < Math.max(0.034, mt * 0.8)) {
      o.v = near ? 0.8 : 0.52;
      o.c = segT() > 0.84 ? K[5] : (c.socks >> k) & 1 ? 0 : K[4];
      return true;
    }
    return false;
  }

  SPECIES.push({
    id: 'cavalli', label: 'Cavalli', dot: '#a98bff', // il viola dei fiori della prateria
    // 0 crema, 1-3 sauro (chiaro, medio, scuro), 4 crini scuri, 5 palomino, 6-7 grigio
    pal: ['#f4eee2', '#e2a465', '#b8703c', '#844c2a', '#5e4842', '#e7c57f', '#babdc8', '#7d808e'],
    dens: 1100, min: 4, max: 14, smin: 8.5, smax: 15, off: 0, rad: 0.9,
    spawn: function (c, w) {
      c.G = new Float32Array(47);
      c.face = w.rnd() < 0.5 ? -1 : 1; c.mv = c.mvT = (w.rnd() - 0.5) * 0.4;
      c.mode = w.rnd() < 0.5 ? 0 : 1; c.timer = 1 + w.rnd() * 6; c.gal = 0;
      c.gz = c.mode === 0 ? 1 : 0; c.mph = w.rnd() * TAU; c.pitch = 0;
      var r = w.rnd();
      c.kind2 = r < 0.28 ? 0 : r < 0.5 ? 1 : r < 0.64 ? 2 : r < 0.78 ? 3 : r < 0.88 ? 4 : 5;
      c.blaze = w.rnd() < 0.4;
      c.socks = w.rnd() < 0.35 ? 1 + Math.floor(w.rnd() * 15) : 0; // calzini bianchi: un bit per zampa
      c.bright = 0.62 + 0.38 * c.z; // anche i lontani si leggono sopra l'erba
      // non nasce addosso a un altro cavallo (uno sopra l'altro non si leggono) né sull'orologio
      for (var n = 0; n < 12; n++) {
        c.y = clamp(c.y, 0.62 * c.S + 1, w.rows - 4.5 - 0.52 * c.S);
        var ok = !w.clock || w.boxDist(c.x, c.y).d > c.S * 0.8;
        for (var k = 0; k < w.creatures.length && ok; k++) {
          var o = w.creatures[k];
          if (o.kind === this && !o.dying && Math.abs(o.x - c.x) < 0.6 * (o.S + c.S) && Math.abs(o.y - c.y) < 0.35 * (o.S + c.S)) ok = false;
        }
        if (ok) break;
        c.x = w.rnd() * w.cols; c.y = w.rnd() * w.rows;
      }
      c.th = c.face > 0 ? 0 : Math.PI;
      horsePose(c, 0);
    },
    // spavento (clic, minuto che scatta): via al galoppo, lontano da a
    bolt: function (c, a, f) {
      var ca = Math.cos(a);
      if (Math.abs(ca) > 0.15) c.face = ca > 0 ? 1 : -1;
      c.mvT = clamp(Math.sin(a) * 0.7, -0.45, 0.45);
      c.mode = 3; c.timer = 0;
      c.gal = Math.max(c.gal, 1.8 + 3 * f);
    },
    poke: function (c, x, y, w) {
      var dx = c.x - x, dy = c.y - y, d = Math.sqrt(dx * dx + dy * dy);
      if (d <= w.pokeR) c.kind.bolt(c, Math.atan2(dy, dx), 1 - d / w.pokeR);
    },
    update: function (c, dt, t, w) {
      var S = c.S, cs = w.creatures, near = null, nd = 900, k, o, r;
      // il vicino più prossimo (le distanze in verticale contano doppio): niente
      // centro di tutto il branco, che col giro dello schermo starebbe chissà dove
      for (k = 0; k < cs.length; k++) {
        o = cs[k];
        if (o === c || o.kind !== c.kind || o.dying) continue;
        var ox = o.x - c.x, oy = (o.y - c.y) * 2, od = ox * ox + oy * oy;
        if (od < nd) { nd = od; near = o; }
      }
      if (c.gal > 0) {
        c.mode = 3;
        if ((c.gal -= dt) <= 0) { c.mode = 2; c.timer = 1.5 + w.rnd() * 2; }
      } else if ((c.timer -= dt) <= 0) {
        r = w.rnd();
        if (c.mode === 0) {
          c.mode = r < 0.85 ? 1 : 2;
          if (near && near.mode > 0 && w.rnd() < 0.7) c.face = near.face; // si va dove va il vicino
          else if (w.rnd() < 0.35) c.face = -c.face;
          c.mvT = (w.rnd() - 0.5) * 0.5;
        } else if (c.mode === 1 && r < 0.5) c.mode = 0;
        else if (c.mode === 1 && r < 0.62) c.mode = 2;
        else {
          c.mode = 1; c.mvT = (w.rnd() - 0.5) * 0.5;
          if (w.rnd() < 0.2) c.face = -c.face;
        }
        c.timer = c.mode === 0 ? 3 + w.rnd() * 8 : c.mode === 2 ? 1.5 + w.rnd() * 2.5 : 3 + w.rnd() * 7;
      }
      var vt = HORSE_V[c.mode] * S * (0.9 + 0.2 * c.seed), turn = c.mode === 3 ? 1.2 : 0.5;
      if (near) {
        var dy = near.y - c.y, ahead = (near.x - c.x) * c.face, room = 0.55 * (S + near.S);
        // uno sopra l'altro non si leggono: chi pascola si rimette in cammino, e piano si allargano
        if (Math.abs(near.x - c.x) < room * 1.1 && Math.abs(dy) < room * 0.6) {
          c.y -= (dy > 0 ? 1 : -1) * 0.05 * S * dt;
          if (c.mode === 0 && c.timer > 0.6) c.timer = 0.6;
        }
        // chi è lontano in verticale si avvicina al vicino; chi se lo trova davanti rallenta e si scosta
        if ((c.mode === 1 || c.mode === 2) && Math.abs(dy) > S) c.mvT = clamp(c.mvT + (dy > 0 ? 0.3 : -0.3) * dt, -0.4, 0.4);
        if (c.mode > 0 && ahead > 0 && ahead < room && Math.abs(dy) < room * 0.6) {
          vt = Math.max(Math.min(vt, near.sp * 0.85), 0.15 * S);
          c.mvT = dy > 0 ? -0.35 : 0.35;
        }
      }
      // restano nel prato: sotto c'è la staccionata
      var top = 0.62 * S + 1, bot = w.rows - 4.5 - 0.52 * S;
      if (c.y < top) c.mvT = 0.3; else if (c.y > bot) c.mvT = -0.3;
      // l'orologio davanti: se basta salire o scendere un po' lo aggirano, se no tornano indietro
      if (w.clock) {
        var b = w.clock.box, half = 0.8 * S;
        var up = c.y + 0.52 * S - b.y0, dn = b.y1 - (c.y - 0.55 * S);
        if (up > 0 && dn > 0 && c.x + half > b.x0 && c.x - half < b.x1) {
          // già sopra l'orologio (spinto da un vicino): esce salendo o scendendo, senza
          // girarsi. Girarsi non serve, l'orologio è avanti in tutte e due le direzioni:
          // si girava a ogni fotogramma, fermo sul posto. Se pascolava, si rimette in cammino.
          c.mvT = up < dn ? -0.45 : 0.45;
          if (c.mode === 0 && c.timer > 0.5) c.timer = 0.5;
        } else if (up > 0 && dn > 0 && c.sp > 0.05 * S) {
          var gap = c.face > 0 ? b.x0 - (c.x + half) : (c.x - half) - b.x1, need = Math.min(up, dn);
          if (gap >= 0 && gap < 2 + c.sp * 0.5) {
            if (gap > need * 2.2 && need < 0.6 * S) c.mvT = up < dn ? -0.45 : 0.45;
            else if (gap < 1.5 && !(c.svolta > 0)) {
              // tornano indietro, e per un paio di secondi non si rigirano
              c.face = -c.face; c.mvT = -c.mvT; c.svolta = 2;
              if (c.mode === 3) { c.gal = 0; c.mode = 2; c.timer = 1 + w.rnd(); }
            }
          }
        }
      }
      if (c.svolta > 0) c.svolta -= dt;
      c.mv += clamp(c.mvT - c.mv, -turn * dt, turn * dt);
      c.sp += (vt - c.sp) * Math.min(1, (c.mode === 3 ? 2.5 : 1.2) * dt);
      c.x += c.face * Math.cos(c.mv) * c.sp * dt;
      c.y += Math.sin(c.mv) * c.sp * dt;
      var vr = c.sp / S, gw = clamp((vr - 0.4) / 0.35, 0, 1), gg = clamp((vr - 1.1) / 0.55, 0, 1);
      c.ph += TAU * vr / (0.42 + 0.18 * gw + 0.5 * gg) * dt; // un passo ogni tanto di strada
      c.gz += ((c.mode === 0 && vr < 0.1 ? 1 : 0) - c.gz) * Math.min(1, 1.5 * dt);
      c.mph += (1.2 + vr * 5) * dt;
      horsePose(c, t);
      c.th = c.face > 0 ? c.pitch : Math.PI - c.pitch;
    },
    shape: function (x, y, c, o) {
      if (c.face < 0) y = -y;
      if (x < -0.9 || x > 0.84 || y < -0.62 || y > 0.58) return;
      var G = c.G, K = COATS[c.kind2], mt = c.mt, rx, ry, al, lat, hw, k, b;
      // testa: orecchie, occhio, lista bianca sulla fronte, muso
      if (x > 0.12) {
        if (segD(x, y, G[5], G[6], G[10], G[11]) < Math.max(0.026, mt * 0.6)) { o.v = 0.78; o.c = K[1]; return; }
        rx = x - G[12]; ry = y - G[13];
        if (rx * rx + ry * ry < Math.max(0.0009, mt * mt * 0.5)) { o.v = 0.12; o.c = K[3]; return; }
        rx = x - G[5]; ry = y - G[6];
        al = (rx * G[7] + ry * G[8]) / G[9];
        lat = rx * G[8] - ry * G[7]; // > 0 dalla parte della fronte
        hw = al < 0 ? 0.075 : al > 1 ? 0.048 : lerp(0.075, 0.048, al);
        if (al > -0.3 && al < 1.2 && lat < hw && lat > -hw) {
          var ex = al < 0 ? al * G[9] : al > 1 ? (al - 1) * G[9] : 0;
          if (ex * ex + lat * lat < hw * hw) {
            o.v = 0.92 - 0.25 * Math.abs(lat) / hw;
            o.c = c.blaze && al > 0.12 && lat > hw * 0.3 ? 0 : al > 0.78 ? K[2] : lat > hw * 0.4 ? K[0] : K[1];
            return;
          }
        }
      }
      // collo e criniera, che ondeggia
      rx = x - G[0]; ry = y - G[1];
      al = (rx * G[2] + ry * G[3]) / G[4];
      if (al > -0.2 && al < 1.06) {
        lat = rx * G[3] - ry * G[2]; // > 0 dalla parte della criniera
        hw = lerp(0.125, 0.065, clamp(al, 0, 1));
        if (lat < hw && lat > -hw) {
          o.v = 0.9 - 0.2 * Math.abs(lat) / hw;
          o.c = lat < -hw * 0.45 ? K[2] : K[1];
          return;
        }
        if (lat >= hw && al > 0.05 && al < 1) {
          var mw = (0.045 + 0.03 * Math.sin(al * 15 - c.mph * 2)) * (1 + 0.5 * clamp(c.sp / c.S - 1, 0, 1));
          if (lat < hw + Math.max(mw, mt * 0.5)) { o.v = 0.72; o.c = K[3]; return; }
        }
      }
      // corpo: groppa, botte e petto; in alto più chiaro, la pancia in ombra
      ry = y - G[14];
      var e = (x / 0.3) * (x / 0.3) + (ry / 0.155) * (ry / 0.155);
      var e2 = ((x + 0.22) / 0.165) * ((x + 0.22) / 0.165) + ((ry + 0.015) / 0.16) * ((ry + 0.015) / 0.16);
      var e3 = ((x - 0.2) / 0.15) * ((x - 0.2) / 0.15) + (ry / 0.16) * (ry / 0.16);
      if (e2 < e) e = e2;
      if (e3 < e) e = e3;
      if (e < 1) {
        o.v = 0.95 - 0.25 * e;
        if (c.kind2 === 5) {
          var sd = c.seed * 40;
          o.c = Math.sin(x * 9 + sd) * Math.cos(ry * 11 + sd * 0.7) + 0.5 * Math.sin(x * 4 + sd * 1.9) > 0.25 ? 2 : 0;
        } else o.c = ry < -0.08 + 0.02 * Math.sin(x * 13) ? K[0] : ry > 0.09 ? K[2] : K[1];
        return;
      }
      // zampe vicine, coda, zampe lontane (più scure)
      if (y > -0.02 && (horseLeg(x, y, c, o, 0, true) || horseLeg(x, y, c, o, 2, true))) return;
      if (x < -0.28) {
        for (k = 0; k < 3; k++) {
          b = 15 + k * 2;
          if (segD(x, y, G[b], G[b + 1], G[b + 2], G[b + 3]) < Math.max(0.03 + 0.016 * (k + segT()), mt * 0.7)) {
            o.v = 0.72 - 0.06 * k; o.c = K[3]; return;
          }
        }
      }
      if (y > -0.02 && !horseLeg(x, y, c, o, 1, false)) horseLeg(x, y, c, o, 3, false);
    }
  });
  // ==== fine cavalli ====

