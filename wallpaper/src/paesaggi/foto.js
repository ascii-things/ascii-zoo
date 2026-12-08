  // ==== paesaggio: foto ====
  // La tua foto: l'immagine scelta dal menu del programma ("Sfondo > Scegli la foto…"), fatta
  // di caratteri. Ogni cella prende il colore medio del suo pezzo di
  // foto, tra 16 colori scelti dalla foto stessa, e un carattere tanto più pieno quanto più
  // lì la foto è chiara (nel tema chiaro il contrario: inchiostro sulla carta). Ogni tanto una
  // luce passa in diagonale. Senza foto, una cornice vuota che la aspetta.
  scena({
    id: 'foto', nome: 'La tua foto',
    // al loro posto i 16 colori della foto (w.ricolora); senza foto si torna a questi
    colori: ['#1c2028', '#262b35', '#313742', '#3c434f', '#48505d', '#545d6b', '#606a79', '#6c7787',
             '#798596', '#8692a4', '#93a0b2', '#a1aec0', '#afbccd', '#bdcada', '#cbd7e6', '#dae4f2'],
    puntino: '#cbd7e6',
    init: function (w) {
      if (!this.grigi) this.grigi = { pal: this.pal.slice(), dot: this.dot };
      var s = { v: null, ci: null, luce: -1, attesa: 8 };
      var img = w.fotoImg, iw = img && (img.naturalWidth || img.width), ih = img && (img.naturalHeight || img.height);
      if (!iw || !ih || typeof document === 'undefined') {
        w.ricolora(this, this.grigi.pal, this.grigi.dot);
        return s;
      }
      // la foto rimpicciolita a 2×2 pixel per cella, come "cover": riempie lo schermo e taglia
      // quello che avanza ai lati o sopra e sotto
      var S = 2, cw = w.cols * S, ch = w.rows * S, tela = document.createElement('canvas');
      tela.width = cw; tela.height = ch;
      var g = tela.getContext('2d'), k = Math.max(cw / iw, ch / ih), px;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, (cw - iw * k) / 2, (ch - ih * k) / 2, iw * k, ih * k);
      try { px = g.getImageData(0, 0, cw, ch).data; } catch (e) { return s; }
      var n = w.cols * w.rows, rgb = new Float32Array(n * 3), lum = new Float32Array(n), q, i, j;
      for (j = 0; j < w.rows; j++) {
        for (i = 0; i < w.cols; i++) {
          var r = 0, gg = 0, b = 0;
          for (var dy = 0; dy < S; dy++) {
            for (var dx = 0; dx < S; dx++) {
              var p = ((j * S + dy) * cw + i * S + dx) * 4;
              r += px[p]; gg += px[p + 1]; b += px[p + 2];
            }
          }
          q = j * w.cols + i;
          rgb[q * 3] = r / (S * S); rgb[q * 3 + 1] = gg / (S * S); rgb[q * 3 + 2] = b / (S * S);
          lum[q] = (0.2126 * r + 0.7152 * gg + 0.0722 * b) / (S * S);
        }
      }
      // le celle in ordine di luminosità: la "classifica" usa tutti i caratteri anche con una
      // foto scura o slavata; mescolata con la luminosità vera, una foto scura resta scura
      var ord = new Uint32Array(n);
      for (q = 0; q < n; q++) ord[q] = q;
      ord.sort(function (x, y) { return lum[x] - lum[y]; });
      var v = new Float32Array(n);
      for (q = 0; q < n; q++) v[ord[q]] = 0.6 * q / Math.max(1, n - 1) + 0.4 * lum[ord[q]] / 255;
      var km = this.kmedie(rgb, ord, n, this.pal.length), pal = [], chiaro = 0, pc = 0;
      for (var c = 0; c < this.pal.length; c++) {
        // un po' più vivi: nelle celle il colore è un riquadro velato sotto il carattere
        var cr = km.cen[c * 3], cg = km.cen[c * 3 + 1], cb = km.cen[c * 3 + 2], m = (cr + cg + cb) / 3;
        pal.push('#' + [cr, cg, cb].map(function (x) {
          return ('0' + clamp(Math.round(m + (x - m) * 1.35 + 14), 0, 255).toString(16)).slice(-2);
        }).join(''));
        var l = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
        if (l > chiaro) { chiaro = l; pc = c; }
      }
      w.ricolora(this, pal, pal[pc]);
      s.v = v; s.ci = km.a;
      return s;
    },
    // k medie: `k` colori per le celle, 8 giri partendo da celle prese lungo la classifica
    // della luminosità. Restituisce i centri (r, g, b) e il colore di ogni cella
    kmedie: function (rgb, ord, n, k) {
      var cen = new Float32Array(k * 3), som = new Float32Array(k * 3), quante = new Float32Array(k), a = new Uint8Array(n), c, q;
      for (c = 0; c < k; c++) {
        q = ord[Math.min(n - 1, Math.floor((c + 0.5) / k * n))];
        cen[c * 3] = rgb[q * 3]; cen[c * 3 + 1] = rgb[q * 3 + 1]; cen[c * 3 + 2] = rgb[q * 3 + 2];
      }
      for (var giro = 0; giro < 8; giro++) {
        som.fill(0); quante.fill(0);
        for (q = 0; q < n; q++) {
          var r = rgb[q * 3], g = rgb[q * 3 + 1], b = rgb[q * 3 + 2], meglio = 0, dm = Infinity;
          for (c = 0; c < k; c++) {
            var dr = r - cen[c * 3], dg = g - cen[c * 3 + 1], db = b - cen[c * 3 + 2];
            var d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
            if (d < dm) { dm = d; meglio = c; }
          }
          a[q] = meglio; quante[meglio]++;
          som[meglio * 3] += r; som[meglio * 3 + 1] += g; som[meglio * 3 + 2] += b;
        }
        for (c = 0; c < k; c++) {
          if (!quante[c]) continue;
          cen[c * 3] = som[c * 3] / quante[c]; cen[c * 3 + 1] = som[c * 3 + 1] / quante[c]; cen[c * 3 + 2] = som[c * 3 + 2] / quante[c];
        }
      }
      return { cen: cen, a: a };
    },
    tick: function (w, dt, t, s) {
      // la luce: una diagonale che attraversa lo schermo in 5 secondi, ogni 25-50
      var fine = w.cols + w.rows * 2 + 8;
      if (s.luce >= 0) {
        s.luce += dt * fine / 5;
        if (s.luce > fine) { s.luce = -1; s.attesa = 25 + 25 * w.rnd(); }
      } else if ((s.attesa -= dt) <= 0) s.luce = 0;
    },
    disegna: function (w, t, A, s) {
      var C = this.c0, cols = w.cols, rows = w.rows, i, j;
      if (!s.v) {
        // la cornice vuota, in basso al centro (al centro c'è l'orologio): un monte e il sole
        var L = clamp(Math.round(cols * 0.22), 14, 40), H = Math.round(L * 0.5);
        var x0 = Math.round((cols - L) / 2), y0 = Math.round(rows * 0.68 - H / 2);
        for (i = 0; i <= L; i++) {
          for (j = 0; j <= H; j++) {
            var bordo = i === 0 || j === 0 || i === L || j === H;
            var monte = j > H * 0.45 + Math.abs(i - L * 0.4) * 0.7;
            var sole = Math.hypot(i - L * 0.75, (j - H * 0.3) * 2) < H * 0.22;
            if (bordo) w.put(x0 + i, y0 + j, 0.55, C + 13, A * 0.8);
            else if (sole) w.put(x0 + i, y0 + j, 0.7, C + 15, A * 0.7);
            else if (monte) w.put(x0 + i, y0 + j, 0.3 + 0.1 * Math.sin(i * 0.7 + t * 0.5), C + 9, A * 0.6);
          }
        }
        return;
      }
      // l'orologio e la data restano leggibili: lì sotto la foto è più scura
      var luce = s.luce, ch = w.chiaro, b = w.clock ? w.clock.box : null;
      for (j = 0; j < rows; j++) {
        for (i = 0; i < cols; i++) {
          // il chiaro e lo scuro li dà già il colore della cella: il carattere cambia meno,
          // e ogni cella è abbastanza piena da mostrare il suo colore
          var q = j * cols + i, v = ch ? 0.3 + 0.7 * (1 - s.v[q]) : 0.45 + 0.55 * s.v[q];
          if (luce >= 0) {
            var d = Math.abs(i + j * 2 - luce);
            if (d < 8) v = Math.min(1, v + (1 - d / 8) * 0.3);
          }
          if (b && i >= b.x0 - 3 && i <= b.x1 + 3 && j >= b.y0 - 2 && j <= b.y1 + 2) {
            v *= i >= b.x0 && i <= b.x1 && j >= b.y0 && j <= b.y1 ? 0.2 : 0.5;
          }
          w.put(i, j, v, C + s.ci[q], A);
        }
      }
    }
  });
  // ==== fine foto ====

