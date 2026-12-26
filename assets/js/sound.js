// All sound is made here in code: no sound files.
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]; // always a friendly chord

export class Sound {
  constructor(on) { this.on = on; this.note = 0; }

  /** Browsers allow sound only after a tap. */
  wake() {
    if (!this.on) return;
    if (!this.ctx) this.#make();
    if (this.ctx.state !== 'running') this.ctx.resume();
  }

  set(on) {
    this.on = on;
    if (on) this.wake();
    if (this.ctx) this.main.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }

  sleep() { this.ctx?.suspend(); }

  #make() {
    const ctx = this.ctx = new (window.AudioContext ?? window.webkitAudioContext)();
    this.main = ctx.createGain(); this.main.gain.value = 0.8;
    const soft = ctx.createDynamicsCompressor();
    this.main.connect(soft).connect(ctx.destination);
    // A short room, so that the bells ring in a yard and not in a box.
    const room = ctx.createConvolver(), len = ctx.sampleRate * 1.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    room.buffer = ir;
    this.room = ctx.createGain(); this.room.gain.value = 0.22;
    this.room.connect(room).connect(this.main);

    const n = ctx.sampleRate * 3, white = ctx.createBuffer(1, n, ctx.sampleRate), w = white.getChannelData(0);
    for (let i = 0; i < n; i++) w[i] = Math.random() * 2 - 1;
    const loop = (...filters) => {
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = white; src.loop = true; gain.gain.value = 0;
      let last = src;
      for (const [type, f, q] of filters) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; last.connect(b); last = b; }
      last.connect(gain).connect(this.main);
      src.start(0, Math.random() * 2);
      return { gain: gain.gain, filter: last, src };
    };
    this.loops = {
      water: loop(['highpass', 500, 0.3], ['lowpass', 5200, 0.4]),
      splash: loop(['bandpass', 900, 0.8]),
      foam: loop(['highpass', 3200, 0.5], ['lowpass', 8000, 0.5]),
      brush: loop(['bandpass', 2300, 0.9]),
      cloth: loop(['bandpass', 760, 0.7]),
    };
    this.#bird();
  }

  /** Every frame: which tool works now, and how fast the hand moves (0 to 1). */
  work(tool, speed) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, L = this.loops, to = (l, v, s = 0.05) => l.gain.setTargetAtTime(v, t, s), wave = 0.5 + 0.5 * Math.sin(t * 26);
    to(L.water, tool === 'water' ? 0.16 : 0, 0.07);
    to(L.splash, tool === 'water' ? 0.1 + 0.05 * Math.sin(t * 9) : 0, 0.07);
    to(L.foam, tool === 'foam' ? 0.075 : 0, 0.08);
    to(L.brush, tool === 'brush' ? speed * (0.1 + 0.3 * wave) : 0, 0.02);
    to(L.cloth, tool === 'cloth' ? speed * 0.4 : 0, 0.05);
    L.brush.filter.frequency.setTargetAtTime(1700 + speed * 1500, t, 0.05);
    L.cloth.filter.frequency.setTargetAtTime(600 + speed * 700, t, 0.05);
  }

  #bell(f, when, loud, long) {
    const { ctx } = this;
    for (const [k, a, d] of [[1, 1, 1], [2.01, 0.35, 0.6], [3.98, 0.16, 0.3]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * k;
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(loud * a, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + long * d);
      o.connect(g); g.connect(this.main); g.connect(this.room);
      o.start(when); o.stop(when + long);
    }
  }

  /** One part is clean. */
  ting() {
    if (!this.ctx || !this.on) return;
    this.#bell(NOTES[this.note++ % NOTES.length], this.ctx.currentTime, 0.16, 1.5);
  }

  /** The mud or the hard dirt of a part is gone. */
  tick() {
    if (!this.ctx || !this.on) return;
    this.#bell(NOTES[this.note % NOTES.length] / 2, this.ctx.currentTime, 0.07, 0.5);
  }

  /** Everything is clean. */
  fanfare() {
    if (!this.ctx || !this.on) return;
    [0, 2, 3, 5, 7].forEach((n, i) => this.#bell(NOTES[n], this.ctx.currentTime + i * 0.13, 0.17, 2.4));
  }

  /** A bird, now and then. */
  #bird() {
    setTimeout(() => {
      const { ctx } = this;
      if (this.on && ctx.state === 'running' && !document.hidden) {
        const f = 2600 + Math.random() * 1300, n = 2 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) {
          const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.13;
          o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.35 : 0.78), t + 0.08);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.014, t + 0.02); g.gain.linearRampToValueAtTime(0, t + 0.09);
          o.connect(g); g.connect(this.main); g.connect(this.room);
          o.start(t); o.stop(t + 0.1);
        }
      }
      this.#bird();
    }, 4000 + Math.random() * 9000);
  }
}
