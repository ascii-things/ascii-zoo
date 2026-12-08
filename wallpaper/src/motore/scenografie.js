  /* ------------------------------------------------------------------ */
  /* Scenografie: lo sfondo di ogni specie. Hanno uno stato proprio      */
  /* (rifatto se cambia la griglia), possono offrire posti dove posarsi  */
  /* (fiori, canne, nidi, sassi) e ostacoli da aggirare (sassi).         */
  /* I colori della scena seguono quelli della specie: C = c0 + sc0.     */
  /* ------------------------------------------------------------------ */

  function byId(id) {
    for (var i = 0; i < SPECIES.length; i++) if (SPECIES[i].id === id) return SPECIES[i];
    return null;
  }
  // un punto libero: lontano dall'orologio e dagli altri oggetti della lista
  function place(w, r, list, gap) {
    var x = 0, y = 0;
    for (var t = 0; t < 40; t++) {
      x = r + w.rnd() * Math.max(1, w.cols - 2 * r);
      y = r + w.rnd() * Math.max(1, w.rows - 2 * r);
      if (w.clock && w.boxDist(x, y).d < r + 3) continue;
      var ok = true;
      for (var k = 0; k < list.length && ok; k++) {
        var o = list[k], dx = o.x - x, dy = o.y - y, m = o.r + r + gap;
        if (dx * dx + dy * dy < m * m) ok = false;
      }
      if (ok) break;
    }
    return { x: x, y: y };
  }
  // celle fisse: i, j, v, colore (relativo alla scena), alfa
  function drawCells(w, cells, C, A) {
    for (var k = 0; k < cells.length; k += 5) w.put(cells[k], cells[k + 1], cells[k + 2], C + cells[k + 3], A * cells[k + 4]);
  }
  // sasso irregolare, illuminato da in alto a sinistra
  function rockCells(w, o, cells, dark, light, moss) {
    var R = o.r * 1.3, i0 = Math.floor(o.x - R), i1 = Math.ceil(o.x + R), j0 = Math.floor(o.y - R), j1 = Math.ceil(o.y + R);
    for (var j = j0; j <= j1; j++) {
      for (var i = i0; i <= i1; i++) {
        var dx = i + 0.5 - o.x, dy = j + 0.5 - o.y, dd = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx);
        var rr = o.r * (1 + 0.16 * Math.sin(3 * a + o.p1) + 0.09 * Math.sin(5 * a + o.p2));
        var d = dd / rr;
        if (d >= 1) continue;
        var lit = dd > 0.01 ? (-dx - dy) / (dd * 1.4142) : 0;
        var col = lit * Math.sqrt(d) > 0.18 ? light : dark;
        if (moss >= 0 && o.moss && dy > 0.2 * o.r && hash2(i * 3, j * 7) < 0.5) col = moss;
        cells.push(i, j, 0.42 + 0.3 * (1 - d * d) + 0.12 * lit, col, 0.9);
      }
    }
  }
  // molla per ciò che ondeggia (fiori, canne): torna verso `rest`
  function spring(o, key, vkey, rest, k, damp, dt) {
    o[vkey] += (-k * (o[key] - rest) - damp * o[vkey]) * dt;
    o[key] += o[vkey] * dt;
  }

  var SCENES = {};

