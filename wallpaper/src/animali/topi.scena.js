  // ==== animale: topi ====
  // Topi: una dispensa vista dall'alto. Pavimento di lastre di pietra, sacchi di grano
  // (uno aperto, con i chicchi sparsi) e casse da aggirare, mucchietti di chicchi dove i
  // topi si fermano a rosicchiare, una ragnatela in un angolo. Il formaggio arrivato con
  // un clic si consuma a morsi e lascia le briciole.
  // un sacco: un cuscino di tela un po' bitorzoluto, con il collo legato da una parte
  function celleSacco(w, o, cells) {
    var R = o.r * 1.35;
    for (var j = Math.floor(o.y - R); j <= o.y + R; j++) {
      for (var i = Math.floor(o.x - R); i <= o.x + R; i++) {
        var dx = i + 0.5 - o.x, dy = j + 0.5 - o.y, a = Math.atan2(dy, dx);
        var ex = Math.abs(dx) / o.r, ey = Math.abs(dy) / (o.r * 0.85);
        var d = Math.pow(Math.pow(ex, 2.6) + Math.pow(ey, 2.6), 1 / 2.6) / (1 + 0.06 * Math.sin(4 * a + o.p));
        // il collo legato
        var nx = dx - Math.cos(o.a) * o.r * 1.05, ny = dy - Math.sin(o.a) * o.r * 1.05;
        if (nx * nx + ny * ny < 1.3) { cells.push(i, j, 0.55, 5, 0.9); continue; }
        if (d >= 1) continue;
        var trama = (i + j) % 2 === 0 && hash2(i * 5, j * 3) < 0.6;
        cells.push(i, j, 0.3 + 0.2 * (1 - d * d) + (dx + dy < 0 ? 0.08 : 0), trama || d > 0.88 ? 4 : 3, 0.85);
      }
    }
  }
  // una cassa di legno: assi, il bordo più scuro
  function celleCassa(w, o, cells) {
    var h = o.r;
    for (var j = Math.floor(o.y - h); j < o.y + h; j++) {
      for (var i = Math.floor(o.x - h); i < o.x + h; i++) {
        var dx = Math.abs(i + 0.5 - o.x), dy = Math.abs(j + 0.5 - o.y);
        if (dx > h - 1 || dy > h - 1) cells.push(i, j, 0.5, 7, 0.9);
        else if (Math.abs(dx - dy) < 0.6) cells.push(i, j, 0.42, 7, 0.85); // la croce sul coperchio
        else cells.push(i, j, (j % 3 === 0 ? 0.22 : 0.34) + 0.06 * hash2(i, j), 6, 0.85);
      }
    }
  }
  SCENES.topi = {
    // 0 pietra, 1 pietra chiara, 2 malta, 3-4 tela dei sacchi, 5 spago, 6-7 cassa, 8-9 chicchi,
    // 10 formaggio, 11 crosta, 12 buchi del formaggio, 13 ragnatela, 14 briciole, 15 tana,
    // 16 bordo della tana
    pal: ['#3f434c', '#5c616d', '#25272d', '#b39062', '#80653f', '#ddd0a8', '#8a6238', '#5a3e24',
          '#e6c45c', '#b8923a', '#ffd84a', '#f0a62c', '#c98e1e', '#8d93a0', '#ead79c', '#121317', '#6b5a48'],
    tondi: [12], // i buchi del formaggio: sempre "o"
    // ogni tanto entra un gatto (disegnato con i colori e la forma dei Gatti)
    ospiti: ['gatti'],
    init: function (w) {
      var s = { pav: [], celle: [], sacchi: [], ostacoli: [], chicchi: [], formaggi: [], briciole: [], tane: [],
                gatto: null, prossimoGatto: 40 + 50 * w.rnd() }, i, j, k, n;
      // lastre di pietra: la malta dove due lastre si toccano (celle di Voronoi su una griglia mossa)
      var LX = 11, LY = 7;
      function punto(gi, gj) { return [(gi + 0.15 + 0.7 * hash2(gi * 7 + 1, gj * 3 + 5)) * LX, (gj + 0.15 + 0.7 * hash2(gi * 11 + 2, gj * 13 + 9)) * LY]; }
      for (j = 0; j < w.rows; j++) {
        for (i = 0; i < w.cols; i++) {
          var gi = Math.floor((i + 0.5) / LX), gj = Math.floor((j + 0.5) / LY), d1 = 1e9, d2 = 1e9;
          for (var b = -1; b <= 1; b++) {
            for (var a = -1; a <= 1; a++) {
              var p = punto(gi + a, gj + b), dx = (i + 0.5 - p[0]) / LX, dy = (j + 0.5 - p[1]) / LY, d = dx * dx + dy * dy;
              if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
            }
          }
          var h = hash2(i * 3 + 7, j * 5 + 1), bordo = Math.sqrt(d2) - Math.sqrt(d1);
          if (bordo < 0.05) { if (h < 0.75) s.pav.push(i, j, 0.12 + 0.06 * h, 2, 0.75); }
          else if (h < 0.035) s.pav.push(i, j, 0.08 + h * 2, h < 0.012 ? 1 : 0, 0.6);
        }
      }
      // sacchi e casse, da aggirare
      n = clamp(Math.round(w.cols * w.rows / 2600), 3, 7);
      for (k = 0; k < n; k++) {
        var r = 3 + w.rnd() * 1.8, pp = place(w, r + 1, s.ostacoli, 4), cassa = k % 3 === 2;
        var o = { x: pp.x, y: pp.y, r: cassa ? r * 1.1 : r, a: w.rnd() * TAU, p: w.rnd() * TAU, cassa: cassa };
        s.ostacoli.push(o);
        if (cassa) celleCassa(w, o, s.celle); else celleSacco(w, o, s.celle);
      }
      // mucchietti di chicchi (dove i topi si fermano a rosicchiare); il primo sacco è
      // aperto e ne lascia una scia
      n = clamp(Math.round(w.cols * w.rows / 1700), 4, 11);
      for (k = 0; k < n; k++) {
        var cp;
        if (k < 3 && s.ostacoli.length && !s.ostacoli[0].cassa) {
          var o0 = s.ostacoli[0], aa = o0.a + (k - 1) * 0.35, rr = o0.r * 1.45 + k * 1.8;
          cp = { x: o0.x + Math.cos(o0.a) * rr + Math.cos(aa) * 0.5, y: o0.y + Math.sin(o0.a) * rr + Math.sin(aa) * 0.5 };
        } else cp = place(w, 2, s.ostacoli.concat(s.chicchi), 3);
        if (cp.x < 2 || cp.y < 2 || cp.x > w.cols - 2 || cp.y > w.rows - 2) continue;
        s.chicchi.push({ x: cp.x, y: cp.y, r: 1.5, taken: null });
        for (var g = 0; g < 9; g++) {
          var ga = w.rnd() * TAU, gr = w.rnd() * 1.8;
          s.celle.push(Math.floor(cp.x + Math.cos(ga) * gr), Math.floor(cp.y + Math.sin(ga) * gr * 0.8), 0.4 + 0.3 * w.rnd(), w.rnd() < 0.3 ? 9 : 8, 0.9);
        }
      }
      // le tane nel muro, ai bordi: una in basso, una a sinistra, una a destra
      s.tane.push({ x: w.cols * (0.2 + 0.6 * w.rnd()), y: w.rows - 0.5, th: -Math.PI / 2 });
      s.tane.push({ x: 0.5, y: w.rows * (0.25 + 0.5 * w.rnd()), th: 0 });
      s.tane.push({ x: w.cols - 0.5, y: w.rows * (0.25 + 0.5 * w.rnd()), th: Math.PI });
      s.tane.forEach(function (h) {
        for (var jj = Math.floor(h.y - 3); jj <= h.y + 3; jj++) {
          for (var ii = Math.floor(h.x - 3); ii <= h.x + 3; ii++) {
            var dx = ii + 0.5 - h.x, dy = jj + 0.5 - h.y, d = Math.sqrt(dx * dx + dy * dy);
            if (dx * Math.cos(h.th) + dy * Math.sin(h.th) < -0.2) continue;
            if (d < 1.9) s.celle.push(ii, jj, 0.08, 15, 1);
            else if (d < 2.8) s.celle.push(ii, jj, 0.4, 16, 0.85);
          }
        }
      });
      // la ragnatela in un angolo in alto
      var sx = w.rnd() < 0.5 ? 0 : w.cols, dir = sx ? -1 : 1, L = Math.min(14, w.rows * 0.3);
      for (k = 0; k < 6; k++) {
        var an = (k + 0.5) / 6 * Math.PI / 2;
        for (var e = 1; e < L; e += 0.8) s.pav.push(Math.floor(sx + dir * Math.cos(an) * e), Math.floor(Math.sin(an) * e), 0.12, 13, 0.6);
      }
      for (var giro = 3; giro < L; giro += 2.6) {
        for (var q = 0; q <= 14; q++) {
          var an2 = q / 14 * Math.PI / 2, rg = giro * (0.92 + 0.08 * Math.cos(an2 * 12));
          s.pav.push(Math.floor(sx + dir * Math.cos(an2) * rg), Math.floor(Math.sin(an2) * rg), 0.1, 13, 0.5);
        }
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      // di ritorno dopo un altro sfondo: niente formaggio di allora
      if (s.ultimo !== undefined && t - s.ultimo > 1) {
        s.formaggi = s.formaggi.filter(function (f) { return f.nato >= s.ultimo; });
        s.briciole.length = 0;
      }
      s.ultimo = t;
      this.visita(w, dt, t, s);
      for (var k = s.formaggi.length - 1; k >= 0; k--) if (s.formaggi[k].q <= 0.04) s.formaggi.splice(k, 1);
      for (k = s.briciole.length - 1; k >= 0; k--) if ((s.briciole[k].age += dt) > 12) s.briciole.splice(k, 1);
      if (s.briciole.length > 150) s.briciole.splice(0, s.briciole.length - 150);
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0, k;
      drawCells(w, s.pav, C, A);
      drawCells(w, s.celle, C, A);
      for (k = 0; k < s.briciole.length; k++) {
        var b = s.briciole[k];
        w.put(Math.floor(b.x), Math.floor(b.y), 0.35, C + 14, A * 0.8 * Math.min(1, (12 - b.age) / 3));
      }
      // formaggio: uno spicchio visto dall'alto, con i buchi; i morsi lo rimpiccioliscono e lo
      // rosicchiano dal bordo
      for (k = 0; k < s.formaggi.length; k++) {
        var f = s.formaggi[k], R = f.r * (0.45 + 0.55 * Math.sqrt(f.q)), cx = Math.cos(f.rot), cy = Math.sin(f.rot);
        var ax = f.x - cx * R * 0.55, ay = f.y - cy * R * 0.55, fa = A * Math.min(1, (w.t - f.nato) * 4);
        for (var j = Math.floor(f.y - R - 1); j <= f.y + R + 1; j++) {
          for (var i = Math.floor(f.x - R - 1); i <= f.x + R + 1; i++) {
            var dx = i + 0.5 - ax, dy = j + 0.5 - ay, d = Math.sqrt(dx * dx + dy * dy);
            if (d >= R || Math.abs(angDiff(Math.atan2(dy, dx), f.rot)) > 0.55) continue;
            if (d > R * 0.45 && hash2(i * 7 + f.seme, j * 3 - f.seme) > 0.3 + 0.8 * f.q) continue; // i morsi
            var col = d > R - 1 ? 11 : hash2(i + f.seme, j * 5) < 0.16 && d < R - 1.5 ? 12 : 10;
            w.put(i, j, col === 12 ? 0.6 : 0.75 + 0.15 * (1 - d / R), C + col, fa);
          }
        }
      }
    },
    // Il gatto in visita: entra da un lato, va a sedersi davanti a una tana (quella dove si
    // sono nascosti più topi) e aspetta, poi attraversa la stanza e se ne va dall'altra parte. Si muove con la stessa
    // "update" dei Gatti (camminata, coda, si guarda intorno, si lecca una zampa): qui gli si
    // dice solo dove andare e quando sedersi.
    visita: function (w, dt, t, s) {
      var G = byId('gatti');
      if (!G) return;
      if (!s.gatto) {
        if ((s.prossimoGatto -= dt) > 0) return;
        var da = w.rnd() < 0.5 ? -1 : 1, c = {
          kind: G, seed: w.rnd(), z: 0.9, S: 15 + 3 * w.rnd(), x: da < 0 ? -12 : w.cols + 12, y: w.rows * (0.25 + 0.5 * w.rnd()),
          th: da < 0 ? 0 : Math.PI, sp: 0, ph: 0, a: 0, bright: 0.95, dying: false, flee: 0, fleeTh: 0, mt: 0,
          goal: null, spot: null, perched: false, cool: 999, gtime: 0, ptime: 0
        };
        G.spawn(c, w);
        c.hd = c.th; c.state = 0; c.timer = 99;
        s.gatto = { c: c, fase: 0, da: da, sosta: 6 + 6 * w.rnd(), tana: null };
        return;
      }
      var v = s.gatto, g = v.c, k;
      if (v.fase === 0) {
        // la tana con più topi dentro (o una a caso), davanti alla quale sedersi
        if (!v.tana) {
          var conta = s.tane.map(function () { return 0; });
          for (k = 0; k < w.creatures.length; k++) {
            var m = w.creatures[k];
            if (m.kind.id === 'topi' && m.tana) conta[s.tane.indexOf(m.tana)]++;
          }
          var piu = Math.floor(w.rnd() * s.tane.length);
          for (k = 0; k < conta.length; k++) if (conta[k] > conta[piu]) piu = k;
          if (conta[piu] > 0 || g.a > 0.9) v.tana = s.tane[piu];
        }
        var h = v.tana || { x: w.cols / 2, y: w.rows / 2, th: 0 }, dist = g.S * 0.75 + 2;
        var tx = h.x + Math.cos(h.th) * dist, ty = h.y + Math.sin(h.th) * dist;
        g.hd = Math.atan2(ty - g.y, tx - g.x); g.state = 0; g.timer = 99;
        if (v.tana && (tx - g.x) * (tx - g.x) + (ty - g.y) * (ty - g.y) < 4) {
          v.fase = 1; g.state = 1; g.th = Math.atan2(h.y - g.y, h.x - g.x); g.lato = w.rnd() < 0.5 ? -1 : 1;
        }
      } else if (v.fase === 1) {
        g.state = 1; g.timer = 99; g.lecca = 0;
        if ((v.sosta -= dt) <= 0) { v.fase = 2; g.hd = v.da < 0 ? 0 : Math.PI; }
      } else {
        g.state = 0; g.timer = 99; g.hd = v.da < 0 ? 0 : Math.PI;
        if (g.x < -14 || g.x > w.cols + 14) { s.gatto = null; s.prossimoGatto = 80 + 80 * w.rnd(); return; }
      }
      var dentro = g.x > -4 && g.x < w.cols + 4;
      g.a = Math.max(0, Math.min(1, g.a + (dentro ? 1.2 : -1.2) * dt));
      G.update(g, dt, t, w);
    },
    over: function (w, t, A, s) {
      if (!s.gatto) return;
      var g = s.gatto.c, a = g.a;
      g.a = a * A;
      w.drawCreature(g);
      g.a = a;
    },
    spots: function (w, s) { return s.chicchi; },
    obstacles: function (w, s) { return s.ostacoli; }
  };
  // ==== fine topi ====
