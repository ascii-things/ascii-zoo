  /* ---- widget ----
     Riquadri di solo testo: nota, conto alla rovescia, statistiche del PC e per nerd, in
     riproduzione. Li accende il programma: zooSetting('widget', {qui, nota, conto,
     statistiche, nerd, musica, angolo, dimensione, cornice, sfondo}) e ogni pochi secondi
     zooSetting('statistiche', {cpu, ram, batteria, carica, core, temp, freq, mem, swap,
     gpu, vram, gputemp, rete, disco, acceso, processi, carico}): i valori che un sistema non ha non arrivano e
     la loro riga non c'è. Cosa suona: zooSetting('musica', {titolo, artista, stato, pos,
     durata, quando} oppure null). Il pomodoro: zooSetting('pomodoro', {fase, fine,
     rimasto, durata, fatti, ogni, scatti} oppure null), uno solo per tutti gli schermi, si
     vede dove ci sono i widget.
     Nel browser: ?widget=demo per vederli con dati di prova (anche &cornice=linee,
     &dimensione=grandi, &sfondo=pieno). */
  var W = {
    qui: true, nota: '', conto: null, statistiche: false, nerd: [], musica: false,
    angolo: 'basso-destra', dimensione: 'normali', cornice: 'ascii', sfondo: 'trasparente'
  }, stats = {}, M = null, P = null;
  var wbox = $('widgets'), LARGO = 30;
  // angoli in alto (sinistra, destra), in basso (sinistra, destra), orizzontale, verticale
  var CORNICI = { ascii: '++++-|', linee: '┌┐└┘─│', arrotondata: '╭╮╰╯─│' };
  function esc(t) { return String(t).replace(/[&<>]/g, function (c) { return c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'; }); }
  function pad(t, n) { t = String(t); return t.length > n ? t.slice(0, n - 1) + '~' : t + new Array(n - t.length + 1).join(' '); }
  function ripeti(c, n) { return n > 0 ? new Array(n + 1).join(c) : ''; }
  /* Caratteri che IBM Plex Mono incorporato non ha (linee delle cornici, ▶, ❚): li
     disegna un carattere di riserva del sistema, che può essere più stretto (Consolas su
     Windows) o più largo. Ognuno sta in una casella larga esattamente un carattere, così
     i riquadri restano allineati. */
  function g(t) { return String(t).replace(/[\s\S]/g, function (c) { return '<span class="g">' + esc(c) + '</span>'; }); }
  // riquadro con il titolo nella cornice e righe già formattate (testo semplice, poi colorato)
  function riquadro(titolo, righe, classe) {
    var c = CORNICI[W.cornice] || CORNICI.ascii, k = c === CORNICI.ascii ? esc : g;
    titolo = pad(titolo, LARGO - 4).replace(/\s+$/, '');
    var out = [k(c[0] + c[4]) + ' ' + esc(titolo) + ' ' + k(ripeti(c[4], LARGO - titolo.length - 3) + c[1])];
    righe.forEach(function (r) { out.push(k(c[5]) + ' ' + r.html + ripeti(' ', LARGO - r.len - 1) + k(c[5])); });
    out.push(k(c[2] + ripeti(c[4], LARGO) + c[3]));
    return '<pre' + (classe ? ' class="' + classe + '"' : '') + '>' + out.join('\n') + '</pre>';
  }
  function riga(t, cls) { t = pad(t, LARGO - 3).replace(/\s+$/, ''); return { len: t.length, html: cls ? '<' + cls + '>' + esc(t) + '</' + cls + '>' : esc(t) }; }
  // "nome   valore", con il valore in evidenza
  var ETICHETTA = 7;
  function coppia(nome, valore) {
    valore = pad(valore, LARGO - 3 - ETICHETTA).replace(/\s+$/, '');
    return { len: ETICHETTA + valore.length, html: esc(pad(nome, ETICHETTA)) + '<b>' + esc(valore) + '</b>' };
  }
  /* "cpu  [###.......]  31%"; dopo la percentuale un'aggiunta facoltativa (" 61°C").
     `etichetta`: larghezza del nome, 5 (di serie) oppure ETICHETTA come le righe per
     nerd, e allora la barra è più corta (8 caselle) per starci comunque */
  function barra(nome, v, dopo, etichetta) {
    v = Math.max(0, Math.min(100, Math.round(v)));
    dopo = dopo || '';
    etichetta = etichetta || 5;
    var caselle = etichetta > 5 ? 8 : 10, n = Math.round(v / 100 * caselle);
    var perc = (v < 10 ? '  ' : v < 100 ? ' ' : '') + v + '%';
    var t = pad(nome, etichetta) + '[' + ripeti('#', caselle) + '] ' + perc + dopo;
    return { len: t.length, html: esc(pad(nome, etichetta)) + '[<i>' + ripeti('#', n) + '</i>' + ripeti('.', caselle - n) + '] <b>' + perc + '</b>' + esc(dopo) };
  }
  function a_capo(testo, max) {
    var out = [];
    String(testo).split(/\n/).forEach(function (par) {
      var r = '';
      par.split(/\s+/).forEach(function (p) {
        while (p.length > max) { if (r) { out.push(r); r = ''; } out.push(p.slice(0, max)); p = p.slice(max); }
        if (!p) return;
        if ((r ? r.length + 1 : 0) + p.length > max) { out.push(r); r = p; } else r = r ? r + ' ' + p : p;
      });
      if (r) out.push(r);
    });
    return out.slice(0, 6);
  }
  function giorniA(data) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(data || '');
    if (!m) return null;
    var oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    return Math.round((new Date(+m[1], m[2] - 1, +m[3]) - oggi) / 86400000);
  }

  /* statistiche per nerd: numeri all'italiana (virgola), byte in multipli di 1024 */
  function num(x, dec) { return x.toFixed(dec).replace('.', ','); }
  function gb(b) {
    var x = b / 1073741824;
    return x >= 1000 ? num(x / 1024, 1) + ' TB' : x < 10 ? num(x, 1) + ' GB' : Math.round(x) + ' GB';
  }
  function coppiaGb(nome, v) {
    // "2,7 / 7,6 GB": l'unità una volta sola se è la stessa
    var u = gb(v[0]), t = gb(v[1]), su = u.slice(-2) === t.slice(-2);
    return coppia(nome, (su ? u.slice(0, -3) : u) + ' / ' + t);
  }
  function velocita(b) {
    var u = ['B/s', 'KB/s', 'MB/s', 'GB/s'], i = 0;
    while (b >= 1000 && i < u.length - 1) { b /= 1024; i++; }
    return (i && b < 9.95 ? num(b, 1) : Math.round(b)) + ' ' + u[i];
  }
  function durata(s) {
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? d + ' g ' + h + ' h' : h ? h + ' h ' + m + ' min' : m + ' min';
  }
  var RAMPA = '_.:-=+*#%@', CORE_RIGA = LARGO - 5 - ETICHETTA;
  function righeNerd() {
    var r = [], s = stats, su = function (id) { return W.nerd.indexOf(id) >= 0; };
    if (su('core') && s.core && s.core.length) {
      // un carattere per core, più denso quanto più è occupato
      for (var i = 0; i < s.core.length; i += CORE_RIGA) {
        var pezzo = s.core.slice(i, i + CORE_RIGA).map(function (v) {
          return RAMPA.charAt(v <= 0 ? 0 : Math.min(9, Math.ceil(v / 100 * 9)));
        }).join('');
        r.push({ len: ETICHETTA + pezzo.length + 2, html: esc(pad(i ? '' : 'core', ETICHETTA)) + '[<i>' + esc(pezzo) + '</i>]' });
      }
    }
    if (su('temperatura') && s.temp != null) r.push(coppia('temp', Math.round(s.temp) + '°C'));
    if (su('frequenza') && s.freq) r.push(coppia('freq', num(s.freq / 1000, 2) + ' GHz'));
    if (su('memoria') && s.mem) r.push(coppiaGb('ram', s.mem));
    if (su('memoria') && s.swap) r.push(coppiaGb('swap', s.swap));
    // GPU: la barra con la temperatura in fondo, sotto la sua memoria (se il sistema le dà)
    if (su('gpu')) {
      var tg = s.gputemp != null ? ' ' + Math.round(s.gputemp) + '°C' : '';
      if (s.gpu != null) r.push(barra('gpu', s.gpu, tg, ETICHETTA));
      else if (tg) r.push(coppia('gpu', tg.slice(1)));
      if (s.vram) r.push(coppiaGb('vram', s.vram));
    }
    if (su('rete') && s.rete) r.push(coppia('rete', '↓' + velocita(s.rete[0]) + ' ↑' + velocita(s.rete[1])));
    if (su('disco') && s.disco) r.push(coppiaGb('disco', s.disco));
    if (su('acceso') && s.acceso != null) r.push(coppia('acceso', durata(s.acceso)));
    if (su('processi') && s.processi) r.push(coppia('proc', String(s.processi)));
    if (su('carico') && s.carico) r.push(coppia('carico', s.carico.map(function (x) { return num(x, 2); }).join(' ')));
    return r;
  }

  /* in riproduzione: la posizione avanza da sola tra una lettura e l'altra */
  function minuti(ms) {
    var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    s = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function posizione() {
    if (!M || M.pos == null) return null;
    var p = M.pos + (M.stato === 'play' ? Math.max(0, Date.now() - M.quando) : 0);
    return M.durata ? Math.min(p, M.durata) : p;
  }
  function righeMusica() {
    if (M.permesso) return [riga('manca il permesso:'), riga('Impostazioni di Sistema >'), riga('Privacy e sicurezza >'), riga('Automazione > ASCII Zoo')];
    // ▶ e ❚❚ non sono nel carattere incorporato: caselle di un carattere (FE0E: niente
    // emoji); l'icona occupa sempre due caselle
    var icona = M.stato === 'play' ? '<i><span class="g">▶\ufe0e</span></i> ' : '<i>' + g('❚❚') + '</i>';
    var t = pad(M.titolo || '(senza titolo)', LARGO - 6).replace(/\s+$/, '');
    var r = [{ len: 3 + t.length, html: icona + ' <b>' + esc(t) + '</b>' }];
    if (M.artista) r.push(riga(M.artista));
    var p = posizione();
    if (p != null && M.durata) {
      var tempo = minuti(p) + ' / ' + minuti(M.durata), n = LARGO - 3 - tempo.length - 3;
      var pieni = Math.round(Math.min(1, p / M.durata) * n);
      r.push({ len: n + 3 + tempo.length, html: '[<i>' + ripeti('#', pieni) + '</i>' + ripeti('.', n - pieni) + '] <b>' + esc(tempo) + '</b>' });
    } else if (p != null || M.durata) {
      r.push(riga(p != null ? minuti(p) : minuti(M.durata)));
    }
    return r;
  }

  /* pomodoro: il programma manda l'istante in cui finisce la fase (o il tempo rimasto, se
     è in pausa); qui si conta alla rovescia. Quando cambia fase da solo, "scatti" cresce:
     il riquadro lampeggia qualche secondo e dagli animali parte un'onda. */
  var FASI = { lavoro: 'lavoro', pausa: 'pausa', lunga: 'pausa lunga' }, scattiVisti = null, lampoFino = 0;
  function rimastoPomodoro() { return P.fine != null ? Math.max(0, P.fine - Date.now()) : P.rimasto || 0; }
  function righePomodoro() {
    var resto = rimastoPomodoro(), tempo = minuti(resto + 999), nome = FASI[P.fase];
    var r = [{ len: LARGO - 3, html: '<b>' + esc(nome) + '</b>' + ripeti(' ', LARGO - 3 - nome.length - tempo.length) + '<b>' + esc(tempo) + '</b>' }];
    var n = LARGO - 5, pieni = Math.round(Math.max(0, Math.min(1, 1 - resto / (P.durata || 1))) * n);
    r.push({ len: n + 2, html: '[<i>' + ripeti('#', pieni) + '</i>' + ripeti('.', n - pieni) + ']' });
    if (P.fine == null) r.push({ len: 11, html: '<i>' + g('❚❚') + '</i> in pausa' });
    else if (P.fase === 'lavoro') r.push(riga(P.ogni ? 'pomodoro ' + (P.fatti % P.ogni + 1) + ' di ' + P.ogni : 'pomodoro ' + (P.fatti + 1)));
    else r.push(riga(P.fatti === 1 ? '1 pomodoro fatto' : P.fatti + ' pomodori fatti'));
    return r;
  }
  function onda() {
    // dal riquadro e da qualche animale
    var c = zoo.cell || 11, pre = wbox.querySelector('pre.pomodoro');
    if (pre) {
      var b = pre.getBoundingClientRect();
      zoo.ripple((b.left + b.width / 2) / c, (b.top + b.height / 2) / c, 18, 2.4, 0);
    }
    zoo.creatures.filter(function (k) { return !k.dying; }).slice(0, 8).forEach(function (k, i) {
      setTimeout(function () { zoo.ripple(k.x, k.y, 5 + Math.random() * 4, 1.6, 0); }, i * 120);
    });
  }
  function lampeggia() {
    disegnaWidget();
    if (Date.now() < lampoFino) setTimeout(lampeggia, 250);
  }
  function impostaPomodoro(v) {
    v = asObject(v);
    var ms = function (x) { return typeof x === 'number' && isFinite(x) && x >= 0 ? x : null; };
    if (!v || !FASI[v.fase]) { P = null; disegnaWidget(); return; }
    P = {
      fase: v.fase, fine: ms(v.fine), rimasto: ms(v.rimasto), durata: ms(v.durata),
      fatti: Math.max(0, parseInt(v.fatti, 10) || 0), ogni: Math.max(0, parseInt(v.ogni, 10) || 0)
    };
    var sc = Math.max(0, parseInt(v.scatti, 10) || 0);
    // il primo valore dopo il caricamento non è un cambio di fase: niente lampo
    var scatto = scattiVisti !== null && sc > scattiVisti;
    scattiVisti = sc;
    if (scatto && W.qui) {
      lampoFino = Date.now() + 4000;
      lampeggia();
      if (zoo.running) onda();
    } else disegnaWidget();
  }

  function disegnaWidget() {
    var html = '';
    if (W.nota) html += riquadro('nota', a_capo(W.nota, LARGO - 3).map(function (t) { return riga(t, 'b'); }));
    if (W.conto && W.conto.data) {
      var gg = giorniA(W.conto.data), et = W.conto.etichetta || 'conto alla rovescia';
      var quando = gg === null ? 'data non valida' : gg > 1 ? 'mancano ' + gg + ' giorni' : gg === 1 ? 'manca 1 giorno: domani!' : gg === 0 ? 'è oggi!' : 'passato da ' + -gg + (gg === -1 ? ' giorno' : ' giorni');
      html += riquadro('conto alla rovescia', [riga(et, 'b'), riga(quando, gg !== null && gg >= 0 && gg <= 1 ? 'i' : '')]);
    }
    if (W.qui && P) {
      var lampo = Date.now() < lampoFino && Math.floor(Date.now() / 400) % 2 === 0;
      html += riquadro('pomodoro', righePomodoro(), lampo ? 'pomodoro lampo' : 'pomodoro');
    }
    if (W.statistiche) {
      var r = [];
      if (stats.cpu != null) r.push(barra('cpu', stats.cpu));
      if (stats.ram != null) r.push(barra('ram', stats.ram));
      if (stats.batteria != null) r.push(barra(stats.carica ? 'bat+' : 'bat', stats.batteria));
      if (!r.length) r.push(riga('in attesa dei dati...'));
      html += riquadro('pc', r);
    }
    if (W.nerd.length) {
      var n = righeNerd();
      html += riquadro('sistema', n.length ? n : [riga('in attesa dei dati...')]);
    }
    // niente in riproduzione: il riquadro non c'è
    if (W.musica && M) html += riquadro('in riproduzione', righeMusica());
    wbox.setAttribute('data-angolo', W.angolo);
    wbox.setAttribute('data-dimensione', W.dimensione);
    wbox.setAttribute('data-cornice', W.cornice);
    wbox.setAttribute('data-sfondo', W.sfondo);
    wbox.innerHTML = html;
    wbox.hidden = !html;
  }
  function scelta(v, ammessi, base) { return ammessi.indexOf(v) >= 0 ? v : base; }
  function impostaWidget(v) {
    v = asObject(v);
    W.qui = v.qui !== false;
    W.nota = typeof v.nota === 'string' ? v.nota.slice(0, 200) : '';
    W.conto = v.conto && typeof v.conto === 'object' ? { data: String(v.conto.data || ''), etichetta: String(v.conto.etichetta || '').slice(0, 40) } : null;
    W.statistiche = !!v.statistiche;
    W.nerd = Array.isArray(v.nerd) ? v.nerd.filter(function (x) { return typeof x === 'string'; }) : [];
    W.musica = !!v.musica;
    W.angolo = /^(alto|basso)-(destra|sinistra)$/.test(v.angolo) ? v.angolo : 'basso-destra';
    W.dimensione = scelta(v.dimensione, ['piccoli', 'normali', 'grandi'], 'normali');
    W.cornice = scelta(v.cornice, Object.keys(CORNICI), 'ascii');
    W.sfondo = scelta(v.sfondo, ['trasparente', 'pieno'], 'trasparente');
    disegnaWidget();
  }
  function impostaStats(v) {
    v = asObject(v);
    ['cpu', 'ram', 'batteria'].forEach(function (k) { if (v[k] != null && isFinite(v[k])) stats[k] = +v[k]; });
    if ('carica' in v) stats.carica = !!v.carica;
    // statistiche per nerd: ogni invio le contiene tutte, quelle che mancano non ci sono più
    ['temp', 'freq', 'gpu', 'gputemp', 'acceso', 'processi'].forEach(function (k) { stats[k] = v[k] != null && isFinite(v[k]) ? +v[k] : null; });
    ['core', 'mem', 'swap', 'vram', 'rete', 'disco', 'carico'].forEach(function (k) {
      var ok = Array.isArray(v[k]) && v[k].length && v[k].every(function (x) { return typeof x === 'number' && isFinite(x) && x >= 0; });
      stats[k] = ok ? v[k] : null;
    });
    if (stats.mem && stats.mem.length !== 2) stats.mem = null;
    if (stats.swap && stats.swap.length !== 2) stats.swap = null;
    if (stats.vram && stats.vram.length !== 2) stats.vram = null;
    if (stats.disco && stats.disco.length !== 2) stats.disco = null;
    if (stats.rete && stats.rete.length !== 2) stats.rete = null;
    if (W.statistiche || W.nerd.length) disegnaWidget();
  }
  function impostaMusica(v) {
    v = asObject(v);
    var ms = function (x) { return typeof x === 'number' && isFinite(x) && x >= 0 ? x : null; };
    if (v && v.permesso) M = { permesso: true };
    else if (v && (v.titolo || v.artista)) {
      M = {
        titolo: String(v.titolo || '').slice(0, 200), artista: String(v.artista || '').slice(0, 200),
        stato: v.stato === 'play' ? 'play' : 'pausa', pos: ms(v.pos), durata: ms(v.durata) || null,
        quando: ms(v.quando) || Date.now()
      };
    } else M = null;
    if (W.musica) disegnaWidget();
  }
  var minutoDisegnato = Math.floor(Date.now() / 60000);
  setInterval(function () {
    // quello che suona e il pomodoro ogni secondo; il resto (il conto alla rovescia cambia a
    // mezzanotte) a ogni minuto nuovo, anche se il timer salta qualche giro
    var minuto = Math.floor(Date.now() / 60000);
    if ((zoo.running && ((W.musica && M && M.stato === 'play') || (W.qui && P && P.fine != null))) || minuto !== minutoDisegnato) {
      minutoDisegnato = minuto;
      disegnaWidget();
    }
  }, 1000);
  disegnaWidget();

