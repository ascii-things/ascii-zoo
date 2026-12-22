  // ==== paesaggio: citta ====
  // Città di notte: palazzi davanti e dietro, una strada con le auto (fari bianchi verso destra,
  // luci rosse verso sinistra) e i lampioni. Le finestre si accendono e si spengono seguendo
  // l'ora vera: tante la sera, poche a notte fonda, gli uffici di giorno; ogni tanto qualcuno
  // entra in una stanza o guarda la TV. Il cielo segue il sole di Giorno e notte (stesso posto
  // dal fuso orario): stelle e luna di notte, il rosso del tramonto, l'azzurro di giorno. Un
  // clic in cielo è un fuoco d'artificio, sui palazzi accende le finestre lì intorno.
  scena({
    id: 'citta', nome: 'Città di notte',
    colori: ['#0b1026', '#27306a', '#ff9466', '#8dbbe8', '#1c2340', '#2e3760', '#ffd27a', '#d6ecff',
             '#7aa2ff', '#46507a', '#eef1ff', '#fff1cc', '#ff3b3b', '#ffb24d', '#6f7a96', '#b9cbe4'],
    puntino: '#ffd27a',
    // quante finestre sono accese all'ora h (0..24): case e uffici
    quote: function (h) {
      var casa = h < 1 ? 0.3 - 0.12 * h : h < 5 ? 0.18 - 0.03 * (h - 1) : h < 7 ? 0.06 + 0.12 * (h - 5) : h < 9 ? 0.3 - 0.1 * (h - 7) :
        h < 16 ? 0.1 : h < 19 ? 0.1 + 0.17 * (h - 16) : h < 22 ? 0.62 - 0.04 * (h - 19) : 0.5 - 0.1 * (h - 22);
      var ufficio = h < 6 ? 0.05 : h < 8.5 ? 0.05 + 0.3 * (h - 6) : h < 18 ? 0.8 : h < 21 ? 0.8 - 0.22 * (h - 18) : h < 23 ? 0.14 - 0.045 * (h - 21) : 0.05;
      return [clamp(casa, 0, 1), clamp(ufficio, 0, 1)];
    },
    // l'altezza del sole e la luna, da Giorno e notte se c'è (una scena tua con lo stesso id no)
    cielo: function (d, s, w) {
      var G = byId('giorno');
      if (G && typeof G.sole === 'function' && typeof G.posto === 'function' && typeof G.luna === 'function') {
        var scelto = (w && w.postoScelto) || null;
        if (!s.posto || scelto !== s.postoDa) { s.posto = G.posto(w); s.postoDa = scelto; }
        var S = G.sole(d, s.posto[0], s.posto[1]);
        return { alt: S.alt, mattina: S.ora < 12, luna: G.luna(d), ora: scelto ? S.ora : null };
      }
      // senza: il sole di massima dall'ora (alba alle 6, tramonto alle 18)
      var h = d.getHours() + d.getMinutes() / 60;
      return { alt: 50 * Math.sin((h - 6) / 12 * Math.PI), mattina: h < 12, luna: { eta: 14.8, luce: 1 }, ora: null };
    },
    init: function (w) {
      var W = w.cols, H = w.rows, s = { lontani: [], vicini: [], stelle: [], auto: [], fuochi: [], cambi: [], nuvole: [], aereo: null };
      var terra = s.terra = Math.round(H * 0.86), x, k;
      // i palazzi lontani, uno attaccato all'altro; poi quelli vicini, con qualche torre
      for (x = 0; x < W;) {
        var l = 5 + Math.floor(w.rnd() * 9), alto = Math.round(H * (0.22 + 0.24 * w.rnd()));
        s.lontani.push({ x0: x, x1: Math.min(W - 1, x + l - 1), top: terra - alto });
        x += l;
      }
      for (x = -2; x < W;) {
        var lv = 7 + Math.floor(w.rnd() * 10), torre = w.rnd() < 0.18;
        var av = Math.round(H * (torre ? 0.5 + 0.16 * w.rnd() : 0.12 + 0.3 * w.rnd()));
        var b = { x0: x, x1: Math.min(W + 1, x + lv - 1), top: terra - av, ufficio: torre || w.rnd() < 0.3, vita: 0.6 + 0.8 * w.rnd(),
                  antenna: torre && w.rnd() < 0.8 ? 2 + Math.floor(w.rnd() * 4) : 0, gradino: !torre && lv > 10 && w.rnd() < 0.4 };
        s.vicini.push(b);
        x += lv + (w.rnd() < 0.35 ? 1 + Math.floor(w.rnd() * 3) : 0);
      }
      // il profilo del cielo (la prima riga coperta da un palazzo), per le stelle e i fuochi
      s.profilo = [];
      for (x = 0; x < W; x++) s.profilo.push(terra);
      s.lontani.concat(s.vicini).forEach(function (b) {
        for (var i = Math.max(0, b.x0); i <= Math.min(W - 1, b.x1); i++) s.profilo[i] = Math.min(s.profilo[i], b.top - (b.antenna || 0));
      });
      var n = Math.round(W * H / 140);
      for (k = 0; k < n; k++) s.stelle.push(Math.floor(w.rnd() * W), Math.floor(w.rnd() * H * 0.6), w.rnd() * TAU, 0.6 + 2 * w.rnd());
      for (k = 0; k < 3; k++) s.nuvole.push({ x: w.rnd() * W, y: H * (0.08 + 0.22 * w.rnd()), l: 8 + 12 * w.rnd(), v: 0.3 + 0.5 * w.rnd() });
      s.prossima = 0;
      return s;
    },
    tick: function (w, dt, t, s) {
      var W = w.cols, d = w.oraCielo ? w.oraCielo() : new Date(), k;
      s.cielo = this.cielo(d, s, w);
      // l'ora delle finestre e del traffico: quella del posto scelto (solare), se no quella del PC
      s.ora = s.cielo.ora !== null ? s.cielo.ora : d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
      // il traffico: di più all'ora di punta, poco di notte
      var h = s.ora, traffico = h < 5 ? 0.15 : h < 7 ? 0.5 : h < 9.5 ? 1.4 : h < 17 ? 0.8 : h < 19.5 ? 1.4 : h < 23 ? 0.7 : 0.3;
      if ((s.prossima -= dt) <= 0) {
        var destra = w.rnd() < 0.5;
        s.auto.push({ x: destra ? -6 : W + 6, v: (destra ? 1 : -1) * (7 + 7 * w.rnd()), destra: destra });
        s.prossima = (0.6 + 2.2 * w.rnd()) / traffico;
      }
      for (k = s.auto.length - 1; k >= 0; k--) {
        var a = s.auto[k];
        a.x += a.v * dt;
        if (a.x < -10 || a.x > W + 10) s.auto.splice(k, 1);
      }
      // qualcuno entra in una stanza (o la lascia) per un po'
      if (w.rnd() < dt / 2.5) {
        var b = s.vicini[Math.floor(w.rnd() * s.vicini.length)];
        if (b) s.cambi.push({ x: b.x0 + 1 + 2 * Math.floor(w.rnd() * Math.max(1, (b.x1 - b.x0 - 1) / 2)), y: s.terra - 2 - 2 * Math.floor(w.rnd() * Math.max(1, (s.terra - b.top - 3) / 2)), fino: t + 15 + 45 * w.rnd() });
      }
      for (k = s.cambi.length - 1; k >= 0; k--) if (s.cambi[k].fino < t) s.cambi.splice(k, 1);
      if (s.cambi.length > 40) s.cambi.splice(0, s.cambi.length - 40);
      // un aereo ogni tanto, di notte si vedono le sue luci
      if (!s.aereo && w.rnd() < dt / 40) s.aereo = { x: -3, y: w.rows * (0.06 + 0.15 * w.rnd()), v: 4 + 3 * w.rnd() };
      if (s.aereo && (s.aereo.x += s.aereo.v * dt) > W + 3) s.aereo = null;
      for (k = 0; k < s.nuvole.length; k++) {
        var nu = s.nuvole[k];
        if ((nu.x += nu.v * dt * 0.5) - nu.l > W) { nu.x = -nu.l; nu.y = w.rows * (0.08 + 0.22 * w.rnd()); }
      }
      for (k = s.fuochi.length - 1; k >= 0; k--) if ((s.fuochi[k].eta += dt) > 2.2) s.fuochi.splice(k, 1);
    },
    // la finestra (x, y) è accesa? e di che colore (caldo, freddo, TV)
    finestra: function (b, x, y, s, q, t) {
      var u = hash2(x * 7 + 3, y * 13 + 5), acc = u < (b.ufficio ? q[1] : q[0]) * b.vita;
      for (var k = 0; k < s.cambi.length; k++) if (s.cambi[k].x === x && s.cambi[k].y === y) acc = !acc;
      if (!acc) return -1;
      if (b.ufficio) return 7;
      return hash2(x + 11, y * 3 + 1) < 0.14 ? 8 : 6;
    },
    clic: function (w, x, y, s) {
      if (!s || !s.profilo) return;
      var i = clamp(Math.floor(x), 0, w.cols - 1);
      if (y < s.profilo[i] - 1) {
        // un fuoco d'artificio, con i colori a caso tra quelli caldi e freddi
        s.fuochi.push({ x: x, y: y, eta: 0, c: [6, 12, 7, 8, 13][Math.floor(w.rnd() * 5)], seme: w.rnd() * 1000 });
        if (s.fuochi.length > 6) s.fuochi.shift();
      } else {
        // le finestre lì intorno cambiano
        for (var dx = -3; dx <= 3; dx++) for (var dy = -2; dy <= 2; dy++) s.cambi.push({ x: Math.floor(x) + dx, y: Math.floor(y) + dy, fino: w.t + 20 + 20 * w.rnd() });
      }
    },
    disegna: function (w, t, A, s) {
      if (!s.cielo) this.tick(w, 0, t, s);
      var C = this.c0, W = w.cols, H = w.rows, terra = s.terra, cs = s.cielo, a = cs.alt, x, y, k;
      var b = w.clock ? w.clock.box : null;
      // come in Giorno e notte: dietro l'ora e la data niente, e intorno sfuma
      var put = function (x, y, v, c, al, sopra) {
        if (b) {
          var d = Math.max(Math.max(b.x0 - x, 0, x - b.x1) / 2, b.y0 - y, y - b.y1, 0);
          if (d === 0) return;
          if (d < 2) { v *= 0.15 + 0.425 * d; sopra = false; }
        }
        w.put(x, y, v, c, al, sopra);
      };
      var notte = clamp((-a - 2) / 8, 0, 1), giorno = clamp((a - 3) / 10, 0, 1), rosso = clamp(1 - Math.abs(a - 1) / 8, 0, 1);
      var q = this.quote(s.ora);
      // il cielo, fino al profilo dei palazzi
      for (x = 0; x < W; x++) {
        var lato = cs.mattina ? 1 - x / W : x / W;
        for (y = 0; y < s.profilo[x]; y++) {
          var h = y / terra, col, v;
          if (giorno > 0.5) { col = h + 0.3 * (hash2(x, y) - 0.5) > 0.6 ? 15 : 3; v = 0.3 + 0.25 * h; }
          else if (notte > 0.6) {
            // di notte, verso il basso, il chiarore della città
            col = h > 0.55 && hash2(x, y) < (h - 0.55) * 1.6 ? 1 : 0; v = 0.03 + 0.09 * h * h;
          } else {
            // mescolati a caso dove si passa da un colore all'altro: niente bande nette
            var caldo = rosso * h * h * (0.45 + 0.55 * lato), mix = caldo + 0.14 * (hash2(x * 3, y * 5) - 0.5);
            col = mix > 0.34 ? 2 : mix > 0.2 ? 13 : mix > 0.1 || h > 0.4 ? 1 : 0;
            v = 0.06 + 0.22 * caldo + 0.08 * (1 - notte) * h;
          }
          put(x, y, v, C + col, A);
        }
      }
      // le stelle (poche: la città le copre) e la luna, di notte
      if (notte > 0.3) {
        for (k = 0; k < s.stelle.length; k += 4) {
          var sx = s.stelle[k], sy = s.stelle[k + 1];
          if (sy >= s.profilo[sx] - 1) continue;
          var tw = 0.5 + 0.5 * Math.sin(t * s.stelle[k + 3] + s.stelle[k + 2]);
          if (tw > 0.25) put(sx, sy, 0.15 + 0.3 * tw, C + 10, A * notte);
        }
        var L = cs.luna, lx = Math.round(W * 0.82), ly = Math.round(H * 0.14), rl = 2.4;
        var cresc = L.eta < 14.77, k2 = Math.cos(TAU * L.eta / 29.530588);
        for (y = Math.floor(ly - rl); y <= ly + rl; y++) {
          for (x = Math.floor(lx - rl * 2); x <= lx + rl * 2; x++) {
            var mx = (x + 0.5 - lx) / 2 / rl, my = (y + 0.5 - ly) / rl;
            if (mx * mx + my * my > 1) continue;
            var bordo = Math.sqrt(Math.max(0, 1 - my * my)), dentro = cresc ? mx > k2 * bordo : mx < -k2 * bordo;
            put(x, y, dentro ? 0.85 : 0.12, C + (dentro ? 10 : 9), A * notte * (dentro ? 1 : 0.5), true);
          }
        }
      }
      // le nuvole di giorno (rosa al tramonto)
      if (notte < 0.7) {
        for (k = 0; k < s.nuvole.length; k++) {
          var nu = s.nuvole[k];
          for (x = Math.floor(nu.x - nu.l); x < nu.x + nu.l; x++) {
            var f = 1 - Math.abs(x - nu.x) / nu.l, sp = Math.round(f * 2);
            for (y = Math.floor(nu.y) - sp; y <= nu.y; y++) put(x, y, 0.28 + 0.22 * f, C + (rosso > 0.5 ? 2 : 10), A * (1 - notte) * (0.4 + 0.4 * f));
          }
        }
      }
      // l'aereo: una luce bianca e una rossa che lampeggiano
      if (s.aereo && notte > 0.2) {
        var lamp = Math.sin(t * 6) > 0.3;
        put(Math.floor(s.aereo.x), Math.floor(s.aereo.y), lamp ? 0.9 : 0.4, C + 10, A, true);
        if (!lamp) put(Math.floor(s.aereo.x) - 1, Math.floor(s.aereo.y), 0.8, C + 12, A, true);
      }
      // i fuochi d'artificio: un cerchio di scintille che si allarga e cade
      for (k = 0; k < s.fuochi.length; k++) {
        var fu = s.fuochi[k], e = fu.eta, r = 7 * (1 - Math.pow(1 - Math.min(1, e / 1.2), 2)), luce = clamp(1.6 - e * 0.75, 0, 1);
        for (var j = 0; j < 22; j++) {
          var an = j / 22 * TAU + fu.seme, px = fu.x + Math.cos(an) * r * 2, py = fu.y + Math.sin(an) * r + e * e * 1.5;
          if (hash2(j, Math.floor(e * 12) + fu.seme) < 0.85) put(Math.floor(px), Math.floor(py), 0.6 + 0.35 * luce, C + fu.c, A * luce, true);
        }
        if (e < 0.25) put(Math.floor(fu.x), Math.floor(fu.y), 1, C + 10, A, true);
      }
      // i palazzi: di notte quasi neri, di giorno grigio azzurri con i vetri chiari
      var corpo = giorno > 0.5 ? 14 : 5, vetro = giorno > 0.5 ? 15 : 9, luceF = 1 - 0.45 * giorno;
      for (k = 0; k < s.lontani.length; k++) {
        var bl = s.lontani[k];
        for (x = Math.max(0, bl.x0); x <= Math.min(W - 1, bl.x1); x++) {
          for (y = bl.top; y < terra; y++) {
            // poche finestre piccole e fioche
            var fin = (x - bl.x0) % 2 === 1 && (terra - y) % 3 === 0 && x < bl.x1 && y > bl.top && hash2(x * 5, y * 7) < q[0] * 0.8;
            put(x, y, fin ? 0.42 * luceF : 0.15 + 0.03 * giorno, C + (fin ? 6 : giorno > 0.5 ? 14 : 4), A);
          }
        }
      }
      for (k = 0; k < s.vicini.length; k++) {
        var bv = s.vicini[k], mezzo = Math.round((bv.x0 + bv.x1) / 2);
        for (x = Math.max(0, bv.x0); x <= Math.min(W - 1, bv.x1); x++) {
          // con il gradino: la parte alta più stretta
          var top = bv.gradino && (x < bv.x0 + 2 || x > bv.x1 - 2) ? bv.top + 3 : bv.top;
          for (y = top; y < terra; y++) {
            var bordoP = x === bv.x0 || x === bv.x1 || y === top;
            var cella = !bordoP && (x - bv.x0) % 2 === 1 && x < bv.x1 - 0 && (terra - y) % 2 === 0 && y > top + 1 && y < terra - 1;
            if (cella) {
              var c = this.finestra(bv, x, y, s, q, t);
              // la TV tremola
              if (c === 8) put(x, y, (0.5 + 0.25 * Math.sin(t * 9 + x * 3 + y)) * luceF, C + 8, A);
              else if (c >= 0) put(x, y, (0.62 + 0.18 * hash2(x, y * 3)) * luceF, C + c, A);
              else put(x, y, 0.2 + 0.1 * giorno, C + vetro, A);
            } else put(x, y, bordoP ? 0.34 : 0.22 + 0.04 * giorno, C + corpo, A);
          }
        }
        // l'antenna con la luce rossa che lampeggia
        for (y = bv.top - bv.antenna; y < bv.top; y++) put(mezzo, y, 0.3, C + corpo, A);
        if (bv.antenna && Math.sin(t * 2.2 + k) > 0.2) put(mezzo, bv.top - bv.antenna - 1, 0.85, C + 12, A, true);
      }
      // la strada: marciapiede, due corsie, i lampioni
      for (x = 0; x < W; x++) {
        for (y = terra; y < H; y++) {
          var riga = y - terra, strisce = riga === 4 && Math.floor((x + t * 0) / 3) % 2 === 0;
          put(x, y, riga === 0 ? 0.3 : strisce ? 0.3 : 0.1, C + (riga === 0 ? corpo : strisce ? 14 : 4), A);
        }
      }
      for (x = 6; x < W; x += 16) {
        for (y = terra - 3; y < terra; y++) put(x, y, 0.3, C + 14, A);
        put(x, terra - 4, notte > 0.2 ? 0.85 : 0.35, C + 13, A, true);
        // la luce in terra, di notte
        if (notte > 0.2) for (var lx2 = x - 2; lx2 <= x + 2; lx2++) put(lx2, terra + 1, 0.3 - 0.05 * Math.abs(lx2 - x), C + 13, A * notte);
      }
      // le feste: un filo di luci da un lampione all'altro
      var luci = w.luci && w.luci();
      if (luci) {
        for (x = 8; x < W; x++) {
          var fra = (x - 6) % 16;
          if (fra === 0 || fra % 2) continue;
          var giu2 = Math.round(2 * (1 - Math.pow(fra / 8 - 1, 2))), acc2 = Math.sin(t * 1.8 + x * 1.3) > -0.4;
          put(x, terra - 5 + giu2, acc2 ? 0.95 : 0.3, luci[(x >> 1) % 5], A * (acc2 ? 1 : 0.6), true);
        }
      }
      // le auto: a destra con i fari bianchi (davanti) nella corsia di sotto, a sinistra con le
      // luci rosse (dietro) in quella di sopra
      for (k = 0; k < s.auto.length; k++) {
        var au = s.auto[k], ay = terra + (au.destra ? 6 : 2), ax = Math.floor(au.x);
        if (ay >= H) ay = H - 1;
        for (var i2 = 0; i2 < 4; i2++) put(ax + (au.destra ? -i2 : i2), ay, 0.35, C + corpo, A);
        put(ax, ay, 0.95, C + (au.destra ? 11 : 12), A, true);
        if (au.destra && notte > 0.2) for (var f2 = 1; f2 <= 3; f2++) put(ax + f2, ay, 0.4 - 0.1 * f2, C + 11, A * notte);
        if (!au.destra) put(ax + 3, ay, 0.8, C + 12, A, true);
      }
    }
  });
  // ==== fine citta ====

