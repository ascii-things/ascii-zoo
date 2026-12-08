  // ==== paesaggio: giorno ====
  // Giorno e notte: il cielo di adesso. Il sole è dove è davvero a quest'ora (giorno
  // dell'anno e ora del PC), con il suo arco della giornata puntinato: di notte le stelle e la
  // luna con la sua fase, poi l'ora blu, l'alba dalla parte di sinistra, il giorno con le
  // nuvole, il tramonto a destra. Il posto sulla Terra è quello scelto nell'app (finestra
  // Impostazioni…), se no lo si indovina dal fuso orario del PC (approssimato: per le città
  // della tabella le loro coordinate, se no la longitudine del fuso e una latitudine di
  // massima), senza internet. Con il sole basso, poco sopra l'orizzonte, l'ora d'oro: il cielo
  // vicino all'orizzonte e le creste delle colline dalla parte del sole si fanno dorati.
  scena({
    id: 'giorno', nome: 'Giorno e notte',
    colori: ['#0e1430', '#243a74', '#3f7fcc', '#9cc9ee', '#ff9c52', '#ff6f8c', '#e2483c', '#fff2b0',
             '#ffd257', '#e6e9f2', '#dce6ff', '#3f6e4a', '#2a4a32', '#e2e6ef', '#a3afd2', '#4b5878'],
    puntino: '#ffd257',
    // dove siamo: [latitudine, longitudine] in gradi
    posto: function (w) {
      if (w && w.postoScelto) return w.postoScelto.slice();
      // città: [latitudine, longitudine]; le altre dal fuso
      var citta = {
        'Europe/Rome': [41.9, 12.5], 'Europe/Madrid': [40.4, -3.7], 'Europe/Paris': [48.9, 2.3], 'Europe/London': [51.5, -0.1],
        'Europe/Berlin': [52.5, 13.4], 'Europe/Amsterdam': [52.4, 4.9], 'Europe/Brussels': [50.8, 4.4], 'Europe/Zurich': [47.4, 8.5],
        'Europe/Vienna': [48.2, 16.4], 'Europe/Lisbon': [38.7, -9.1], 'Europe/Athens': [38.0, 23.7], 'Europe/Warsaw': [52.2, 21.0],
        'Europe/Stockholm': [59.3, 18.1], 'Europe/Oslo': [59.9, 10.8], 'Europe/Helsinki': [60.2, 24.9], 'Europe/Moscow': [55.8, 37.6],
        'America/New_York': [40.7, -74.0], 'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105.0],
        'America/Los_Angeles': [34.1, -118.2], 'America/Toronto': [43.7, -79.4], 'America/Mexico_City': [19.4, -99.1],
        'America/Sao_Paulo': [-23.6, -46.6], 'America/Argentina/Buenos_Aires': [-34.6, -58.4], 'Asia/Tokyo': [35.7, 139.7],
        'Asia/Shanghai': [31.2, 121.5], 'Asia/Kolkata': [22.6, 88.4], 'Asia/Dubai': [25.2, 55.3], 'Australia/Sydney': [-33.9, 151.2],
        'Australia/Melbourne': [-37.8, 145.0], 'Pacific/Auckland': [-36.8, 174.8], 'Africa/Johannesburg': [-26.2, 28.0], 'Africa/Cairo': [30.0, 31.2]
      };
      var tz = '';
      try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* niente fuso: di massima */ }
      if (citta[tz]) return citta[tz];
      // la longitudine dal fuso "d'inverno" (l'ora legale non conta), la latitudine dal nome
      var anno = new Date().getFullYear();
      var fuso = Math.max(new Date(anno, 0, 1).getTimezoneOffset(), new Date(anno, 6, 1).getTimezoneOffset());
      var sud = /^(Australia|Antarctica)\/|^Pacific\/(Auckland|Fiji)|^America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Lima|La_Paz|Asuncion)|^Africa\/(Johannesburg|Maputo|Harare|Windhoek|Lusaka)/.test(tz);
      var nord = /^Europe\/(Oslo|Stockholm|Helsinki|Tallinn|Riga|Reykjavik)/.test(tz) ? 60 : /^Europe\//.test(tz) ? 47 : 38;
      return [sud ? -30 : nord, -fuso / 4];
    },
    // il sole all'ora `d` (UTC): altezza in gradi, ora solare (0..24) e mezzogiorno, alba e
    // tramonto in ore solari (null se il sole non sorge o non tramonta, es. al circolo polare)
    sole: function (d, lat, lon) {
      var r = Math.PI / 180, inizio = Date.UTC(d.getUTCFullYear(), 0, 0), n = (d.getTime() - inizio) / 86400000;
      var decl = -23.44 * Math.cos(TAU / 365 * (n + 10));
      var B = TAU / 365 * (n - 81), eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
      var utc = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
      var solare = ((utc + lon / 15 + eot / 60) % 24 + 24) % 24;
      var alt = function (ora) {
        var h = (ora - 12) * 15 * r;
        return Math.asin(Math.sin(lat * r) * Math.sin(decl * r) + Math.cos(lat * r) * Math.cos(decl * r) * Math.cos(h)) / r;
      };
      // l'arco: alba e tramonto dove l'altezza è -0,83° (il bordo del sole, con la rifrazione)
      var c = (Math.sin(-0.83 * r) - Math.sin(lat * r) * Math.sin(decl * r)) / (Math.cos(lat * r) * Math.cos(decl * r));
      var mezzo = c <= -1 ? 12 : c >= 1 ? 0 : Math.acos(c) / r / 15;
      return { alt: alt(solare), ora: solare, alba: 12 - mezzo, tramonto: 12 + mezzo, altDi: alt, max: alt(12) };
    },
    // la luna: età in giorni (0 nuova, ~14,8 piena) e quanto è illuminata
    luna: function (d) {
      var eta = ((d.getTime() / 86400000 - 10962.76) % 29.530588 + 29.530588) % 29.530588; // 0 = luna nuova del 6/1/2000, 18:14 UTC
      return { eta: eta, luce: (1 - Math.cos(TAU * eta / 29.530588)) / 2 };
    },
    init: function (w) {
      var s = { stelle: [], colli: [], vicini: [], nuvole: [] }, x, k;
      var n = Math.round(w.cols * w.rows / 30);
      for (k = 0; k < n; k++) s.stelle.push(Math.floor(w.rnd() * w.cols), Math.floor(w.rnd() * w.rows * 0.7), w.rnd() * TAU, 0.6 + 2 * w.rnd());
      for (x = 0; x < w.cols; x++) {
        s.colli.push(Math.floor(w.rows * (0.72 + (frattale(x * 0.02, 5, 4) - 0.5) * 0.16)));
        s.vicini.push(Math.floor(w.rows * (0.84 + (frattale(x * 0.035, 9, 3) - 0.5) * 0.12)));
      }
      for (k = 0; k < 5; k++) s.nuvole.push({ x: w.rnd() * w.cols, y: w.rows * (0.1 + 0.3 * w.rnd()), l: 8 + 14 * w.rnd(), v: 0.4 + 0.6 * w.rnd() });
      s.posto = this.posto(w);
      s.postoDa = w.postoScelto || null;
      return s;
    },
    tick: function (w, dt, t, s) {
      var d = w.oraCielo ? w.oraCielo() : new Date();
      // un altro posto scelto nell'app
      if ((w.postoScelto || null) !== s.postoDa) { s.posto = this.posto(w); s.postoDa = w.postoScelto || null; }
      s.sole = this.sole(d, s.posto[0], s.posto[1]);
      s.luna = this.luna(d);
      for (var k = 0; k < s.nuvole.length; k++) {
        var nu = s.nuvole[k];
        nu.x += nu.v * dt * 0.6;
        if (nu.x - nu.l > w.cols) { nu.x = -nu.l; nu.y = w.rows * (0.1 + 0.3 * w.rnd()); }
      }
    },
    // dove sta nello schermo un astro all'ora solare `ora` con altezza `alt`: da sinistra (est,
    // l'alba) a destra (ovest, il tramonto), più in alto quanto più è alto
    dove: function (w, s, ora, alt) {
      var S = s.sole, giorno = Math.max(0.5, S.tramonto - S.alba);
      var x = w.cols * (0.08 + 0.84 * (ora - S.alba) / giorno);
      var cielo = s.colli[clamp(Math.round(x), 0, w.cols - 1)] || w.rows * 0.7;
      var y = cielo - 2 - (alt / Math.max(12, S.max)) * cielo * 0.85;
      return [x, y];
    },
    disegna: function (w, t, A, s) {
      if (!s.sole) this.tick(w, 0, t, s);
      var C = this.c0, W = w.cols, H = w.rows, S = s.sole, a = S.alt, x, y, k;
      var mattina = S.ora < 12, b = w.clock ? w.clock.box : null;
      // Dietro l'ora e la data niente, e intorno sfuma: si leggono anche con il sole, la luna,
      // l'arco o una nuvola che ci passano dietro, sul rosso del tramonto e sull'orizzonte
      // (orologio in basso). Le lettere della data stanno sopra le caselle: con un carattere
      // del cielo sotto non si leggevano. Vale per tutto quello che si disegna qui.
      var put = function (x, y, v, c, a, sopra) {
        if (b) {
          var d = Math.max(Math.max(b.x0 - x, 0, x - b.x1) / 2, b.y0 - y, y - b.y1, 0);
          if (d === 0) return;
          if (d < 2) { v *= 0.15 + 0.425 * d; sopra = false; }
        }
        w.put(x, y, v, c, a, sopra);
      };
      // il cielo: notte (sotto -12°), ora blu (-12..-4), alba o tramonto (-4..6), giorno
      var notte = clamp((-a - 4) / 8, 0, 1), giorno = clamp((a - 2) / 10, 0, 1), rosso = clamp(1 - Math.abs(a) / 9, 0, 1);
      // l'ora d'oro: il sole tra poco sotto l'orizzonte e 8° sopra, al massimo a 3°
      var oro = a > -1 ? clamp(1 - Math.abs(a - 3) / 5, 0, 1) : 0;
      for (x = 0; x < W; x++) {
        var orizzonte = s.colli[x], lato = mattina ? 1 - x / W : x / W; // il bagliore dalla parte del sole
        for (y = 0; y < orizzonte; y++) {
          var h = y / orizzonte, col, v;
          // di giorno da blu ad azzurro verso l'orizzonte, mescolati a caso nel mezzo
          if (giorno > 0.5) { col = h + 0.3 * (hash2(x, y) - 0.5) > 0.55 ? 3 : 2; v = 0.32 + 0.3 * h; }
          else if (notte > 0.6) { col = 0; v = 0.06 + 0.06 * h; }
          else {
            // crepuscolo: in alto blu, vicino all'orizzonte i colori dell'alba o del tramonto
            var caldo = rosso * h * h * (0.4 + 0.6 * lato);
            if (oro > 0.35) {
              // ora d'oro: vicino all'orizzonte arancio e oro, più su giallo chiaro, poi azzurro
              col = caldo > 0.4 ? (h > 0.95 ? 4 : 8) : caldo > 0.2 ? (h > 0.45 ? 7 : 3) : h > 0.4 ? 3 : 2;
              v = 0.14 + 0.3 * caldo + 0.14 * h + 0.06 * oro;
            } else {
              col = caldo > 0.45 ? (h > 0.92 ? 6 : 4) : caldo > 0.25 ? 5 : h > 0.5 && notte < 0.3 ? 2 : 1;
              v = 0.1 + 0.3 * caldo + 0.12 * (1 - notte) * h;
            }
          }
          put(x, y, v, C + col, A);
        }
      }
      // le stelle, quando è buio
      if (notte > 0) {
        for (k = 0; k < s.stelle.length; k += 4) {
          var sx = s.stelle[k], sy = s.stelle[k + 1];
          if (sy >= s.colli[sx] - 1) continue;
          var l = 0.5 + 0.5 * Math.sin(t * s.stelle[k + 3] + s.stelle[k + 2]);
          put(sx, sy, l > 0.7 ? 0.5 : 0.25, C + 10, A * notte * (l > 0.7 ? 0.9 : 0.5));
        }
      }
      // l'arco del sole di oggi, puntinato (il "circolo" del giorno)
      if (S.tramonto - S.alba > 0.5) {
        for (var ora = S.alba; ora <= S.tramonto; ora += (S.tramonto - S.alba) / 60) {
          var p = this.dove(w, s, ora, S.altDi(ora));
          if (hash2(Math.round(p[0]), 3) < 0.7) put(Math.round(p[0]), Math.round(p[1]), 0.45, C + 14, A * (0.8 - 0.4 * notte), true);
        }
      }
      // il sole: un disco con la corona, anche mezzo dietro le colline
      if (a > -1.5) {
        var ps = this.dove(w, s, S.ora, a), rs = 2.2 + rosso * 0.8;
        for (y = Math.floor(ps[1] - rs - 2); y <= ps[1] + rs + 2; y++) {
          for (x = Math.floor(ps[0] - rs * 2 - 3); x <= ps[0] + rs * 2 + 3; x++) {
            var dx = (x + 0.5 - ps[0]) / 2, dy = y + 0.5 - ps[1], dd = Math.sqrt(dx * dx + dy * dy);
            if (y >= (s.colli[clamp(x, 0, W - 1)] || H)) continue;
            if (dd < rs) put(x, y, 0.95, C + (rosso > 0.5 ? 8 : 7), A, true);
            else if (dd < rs + 1.6) put(x, y, 0.45, C + (rosso > 0.4 ? 4 : 8), A * (1 - (dd - rs) / 1.6));
          }
        }
      }
      // la luna, quando il sole è basso: dalla parte opposta del cielo, con la sua fase
      var L = s.luna, oraLuna = (S.ora - L.eta / 29.530588 * 24 + 48) % 24;
      var altLuna = S.altDi(oraLuna);
      if (a < 4 && altLuna > 0) {
        // (stessa declinazione del sole, semplificando: sta sopra l'orizzonte tra alba e tramonto)
        var pl = this.dove(w, s, oraLuna, altLuna), rl = 2.2;
        // la parte illuminata: crescente da destra, calante da sinistra (emisfero nord)
        var crescente = L.eta < 14.77, k2 = Math.cos(TAU * L.eta / 29.530588);
        for (y = Math.floor(pl[1] - rl); y <= pl[1] + rl; y++) {
          for (x = Math.floor(pl[0] - rl * 2); x <= pl[0] + rl * 2; x++) {
            var mx = (x + 0.5 - pl[0]) / 2 / rl, my = (y + 0.5 - pl[1]) / rl;
            if (mx * mx + my * my > 1) continue;
            var bordo = Math.sqrt(Math.max(0, 1 - my * my)), dentro = crescente ? mx > k2 * bordo : mx < -k2 * bordo;
            put(x, y, dentro ? 0.85 : 0.12, C + (dentro ? 9 : 15), A * (dentro ? 1 : 0.5), true);
          }
        }
      }
      // le nuvole, di giorno e al crepuscolo (rosa al tramonto)
      if (notte < 0.8) {
        for (k = 0; k < s.nuvole.length; k++) {
          var nu = s.nuvole[k];
          for (x = Math.floor(nu.x - nu.l); x < nu.x + nu.l; x++) {
            var f = 1 - Math.abs(x - nu.x) / nu.l, spess = Math.round(f * 2.2 * (0.6 + 0.4 * rumore(x * 0.3, k)));
            for (y = Math.floor(nu.y) - spess; y <= nu.y; y++) {
              put(x, y, 0.3 + 0.25 * f, C + (oro > 0.5 ? 7 : rosso > 0.5 ? 5 : 13), A * (1 - notte) * (0.5 + 0.4 * f));
            }
          }
        }
      }
      // le colline: lontane più chiare, vicine più scure; di notte quasi nere
      var luce = 0.3 + 0.7 * (1 - notte);
      for (x = 0; x < W; x++) {
        // all'ora d'oro le creste dalla parte del sole prendono la sua luce
        var dorata = oro > 0.3 && hash2(x, 7) < oro * (mattina ? 1 - x / W : x / W) * 1.4;
        for (y = s.colli[x]; y < H; y++) {
          var vicino = y >= s.vicini[x];
          if (y === s.colli[x] || (vicino && y === s.vicini[x])) put(x, y, 0.65 * luce, C + (dorata ? 8 : vicino ? 12 : 11), A);
          else put(x, y, (hash2(x, y) < 0.5 ? 0.42 : 0.3) * luce, C + (vicino ? 12 : 11), A);
        }
      }
    }
  });
  // ==== fine giorno ====

