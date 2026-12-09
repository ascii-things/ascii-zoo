  // fotogrammi al secondo dello sfondo (dal menu dell'app): 15-60. Nel browser, senza
  // limite, non cambia niente
  Zoo.prototype.setFps = function (n) {
    n = parseInt(n, 10);
    // nel menu 30, 20 o 15; meno solo per le misure (linux/prestazioni.sh)
    if (this.fps && n >= 2 && n <= 60) this.fps = n;
  };

  // senza limite di fotogrammi (la pagina nel browser): requestAnimationFrame
  Zoo.prototype._tick = function (now) {
    if (!this.running) return;
    global.requestAnimationFrame(this._tick);
    var dt = this.last ? (now - this.last) / 1000 : 0.016;
    this.last = now;
    this.step(Math.min(dt, 0.05) * this.speed);
    this.render();
  };

  // Con un limite (lo sfondo, 30 al secondo) i fotogrammi li scandisce un timer:
  // requestAnimationFrame sveglierebbe la pagina a ogni aggiornamento dello schermo, e su
  // Windows e macOS, con lo sfondo dietro le icone, il browser potrebbe crederlo nascosto e
  // fermarlo. Le scadenze stanno su una griglia fissa (la precedente + 1/fps), non "1/fps
  // dopo la fine di questo fotogramma": il timer arriva sempre un po' in ritardo (in
  // WebKitGTK ~3 ms) e contando dalla fine il ritardo si sommava: 36 ms invece di 33, cioè
  // 27,8 fotogrammi al secondo che con lo schermo a 60 Hz cadevano ora ogni 2, ora ogni 3
  // aggiornamenti dello schermo (un piccolo scatto 4 volte al secondo).
  // Con zooSetting('vsync', true) (l'app su Linux) i fotogrammi si fanno invece sui callback
  // di requestAnimationFrame, uno ogni tanti (a 60 Hz e 30 al secondo: uno sì e uno no), e
  // cadono sempre alla stessa distanza; se i callback non arrivano, un timer di riserva fa
  // andare avanti lo sfondo.
  Zoo.prototype._loop = function () {
    if (this._timer) { global.clearTimeout(this._timer); this._timer = 0; }
    if (this._raf) { global.cancelAnimationFrame(this._raf); this._raf = 0; }
    if (!this.running) return;
    var now = global.performance.now(), period = 1000 / this.fps;
    // con l'aggancio allo schermo: non è ancora ora (4 ms di margine, meno di mezzo aggiornamento)
    if (this.vsync && this.last && now - this.last < period - 4) { this._prossimo(period); return; }
    if (this.last && now - this.last > 250 && global.zooNota) global.zooNota('fotogramma dopo ' + Math.round(now - this.last) + ' ms' + (global.document && global.document.hidden ? ' (pagina nascosta)' : ''));
    var dt = this.last ? (now - this.last) / 1000 : 1 / this.fps;
    this.last = now;
    this.step(Math.min(dt, 0.05) * this.speed);
    this.render();
    this._prossimo(period);
  };

  Zoo.prototype._prossimo = function (period) {
    if (this.vsync && global.requestAnimationFrame) {
      this._raf = global.requestAnimationFrame(this._loop);
      this._timer = global.setTimeout(this._loop, period * 2); // riserva
      return;
    }
    var ora = global.performance.now(), next = (this._next || ora) + period;
    // in ritardo di più di un fotogramma (pagina ferma, PC occupato): si riparte da adesso
    if (next < ora - period) next = ora + period;
    this._next = next;
    var wait = next - ora;
    this._timer = global.setTimeout(this._loop, wait > 1 ? wait : 1);
  };

  Zoo.prototype.start = function () {
    if (this.running) return;
    if (global.zooNota) global.zooNota('start');
    this.running = true;
    this.ridisegna(); // in pausa il browser può aver perso un pezzo del canvas
    this.last = 0;
    this._next = 0;
    if (this.fps) this._timer = global.setTimeout(this._loop, 0);
    else global.requestAnimationFrame(this._tick);
  };

  Zoo.prototype.stop = function () {
    if (this.running && global.zooNota) global.zooNota('stop');
    this.running = false;
    if (this._timer) { global.clearTimeout(this._timer); this._timer = 0; }
    if (this._raf) { global.cancelAnimationFrame(this._raf); this._raf = 0; }
  };

