// Tens of thousands of bulbs, drawn as glowing points and split into cells so off-screen ones cost nothing.
import * as T from '../vendor/three.min.js';
import { rng } from './layout.js';
import { firProfile, columnProfile } from './trees.js';

export const PALETTES = {
  warm: ['#ffc46b', '#ffb851', '#ffd08a'],
  cool: ['#cfe4ff', '#b8d6ff', '#e6f1ff'],
  multi: ['#ff3b2e', '#2fd45a', '#3d7bff', '#ffb02e', '#e24bd0'],
  red: ['#ff3a2b', '#ff5038'], green: ['#36e06a', '#5cf08a'], blue: ['#3f78ff', '#5b9bff'],
  gold: ['#ffcf5c', '#ffb52e', '#fff0c2'],
};
// average colour each palette throws on the snow
export const SPILL = { warm: '#ff9c3c', cool: '#7fa8e8', multi: '#e08a62', red: '#e02a18', green: '#1fae48', blue: '#2c55e0', gold: '#ffae3a' };
export const MODE = { steady: 0, twinkle: 1, wave: 2, fall: 3 };

export class Lights {
  constructor() { this.cells = new Map(); this.r = rng(77); this.count = 0; }
  add(x, y, z, hex, size = .2, mode = 0, phase = this.r()) {
    const k = `${Math.floor(x / 48)},${Math.floor(z / 48)}`;
    let c = this.cells.get(k);
    if (!c) this.cells.set(k, c = { p: [], c: [], a: [] });
    const n = parseInt(hex.slice(1), 16);
    c.p.push(x, y, z); c.c.push((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); c.a.push(size, phase, mode);
    this.count++;
  }
  // bulbs strung between two points, sagging by `sag`
  line(a, b, palette, { gap = .3, size = .2, sag = 0, mode = 0 } = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / gap)), pal = PALETTES[palette];
    for (let i = 0; i <= n; i++) { const t = i / n; this.add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t, pal[i % pal.length], size, mode); }
  }
  build(scene) {
    this.uniforms = { uTime: { value: 0 }, uScale: { value: 800 }, uDpr: { value: 1 } };
    const mat = new T.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec3 aColor; attribute vec3 aData; uniform float uTime, uScale, uDpr; varying vec3 vC; varying float vK;
        void main(){
          vec3 p = position; float b = 1., ph = aData.y, m = aData.z;
          if (m < .5) b = .9 + .1 * sin(uTime * 1.3 + ph * 40.);
          else if (m < 1.5) b = .55 + .75 * pow(.5 + .5 * sin(uTime * (1. + ph * 1.6) + ph * 60.), 3.);
          else if (m < 2.5) b = .5 + .9 * pow(.5 + .5 * sin(uTime * 1.5 - ph), 4.);
          else { float f = fract(ph + uTime * .32); p.y -= f * 1.05; b = 1.2 * (1. - f) * smoothstep(0., .08, f); }
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          float s = aData.x * uScale / max(-mv.z, .1), lo = 3. * uDpr;
          vK = b * clamp(s / lo, .78, 1.) * exp(-length(mv.xyz) * .0035) * smoothstep(.35, 1.1, -mv.z);
          gl_PointSize = clamp(s, lo, 58. * uDpr); vC = aColor; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vC; varying float vK;
        void main(){
          float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
          float core = smoothstep(.17, .03, d), halo = pow(1. - d, 3.) * .3;
          vec3 c = vC * vC; // a white-hot filament, its colour carried by the glow around it
          gl_FragColor = vec4((c * core * 5. + vec3(1., .93, .8) * smoothstep(.09, .02, d) * 1.1 + c * halo) * vK, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.meshes = [];
    for (const c of this.cells.values()) {
      // shuffled, so that drawing only the first part of a far-off cell thins every tree in it evenly
      const N = c.a.length / 3, r = rng(N); for (let i = N - 1; i > 0; i--) { const j = r() * (i + 1) | 0; for (const a of [c.p, c.c, c.a]) for (let q = 0; q < 3; q++) { const v = a[i * 3 + q]; a[i * 3 + q] = a[j * 3 + q]; a[j * 3 + q] = v; } }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(c.p, 3));
      g.setAttribute('aColor', new T.Float32BufferAttribute(c.c, 3));
      g.setAttribute('aData', new T.Float32BufferAttribute(c.a, 3));
      const m = new T.Points(g, mat); m.renderOrder = 5; scene.add(m); g.computeBoundingSphere(); this.meshes.push([g, N]);
    }
    this.cells = null;
  }
  update(cam, phone) {
    for (const [g, N] of this.meshes) { const s = g.boundingSphere, d = Math.max(0, Math.hypot(s.center.x - cam.position.x, s.center.z - cam.position.z) - 40); g.setDrawRange(0, Math.ceil(N * Math.max(phone ? .3 : .45, Math.min(1, 1.1 - d / 120)))); }
  }
}

export function dressTree(L, t, anchors, phone) {
  const pal = PALETTES[t.lights], r = L.r, mode = r() < .35 ? 1 : 0;
  if (t.kind === 'bare') { // wrapped tightly round trunk and limbs
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw), k = t.h, list = anchors[t.variant];
    let i = 0;
    for (const a of list) {
      if (t.wood && phone && a.level === 2) continue;
      const gap = [.17, .22, .3][a.level] * (t.wood ? 2.4 : 1), n = Math.min(90, Math.round(a.len * k / gap)) * (a.level === 0 ? 2 : 1);
      for (let j = 0; j < n; j++) {
        const u = j / n, q = Math.min(19, u * 20 | 0), f = u * 20 - q, p = a.spine[q], p2 = a.spine[q + 1], R = a.rad * (1 - .5 * u) + .035 / k, an = j * 1.9;
        const x = (p.x + (p2.x - p.x) * f + Math.cos(an) * R) * k * t.wide, y = (p.y + (p2.y - p.y) * f) * k, z = (p.z + (p2.z - p.z) * f + Math.sin(an) * R) * k * t.wide;
        if (a.level === 0 && y < .4) continue;
        L.add(t.x + x * c + z * s, t.y + y, t.z - x * s + z * c, pal[i++ % pal.length], .3, mode);
      }
    }
    return;
  }
  const col = t.kind === 'column', n = Math.round(col ? t.h * (t.giant ? 17 : 13) : t.dense ? 3400 : t.wood ? (phone ? 60 + t.h * 5 : 80 + t.h * 9) : t.lift ? 70 : 110 + t.h * 32), turns = t.dense ? 26 : col ? (t.giant ? 13 : 7) : 6 + t.h * .7;
  for (let i = 0; i < n; i++) {
    const v = i / n, u = col ? .05 + v * .9 : 1 - Math.sqrt(1 - v * .985), a = v * turns * 6.2832 + (r() - .5) * (t.dense ? 6 : .8);
    const prof = col ? .135 * columnProfile(u) + .008 : .235 * firProfile(u) * .93;
    const R = prof * t.h * t.wide * (.84 + r() * .16);
    L.add(t.x + Math.cos(a) * R, t.y + (col ? .02 + u * .95 : .06 + u * .9 - prof * .16) * t.h + (r() - .5) * (t.lift ? .02 : .16), t.z + Math.sin(a) * R, pal[i % pal.length], t.dense ? .38 : t.lift ? .16 : t.wood ? .52 : .4, mode);
  }
  if (t.star) for (const w of [0, 1]) for (let i = 0; i < 80; i++) { const a = i / 80 * 6.2832, R = 1.15 * (Math.abs(((i / 80 * 5) % 1) - .5) * 1.25 + .3); L.add(t.x + Math.sin(a) * R * w, t.y + t.h * .965 + .75 + Math.cos(a) * R, t.z + Math.sin(a) * R * (1 - w), '#fff2c4', .6, 1); }
}
