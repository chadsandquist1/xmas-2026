// Beyond the park's south edge: a thin iron fence the length of the park, a white house with a long lit pool behind the labyrinth, and a row of 1960s two-storey houses.
import * as T from '../vendor/three.min.js';
import { SOUTH, height, rng } from './layout.js';
import { canvas, tex } from './materials.js';
import { PALETTES, SPILL } from './lights.js';

const WHITE = 0xf4f3ef, TRIM = 0xfbfaf7;

// the open kitchen, seen from the garden
function kitchen() {
  const r = rng(41);
  return canvas(1200, 560, (g, w, h) => {
    let k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#f3cf93'); k.addColorStop(.55, '#e0a65f'); k.addColorStop(1, '#8a5a30'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fbe6bd'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w * .86, 70); g.lineTo(w * .14, 70); g.fill();
    for (let i = 0; i < 6; i++) { const x = 230 + i * 150; g.fillStyle = '#fffbe8'; g.beginPath(); g.ellipse(x, 38, 17, 6, 0, 0, 7); g.fill(); k = g.createRadialGradient(x, 60, 4, x, 130, 190); k.addColorStop(0, 'rgba(255,240,200,.5)'); k.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = k; g.fillRect(x - 190, 40, 380, 300); }
    const cab = (x, y, a, b, c = '#f2e4cb') => { g.fillStyle = c; g.fillRect(x, y, a, b); g.strokeStyle = 'rgba(110,70,35,.5)'; g.lineWidth = 3; g.strokeRect(x, y, a, b); g.strokeRect(x + 9, y + 9, a - 18, b - 18); };
    for (let i = 0; i < 5; i++) if (i !== 2) cab(215 + i * 88, 92, 84, 118); for (let i = 0; i < 5; i++) if (i !== 2) cab(215 + i * 88, 300, 84, 120);
    g.fillStyle = '#c8b18a'; for (let y = 0; y < 5; y++) for (let x = 0; x < 22; x++) g.fillRect(216 + x * 20 + (y % 2) * 10, 214 + y * 15, 18, 13);
    g.fillStyle = '#4b3524'; g.fillRect(210, 290, 450, 11); g.fillStyle = '#b8bcc0'; g.beginPath(); g.moveTo(400, 92); g.lineTo(465, 92); g.lineTo(482, 170); g.lineTo(383, 170); g.fill(); g.fillStyle = '#8f959b'; g.fillRect(392, 300, 82, 120);
    k = g.createLinearGradient(690, 0, 800, 0); k.addColorStop(0, '#a4a9ae'); k.addColorStop(.5, '#e4e7ea'); k.addColorStop(1, '#8d9298'); g.fillStyle = k; g.fillRect(690, 110, 112, 312); g.fillStyle = '#5b6066'; g.fillRect(745, 110, 3, 312);
    // the family tree on the right
    for (let y = 0; y < 300; y += 5) { const q = 12 + y * .34; for (let i = 0; i < 26; i++) { const x = 950 + (r() * 2 - 1) * q; g.strokeStyle = `rgb(${20 + r() * 25 | 0},${58 + r() * 50 | 0},${32 + r() * 20 | 0})`; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 120 + y); g.lineTo(x + (x - 950) * .16, 134 + y); g.stroke(); } }
    for (let i = 0; i < 120; i++) { const y = r() * 290, x = 950 + (r() * 2 - 1) * (10 + y * .33); g.fillStyle = ['#ffe9a8', '#ff5a48', '#6fb4ff', '#ffd25c'][i % 4]; g.beginPath(); g.arc(x, 125 + y, 4, 0, 7); g.fill(); } g.fillStyle = '#fff2b8'; g.beginPath(); g.arc(950, 112, 12, 0, 7); g.fill();
    // island, stools and pendants
    g.fillStyle = '#3d2c20'; g.fillRect(270, 372, 470, 130); g.fillStyle = '#efe6d6'; g.fillRect(255, 356, 500, 20);
    for (let i = 0; i < 4; i++) { const x = 320 + i * 112; g.fillStyle = '#1f1712'; g.fillRect(x - 25, 418, 50, 10); g.fillRect(x - 21, 428, 6, 84); g.fillRect(x + 15, 428, 6, 84); }
    for (const x of [360, 505, 650]) { g.strokeStyle = '#2a211a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 190); g.stroke(); g.fillStyle = '#fff4cf'; g.beginPath(); g.ellipse(x, 212, 25, 24, 0, 0, 7); g.fill(); k = g.createRadialGradient(x, 212, 8, x, 212, 95); k.addColorStop(0, 'rgba(255,236,180,.8)'); k.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = k; g.fillRect(x - 95, 117, 190, 190); }
    g.fillStyle = 'rgba(70,38,18,.55)'; g.fillRect(0, 505, w, 55); // floor
    g.fillStyle = TRIMC; g.fillRect(0, 0, 20, h); g.fillRect(w - 20, 0, 20, h); g.fillRect(0, 0, w, 16); for (let i = 1; i < 4; i++) g.fillRect(20 + i * 24, 0, 7, h); // folded-back doors
  });
}
const TRIMC = '#efece2';
// lit water, brightest over the lamp in the wall
function water() {
  const r = rng(77);
  return canvas(1024, 384, (g, w, h) => {
    g.fillStyle = '#0b6d80'; g.fillRect(0, 0, w, h);
    for (const x of [.2, .5, .8]) { const k = g.createRadialGradient(w * x, h * .25, 6, w * x, h * .4, w * .24); k.addColorStop(0, '#e8ffff'); k.addColorStop(.12, '#8ff2f2'); k.addColorStop(.45, 'rgba(38,190,204,.75)'); k.addColorStop(1, 'rgba(12,120,140,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h); }
    g.lineCap = 'round'; for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, l = 14 + r() * 46; g.strokeStyle = `rgba(190,250,250,${.05 + r() * .16})`; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * .3, y - 9 * r(), x + l * .6, y + 9 * r(), x + l, y); g.stroke(); }
    g.fillStyle = 'rgba(3,40,52,.45)'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9);
  });
}

export function buildSouth(k) {
  const r = rng(209), Z = SOUTH.fence, [X0, X1] = SOUTH.span; k.zone = 'south';
  k.mats.kitchen = new T.MeshBasicMaterial({ map: tex(kitchen()), color: new T.Color(1.35, 1.25, 1.12) }); k.mats.water = new T.MeshBasicMaterial({ map: tex(water()), color: new T.Color(1.25, 1.3, 1.3) });
  // the fence: slim black pickets that only just show against the snow
  for (let x = X0; x < X1; x += 2.5) {
    const a = height(x, Z), b = height(x + 2.5, Z); k.box('solid', .06, 1.42, .06, x, a + .68, Z, 0x14161a).snow(.1, .06, .1, x, a + 1.42, Z);
    for (const q of [.25, 1.13]) k.bar('solid', [x, a + q, Z], [x + 2.5, b + q, Z], .035, 0x14161a);
    for (let i = 1; i < 12; i++) { const t = i / 12; k.box('solid', .02, 1.2, .02, x + t * 2.5, a + (b - a) * t + .62, Z, 0x14161a); }
  }
  k.solid((X0 + X1) / 2, Z, (X1 - X0) / 2, .08);

  // ---- the white house ----
  const [hx, hz] = SOUTH.house, y0 = height(hx, hz - 8) + .05;
  k.at(hx, y0, hz, Math.PI / 2, () => { // from here +x looks north to the park, and +z is on the left as you face the house
    k.at(0, 0, 0, Math.PI / 2, () => { k.gable(-6.6, 6.6, -10, 0, 5.3, 3.2, { wall: 'porchShingle', color: WHITE, roof: 0x4b4644, over: .5, trim: 'warm', gap: .24 }); k.gable(-6.7, 2.5, -2, 1.2, 5, 2.3, { wall: 'porchShingle', color: WHITE, roof: 0x4b4644, over: .45, trim: 'warm', gap: .24 }); });
    // white bargeboards
    for (const [x, c, half, e, rise] of [[.55, 0, 7.1, 5.06, 3.44], [1.7, 2.1, 5, 4.8, 2.5]]) for (const s of [-1, 1]) k.bar('porchTrim', [x, e + rise + .05, c], [x, e, c + s * half], .24, TRIM);
    for (const z of [5, -.7]) k.window(1.24, 4.35, z, 1.5, 1); k.window(.04, 4.35, -4, 1.4, 1).window(.04, 4.35, -5.5, 1.4, 1);
    k.add('kitchen', new T.PlaneGeometry(5.5, 2.5), 1.26, 1.75, .75, 0xffffff, 0, Math.PI / 2, 0); k.box('porchTrim', .16, .2, 5.9, 1.28, 3.1, .75, TRIM); for (const z of [-2.1, 3.6]) k.box('porchTrim', .16, 2.6, .18, 1.28, 1.75, z, TRIM);
    k.window(.04, 1.6, -4.7, 1.7, 2.1);
    // stone chimney with a fire in it
    k.box('stone', 1.1, 2.9, 1.5, 1.7, 1.75, 5.5, 0xb8aa98).box('stone', 1.4, .2, 1.8, 1.75, 1.75, 5.5, 0xd8d0c2).box('glow', .02, .5, .7, 2.27, 1, 5.5, 0xff8a30);
    // terrace and its three broad steps
    for (let i = 0; i < 3; i++) k.box('concrete', 5.1 + i * .42, .16, 11.6 + i * .5, 3.8 + i * .21, .4 - i * .16, 1.6, 0xd9d6cf);
    k.box('concrete', 4, .16, 5, 2.3, .4, -6.2, 0xd9d6cf); k.snow(1.2, .14, 2.4, 6, .16, 6.9).snow(.7, .12, 1.6, 6.4, .12, -4.6);
    // square panelled columns carrying a deep pergola with shaped rafter tails
    const post = (x, z, top, s = .46) => { const h = top - .48; k.box('porchTrim', s, h, s, x, .48 + h / 2, z, TRIM).box('porchTrim', s + .14, .26, s + .14, x, .6, z, TRIM).box('porchTrim', s + .1, .1, s + .1, x, top - .34, z, TRIM).box('porchTrim', s + .2, .12, s + .2, x, top - .06, z, TRIM); for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) k.box('porchTrim', a ? .02 : s * .55, h * .56, a ? s * .55 : .02, x + a * s / 2, .5 + h * .48, z + b * s / 2, 0xc9c6bd); };
    const pergola = (xa, xb, za, zb, top, n) => {
      for (const x of [xa, xb]) for (const d of [-.17, .17]) { k.box('porchTrim', .09, .3, zb - za + 1.5, x + d, top + .14, (za + zb) / 2, TRIM); }
      for (const z of [za, zb]) k.box('porchTrim', xb - xa + .6, .22, .1, (xa + xb) / 2, top + .05, z, TRIM);
      for (let i = 0; i <= n; i++) { const z = za - .5 + (zb - za + 1) * i / n; k.box('porchTrim', xb - xa + 1.3, .17, .09, (xa + xb) / 2 + .1, top + .37, z, TRIM).box('porchTrim', .34, .1, .09, xb + .88, top + .42, z, TRIM).snow(xb - xa + 1.2, .08, .13, (xa + xb) / 2 + .1, top + .48, z); }
      k.string([xb + .24, top + .02, za - .6], [xb + .24, top + .02, zb + .6], 'warm', { gap: .13 });
      for (let i = 0; i < 4; i++) k.string([xa, top - .02, za + (zb - za) * (i + .5) / 4], [xb, top - .02, za + (zb - za) * (i + .5) / 4], 'warm', { gap: .3, sag: .18, size: .24 });
    };
    for (const z of [6.4, -3.1]) { post(5.3, z, 3.15); post(2, z, 3.15, .4); } pergola(2, 5.3, -3.1, 6.4, 3.15, 17);
    post(3.7, -7.9, 2.75, .4); post(3.7, -3.6, 2.75, .3); pergola(.6, 3.7, -7.9, -3.6, 2.75, 8);
    for (const z of [6.4, -3.1]) for (let i = 0; i < 46; i++) { const a = i * .5; k.bulb(5.3 + Math.cos(a) * .36, .75 + i * .045, z + Math.sin(a) * .36, PALETTES.warm[i % 3], .16); }
    // porch swing with striped cushions, railing and side steps
    for (let i = 0; i < 7; i++) k.box('solid', .12, .3, .2, 1.7, 1.3, -6.8 + i * .21, i % 2 ? 0xf2f2ee : 0x2aa7b5); k.box('solid', .6, .1, 1.7, 2, .98, -6.15, 0xc9ccce).box('solid', .06, .5, 1.7, 1.62, 1.25, -6.15, 0xc9ccce); for (const z of [-6.9, -5.4]) k.bar('solid', [2, 1, z], [2, 2.9, z], .025, 0x8a8f94);
    for (let i = 0; i < 12; i++) k.box('porchTrim', .04, .8, .04, 3.9 + i * .14, .8 - Math.max(0, i - 4) * .06, -8.3, TRIM); k.bar('porchTrim', [3.8, 1.25, -8.3], [4.5, 1.25, -8.3], .07, TRIM).bar('porchTrim', [4.5, 1.25, -8.3], [5.6, .78, -8.3], .07, TRIM); for (let i = 0; i < 2; i++) k.box('concrete', .45, .16, 2.6, 4.5 + i * .42, .26 - i * .16, -6.4, 0xc9c6bf);
    // sofa with its back to the pool, and a table laid for dinner
    k.box('wicker', .85, .45, 2.5, 4.2, .75, 3.6, 0x3a2f2a, 0, 0, 0, 3).box('wicker', .16, .85, 2.5, 4.62, .92, 3.6, 0x3a2f2a, 0, 0, 0, 3); for (const z of [-.6, .6]) k.snow(.26, .42, 1.1, 4.42, 1.2, 3.6 + z);
    k.box('wood', 1.1, .08, 2, 3.7, 1.22, -.6, 0xb07a44); for (const [a, b] of [[-.45, -.8], [.45, -.8], [-.45, .8], [.45, .8]]) k.box('wood', .09, .74, .09, 3.7 + a, .85, -.6 + b, 0x8a5c32);
    for (const [a, b] of [[.95, -.5], [.95, .4], [-.95, -.5], [-.95, .4], [0, -1.35], [0, 1.35]]) k.box('wicker', .5, .5, .5, 3.7 + a, .73, -.6 + b, 0x2c2523, 0, 0, 0, 3).box('wicker', a ? .08 : .5, .55, a ? .5 : .08, 3.7 + a * 1.24, 1.2, -.6 + b * (a ? 1 : 1.16), 0x2c2523, 0, 0, 0, 3);
    // the long pool, turned to run across the view, in a deck of big pavers swept clear
    k.box('concrete', 7.8, .1, 19, 10.9, .0, .2, 0xd4d1c9); const P = [12, 14.4, 4.6];
    k.add('water', new T.PlaneGeometry(P[1], P[2]), P[0], .075, .2, 0xffffff, -Math.PI / 2, 0, Math.PI / 2);
    for (const s of [-1, 1]) k.box('concrete', .42, .16, P[1] + .84, P[0] + s * (P[2] / 2 + .2), .07, .2, 0xefece4).box('concrete', P[2], .16, .42, P[0], .07, .2 + s * (P[1] / 2 + .2), 0xefece4);
    for (const z of [-5, 0, 5]) k.spill(P[0], z, 5, '#1fb7c6', .5); k.string([14.6, .22, -7.2], [14.6, .22, 7.6], 'cool', { gap: .3 });
    for (let i = 0; i < 4; i++) k.box('concrete', 1.5, .1, 1.7, 7.6 + i * 1.8, .02, 10.6 + i * .15, 0xd4d1c9);
    for (const [x, z] of [[6.7, 7.6], [6.7, -4.6], [8.2, 9.2], [8.2, -9.4]]) { const g = new T.ConeGeometry(.42, 1.7, 14); k.cyl('solid', .34, .26, .45, x, .3, z, 0x1f5f74, 20).add('leaf', g, x, 1.3, z, 0x9fc0a0); for (let i = 0; i < 44; i++) { const t = i / 44, a = i * 1.3; k.bulb(x + Math.cos(a) * .44 * (1 - t), .5 + t * 1.65, z + Math.sin(a) * .44 * (1 - t), PALETTES.warm[i % 3], .15); } }
    k.spill(3.8, 1.6, 8, SPILL.warm, .9).spill(2.5, -6, 5, SPILL.warm, .6).solid(-4.4, 0, 6, 7);
  });

  // ---- the 1960s neighbours ----
  const ink = 0x24211f;
  SOUTH.homes.forEach(([x, z, kind, col, accent, trim, turn = 0], n) => k.at(x, height(x, z), z, Math.PI / 2 + turn, () => {
    const lights = (a, b) => k.string(a, b, trim, { gap: .34 }), pane = (x, y, z, w, h, ry = 0) => { k.window(x, y, z, w, h, ry); };
    if (kind === 'jetty') { // upper floor hangs out over brick, under one long low roof
      k.box('porchBrick', 8, 3, 14, 0, 1.35, 0, accent); k.gable(-4.5, 4.5, -7.6, 7.6, 5.5, 1.35, { body: false, wall: 'porchSiding', color: col, roof: 0x34302e, over: .7, trim, gap: .34 }); k.box('porchSiding', 9, 2.8, 15.2, 0, 4.2, 0, col);
      for (const w of [-5.6, -2.4, 2.4, 5.6]) pane(4.52, 4.3, w, 1.5, 1.3); for (const w of [-5.6, -2.4, 2.4, 5.6]) for (const s of [-1, 1]) k.box('solid', .06, 1.5, .4, 4.54, 4.3, w + s * 1.05, ink); pane(4.02, 1.55, -4, 4.2, 1.7); pane(4.02, 1.55, 4.6, 2.2, 1.3); k.box('solid', .1, 2.1, 1, 4.03, 1.05, 1.2, 0xc7541f);
    } else if (kind === 'box') { // stacked flat-roofed boxes, the upper one pushed sideways
      k.box('porchBrick', 8, 3, 15, 0, 1.4, 0, accent); k.box('porchSiding', 8.4, 2.9, 11.5, 1.1, 4.4, 2.6, col); for (const [w, d, a, y, b] of [[8.9, 12.1, 1.1, 5.95, 2.6], [8.5, 15.5, 0, 2.98, 0]]) k.box('solid', w, .28, d, a, y, b, ink).snow(w - .2, .26, d - .2, a, y + .24, b);
      for (let i = 0; i < 5; i++) pane(5.32, 4.7, -1.8 + i * 2.2, 1.7, 1.1); pane(4.02, 1.6, 3, 5.6, 2.1); pane(4.02, 2.3, -5, 3, .7); k.box('stone', 1.5, 7.4, 2.2, -.4, 3.4, -4.4, 0xb8aa98).snow(1.6, .2, 2.3, -.4, 7.15, -4.4); k.box('solid', .1, 2.1, 1.1, 4.04, 1.05, -1.8, 0xe0a126); for (const b of [-2.6, 7.6]) k.box('solid', .14, 3, .14, 4.9, 1.4, b, ink);
      lights([5.62, 5.9, -3.4], [5.62, 5.9, 8.6]); lights([4.3, 2.95, -7.6], [4.3, 2.95, -3.2]);
    } else { // two sheds of unequal height leaning away from each other
      const wing = (za, zb, lo, hi, c, m) => { const L = zb - za, mid = (za + zb) / 2, s = new T.Shape([[za, -.2], [zb, -.2], [zb, hi], [za, lo]].map(p => new T.Vector2(-p[0], p[1]))), g = new T.ExtrudeGeometry(s, { depth: 8, bevelEnabled: false }), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 1.2, u.getY(i) / 1.2); k.add(m, g, -4, 0, 0, c, 0, Math.PI / 2, 0); const a = Math.atan2(hi - lo, L), l = Math.hypot(L, hi - lo) + .9; k.box('solid', 9.4, .2, l, 0, (lo + hi) / 2 + .1, mid, ink, -a, 0, 0).snow(9.2, .26, l - .1, 0, (lo + hi) / 2 + .32, mid, -a, 0, 0); lights([4.75, lo + .02, za - .4 * Math.sign(L)], [4.75, hi + .02, zb + .4 * Math.sign(L)]); };
      wing(-7.5, .4, 4.6, 7.2, col, 'porchSiding'); wing(.4, 7.5, 6, 4.2, accent, 'porchBrick');
      for (let i = 0; i < 3; i++) pane(4.02, 4.1 + i * .55, -5.6 + i * 2.2, 1.7, 1.1 + i * .5); pane(4.02, 1.5, -3.6, 5.4, 1.8); pane(4.02, 3.9, 4.4, 3.4, .9); pane(4.02, 1.4, 5, 2.4, 1.5); k.box('solid', .1, 2.2, 1.2, 4.05, 1.1, 1.8, 0x2b8a86);
    }
    k.spill(6, 0, 10, SPILL[trim], .55).solid(0, 0, 5, 7.8);
  }));
}
