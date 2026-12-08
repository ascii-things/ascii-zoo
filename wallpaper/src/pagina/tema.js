  /* Tema: scuro (di serie), chiaro oppure auto, che segue il sistema (prefers-color-scheme)
     anche quando cambia. Lo sceglie il programma con zooSetting('tema', 'scuro'|'chiaro'|'auto'),
     nel browser index.html?tema=chiaro e in Lively la tendina "Tema". */
  var tema = 'scuro', luce = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function applicaTema() {
    var chiaro = tema === 'chiaro' || (tema === 'auto' && !!luce && luce.matches);
    root.setAttribute('data-tema', chiaro ? 'chiaro' : 'scuro');
    zoo.setTema(chiaro);
    if (zoo.species) root.style.setProperty('--accent', zoo.colore(zoo.species.cd));
  }
  function setTema(v) {
    v = String(v).toLowerCase();
    tema = v === 'chiaro' || v === 'light' ? 'chiaro' : v === 'auto' || v === 'sistema' ? 'auto' : 'scuro';
    applicaTema();
  }
  if (luce) {
    var cambiaLuce = function () { if (tema === 'auto') applicaTema(); };
    if (luce.addEventListener) luce.addEventListener('change', cambiaLuce);
    else if (luce.addListener) luce.addListener(cambiaLuce);
  }
  var qt = /[?&]tema=([^&#]*)/.exec(location.search);
  if (qt) setTema(decodeURIComponent(qt[1]));

