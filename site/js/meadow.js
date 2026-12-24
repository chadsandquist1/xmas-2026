// A natural garden on the hillside south of the great tree: long winter grasses drifted among evergreens and a few boulders.
import * as T from '../vendor/three.min.js';
import { MEADOW, ROUTE, height, rng } from './layout.js';
import { lit, shared } from './materials.js';

// one clump: arching blades, and stems that end in a feathery seed head
function clump(seed, plume) {
  const r = rng(seed), p = [], n = [], c = [], idx = [];
  const blade = (a, reach, h, w, head) => {
    const ca = Math.cos(a), sa = Math.sin(a), tw = a + 1.57 + (r() - .5) * 1.6, tx = Math.cos(tw), tz = Math.sin(tw), S = head ? 6 : 4, b0 = p.length / 3, q0 = r() * .1, shade = .75 + r() * .4;
    for (let i = 0; i <= S; i++) {
      const u = i / S, out = q0 + reach * u ** 1.8, y = h * (u - (head ? .06 : .3 * reach / h) * u ** 3), wd = head ? (u > .6 ? .0062 * Math.sin((u - .6) / .4 * 2.9 + .12) + .0012 : .0014) : w * (1 - u) ** .7 + .0008;
      const k = (.28 + .72 * u) * shade, col = head && u > .6 ? [.86, .72, .52] : [.78, .58, .33], frost = Math.max(0, u - .55) * .5;
      for (const s of [-1, 1]) { p.push(ca * out + tx * wd * s, y, sa * out + tz * wd * s); n.push(ca * .4, .8, sa * .4); c.push(...col.map(v => v * k * (1 - frost) + .85 * frost)); }
    }
    for (let i = 0; i < S; i++) { const q = b0 + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  };
  for (let i = 0; i < 150; i++) blade(i * 2.4, .14 + r() * .62, .5 + r() * .5, .0022 + r() * .0018, false);
  for (let i = 0; i < plume; i++) blade(i * 2.4 + 1, .08 + r() * .26, .95 + r() * .35, 0, true);
  const g = new T.BufferGeometry(), f = a => new T.Float32BufferAttribute(a, 3);
  g.setAttribute('position', f(p)); g.setAttribute('normal', f(n)); g.setAttribute('color', f(c)); g.setIndex(idx); return g;
}

export function buildMeadow(scene, calm) {
  const r = rng(65), [cx, cz] = MEADOW.at, mat = lit(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { spill: 1.5, grain: 0 }), base = mat.onBeforeCompile;
  mat.onBeforeCompile = s => { base(s); if (calm) return; // a light wind crossing the garden
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 o = instanceMatrix[3].xz; float g = sin(uTime * .9 + o.x * .35 + o.y * .2) * .6 + sin(uTime * 2.3 + o.x * 1.7 + position.x * 5.) * .25; transformed.xz += vec2(.8, .5) * g * position.y * position.y * .07; }`); };
  mat.customProgramCacheKey = () => 'meadow' + calm;
  const spots = [[], [], []], end = ROUTE.at(-1);
  for (let i = 0, tries = 0; i < 230 && tries < 4000; tries++) {
    const a = r() * 6.283, q = Math.sqrt(r()), edge = 1 + .16 * Math.sin(a * 3 + 1) + .1 * Math.sin(a * 5), x = cx + Math.cos(a) * q * MEADOW.rx * edge, z = cz + Math.sin(a) * q * MEADOW.rz * edge;
    // nothing in the walk's closing view, even on a very wide screen
    if (end.p[0] - x < (end.p[1] - z) * 2.1) continue;
    // grasses grow in drifts, and leave room for the evergreens
    if (Math.sin(x * .9 + 2) + Math.sin(z * .8 + x * .3) < -.75 || MEADOW.evergreens.some(([dx, dz, h]) => Math.hypot(cx + dx - x, cz + dz - z) < .35 + h * .13)) continue;
    spots[(Math.sin(x * .5) + Math.sin(z * .6) > .2 ? 0 : 1) + (r() < .2 ? 1 : 0)].push([x, z]); i++;
  }
  spots.forEach((list, v) => {
    const m = new T.InstancedMesh(clump(300 + v, [46, 24, 8][v]), mat, list.length), M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), C = new T.Color();
    list.forEach(([x, z], i) => { const s = [1.5, 1.25, .95][v] * (.8 + r() * .45); m.setMatrixAt(i, M.compose(new T.Vector3(x, height(x, z) - .04, z), Q.setFromAxisAngle(Y, r() * 6.28), new T.Vector3(s, s, s))); m.setColorAt(i, C.setRGB(...[[1, .95, .85], [1.08, .82, .62], [.9, .92, .78]][v]).multiplyScalar(.85 + r() * .3)); });
    m.castShadow = true; m.frustumCulled = true; m.computeBoundingSphere(); scene.add(m);
  });
}
