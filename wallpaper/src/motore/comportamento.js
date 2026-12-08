  // traduce fleeTh nel modo di scappare di ogni specie
  Zoo.prototype.scare = function (c) {
    var id = c.kind.id, a = c.fleeTh;
    if (id === 'rane') { c.pend = 1; if (c.state === 0) c.timer = Math.min(c.timer, this.rnd() * 0.25); }
    else if (id === 'granchi') {
      c.dir = (-Math.sin(c.th) * Math.cos(a) + Math.cos(c.th) * Math.sin(a)) >= 0 ? 1 : -1;
      c.thT = a - c.dir * Math.PI / 2;
    }
    else if (c.kind.bolt) c.kind.bolt(c, a, c.flee); // i cavalli partono al galoppo
  };

  // un punto a caso su un segmento acceso
  Zoo.prototype.perchSpot = function () {
    var C = this.clock, k = Math.floor(this.rnd() * 4);
    if (C.pixel) {
      // a puntini: su un puntino acceso
      var righe = PIXEL[+this.clockStr.charAt(k)] || PIXEL[0], accesi = [];
      righe.forEach(function (riga, by) { for (var bx = 0; bx < 5; bx++) if (riga.charAt(bx) === '1') accesi.push([bx, by]); });
      var p = accesi[Math.floor(this.rnd() * accesi.length)];
      return { x: C.xs[k] + (p[0] + 0.5) * C.W / 5, y: C.y0 + (p[1] + 0.5) * C.H / 7 };
    }
    var lit = DIGITS[+this.clockStr.charAt(k)];
    var q = C.seg[k][SEGS.indexOf(lit.charAt(Math.floor(this.rnd() * lit.length)))];
    var u = 0.2 + 0.6 * this.rnd();
    return { x: lerp(q[0], q[2], u), y: lerp(q[1], q[3], u) };
  };

  // lascia libero il posto (orologio o scenografia) senza ripartire
  Zoo.prototype.release = function (c) {
    if (c.spot && c.spot.taken === c) c.spot.taken = null;
    c.spot = null; c.goal = null; c.perched = false;
  };

  Zoo.prototype.unperch = function (c) {
    var C = this.clock, spot = c.spot;
    this.release(c);
    c.cool = 8 + this.rnd() * 14;
    if (c.kind.sveglia) { if (spot && c.kind.kick) c.kind.kick(spot, this); c.kind.sveglia(c, this); return; } // es. il gatto si stira
    if (spot) {
      // da un fiore, una canna, un nido, un sasso: via in una direzione qualsiasi
      if (c.kind.kick) c.kind.kick(spot, this);
      c.fleeTh = (spot.th !== undefined ? spot.th : this.rnd() * TAU) + (this.rnd() - 0.5) * 1.2;
      c.flee = 0.5;
    } else {
      if (!C) return;
      c.fleeTh = Math.atan2(c.y - C.cy, c.x - C.cx) + (this.rnd() - 0.5) * 0.8;
      c.flee = 0.7;
    }
    this.scare(c);
  };

  // Ogni tanto un animale va a posarsi: le farfalle, le libellule e le rane più
  // piccole sull'orologio (due alla volta); farfalle, libellule, rane e aironi
  // sulla loro scenografia (fiori, canne, sassi, nidi), un animale per posto.
  Zoo.prototype.perch = function (c, dt) {
    var sp = c.kind, C = this.clock;
    if (!sp.perch && !sp.spots) return;
    if (c.dying) { this.release(c); return; }
    if (c.goal && (c.flee > 0.3 || c.pend > 0)) { // disturbata (clic, minuto): lascia perdere
      if (c.perched) this.unperch(c); else { this.release(c); c.cool = 6; }
      return;
    }
    if (c.perched) {
      if (c.spot) { c.x = c.spot.x; c.y = c.spot.y; } // segue il fiore o la canna che ondeggia
      if ((c.ptime -= dt) <= 0) this.unperch(c);
      return;
    }
    if (c.goal) {
      var dx = c.goal.x - c.x, dy = c.goal.y - c.y;
      if (dx * dx + dy * dy < 0.4 && !(c.air > 0)) {
        c.perched = true; c.x = c.goal.x; c.y = c.goal.y; c.sp = 0;
        if (c.spot && c.spot.th !== undefined) c.th = c.spot.th;
        c.ptime = c.spot ? (sp.sosta ? sp.sosta[0] + this.rnd() * sp.sosta[1] : sp.base === 'aironi' ? 8 + this.rnd() * 14 : 5 + this.rnd() * 12)
          : 4 + this.rnd() * 9;
      } else if ((c.gtime += dt) > (sp.base === 'aironi' ? 25 : 15)) { this.release(c); c.cool = 8; }
      return;
    }
    if (c.cool > 0) { c.cool -= dt; return; }
    var spots = sp.spots && this.sceneSp === sp && this.sceneA > 0.6 ? sp.spots(this, this.sceneData(sp)) : null;
    if (c.a < 1 || this.rnd() > dt * (spots ? 0.05 : 0.035)) return;
    var far = Math.max(this.cols, this.rows) * 0.35, n, busy;
    var clockOk = C && sp.perch && c.S <= C.H * sp.perch && (!spots || this.rnd() < 0.35);
    if (clockOk) {
      var ex = c.x - C.cx, ey = c.y - C.cy;
      if (ex * ex + ey * ey > far * far) return;
      for (n = 0, busy = 0; n < this.creatures.length; n++) if (this.creatures[n].goal && !this.creatures[n].spot) busy++;
      if (busy >= 2) return;
      c.goal = this.perchSpot(); c.spot = null;
    } else if (spots) {
      // il posto libero più vicino
      var best = null, bd2 = far * far * 1.6;
      for (n = 0; n < spots.length; n++) {
        var s = spots[n];
        if (s.taken) continue;
        var sx = s.x - c.x, sy = s.y - c.y, d2 = sx * sx + sy * sy;
        if (d2 < bd2) { bd2 = d2; best = s; }
      }
      if (!best) return;
      best.taken = c; c.spot = best; c.goal = best;
    } else return;
    c.gtime = 0;
    if (sp.base === 'rane' && c.state === 0) c.timer = Math.min(c.timer, 0.3);
  };

  // Tutti gli altri girano intorno all'orologio invece di passarci sopra,
  // e intorno agli ostacoli della scenografia (i sassi dei granchi).
  Zoo.prototype.avoid = function (c, dt) {
    if (c.goal || c.dying) return;
    var sp = c.kind, R = sp.rad * c.S * 0.5, bd = this.boxDist(c.x, c.y);
    this.dodge(c, dt, R, bd.d, bd.nx, bd.ny);
    if (sp.obstacles && this.sceneSp === sp && this.sceneA > 0.5) {
      var obs = sp.obstacles(this, this.sceneData(sp));
      for (var k = 0; k < obs.length; k++) {
        var o = obs[k], dx = c.x - o.x, dy = c.y - o.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 1e-6) { dx = 1; dy = 0; d = 1e-6; }
        this.dodge(c, dt, R, d - o.r, dx / d, dy / d);
      }
    }
  };

  // si scansa da qualcosa a distanza `dist` (negativa se ci è dentro), normale (nx, ny)
  Zoo.prototype.dodge = function (c, dt, R, dist, nx, ny) {
    var sp = c.kind, zone = R + 3;
    if (dist >= zone) return;
    var s = 1 - dist / zone, over = R * 0.6 - dist;
    if (sp.base === 'rane') {
      if (c.air > 0) return; // in volo: lo scavalca (l'atterraggio è già fuori)
    } else if (sp.base === 'granchi') {
      // il granchio inverte il passo laterale
      var mx = -Math.sin(c.th) * c.dir, my = Math.cos(c.th) * c.dir;
      if (mx * nx + my * ny < -0.2 && c.sp > 0.1) c.dir = -c.dir;
    } else if (sp.base === 'cavalli') {
      // di profilo non girano il muso: cambiano pendenza (davanti all'orologio, vedi update)
      if (ny > 0.3 || ny < -0.3) c.mvT = ny > 0 ? 0.45 : -0.45;
    } else {
      // scivola lungo il bordo: tolgo la parte di rotta che entra nel riquadro
      var hx = Math.cos(c.th), hy = Math.sin(c.th), dot = hx * nx + hy * ny;
      if (dot < 0.3) {
        var a = Math.atan2(hy - ny * dot + ny * 1.1 * s, hx - nx * dot + nx * 1.1 * s);
        if (sp.base === 'libellule') c.next = a;
        steer(c, a, 2 + 6 * s, dt);
      }
    }
    if (over > 0) {
      var k = over * Math.min(1, 5 * dt);
      c.x += nx * k; c.y += ny * k;
    }
  };

