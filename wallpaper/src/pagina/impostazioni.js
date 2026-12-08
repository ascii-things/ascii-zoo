  window.zooSetting = function (name, val) {
    if (name === 'widget') { impostaWidget(val); return; }
    if (name === 'foto') { impostaFoto(val); return; }
    if (name === 'oraFinta') { zoo.oraFinta = typeof val === 'string' ? val : ''; return; }
    if (name === 'posto') { zoo.setPosto(val); return; }
    if (name === 'ambiente') { zoo.ambiente = typeof val === 'string' ? val : ''; return; }
    // la sveglia suona: { ora: '07:30', testo: 'riunione', secondi: 60 }
    if (name === 'sveglia') {
      var sv = asObject(val);
      if (sv) zoo.sveglia(sv.ora, typeof sv.testo === 'string' ? sv.testo.slice(0, 40) : '', sv.secondi);
      else zoo.fermaSveglia();
      if (!zoo.running) { zoo.render(); zoo.render(); }
      return;
    }
    if (name === 'puntatore') { zoo.setPuntatoreOn(val === true || val === 'true'); return; }
    // i clic arrivano alla pagina solo nel modo strato di Linux: lì la finestra li riceve anche
    // con "Clic sul desktop" spento, se servono i movimenti del puntatore
    if (name === 'clic') { clicPagina = val === true || val === 'true'; return; }
    if (name === 'margini') {
      // pixel CSS coperti da barre di sistema ai quattro lati: i widget restano fuori
      var mg = asObject(val);
      ['alto', 'destra', 'basso', 'sinistra'].forEach(function (k) {
        var v = Math.max(0, Math.min(400, +mg[k] || 0));
        wbox.style.setProperty('--m-' + k, v + 'px');
      });
      return;
    }
    if (name === 'statistiche') { impostaStats(val); return; }
    if (name === 'musica') { impostaMusica(val); return; }
    if (name === 'pomodoro') { impostaPomodoro(val); return; }
    if (name === 'orologio') { zoo.setClock(val === true || val === 'true'); return; }
    if (name === 'orologioAspetto') { zoo.setClockStyle(asObject(val)); return; }
    if (name === 'tema') { setTema(val); return; }
    if (name === 'fps') { zoo.setFps(val); return; }
    if (name === 'vsync') { zoo.vsync = val === true || val === 'true'; return; }
    // neve delle feste: true (dal 1° dicembre al 6 gennaio), false, 'sempre' (per le prove)
    if (name === 'neve') { zoo.neveOpz = val === 'sempre' ? 'sempre' : val === true || val === 'true'; return; }
    if (name === 'nomi') { zoo.setNames(asObject(val)); return; }
    if (name === 'rotazione') {
      var r = asObject(val);
      rotSec = Math.min(86400, Math.max(10, parseInt(r.secondi, 10) || 120));
      rotList = (Array.isArray(r.specie) ? r.specie : ALL).filter(known);
      if (!rotList.length) rotList = ALL.slice();
      return;
    }
    if (name === 'animale') pref = parseInt(val, 10) || 0;
    else if (name === 'koiInCarica') koiAC = val === true || val === 'true';
    else if (name === 'inCarica') { caricaDalProgramma = true; charging = val === true || val === 'true'; } // dal programma Rust
    else return;
    applyChoice();
  };
  /* Nel browser e in Lively: la batteria del browser. Su un PC senza batteria Chrome dice
     "in carica, piena, per sempre" (charging, level 1, dischargingTime Infinity), come un
     portatile carico e attaccato: lo si crede in carica solo dopo averlo visto scendere sotto
     il 100% o staccato, se no su un PC fisso resterebbero le koi per sempre. */
  if (navigator.getBattery) {
    navigator.getBattery().then(function (b) {
      var vera = false;
      function leggi() {
        if (caricaDalProgramma) return;
        if (!b.charging || b.level < 1 || b.dischargingTime !== Infinity) vera = true;
        charging = vera && b.charging;
        applyChoice();
      }
      leggi();
      b.addEventListener('chargingchange', leggi);
      b.addEventListener('levelchange', leggi);
    }).catch(function () { /* nessuna info batteria: si va avanti normalmente */ });
  }

