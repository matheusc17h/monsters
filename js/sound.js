/**
 * sound.js — áudio 100% sintetizado (WebAudio), zero arquivos.
 *  - ambiente: drone grave filtrado
 *  - open():   "tssst" de lata abrindo (estalo + chiado de gás)
 *  - clink():  gelo tilintando
 * Desligado por padrão. O navegador só libera áudio depois de um toque/clique.
 */
export class Sound {
  constructor(button, { locked = false } = {}) {
    this.btn = button;
    this.on = false;
    this.locked = locked;
    this.ctx = null;
    button.addEventListener('click', () => (this.on ? this.disable() : this.enable()));
    if (locked) {
      // modo gravação: liga no primeiro gesto e não deixa desligar
      const first = () => { this.enable(); window.removeEventListener('pointerdown', first); window.removeEventListener('keydown', first); };
      window.addEventListener('pointerdown', first);
      window.addEventListener('keydown', first);
    }
    this._label();
  }

  _init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.noise = this._noiseBuffer();
    this._ambient();
  }

  _noiseBuffer() {
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _ambient() {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 170; lp.Q.value = 6;
    const g = c.createGain(); g.gain.value = 0.11;
    [55, 55.6, 82.4].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = i === 2 ? 'sine' : 'sawtooth';
      o.frequency.value = f;
      o.connect(lp); o.start();
    });
    // LFO lento no filtro = "respiração"
    const lfo = c.createOscillator(); lfo.frequency.value = 0.08;
    const lg = c.createGain(); lg.gain.value = 70;
    lfo.connect(lg).connect(lp.frequency); lfo.start();
    lp.connect(g).connect(this.master);
  }

  enable() {
    this._init();
    this.ctx.resume();
    this.on = true;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.4);
    this._label();
  }

  disable() {
    if (this.locked || !this.ctx) return;
    this.on = false;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15);
    this._label();
  }

  _label() {
    this.btn.setAttribute('aria-pressed', String(this.on));
    this.btn.querySelector('[data-sound-state]').textContent = this.on ? 'ON' : 'OFF';
  }

  /** Lata abrindo: estalo seco + gás saindo */
  open() {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime;
    // estalo
    const pop = c.createOscillator(); const pg = c.createGain();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(900, t); pop.frequency.exponentialRampToValueAtTime(120, t + 0.05);
    pg.gain.setValueAtTime(0.5, t); pg.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    pop.connect(pg).connect(this.master); pop.start(t); pop.stop(t + 0.08);
    // tssst
    const n = c.createBufferSource(); n.buffer = this.noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(7000, t + 0.02); bp.frequency.exponentialRampToValueAtTime(2200, t + 0.9);
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.32, t + 0.05);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 1);
    n.connect(bp).connect(ng).connect(this.master); n.start(t); n.stop(t + 1.05);
  }

  /** Gelo tilintando */
  clink() {
    if (!this.on) return;
    const c = this.ctx, t = c.currentTime;
    [0, 0.06 + Math.random() * 0.05].forEach((dt, i) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = 2400 + Math.random() * 1600 + i * 500;
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(0.09, t + dt + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.25);
      o.connect(g).connect(this.master); o.start(t + dt); o.stop(t + dt + 0.3);
    });
  }
}
