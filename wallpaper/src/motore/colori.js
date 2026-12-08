  // quanto in alto, rispetto alla taglia, va il nome dell'animale
  var NAME_UP = { farfalle: 0.62, meduse: 0.55, libellule: 0.75, koi: 0.45, rane: 0.45, aironi: 0.8, granchi: 0.5,
                  cavalli: 0.6, anatre: 0.45, gatti: 0.55, topi: 0.6, uccellini: 0.75, api: 0.8, cani: 0.5 };

  Object.keys(SCENES).forEach(function (id) {
    var sp = byId(id), sc = SCENES[id];
    sp.sc0 = sp.pal.length; // i colori della scena vengono dopo quelli dell'animale
    sp.pal = sp.pal.concat(sc.pal);
    ['init', 'tick', 'under', 'over', 'spots', 'kick', 'obstacles', 'visita'].forEach(function (k) { if (sc[k]) sp[k] = sc[k]; });
    // gli animali di un'altra specie che la scena disegna (i colori servono nell'atlante)
    if (Array.isArray(sc.ospiti)) sp.ospiti = sc.ospiti.filter(function (id) { return !!byId(id); });
    // colori della scena sempre con la "o" (i buchi del formaggio): dopo quelli dell'animale
    if (Array.isArray(sc.tondi)) sp.tondi = (sp.tondi || []).concat(sc.tondi.map(function (k) { return sp.sc0 + k; }));
  });
  SPECIES.forEach(function (sp) { sp.nameUp = NAME_UP[sp.base] || 0.5; });

  SPECIES.forEach(function (sp) {
    sp.c0 = PALETTE.length;
    Array.prototype.push.apply(PALETTE, sp.pal);
    sp.cd = PALETTE.length; // il colore del pallino: i due punti dell'orologio
    PALETTE.push(sp.dot);
  });

  // colori con un carattere fisso: 1 = sempre 'o' (cibo), 2 = 'o' piccola o 'O' grande (bolle),
  // 3 = '*' o, se tenue, '.' (fiocchi di neve)
  var GLYPH = new Uint8Array(PALETTE.length);
  GLYPH[1] = 1;
  GLYPH[4] = 3;
  GLYPH[byId('meduse').c0 + byId('meduse').sc0] = 2;
  SPECIES.forEach(function (sp) {
    if (Array.isArray(sp.tondi)) sp.tondi.forEach(function (k) { if (k >= 0 && k < sp.pal.length) GLYPH[sp.c0 + k] = 1; });
    if (Array.isArray(sp.fiocchi)) sp.fiocchi.forEach(function (k) { if (k >= 0 && k < sp.pal.length) GLYPH[sp.c0 + k] = 3; });
  });

  /* ------------------------------------------------------------------ */

  function hexRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // i colori del bagliore un po' più saturi, come il vecchio filtro CSS saturate(1.2)
  function satura(c) {
    var k = 1.2, r = c[0], g = c[1], b = c[2];
    return [
      clamp(Math.round((0.213 + 0.787 * k) * r + (0.715 - 0.715 * k) * g + (0.072 - 0.072 * k) * b), 0, 255),
      clamp(Math.round((0.213 - 0.213 * k) * r + (0.715 + 0.285 * k) * g + (0.072 - 0.072 * k) * b), 0, 255),
      clamp(Math.round((0.213 - 0.213 * k) * r + (0.715 - 0.715 * k) * g + (0.072 + 0.928 * k) * b), 0, 255)
    ];
  }
  function rgbHex(c) {
    return '#' + c.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }

  /* Tema chiaro: inchiostro su carta. Non è un'inversione: ogni colore tiene la sua tinta
   * (in OKLCH) e diventa scuro quanto era chiaro sul nero, così quello che spiccava sul
   * fondo scuro (corpi, cifre) spicca sulla carta e quello che era tenue (scenografia,
   * segmenti spenti, acqua) resta vicino al fondo. I colori molto saturi (arancio, rosso,
   * giallo) non scendono sotto una certa luce: restano riconoscibili invece di diventare
   * fango. Vale per tutti i colori della tavolozza, quindi anche per le specie future. */
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function delin(c) { return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055); }
  function toOklab(rgb) {
    var r = lin(rgb[0]), g = lin(rgb[1]), b = lin(rgb[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  // da OKLab a sRGB 0..1, senza tagliare: fuori da 0..1 vuol dire fuori gamut
  function fromOklab(L, a, b) {
    var l = L + 0.3963377774 * a + 0.2158037573 * b;
    var m = L - 0.1055613458 * a - 0.0638541728 * b;
    var s = L - 0.0894841775 * a - 1.2914855480 * b;
    l = l * l * l; m = m * m * m; s = s * s * s;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  var CARTA_L = 0.95, NOTTE_L = 0.15; // luce (OKLab) dei due fondi
  function inChiaro(rgb) {
    var o = toOklab(rgb), L = o[0], C = Math.sqrt(o[1] * o[1] + o[2] * o[2]), h = Math.atan2(o[2], o[1]);
    var Ls = CARTA_L - 0.9 * Math.max(0, L - NOTTE_L); // lo stesso stacco dal fondo, verso lo scuro
    var t = clamp((C - 0.03) / 0.12, 0, 1);             // quanto è colorato
    L = Math.max(Ls, lerp(0.24, Math.min(L, 0.68), t));
    // i bianchi appena tinti diventano inchiostro della loro tinta (blu, seppia…), non grigio
    C = C > 0.008 ? Math.max(C * 1.12, 0.045) : C;
    var c = fromOklab(L, 0, 0);
    // fuori gamut: si toglie saturazione, la tinta resta
    for (var k = 0; k < 30; k++) {
      var d = fromOklab(L, C * Math.cos(h), C * Math.sin(h));
      if (d[0] >= 0 && d[0] <= 1 && d[1] >= 0 && d[1] <= 1 && d[2] >= 0 && d[2] <= 1) { c = d; break; }
      C *= 0.9;
    }
    return c.map(function (v) { return Math.round(clamp(delin(clamp(v, 0, 1)), 0, 255)); });
  }
  // i colori del tema che non stanno nella tavolozza: data sotto l'orologio, nome dell'animale
  var TEMI = {
    scuro: { dataFondo: 'rgba(170, 179, 197, 0.07)', dataTesto: 'rgba(200, 205, 218, 0.82)', nome: '#ffd447' },
    chiaro: { dataFondo: 'rgba(70, 60, 50, 0.07)', dataTesto: 'rgba(52, 48, 60, 0.85)', nome: '#b0461c' }
  };

