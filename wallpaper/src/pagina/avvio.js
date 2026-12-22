  // dentro il programma lo sfondo non riceve tasti; la foto la salva lui
  var nelProgramma = location.protocol === 'zoo:' || location.hostname === 'zoo.localhost';
  if (!nelProgramma) {
    document.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'p' || e.key === 'P') scaricaFoto();
    });
  }

  /* L'orologio: lo spegne il programma con zooSetting('orologio', false) (l'aspetto con
     zooSetting('orologioAspetto', {...})), nel browser index.html?orologio=0 e in Lively la
     casella "Orologio"
     (LivelyProperties.json; Lively chiama livelyPropertyListener). */
  var qo = /[?&]orologio=([^&#]*)/.exec(location.search);
  if (qo) zoo.setClock(!/^(0|no|off|false)$/i.test(qo[1]));
  // l'aspetto: ?orologio-stile=pixel&orologio-dimensione=grande&orologio-posizione=alto
  // &orologio-colore=ambra&orologio-data=0, e un altro fuso: &orologio-fuso=Asia/Tokyo&orologio-citta=Tokyo
  var aspetto = {};
  ['stile', 'dimensione', 'posizione', 'colore', 'data', 'fuso', 'citta'].forEach(function (k) {
    var m = new RegExp('[?&]orologio-' + k + '=([^&#]*)').exec(location.search);
    if (m) aspetto[k] = k === 'data' ? !/^(0|no|off|false)$/i.test(m[1]) : k === 'fuso' || k === 'citta' ? decodeURIComponent(m[1]) : decodeURIComponent(m[1]).toLowerCase();
  });
  zoo.setClockStyle(aspetto);
  // Giorno e notte a un'altra ora: index.html?ora=06:30, oppure ?ora=veloce (un giorno ogni 2 minuti)
  var qora = /[?&]ora=([0-9:]+|veloce)/.exec(location.search);
  if (qora) zoo.oraFinta = qora[1];
  // e in un altro posto: index.html?posto=-33.9,151.2 (latitudine, longitudine)
  var qposto = /[?&]posto=(-?[0-9.]+),(-?[0-9.]+)/.exec(location.search);
  if (qposto) zoo.setPosto([+qposto[1], +qposto[2]]);
  // e in un altro ambiente: index.html?ambiente=mare (colline, montagna, pianura, mare, deserto, paese)
  var qamb = /[?&]ambiente=([a-z]+)/.exec(location.search);
  if (qamb) zoo.ambiente = qamb[1];
  // la sveglia che suona, per le prove: index.html?sveglia=1
  if (/[?&]sveglia=1/.test(location.search)) setTimeout(function () { zoo.sveglia('07:30', 'riunione', 60); }, 1000);
  // un altro giorno, per provare le feste: index.html?data=2026-12-24T20:00
  var qdata = /[?&]data=(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?)/.exec(location.search);
  if (qdata && !isNaN(new Date(qdata[1]))) { zoo.scarto = new Date(qdata[1]) - Date.now(); zoo.clockStr = ''; zoo.neveOra = 0; }
  // la neve e le feste: index.html?neve=0 le spegne, ?neve=sempre fa nevicare anche fuori stagione
  var qn = /[?&]neve=([^&#]*)/.exec(location.search);
  if (qn) zoo.neveOpz = /^sempre$/i.test(qn[1]) ? 'sempre' : !/^(0|no|off|false)$/i.test(qn[1]);
  window.livelyPropertyListener = function (name, val) {
    if (name === 'orologio') zoo.setClock(val === true || val === 'true');
    // le tendine dell'orologio, nell'ordine delle voci di LivelyProperties.json
    var tendine = {
      orologioStile: ['stile', ['segmenti', 'sottile', 'grassetto', 'pixel']],
      orologioDimensione: ['dimensione', ['piccolo', 'medio', 'grande']],
      orologioPosizione: ['posizione', ['centro', 'alto', 'basso']],
      orologioColore: ['colore', ['bianco', 'animale', 'ambra', 'verde', 'azzurro']]
    };
    if (tendine[name]) { var t = {}; t[tendine[name][0]] = tendine[name][1][+val] || val; zoo.setClockStyle(t); }
    if (name === 'orologioData') zoo.setClockStyle({ data: val === true || val === 'true' });
    if (name === 'neve') zoo.neveOpz = val === true || val === 'true';
    // le tendine di Lively passano la posizione della voce scelta
    if (name === 'tema') setTema(['scuro', 'chiaro', 'auto'][+val] || val);
  };
  if (/[?&]widget=demo/.test(location.search)) {
    var tra = new Date(Date.now() + 12 * 86400000), q = function (k) { var m = new RegExp('[?&]' + k + '=([\\w-]+)').exec(location.search); return m && m[1]; };
    impostaWidget({
      nota: 'comprare il mangime per KARPISA', conto: { etichetta: 'esame di analisi', data: tra.toISOString().slice(0, 10) }, statistiche: true,
      nerd: ['core', 'temperatura', 'frequenza', 'memoria', 'gpu', 'rete', 'disco', 'acceso', 'processi', 'carico'], musica: true,
      angolo: q('angolo'), dimensione: q('dimensione'), cornice: q('cornice'), sfondo: q('sfondo')
    });
    var finte = function (cpu) {
      var c = [3, 0, 41, 12, 88, 7, 0, 23].map(function (x) { return Math.min(100, Math.round(x * (0.6 + Math.random() * 0.8))); });
      return {
        cpu: cpu, ram: 55 + Math.random() * 5, batteria: 83, carica: true, core: c, temp: 52 + Math.random() * 6, freq: 3100 + Math.random() * 400,
        mem: [9.1 * 1073741824, 15.5 * 1073741824], swap: [0.2 * 1073741824, 2 * 1073741824],
        gpu: 17 + Math.random() * 25, vram: [2.3 * 1073741824, 8 * 1073741824], gputemp: 58 + Math.random() * 4, rete: [1.2 * 1048576 * Math.random(), 34000],
        disco: [212 * 1073741824, 476 * 1073741824], acceso: 3 * 86400 + 4 * 3600 + 720, processi: 312, carico: [0.52, 0.61, 0.7]
      };
    };
    setInterval(function () { impostaStats(finte(8 + Math.random() * 30)); }, 2000);
    impostaPomodoro({ fase: 'lavoro', fine: Date.now() + 23 * 60000 + 41000, durata: 25 * 60000, fatti: 1, ogni: 4, scatti: 0 });
    // &pomodoro=scatto: dopo 3 secondi finisce il lavoro e comincia la pausa (lampo e onda)
    if (q('pomodoro') === 'scatto') setTimeout(function () { impostaPomodoro({ fase: 'pausa', fine: Date.now() + 5 * 60000, durata: 5 * 60000, fatti: 2, ogni: 4, scatti: 1 }); }, 3000);
    if (q('pomodoro') === 'pausa') impostaPomodoro({ fase: 'lavoro', rimasto: 12 * 60000 + 5000, durata: 25 * 60000, fatti: 1, ogni: 4, scatti: 0 });
    impostaMusica({ titolo: 'Ninna nanna per carpe', artista: 'KARPISA e i Ninfei', stato: q('musica') === 'pausa' ? 'pausa' : 'play', pos: 83000, durata: 225000, quando: Date.now() });
    impostaStats(finte(18));
  }

  // nel programma: le impostazioni di questo schermo, messe prima della pagina
  // (shared::script_iniziale), valgono già dal primo fotogramma
  if (typeof window.ZOO_INIZIO === 'function') {
    try { window.ZOO_INIZIO(); } catch (e) { /* arrivano comunque a pagina caricata */ }
  }
  // il primo sfondo c'è già al primo fotogramma, senza la dissolvenza dei cambi
  zoo.subito();
  Zoo.TEMPI.start = Math.round(performance.now());
  zoo.start();
  window.asciiZoo = zoo;
  if (wallpaper) return;

