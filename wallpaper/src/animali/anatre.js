  // ==== animale: anatre ====
  // Anatre: viste dall'alto, in uno stagno. Ogni mamma (germano reale) guida i suoi
  // anatroccoli in fila: ognuno segue quello davanti. Qualche maschio gira da solo.
  // c.role: 0 mamma, 1 maschio, 2 anatroccolo. Al clic arriva il pane.
  // la riva in basso: sotto questa riga c'è terra
  function shoreY(w, x) {
    return w.rows - Math.max(3, w.rows * 0.06) - 1.6 * Math.sin(x * 0.05 + 1.3) - 0.9 * Math.sin(x * 0.13 + 0.4);
  }
  function nearestFood(w, x, y, r) {
    var best = r * r, food = null;
    for (var i = 0; i < w.food.length; i++) {
      var f = w.food[i], d2 = (f.x - x) * (f.x - x) + (f.y - y) * (f.y - y);
      if (d2 < best) { best = d2; food = f; }
    }
    return food;
  }
  // via dalla fila chi sparisce (cambio di schermo, cambio di animale)
  function pruneKids(m) {
    for (var k = m.kids.length - 1; k >= 0; k--) if (m.kids[k].dying || m.kids[k].mom !== m) m.kids.splice(k, 1);
  }
  // lo stagno finisce ai bordi dello schermo e alla riva: ci si gira prima
  function pondWalls(c, dt, w) {
    var m = 2 + 0.8 * c.S, by = shoreY(w, c.x) - 1 - 0.45 * c.S, fx = 0, fy = 0;
    if (c.x < m) fx = 1 - c.x / m; else if (c.x > w.cols - m) fx = (w.cols - c.x) / m - 1;
    if (c.y < m) fy = 1 - c.y / m; else if (c.y > by - m) fy = Math.max(-1.5, (by - m - c.y) / m);
    if (fx || fy) {
      var a = Math.atan2(fy, fx);
      steer(c, a, 3 * Math.min(1.5, Math.sqrt(fx * fx + fy * fy)), dt);
      if (Math.cos(c.hd - a) < 0.3) c.hd = a + (w.rnd() - 0.5) * 1.2;
    }
    c.x = clamp(c.x, 0.5, w.cols - 0.5);
    c.y = clamp(c.y, 0.5, Math.max(1, by + 1));
  }
  function duckling(c, dt, t, w) {
    var m = c.mom, k, o;
    if (!m || m.dying) {
      // la mamma non c'è più: se ne cerca un'altra, vicina e con pochi piccoli
      m = c.mom = null;
      var best = 1e9;
      for (k = 0; k < w.creatures.length; k++) {
        o = w.creatures[k];
        if (o.kind !== c.kind || o.dying || o.role !== 0) continue;
        var d2 = (o.x - c.x) * (o.x - c.x) + (o.y - c.y) * (o.y - c.y) + o.kids.length * 400;
        if (d2 < best) { best = d2; m = o; }
      }
      if (m) { c.mom = m; m.kids.push(c); }
    }
    var lead = m ? m.kids[m.kids.indexOf(c) - 1] || m : null;
    var food = nearestFood(w, c.x, c.y, w.pokeR * 0.9), tx, ty, vmax;
    if (food) {
      tx = food.x; ty = food.y; vmax = 4 + c.S * 0.5;
      var reach = Math.max(0.8, c.S * 0.35);
      if ((tx - c.x) * (tx - c.x) + (ty - c.y) * (ty - c.y) < reach * reach) {
        food.eaten = true;
        w.ripple(tx, ty, 1.2 + c.S * 0.15, 0.5, 0);
      }
    } else if (lead) {
      // un posto dietro a chi sta davanti, con un piccolo zig-zag
      var gap = lead.S * (lead.role === 2 ? 0.55 : 0.62) + c.S * 0.55, wob = Math.sin(t * 1.4 + c.seed * 20) * c.S * 0.12;
      var lc = Math.cos(lead.th), ls = Math.sin(lead.th);
      tx = lead.x - lc * gap - ls * wob; ty = lead.y - ls * gap + lc * wob;
      vmax = lead.sp * 1.4 + 3 + (c.flee > 0 ? 3 : 0);
    } else {
      // smarrito: gira piano
      c.hd += (w.rnd() - 0.5) * 2 * dt;
      tx = c.x + Math.cos(c.hd) * 2; ty = c.y + Math.sin(c.hd) * 2; vmax = 0.8;
    }
    var dx = tx - c.x, dy = ty - c.y, v = Math.min(vmax, Math.sqrt(dx * dx + dy * dy) * 2.2);
    if (v > 0.35) steer(c, Math.atan2(dy, dx), 7, dt);
    else if (lead) steer(c, lead.th, 2, dt);
    c.sp += (v - c.sp) * Math.min(1, 5 * dt);
    c.ph += (4 + c.sp * 2) * dt;
    advance(c, dt);
    pondWalls(c, dt, w);
  }

  SPECIES.push({
    id: 'anatre', label: 'Anatre', dot: '#ffe14d',
    // 0 bianco, 1-2 marrone della femmina, 3 becco arancio, 4-5 anatroccolo, 6 testa verde del
    // maschio, 7 grigio, 8 petto castano, 9 specchio blu dell'ala, 10 becco giallo, 11 coda scura,
    // 12 testa chiara della femmina
    pal: ['#f6f1e4', '#c39a66', '#8a6440', '#ff9a3c', '#ffe14d', '#c9a640', '#35b56f', '#aeb2bd',
          '#a65f3c', '#6b7cff', '#e8d35a', '#5a5e6c', '#e3c99c'],
    dens: 600, min: 6, max: 28, smin: 10, smax: 14, off: 0.04, rad: 0.62,
    feeds: true,
    spawn: function (c, w) {
      var cs = w.creatures, mom = null, moms = 0, drakes = 0, k, o;
      for (k = 0; k < cs.length; k++) {
        o = cs[k];
        if (o.kind !== this || o.dying) continue;
        if (o.role === 1) drakes++;
        if (o.role !== 0) continue;
        moms++;
        pruneKids(o);
        if (o.kids.length < o.want && (!mom || o.kids.length < mom.kids.length)) mom = o;
      }
      c.dth = 0; c.hd = w.rnd() * TAU; c.th = c.hd; c.timer = w.rnd() * 4; c.pause = 0;
      c.dip = 0; c.dipT = 0; c.kids = null; c.mom = null;
      c.bright = 0.7 + 0.3 * c.z;
      if (mom) {
        // anatroccolo: in coda alla fila della mamma
        c.role = 2; c.mom = mom; mom.kids.push(c);
        c.S = mom.S * (0.42 + 0.06 * w.rnd()); c.z = mom.z; c.bright = mom.bright;
        var lead = mom.kids.length > 1 ? mom.kids[mom.kids.length - 2] : mom, gap = lead.S * 0.6 + c.S * 0.55;
        c.th = c.hd = lead.th;
        c.x = lead.x - Math.cos(lead.th) * gap; c.y = lead.y - Math.sin(lead.th) * gap;
        return;
      }
      if (moms && drakes < moms && w.rnd() < 0.35) c.role = 1;
      else { c.role = 0; c.want = 3 + Math.floor(w.rnd() * 3); c.kids = []; }
      c.y = Math.min(c.y, shoreY(w, c.x) - 2 - 0.5 * c.S);
    },
    update: function (c, dt, t, w) {
      if (c.role === 2) { duckling(c, dt, t, w); return; }
      if (c.kids) pruneKids(c);
      var base = (1.1 + 1.2 * c.z) * c.S / 9, target = base;
      var food = nearestFood(w, c.x, c.y, w.pokeR * 1.2);
      if (c.flee > 0) {
        // spavento (scatta il minuto): via di corsa, e i piccoli dietro
        steer(c, c.fleeTh, 3, dt);
        target = base * 3; c.dipT = 0; c.pause = 0;
      } else if (food) {
        c.dipT = 0; c.pause = 0;
        steer(c, Math.atan2(food.y - c.y, food.x - c.x), 2.6, dt);
        target = base * 2.2;
        var mx = c.x + Math.cos(c.th) * 0.5 * c.S, my = c.y + Math.sin(c.th) * 0.5 * c.S, reach = Math.max(1.2, c.S * 0.15);
        if ((food.x - mx) * (food.x - mx) + (food.y - my) * (food.y - my) < reach * reach) {
          food.eaten = true;
          w.ripple(food.x, food.y, 1.8 + c.S * 0.15, 0.6, 0);
        }
      } else {
        // a zonzo: ogni tanto una rotta nuova, una pausa, o la testa sott'acqua
        if ((c.timer -= dt) <= 0) {
          if (w.rnd() < 0.2 && c.dip < 0.1) {
            c.dipT = 1.2 + w.rnd() * 1.8; c.timer = c.dipT + 1 + w.rnd() * 2;
            w.ripple(c.x + Math.cos(c.th) * 0.3 * c.S, c.y + Math.sin(c.th) * 0.3 * c.S, 1.2 + c.S * 0.12, 0.9, this.c0 + this.sc0 + 2);
          } else {
            // di solito verso un punto qualsiasi dello stagno, così non restano lungo le sponde
            if (w.rnd() < 0.7) {
              var gx = w.cols * (0.1 + 0.8 * w.rnd()), gy = (shoreY(w, gx) - 4) * (0.1 + 0.85 * w.rnd());
              c.hd = Math.atan2(gy - c.y, gx - c.x);
            } else c.hd = c.th + (w.rnd() - 0.5) * 2.2;
            c.timer = 3 + w.rnd() * 6;
            c.pause = w.rnd() < 0.25 ? 1.5 + w.rnd() * 2.5 : 0;
          }
        }
        c.dth += (w.rnd() - 0.5) * 2 * dt;
        c.dth *= Math.pow(0.3, dt);
        c.th += c.dth * dt;
        steer(c, c.hd, 0.5, dt);
        if (c.pause > 0) { c.pause -= dt; target = base * 0.15; }
        if (c.dipT > 0) { c.dipT -= dt; target = base * 0.1; }
      }
      c.dip += ((c.dipT > 0 ? 1 : 0) - c.dip) * Math.min(1, 5 * dt);
      c.sp += (target - c.sp) * Math.min(1, 2 * dt);
      c.ph += (2 + c.sp * 1.2) * dt;
      advance(c, dt);
      pondWalls(c, dt, w);
    },
    shape: function (x, y, c, o) {
      var r = c.role, mt = c.mt, hx, hy, dh;
      y -= Math.sin(c.ph) * (r === 2 ? 0.05 : 0.025) * (x < 0 ? -x : 0); // la coda scodinzola
      var ay = y < 0 ? -y : y;
      if (c.dip > 0.05 && x > 0.4 - 0.9 * c.dip) return; // testa sott'acqua: resta fuori il codone
      if (r === 2) {
        // anatroccolo: una palla gialla con la testa tonda e il becco piccolo
        if (x > 0.36 && segD(x, ay, 0.4, 0, 0.5, 0) < Math.max(0.05, mt * 0.6)) { o.v = 0.85; o.c = 3; return; }
        hx = (x - 0.27) / 0.17; hy = y / 0.17; dh = hx * hx + hy * hy;
        if (dh < 1) { o.v = 0.95 - 0.2 * dh; o.c = ay < 0.05 && x < 0.3 ? 5 : 4; return; }
        var bx = (x + 0.06) / 0.3, by = y / 0.26, db = bx * bx + by * by;
        if (db < 1) { o.v = 0.92 - 0.3 * db; o.c = ay < 0.09 && x < 0.12 ? 5 : 4; }
        return;
      }
      var drake = r === 1;
      // becco, testa tonda (verde nel maschio, chiara con la riga scura in cima nella femmina), collo
      if (x > 0.48 && segD(x, ay, 0.5, 0, 0.65, 0) < Math.max(0.05, mt * 0.6)) { o.v = 0.85; o.c = drake ? 10 : 3; return; }
      hx = (x - 0.4) / 0.125; hy = y / 0.12; dh = hx * hx + hy * hy;
      if (dh < 1) { o.v = 0.92 - 0.25 * dh; o.c = drake ? 6 : ay < 0.035 ? 2 : 12; return; }
      if (x > 0.2 && x < 0.34 && ay < Math.max(0.075, mt * 0.6)) {
        o.v = 0.85; o.c = drake ? (x > 0.3 ? 6 : x > 0.26 ? 0 : 8) : 1; return; // il maschio ha il collare bianco
      }
      // corpo, e la coda a punta
      var ex = (x + 0.05) / 0.3, ey = y / 0.22, e = ex * ex + ey * ey;
      if (e >= 1) {
        if (x < -0.26 && x > -0.52 && ay < 0.15 * (x + 0.52) / 0.26) { o.v = 0.7; o.c = drake ? (x < -0.44 ? 0 : 11) : 2; }
        return;
      }
      o.v = 0.9 - 0.3 * e;
      if (ay > 0.12 && ay < 0.2 && x > -0.2 && x < -0.08) o.c = 9; // lo specchio blu sull'ala
      else if (drake) o.c = x > 0.12 ? 8 : ay > 0.14 && x < 0.08 ? 2 : 7;
      else {
        var sd = c.seed * 40;
        o.c = Math.sin(x * 31 + sd) * Math.cos(y * 27 + sd) > 0.25 || (ay > 0.12 && x < 0.1) ? 2 : 1;
      }
    }
  });
  // ==== fine anatre ====

