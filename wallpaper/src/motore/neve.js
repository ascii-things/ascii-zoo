  /* Neve delle feste: dal 1° dicembre al 6 gennaio un po' di neve cade su tutti gli sfondi,
     davanti a tutto ma dietro le parti più luminose degli animali (put la scarta dove c'è già
     qualcosa di più acceso). Non sugli sfondi dove non ha senso: sott'acqua, sotto la pioggia,
     nel paesaggio Inverno e nella scena di esempio neve.js, che hanno la loro. Si spegne dalla finestra
     Impostazioni… ("Neve e feste"), con il resto delle feste (feste.js). */
  var SENZA_NEVE = { meduse: 1, pioggia: 1, inverno: 1, neve: 1 };
  function festeOggi(d) {
    return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
  }
  Zoo.prototype.neveVuole = function () {
    var sp = this.species;
    if (!this.neveOpz || !sp || SENZA_NEVE[sp.base || sp.id] || SENZA_NEVE[sp.id]) return false;
    if (this.neveOpz === 'sempre') return true;
    // la data si guarda una volta al minuto
    var t = Date.now();
    if (!(t < this.neveOra)) { this.neveOra = t + 60000; this.neveOggi = festeOggi(this.adesso()); }
    return this.neveOggi;
  };
  Zoo.prototype.neveFiocco = function (y) {
    var z = this.rnd() < 0.55 ? 0 : 1;
    return { x: this.rnd() * this.cols, y: y, z: z, v: (z ? 2.6 : 1.4) * (0.8 + 0.4 * this.rnd()), f: this.rnd() * TAU };
  };
  Zoo.prototype.neveFeste = function (dt) {
    var vuole = this.neveVuole();
    this.neveA = clamp((this.neveA || 0) + (vuole ? dt * 0.5 : -dt * 0.8), 0, 1);
    if (this.neveA <= 0) { if (this.neveF) this.neveF = null; return; }
    var n = clamp(Math.round(this.cols * this.rows / 85), 15, 600), f = this.neveF, k;
    if (!f || f.n !== n) {
      f = this.neveF = [];
      f.n = n;
      for (k = 0; k < n; k++) f.push(this.neveFiocco(this.rnd() * this.rows));
    }
    var vento = 0.5 * Math.sin(this.t * 0.04) + 0.2 * Math.sin(this.t * 0.17 + 2);
    for (k = 0; k < f.length; k++) {
      var p = f[k];
      p.y += p.v * dt;
      p.x += (vento + 0.4 * Math.sin(this.t * 0.8 + p.f)) * p.v * 0.5 * dt;
      if (p.x < -2) p.x += this.cols + 3; else if (p.x > this.cols + 1) p.x -= this.cols + 3;
      if (p.y >= this.rows) f[k] = this.neveFiocco(-this.rnd() * 2);
    }
  };
  Zoo.prototype.disegnaNeve = function () {
    var f = this.neveF, A = this.neveA;
    if (!f || !(A > 0)) return;
    for (var k = 0; k < f.length; k++) {
      var p = f[k];
      if (p.y >= 0) this.put(Math.floor(p.x), Math.floor(p.y), p.z ? 0.75 : 0.3, 4, A * (p.z ? 0.8 : 0.5));
    }
  };

