  // ==== animale: api ====
  // Api: un prato visto dall'alto, con l'erba a ciuffi e il trifoglio, qualche fiore (lavanda,
  // margherite, papaveri, fiordalisi) e l'arnia di legno con il tetto e la tavoletta d'ingresso.
  // I fiori del clic sbocciano piano; quando ce ne sono troppi il più vecchio appassisce.
  function celleFiore(w, f, C, A, put) {
    var R = f.r * f.cresce, petali = [5, 0, 8, 7][f.tipo], i, j;
    if (R < 0.4) { w.put(Math.floor(f.x), Math.floor(f.y), 0.5, C + 4, A); return; }
    for (j = Math.floor(f.y - R - 1); j <= f.y + R + 1; j++) {
      for (i = Math.floor(f.x - R - 1); i <= f.x + R + 1; i++) {
        var dx = i + 0.5 - f.x, dy = j + 0.5 - f.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d >= R) continue;
        var cuore = d < R * (f.tipo === 2 ? 0.3 : 0.35);
        if (f.tipo === 1) {
          // lavanda: tanti puntini viola su un ciuffo
          if (hash2(i * 3 + f.rot * 10, j * 7) < 0.55) w.put(i, j, 0.5 + 0.2 * hash2(i, j), C + (hash2(i, j * 3) < 0.5 ? 6 : 7), A);
          continue;
        }
        var a = Math.atan2(dy, dx) - f.rot, petalo = Math.abs(Math.cos(a * petali / 2));
        if (!cuore && d > R * (0.55 + 0.45 * petalo)) continue;
        var col = cuore ? (f.tipo === 2 ? 1 : 4) : [8, 6, 9, 10][f.tipo];
        w.put(i, j, cuore ? 0.75 : 0.6 + 0.2 * petalo, C + col, A);
      }
    }
  }
  SCENES.api = {
    // 0 erba scura, 1 erba, 2 trifoglio, 3 fiore del trifoglio, 4 cuore giallo, 5 papavero scuro,
    // 6 lavanda, 7 lavanda chiara, 8 margherita, 9 papavero, 10 fiordaliso, 11 legno dell'arnia,
    // 12 tetto, 13 ingresso
    pal: ['#24452a', '#3f7a3a', '#4f8f45', '#e9e2f0', '#ffd23a', '#2a1a1a', '#8e6bd1', '#b89cf0',
          '#f6f4ee', '#e5382c', '#4f7fe6', '#c49a5a', '#8a5a34', '#141210'],
    init: function (w) {
      var s = { erba: [], celle: [], fiori: [], arnia: null, ostacoli: [] }, i, j, k;
      // l'erba: ciuffi sparsi, chiazze di trifoglio
      for (j = 0; j < w.rows; j++) {
        for (i = 0; i < w.cols; i++) {
          var h = hash2(i * 7 + 2, j * 5 + 9), tr = frattale(i * 0.08, j * 0.12, 2);
          if (tr > 0.62 && h < 0.5) s.erba.push(i, j, 0.25 + 0.2 * h, h < 0.06 ? 3 : 2, 0.8);
          else if (h < 0.09) s.erba.push(i, j, 0.15 + h * 2, h < 0.04 ? 0 : 1, 0.7);
        }
      }
      // l'arnia: una cassa vista da sopra, il tetto a due falde, l'ingresso su un lato
      var aw = Math.round(clamp(w.cols * 0.07, 8, 12)), ah = Math.round(aw * 0.75), pa = place(w, aw * 0.7 + 2, [], 4);
      var ax = Math.round(pa.x - aw / 2), ay = Math.round(pa.y - ah / 2), giu = pa.y < w.rows / 2;
      for (j = 0; j < ah; j++) {
        for (i = 0; i < aw; i++) {
          var bordo = i === 0 || i === aw - 1 || j === 0 || j === ah - 1, colmo = Math.abs(j - (ah - 1) / 2) < 0.6;
          s.celle.push(ax + i, ay + j, bordo ? 0.55 : colmo ? 0.6 : 0.4 + 0.1 * ((i + (j < ah / 2 ? 0 : 1)) % 2), bordo || colmo ? 11 : 12, 1);
        }
      }
      // l'ingresso e la tavoletta di atterraggio, dalla parte verso il centro dello schermo
      var iy = giu ? ay + ah : ay - 1, ix = ax + Math.floor(aw / 2);
      for (i = -2; i <= 2; i++) s.celle.push(ix + i, iy, Math.abs(i) < 2 ? 0.12 : 0.5, Math.abs(i) < 2 ? 13 : 11, 1);
      for (i = -3; i <= 3; i++) s.celle.push(ix + i, iy + (giu ? 1 : -1), 0.45, 11, 0.9);
      s.arnia = { ix: ix + 0.5, iy: iy + (giu ? 1.5 : -0.5), th: giu ? Math.PI / 2 : -Math.PI / 2 };
      // solo per mettere i fiori: le api volano, l'arnia non le ferma
      s.ostacoli.push({ x: pa.x, y: pa.y, r: aw * 0.55 });
      // i fiori del prato (i clic ne aggiungono)
      var n = clamp(Math.round(w.cols * w.rows / 1100), 5, 14);
      for (k = 0; k < n; k++) {
        var r = 1.8 + w.rnd() * 1.6, p = place(w, r + 1, s.ostacoli.concat(s.fiori), 3), f = { x: p.x, y: p.y, r: r, tipo: k % 4, rot: w.rnd() * TAU, cresce: 1, appassisce: 0, clic: false, posti: [] };
        f.posti.push({ x: p.x, y: p.y, th: w.rnd() * TAU, taken: null, fiore: f });
        s.fiori.push(f);
      }
      return s;
    },
    tick: function (w, dt, t, s) {
      for (var k = s.fiori.length - 1; k >= 0; k--) {
        var f = s.fiori[k];
        if (f.cresce < 1) f.cresce = Math.min(1, f.cresce + dt * 0.7);
        if (f.appassisce > 0 && (f.appassisce += dt * 0.5) >= 1) {
          f.posti.forEach(function (q) { if (q.taken) { q.taken.spot = null; } });
          s.fiori.splice(k, 1);
        }
      }
    },
    under: function (w, t, A, s) {
      var C = this.c0 + this.sc0;
      drawCells(w, s.erba, C, A);
      drawCells(w, s.celle, C, A);
      for (var k = 0; k < s.fiori.length; k++) {
        var f = s.fiori[k];
        celleFiore(w, f, C, A * (1 - (f.appassisce || 0)));
      }
    },
    spots: function (w, s) {
      var p = [];
      for (var k = 0; k < s.fiori.length; k++) if (s.fiori[k].cresce >= 0.8 && !(s.fiori[k].appassisce > 0)) p.push.apply(p, s.fiori[k].posti);
      return p;
    }
  };
  // ==== fine api ====
