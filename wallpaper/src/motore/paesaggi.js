  /* ------------------------------------------------------------------ */
  /* Paesaggi: sfondi senza animali, gli stessi dello screensaver         */
  /* (dreams/), nel menu "Sfondo > Paesaggi" dopo gli animali. Sono       */
  /* scritti come le scene dell'utente, scena({ colori, init, tick,       */
  /* disegna }), così l'app li copia in scene/di-serie (tra le righe      */
  /* "====") e si possono cambiare come gli animali; id e nome qui        */
  /* servono solo alla pagina (per un file contano il nome del file e la  */
  /* riga "// nome:").                                                    */
  /* ------------------------------------------------------------------ */
  var COLORE = /^#[0-9a-f]{6}$/i;
  function niente() {}
  // una scena senza animali, da scena({...}): un animale che non nasce mai
  function daScena(def) {
    var pal = (Array.isArray(def.colori) ? def.colori : []).filter(function (c) { return COLORE.test(c); }).slice(0, 16);
    if (!pal.length) pal = ['#aab3c5'];
    var sp = {
      dot: COLORE.test(def.puntino) ? def.puntino : pal[0], pal: pal,
      dens: 1e9, min: 0, max: 0, smin: 4, smax: 8, off: 0, rad: 1,
      spawn: niente, update: niente, shape: niente, paesaggio: true,
      init: def.init, tick: def.tick, under: def.disegna || niente
    };
    if (typeof def.sopra === 'function') sp.over = def.sopra;
    // colori con un carattere fisso: tondi = sempre 'o', fiocchi = '*' (o '.' se tenui)
    if (Array.isArray(def.tondi)) sp.tondi = def.tondi.slice(0, 16);
    if (Array.isArray(def.fiocchi)) sp.fiocchi = def.fiocchi.slice(0, 16);
    if (typeof def.clicTesto === 'string') sp.clicTesto = def.clicTesto.slice(0, 60);
    // altre funzioni della scena (es. una che crea una goccia): si chiamano con this.nome()
    for (var k in def) {
      if (typeof def[k] === 'function' && !(k in sp) && k !== 'disegna' && k !== 'sopra') sp[k] = def[k];
    }
    return sp;
  }
  function scena(def) {
    var sp = daScena(def);
    sp.id = def.id;
    sp.label = def.nome;
    SPECIES.push(sp);
  }

