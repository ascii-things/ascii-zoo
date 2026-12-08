  // ==== animale: koi ====
  SPECIES.push({
    id: 'koi', label: 'Koi', dot: '#ffb347',
    // 7-8 = acqua, 9-10 = ninfee, 11 = fiore di loto
    pal: ['#f6f2e9', '#e8402f', '#ff8f2e', '#dc5a16', '#ffd447', '#6d7282', '#c9ced8',
          '#3c7fa6', '#7cc4e0', '#4fae57', '#2f7a3a', '#f4a6c8'],
    dens: 520, min: 7, max: 26, smin: 4.6, smax: 12.5, off: -0.12, rad: 0.78,
    feeds: true,
    // stagno: increspature che scorrono sotto i pesci
    under: function (w, t, A) {
      var c0 = this.c0, cols = w.cols, rows = w.rows, wc = w._water, i, j, n;
      if (!wc || wc.cols !== cols || wc.rows !== rows) {
        // le celle dove l'acqua può comparire sono sempre le stesse (poco più di metà)
        var ii = [], jj = [], aa = [];
        for (j = 0; j < rows; j++) {
          for (i = 0; i < cols; i++) {
            var h = hash2(i, j);
            if (h < 0.55) { ii.push(i); jj.push(j); aa.push(0.35 + 0.3 * h); }
          }
        }
        wc = w._water = { cols: cols, rows: rows, i: Int16Array.from(ii), j: Int16Array.from(jj), a: Float32Array.from(aa),
                          row: new Float32Array(rows), col: new Float32Array(cols) };
      }
      // s = sin(i*0.16 + t*0.8 + sin(j*0.11 + t*0.35)*2.2) + sin(j*0.23 - t*0.6 + sin(i*0.07 - t*0.25)*1.8):
      // i seni interni dipendono solo dalla riga o solo dalla colonna
      var R = wc.row, K = wc.col, I = wc.i, J = wc.j, AL = wc.a;
      for (j = 0; j < rows; j++) R[j] = t * 0.8 + Math.sin(j * 0.11 + t * 0.35) * 2.2;
      for (i = 0; i < cols; i++) K[i] = Math.sin(i * 0.07 - t * 0.25) * 1.8 - t * 0.6;
      for (n = 0; n < I.length; n++) {
        i = I[n]; j = J[n];
        var s1 = Math.sin(i * 0.16 + R[j]);
        if (s1 <= 0.45) continue; // il secondo seno arriva al massimo a 1: non si supera 1.45
        var s = s1 + Math.sin(j * 0.23 + K[i]);
        if (s > 1.45) w.put(i, j, 0.08 + (s - 1.45) * 0.3, c0 + (s > 1.75 ? 8 : 7), A * AL[n]);
      }
    },
    // ninfee che vanno alla deriva; i pesci profondi passano sotto
    tick: function (w, dt) {
      if (!w.pads || w.padsCols !== w.cols || w.padsRows !== w.rows) {
        w.pads = []; w.padsCols = w.cols; w.padsRows = w.rows;
        var n = clamp(Math.round(w.cols * w.rows / 1400), 4, 9);
        for (var k = 0; k < n; k++) {
          var p = { r: 3.5 + w.rnd() * 4.5, rot: w.rnd() * TAU, spin: (w.rnd() - 0.5) * 0.06,
                    flower: w.rnd() < 0.35, v: 0.06 + w.rnd() * 0.1, x: 0, y: 0 };
          for (var tries = 0; tries < 15; tries++) {
            p.x = w.rnd() * w.cols; p.y = w.rnd() * w.rows;
            if (!w.clock || w.boxDist(p.x, p.y).d > p.r + 3) break;
          }
          w.pads.push(p);
        }
      }
      for (var q = 0; q < w.pads.length; q++) {
        var pd = w.pads[q], m = pd.r + 2;
        pd.x += Math.cos(FLOW) * pd.v * dt; pd.y += Math.sin(FLOW) * pd.v * dt;
        pd.rot += pd.spin * dt;
        if (pd.x > w.cols + m) pd.x = -m; else if (pd.x < -m) pd.x = w.cols + m;
        if (pd.y < -m) pd.y = w.rows + m; else if (pd.y > w.rows + m) pd.y = -m;
      }
      // ogni tanto una goccia sull'acqua
      if (w.rnd() < dt * 0.3) w.ripple(w.rnd() * w.cols, w.rnd() * w.rows, 3 + w.rnd() * 3, 1.6, this.c0 + 8);
    },
    over: function (w, t, A) {
      if (!w.pads) return;
      var c0 = this.c0;
      for (var q = 0; q < w.pads.length; q++) {
        var p = w.pads[q], R = p.r;
        var fx = p.x - Math.cos(p.rot) * R * 0.3, fy = p.y - Math.sin(p.rot) * R * 0.3;
        var i0 = Math.max(0, Math.floor(p.x - R)), i1 = Math.min(w.cols - 1, Math.ceil(p.x + R));
        var j0 = Math.max(0, Math.floor(p.y - R)), j1 = Math.min(w.rows - 1, Math.ceil(p.y + R));
        for (var j = j0; j <= j1; j++) {
          for (var i = i0; i <= i1; i++) {
            var dx = i + 0.5 - p.x, dy = j + 0.5 - p.y, d = Math.sqrt(dx * dx + dy * dy) / R;
            if (d > 1) continue;
            var da = angDiff(Math.atan2(dy, dx), p.rot);
            if (d > 0.08 && Math.abs(da) < 0.3) continue; // la tacca della foglia
            var col = d > 0.84 || (d > 0.25 && Math.abs(Math.sin(da * 3.5)) < 0.16) ? 10 : 9;
            var v = 0.5 + 0.2 * (1 - d);
            if (p.flower) {
              var fd = Math.sqrt((i + 0.5 - fx) * (i + 0.5 - fx) + (j + 0.5 - fy) * (j + 0.5 - fy));
              if (fd < 1.7) { col = fd < 0.7 ? 4 : 11; v = 0.85; }
            }
            w.put(i, j, v, c0 + col, A * 0.9);
          }
        }
      }
    },
    spawn: function (c, w) {
      c.home = FLOW + (w.rnd() - 0.5) * 1.1; c.th = c.home; c.dth = 0;
      var r = w.rnd();
      c.kind2 = r < 0.3 ? 0 : r < 0.7 ? 1 : r < 0.82 ? 2 : 3;
    },
    update: function (c, dt, t, w) {
      var base = 2.2 + 3.6 * c.z, target = base;
      var best = 1e9, food = null, i, f;
      for (i = 0; i < w.food.length; i++) {
        f = w.food[i];
        var d2 = (f.x - c.x) * (f.x - c.x) + (f.y - c.y) * (f.y - c.y);
        if (d2 < best) { best = d2; food = f; }
      }
      if (c.flee > 0) {
        // spavento (scatta il minuto): colpo di coda lontano dall'orologio
        steer(c, c.fleeTh, 3, dt);
        target = base * 2.6;
      } else if (food && best < w.pokeR * w.pokeR * 1.4) {
        steer(c, Math.atan2(food.y - c.y, food.x - c.x), 2.8, dt);
        target = base * 2.3;
        var mx = c.x + Math.cos(c.th) * 0.45 * c.S, my = c.y + Math.sin(c.th) * 0.45 * c.S;
        var reach = Math.max(1.3, c.S * 0.16);
        if ((food.x - mx) * (food.x - mx) + (food.y - my) * (food.y - my) < reach * reach) {
          food.eaten = true;
          w.ripple(food.x, food.y, 2.2 + c.S * 0.2, 0.7, 0);
        }
      } else {
        c.dth += (w.rnd() - 0.5) * 3 * dt;
        c.dth *= Math.pow(0.3, dt);
        c.th += c.dth * dt;
        steer(c, c.home + Math.sin(t * 0.25 + c.seed * 11) * 0.6, 0.35, dt);
      }
      c.sp += (target - c.sp) * Math.min(1, 2.5 * dt);
      c.ph += (3.5 + c.sp * 0.9) * dt;
      advance(c, dt);
    },
    shape: function (x, y, c, o) {
      if (x > 0.5 || x < -0.78) return;
      var s = (0.5 - x) / 0.9; // 0 al muso, 1 al peduncolo
      var amp = 0.015 + 0.15 * Math.pow(clamp(s / 1.4, 0, 1), 1.6);
      var u = y - amp * Math.sin(c.ph - 4.2 * (0.5 - x));
      var au = u < 0 ? -u : u;
      if (x >= -0.4) {
        var wd = 0.17 * (s < 0.3 ? Math.sqrt(s / 0.3) : 1 - 0.74 * Math.pow((s - 0.3) / 0.7, 1.3));
        wd = Math.max(wd, c.mt * 0.8);
        if (au < wd) {
          var q = au / wd;
          o.v = 0.96 - 0.3 * q * q;
          var sd = c.seed * 40;
          var n = Math.sin(x * 7 + sd) * Math.cos(u * 9 + sd * 0.7) + 0.5 * Math.sin(x * 3.3 + sd * 1.9);
          if (c.kind2 === 0) o.c = au < 0.035 ? 3 : 2;
          else if (c.kind2 === 1) o.c = n > 0.12 ? 1 : 0;
          else if (c.kind2 === 2) o.c = q > 0.7 ? 0 : 4;
          else o.c = n > 0.3 ? 1 : n < -0.55 ? 5 : 0;
          return;
        }
        if (x > 0.08 && x < 0.3) {
          var fin = wd + 0.13 * Math.sin(Math.PI * (x - 0.08) / 0.22);
          if (au < fin) { o.v = 0.4; o.c = c.kind2 === 0 ? 2 : c.kind2 === 2 ? 4 : 6; }
        }
        return;
      }
      var s2 = (-0.4 - x) / 0.36;
      if (au < 0.045 + 0.17 * s2 && !(s2 > 0.55 && au < 0.1 * (s2 - 0.55) / 0.45)) {
        o.v = 0.5 - 0.15 * s2; o.c = c.kind2 === 0 ? 2 : c.kind2 === 2 ? 4 : 6;
      }
    }
  });
  // ==== fine koi ====

