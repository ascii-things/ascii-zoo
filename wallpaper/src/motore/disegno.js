  Zoo.prototype.ripple = function (x, y, r, life, color) {
    this.ripples.push({ x: x, y: y, r: r, life: life, age: 0, c: color });
  };

  // clic in pixel CSS relativi al canvas
  Zoo.prototype.poke = function (px, py) {
    var x = px / this.cell, y = py / this.cell, sp = this.species, self = this;
    this.clic = (this.clic || 0) + 1; // per il log del programma
    // un clic ferma la sveglia (e basta)
    if (this.svegliaFino) { this.fermaSveglia(); return; }
    if (!sp) return;
    // la specie decide da sola (i gatti: arriva un topo; i topi: il formaggio); s è lo stato
    // della sua scenografia, se ne ha una
    if (sp.clic) { sp.clic(this, x, y, sp.init ? this.sceneData(sp) : null); return; }
    if (sp.feeds) {
      var n = 5 + Math.floor(this.rnd() * 3);
      for (var i = 0; i < n; i++) {
        var a = this.rnd() * TAU, r = this.rnd() * 3.2;
        this.food.push({
          x: x + Math.cos(a) * r, y: y + Math.sin(a) * r,
          vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5, age: 0, life: 14 + this.rnd() * 4, eaten: false
        });
      }
      if (this.food.length > 90) this.food.splice(0, this.food.length - 90);
      this.ripple(x, y, 6, 0.9, 1);
      return;
    }
    this.ripple(x, y, 9, 0.7, 0);
    this.creatures.forEach(function (c) {
      if (c.dying || c.kind !== sp) return;
      (sp.poke || defaultPoke)(c, x, y, self);
    });
  };

  Zoo.prototype.put = function (i, j, v, col, a, force) {
    if (i < 0 || j < 0 || i >= this.cols || j >= this.rows) return;
    var k = j * this.cols + i, w = v * a;
    if (this.stamp[k] !== this.frameNo) { this.stamp[k] = this.frameNo; this.touched[this.nt++] = k; }
    else if (!force && w < this.bw[k] * 0.85) return;
    this.bv[k] = v; this.bc[k] = col; this.ba[k] = a; this.bw[k] = w;
  };

  Zoo.prototype.step = function (dt) {
    var t = (this.t += dt), cs = this.creatures, i, c, sp, m;
    if (this.clock) this.updateClock();
    if (this.svegliaFino) this.passoSveglia(dt);
    for (i = cs.length - 1; i >= 0; i--) {
      c = cs[i]; sp = c.kind;
      if (c.dying) { c.a -= 2.6 * dt; if (c.a <= 0) { cs.splice(i, 1); continue; } }
      else if (c.a < 1) c.a = Math.min(1, c.a + 1.8 * dt);
      if (c.flee > 0) c.flee -= dt;
      if (this.clock) this.perch(c, dt);
      sp.update(c, dt, t, this);
      if (this.punt) this.attenzione(c, dt);
      if (this.clock) this.avoid(c, dt);
      m = (sp.rad + Math.abs(sp.off)) * c.S + 1;
      if (c.x < -m) c.x = this.cols + m; else if (c.x > this.cols + m) c.x = -m;
      if (c.y < -m) c.y = this.rows + m; else if (c.y > this.rows + m) c.y = -m;
    }
    for (i = this.food.length - 1; i >= 0; i--) {
      var f = this.food[i];
      f.age += dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.vx *= Math.pow(0.3, dt); f.vy *= Math.pow(0.3, dt);
      if (f.eaten || f.age > f.life) this.food.splice(i, 1);
    }
    for (i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += dt;
      if (this.ripples[i].age > this.ripples[i].life) this.ripples.splice(i, 1);
    }
    // scenografia della specie: la vecchia sfuma via, poi arriva la nuova
    var want = this.species && this.species.under ? this.species : null;
    if (want !== this.sceneSp) {
      this.sceneA = Math.max(0, (this.sceneA || 0) - dt * 1.5);
      if (this.sceneA <= 0) this.sceneSp = want;
    } else if (want) this.sceneA = Math.min(1, (this.sceneA || 0) + dt * 0.8);
    var ss = this.sceneSp;
    if (ss && this.sceneA > 0 && ss.tick) ss.tick(this, dt, t, this.sceneData(ss));
    this.neveFeste(dt);
    this.passoFeste(dt);
  };

  // stato della scenografia di una specie, rifatto se cambia la griglia
  Zoo.prototype.sceneData = function (sp) {
    if (!sp.init) return null;
    var all = this.scn || (this.scn = {}), s = all[sp.id];
    if (!s || s.cols !== this.cols || s.rows !== this.rows) {
      s = all[sp.id] = sp.init(this) || {};
      s.cols = this.cols; s.rows = this.rows;
    }
    return s;
  };

  Zoo.prototype.drawCreature = function (c) {
    if (c.a <= 0) return;
    var sp = c.kind, S = c.S, cs = Math.cos(c.th), sn = Math.sin(c.th);
    var bx = c.x + cs * sp.off * S, by = c.y + sn * sp.off * S, R = sp.rad * S + 1;
    var i0 = Math.max(0, Math.floor(bx - R)), i1 = Math.min(this.cols - 1, Math.ceil(bx + R));
    var j0 = Math.max(0, Math.floor(by - R)), j1 = Math.min(this.rows - 1, Math.ceil(by + R));
    var a = c.a * c.bright, o = this.out, c0 = sp.c0, inv = 1 / S;
    // posata, in arrivo o a mezz'aria: si disegna sopra le cifre, ben illuminata
    var force = !!(c.goal || c.air > 0);
    if (c.goal) a = c.a * Math.max(c.bright, 0.9);
    c.mt = 0.52 * inv;
    for (var j = j0; j <= j1; j++) {
      var dy = j + 0.5 - c.y;
      for (var i = i0; i <= i1; i++) {
        var dx = i + 0.5 - c.x;
        o.v = 0;
        sp.shape((dx * cs + dy * sn) * inv, (dy * cs - dx * sn) * inv, c, o, hash2(i, j));
        if (o.v > 0) this.put(i, j, o.v, c0 + o.c, a, force);
      }
    }
  };

  // Nomi degli animali, uno per specie: lo porta il più grande, una lettera per
  // cella sopra la testa. Di serie le koi hanno KARPISA, la carpa che viene da Pisa.
  Zoo.prototype.setNames = function (obj) {
    var names = {};
    SPECIES.forEach(function (sp) {
      var v = obj && obj[sp.id];
      if (typeof v === 'string') names[sp.id] = v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16);
    });
    this.names = names;
  };

  // l'animale con il nome e dove va scritto: { txt, row, col0, a } oppure null
  Zoo.prototype.nameLabel = function () {
    var sp = this.species, k = this.named, i;
    if (!sp) return null;
    var txt = ((this.names || {})[sp.id] || '').toUpperCase();
    if (!txt) {
      if (k) { k.bright = k._bright || k.bright; this.named = null; }
      return null;
    }
    if (!k || k.dying || k.kind !== sp || this.creatures.indexOf(k) < 0) {
      k = null;
      for (i = 0; i < this.creatures.length; i++) {
        var c = this.creatures[i];
        if (c.kind === sp && !c.dying && (!k || c.S > k.S)) k = c;
      }
      this.named = k;
      if (!k) return null;
      k._bright = k.bright;
      k.bright = 1; // ben visibile
      if (sp.base === 'koi') k.kind2 = 0; // KARPISA è bianca e rossa
    }
    return { txt: txt, row: Math.round(k.y - k.S * sp.nameUp - 1.4), col0: Math.round(k.x - txt.length / 2), a: clamp(k.a, 0, 1) };
  };

  // Data e nome sul canvas di sopra: si ridisegnano solo se cambia qualcosa
  // (testo, posizione in celle, trasparenza del nome mentre compare o sparisce).
  Zoo.prototype.drawOverlay = function () {
    var lab = this.nameLabel(), C = this.clock, tile = this.tile, o = this.octx, i, riga = C ? this.rigaSotto() : '';
    var key = tile + '|' + (riga ? riga + ',' + C.dateX + ',' + C.dateY + ',' + C.dm : '') + '|' +
      (lab ? lab.txt + ',' + lab.row + ',' + lab.col0 + ',' + Math.round(lab.a * 40) : '');
    if (key === this.overKey) return;
    this.overKey = key;
    o.setTransform(1, 0, 0, 1, 0, 0);
    var R = this.overRects;
    for (i = 0; i < R.length; i += 4) o.clearRect(R[i], R[i + 1], R[i + 2], R[i + 3]);
    R.length = 0;
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    if (riga) {
      var s = riga, size = tile * C.dm, y = C.dateY * tile, g = Math.max(1, Math.round(size * 0.07));
      o.font = '500 ' + Math.round(size * 0.66) + 'px ' + this.font;
      for (i = 0; i < s.length; i++) {
        var ch = s.charAt(i);
        if (ch === ' ') continue;
        var x = (C.dateX + i * C.dm) * tile;
        o.fillStyle = this.tc.dataFondo;
        o.fillRect(x + g, y + g, size - g * 2, size - g * 2);
        o.fillStyle = this.tc.dataTesto;
        o.fillText(ch, x + size / 2, y + size / 2 + size * 0.03);
      }
      R.push(C.dateX * tile, y, s.length * size, size);
    }
    if (lab) {
      o.font = '500 ' + Math.round(tile * 0.95) + 'px ' + this.font;
      o.fillStyle = this.tc.nome;
      o.globalAlpha = lab.a * 0.95;
      for (i = 0; i < lab.txt.length; i++) {
        o.fillText(lab.txt.charAt(i), (lab.col0 + i + 0.5) * tile, (lab.row + 0.5) * tile + tile * 0.03);
      }
      o.globalAlpha = 1;
      // un po' di margine: alcune lettere escono di poco dalla loro cella
      R.push((lab.col0 - 1) * tile, (lab.row - 1) * tile, (lab.txt.length + 2) * tile, 3 * tile);
    }
  };

  Zoo.prototype.render = function () {
    var ctx = this.ctx, tile = this.tile, cols = this.cols, i, k;
    if (++this.frameNo === 1) TEMPI.primo = Math.round(ora());
    // un atlante da rifare, o uno sfondo nuovo i cui colori non ci sono ancora
    if (this.atlasSporco || !this.riga || (this.species && this.riga[this.species.cd] < 0)) this.faiAtlante();
    this.nt = 0;
    var scn = this.sceneA > 0 ? this.sceneSp : null, sd = scn ? this.sceneData(scn) : null;
    if (scn) scn.under(this, this.t, this.sceneA, sd);

    for (i = 0; i < this.ripples.length; i++) {
      var r = this.ripples[i], u = r.age / r.life;
      var rad = r.r * (1 - (1 - u) * (1 - u)), n = Math.ceil(TAU * rad * 1.3) + 4;
      for (k = 0; k < n; k++) {
        var ang = k / n * TAU;
        var ci = Math.floor(r.x + Math.cos(ang) * rad), cj = Math.floor(r.y + Math.sin(ang) * rad);
        if (hash2(ci, cj) > 0.3) this.put(ci, cj, 0.14, r.c, (1 - u) * 0.9);
      }
    }
    if (this.clock) this.drawClock();
    for (i = 0; i < this.creatures.length; i++) this.drawCreature(this.creatures[i]);
    for (i = 0; i < this.food.length; i++) {
      var f = this.food[i];
      var fa = Math.min(1, f.age * 5) * clamp((f.life - f.age) / 1.5, 0, 1);
      this.put(Math.floor(f.x), Math.floor(f.y), 0.6, 1, fa);
    }
    if (scn && scn.over) scn.over(this, this.t, this.sceneA, sd);
    this.disegnaFeste();
    this.disegnaNeve();

    // Sul canvas si ridisegnano solo le celle cambiate dal fotogramma prima
    // (chiave = colore, carattere, trasparenza) e si cancellano quelle che si sono
    // spente: di solito ne cambia una piccola parte.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var adesso = ora();
    if (!(adesso - this.tuttoMs < 60000)) { this.tuttoMs = adesso; this.ridisegna(); }
    var shown = this.shown, stamp = this.stamp, fn = this.frameNo, atlas = this.atlas, riga = this.riga;
    // il bagliore è sfocato: basta aggiornarlo un fotogramma sì e uno no
    var gd = this.gimg && (fn & 1) === 0 ? this.gimg.data : null;
    if (gd) gd.fill(0);
    var tw = Math.floor(this.t * 1.3), lastA = -1;
    for (var q = 0; q < this.nt; q++) {
      k = this.touched[q];
      var ci2 = k % cols, cj2 = (k / cols) | 0;
      var h = hash2(ci2, cj2), v = this.bv[k], al = this.ba[k], col = this.bc[k];
      var lvl = clamp(Math.round(v * (LEVELS - 1) + (h - 0.5) * 2.2), 0, LEVELS - 1);
      var alt = hash2(ci2 + tw + ((h * 31) | 0), cj2 - tw) > 0.7 ? 1 : 0;
      var gl = GLYPH[col];
      if (gl === 1 || (gl === 2 && v <= 0.5)) { lvl = 9; alt = 0; } // 'o': il cibo, le bolle piccole
      else if (gl === 2) { lvl = 12; alt = 1; }                      // 'O': le bolle grandi
      else if (gl === 3) { lvl = v > 0.5 ? 8 : 0; alt = 0; }          // '*' e '.': i fiocchi
      var aq = Math.round((al > 1 ? 1 : al < 0 ? 0 : al) * 255);
      var key = ((col * 2 + alt) * LEVELS + lvl) * 256 + aq;
      if (key !== shown[k]) {
        // un colore che non è nell'atlante (non dovrebbe capitare): l'atlante si rifà al
        // prossimo fotogramma, con anche lui, e intanto la cella resta com'era
        if (riga[col] < 0) this.atlasSporco = true;
        else {
          if (shown[k] !== -1) ctx.clearRect(ci2 * tile, cj2 * tile, tile, tile);
          if (aq > 0) {
            if (aq !== lastA) { ctx.globalAlpha = aq / 255; lastA = aq; }
            ctx.drawImage(atlas, (alt * LEVELS + lvl) * tile, riga[col] * tile, tile, tile, ci2 * tile, cj2 * tile, tile, tile);
          }
          shown[k] = key;
        }
      }
      if (gd) {
        var rgb = this.grgb[col], p = k * 4;
        gd[p] = rgb[0]; gd[p + 1] = rgb[1]; gd[p + 2] = rgb[2];
        gd[p + 3] = Math.round(255 * clamp(al * v * v, 0, 1));
      }
    }
    // spente: accese nel fotogramma prima, non in questo
    var list = this.shownList;
    for (q = 0; q < this.ns; q++) {
      k = list[q];
      if (stamp[k] !== fn && shown[k] !== -1) {
        ctx.clearRect((k % cols) * tile, ((k / cols) | 0) * tile, tile, tile);
        shown[k] = -1;
      }
    }
    list.set(this.touched.subarray(0, this.nt));
    this.ns = this.nt;
    ctx.globalAlpha = 1;
    this.drawOverlay();
    if (gd) {
      this.sfocaBagliore(gd);
      this.gctx.putImageData(this.gimg, 0, 0);
    }
  };

  /* Il bagliore ha un pixel per casella, e il browser lo ingrandisce sfumato. Lo si
     sfoca qui, su poche migliaia di pixel, invece che con filter: blur() sul livello
     grande quanto lo schermo: dove la grafica non è accelerata (WebKitGTK senza GPU)
     quel filtro costava circa il 40% della CPU dello sfondo. Sfocatura [1 6 1] / 8 in
     orizzontale e in verticale, sui colori moltiplicati per l'alfa (se no gli orli
     diventano scuri): con l'ingrandimento è circa il vecchio blur(7px). */
  Zoo.prototype.sfocaBagliore = function (gd) {
    var W = this.cols, H = this.rows, n = W * H * 4, A = this.gA, B = this.gB, i, x, y, p, q, r, a;
    if (!A || A.length !== n) { A = this.gA = new Float32Array(n); B = this.gB = new Float32Array(n); }
    for (i = 0; i < n; i += 4) {
      a = gd[i + 3] / 255;
      A[i] = gd[i] * a; A[i + 1] = gd[i + 1] * a; A[i + 2] = gd[i + 2] * a; A[i + 3] = gd[i + 3];
    }
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        p = (y * W + x) * 4; q = x > 0 ? p - 4 : p; r = x < W - 1 ? p + 4 : p;
        B[p] = (A[q] + 6 * A[p] + A[r]) * 0.125;
        B[p + 1] = (A[q + 1] + 6 * A[p + 1] + A[r + 1]) * 0.125;
        B[p + 2] = (A[q + 2] + 6 * A[p + 2] + A[r + 2]) * 0.125;
        B[p + 3] = (A[q + 3] + 6 * A[p + 3] + A[r + 3]) * 0.125;
      }
    }
    var riga = W * 4;
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        p = (y * W + x) * 4; q = y > 0 ? p - riga : p; r = y < H - 1 ? p + riga : p;
        a = (B[q + 3] + 6 * B[p + 3] + B[r + 3]) * 0.125;
        if (a < 0.5) { gd[p + 3] = 0; continue; }
        var k = 255 / a;
        gd[p] = Math.min(255, (B[q] + 6 * B[p] + B[r]) * 0.125 * k);
        gd[p + 1] = Math.min(255, (B[q + 1] + 6 * B[p + 1] + B[r + 1]) * 0.125 * k);
        gd[p + 2] = Math.min(255, (B[q + 2] + 6 * B[p + 2] + B[r + 2]) * 0.125 * k);
        gd[p + 3] = a;
      }
    }
  };

