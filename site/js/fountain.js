// The park's tiered fountain, modelled from photos and dressed for winter: the water is off, so ice, greens and light stand in for it.
import * as T from '../vendor/three.min.js';
import { height, rng } from './layout.js';
import { PALETTES, SPILL } from './lights.js';
import { ball, tube } from './people.js';

const PETALS = 12, TAU = Math.PI * 2;
const STONE = 0xdcd9d2, BRONZE = 0xa8987c, WALL = 0xe2ddd0;
const lathe = (pts, n = 72) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);
// turned on a wheel: the same, with the profile rounded into a smooth curve
const turned = (pts, n = 96, steps = pts.length * 5) => lathe(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(steps).map(p => [Math.max(0, p.x), p.y]), n);
const worn = (x, y, z) => { const a = Math.atan2(z, x); return .9 + .05 * Math.sin(a * 23 + y * 9) + .04 * Math.sin(a * 67 - y * 31) + .03 * Math.sin(a * 131 + y * 57); };
// a carved acanthus leaf, h tall, its tip curling out along +x
function acanthus(h, w, curl) {
  const g = new T.SphereGeometry(1, 20, 22), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) * .5 + .5, v = p.getZ(i), side = 1 + .16 * Math.cos(t * 34), rib = .012 * Math.cos(v * 13) * (1 - t * .4) + .018 * Math.exp(-v * v * 60); p.setXYZ(i, p.getX(i) * .02 + rib * (p.getX(i) > 0 ? 1 : 0) + curl * t ** 2.4, t * h - curl * .55 * Math.max(0, t - .72) ** 1.2 * 3, v * w * .5 * side * (1.15 - .35 * t)); }
  g.computeVertexNormals(); g.userData.shade = (x, y, z) => (.3 + .8 * Math.min(1, Math.max(0, y / h)) ** 1.2) * (1 - .4 * Math.abs(Math.sin(z / w * 13))); return g;
}
// a strip of ribbon along a path, seen from both sides
function ribbon(path, widths, dir) {
  const c = new T.CatmullRomCurve3(path.map(p => new T.Vector3(...p)), false, 'centripetal'), n = 26, pos = [], uv = [], idx = [], q = new T.Vector3();
  for (let i = 0; i <= n; i++) { const u = i / n, k = u * (widths.length - 1), j = Math.min(widths.length - 2, k | 0), w = (widths[j] + (widths[j + 1] - widths[j]) * (k - j)) / 2; c.getPoint(u, q); for (let m = 0; m <= 4; m++) { const s = m / 2 - 1, bow = (1 - s * s) * w * .22; pos.push(q.x + dir[0] * s * w + bow, q.y + dir[1] * s * w, q.z + dir[2] * s * w); uv.push(m / 4, u); } }
  for (let i = 0; i < n; i++) for (let m = 0; m < 4; m++) { const a = i * 5 + m; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  const N = pos.length / 3, back = idx.map((_, i) => idx[i - i % 3 + 2 - i % 3] + N), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...pos, ...pos], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([...uv, ...uv], 2)); g.setIndex([...idx, ...back]); g.computeVertexNormals(); return g;
}
// an icicle: lumpy, tapering, hanging from its top
function icicle(l, w, r) { const o = r() * 9, g = new T.LatheGeometry(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return new T.Vector2(Math.max(.0008, w * (1 - t) ** .8 * (1 + .16 * Math.sin(t * 17 + o))), -t * l); }), 9); return g; }
// 1 at the middle of a petal, 0 in the crease between two
const petal = a => Math.abs(Math.cos(a * PETALS / 2)) ** .7;

// A deep bowl whose sides are carved into petals that curl over at the rim.
function bowl(R) {
  const g = turned([[R * .2, -R * .62], [R * .3, -R * .6], [R * .5, -R * .5], [R * .72, -R * .34], [R * .89, -R * .15], [R * .97, -R * .03], [R * 1.02, R * .03], [R * .98, R * .07], [R * .9, R * .03], [R * .72, -R * .08], [R * .3, -R * .13], [0, -R * .14]], PETALS * 18, 60), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), d = Math.hypot(x, z), w = Math.min(1, d / R) ** 2, k = petal(Math.atan2(z, x)), vein = .008 * Math.cos(Math.atan2(z, x) * PETALS * 5) * w * (y < R * .02 ? 1 : 0), s = 1 + (k - .6) * .15 * w + vein;
    p.setXYZ(i, x * s, y + (k - .5) * R * .1 * w, z * s);
  }
  g.computeVertexNormals();
  // creases between petals stay dark, rims catch the light, and years of water have streaked the sides
  g.userData.shade = (x, y, z, nx, ny) => { const a = Math.atan2(z, x), up = (y + R * .62) / (R * .7), k = petal(a); return (.42 + .58 * k ** 1.3) * (.55 + .45 * Math.min(1, up) ** 1.4) * (.9 + .1 * Math.sin(a * 61) * Math.sin(a * 37 + 1)) * (ny > .5 ? 1 : .95); };
  return g;
}
const shaded = (g, fn) => { g.userData.shade = fn; return g; };
// blown glass: dark at the rim and underside with a small bright highlight
const glass = (x, y, z, nx, ny, nz) => .16 + .62 * (ny * .5 + .5) ** 1.5 + 2.6 * Math.max(0, nx * .45 + ny * .72 + nz * .53) ** 40 + 1.6 * Math.max(0, -nx * .6 + ny * .55 - nz * .58) ** 40;

// Small firs standing in the basin, the planters and the top bowl: planted with the park's other trees.
export const FOUNTAIN_FIRS = [
  ...Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TAU + .26) * 2.05, Math.sin(i / 6 * TAU + .26) * 2.05, 1.15 + (i % 2) * .4, .5, i % 2 ? 'multi' : 'warm']),
  ...Array.from({ length: 4 }, (_, i) => [Math.cos((i + .5) * TAU / 4) * 5.7, Math.sin((i + .5) * TAU / 4) * 5.7, 1.75, .62, 'red']),
  [0, 0, 1.15, 2.5, 'gold'],
].map(([x, z, h, lift, lights]) => ({ x: x - 218, z: z + 120, h, lift, lights }));

export function buildFountain(k) {
  const r = rng(120), ring = (n, fn) => { for (let i = 0; i < n; i++) fn(i / n * TAU, i); };
  k.zone = 'park';
  k.at(-218, height(-218, 120), 120, 0, () => {
    const B = 3.25, bauble = (x, y, z, s, c) => k.add('gloss', new T.SphereGeometry(s, 32, 24), x, y, z, c);
    // basin wall with its overhanging coping, laid in sections
    k.add('solid', shaded(turned([[B + .13, -.02], [B + .13, .07], [B + .1, .1], [B + .04, .13], [B, .18], [B - .01, .3], [B - .01, .5], [B, .6], [B + .05, .64], [B + .1, .67], [B + .15, .71], [B + .175, .77], [B + .16, .83], [B + .1, .865], [B - .1, .87], [B - .28, .86], [B - .34, .8], [B - .34, .1]], 220, 90), (x, y, z) => (Math.hypot(x, z) < B - .1 ? .5 : (y > .69 ? .95 : .5 + .42 * y)) * worn(x, y, z)), 0, 0, 0, WALL);
    // carved swags between rosettes round the outside, over a beaded foot
    { const n = 16, at = (a, q, y) => [Math.cos(a) * q, y, Math.sin(a) * q];
      ring(n, a => {
        for (const [d, w] of [[.15, .026], [.1, .02]]) k.add('solid', shaded(tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [...at(a + .03 + t * (TAU / n - .06), B + .008, .53 - Math.sin(t * Math.PI) * d), w * (.55 + .6 * Math.sin(t * Math.PI))]; }), { sides: 10, quilt: .16, step: .03 }), (x, y, z, nx, ny) => .66 + .26 * ny), 0, 0, 0, WALL);
        k.at(...at(a, B + .01, .54), -a, () => { for (let i = 0; i < 8; i++) { const b = i / 8 * TAU; k.add('solid', ball(.018, .036, .022, 12), 0, Math.cos(b) * .042, Math.sin(b) * .042, 0xd4cebf, b, 0, 0); } k.add('solid', ball(.026, .022, .022, 12), .008, 0, 0, 0xc2ab7c); k.add('solid', tube([[.004, -.06, 0, .012], [.01, -.17, 0, .02], [.004, -.27, 0, .008]], { sides: 8 }), 0, 0, 0, 0xcfc9ba); });
      });
      ring(220, a => k.add('solid', ball(.024, .024, .024, 8), ...at(a, B + .1, .125), 0xcac4b5)); ring(150, a => k.box('solid', .05, .045, .075, ...at(a, B + .085, .645), 0xc4beaf, 0, -a, 0)); }
    { const g = new T.CircleGeometry(B - .33, 96); k.add('snow', g, 0, .5, 0, 0xe2ebf8, -Math.PI / 2, 0, 0); }
    // garland of greens over the coping, with lights, berries and bows
    { const g = new T.TorusGeometry(B - .08, .13, 10, 760), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), v = Math.atan2(p.getZ(i), Math.hypot(p.getX(i), p.getY(i)) - B + .08), n = .22 * Math.sin(a * 97 + v * 3) + .16 * Math.sin(a * 181 - v * 5) + .1 * Math.sin(a * 41), q = 1 + n * .13 * Math.cos(v) / B; p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * (1 + n)); }
      g.computeVertexNormals(); k.add('solid', g, 0, .87, 0, 0x101f16, Math.PI / 2, 0, 0); }
    k.sprigs(Array.from({ length: 2600 }, () => { const a = r() * TAU, e = r() * 2.6 - .3, c = Math.cos(e), q = B - .08 + c * .09, s = r() < .5 ? .8 : -.8; return [Math.cos(a) * q, .88 + Math.sin(e) * .09, Math.sin(a) * q, Math.cos(a) * c - Math.sin(a) * s, Math.sin(e), Math.sin(a) * c + Math.cos(a) * s, .13 + r() * .08]; }), r);
    ring(230, (a, i) => { const e = r() * 2.4 - .1, q = B - .08 + Math.cos(e) * .2; k.bulb(Math.cos(a) * q, .89 + Math.sin(e) * .2, Math.sin(a) * q, PALETTES.warm[i % 3], .2, i % 4 ? 0 : 1); });
    ring(60, a => { const q = B + .05 + r() * .05; k.add('gloss', new T.SphereGeometry(.035, 8, 6), Math.cos(a) * q, .84 + r() * .1, Math.sin(a) * q, 0xc21a22); });
    ring(8, a => k.at(Math.cos(a + .39) * (B + .16), .84, Math.sin(a + .39) * (B + .16), -(a + .39), () => {
      const red = (g, c = 0xb8141f) => k.add('solid', shaded(g, (x, y, z, nx, ny) => .72 + .3 * nx + .1 * ny), .03, .02, 0, c);
      for (const s of [-1, 1]) { red(ribbon([[.02, 0, 0], [.09, .06, s * .1], [.09, .09, s * .21], [.03, .06, s * .27], [-.02, .03, s * .2], [0, 0, 0]], [.05, .13, .17, .17, .13, .05], [0, .98, 0])); red(ribbon([[.03, 0, 0], [.07, -.03, s * .07], [.08, -.05, s * .14], [.03, -.05, s * .17], [.01, 0, 0]], [.05, .11, .13, .11, .05], [0, .98, 0]), 0xcf1b27);
        red(ribbon([[.02, 0, s * .01], [.06, -.12, s * .06], [.02, -.24, s * .1], [.07, -.36, s * .12], [.04, -.47, s * .17]], [.05, .09, .1, .11, .12], [0, .15 * s, 1]), 0xa5121c); }
      k.add('solid', ball(.045, .055, .05, 18), .06, .02, 0, 0xd4202c);
    }));
    ring(120, (a, i) => { for (let j = 0; j < 1 + (i * 7 % 4); j++) k.bulb(Math.cos(a) * (B + .14), .68 - j * .13, Math.sin(a) * (B + .14), PALETTES.cool[i % 3], .13, 1); });
    // square bronze plinth with its arched opening, then the fluted column and scrolled collar
    const ring2 = (n, R, y, g, c, off = 0) => ring(n, a => k.add('solid', g, Math.cos(a + off) * R, y, Math.sin(a + off) * R, c, 0, -(a + off), 0));
    k.add('solid', shaded(turned([[.72, .44], [.72, .52], [.68, .56], [.6, .58], [.57, .62], [.54, .7], [.44, .78], [.38, .82], [.37, .86], [.4, .89], [.38, .94], [.3, .96], [.31, 1], [.25, 1.04]]), (x, y, z) => (.55 + .45 * Math.min(1, (y - .4) * 2.2)) * worn(x, y, z)), 0, 0, 0, BRONZE); ring2(12, .5, .56, acanthus(.3, .27, .12), BRONZE); ring2(12, .46, .56, acanthus(.36, .24, .1), 0x8f8067, TAU / 24);
    ring(4, a => { const C = Math.cos(a + .785), S = Math.sin(a + .785), P = (q, y, w) => [C * q, y, S * q, w]; k.add('solid', tube([P(.72, .5, .05), P(.86, .52, .055), P(.93, .6, .055), P(.88, .69, .05), P(.79, .67, .042), P(.8, .6, .034), P(.85, .6, .024)], { sides: 14, step: .02 }), 0, 0, 0, 0x9a8b70); k.add('solid', tube([P(.8, .68, .045), P(.62, .74, .05), P(.46, .86, .045), P(.36, 1.02, .03)], { sides: 14, step: .02 }), 0, 0, 0, 0x9a8b70); }); // four scrolled feet
    { const g = new T.CylinderGeometry(.215, .245, .5, 96, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), s = 1 - .075 * Math.max(0, Math.cos(a * 16)); p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); } g.computeVertexNormals(); k.add('solid', shaded(g, (x, y, z) => .85 - .6 * Math.max(0, Math.cos(Math.atan2(z, x) * 16)) - .15 * (y + .25)), 0, 1.28, 0, STONE); }
    k.add('solid', shaded(turned([[.22, 1.5], [.27, 1.53], [.28, 1.57], [.24, 1.6], [.3, 1.65], [.34, 1.7], [.32, 1.75], [.2, 1.77]]), worn), 0, 0, 0, STONE); ring2(14, .25, 1.5, acanthus(.27, .15, .13), 0xcfcbc2); ring2(12, .3, 1.42, acanthus(.36, .2, .2), STONE, .13);
    k.add('solid', turned([[.16, 1.93], [.21, 1.98], [.17, 2.05], [.23, 2.1], [.25, 2.16], [.12, 2.22]]), 0, 0, 0, BRONZE); ring2(12, .16, 2.02, acanthus(.24, .13, .1), BRONZE);
    // garland winding up the column
    for (let i = 0; i < 90; i++) { const t = i / 90, a = t * TAU * 2.5, x = Math.cos(a) * .3, z = Math.sin(a) * .3, y = .98 + t * .55, g = new T.SphereGeometry(.055 + r() * .025, 6, 4); k.add('solid', g, x, y, z, 0x101f16); k.sprigs(Array.from({ length: 11 }, () => [x, y, z, Math.cos(a), r() * 1.6 - .8, Math.sin(a), .1 + r() * .05]), r); if (i % 2) k.bulb(x * 1.18, y, z * 1.18, PALETTES.warm[i % 3], .16); }
    // two petal bowls: snow, greens and ornaments inside, ice hanging from every petal
    for (const [R, y, c, n] of [[.98, 2.0, STONE, 11], [.62, 2.52, BRONZE, 7]]) {
      k.add('solid', bowl(R), 0, y, 0, c);
      const heap = new T.SphereGeometry(R * .88, 28, 8, 0, TAU, 0, Math.PI / 2); heap.scale(1, .24, 1); k.add('snow', heap, 0, y - R * .05, 0, 0xe2ebf8);
      ring(PETALS, (a, i) => {
        const e = R * 1.07, x = Math.cos(a), z = Math.sin(a);
        for (let j = -2; j <= 2; j++) { // icicles
          const b = a + j * .085, l = R * (.16 + r() * .32) * (1 - Math.abs(j) * .2) + .06, g = icicle(l, .014 + R * .02, r), q = e - Math.abs(j) * R * .018;
          k.add('ice', g, Math.cos(b) * q, y + R * .03, Math.sin(b) * q, 0xe6f3ff);
          if (j % 2 === 0) k.bulb(Math.cos(b) * q, y + R * .03 - l, Math.sin(b) * q, PALETTES.cool[(i + j + 3) % 3], .13, 1);
        }
        k.add('snow', ball(R * .17, R * .06 + .01, R * .21, 20), x * R * .95, y + R * .115, z * R * .95, 0xdfe8f5, 0, -a, 0); for (let j = -4; j <= 4; j++) k.add('solid', ball(.012 + R * .008, .012 + R * .008, .012 + R * .008, 10), Math.cos(a + j * .058) * R * (1.075 - Math.abs(j) * .009), y + R * .035, Math.sin(a + j * .058) * R * (1.075 - Math.abs(j) * .009), c);
        for (let j = -1; j <= 1; j++) k.bulb(Math.cos(a + j * .17) * e * .99, y + R * .13, Math.sin(a + j * .17) * e * .99, PALETTES.gold[(i + j + 3) % 3], .19);
      });
      for (let i = 0; i < n; i++) { const a = i / n * TAU + .2, q = R * .56, s = R * .125, [col, hex] = [[0xc4161f, '#ff4a38'], [0xd9a441, '#ffc45c'], [0xe9e4da, '#fff0d0']][i % 3]; bauble(Math.cos(a) * q, y + R * .2, Math.sin(a) * q, s, col, hex); }
      if (n) ring(n * 3, a => { const g = new T.ConeGeometry(.035 + R * .03, R * .34, 6); k.add('solid', g, Math.cos(a) * R * .72, y + R * .12, Math.sin(a) * R * .72, 0x101f16, Math.sin(a) * .8, 0, -Math.cos(a) * .8); k.sprigs([0, 1, 2, 3].map(() => [Math.cos(a) * R * .66, y + R * .12, Math.sin(a) * R * .66, Math.cos(a) * .8, .8, Math.sin(a) * .8, R * .34]), r); });
    }
    // water caught mid-fall: frozen sheets from each bowl to the one below
    for (const [r0, y0, r1, y1, n] of [[.66, 2.53, .8, 2.06, 30], [1.03, 1.97, 1.2, .52, 44]]) { const g = turned([[r0, y0], [r0 + (r1 - r0) * .55, y0 - (y0 - y1) * .16], [r0 + (r1 - r0) * .85, y0 - (y0 - y1) * .5], [r1, y1]], n * 6, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), t = (y0 - p.getY(i)) / (y0 - y1), s = 1 + .03 * Math.cos(a * n + Math.sin(t * 6) * .7) + .02 * Math.sin(a * 13 + t * 5), hang = .35 + .65 * Math.abs(Math.sin(a * PETALS / 2 + 1.57)) ** .6 * (.8 + .2 * Math.sin(a * 29)); p.setXYZ(i, p.getX(i) * s, y0 - (y0 - p.getY(i)) * (n > 40 ? hang * .8 : 1), p.getZ(i) * s); } g.computeVertexNormals(); k.add('ice', g, 0, 0, 0, 0xcfe6ff); }
    // star above the little fir in the top bowl
    for (const w of [0, 1]) for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = .17 * (Math.abs(((i / 40 * 5) % 1) - .5) * 1.25 + .3); k.bulb(Math.sin(a) * q * w, 3.7 + Math.cos(a) * q, Math.sin(a) * q * (1 - w), '#ffe2a0', .1, 0); }
    k.bulb(0, 3.7, 0, '#ffc860', .7, 1);
    // oversized glass ornaments resting in the snow among the firs
    ring(6, (a, i) => { const [c, hex] = [[0xd01c26, '#ff4030'], [0xe0aa48, '#ffc050'], [0x2f9a52, '#58e07c']][i % 3]; for (const [o, q, s] of [[.72, 2.3, .23], [.95, 1.75, .16], [.55, 1.6, .13]]) { const x = Math.cos(a + o) * q, z = Math.sin(a + o) * q; bauble(x, .5 + s * .8, z, s, c); k.bulb(x + s * .9, .56, z + s * .9, hex, .16).cyl('gloss', s * .2, s * .24, s * .26, x, .5 + s * 1.86, z, 0xd9b45e, 24).add('gloss', new T.TorusGeometry(s * .16, s * .035, 10, 24), x, .5 + s * 2.1, z, 0xd9b45e); } });
    k.spill(0, 0, 12, '#ffbe80', .5).spill(0, 0, 4.5, '#ffdcb4', .2).round(0, 0, 3.4);
    // planters and benches round the plaza
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, x = Math.cos(a) * 5.7, z = Math.sin(a) * 5.7; { const g = turned([[.34, 0], [.35, .06], [.24, .1], [.2, .16], [.3, .24], [.43, .38], [.46, .52], [.42, .62], [.46, .66], [.53, .7], [.52, .75], [.44, .76], [.42, .68], [0, .66]], 96, 70), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const y = p.getY(q), w = y > .22 && y < .6 ? 1 + .035 * Math.abs(Math.cos(Math.atan2(p.getZ(q), p.getX(q)) * 9)) : 1; p.setX(q, p.getX(q) * w); p.setZ(q, p.getZ(q) * w); } g.computeVertexNormals(); k.add('solid', shaded(g, worn), x, 0, z, 0xc2bcae); } k.spill(x, z, 3, SPILL.red, .22).solid(x, z, .5, .5); }
    for (const s of [-1, 1]) k.at(s * 6.7, 0, 0, s > 0 ? Math.PI : 0, () => { for (let j = 0; j < 4; j++) k.box('wood', .1, .04, 1.8, -.2 + j * .13, .45, 0, 0x4a3a2c).box('wood', .03, .09, 1.8, -.34 - j * .02, .58 + j * .12, 0, 0x4a3a2c); k.snow(.5, .16, 1.75, 0, .54, 0); for (const z of [-.8, .8]) k.box('solid', .5, .45, .06, 0, .22, z, 0x1b1d20); k.solid(0, 0, .4, 1); });
  });
}
