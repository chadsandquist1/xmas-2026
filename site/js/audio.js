// Two public-domain carols on a synthesized music box, plus footsteps in snow. No audio files.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => 12 * (+s[1] + 1) + N[s[0]];
const parse = s => s.trim().split(/\s+/).map(t => { const [n, d] = t.split(':'); return [n === '-' ? null : midi(n), +d]; });
const SILENT = { lead: 0, notes: parse(`G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3
 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3
 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3 -:3`), chords: 'C C C C G G C C F F C C F F C C G G C C C G C C' };
const NOEL_V = 'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:2';
const NOEL = { lead: 1, notes: parse(`${NOEL_V} ${NOEL_V} E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 C5:.5 B4:.5 A4:2 A4:1 G4:3 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:3`), chords: 'C C F C F G C C C C F C F G C C C C F C F G C C' };

export class Sound {
  constructor() { this.on = false; }
  start() {
    if (this.ctx) return this.set(true);
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = this.ctx = new A();
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
    const len = c.sampleRate * 3.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    const rev = c.createConvolver(); rev.buffer = ir; const wet = c.createGain(); wet.gain.value = .5; rev.connect(wet).connect(this.master);
    this.bus = c.createGain(); this.bus.gain.value = .5; this.bus.connect(this.master); this.bus.connect(rev);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); { const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    this.next = c.currentTime + .8; this.song = 0;
    this.timer = setInterval(() => this.schedule(), 500);
    this.set(true);
  }
  set(on) { this.on = on; if (!this.ctx) return; if (on) this.ctx.resume(); this.master.gain.setTargetAtTime(on ? .8 : 0, this.ctx.currentTime, .4); }
  hush(hidden) { if (this.ctx) hidden ? this.ctx.suspend() : this.on && this.ctx.resume(); }
  bell(m, t, v, d) {
    const c = this.ctx, f = 440 * 2 ** ((m - 69) / 12);
    for (const [k, a, q] of [[1, 1, 1], [2, .35, .6], [3.01, .16, .35], [5.4, .05, .15]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d * q);
      o.connect(g).connect(this.bus); o.start(t); o.stop(t + d * q + .05);
    }
  }
  pad(root, t, d) {
    const c = this.ctx, base = { C: 48, F: 53, G: 55 }[root];
    for (const n of [0, 7, 12, 16]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((base + n - 69) / 12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d * 1.15); o.connect(g).connect(this.bus); o.start(t); o.stop(t + d * 1.2); }
  }
  schedule() { // queue one song at a time, shortly before it is needed
    const c = this.ctx; if (c.state !== 'running' || this.next > c.currentTime + 1.5) return;
    if (this.next < c.currentTime) this.next = c.currentTime + .3;
    const s = [SILENT, NOEL][this.song++ % 2], q = this.song % 2 ? .62 : .54; let t = this.next;
    s.chords.split(' ').forEach((k, i) => this.pad(k, this.next + (s.lead + i * 3) * q, 3 * q));
    for (const [n, d] of s.notes) { if (n) { this.bell(n + 12, t, .16, 2.2); if (d >= 2) this.bell(n, t + q * .5, .05, 1.6); } t += d * q; }
    this.next = t + 3;
  }
  burst(f, v, d, t0 = 0) { const c = this.ctx; if (!c || !this.on) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + t0; s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(this.master); s.start(t, Math.random() * .6, d + .05); }
  step() { const f = 1500 + Math.random() * 900; this.burst(f, .085, .13); this.burst(f * 1.5, .05, .1, .07); }
  found() { if (this.ctx && this.on) [79, 84, 88, 91].forEach((n, i) => this.bell(n, this.ctx.currentTime + i * .11, .15, 1.6)); }
}
