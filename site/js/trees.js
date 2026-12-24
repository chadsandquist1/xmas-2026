// Evergreens are folded bough cards around a trunk; hardwoods are grown branch by branch.
import * as T from '../vendor/three.min.js';
import { rng, height } from './layout.js';
import { canvas, tex, lit } from './materials.js';

// One bough: a stem, side shoots, twigs on those, and needles about 4 cm long on a full-size tree, with snow lying in clumps.
let boughTex;
function boughTexture() {
  if (boughTex) return boughTex;
  const r = rng(21);
  return boughTex = tex(canvas(1024, 1024, (g, w, h) => {
    g.lineCap = 'round';
    const mid = h * .54, greens = ['#14261a', '#1c3623', '#27472e', '#33583a', '#1d3a30', '#45684a'], batch = greens.map(() => []), sticks = [], tips = [];
    const needles = (x, y, a, len) => { for (let t = 0; t < len; t += 3.4) for (const s of [-1, 1]) { const b = a + s * (.5 + r() * .5), L = (8 + r() * 6) * (1 - t / len * .35), X = x + Math.cos(a) * t, Y = y + Math.sin(a) * t; batch[r() * 6 | 0].push(X, Y, X + Math.cos(b) * L, Y + Math.sin(b) * L); } tips.push([x, y, a, len]); sticks.push([x, y, a, len, 1.6]); };
    const shoot = (x, y, a, len) => { sticks.push([x, y, a, len, 3.4]); needles(x + Math.cos(a) * len * .25, y + Math.sin(a) * len * .25, a, len * .75);
      for (let t = 14, s = 1; t < len - 10; t += 17 + r() * 8, s = -s) needles(x + Math.cos(a) * t, y + Math.sin(a) * t, a + s * (.62 + r() * .25), Math.min(78, (len - t) * .5 + 20) * (.75 + r() * .4)); };
    for (let x = 12, s = 1; x < w - 70; x += 27 + r() * 11, s = -s) shoot(x, mid, s * (.86 - x / w * .3) + (r() - .5) * .16, (1 - (x / w) ** 1.7 * .82) * h * .47 * (.7 + r() * .34) * Math.min(1, .5 + x / 300));
    shoot(w * .55, mid, 0, w * .42); sticks.push([0, mid, 0, w * .9, 7]);
    g.strokeStyle = '#33261a'; for (const [x, y, a, len, wd] of sticks) { g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); }
    g.lineWidth = 1.9; batch.forEach((q, i) => { g.strokeStyle = greens[i]; g.beginPath(); for (let j = 0; j < q.length; j += 4) { g.moveTo(q[j], q[j + 1]); g.lineTo(q[j + 2], q[j + 3]); } g.stroke(); });
    // snow lies along the shoots in broken lumps, blue-grey below and white on top
    for (const [c, dx, dy, k] of [['rgba(120,138,170,.85)', 2, 2.5, 1.05], ['rgba(206,217,234,.95)', 0, 0, .9], ['#f3f6fb', -1, -1.6, .55]]) { const q = rng(33); g.fillStyle = c; g.beginPath();
      for (const [x, y, a, len] of tips) { if (q() < .34) continue; const from = q() * .4; for (let t = len * from; t < len * .96; t += 5) { const u = q(), v = q(), patch = .55 * (Math.sin((x + Math.cos(a) * t) * .083) + Math.sin((y + Math.sin(a) * t) * .071 + x * .023)), R = (1.4 + u * 3.2) * k * (1 + Math.max(0, patch) * .75); if (v < .42 - patch * .3) continue; const X = x + Math.cos(a) * t + (u - .5) * 9 + dx, Y = y + Math.sin(a) * t + (v - .5) * 9 + dy; g.moveTo(X + R, Y); g.ellipse(X, Y, R * 1.3, R * .8, a, 0, 6.3); } }
      g.fill(); }
    g.fillStyle = '#3b2c20'; g.fillRect(0, 0, w, 52); // strip used by the trunk
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < .5 ? '#2a1e15' : '#574434'; g.fillRect(r() * w, 0, 1 + r() * 3, 52); }
  }), { aniso: 8 });
}

function twigTexture() {
  const r = rng(5);
  return tex(canvas(512, 512, (g, w, h) => {
    const grow = (x, y, a, len, wd, lv) => {
      const n = 7; let px = x, py = y, aa = a;
      for (let i = 0; i < n; i++) {
        const nx = px + Math.cos(aa) * len / n, ny = py + Math.sin(aa) * len / n, q = wd * (1 - .6 * i / n);
        g.strokeStyle = '#5a5048'; g.lineWidth = q; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
        g.strokeStyle = 'rgba(222,232,246,.8)'; g.lineWidth = q * .45; g.beginPath(); g.moveTo(px, py - q * .35); g.lineTo(nx, ny - q * .35); g.stroke();
        if (lv < 3 && i > 0) grow(nx, ny, aa + (i % 2 ? 1 : -1) * (.45 + r() * .5), len * (.58 - i * .045) * (.7 + r() * .5), q * .62, lv + 1);
        px = nx; py = ny; aa += (r() - .5) * .22 - (aa - a) * .2;
      }
    };
    g.lineCap = 'round'; grow(0, h / 2, 0, w * .9, 5, 0);
  }), { aniso: 8 });
}

class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u, v, c = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c, c, c); return this.p.length / 3 - 1; }
  build() {
    const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('color', f(this.c, 3));
    g.setIndex(this.i); return g;
  }
}

// Unit-height evergreen. shape: 'fir' or 'column' (the arborvitae hedges)
export const firProfile = t => (1 - t) ** .86 * (1 - .16 * Math.exp(-t * 14)) + .022;
export const columnProfile = t => Math.min(1, .78 + t * 1.6) * (1 - Math.max(0, (t - .12) / .89) ** 1.75);
function evergreen(seed, shape, low, tiny) {
  const r = rng(seed), G = new Geo(), column = shape === 'column';
  const N = column ? (tiny ? 40 : low ? 84 : 380) : (tiny ? 40 : low ? 96 : 400), along = low ? 1 : 3, big = tiny ? 2.3 : low ? 1.5 : .92;
  for (let b = 0; b < N; b++) {
    // boughs spiral up the trunk, thinning toward the tip
    const u = (b + .5) / N, t = column ? u : 1 - (1 - u) ** .78, prof = column ? columnProfile(t) : firProfile(t);
    const y = (column ? -.03 : .075) + t * (column ? .975 : .885) + (r() - .5) * .02, a = b * 2.39996 + (r() - .5) * .5;
    const len = column ? .135 * prof * (.85 + r() * .25) + .012 : .235 * prof * (.74 + r() * .36) + .012, wid = (column ? .075 : Math.max(.034, len * .62)) * big;
    const ca = Math.cos(a), sa = Math.sin(a), rise = column ? .45 : -.16 + .62 * t ** 2 + (r() - .5) * .16, roll = (r() - .5) * (column ? 1.5 : .5), own = .62 + .76 * ((b * .7548) % 1), lap = column ? .3 * ((b * .5698) % 1) : 0, ids = [];
    for (let i = 0; i <= along; i++) {
      const s = i / along, out = .003 + len * s, dy = rise * len * s - (column ? 0 : .3 * len * s * s * (1 - t) - .12 * len * s ** 3);
      for (let j = -1; j <= 1; j++) {
        const side = j * wid * .5, fold = -Math.abs(j) * wid * (column ? .15 : .24) + j * roll * wid * .5;
        const nx = ca * .8 - sa * j * .4, nz = sa * .8 + ca * j * .4, ny = .6, m = Math.hypot(nx, ny, nz);
        ids.push(G.v(ca * out - sa * side, y + dy + fold, sa * out + ca * side, nx / m, ny / m, nz / m, lap + s * (1 - lap), .04 + (j + 1) * .43, (.34 + .66 * s ** .9) * own));
      }
    }
    for (let i = 0; i < along; i++) for (let j = 0; j < 2; j++) { const q = ids[0] + i * 3 + j; G.i.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  }
  const s = low ? 4 : 7, b = G.p.length / 3;
  for (let i = 0; i <= s; i++) { const a = i / s * 6.2832, c = Math.cos(a), z = Math.sin(a); G.v(c * .013, -.02, z * .013, c, 0, z, i / s, .985, .8); G.v(c * .002, .93, z * .002, c, 0, z, i / s, .97, .12); }
  for (let i = 0; i < s; i++) G.i.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3);
  return G.build();
}

// Canvas edges fade through black; dividing by coverage restores the leaf colour.
function cleanEdges(mat) {
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = s => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    diffuseColor.rgb /= clamp(diffuseColor.a, .2, 1.);
    { vec2 tx = vMapUv * 1024.; float mip = max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); diffuseColor.a *= 1. + mip * .22; } // fine needles would otherwise vanish with distance`); };
  const key = mat.customProgramCacheKey(); mat.customProgramCacheKey = () => key + 'edges';
  return mat;
}

// Unit-height hardwood. Near and far versions share a skeleton because each branch seeds its own randomness.
function hardwood(seed, low) {
  const wood = new Geo(), twigs = new Geo(), anchors = [];
  const up = new T.Vector3(0, 1, 0);
  const grow = (id, pos, dir, len, rad, level) => {
    const r = rng(id), segs = low ? 2 : [5, 5, 4, 3][level], sides = low ? 3 : [8, 6, 4, 3][level];
    const bend = new T.Vector3(r() - .5, r() * .5, r() - .5).multiplyScalar(level ? .9 : .28), d = dir.clone(), p = pos.clone(), kids = [[], []];
    const right = new T.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? new T.Vector3(1, 0, 0) : up).normalize(), base = wood.p.length / 3, rings = [];
    // walk in fine steps so both detail levels follow the same curve
    const N = 20, spine = [p.clone()], dirs = [d.clone()];
    for (let i = 0; i < N; i++) { d.addScaledVector(bend, 1 / N).addScaledVector(up, (level ? .32 : 0) / N).normalize(); p.addScaledVector(d, len / N); spine.push(p.clone()); dirs.push(d.clone()); }
    for (let i = 0; i <= segs; i++) {
      const q = Math.round(i / segs * N), c = spine[q], dd = dirs[q], R = rad * (1 - .55 * i / segs) * (level === 0 && i === 0 ? 1.45 : 1);
      const e1 = right.clone().addScaledVector(dd, -right.dot(dd)).normalize(), e2 = new T.Vector3().crossVectors(dd, e1);
      for (let k = 0; k <= sides; k++) { const a = k / sides * 6.2832, nx = e1.x * Math.cos(a) + e2.x * Math.sin(a), ny = e1.y * Math.cos(a) + e2.y * Math.sin(a), nz = e1.z * Math.cos(a) + e2.z * Math.sin(a); wood.v(c.x + nx * R, c.y + ny * R, c.z + nz * R, nx, ny, nz, k / sides, i / segs); }
    }
    for (let i = 0; i < segs; i++) for (let k = 0; k < sides; k++) { const q = base + i * (sides + 1) + k; wood.i.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); }
    if (level <= 2) anchors.push({ spine, rad, len, level });
    if (level === 3 || (low && level === 2)) {
      const n = low ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const o = spine[Math.round(N * (i / n))], L = low ? .3 : .19, a = i * 2.4 + r(), dd = dirs[N].clone().add(new T.Vector3(Math.cos(a) * .55, .15, Math.sin(a) * .55)).normalize();
        const s1 = new T.Vector3().crossVectors(dd, new T.Vector3(Math.cos(a), .3, Math.sin(a))).normalize(), b = twigs.p.length / 3, m = dd;
        for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) twigs.v(o.x + m.x * u * L + s1.x * (v - .5) * L, o.y + m.y * u * L + s1.y * (v - .5) * L, o.z + m.z * u * L + s1.z * (v - .5) * L, 0, 1, 0, u, v);
        twigs.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
      return;
    }
    const n = [5, 4, 3][level], off = r() * 6.28;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, t = last ? 1 : (level ? .35 : .5) + (level ? .6 : .48) * i / n, q = Math.round(t * N), a = off + i * 2.4;
      const e = new T.Vector3(Math.cos(a), 0, Math.sin(a)); e.addScaledVector(dirs[q], -e.dot(dirs[q])).normalize();
      const spread = last ? .25 : .62 + r() * .4;
      grow(id * 31 + i * 7 + 1, spine[q], dirs[q].clone().multiplyScalar(Math.cos(spread)).addScaledVector(e, Math.sin(spread)).normalize(), len * (level ? .62 : .74) * (.8 + r() * .35), rad * (last ? .5 : .42) * (level ? 1 : 1.05), level + 1);
    }
  };
  grow(seed, new T.Vector3(0, -.01, 0), new T.Vector3(.03, 1, .02).normalize(), .4, .019, 0);
  return { wood: wood.build(), twigs: twigs.build(), anchors };
}

const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), Y = new T.Vector3(0, 1, 0);

const foliage = (map, spill) => cleanEdges(lit(new T.MeshLambertMaterial({ map, alphaTest: .3, alphaToCoverage: true, side: T.DoubleSide, vertexColors: true }), { spill, leaf: true }));
export const leafMaterial = () => foliage(boughTexture(), 1.3);

export class Forest {
  // trees: {x, z, h, kind: 'fir'|'column'|'bare', yaw, tint, wide}
  constructor(scene, trees, nearDist, midDist) {
    this.near = nearDist; this.mid = midDist;
    const bough = foliage(boughTexture(), 1.5), twig = foliage(twigTexture(), .9);
    const bark = lit(new T.MeshLambertMaterial({ color: 0x4a4541, vertexColors: true }), { spill: .95, snowTop: .42, bark: true });
    this.sets = [];
    this.anchors = [];
    const add = (kind, variant, parts) => {
      const list = trees.filter(t => t.kind === kind && t.variant === variant);
      if (!list.length) return;
      const mk = lod => parts[lod].map(([geo, mat]) => {
        const m = new T.InstancedMesh(geo, mat, list.length);
        m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false;
        m.setColorAt(0, new T.Color(1, 1, 1)); scene.add(m); return m;
      });
      for (const t of list) {
        t.y = height(t.x, t.z) + (t.lift ?? -.12);
        t.matrix = new T.Matrix4().compose(V.set(t.x, t.y, t.z), Q.setFromAxisAngle(Y, t.yaw), S.set(t.h * t.wide, t.h, t.h * t.wide));
        t.sphere = new T.Sphere(new T.Vector3(t.x, t.y + t.h * .5, t.z), t.h * .62);
      }
      this.sets.push({ list, lods: parts.map((_, i) => mk(i)) });
    };
    for (let v = 0; v < 3; v++) {
      trees.forEach((t, i) => { if (t.variant === undefined) t.variant = i % 3; });
      add('fir', v, [[[evergreen(100 + v, 'fir', false), bough]], [[evergreen(100 + v, 'fir', true), bough]], [[evergreen(100 + v, 'fir', true, true), bough]]]);
      const hi = hardwood(41 + v * 13, false), lo = hardwood(41 + v * 13, true);
      this.anchors[v] = hi.anchors;
      add('bare', v, [[[hi.wood, bark], [hi.twigs, twig]], [[lo.wood, bark], [lo.twigs, twig]]]);
      add('column', v, [[[evergreen(200 + v, 'column', false), bough]], [[evergreen(200 + v, 'column', true), bough]], [[evergreen(200 + v, 'column', true, true), bough]]]);
    }
    this.frustum = new T.Frustum();
    this.showAll();
  }
  fill(test) {
    for (const { list, lods } of this.sets) {
      const n = lods.map(() => 0);
      for (const t of list) {
        const lod = Math.min(test(t), lods.length - 1);
        if (lod < 0) continue;
        for (const m of lods[lod]) { m.setMatrixAt(n[lod], t.matrix); m.setColorAt(n[lod], t.tint); }
        n[lod]++;
      }
      lods.forEach((ms, l) => ms.forEach(m => { m.count = n[l]; m.visible = n[l] > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }));
    }
  }
  showAll() { this.fill(() => 1); } // used once, while the moon shadows are drawn
  update(cam) {
    this.frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const p = cam.position, n2 = this.near ** 2, m2 = this.mid ** 2;
    this.fill(t => this.frustum.intersectsSphere(t.sphere) ? ((t.x - p.x) ** 2 + (t.z - p.z) ** 2 < n2 ? 0 : (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < m2 ? 1 : 2) : -1);
  }
}
