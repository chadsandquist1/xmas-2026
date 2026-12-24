// Evergreens are folded bough cards around a trunk; hardwoods are grown branch by branch.
import * as T from '../vendor/three.min.js';
import { rng, height } from './layout.js';
import { canvas, tex, lit } from './materials.js';

function boughTexture() {
  const r = rng(21);
  return tex(canvas(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.lineCap = 'round';
    const mid = h * .54, needle = (x, y, a, len, c) => { g.strokeStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); };
    const greens = ['#16301f', '#1f4229', '#2a5535', '#34633f', '#22483a'];
    const twig = (x0, y0, ang, len) => {
      g.lineWidth = 3; g.strokeStyle = '#3a2a1c'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len); g.stroke();
      g.lineWidth = 2.6;
      for (let t = 0; t < 1; t += 2.2 / len) for (const s of [-1, 1])
        needle(x0 + Math.cos(ang) * len * t, y0 + Math.sin(ang) * len * t, ang + s * (.55 + r() * .4), 15 + r() * 9, greens[(r() * 5) | 0]);
    };
    const twigs = [];
    for (let x = 14; x < w - 60; x += 21) for (const s of [-1, 1]) twigs.push([x, mid, s * (.72 - x / w * .25) + (r() - .5) * .12, (1 - (x / w) ** 1.6 * .8) * h * .5 * (.8 + r() * .2) * Math.min(1, .45 + x / 130)]);
    twigs.push([0, mid, 0, w * .95]);
    twigs.forEach(t => twig(...t));
    for (const [x, y, a, len] of twigs) for (let t = .1; t < .95; t += 4.5 / len) { // snow caught along each twig
      if (Math.sin(t * 9 + x * .13 + a * 5) + r() * 1.3 < .35) continue;
      g.lineWidth = 2.2 + r() * 2.4;
      for (const s of [-1, 1]) needle(x + Math.cos(a) * len * t, y + Math.sin(a) * len * t, a + s * (.35 + r() * .5), 6 + r() * 12, ['#a9bcd8', '#d3e0f3', '#eef4ff'][(r() * 3) | 0]);
    }
    g.fillStyle = '#3b2c20'; g.fillRect(0, 0, w, 26); // strip used by the trunk
    for (let i = 0; i < 90; i++) { g.fillStyle = r() < .5 ? '#2a1e15' : '#574434'; g.fillRect(r() * w, 0, 2, 26); }
  }), { aniso: 4 });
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
    const ca = Math.cos(a), sa = Math.sin(a), rise = column ? .45 : -.16 + .62 * t ** 2 + (r() - .5) * .16, roll = (r() - .5) * .5, ids = [];
    for (let i = 0; i <= along; i++) {
      const s = i / along, out = .003 + len * s, dy = rise * len * s - (column ? 0 : .3 * len * s * s * (1 - t) - .12 * len * s ** 3);
      for (let j = -1; j <= 1; j++) {
        const side = j * wid * .5, fold = -Math.abs(j) * wid * (column ? .15 : .24) + j * roll * wid * .5;
        const nx = ca * .8 - sa * j * .4, nz = sa * .8 + ca * j * .4, ny = .6, m = Math.hypot(nx, ny, nz);
        ids.push(G.v(ca * out - sa * side, y + dy + fold, sa * out + ca * side, nx / m, ny / m, nz / m, s, .04 + (j + 1) * .43, .34 + .66 * s ** .9));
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
  mat.onBeforeCompile = s => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb /= clamp(diffuseColor.a, .2, 1.);'); };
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

export class Forest {
  // trees: {x, z, h, kind: 'fir'|'column'|'bare', yaw, tint, wide}
  constructor(scene, trees, nearDist, midDist) {
    this.near = nearDist; this.mid = midDist;
    const foliage = (map, spill) => cleanEdges(lit(new T.MeshLambertMaterial({ map, alphaTest: .3, side: T.DoubleSide, vertexColors: true }), { spill }));
    const bough = foliage(boughTexture(), 1.5), twig = foliage(twigTexture(), .9);
    const bark = lit(new T.MeshLambertMaterial({ color: 0x4a4541, vertexColors: true }), { spill: .95, snowTop: .42 });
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
