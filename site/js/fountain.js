// The park's tiered fountain, modelled from photos and dressed for winter: the water is off, so ice, greens and light stand in for it.
import * as T from '../vendor/three.min.js';
import { height, rng } from './layout.js';
import { PALETTES, SPILL } from './lights.js';

const PETALS = 12, TAU = Math.PI * 2;
const STONE = 0xdcd9d2, BRONZE = 0xb39a72, WALL = 0xe2ddd0;
const lathe = (pts, n = 48) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n);
// 1 at the middle of a petal, 0 in the crease between two
const petal = a => Math.abs(Math.cos(a * PETALS / 2)) ** .7;

// A deep bowl whose sides are carved into petals that curl over at the rim.
function bowl(R) {
  const g = lathe([[R * .2, -R * .62], [R * .3, -R * .6], [R * .5, -R * .5], [R * .72, -R * .34], [R * .89, -R * .15], [R * .97, -R * .03], [R * 1.02, R * .03], [R * .98, R * .07], [R * .9, R * .03], [R * .72, -R * .08], [0, -R * .14]], PETALS * 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), d = Math.hypot(x, z), w = Math.min(1, d / R) ** 2, k = petal(Math.atan2(z, x)), s = 1 + (k - .6) * .15 * w;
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
    k.add('solid', shaded(lathe([[B - .02, 0], [B, .02], [B, .68], [B + .1, .7], [B + .12, .74], [B + .12, .84], [B - .32, .84], [B - .34, .8], [B - .34, .1]], 144), (x, y, z) => { const a = Math.atan2(z, x); return Math.hypot(x, z) < B - .1 ? .5 : (y > .69 ? .95 : .42 + .5 * y) * (.93 + .05 * Math.sin(a * 23) + .04 * Math.sin(a * 67 + y * 5)); }), 0, 0, 0, WALL);
    ring(10, a => k.box('solid', .47, .012, .02, Math.cos(a) * (B - .1), .845, Math.sin(a) * (B - .1), 0x7d7566, 0, -a, 0).box('solid', .012, .1, .02, Math.cos(a) * (B + .125), .79, Math.sin(a) * (B + .125), 0x7d7566, 0, -a, 0));
    { const g = new T.CircleGeometry(B - .33, 48); k.add('snow', g, 0, .5, 0, 0xe2ebf8, -Math.PI / 2, 0, 0); }
    // garland of greens over the coping, with lights, berries and bows
    { const g = new T.TorusGeometry(B - .08, .13, 10, 760), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), v = Math.atan2(p.getZ(i), Math.hypot(p.getX(i), p.getY(i)) - B + .08), n = .22 * Math.sin(a * 97 + v * 3) + .16 * Math.sin(a * 181 - v * 5) + .1 * Math.sin(a * 41), q = 1 + n * .13 * Math.cos(v) / B; p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * (1 + n)); }
      g.computeVertexNormals(); k.add('solid', g, 0, .87, 0, 0x101f16, Math.PI / 2, 0, 0); }
    k.sprigs(Array.from({ length: 2600 }, () => { const a = r() * TAU, e = r() * 2.6 - .3, c = Math.cos(e), q = B - .08 + c * .09, s = r() < .5 ? .8 : -.8; return [Math.cos(a) * q, .88 + Math.sin(e) * .09, Math.sin(a) * q, Math.cos(a) * c - Math.sin(a) * s, Math.sin(e), Math.sin(a) * c + Math.cos(a) * s, .13 + r() * .08]; }), r);
    ring(230, (a, i) => { const e = r() * 2.4 - .1, q = B - .08 + Math.cos(e) * .2; k.bulb(Math.cos(a) * q, .89 + Math.sin(e) * .2, Math.sin(a) * q, PALETTES.warm[i % 3], .2, i % 4 ? 0 : 1); });
    ring(60, a => { const q = B + .05 + r() * .05; k.add('gloss', new T.SphereGeometry(.035, 8, 6), Math.cos(a) * q, .84 + r() * .1, Math.sin(a) * q, 0xc21a22); });
    ring(8, a => k.at(Math.cos(a + .39) * (B + .16), .84, Math.sin(a + .39) * (B + .16), -(a + .39), () => {
      for (const s of [-1, 1]) { const g = new T.SphereGeometry(.17, 10, 7); g.scale(.4, .62, 1); k.add('solid', g, .02, .03 + .02, s * .16, 0xb3151e, s * -.35, 0, 0).box('solid', .025, .42, .09, .02, -.22, s * .09, 0x98111a, s * .22, 0, 0); }
      k.add('solid', new T.SphereGeometry(.07, 8, 6), .05, .03, 0, 0xc71c26);
    }));
    ring(120, (a, i) => { for (let j = 0; j < 1 + (i * 7 % 4); j++) k.bulb(Math.cos(a) * (B + .14), .68 - j * .13, Math.sin(a) * (B + .14), PALETTES.cool[i % 3], .13, 1); });
    // square bronze plinth with its arched opening, then the fluted column and scrolled collar
    k.add('solid', shaded(new T.BoxGeometry(.92, .42, .92, 6, 5, 6), (x, y, z, nx, ny, nz) => (.62 + .25 * Math.abs(nx) + .12 * ny) * (.6 + .9 * (y + .21))), 0, .62, 0, BRONZE).snow(.98, .07, .98, 0, .85, 0);
    ring(4, a => { const x = Math.cos(a) * .462, z = Math.sin(a) * .462, g = new T.CircleGeometry(.15, 16, 0, Math.PI); k.add('solid', g, x, .5, z, 0x120d08, 0, Math.PI / 2 - a, 0); });
    k.add('solid', lathe([[.36, .84], [.38, .88], [.36, .93], [.29, .95], [.31, 1], [.25, 1.04]]), 0, 0, 0, BRONZE);
    { const g = new T.CylinderGeometry(.215, .245, .5, 96, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), s = 1 - .075 * Math.max(0, Math.cos(a * 16)); p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); } g.computeVertexNormals(); k.add('solid', shaded(g, (x, y, z) => .85 - .6 * Math.max(0, Math.cos(Math.atan2(z, x) * 16)) - .15 * (y + .25)), 0, 1.28, 0, STONE); }
    k.add('solid', lathe([[.22, 1.52], [.27, 1.54], [.27, 1.58], [.24, 1.6], [.33, 1.67], [.33, 1.72], [.2, 1.74]]), 0, 0, 0, STONE);
    ring(4, a => k.cyl('solid', .075, .075, .13, Math.cos(a + .785) * .31, 1.62, Math.sin(a + .785) * .31, STONE, 14, 0, -(a + .785), Math.PI / 2));
    k.add('solid', lathe([[.16, 1.95], [.2, 1.98], [.17, 2.05], [.23, 2.1], [.25, 2.16], [.12, 2.2]]), 0, 0, 0, BRONZE);
    // garland winding up the column
    for (let i = 0; i < 90; i++) { const t = i / 90, a = t * TAU * 2.5, x = Math.cos(a) * .3, z = Math.sin(a) * .3, y = .98 + t * .55, g = new T.SphereGeometry(.055 + r() * .025, 6, 4); k.add('solid', g, x, y, z, 0x101f16); k.sprigs(Array.from({ length: 11 }, () => [x, y, z, Math.cos(a), r() * 1.6 - .8, Math.sin(a), .1 + r() * .05]), r); if (i % 2) k.bulb(x * 1.18, y, z * 1.18, PALETTES.warm[i % 3], .16); }
    // two petal bowls: snow, greens and ornaments inside, ice hanging from every petal
    for (const [R, y, c, n] of [[.98, 2.0, STONE, 11], [.62, 2.52, BRONZE, 7]]) {
      k.add('solid', bowl(R), 0, y, 0, c);
      const heap = new T.SphereGeometry(R * .88, 28, 8, 0, TAU, 0, Math.PI / 2); heap.scale(1, .24, 1); k.add('snow', heap, 0, y - R * .05, 0, 0xe2ebf8);
      ring(PETALS, (a, i) => {
        const e = R * 1.07, x = Math.cos(a), z = Math.sin(a);
        for (let j = -2; j <= 2; j++) { // icicles
          const b = a + j * .085, l = R * (.16 + r() * .32) * (1 - Math.abs(j) * .2) + .06, g = new T.ConeGeometry(.012 + R * .017, l, 6), q = e - Math.abs(j) * R * .018;
          k.add('ice', g, Math.cos(b) * q, y + R * .03 - l / 2, Math.sin(b) * q, 0xd9ecff, Math.PI, 0, 0);
          if (j % 2 === 0) k.bulb(Math.cos(b) * q, y + R * .03 - l, Math.sin(b) * q, PALETTES.cool[(i + j + 3) % 3], .13, 1);
        }
        k.snow(R * .3, R * .07 + .02, R * .36, x * R * .96, y + R * .13, z * R * .96, 0, -a, 0);
        for (let j = -1; j <= 1; j++) k.bulb(Math.cos(a + j * .17) * e * .99, y + R * .13, Math.sin(a + j * .17) * e * .99, PALETTES.gold[(i + j + 3) % 3], .19);
      });
      for (let i = 0; i < n; i++) { const a = i / n * TAU + .2, q = R * .56, s = R * .125, [col, hex] = [[0xc4161f, '#ff4a38'], [0xd9a441, '#ffc45c'], [0xe9e4da, '#fff0d0']][i % 3]; bauble(Math.cos(a) * q, y + R * .2, Math.sin(a) * q, s, col, hex); }
      if (n) ring(n * 3, a => { const g = new T.ConeGeometry(.035 + R * .03, R * .34, 6); k.add('solid', g, Math.cos(a) * R * .72, y + R * .12, Math.sin(a) * R * .72, 0x101f16, Math.sin(a) * .8, 0, -Math.cos(a) * .8); k.sprigs([0, 1, 2, 3].map(() => [Math.cos(a) * R * .66, y + R * .12, Math.sin(a) * R * .66, Math.cos(a) * .8, .8, Math.sin(a) * .8, R * .34]), r); });
    }
    // star above the little fir in the top bowl
    for (const w of [0, 1]) for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, q = .17 * (Math.abs(((i / 40 * 5) % 1) - .5) * 1.25 + .3); k.bulb(Math.sin(a) * q * w, 3.7 + Math.cos(a) * q, Math.sin(a) * q * (1 - w), '#ffe2a0', .1, 0); }
    k.bulb(0, 3.7, 0, '#ffc860', .7, 1);
    // oversized glass ornaments resting in the snow among the firs
    ring(6, (a, i) => { const [c, hex] = [[0xd01c26, '#ff4030'], [0xe0aa48, '#ffc050'], [0x2f9a52, '#58e07c']][i % 3]; for (const [o, q, s] of [[.72, 2.3, .23], [.95, 1.75, .16], [.55, 1.6, .13]]) { const x = Math.cos(a + o) * q, z = Math.sin(a + o) * q; bauble(x, .5 + s * .8, z, s, c); k.bulb(x + s * .9, .56, z + s * .9, hex, .16).cyl('solid', s * .22, s * .22, s * .25, x, .5 + s * 1.85, z, 0xc9a54e, 8); } });
    k.spill(0, 0, 12, '#ffbe80', .5).spill(0, 0, 4.5, '#ffdcb4', .2).round(0, 0, 3.4);
    // planters and benches round the plaza
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, x = Math.cos(a) * 5.7, z = Math.sin(a) * 5.7; k.cyl('solid', .5, .36, .7, x, .35, z, 0xc2bcae, 14); k.spill(x, z, 3, SPILL.red, .22).solid(x, z, .5, .5); }
    for (const s of [-1, 1]) k.at(s * 6.7, 0, 0, s > 0 ? Math.PI : 0, () => { for (let j = 0; j < 4; j++) k.box('wood', .1, .04, 1.8, -.2 + j * .13, .45, 0, 0x4a3a2c).box('wood', .03, .09, 1.8, -.34 - j * .02, .58 + j * .12, 0, 0x4a3a2c); k.snow(.5, .16, 1.75, 0, .54, 0); for (const z of [-.8, .8]) k.box('solid', .5, .45, .06, 0, .22, z, 0x1b1d20); k.solid(0, 0, .4, 1); });
  });
}
