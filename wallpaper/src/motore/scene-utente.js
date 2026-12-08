  /* ------------------------------------------------------------------ */
  /* File dell'utente. L'app mette in window.ZOO_SCENE i file .js della   */
  /* cartella "scene" (vedi app/src/scene.rs). Due tipi:                  */
  /*  - una scena senza animali, che chiama scena({ colori, init, ... }); */
  /*  - un animale, scritto come quelli qui sopra (tra le righe "====",   */
  /*    che l'app copia in scene/di-serie): SPECIES.push({...}) e, se ha  */
  /*    uno sfondo, SCENES.x = {...}.                                     */
  /* L'id è il nome del file: un file con l'id di uno sfondo di serie lo  */
  /* sostituisce, gli altri sono voci in più del menu dopo i paesaggi.    */
  /* Nel browser e nelle estensioni la lista è vuota.                     */
  /* ------------------------------------------------------------------ */
  // sp.base: l'animale di serie da cui viene (il motore ne guarda alcuni per nome)
  SPECIES.forEach(function (sp) { sp.base = sp.id; });
  (function () {
    var lista = global.ZOO_SCENE;
    if (!lista || !lista.length) return;
    // una funzione del file che va in errore smette di essere chiamata (e non
    // nascono più animali di quel tipo), invece di fermare tutto lo sfondo
    function protetta(sp, fn, vuoto) {
      if (typeof fn !== 'function') return fn;
      return function () {
        if (sp.rotta) return vuoto;
        try { return fn.apply(this, arguments); }
        catch (e) {
          sp.rotta = true; sp.min = sp.max = 0; sp.dens = 1e9;
          if (global.console) console.error('ASCII Zoo, file "' + sp.id + '.js":', e);
          return vuoto;
        }
      };
    }
    // init deve restituire lo stato: un oggetto anche se non lo fa (o va in errore)
    function conStato(init) {
      if (typeof init !== 'function') return init;
      return function (w) { return init.call(this, w) || {}; };
    }
    function proteggi(sp, o) {
      for (var k in o) {
        if (typeof o[k] !== 'function') continue;
        o[k] = protetta(sp, o[k], k === 'obstacles' ? [] : undefined);
        if (k === 'init') o[k] = conStato(o[k]);
      }
    }
    // quello che un file può usare: le funzioni comuni del motore (i nomi sono in scene.rs)
    function api(voce, preso) {
      return {
        scena: function (d) { if (!preso.scena && d && typeof d === 'object') preso.scena = d; },
        SPECIES: { push: function (d) { if (!preso.specie && d && typeof d === 'object') preso.specie = d; } },
        SCENES: preso.sfondi,
        byId: byId, TAU: TAU, FLOW: FLOW, clamp: clamp, lerp: lerp, angDiff: angDiff, hash2: hash2,
        steer: steer, segD: segD, segT: segT, advance: advance, goTo: goTo, defaultPoke: defaultPoke,
        place: place, drawCells: drawCells, celle: drawCells, rockCells: rockCells, spring: spring,
        rumore: rumore, frattale: frattale
      };
    }
    var usati = {};
    for (var n = 0; n < lista.length; n++) {
      var voce = lista[n], preso = { sfondi: {} };
      if (!voce || usati[voce.id]) continue;
      try {
        // senza f il file non si è nemmeno letto (errore di sintassi, nella console)
        if (typeof voce.f !== 'function') throw new Error('il file non si legge');
        voce.f(api(voce, preso));
      } catch (e) {
        preso = { sfondi: {} };
        if (global.console) console.error('ASCII Zoo, file "' + voce.id + '.js":', e);
      }
      var sp = preso.specie || (preso.scena ? daScena(preso.scena) : null);
      // un file che non va: un animale di serie resta com'è, se no una voce vuota
      // (il menu dell'app conta i file: le voci dopo devono restare al loro posto)
      if (!sp) { if (byId(voce.id)) continue; sp = daScena({}); }
      var sfondo = null;
      for (var k in preso.sfondi) { if (preso.sfondi[k] && typeof preso.sfondi[k] === 'object') { sfondo = preso.sfondi[k]; break; } }
      if (!Array.isArray(sp.pal) || !sp.pal.every(function (c) { return COLORE.test(c); })) sp.pal = ['#aab3c5'];
      if (!COLORE.test(sp.dot)) sp.dot = sp.pal[0];
      if (sfondo && (!Array.isArray(sfondo.pal) || !sfondo.pal.every(function (c) { return COLORE.test(c); }))) sfondo.pal = [];
      // copia di un animale di serie (con un altro nome): si comporta come lui
      var vecchio = byId(sp.id);
      sp.base = vecchio && !vecchio.utente ? vecchio.base : voce.id;
      sp.id = voce.id;
      sp.label = String(voce.nome || voce.id);
      sp.utente = true;
      proteggi(sp, sp);
      if (sfondo) proteggi(sp, sfondo);
      usati[voce.id] = true;
      // lo stesso id di un animale di serie: prende il suo posto
      var i = SPECIES.indexOf(byId(voce.id));
      if (i >= 0) { SPECIES[i] = sp; delete SCENES[voce.id]; }
      else SPECIES.push(sp);
      if (sfondo) SCENES[voce.id] = sfondo;
    }
  })();

