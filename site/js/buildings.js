// Everything built by people: the house and yard, the neighbours, the museum, gazebo, fountain and displays.
import * as T from '../vendor/three.min.js';
import { LOT, PLAYSET, drawnHeight, height, rng, HOUSES, GARDEN, MEADOW, TG, WALKS, PLAZA, PATHS, LAWN_N, onConcrete } from './layout.js';
import { canvas, tex, lit } from './materials.js';
import { PALETTES, SPILL } from './lights.js';
import { buildHouse } from './house.js';
import { buildFountain } from './fountain.js';
import { buildSleigh } from './sleigh.js';
import { ball, tube } from './people.js';

const V = new T.Vector3();
export class Kit {
  constructor(mats, lights, glow, solids) { this.mats = mats; this.L = lights; this.glow = glow; this.solids = solids; this.bins = {}; this.stack = [new T.Matrix4()]; this.zone = 'a'; }
  get m() { return this.stack[this.stack.length - 1]; }
  at(x, y, z, ry, fn) { this.stack.push(this.m.clone().multiply(new T.Matrix4().makeRotationY(ry).setPosition(x, y, z))); fn(this); this.stack.pop(); return this; }
  world(x, y, z) { return V.set(x, y, z).applyMatrix4(this.m); }
  add(mat, geo, x, y, z, color = 0xffffff, rx = 0, ry = 0, rz = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    // optional baked shading: brightness for each point from its position and facing
    const sh = geo.userData.shade, P = g.attributes.position, N = g.attributes.normal, dim = sh && Array.from({ length: P.count }, (_, i) => sh(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)));
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z).premultiply(this.m));
    const n = g.attributes.position.count, c = new T.Color(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const q = dim ? dim[i] : 1; a[i * 3] = c.r * q; a[i * 3 + 1] = c.g * q; a[i * 3 + 2] = c.b * q; }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    (this.bins[this.zone + '|' + mat] ||= []).push(g);
    return this;
  }
  // evergreen sprigs: each entry is [x, y, z, direction x, y, z, length], leaning out from whatever they decorate
  sprigs(list, r) {
    const p = [], n = [], uv = [], a = new T.Vector3(), b = new T.Vector3(), w = new T.Vector3();
    for (const [x, y, z, dx, dy, dz, L] of list) {
      a.set(dx + (r() - .5) * .8, dy + (r() - .5) * .8, dz + (r() - .5) * .8).normalize(); b.crossVectors(a, w.set(r() - .5, r() - .5, r() - .5)).normalize().multiplyScalar(L * .4); a.multiplyScalar(L);
      for (const [u, v] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) { p.push(x + a.x * u + b.x * v, y + a.y * u + b.y * v, z + a.z * u + b.z * v); n.push(dx * .7, dy * .7 + .5, dz * .7); uv.push(.6 + u * .38, .46 + v * .15); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    return this.add('leaf', g, 0, 0, 0);
  }
  box(mat, w, h, d, x, y, z, color, rx, ry, rz, uvs = 1 / 1.2) {
    const g = new T.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); u.setXY(i, (ax > .5 ? p.getZ(i) : p.getX(i)) * uvs, (ay > .5 ? p.getZ(i) : p.getY(i)) * uvs); }
    return this.add(mat, g, x, y, z, color, rx, ry, rz);
  }
  snow(w, h, d, x, y, z, rx, ry, rz) { return this.add('snow', new T.RoundedBoxGeometry(w, h, d, 2, Math.min(h * .48, w * .3, d * .3)), x, y, z, 0xdfe8f5, rx, ry, rz); }
  cyl(mat, r0, r1, h, x, y, z, color, sides = 8, rx, ry, rz) { return this.add(mat, new T.CylinderGeometry(r0, r1, h, sides), x, y, z, color, rx, ry, rz); }
  bar(mat, a, b, t, color) { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new T.BoxGeometry(t, d.length(), t); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return this.add(mat, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, color); }
  bulb(x, y, z, hex, size, mode, ph) { const p = this.world(x, y, z); this.L.add(p.x, p.y, p.z, hex, size, mode, ph); return this; }
  string(a, b, pal, o) { const p = this.world(...a).toArray(), q = this.world(...b).toArray(); this.L.line(p, q, pal, o); return this; }
  spill(x, z, r, hex, a) { const p = this.world(x, 0, z); this.glow.push([p.x, p.z, r, hex, a]); return this; }
  solid(x, z, hw, hd, ry = 0) { const p = this.world(x, 0, z), e = new T.Euler().setFromRotationMatrix(this.m, 'YXZ'); this.solids.push({ x: p.x, z: p.z, hw, hd, ry: e.y + ry }); return this; }
  round(x, z, r) { const p = this.world(x, 0, z); this.solids.push({ x: p.x, z: p.z, r }); return this; }
  // window facing +x (turn = extra yaw)
  window(x, y, z, w, h, turn = 0, mat = 'window') {
    this.add(mat, new T.PlaneGeometry(w, h), x + Math.cos(turn) * .05, y, z - Math.sin(turn) * .05, 0xffffff, 0, Math.PI / 2 + turn, 0);
    this.at(x, y, z, turn, k => { k.box('solid', .1, .1, w + .24, .03, h / 2 + .05, 0, 0xe8e8e6).box('solid', .1, .09, w + .24, .05, -h / 2 - .04, 0, 0xe8e8e6).box('solid', .08, h, .1, .02, 0, w / 2 + .06, 0xe8e8e6).box('solid', .08, h, .1, .02, 0, -w / 2 - .06, 0xe8e8e6).snow(.13, .08, w + .2, .09, -h / 2 + .04, 0); });
    return this;
  }
  // gabled volume, ridge along z
  gable(x0, x1, z0, z1, eave, rise, { wall = 'siding', color = 0xffffff, roof = 0x5b3f30, over = .4, body = true, trim = 'warm', gap = .32, ends = true, lap = 1 / 1.2 } = {}) {
    const mid = (x0 + x1) / 2, half = (x1 - x0) / 2, ang = Math.atan2(rise, half), len = Math.hypot(half, rise) + over, L = z1 - z0 + over * 2, zc = (z0 + z1) / 2;
    if (body) this.box(wall, x1 - x0, eave + .6, z1 - z0, mid, eave / 2 - .3, zc, color, 0, 0, 0, lap);
    const s = new T.Shape([[-half, 0], [half, 0], [0, rise]].map(p => new T.Vector2(...p))), g = new T.ExtrudeGeometry(s, { depth: z1 - z0 - .02, bevelEnabled: false });
    const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * lap, u.getY(i) * lap);
    this.add(wall, g, mid, eave, z0 + .01, color);
    for (const k of [-1, 1]) {
      const cx = mid + k * Math.cos(ang) * len / 2, cy = eave + rise - Math.sin(ang) * len / 2;
      this.box('shingle', len, .14, L, cx, cy + .07, zc, roof, 0, 0, -k * ang);
      this.snow(len - .12, .24, L - .1, cx + k * Math.sin(ang) * .2, cy + .2 + .05, zc, 0, 0, -k * ang);
      const ex = mid + k * (Math.cos(ang) * len + .02), ey = eave + rise - Math.sin(ang) * len;
      this.box('solid', .06, .18, L, ex, ey, zc, 0xe9e9e6);
      if (trim) { this.string([ex + k * .06, ey - .02, zc - L / 2], [ex + k * .06, ey - .02, zc + L / 2], trim, { gap });
        if (ends) for (const e of [-1, 1]) this.string([ex, ey + .05, zc + e * L / 2], [mid, eave + rise + .1, zc + e * L / 2], trim, { gap }); }
    }
    return this;
  }
  build(scene) {
    for (const [k, list] of Object.entries(this.bins)) {
      const mat = this.mats[k.split('|')[1]], m = new T.Mesh(T.mergeGeometries(list), mat);
      m.castShadow = !['glow', 'window', 'picture', 'giant', 'ice', 'kitchen', 'water'].includes(k.split('|')[1]); m.receiveShadow = true; scene.add(m);
    }
    this.bins = {};
  }
}

const icicles = (k, x, y, z0, z1, r) => { for (let z = z0; z < z1; z += .24) { const n = 2 + (r() * 4 | 0); for (let i = 0; i < n; i++) k.bulb(x, y - .1 - i * .14, z, PALETTES.cool[i % 3], .13, 1); } };
const wreath = (k, x, y, z, R) => {
  k.add('solid', new T.TorusGeometry(R, R * .3, 7, 18), x, y, z, 0x12241a, 0, Math.PI / 2, 0);
  const q = rng(Math.round(z * 50 + y * 9)); k.sprigs(Array.from({ length: 130 }, (_, i) => { const a = i / 130 * 6.283, o = q() * 2 - 1; return [x + R * .12, y + Math.sin(a) * R, z + Math.cos(a) * R, .5, Math.sin(a) * o - Math.cos(a) * .7, Math.cos(a) * o + Math.sin(a) * .7, R * .5]; }), q);
  k.box('solid', .08, R * .4, R * .75, x + .1, y - R * .95, z, 0xb3121b);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; k.bulb(x + R * .3, y + Math.sin(a) * R, z + Math.cos(a) * R, PALETTES.warm[i % 3], .1); }
};
// a weathered boulder: a sphere pushed about, the same way at every shared corner
const rock = (s, r) => { const g = new T.SphereGeometry(s, 11, 8), p = g.attributes.position, a = r() * 9, b = r() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / s, y = p.getY(i) / s, z = p.getZ(i) / s, q = 1 + .16 * Math.sin(x * 3.1 + a) * Math.cos(z * 2.7 + b) + .1 * Math.sin(y * 4.3 + a) + .07 * Math.cos(x * 6 + z * 5 + b); p.setXYZ(i, x * s * q * 1.35, y * s * q * .75, z * s * q); } g.computeVertexNormals(); return g; };
// clipped juniper: rough all over, so snow only settles on the tufts
const leafy = (s, r) => { const g = new T.SphereGeometry(s, 26, 16), p = g.attributes.position, o = r() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / s, y = p.getY(i) / s, z = p.getZ(i) / s, q = 1 + .09 * Math.sin(x * 13 + o) * Math.sin(z * 12 + y * 9) + .07 * Math.sin(x * 25 + y * 21) * Math.sin(z * 23 + o) + .06 * Math.sin(x * 4 + z * 5 + o); p.setXYZ(i, x * s * q * 1.15, y * s * q * .72, z * s * q * 1.15); } g.computeVertexNormals(); return g; };
const topiary = (w, h, r) => { const g = new T.ConeGeometry(w, h, 18, 12), p = g.attributes.position, o = r() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + .16 * Math.sin(y * 34 / h + Math.sin(Math.atan2(z, x) * 5 + o)) + .08 * Math.sin(Math.atan2(z, x) * 9 + y * 20); p.setX(i, x * q); p.setZ(i, z * q); } g.computeVertexNormals(); return g; };
// real sprigs over a dark heart
const foliageBall = (k, x, y, z, s, r) => {
  const core = leafy(s * .8, r); k.add('solid', core, x, y, z, 0x0e1a12);
  const n = Math.round(260 + 620 * s), p = [], nn = [], uv = [], U = new T.Vector3(0, 1, 0), d = new T.Vector3(), o = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), w = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const e = Math.asin(r() * 1.15 - .15), t = i * 2.4; d.set(Math.cos(t) * Math.cos(e), Math.sin(e), Math.sin(t) * Math.cos(e));
    o.set(d.x * s * .78, d.y * s * .5, d.z * s * .78); a.copy(d).addScaledVector(U, .25 + r() * .5); a.x += (r() - .5) * 1.7; a.y += (r() - .5) * .9; a.z += (r() - .5) * 1.7; a.normalize();
    const L = (.15 + .1 * s) * (.7 + r() * .6); o.multiplyScalar(1 + r() * .22); b.crossVectors(a, w.set(r() - .5, r() - .5, r() - .5)).normalize(); a.multiplyScalar(L); b.multiplyScalar(L * .4);
    const c = [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]; for (const [u, v] of c) { p.push(o.x + a.x * u + b.x * v, o.y + a.y * u + b.y * v, o.z + a.z * u + b.z * v); nn.push(d.x * .7, d.y * .7 + .5, d.z * .7); uv.push(.6 + u * .38, .46 + v * .15); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.userData.shade = (X, Y, Z) => .3 + .7 * Math.min(1, Math.max(0, (Math.hypot(X, Y * 1.5, Z) / s - .7) * 2.2));
  k.add('leaf', g, x, y, z, 0xffffff);
};
const shrub = (k, x, z, s, pal, r) => {
  const y = height(x, z);
  foliageBall(k, x, y + s * .38, z, s, r);
  for (let i = 0; i < 46 * s; i++) { const a = r() * 6.28, e = r() * 1.35, c = Math.cos(e); k.bulb(x + Math.cos(a) * c * s * 1.2, y + s * .38 + Math.sin(e) * s * .77, z + Math.sin(a) * c * s * 1.2, PALETTES[pal][i % PALETTES[pal].length], .15); }
  k.spill(x, z, s * 3.4, SPILL[pal], .45);
};

// clipped arborvitae trained along a line of points [x, y, z]: a dark heart, dense flat sprays all over it, and lights
const hedge = (k, pts, R, pal, r) => {
  k.add('solid', tube(pts.map(p => [...p, R * .72]), { sides: 16, step: .12 }), 0, 0, 0, 0x1f3826);
  const line = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), false, 'centripetal'), L = line.getLength(), c = new T.Vector3(), t = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), list = [], N = Math.round(L * R * 6.283 * 230);
  const spot = q => { const u = r(), w = r() * 6.283; line.getPoint(u, c); line.getTangent(u, t); a.crossVectors(t, Math.abs(t.y) > .9 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0)).normalize(); b.crossVectors(t, a); a.multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); const lump = 1 + .06 * Math.sin(u * L * 9 + w * 2) + .04 * Math.sin(w * 5 + u * L * 4); return [c.x + a.x * R * q * lump, c.y + a.y * R * q * lump, c.z + a.z * R * q * lump, a.x, a.y, a.z]; };
  for (let i = 0; i < N; i++) { const s = spot(.8); list.push([s[0], s[1], s[2], s[3] * .8, s[4] * .6 + .7, s[5] * .8, .13 + r() * .08]); } k.sprigs(list, r);
  for (let i = 0; i < L * 34; i++) { const s = spot(1.12); k.bulb(s[0], s[1], s[2], PALETTES[pal][i % PALETTES[pal].length], .2, i % 5 ? 0 : 1); }
};

export function buildHome(k, scene) {
  const r = rng(9), base = height(8, -3); // front grade; the yard behind is higher
  k.zone = 'home';
  k.at(0, base, 0, 0, () => {
    buildHouse(k, { icicles, wreath, r });
    // arbor and gate beside the garage
    for (const z of [-9.4, -11.7]) for (const x of [4.2, 5.4]) k.box('wood', .14, 2.6, .14, x, 1.3, z, 0xa07850);
    for (let i = 0; i < 6; i++) k.box('wood', .07, .16, 3.2, 4 + i * .32, 2.68, -10.55, 0xa07850).snow(.1, .08, 3.1, 4 + i * .32, 2.79, -10.55);
    k.string([4.8, 2.55, -9.2], [4.8, 2.55, -11.9], 'warm', { gap: .12, size: .16 }); k.string([5.5, 0.2, -9.4], [5.5, 2.6, -9.4], 'warm', { gap: .12, size: .15 }); k.string([5.5, .2, -11.7], [5.5, 2.6, -11.7], 'warm', { gap: .12, size: .15 });
    k.spill(5, -10.55, 5, '#ff9d45', .6);
  });
  // the house number, reading down beside the door as it does in life
  const n = new T.Mesh(new T.PlaneGeometry(.26, 1.04), new T.MeshBasicMaterial({ transparent: true, map: tex(canvas(64, 256, g => { g.fillStyle = '#15171a'; g.font = '700 60px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; [...'7000'].forEach((c, i) => g.fillText(c, 32, 54 + i * 62)); })) }));
  n.position.set(6.975, base + 1.6, -2.42); n.rotation.y = Math.PI / 2; scene.add(n);

  for (const [x, z, s, p] of [[8.2, 8.6, 1.1, 'multi'], [8.1, 6.9, .75, 'multi'], [8, 5.3, .62, 'multi'], [8, 3.8, .62, 'multi'], [9.3, -2.45, .42, 'warm'], [9.3, 1.75, .45, 'warm']]) shrub(k, x, z, s, p, r);
  k.solid(8.3, 6.6, 1.2, 3.8);
  deer(k, 13.4, 4.9, 1.9, 1.1); deer(k, 15.4, 6.4, 1.35, .85);

  // --- the backyard, west of the house ---
  const y = (x, z) => height(x, z);
  const fence = (x0, z0, x1, z1, H = 1.15) => {
    const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), c = 0xb08d62;
    for (let d = 0; d < L; d += .17) { const x = x0 + (x1 - x0) * d / L, z = z0 + (z1 - z0) * d / L, h = y(x, z); k.box('wood', .09, H, .025, x, h + H / 2 + .045, z, c, 0, a, 0); }
    for (let d = 0; d < L; d += 2.4) {
      const e = Math.min(L, d + 2.4), p = t => [x0 + (x1 - x0) * t / L, z0 + (z1 - z0) * t / L], A = p(d), B = p(e), hA = y(...A), hB = y(...B);
      k.box('wood', .11, H + .2, .11, A[0], hA + H / 2 + .03, A[1], 0x9c7a52).snow(.17, .1, .17, A[0], hA + H + .17, A[1]);
      for (const q of [.3, H - .2]) k.bar('wood', [A[0], hA + q, A[1]], [B[0], hB + q, B[1]], .06, 0x9c7a52);
      k.string([A[0], hA + H + .1, A[1]], [B[0], hB + H + .1, B[1]], 'warm', { gap: .3, sag: .16, size: .17 });
      k.spill((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 3.4, SPILL.warm, .3);
    }
    k.solid((x0 + x1) / 2, (z0 + z1) / 2, L / 2, .1, a);
  };
  // the back yard: both side lines from the house to the park, and the back line with its park gate. The front yard is open.
  const { n: N, s: S, rear: R } = LOT;
  fence(4.8, N, R, N); fence(R, N, R, 4); fence(R, 8, R, S); fence(R, S, -4.3, S); fence(4.8, N, 4.8, -11.75); fence(-4.3, 8.9, -4.3, S);
  // gate arch into the park
  for (const z of [4, 8]) { const h = y(-62, z); k.box('wood', .16, 2.8, .16, -62, h + 1.3, z, 0xa07850); k.string([-62, h + .2, z], [-62, h + 2.7, z], 'warm', { gap: .1, size: .16 }); }
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI; k.bulb(-62, y(-62, 6) + 2.7 + Math.sin(a) * .9, 6 - Math.cos(a) * 2, PALETTES.warm[i % 3], .2); }
  k.spill(-62, 6, 7, SPILL.warm, .7);

  // pool: a long, level rectangle in the snow, its lights still on underneath
  const px = -21.6, pz = 1.98, ph = y(px, pz) + .08, PL = 12.2, PW = 5.5; // 40 x 18 ft, from the landscape plan
  for (const [w, d, x, z] of [[PL + 1, .5, px, pz - PW / 2 - .25], [PL + 1, .5, px, pz + PW / 2 + .25], [.5, PW, px - PL / 2 - .25, pz], [.5, PW, px + PL / 2 + .25, pz]]) k.snow(w, .3, d + .1, x, ph - .02, z);
  k.snow(PL + .1, .12, PW + .1, px, ph - .09, pz);
  for (let i = 0; i < 7; i++) k.spill(px - 5.4 + i * 1.8, pz, 4.2, '#1f9fe0', .42);
  for (const s of [-1, 1]) k.string([px - PL / 2 - .5, ph + .28, pz + s * (PW / 2 + .4)], [px + PL / 2 + .5, ph + .28, pz + s * (PW / 2 + .4)], 'cool', { gap: .28, size: .15 });
  for (const s of [-1, 1]) k.string([px + s * (PL / 2 + .4), ph + .28, pz - PW / 2], [px + s * (PL / 2 + .4), ph + .28, pz + PW / 2], 'cool', { gap: .28, size: .15 });
  k.solid(px, pz, PL / 2 + .5, PW / 2 + .5);
  for (const z of [pz - 2.6, pz + 2.6]) { const x = px - 7.1, h = y(x, z); k.cyl('solid', .3, .22, .55, x, h + .27, z, 0x202226, 12); const g = topiary(.36, 1.1, r); k.add('frosted', g, x, h + 1.05, z, 0x25442f); for (let i = 0; i < 34; i++) { const t = i / 34, a = i * 1.3; k.bulb(x + Math.cos(a) * .37 * (1 - t), h + .55 + t * 1.05, z + Math.sin(a) * .37 * (1 - t), PALETTES.warm[i % 3], .12); } }
  // segmental retaining wall wrapping the pool's south-west corner
  for (const [x, z, w, d] of [[-25.6, 6.45, 8.8, .7], [-29.7, 4.2, .7, 5.2]]) { const h = y(x, z); k.box('stone', w, .7, d, x, h + .15, z, 0xd9d2c6, 0, 0, 0, 1 / 1.6).snow(w + .1, .2, d + .1, x, h + .56, z).solid(x, z, w / 2, d / 2); }
  k.string([-21.3, y(-25, 7) + .45, 6.84], [-30, y(-25, 7) + .45, 6.84], 'warm', { gap: .2 });
  // loungers, backs to the house, facing the pool
  for (let i = 0; i < 4; i++) { const x = -14.3, z = -.04 + i * 1.39, h = y(x, z); k.at(x, h, z, 0, () => {
    k.box('solid', 1.9, .06, .66, 0, .34, 0, 0x2b2d30).snow(1.3, .17, .66, -.3, .45, 0).box('solid', .05, .8, .64, .85, .72, 0, 0x4a4c50, 0, 0, -.38);
    for (const a of [-.85, .8]) for (const b of [-.3, .3]) k.box('solid', .05, .36, .05, a, .17, b, 0x232528); }); k.solid(x, z, 1, .38); }
  // dining table and slatted chairs, umbrella wrapped for winter
  k.at(-10.3, y(-10.3, 6), 6, .12, () => {
    k.box('wood', 2.5, .07, 1.35, 0, .74, 0, 0x8e8374).snow(2.6, .26, 1.45, 0, .89, 0).cyl('solid', .1, .22, 2.3, 0, 2.05, 0, 0xc4c0b6, 9);
    for (const a of [-1, 1]) for (const b of [-.5, .5]) k.box('wood', .1, .72, .1, a, .36, b, 0x82786a);
    const chair = (x, z, ry) => k.at(x, 0, z, ry, () => { k.box('wood', .55, .06, .55, 0, .42, 0, 0x8a7f70).snow(.52, .17, .54, .02, .53, 0); for (let j = -2; j <= 2; j++) k.box('wood', .035, .72 - Math.abs(j) * .05, .09, -.33, .82, j * .115, 0x8a7f70, 0, 0, .22); for (const q of [-.3, .3]) { k.box('wood', .62, .05, .08, 0, .66, q, 0x8a7f70).snow(.5, .06, .09, .04, .71, q); for (const p of [-.25, .25]) k.box('wood', .06, .66, .06, p, .33, q, 0x82786a); } });
    chair(-1.75, 0, 0); chair(1.75, 0, Math.PI); for (const x of [-.65, .65]) { chair(x, 1.2, Math.PI / 2); chair(x, -1.2, -Math.PI / 2); }
    k.solid(0, 0, 1.9, 1.4);
  });
  // wicker sofas round a low table
  const sofa = (x, z, ry, w) => k.at(x, y(x, z), z, ry, () => { const c = 0x4a362b; k.box('wicker', .8, .42, w, 0, .22, 0, c, 0, 0, 0, 3).box('wicker', .2, .8, w, -.4, .4, 0, c, 0, 0, 0, 3).snow(.62, .2, w - .3, .06, .52, 0).snow(.26, .17, w, -.4, .87, 0); for (const s of [-1, 1]) k.box('wicker', .8, .6, .18, 0, .3, s * (w / 2 - .05), c, 0, 0, 0, 3).snow(.8, .15, .24, 0, .67, s * (w / 2 - .05)); });
  sofa(-8, .5, Math.PI, 2); sofa(-10, 2.4, Math.PI / 2, 1.5); sofa(-11.8, .5, 0, 1.4);
  k.at(-9.9, y(-9.9, .3), .3, 0, () => k.box('solid', 1.5, .06, .9, 0, .4, 0, 0x26282a).snow(1.55, .22, .95, 0, .53, 0)); k.solid(-9.9, 1.1, 2.3, 1.6);
  // trellis arbor with the hammock slung inside, set at the plan's angle beside the old tree
  k.at(-19.3, y(-19.3, 8.76), 8.76, -.474, () => {
    for (let i = 0; i < 14; i++) { const t = (i + .5) / 14 * 2 - 1, g = .62 + .75 * t * t; k.box('wood', .29, .04, .75 * (1 - .55 * t ** 4), t * 1.9, g, 0, 0x9c3b34, 0, 0, Math.atan(1.5 * t / 1.9)); if (Math.abs(t) < .75) k.snow(.31, .13, .62, t * 1.9, g + .07, 0, 0, 0, Math.atan(1.5 * t / 1.9)); }
    for (const x of [-2, 2]) { for (const z of [-.4, .4]) k.box('wood', .13, 2.6, .13, x, 1.3, z, 0xa88a5a); for (let i = 0; i < 9; i++) k.box('wood', .03, .04, .8, x, .3 + i * .27, 0, 0xa88a5a); for (let i = -1; i <= 1; i++) k.box('wood', .03, 2.4, .04, x, 1.3, i * .2, 0xa88a5a); k.solid(x, 0, .15, .5); }
    for (const z of [-.45, .45]) k.box('wood', 5.4, .2, .07, 0, 2.62, z, 0xa88a5a).snow(5.4, .12, .14, 0, 2.77, z);
    for (let i = 0; i < 12; i++) k.box('wood', .06, .12, 1.3, -2.5 + i * .45, 2.76, 0, 0xa88a5a);
    k.string([-2.7, 2.55, .5], [2.7, 2.55, .5], 'multi', { gap: .17 }).string([-2.7, 2.55, -.5], [2.7, 2.55, -.5], 'multi', { gap: .17 }).spill(0, 0, 5, SPILL.multi, .5);
  });
  // patio string lights, big clear bulbs on black wire
  const bistro = (a, b) => { const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.15), pt = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 3 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; for (let i = 0; i < n; i++) k.bar('solid', pt(i / n), pt((i + 1) / n), .015, 0x0c0c0c); for (let i = 1; i < n; i++) { const p = pt(i / n); k.bulb(p[0], p[1] - .12, p[2], '#ffc877', .42); } };
  // no posts: every run goes from the house to the trunk of the old tree beside the trellis
  const tree = [-22.8, y(-22.9, 8.8) + 3.5, 8.75];
  bistro([-6.1, base + 5.2, -8.6], tree); bistro([-6.8, base + 3.9, 1.6], tree); bistro([-6.6, base + 3.9, 8.5], tree);
  for (let i = 0; i < 3; i++) k.add('solid', new T.TorusGeometry(.2, .018, 5, 14), -22.9, tree[1] - .06 + i * .06, 8.8, 0x0c0c0c, Math.PI / 2, 0, 0);
  k.spill(-12, 0, 11, '#ff9d45', .6);
  // shed
  k.at(-37.3, Math.max(y(-37.3, -8.75), y(-37.6, -6.2) + .04), -8.75, 0, () => {
    const W = 0xffffff, T1 = 'porchTrim'; k.gable(-2.3, 1.7, -1.6, 2.3, 2.1, .9, { wall: 'porchSiding', color: W, roof: 0x4a4d50, over: .15, trim: 'warm', gap: .2 });
    for (const [x, z] of [[-2.3, 2.3], [1.7, 2.3], [1.7, -1.6], [-2.3, -1.6]]) k.box(T1, .14, 2.6, .14, x, .8, z, W);
    k.box(T1, .05, 1.75, 1.3, 1.72, .95, -.3, 0xe6e6e2).box('solid', .03, 1.75, .03, 1.76, .95, -.3, 0x777777); wreath(k, 1.8, 1.5, -.3, .2);
    // double barn door on the playset side: red boards, white rails and crossbucks, black strap hinges, a wreath on each leaf
    k.at(-.3, 0, 2.3, -Math.PI / 2, () => {
      k.box(T1, .08, .13, 2.5, .05, 2.08, 0, W); for (const s of [-1, 1]) k.box(T1, .08, 2.02, .12, .05, 1.01, s * 1.19, W);
      for (const s of [-1, 1]) { const c = s * .565; for (let i = 0; i < 7; i++) k.box(T1, .05, 1.94, .148, .05, 1.02, c + (i - 3) * .158, i % 2 ? 0x9c1f22 : 0x8e1b1f);
        for (const h of [.13, 1.04, 1.93]) k.box(T1, .03, .11, 1.1, .09, h, c, W); for (const d of [-1, 1]) { k.box(T1, .03, 1.9, .1, .09, 1.03, c + d * .5, W); k.bar(T1, [.088, .2, c - d * .46], [.088, .98, c + d * .46], .07, W); }
        for (const h of [.3, 1.75]) k.box('solid', .02, .05, .42, .112, h, s * .92, 0x15171a); k.box('solid', .05, .2, .03, .13, 1.12, s * .1, 0x15171a); wreath(k, .13, 1.5, c, .22); }
      k.string([.12, 2.17, -1.2], [.12, 2.17, 1.2], 'warm', { gap: .12 });
    });
    k.solid(-.3, .35, 2.1, 2.05).spill(-.3, 3.2, 3.4, SPILL.warm, .6).spill(2, 0, 5, SPILL.warm, .5);
  });
  k.box('solid', 1.1, .8, .9, -40.6, y(-40.6, -7.9) + .38, -7.9, 0x6f7378).snow(1.2, .24, 1, -40.6, y(-40.6, -7.9) + .85, -7.9).solid(-40.6, -7.9, .6, .5);
  // swing under its frame
  k.at(-58, y(-58, -5.6), -5.6, 0, () => { for (const z of [-1.1, 1.1]) for (const x of [-.4, .4]) k.box('wood', .11, 2.1, .11, x, 1.05, z, 0x9c7a52); for (const x of [-.4, .4]) k.box('wood', .1, .16, 2.7, x, 2.1, 0, 0x9c7a52).snow(.16, .1, 2.7, x, 2.23, 0); k.box('wood', .45, .06, 1.6, 0, .55, 0, 0xb06a3c).box('wood', .05, .5, 1.6, -.24, .82, 0, 0xb06a3c).snow(.42, .13, 1.55, .02, .64, 0); for (const z of [-.75, .75]) k.bar('solid', [0, .6, z], [0, 2.1, z], .025, 0x222222); k.string([.45, 2, -1.3], [.45, 2, 1.3], 'warm', { gap: .13 }); k.solid(0, 0, .6, 1.4).spill(1, 0, 4, SPILL.warm, .5); });
  // playset with the yellow slide
  k.at(PLAYSET.at[0], y(...PLAYSET.at), PLAYSET.at[1], PLAYSET.turn, () => {
    const W = 0x9a6a42;
    for (const x of [-.95, .95]) for (const z of [-.95, .95]) k.box('wood', .12, 3.15, .12, x, 1.57, z, W);
    k.box('wood', 1.95, .1, 1.95, 0, 1.4, 0, W).snow(1.7, .07, .5, 0, 1.47, .66).snow(1.7, .07, .5, 0, 1.47, -.66);
    k.add('solid', new T.ConeGeometry(1.78, 1.05, 4), 0, 3.62, 0, 0x1f5a48, 0, Math.PI / 4, 0).add('snow', new T.ConeGeometry(1.58, .92, 4), 0, 3.8, 0, 0xdfe8f5, 0, Math.PI / 4, 0);
    for (const z of [-.95, .95]) { k.box('wood', 1.8, .08, .06, 0, 2.1, z, W).snow(1.8, .06, .1, 0, 2.16, z); for (let i = 0; i < 7; i++) k.box('wood', .07, .62, .03, -.75 + i * .25, 1.76, z, W); }
    // the slide on the pool side, and a ladder on the gate side
    k.box('porchTrim', 2.7, .05, .7, 2.12, .78, 0, 0xf0b51e, 0, 0, -.524); for (const z of [-.37, .37]) k.box('porchTrim', 2.7, .2, .05, 2.15, .85, z, 0xf0b51e, 0, 0, -.524).string([.98, 1.58, z], [3.28, .25, z], 'warm', { gap: .13 });
    for (const z of [-.3, .3]) k.bar('wood', [-.98, 1.4, z], [-1.7, 0, z], .07, W); for (let i = 1; i < 5; i++) k.bar('wood', [-1.7 + i * .144, i * .28, -.3], [-1.7 + i * .144, i * .28, .3], .05, W);
    k.bar('wood', [0, 2.5, -.95], [0, 2.5, -3.9], .13, W).bar('wood', [0, 2.5, -3.9], [.9, 0, -4.2], .1, W).bar('wood', [0, 2.5, -3.9], [-.9, 0, -4.2], .1, W);
    for (const z of [-1.55, -3.25]) { k.box('solid', .2, .04, .5, 0, .6, z, 0x1a1a1a).snow(.2, .08, .48, 0, .66, z); for (const q of [-.22, .22]) k.bar('solid', [0, .6, z + q], [0, 2.5, z + q], .018, 0x333333); }
    for (const s of [-1, 1]) k.string([s * 1.27, 3.08, -1.27], [s * 1.27, 3.08, 1.27], 'multi', { gap: .13 }).string([-1.27, 3.08, s * 1.27], [1.27, 3.08, s * 1.27], 'multi', { gap: .13 }).string([s * 1.02, 1.5, -.9], [s * 1.02, 3, -.9], 'multi', { gap: .14 }).string([s * 1.02, 1.5, .9], [s * 1.02, 3, .9], 'multi', { gap: .14 });
    k.string([0, 2.6, -1], [0, 2.6, -3.9], 'multi', { gap: .16 }).spill(.5, -1, 5, SPILL.multi, .6).spill(2.5, 0, 3, SPILL.warm, .5).solid(1.1, 0, 2.2, 1.05).solid(0, -1.5, .15, .3).solid(0, -3.3, .15, .3).solid(0, -4.05, 1, .2);
  });
  // trampoline
  k.at(-43, y(-43, 8.9), 8.9, 0, () => { k.cyl('solid', 2, 2, .06, 0, .85, 0, 0x15161a, 20).cyl('snow', 1.9, 1.95, .12, 0, .93, 0, 0xdfe8f5, 20); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.cyl('solid', .03, .03, 2.5, Math.cos(a) * 2, 1.25, Math.sin(a) * 2, 0x2a2c30, 5); } for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283; k.bulb(Math.cos(a) * 2, 2.5, Math.sin(a) * 2, PALETTES.blue[i % 2], .17); } k.solid(0, 0, 2, 2).spill(0, 0, 5, SPILL.blue, .55); });
  // limestone blocks by the small tree
  for (let i = 0; i < 13; i++) { const row = i % 2, x = -13.1 - i * .36, z = -2.95 - row * .85 + r() * .15, q = .44 + r() * .14; k.add('frosted', rock(q, r), x, y(x, z) + (row ? .2 : .12), z, [0xa38a62, 0x94826a, 0xb09a74][i % 3], 0, r() * 6, 0); }
  k.solid(-15.2, -3, 2.3, .7);
  // feather reed grass along the pool deck, bleached for winter
  for (let i = 0; i < 5; i++) { const x = -13.4 - i * .93, z = -1.95, h = y(x, z); for (let j = 0; j < 26; j++) { const a = r() * 6.28, q = .1 + r() * .32; k.bar('solid', [x + Math.cos(a) * .06, h, z + Math.sin(a) * .06], [x + Math.cos(a) * q, h + .8 + r() * .5, z + Math.sin(a) * q], .013, 0xb99b62); } k.spill(x, z, 1.6, SPILL.warm, .3); }
  // flagstones from the side gate, swept clear, with lit shrubs along the garage wall
  for (let i = 0; i < 8; i++) { const x = 3.5 - i * 1.02, z = -10.55 + (i % 2 ? .13 : -.13); k.cyl('solid', .4, .42, .14, x, y(x, z) + .02, z, 0x8f8a83, 7, 0, i * 1.3, 0); }
  for (let i = 0; i < 6; i++) shrub(k, 3.2 - i * 1.5, -9.25, .32, 'warm', r);
  // raised garden bed in front of the junipers
  { const x = -25.4, z = -9.4, h = y(x, z); for (const d of [-.5, .5]) k.box('wood', 5.2, .4, .08, x, h + .18, z + d, 0x8a6a45); for (const d of [-2.6, 2.6]) k.box('wood', .08, .4, 1.08, x + d, h + .18, z, 0x8a6a45); k.snow(5.1, .2, .95, x, h + .36, z);
    for (const dx of [-2.6, 0, 2.6]) for (const d of [-.52, .52]) k.box('wood', .12, .62, .12, x + dx, h + .27, z + d, 0x7a5c3a).snow(.17, .08, .17, x + dx, h + .61, z + d);
    for (let i = 0; i < 6; i++) { const gx = x - 2.1 + i * .84, H = .55 + (i % 2) * .25; k.add('frosted', topiary(.24, H, r), gx, h + .42 + H / 2, z, 0x33583f); for (let j = 0; j < 22; j++) { const t = j / 22, a = j * 1.3; k.bulb(gx + Math.cos(a) * .26 * (1 - t), h + .46 + t * H, z + Math.sin(a) * .26 * (1 - t), PALETTES[i % 2 ? 'red' : 'warm'][j % 2], .13); } }
    k.string([x - 2.6, h + .45, z + .56], [x + 2.6, h + .45, z + .56], 'multi', { gap: .16 }).spill(x, z, 3.5, SPILL.multi, .4).solid(x, z, 2.7, .6); }
}

// Wire-frame deer made of bulbs, the kind on every other lawn in Edina.
const DEER = [
  [[-.62, .95], [-.3, 1.02], [.25, .98], [.45, 1.1], [.62, 1.5], [.7, 1.62], [.95, 1.5], [.93, 1.4], [.74, 1.36], [.62, 1.0], [.5, .74], [.1, .66], [-.4, .68], [-.6, .78], [-.62, .95], [-.74, 1.05]],
  [[-.55, .75], [-.62, .42], [-.52, .02]], [[-.42, .7], [-.4, .38], [-.34, .02]], [[.36, .7], [.38, .36], [.34, .02]], [[.5, .74], [.58, .4], [.54, .02]],
  [[.68, 1.62], [.6, 1.9], [.72, 2.15]], [[.62, 1.85], [.44, 2.05]], [[.74, 1.62], [.82, 1.88], [.98, 2.05]], [[.8, 1.82], [.72, 2.02]],
];
export function deer(k, x, z, ry, s) {
  k.at(x, height(x, z), z, ry, () => {
    for (const [i, line] of DEER.entries()) for (let j = 1; j < line.length; j++) for (const off of (i ? [0] : [-.1, .1])) {
      const a = line[j - 1], b = line[j], o = i === 0 ? off : [0, .12, -.12, -.12, .12, .05, .12, -.05, -.12][i];
      k.string([a[0] * s, a[1] * s, o * s], [b[0] * s, b[1] * s, o * s], 'warm', { gap: .055 * s, size: .1 * s });
      k.bar('solid', [a[0] * s, a[1] * s, o * s], [b[0] * s, b[1] * s, o * s], .012, 0xdddddd);
    }
    k.spill(0, 0, 3.6 * s, SPILL.warm, .6);
  });
}

export function buildHood(k) {
  k.zone = 'hood';
  const r = rng(31);
  for (const [x, z, ry, len, dep, col, trim] of HOUSES) k.at(x, height(x, z), z, ry, () => {
    const two = r() < .45, e = two ? 5.4 : 3, L = len / 2, D = dep / 2;
    k.gable(-D, D, -L, L, e, 1.7, { color: col, roof: 0x3c3836, trim, gap: .42 });
    for (let lv = 0; lv < (two ? 2 : 1); lv++) for (let i = 0; i < 4; i++) { const wz = -L + len * (i + .6) / 4.2; if (r() < .8) k.window(D, 1.6 + lv * 2.6, wz, 1.5, 1.2); if (r() < .7) k.window(-D, 1.6 + lv * 2.6, wz, 1.5, 1.2, Math.PI); }
    k.box('solid', .1, 2.1, 1, D + .03, 1.05, 0, 0x5b1a1a); wreath(k, D + .12, 1.5, 0, .25);
    k.spill(D + 2, 0, 9, SPILL[trim], .5).spill(-D - 1, 0, 7, SPILL[trim], .3).solid(0, 0, D + .2, L + .2);
  });
  for (const [x, z] of [[22.5, 13], [33.5, -28], [22.5, -52], [19, 52], [15, 92]]) { const h = height(x, z); k.cyl('solid', .06, .09, 5, x, h + 2.5, z, 0x1f2226, 8).cyl('glow', .2, .13, .42, x, h + 5.15, z, 0xffdca4, 8).cyl('snow', .1, .3, .14, x, h + 5.42, z, 0xdfe8f5, 8).bulb(x, h + 5.15, z, '#ffd9a0', 1.5).spill(x, z, 12, '#ffb45e', .5); wreath(k, x + .1, h + 3.6, z, .3); }
}

// Swept walks laid over the ground as ribbons, with the shovelled snow banked along both edges.
export function buildWalks(k) {
  k.zone = 'walks';
  const strip = (mat, pts, offs, lift, len, skip) => {
    const p = [], u = [], idx = []; let run = 0;
    pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      if (i) run += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      offs.forEach((o, j) => { const X = x + nx * o, Z = z + nz * o; p.push(X, drawnHeight(X, Z) + lift[j] * (lift.length > 2 ? 1 + .3 * Math.sin(run * 1.7 + o) + .2 * Math.sin(run * 4.1) : 1), Z); u.push(j / (offs.length - 1), run / len); });
      if (i && !(skip && skip(x + nx * offs[1], z + nz * offs[1]))) for (let j = 0; j < offs.length - 1; j++) { const n = offs.length, q = (i - 1) * n + j; idx.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
    });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (idx.length) { if (g.attributes.normal.getY(idx[0]) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); } k.add(mat, g, 0, 0, 0, mat === 'snow' ? 0xdfe8f5 : 0xffffff); }
  };
  const lay = (mat, w, pts, lift, bank, skip) => { strip(mat, pts, [-w / 2, w / 2], [lift, lift], mat === 'concrete' ? 1.8 : 1.2); if (bank) for (const s of [-1, 1]) strip('snow', pts, [w / 2 - .06, w / 2 + .1, w / 2 + .3, w / 2 + .55].map(o => o * s), [.03, bank, bank * .9, -.03], 1, skip); };
  WALKS.forEach(([w, pts], i) => lay('concrete', w, pts, .05 + i * .003, .17, (x, z) => Math.hypot(x - PLAZA.x, z - PLAZA.z) < PLAZA.r || Math.hypot(x + 218, z - 34) < 8.4 || WALKS.some(([w2, q], j) => j !== i && q.some(o => (o[0] - x) ** 2 + (o[1] - z) ** 2 < (w2 / 2 + .1) ** 2))));
  const fine = p => p.flatMap((a, i) => { if (!i) return [a]; const b = p[i - 1], n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / .5); return Array.from({ length: n }, (_, j) => [b[0] + (a[0] - b[0]) * (j + 1) / n, b[1] + (a[1] - b[1]) * (j + 1) / n]); });
  PATHS.forEach(([w, ...p], i) => { // round the hand-traced corners
    let q = p; for (let n = 0; n < 2; n++) q = [q[0], ...q.slice(1).flatMap((a, j) => [[q[j][0] * .75 + a[0] * .25, q[j][1] * .75 + a[1] * .25], [q[j][0] * .25 + a[0] * .75, q[j][1] * .25 + a[1] * .75]]), q.at(-1)];
    lay(w > 1.65 ? 'pavers' : 'concrete', w, fine(q), .035 + i * .001, 0);
  });
  // fountain plaza, with the shoulders that hold the benches
  const { x, z, r } = PLAZA, y = height(x, z), disc = (R, lift, c, sx = 1) => { const g = new T.CircleGeometry(R, 56), u = g.attributes.uv; g.scale(sx, 1, 1); for (let i = 0; i < u.count; i++) u.setXY(i, g.attributes.position.getX(i) / 2.4, g.attributes.position.getY(i) / 1.8); k.add('concrete', g, x, y + lift, z, c, -Math.PI / 2, 0, 0); };
  disc(r, .075, 0xffffff); disc(4.9, .085, 0xe6d6b8); k.box('concrete', 16, .1, 3.2, x, y + .02, z, 0xffffff, 0, 0, 0, .4);
}

export function buildPark(k) {
  k.zone = 'park';
  const r = rng(63);
  // the old house that holds the museum, two long wings on the knoll, turned 45 degrees
  k.at(-90, height(-92, -20), -21, Math.PI / 4, () => {
    k.gable(-7.4, -.2, -13, 12, 5.6, 1.7, { color: 0xdfe3e6, roof: 0x4a4644, trim: 'cool', gap: .3 });
    k.gable(.8, 9.3, -15.5, 3.5, 4.6, 1.8, { color: 0xd9dcdd, roof: 0x4a4644, trim: 'cool', gap: .3 });
    for (let i = 0; i < 6; i++) { k.window(-7.4, 4.1, -10.6 + i * 4.1, 1.7, 1.3, Math.PI); k.window(-7.4, 1.4, -10.6 + i * 4.1, 2, 1.6, Math.PI, i % 3 === 1 ? 'picture' : 'window'); }
    for (let i = 0; i < 4; i++) k.window(9.3, 2.4, -13 + i * 4.6, 1.6, 1.4);
    k.window(-3.8, 1.8, 12, 2.4, 1.7, -Math.PI / 2).box('solid', 1.4, 9, 1.5, .3, 4.3, 4, 0x8a7a66).snow(1.5, .2, 1.6, .3, 8.85, 4);
    k.solid(-3.8, -.5, 3.8, 12.7).solid(5, -6, 4.4, 9.7);
    for (let i = 0; i < 5; i++) k.spill(-10, -10 + i * 5, 7, i % 2 ? '#ffae5c' : SPILL.cool, .5);
    for (let i = 0; i < 6; i++) shrubLocal(k, -9, -10.5 + i * 4.2, .6, i % 2 ? 'red' : 'green', r);
  });
  // greenhouse and cottage by the west lot
  k.at(-231, height(-231, -34), -34, 0, () => {
    k.gable(-7, 7, -9, 2, 3.2, 2.2, { color: 0x8d8574, roof: 0x4a4644, trim: 'warm', gap: .34 });
    for (let i = 0; i < 3; i++) k.window(7, 1.6, -7 + i * 3.4, 1.4, 1.3);
    k.box('glow', 8.6, .5, 11.4, 0, .4, 9, 0x4c6a2a).box('ice', 9, 2.4, 12, 0, 1.2, 9, 0xffd9a0);
    for (const s of [-1, 1]) k.box('ice', 5.1, .06, 12, s * 2.25, 3.3, 9, 0xffe2b8, 0, 0, -s * .42);
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) { k.bar('solid', [s * 4.5, 0, 3 + i * 1.5], [s * 4.5, 2.4, 3 + i * 1.5], .06, 0xf0f0ee).bar('solid', [s * 4.5, 2.4, 3 + i * 1.5], [0, 4.4, 3 + i * 1.5], .06, 0xf0f0ee); }
    k.string([0, 4.45, 3], [0, 4.45, 15], 'warm', { gap: .2 }).spill(0, 9, 14, '#ffc064', .8).solid(0, -3.5, 7.2, 5.7).solid(0, 9, 4.7, 6.2);
  });
  // gazebo: stained almost black, and wide enough for the whole neighbourhood
  k.at(-218, height(-218, 34), 34, 0, () => {
    const R = 7.4, E = 8.9, DARK = 0x3a2c22, DEEP = 0x2a201a, pt = (i, q = R) => [Math.cos((i + .5) / 8 * 6.2832) * q, Math.sin((i + .5) / 8 * 6.2832) * q], turn = Math.PI / 8;
    k.cyl('solid', 8, 8.1, .3, 0, .12, 0, 0x6f675e, 8, 0, turn).cyl('wood', 7.9, 7.9, .06, 0, .3, 0, 0x7a5a40, 8, 0, turn).cyl('solid', 8.6, 8.7, .14, 0, .06, 0, 0x5c554d, 8, 0, turn);
    k.add('wood', new T.ConeGeometry(E - .1, 3.1, 8, 1, true).scale(1, 1, -1), 0, 5.02, 0, 0x6b4a30, 0, turn, 0); // boarded ceiling
    k.add('shingle', new T.ConeGeometry(E, 3.3, 8), 0, 5.2, 0, 0x3a322e, 0, turn, 0).add('snow', new T.ConeGeometry(E - .25, 3.2, 8), 0, 5.44, 0, 0xdfe8f5, 0, turn, 0);
    // glazed lantern on top
    k.cyl('solid', 1.45, 1.55, .3, 0, 6.35, 0, DARK, 8, 0, turn).cyl('glow', 1.12, 1.12, .75, 0, 6.8, 0, 0xffb454, 8, 0, turn).cyl('solid', 1.7, 1.7, .1, 0, 7.2, 0, DARK, 8, 0, turn).add('snow', new T.ConeGeometry(1.75, 1.05, 8), 0, 7.78, 0, 0xdfe8f5, 0, turn, 0).cyl('solid', .03, .05, .8, 0, 8.55, 0, DEEP, 10).bulb(0, 9, 0, '#fff0c0', 1.2, 1);
    for (let i = 0; i < 8; i++) { const [x, z] = pt(i, 1.3); k.box('solid', .13, .8, .13, x, 6.8, z, DARK, 0, -(i + .5) / 8 * 6.2832, 0); }
    for (let i = 0; i < 8; i++) {
      const [x, z] = pt(i), [x2, z2] = pt(i + 1), [ox, oz] = pt(i, E - .05), [ox2, oz2] = pt(i + 1, E - .05), ry = -(i + .5) / 8 * 6.2832, P = (t, y) => [x + (x2 - x) * t, y, z + (z2 - z) * t];
      // turned post with a square foot and capital
      k.box('solid', .34, .8, .34, x, .7, z, DARK, 0, ry, 0).add('solid', new T.LatheGeometry([[.15, 0], [.17, .05], [.12, .12], [.11, .3], [.13, .9], [.11, 1.5], [.12, 1.6], [.16, 1.66], [.13, 1.72]].map(p => new T.Vector2(...p)), 20), x, 1.1, z, DARK).box('solid', .3, .75, .3, x, 3.18, z, DARK, 0, ry, 0);
      for (let j = 0; j < 60; j++) k.bulb(x + Math.cos(j) * .2, .45 + j * .052, z + Math.sin(j) * .2, PALETTES.gold[j % 3], .15);
      // header, curved braces and a frieze of spindles
      k.bar('solid', P(0, 3.45), P(1, 3.45), .2, DARK).bar('solid', P(0, 2.98), P(1, 2.98), .08, DARK); for (let j = 1; j < 26; j++) k.box('solid', .035, .42, .035, ...P(j / 26, 3.2), DARK, 0, ry, 0);
      for (const s of [0, 1]) for (let j = 0; j < 7; j++) { const a = j / 7 * 1.571, b = (j + 1) / 7 * 1.571, q = u => P(s ? 1 - .17 * (1 - Math.cos(u)) : .17 * (1 - Math.cos(u)), 2.05 + .93 * Math.sin(u)); k.bar('solid', q(a), q(b), .07, DARK); }
      k.string([ox, 3.62, oz], [ox2, 3.62, oz2], 'gold', { gap: .15 }).string([ox, 3.7, oz], pt(i, 1.5).toSpliced(1, 0, 6.5), 'gold', { gap: .2 });
      for (let j = 0; j < 40; j++) for (let d = 0; d < 2 + j * 7 % 4; d++) k.bulb(ox + (ox2 - ox) * j / 40, 3.45 - d * .14, oz + (oz2 - oz) * j / 40, PALETTES.warm[j % 3], .12, 1);
      if (i % 4 !== 1 && i % 4 !== 3 || i === 3) { k.bar('solid', P(0, 1.3), P(1, 1.3), .1, DARK).bar('solid', P(0, .52), P(1, .52), .07, DARK); for (let j = 1; j < 30; j++) k.box('solid', .04, .76, .04, ...P(j / 30, .91), DARK, 0, ry, 0);
        const g = Array.from({ length: 240 }, () => { const q = P(r(), 1.36); return [q[0], q[1], q[2], r() - .5, .5, r() - .5, .16 + r() * .07]; }); k.sprigs(g, r).string(P(0, 1.46), P(1, 1.46), 'warm', { gap: .16 }); }
      k.round(x, z, .3);
    }
    k.spill(0, 0, 17, SPILL.gold, .8).spill(0, 0, 8, SPILL.gold, .35).round(0, 0, 1.3);
  });
  buildFountain(k);
  // tunnel of lights, each arch set square to the curving walk
  for (let i = 0; i < 19; i++) {
    const q = 22 + i * 6, [x, z] = LAWN_N[q], [x2, z2] = LAWN_N[q + 1], n = 84, hue = ['gold', 'cool'][i % 2];
    k.at(x, height(x, z), z, Math.atan2(x2 - x, z2 - z), () => {
      let last;
      for (let j = 0; j <= n; j++) { const a = j / n * Math.PI, ax = -Math.cos(a) * 2.7, y = Math.sin(a) ** .8 * 4; for (const o of [-.07, .07]) k.bulb(ax, y, o, PALETTES[hue][j % 3], .4, 2, i * .75 + 1); if (j % 4 === 0) { if (last) k.bar('solid', last, [ax, y, 0], .035, 0x8a8f98); last = [ax, y, 0]; } }
      k.spill(0, 0, 5.5, SPILL[hue], .62);
    });
  }
  // raised timber beds, asleep for the winter
  for (const [x, z, w, d] of [[-250, 33, 9, 7], [-251, 110, 11, 9]]) for (const q of [-1, 0, 1]) { const bx = x + q * w / 3, h = height(bx, z); k.box('wood', w / 3 - .8, .5, d, bx, h + .2, z, 0x7a5f45).snow(w / 3 - .7, .26, d + .1, bx, h + .52, z).solid(bx, z, w / 6 - .3, d / 2); }
  // Santa's sleigh, with Indy sitting beside it
  buildSleigh(k, -160.6, height(-160.6, 160.4), 160.4, Math.PI / 2, deer);
  // natural garden on the hillside south of the great tree: low junipers, boulders and soft light under the grasses
  { const [cx, cz] = MEADOW.at; for (const [dx, dz, s, pal] of [[-4.6, -2.6, .55, 'warm'], [2.4, 3.4, .6, 'warm'], [5.2, .4, .45, 'cool'], [-2.6, 3.4, .5, 'multi'], [.2, -3, .5, 'warm']]) shrub(k, cx + dx, cz + dz, s, pal, r);
    for (const [dx, dz, s] of [[-4.9, 1.7, .5], [-4.3, 2.5, .3], [2.6, -3.3, .55], [3.4, -3.5, .32], [4.4, 3, .42], [-.4, 4.9, .34]]) k.add('frosted', rock(s, r), cx + dx, height(cx + dx, cz + dz) + s * .2, cz + dz, 0x7d7468, 0, r() * 3, 0).solid(cx + dx, cz + dz, s, s * .8);
    for (const [dx, dz] of [[-2.2, -.6], [2.2, .3], [0, 2.9], [-4.4, .8], [3.2, -2.6]]) k.spill(cx + dx, cz + dz, 3.4, SPILL.warm, .55); }
  // deer grazing in the meadow, and one by the pines
  deer(k, -97, 58, 2.4, 1.15); deer(k, -94.5, 61, 2.9, .9); deer(k, -99.5, 63, 1.7, 1); deer(k, -150, 24, 1.1, 1.15); deer(k, -146.5, 27.5, 2.1, .9); deer(k, -196, 141, .2, 1);
  snowman(k, -103.5, 49.5, .5); snowman(k, 12.6, 9.6, -.45);
  // presents under the great tree
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = 4.3 + r() * 1.5, x = -125 + Math.cos(a) * q, z = 46 + Math.sin(a) * q, w = .5 + r() * .7, h = .4 + r() * .6, c = [0xb3171f, 0x1f6b3a, 0xc9a04a, 0x2c4f9a, 0xe6e2da][i % 5], c2 = [0xe8d9a8, 0xd8262b, 0xf0f0f0][i % 3]; k.at(x, height(x, z), z, r() * 3, () => k.box('solid', w, h, w, 0, h / 2, 0, c).box('solid', w + .02, h + .02, .12, 0, h / 2, 0, c2).box('solid', .12, h + .02, w + .02, 0, h / 2, 0, c2).snow(w * .9, .07, w * .9, 0, h + .03, 0)); }
}
// a full-size snowman, scarf and all
export function snowman(k, x, z, ry) {
  k.at(x, height(x, z), z, ry, () => {
    for (const [R, y] of [[.62, .5], [.45, 1.32], [.31, 1.93]]) k.add('snow', new T.SphereGeometry(R, 18, 14), 0, y, 0, 0xe9f0fa);
    k.cyl('solid', .22, .22, .34, 0, 2.36, 0, 0x15171b, 16).cyl('solid', .37, .37, .04, 0, 2.2, 0, 0x15171b, 18).cyl('solid', .225, .225, .07, 0, 2.25, 0, 0xa3161f, 16);
    k.add('solid', new T.ConeGeometry(.045, .3, 7), .42, 1.92, 0, 0xe07a24, 0, 0, -Math.PI / 2);
    for (const s of [-1, 1]) { k.add('solid', new T.SphereGeometry(.036, 6, 5), .28, 2.02, s * .11, 0x0a0a0a); k.bar('solid', [0, 1.45, s * .4], [.12, 1.85, s * 1.05], .035, 0x3c2a1c).bar('solid', [.08, 1.72, s * .85], [.22, 1.92, s * .92], .022, 0x3c2a1c); }
    for (let i = 0; i < 6; i++) { const a = -.6 + i * .24; k.add('solid', new T.SphereGeometry(.022, 5, 4), .29, 1.83 - Math.cos(a) * .05, a * .17, 0x0a0a0a); }
    for (const y of [1.15, 1.32, 1.49]) k.add('solid', new T.SphereGeometry(.035, 6, 5), .45, y, 0, 0x0a0a0a);
    k.add('solid', new T.TorusGeometry(.3, .075, 8, 20), 0, 1.68, 0, 0xa3161f, Math.PI / 2, 0, 0).box('solid', .06, .5, .16, .4, 1.42, .16, 0xa3161f, 0, 0, .12); k.solid(0, 0, .6, .6).spill(0, 0, 3.5, '#d9b48a', .5);
  });
}

// ---------- Tranquility Garden: cool white and candlelight, quieter than the rest ----------
export function buildGarden(k) {
  k.zone = 'garden';
  const at = p => { const [x, z] = TG(p[0], p[1]); return [x, height(x, z), z]; }, r = rng(88), G = GARDEN;
  // living arches of clipped arborvitae over each way in
  for (const [p, q] of G.entries) {
    const A = at(p), B = at(q), dx = B[0] - A[0], dz = B[2] - A[2], W = Math.hypot(dx, dz), ux = dx / W, uz = dz / W, H = W / 2 + .3, mx = (A[0] + B[0]) / 2, mz = (A[2] + B[2]) / 2, y = Math.min(A[1], B[1]), on = (o, h) => [mx + ux * o, y + h, mz + uz * o];
    hedge(k, [on(-H, -.05), on(-H, .7), on(-H, 1.5), ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - (i + .5) / 9); return on(Math.cos(a) * H, 1.95 + Math.sin(a) * H * .92); }), on(H, 1.5), on(H, .7), on(H, -.05)], .44, 'cool', r);
    for (const s of [-1, 1]) k.round(mx + ux * H * s, mz + uz * H * s, .45); k.spill(mx, mz, 4, SPILL.cool, .6);
  }
  for (const s of G.stones) { const [x, y, z] = at(s), q = .28 + r() * .24, g = rock(q, r); k.add('frosted', g, x, y + q * .22, z, [0x7a7470, 0x6b6a6c, 0x85796c][r() * 3 | 0], 0, r() * 3, 0).solid(x, z, q, q * .8); }
  // underplanting on the mound: rounded evergreens and red-twig dogwood
  for (const [px, py, s, pal] of [[840, 430, .5, 'warm'], [775, 395, .42, 'multi'], [890, 400, .4, 'cool'], [955, 455, .5, 'warm'], [860, 480, .42, 'red'], [995, 560, .45, 'cool'], [515, 470, .45, 'warm'], [580, 545, .5, 'multi'], [640, 465, .4, 'cool'], [690, 625, .5, 'warm'], [610, 690, .42, 'green'], [545, 590, .4, 'warm'], [745, 645, .4, 'multi']]) { const [x, , z] = at([px, py]); shrub(k, x, z, s, pal, r); }
  for (const p of [[820, 395], [700, 440], [935, 565], [650, 605], [530, 555], [590, 460], [880, 555]]) { const [x, y, z] = at(p); for (let j = 0; j < 40; j++) { const a = r() * 6.28, q = .12 + r() * .5; k.bar('solid', [x + Math.cos(a) * .08, y - .05, z + Math.sin(a) * .08], [x + Math.cos(a) * q, y + .7 + r() * .7, z + Math.sin(a) * q], .009, 0x8f2a2c); } k.spill(x, z, 2, SPILL.red, .35); }
  const bench = (x, y, z, ry) => k.at(x, y, z, ry, () => { for (let j = 0; j < 4; j++) k.box('wood', .1, .04, 1.7, -.18 + j * .13, .45, 0, 0x5a4634).box('wood', .03, .09, 1.7, -.32 - j * .02, .58 + j * .12, 0, 0x5a4634); k.snow(.5, .16, 1.65, 0, .54, 0); for (const q of [-.75, .75]) k.box('solid', .5, .45, .06, 0, .22, q, 0x1b1d20); k.solid(0, 0, .4, .9); });
  for (const [px, py, ry] of G.benches) { const [x, y, z] = at([px, py]); bench(x, y, z, ry); }
  { const [x, y, z] = at(G.swing); k.at(x, y, z, -.75, () => { for (const q of [-1.2, 1.2]) for (const x of [-.35, .35]) k.box('wood', .12, 2.4, .12, x, 1.2, q, 0x8d6a48); for (let i = -1; i <= 1; i++) k.box('wood', .1, .14, 3, i * .35, 2.45, 0, 0x8d6a48).snow(.14, .1, 3, i * .35, 2.56, 0); k.box('wood', .45, .06, 1.6, 0, .55, 0, 0x9a6a42).box('wood', .05, .5, 1.6, -.24, .82, 0, 0x9a6a42).snow(.42, .13, 1.55, .02, .64, 0); for (const q of [-.75, .75]) k.bar('solid', [0, .6, q], [0, 2.4, q], .025, 0x222222); k.string([.42, 2.4, -1.4], [.42, 2.4, 1.4], 'cool', { gap: .11, size: .22 }).spill(0, 0, 4, SPILL.cool, .6).solid(0, 0, .5, 1.3); }); }
  // the fan-shaped pergola in heavy red cedar, reaching from the brick walk well out over the lawn, and its two curved seat walls
  { const [cx, , cz] = at(G.fan), S = .029, y = height(...TG(1000, 860)), a0 = .36, a1 = .93, n = 20, IN = 172, OUT = 330, CEDAR = [0xc48a5a, 0xb67c4e, 0xd09868], on = (a, q) => [cx + Math.cos(a) * q * S, cz + Math.sin(a) * q * S];
    const across = (q, a, b, w, h, Y, c) => { const P = on(a, q), Q = on(b, q), m = (a + b) / 2, M = on(m, q); k.box('wood', Math.hypot(P[0] - Q[0], P[1] - Q[1]) + .04, h, w, M[0], y + Y, M[1], c, 0, -m + Math.PI / 2, 0); };
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, m = (a + b) / 2, A = on(a, IN - 26), B = on(a, OUT + 24), C = on(a, (IN + OUT) / 2 - 1), L = (OUT - IN + 50) * S;
      if (i % 2 === 0) k.box('wood', L, .26, .13, C[0], y + 2.9, C[1], CEDAR[i / 2 % 3], 0, -a, 0).snow(L - .04, .1, .17, C[0], y + 3.12, C[1], 0, -a, 0).string([A[0], y + 2.74, A[1]], [B[0], y + 2.74, B[1]], 'warm', { gap: .2, size: .24, sag: .06 });
      if (i < n) {
        for (const q of [IN, OUT]) { across(q, a, b, .2, .34, 2.6, CEDAR[0]); if (q === OUT || i < 6 || i > 13) { const M = on(m, q), P = on(a, q), Q = on(b, q), l = Math.hypot(P[0] - Q[0], P[1] - Q[1]); k.box('brick', l + .05, .5, .46, M[0], y + .22, M[1], 0x9a948a, 0, -m + Math.PI / 2, 0).snow(l + .06, .13, .5, M[0], y + .52, M[1], 0, -m + Math.PI / 2, 0).solid(M[0], M[1], .25, .25); } }
        for (const q of [204, 236, 266, 298]) across(q, a, b, .07, .07, 3.06, CEDAR[1]);
      }
      // square posts a foot thick, with a base, a cap and braces up to the beam
      for (const [q, every] of [[IN, 10], [OUT, 5]]) if (i % every === 0) {
        const P = on(a, q); k.box('wood', .3, 2.5, .3, P[0], y + 1.25, P[1], CEDAR[0], 0, -a, 0).box('wood', .4, .16, .4, P[0], y + .56, P[1], CEDAR[1], 0, -a, 0).box('wood', .4, .1, .4, P[0], y + 2.4, P[1], CEDAR[1], 0, -a, 0).solid(P[0], P[1], .2, .2);
        for (const d of [-1, 1]) { const e = a + d * .55 / (q * S); if (e < a0 - .01 || e > a1 + .01) continue; const Q = on(e, q); k.bar('wood', [P[0], y + 1.9, P[1]], [Q[0], y + 2.45, Q[1]], .13, CEDAR[2]); }
        for (let j = 0; j < 30; j++) k.bulb(P[0] + Math.cos(j) * .23, y + .7 + j * .056, P[1] + Math.sin(j) * .23, PALETTES.warm[j % 3], .2);
      }
    }
    const M = on(.65, 300), N = on(.65, 205); k.spill(M[0], M[1], 7, SPILL.warm, .9).spill(N[0], N[1], 5, SPILL.warm, .7); }
  // moon door: a ring of arborvitae you step through on the way to Santa's sleigh
  { const [x, y, z] = at(G.moon); hedge(k, [[x, y - .3, z + 1.5], [x, y + .2, z + 1.5], ...Array.from({ length: 18 }, (_, i) => { const a = -.4 + i / 17 * (Math.PI + .8); return [x, y + 1.3 + Math.sin(a) * 1.68, z + Math.cos(a) * 1.68]; }), [x, y + .2, z - 1.5], [x, y - .3, z - 1.5]], .36, 'cool', r); k.snow(.5, .5, .9, x, y + .1, z - 1.75).snow(.5, .5, .9, x, y + .1, z + 1.75);
    for (const [q, pal, off] of [[1.28, 'cool', 0], [1.44, 'cool', .33], [1.44, 'cool', -.33]]) for (let i = 0; i < 96; i++) { const a = i / 96 * 6.2832; if (Math.sin(a) * q < -1.2) continue; k.bulb(x + off, y + 1.3 + Math.sin(a) * q, z + Math.cos(a) * q, PALETTES[pal][i % 3], .26, 2, Math.abs(a - Math.PI / 2) * 1.2); }
    k.spill(x, z, 6, '#a9c4f2', .8).solid(x, z - 1.75, .3, .3).solid(x, z + 1.75, .3, .3); }
  // the sculpture, a starburst of light
  { const [x, y, z] = at(G.sculpture); k.cyl('solid', .3, .36, .5, x, y + .25, z, 0x6e6c6a, 10).cyl('solid', .04, .05, 1.2, x, y + 1, z, 0x2a2c30);
    for (let i = 0; i < 38; i++) { const v = 1 - 2 * (i + .5) / 38, a = i * 2.4, q = Math.sqrt(1 - v * v), l = .75 + (i % 3) * .14, e = [x + Math.cos(a) * q * l, y + 1.75 + v * l, z + Math.sin(a) * q * l]; k.bar('solid', [x, y + 1.75, z], e, .012, 0x9aa0a8).bulb(...e, PALETTES.cool[i % 3], .42, 1); for (const t of [.35, .6, .82]) k.bulb(x + (e[0] - x) * t, y + 1.75 + (e[1] - y - 1.75) * t, z + (e[2] - z) * t, '#cfe4ff', .16); }
    k.spill(x, z, 4.5, '#a9c4f2', .75).solid(x, z, .5, .5); }
  // candles following the bluestone edge of the lawn
  const edge = [[640, 860], [655, 790], [690, 735], [740, 685], [800, 645], [880, 612], [960, 600], [1025, 615]];
  for (let i = 1; i < edge.length; i++) for (const t of [0, .5]) { const [x, y, z] = at([edge[i - 1][0] + (edge[i][0] - edge[i - 1][0]) * t + 22, edge[i - 1][1] + (edge[i][1] - edge[i - 1][1]) * t + 22]); k.cyl('ice', .13, .11, .24, x, y + .1, z, 0xffe0b0, 9).bulb(x, y + .13, z, '#ffb65c', .5).spill(x, z, 2.4, '#ff9a3c', .5); }
}

function shrubLocal(k, x, z, s, pal, r) { foliageBall(k, x, s * .3 - .3, z, s, r); for (let i = 0; i < 30; i++) { const a = r() * 6.28, e = r() * 1.3; k.bulb(x + Math.cos(a) * Math.cos(e) * s * 1.2, s * .3 - .3 + Math.sin(e) * s * .77, z + Math.sin(a) * Math.cos(e) * s * 1.2, PALETTES[pal][i % 2], .15); } k.spill(x, z, 2.6, SPILL[pal], .5); }
