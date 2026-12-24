// Santa's sleigh, parked in the snow with two pairs of lit reindeer in front. +x is forward.
import * as T from '../vendor/three.min.js';
import { PALETTES, SPILL } from './lights.js';

const RED = 0xa80f18, GOLD = 0xe0ad4a, curve = (pts, n) => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(n);

export function buildSleigh(k, x, y, z, ry, deer) {
  k.at(x, y, z, ry, () => {
    const under = curve([[-1.5, 1.72], [-1.36, 1.3], [-1.2, .82], [-.8, .52], [0, .45], [.7, .5], [1.12, .74], [1.34, 1.12], [1.62, 1.36]], 36);
    const rim = curve([[-1.5, 1.72], [-1.22, 1.62], [-.86, 1.24], [-.34, .98], [.3, .9], [.86, 1.02], [1.24, 1.3], [1.62, 1.36]], 36);
    const rail = (pts, s, t, mat, color) => { for (let i = 1; i < pts.length; i++) k.bar(mat, [pts[i - 1].x, pts[i - 1].y, s], [pts[i].x, pts[i].y, s], t, color); };
    const side = new T.Shape([...under, ...rim.slice(1, -1).reverse()].map(p => new T.Vector2(p.x, p.y)));
    for (const s of [-1, 1]) {
      const g = new T.ExtrudeGeometry(side, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 });
      k.add('gloss', g, 0, 0, s * .56 - .025, RED); rail(rim, s * .57, .055, 'gloss', GOLD); rail(under, s * .59, .03, 'gloss', GOLD);
      // gilded scrolls on the panel
      for (const [cx, cy, R, t0] of [[-.72, .82, .15, 0], [.62, .76, .13, 2.4], [-.05, .7, .1, 1]]) rail(Array.from({ length: 22 }, (_, i) => { const a = t0 + i * .42, q = R * (1 - i / 26); return { x: cx + Math.cos(a) * q, y: cy + Math.sin(a) * q }; }), s * .605, .017, 'gloss', GOLD);
      // iron runner, curling up at the front, on turned posts
      rail(curve([[-1.55, .1], [-1.2, .05], [0, .05], [1.3, .05], [1.8, .16], [2.08, .5], [1.98, .82], [1.74, .84], [1.7, .66], [1.82, .6]], 44), s * .5, .05, 'gloss', GOLD);
      for (const q of [-.9, 0, .85]) k.bar('gloss', [q, .05, s * .5], [q * .92, .56, s * .54], .045, GOLD);
      for (let i = 0; i < rim.length; i++) k.bulb(rim[i].x, rim[i].y + .04, s * .61, PALETTES.warm[i % 3], .15);
    }
    for (let i = 1; i < under.length; i++) { const a = under[i - 1], b = under[i], l = a.distanceTo(b); k.box('gloss', l + .012, .035, 1.12, (a.x + b.x) / 2, (a.y + b.y) / 2, 0, 0x7d0b12, 0, 0, Math.atan2(b.y - a.y, b.x - a.x)); }
    // tufted green bench, a throw of snow on it, and the sack behind
    k.add('solid', new T.RoundedBoxGeometry(.52, .2, 1.02, 3, .08), -.18, .82, 0, 0x1d4a2c).add('solid', new T.RoundedBoxGeometry(.16, .56, 1.02, 3, .07), -.5, 1.1, 0, 0x1d4a2c, 0, 0, .2).snow(.42, .07, .9, -.15, .93, 0);
    const sack = new T.SphereGeometry(.47, 30, 22), p = sack.attributes.position;
    for (let i = 0; i < p.count; i++) { const Y = p.getY(i) / .47, a = Math.atan2(p.getZ(i), p.getX(i)), q = (Y > .55 ? 1 - (Y - .55) * 1.1 : 1) * (1 + .06 * Math.sin(a * 7 + Y * 3) + .03 * Math.sin(a * 13)); p.setXYZ(i, p.getX(i) * q * .85, p.getY(i) * 1.15, p.getZ(i) * q * 1.12); }
    sack.computeVertexNormals(); k.add('solid', sack, -.92, 1.32, 0, 0x6d4a2c).add('gloss', new T.TorusGeometry(.2, .03, 8, 20), -.92, 1.72, 0, GOLD, Math.PI / 2, 0, 0);
    const gift = (gx, gy, gz, w, h, c, c2, a) => k.at(gx, gy, gz, a, () => k.box('gloss', w, h, w, 0, 0, 0, c).box('gloss', w + .012, h + .012, .05, 0, 0, 0, c2).box('gloss', .05, h + .012, w + .012, 0, 0, 0, c2).snow(w * .85, .035, w * .85, 0, h / 2 + .012, 0));
    gift(-.86, 1.86, .12, .26, .24, 0x1c5a8a, 0xf0f0f0, .5); gift(-.98, 1.82, -.2, .22, .28, 0x1f6b3a, GOLD, -.3); gift(-.72, 1.5, -.36, .24, .24, 0xe6e2da, 0xb3171f, .2); gift(-.7, 1.48, .38, .22, .3, GOLD, 0xb3171f, .7);
    gift(.62, .72, -.22, .36, .3, 0x1f6b3a, 0xe8d9a8, .3); gift(.66, .7, .26, .3, .26, 0x2c4f9a, 0xf0f0f0, -.2);
    // brass lamps at the dash
    for (const s of [-1, 1]) k.cyl('gloss', .03, .03, .22, 1.36, 1.42, s * .62, GOLD).cyl('glow', .055, .045, .13, 1.36, 1.59, s * .62, 0xffd08a, 10).add('gloss', new T.ConeGeometry(.08, .09, 10), 1.36, 1.7, s * .62, GOLD).bulb(1.36, 1.6, s * .62, '#ffc06a', .8);
    k.spill(0, 0, 4.6, SPILL.gold, .85).spill(.2, 1.6, 2.6, SPILL.warm, .5).solid(0, 0, 1.8, .7);
    // reins to the team
    for (const s of [-1, 1]) { const from = [1.4, 1.36, s * .3], to = [3.1, 1.12, s * .5], far = [5.1, 1.12, s * .5]; for (const [a, b] of [[from, to], [to, far]]) for (let i = 0; i < 8; i++) { const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - .5 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; k.bar('solid', at(i / 8), at((i + 1) / 8), .022, 0x5a1216); } }
  });
  const c = Math.cos(ry), s = Math.sin(ry); for (const d of [3.1, 5.1]) for (const o of [-.55, .55]) deer(k, x + c * d + s * o, z - s * d + c * o, ry, 1);
}
