import * as T from '../vendor/three.min.js';
import { RUNS, GRID, LOT, WORLD, ROUTE, PATHS, STANDS, SOLO, DEER, DOGS, GARDEN, MEADOW, TG, WALKS, onConcrete, P, height, rng, ss } from './layout.js';
import { canvas, tex, groundMask, glowMap, lit, shared, buildMaterials } from './materials.js';
import { Forest, leafMaterial } from './trees.js';
import { Lights, PALETTES, SPILL, dressTree } from './lights.js';
import { Kit, buildHome, buildHood, buildPark, buildGarden, buildWalks } from './buildings.js';
import { LAB_TREES, LAB, buildLabyrinth } from './labyrinth.js';
import { ROOF_TREE, PORCH_FIRS } from './house.js';
import { FOUNTAIN_FIRS } from './fountain.js';
import { Film, reflections } from './camera.js';
import { buildSouth } from './south.js';
import { buildMeadow } from './meadow.js';
import { buildFire, buildSledders } from './people.js';
import { buildDeer } from './deer.js';
import { buildNutcracker, puffMaterial } from './nutcracker.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id);
const phone = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EYE = 1.68, FOG = 0x161d30;
const lerp = T.MathUtils.lerp, clamp = T.MathUtils.clamp;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); }
catch { document.body.classList.add('nogl'); throw new Error('WebGL is not available'); }
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(); scene.background = new T.Color(FOG); scene.fog = new T.FogExp2(FOG, .0062);
const camera = new T.PerspectiveCamera(60, 1, .12, 900); camera.rotation.order = 'YXZ';

const nextFrame = () => new Promise(r => setTimeout(r, 0));
const solids = [], glow = [];
let film;
const L = new Lights(), sound = new Sound();
const MOON = new T.Vector3(-.66, .5, .42).normalize();
let forest, route, dogs = [], snowfall, sleigh, smoke, fire, sledders, deer;

// ---------- the guided walk, as a smooth curve ----------
const WALK = 3.15; // metres a second
function makeRoute() {
  const curve = new T.CatmullRomCurve3(ROUTE.map(({ p }) => new T.Vector3(p[0], 0, p[1])), false, 'centripetal');
  curve.arcLengthDivisions = 1200;
  const total = curve.getLength(), lens = curve.getLengths(1200), n = ROUTE.length;
  const stops = ROUTE.map((w, i) => ({ ...w, d: lens[Math.round(i / (n - 1) * 1200)] }));
  // The whole walk is worked out beforehand every STEP metres and smoothed: rounded corners, a view that never snaps, and tight turns taken more slowly.
  const STEP = .2, N = Math.ceil(total / STEP) + 1, table = () => new Float32Array(N), px = table(), pz = table(), yaw = table(), tilt = table(), pc = table();
  const soften = (v, metres) => { const w = Math.round(metres / STEP); for (let pass = 0; pass < 3; pass++) { const o = v.slice(); for (let i = 0; i < N; i++) { const m = Math.min(w, i, N - 1 - i); let q = 0; for (let j = -m; j <= m; j++) q += o[i + j]; v[i] = q / (2 * m + 1); } } };
  const read = (v, d) => { const q = clamp(d / STEP, 0, N - 1.001), i = q | 0; return lerp(v[i], v[i + 1], q - i); };
  for (let i = 0; i < N; i++) { const q = curve.getPointAt(Math.min(1, i * STEP / total)); px[i] = q.x; pz[i] = q.z; }
  soften(px, .8); soften(pz, .8);
  const at = d => new T.Vector3(read(px, d), 0, read(pz, d));
  // Where to look: at the thing named by the stops either side, or along the path where a stop names nothing.
  const between = d => { let i = 0; while (i < n - 2 && stops[i + 1].d < d) i++; const a = stops[i], b = stops[i + 1]; return [a, b, ss(0, 1, (d - a.d) / (b.d - a.d))]; };
  const raw = d => {
    const pos = at(d), eye = height(pos.x, pos.z) + EYE, [a, b, k] = between(d);
    const ang = s => { const t = s.look ? { x: s.look[0], y: s.look[1], z: s.look[2] } : at(Math.min(total, d + 9)).setY(1.5), dx = t.x - pos.x, dz = t.z - pos.z; return [Math.atan2(-dx, -dz), Math.atan2(height(t.x, t.z) + t.y - eye, Math.max(3, Math.hypot(dx, dz)))]; };
    const A = ang(a), B = ang(b); return [A[0] + wrap(B[0] - A[0]) * k, lerp(A[1], B[1], k), lerp(a.pace ?? 1, b.pace ?? 1, k)];
  };
  for (let i = 0; i < N; i++) { const [y, t, p] = raw(Math.min(total, i * STEP)); yaw[i] = i ? yaw[i - 1] + wrap(y - yaw[i - 1]) : y; tilt[i] = t; pc[i] = p; }
  soften(yaw, 1.5); soften(tilt, 1.5);
  for (let i = 1; i < N; i++) { const rate = Math.abs(yaw[i] - yaw[i - 1]) / STEP * WALK; const j = clamp(i, 4, N - 5), bend = Math.abs(wrap(Math.atan2(px[j + 4] - px[j], pz[j + 4] - pz[j]) - Math.atan2(px[j] - px[j - 4], pz[j] - pz[j - 4]))) / STEP / 4 * WALK; pc[i] *= clamp(Math.min(.6 / Math.max(rate, .01), 1.5 / Math.max(bend, .01)), .4, 1); }
  soften(pc, 1.2);
  const aim = d => [read(yaw, d), read(tilt, d)], pace = d => read(pc, d);
  const samples = []; for (let d = 0; d <= total; d += 1) { const p = at(d); samples.push([p.x, p.z, d]); }
  const nearest = (x, z) => samples.reduce((m, s) => { const q = (s[0] - x) ** 2 + (s[1] - z) ** 2; return q < m[0] ? [q, s[2]] : m; }, [1e9, 0]);
  return { total, at, aim, pace, stops, samples, nearest };
}

// ---------- trees ----------
function plantTrees() {
  const r = rng(2026), trees = [], tint = new T.Color();
  const pick = () => { const v = r(); return v < .34 ? 'warm' : v < .62 ? 'multi' : v < .72 ? 'blue' : v < .81 ? 'cool' : v < .9 ? 'red' : 'green'; };
  const clear = (x, z, m) => {
    const [near, along] = route.nearest(x, z); if (near < (m + (along > route.total - 52 ? 9 : 1.1)) ** 2) return false; // the last stretch stays open to the great tree
    for (const s of solids) { if (s.r) { if (Math.hypot(x - s.x, z - s.z) < s.r + m) return false; continue; } const c = Math.cos(s.ry), n = Math.sin(s.ry), dx = x - s.x, dz = z - s.z; if (Math.abs(dx * c - dz * n) < s.hw + m * .8 && Math.abs(dx * n + dz * c) < s.hd + m * .8) return false; }
    for (const [w, ...p] of PATHS) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = (bx - ax) ** 2 + (bz - az) ** 2, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l, 0, 1); if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < w / 2 + m * .6) return false; }
    if (onConcrete(x, z, m * .7)) return false;
    for (const d of DOGS) if (Math.hypot(d.at[0] - x, d.at[1] - z) < m + 1.4) return false;
    for (const [[ax, az], [bx, bz], s] of RUNS) { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, t = clamp((x - ax) * ux + (z - az) * uz, -3, L + 4); if (Math.hypot(ax + ux * t - uz * s * 1.2 - x, az + uz * t + ux * s * 1.2 - z) < 3.4 + m) return false; } // sledding runs
    // the natural garden's clearing
    { const [mx, mz] = MEADOW.at; if (Math.hypot((x - mx) / (MEADOW.rx + 2 + m), (z - mz) / (MEADOW.rz + 2 + m)) < 1) return false; }
    // keep the view of the great tree open all the way down the hill
    for (const [ax, az] of [[-66, 6.5], [-84, 13], [-96, 27]]) { const bx = -125, bz = 46, l = (bx - ax) ** 2 + (bz - az) ** 2, t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l, 0, 1); if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < 5.5 + m) return false; }
    if (Math.hypot(x + 218, z - 34) < 9.6 + m) return false; // the gazebo
    return Math.abs(z + 66) > 9 && x < 40 && z < 207.5 - m * .4;
  };
  const crowdedBy = (list, x, z, m) => list.some(t => Math.hypot(t.x - x, t.z - z) < m);
  const put = (x, z, h, kind, o = {}) => {
    const wide = kind === 'fir' ? .86 + r() * .3 : 1, v = .8 + r() * .35;
    trees.push({ x, z, h, kind, yaw: r() * 6.28, wide, tint: tint.clone().setRGB(v * (.9 + r() * .1), v, v * (.92 + r() * .25)), lights: kind === 'bare' ? (r() < .72 ? 'warm' : pick()) : pick(), ...o });
  };
  put(-125, 46, 25, 'fir', { lights: 'gold', dense: true, star: true, wide: .76 });
  for (const [px, py, h, k, wide] of SOLO) { const [x, z] = P(px, py); put(x, z, x < LOT.rear ? h * 1.8 : h, k === 'c' ? 'fir' : 'bare', { lights: 'warm', ...(wide ? { wide } : {}) }); }
  // the yard's own trees, placed from the photos
  for (const [x, z, h, k, l] of [[7.6, 9.4, 6.5, 'fir', 'cool'], [12, -17.5, 12, 'bare', 'warm'], [-22.9, 8.8, 9, 'bare', 'warm'], [-15.4, -4, 5.5, 'bare', 'cool'], [-13.3, -7.6, 6.5, 'bare', 'warm'], [-34, 8.4, 11, 'bare', 'warm'], [-38, 9.9, 14, 'fir', 'multi'], [-36, -15.6, 9, 'bare', 'warm'], [-46, -15.4, 17, 'bare', 'warm']]) put(x, z, h, k, { lights: l });
  put(ROOF_TREE.x, ROOF_TREE.z, ROOF_TREE.h, 'fir', { lights: 'multi', lift: ROOF_TREE.lift, wide: ROOF_TREE.wide, tint: new T.Color(.34, .78, .4) });
  // seven Moonglow junipers down the north fence, silver-blue, and the transplanted arborvitae by the shed
  for (let i = 0; i < 7; i++) put(-18.2 - i * 1.83, -11.15, 6.1 + r() * .9, 'fir', { lights: i % 2 ? 'blue' : 'cool', wide: .84, tint: new T.Color(.86, 1.08, 1.3) });
  put(-34.4, -7.7, 2.8, 'column', { lights: 'warm', wide: 1.3 });
  for (const [dx, dz, h] of LAB_TREES) put(LAB.x + dx, LAB.z + dz, h, 'bare', { lights: 'warm' });
  for (const f of FOUNTAIN_FIRS) put(f.x, f.z, f.h, 'fir', { lights: f.lights, lift: f.lift, wide: 1.25 });
  // Tranquility Garden planting, tree for tree from the plan
  const garden = (list, h0, h1, kind, lights) => list.forEach((p, i) => { const [x, z] = TG(...p); put(x, z, h0 + r() * (h1 - h0), kind, { lights: Array.isArray(lights) ? lights[i % lights.length] : lights }); });
  garden(GARDEN.conifers, 6, 8.5, 'fir', ['cool', 'blue', 'warm']); garden(GARDEN.arborvitae, 3.6, 4.4, 'column', 'cool'); garden(GARDEN.columnar, 5, 6, 'column', ['warm', 'cool']);
  for (const [dx, dz, h, kind, lights] of MEADOW.evergreens) put(MEADOW.at[0] + dx, MEADOW.at[1] + dz, h, kind, { lights, wide: kind === 'fir' ? 1.1 + r() * .25 : 1.2 });
  // medium arborvitae curving round the back of Santa's sleigh
  for (let i = 0; i < 13; i++) { const a = -1.75 + i / 12 * 3.4, q = 7.4 + (i % 2) * .7; put(-161 + Math.cos(a) * q, 158.5 + Math.sin(a) * q, 3.9 + r() * 1.3, 'column', { lights: ['warm', 'cool', 'multi'][i % 3], wide: 1.25 }); }
  garden(GARDEN.small, 3.6, 4.8, 'bare', ['warm', 'cool', 'warm']); garden([GARDEN.specimen], 8, 8, 'bare', 'warm');
  const bark = { silver: [.84, 1.08, 1.32], green: [.9, 1, .92], gold: [1.35, 1.2, .62], birch: [2.7, 2.65, 2.5], maple: [1.5, .8, .7] };
  for (const [px, py, h, kind, c, lights] of GARDEN.mound) { const [x, z] = TG(px, py); put(x, z, h, kind, { lights, tint: new T.Color(...bark[c]), ...(kind === 'fir' ? { wide: .8 + r() * .3 } : {}) }); }
  garden([[430, 200], [482, 157], [555, 135], [630, 137], [703, 148]], 1.6, 2, 'fir', 'blue');
  for (let x = 330; x < 1330; x += 36) garden([[x, 1070]], 2.7, 3, 'column', x % 72 < 36 ? 'cool' : 'warm'); for (let z = 595; z < 950; z += 36) garden([[1425, z]], 2.7, 3, 'column', 'cool');
  let stand = SOLO.filter(s => P(s[0], s[1])[0] < LOT.rear).length;
  for (const [px, py, rx, ry, n, ever] of STANDS) {
    const [cx, cz] = P(px, py), mine = [];
    for (let i = 0, tries = 0; i < n && tries < 90; tries++) {
      const a = r() * 6.283, q = Math.sqrt(r()), x = cx + Math.cos(a) * q * rx * .342, z = cz + Math.sin(a) * q * ry * .335, e = r() < ever, m = e ? 2.5 : 1.3;
      if (!clear(x, z, m) || Math.hypot(x - LAB.x, z - LAB.z) < 8.5 || trees.some(t => Math.hypot(t.x - x, t.z - z) < 2.9)) continue;
      put(x, z, e ? 12 + r() ** 1.2 * 14 : 13 + r() * 9, e ? 'fir' : 'bare', e ? { wide: .66 + r() * .2 } : {}); i++; stand++;
    }
  }
  // the belt of spruce and hardwood just beyond the back and side fences: four trees for every one the park plan puts there
  const belt = (x, z) => x > -96 && x < -8 && z > -25 && z < 34 && !(x > LOT.rear && z > LOT.n && z < LOT.s) && !(x > -14 && z > 12);
  const had = trees.filter(t => belt(t.x, t.z)).length; let more = had * 3;
  for (let tries = 0; more > 0 && tries < 6000; tries++) {
    const x = -96 + r() * 88, z = -25 + r() * 59, e = r() < .7, m = e ? 1.7 : 1.1;
    if (!belt(x, z) || r() > Math.exp(-Math.max(0, LOT.rear - x - 14) / 9) || !clear(x, z, m) || (x < LOT.rear && route.nearest(x, z)[0] < 16) || trees.some(t => Math.hypot(t.x - x, t.z - z) < 2.5)) continue;
    put(x, z, e ? 11 + r() ** 1.2 * 11 : 11 + r() * 8, e ? 'fir' : 'bare', e ? { wide: .7 + r() * .2 } : {}); more--;
  }
  window.xmasBelt = [had, trees.filter(t => belt(t.x, t.z)).length];
  // Green Giant arborvitae: a towering double wall down both sides of the long corridor, open only at the fountain and where paths cross
  let giants = 0;
  for (const side of [-1, 1]) for (const row of [0, 1]) for (let z = 45 + row * 1.35; z < 194; z += 2.7) {
    const x = -217.5 + side * (12 + row * 3.5 + r() * .4), pz = z + r() * .4;
    if (Math.abs(z - 120) < (row ? 4 : 8) || (side > 0 && z > 146 && (row || z > 150)) || !clear(x, pz, 1.2) || crowdedBy(trees, x, pz, 2)) continue;
    put(x, pz, (row ? 14.5 : 11.5) + r() * 3, 'column', { lights: ['warm', 'cool', 'warm', 'cool', 'multi'][Math.floor(z / 8.1 + side) % 5], wide: .95 + r() * .15, giant: true }); giants++;
  }
  window.xmasGiants = giants;
  // Arneson's mature woods: four more tall trees for every one above, thickening the mapped stands outward while the lawns, meadow, gardens and walks stay open
  const open = (x, z) => (Math.abs(x + 217.5) < 18.5 && z > 30 && z < 206) || (x > -214 && x < -166 && z > 150 && z < 199) || Math.hypot(x + 125, z - 46) < 19 || Math.hypot(x - LAB.x, z - LAB.z) < 13 || Math.hypot(x + 217, z - 32) < 15 || x > LOT.rear - 1;
  let want = stand * 4; const cell = new Map(), key = (x, z) => (Math.floor(x / 4) + 500) * 2000 + Math.floor(z / 4) + 500;
  for (const t of trees) { const q = key(t.x, t.z); cell.has(q) ? cell.get(q).push(t) : cell.set(q, [t]); }
  const crowded = (x, z, m) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cell.get(key(x + i * 4, z + j * 4)) || []) if (Math.hypot(t.x - x, t.z - z) < m) return true; return false; };
  for (let tries = 0; want > 0 && tries < 40000; tries++) {
    const [px, py, rx, ry, , ever] = STANDS[r() * STANDS.length | 0], [cx, cz] = P(px, py), a = r() * 6.283, q = Math.sqrt(r()) * (tries < 12000 ? 1.5 : 2.1);
    const x = cx + Math.cos(a) * q * (rx * .342 + 2), z = cz + Math.sin(a) * q * (ry * .335 + 2), e = r() < Math.max(.35, ever), h = e ? 12 + r() ** 1.1 * 15 : 13 + r() * 10, wide = .58 + r() * .2;
    if (Math.abs(x - WORLD.cx) > WORLD.w / 2 - 3 || Math.abs(z - WORLD.cz) > WORLD.d / 2 - 3 || open(x, z) || crowded(x, z, e ? 2.7 : 2.3) || !clear(x, z, e ? h * .235 * wide * .8 : 1.4)) continue;
    put(x, z, h, e ? 'fir' : 'bare', { ...(e ? { wide } : {}), wood: true }); want--;
    const t = trees.at(-1), k2 = key(x, z); cell.has(k2) ? cell.get(k2).push(t) : cell.set(k2, [t]);
  }
  // a stand of tall trees closing the view south of the Tranquility Garden, behind its clipped hedge
  let south = 0;
  for (let tries = 0; south < 38 && tries < 4000; tries++) {
    const x = -208 + r() * 54, z = 193 + r() * 16, e = r() < .72, h = e ? 13 + r() * 12 : 12 + r() * 8;
    if (Math.hypot(x - LAB.x, z - LAB.z) < 12 || crowdedBy(trees, x, z, 3.1) || !clear(x, z, e ? 2.6 : 1.4)) continue;
    put(x, z, h, e ? 'fir' : 'bare', { ...(e ? { wide: .64 + r() * .2 } : {}), wood: true }); south++;
  }
  // the gazebo's own tree, and a few big ones between the houses over the fence
  put(-218, 34, 3.4, 'fir', { lights: 'multi', lift: .32, wide: 1.15 });
  for (const [x, z, h, k] of [[-296, 218, 14, 'fir'], [-270, 219, 11, 'bare'], [-243, 217, 13, 'fir'], [-240, 236, 19, 'fir'], [-233, 240, 16, 'fir'], [-203, 239, 21, 'fir'], [-203.5, 218, 10, 'bare'], [-178, 216, 13, 'fir'], [-153, 218, 12, 'bare'], [-129, 217, 14, 'fir'], [-104, 219, 11, 'bare'], [-78, 217, 13, 'fir'], [-54, 219, 12, 'bare'], [-30, 217, 13, 'fir'], [-222, 246, 18, 'fir'], [-211, 247, 20, 'fir']]) put(x, z, h, k, k === 'fir' ? { wide: .75 + r() * .2 } : {});
  for (const [x, z, , h, tall] of PORCH_FIRS) put(x, z, tall, 'fir', { lights: 'warm', lift: height(8, -3) - height(x, z) + .12 + h, wide: 1.2 });
  // the Tranquility Garden's barriers: arborvitae planted shoulder to shoulder
  { const q = rng(612); for (const line of GARDEN.barriers) { let left = 0; for (let i = 1; i < line.length; i++) { const [x0, z0] = TG(...line[i - 1]), [x1, z1] = TG(...line[i]), L = Math.hypot(x1 - x0, z1 - z0); let s = left; for (; s <= L; s += .78) put(x0 + (x1 - x0) * s / L + (q() - .5) * .12, z0 + (z1 - z0) * s / L + (q() - .5) * .12, 2.9 + q() * .5, 'column', { lights: 'cool', wide: 1.35 }); left = s - L; } } }
  window.xmasSouth = south;
  window.xmasWoods = [stand, stand * 5 - want];
  return trees;
}

// ---------- ground ----------
function makeGround() {
  const { nx, nz } = GRID, g = new T.PlaneGeometry(WORLD.w, WORLD.d, nx, nz);
  g.rotateX(-Math.PI / 2); g.translate(WORLD.cx, 0, WORLD.cz);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const m = new T.Mesh(g, lit(new T.MeshStandardMaterial({ roughness: .92 }), { ground: true, spill: 1.25 })); m.receiveShadow = true; scene.add(m);
  // open snow beyond the modelled square, with a hole cut where the park sits
  const box = (w, d) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(q => new T.Vector2(...q)), land = new T.Shape(box(1200, 1200)); land.holes.push(new T.Shape(box(WORLD.w / 2 - 1, WORLD.d / 2 - 1)));
  const far = new T.Mesh(new T.ShapeGeometry(land), new T.MeshLambertMaterial({ color: 0xb4c0d6 })); far.rotation.x = -Math.PI / 2; far.position.set(WORLD.cx, -.45, WORLD.cz); scene.add(far);
}

function makeSky() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { uMoon: { value: MOON }, uFog: { value: new T.Color(FOG) }, uClouds: shared.uRelief },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uMoon, uFog; uniform sampler2D uClouds;
      float h(vec3 p){ p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      void main(){
        vec3 d = normalize(vD); float y = max(d.y, 0.);
        vec3 c = mix(vec3(.045, .085, .19), vec3(.004, .010, .034), smoothstep(0., .55, y));
        float west = pow(max(dot(normalize(vec3(d.x, 0., d.z)), vec3(-.96, 0., .28)), 0.), 3.);
        c += vec3(.34, .15, .05) * west * exp(-y * 11.) * .7 + vec3(.09, .06, .04) * exp(-y * 16.);
        vec3 q = d * 190., f = fract(q) - .5; float s = h(floor(q)); float star = step(.9955, s) * smoothstep(.34, .02, length(f)) * (.3 + 1.6 * fract(s * 917.));
        float cl = texture2D(uClouds, d.xz / (d.y + .28) * .16).b * .65 + texture2D(uClouds, d.zx / (d.y + .28) * .37).b * .35;
        cl = smoothstep(.5, .72, cl) * smoothstep(.02, .3, d.y);
        float m = dot(d, uMoon);
        c += star * (1. - cl) * smoothstep(.05, .25, d.y);
        c = mix(c, vec3(.05, .065, .12) + vec3(.35, .4, .5) * pow(max(m, 0.), 26.), cl * .6);
        c += vec3(.5, .58, .75) * (pow(max(m, 0.), 900.) * .55 + pow(max(m, 0.), 60.) * .13);
        float disc = smoothstep(.99948, .99958, m); c = mix(c, vec3(1.5, 1.42, 1.25) * (.86 + .14 * h(floor(d * 260.))), disc);
        c = mix(uFog * .92, c, smoothstep(-.02, .1, d.y));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const s = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; scene.add(s);
}

// the rest of Edina: a hazy line of trees and lit windows all the way round
function makeTreeline() {
  const r = rng(52), W = 4096, H = 256, t = tex(canvas(W, H, g => {
    for (const [col, lo, amp] of [['#1b2747', 96, 70], ['#111b36', 60, 78]]) for (let x = -20; x < W + 20; x += 5 + r() * 9) {
      const h = lo + r() * amp * (.6 + .4 * Math.sin(x * .013)); g.fillStyle = col;
      if (r() < .93) { const w = 9 + r() * 10; g.beginPath(); g.moveTo(x, H - h); for (let i = 1; i <= 7; i++) { g.lineTo(x + w * i / 7 * (i % 2 ? 1 : .7), H - h + h * i / 7); } g.lineTo(x - w, H); for (let i = 7; i; i--) g.lineTo(x - w * i / 7 * (i % 2 ? 1 : .7), H - h + h * i / 7); g.fill(); }
      else { g.strokeStyle = col; for (let i = 0; i < 16; i++) { g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, H - h * .3); g.quadraticCurveTo(x + (r() - .5) * 20, H - h * .6, x + (r() - .5) * 46, H - h * (.7 + r() * .3)); g.stroke(); } g.fillRect(x - 2, H - h * .5, 4, h * .5); }
    }
    g.fillStyle = '#0d1630'; g.fillRect(0, H - 34, W, 34);
    for (let i = 0; i < 520; i++) { g.fillStyle = ['#ffc46b', '#ffb04a', '#ffdca0', '#ff5a48', '#6fa2ff', '#5fe08a'][r() < .72 ? i % 3 : i % 6]; g.globalAlpha = .4 + r() * .6; const s = 1.2 + r() * 1.8; g.fillRect(r() * W, H - 16 - r() * 62, s, s); }
  }), { aniso: 2 }); t.wrapS = T.RepeatWrapping; t.repeat.x = 3;
  const m = new T.Mesh(new T.CylinderGeometry(310, 310, 34, 64, 1, true), new T.MeshBasicMaterial({ map: t, side: T.BackSide, transparent: true, depthWrite: false, fog: false }));
  m.position.set(WORLD.cx, 10, WORLD.cz); m.renderOrder = -4; scene.add(m);
}

function makeSnowfall() {
  const n = phone ? 2200 : 4500, r = rng(8), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p.set([r(), r(), r()], i * 3); s[i] = r(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aS', new T.BufferAttribute(s, 1));
  const u = { uTime: { value: 0 }, uCam: { value: new T.Vector3() }, uScale: { value: 1 } };
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `attribute float aS; uniform float uTime, uScale; uniform vec3 uCam; varying float vA;
      void main(){ vec3 B = vec3(34., 17., 34.); vec3 q = position * B; q.y -= uTime * (.55 + aS * .5); q.x += sin(uTime * .5 + aS * 40.) * .6 + uTime * .22; q.z += cos(uTime * .4 + aS * 70.) * .5;
      q = mod(q - uCam + B * .5, B) - B * .5; vec4 mv = viewMatrix * vec4(q + uCam, 1.); float d = -mv.z;
      gl_PointSize = clamp((.018 + aS * .022) * uScale / max(d, .1), 1., 15.); vA = smoothstep(.5, 1.6, d) * smoothstep(17., 9., d) * (.35 + .5 * aS); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.86, .91, 1., smoothstep(1., .2, d) * vA * .6);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return u;
}

// ---------- footprints and paw prints pressed into the snow ----------
function makePrints() {
  const art = paw => tex(canvas(64, 64, g => {
    const dent = (x, y, a, b) => { g.fillStyle = 'rgba(190,210,245,.16)'; g.beginPath(); g.ellipse(x + 1.5, y + 2.5, a + 2, b + 2, 0, 0, 7); g.fill(); const k = g.createRadialGradient(x, y, 1, x, y, Math.max(a, b)); k.addColorStop(0, 'rgba(22,32,62,.8)'); k.addColorStop(1, 'rgba(34,48,84,.5)'); g.fillStyle = k; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
    if (paw) { dent(32, 41, 12, 10); dent(14, 26, 5, 7); dent(26, 16, 5, 7); dent(39, 16, 5, 7); dent(51, 26, 5, 7); } else { dent(32, 21, 12, 17); dent(32, 50, 9.5, 9); }
  }));
  const geo = new T.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mk = (map, list, w, h) => {
    const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, opacity: .8 }), list.length);
    const o = new T.Object3D(), up = new T.Vector3(0, 1, 0), n = new T.Vector3(), q = new T.Quaternion();
    list.forEach(([x, z, yaw], i) => { const e = .4; n.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); o.position.set(x, height(x, z) + .035, z); o.quaternion.setFromUnitVectors(up, n).multiply(q.setFromAxisAngle(up, yaw)); o.scale.set(w, 1, h); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  };
  const r = rng(4), feet = [], paws = [];
  for (const [lane, dir] of [[-.5, 1], [.55, 1], [1.2, -1]]) for (let d = 26, i = 0; d < route.total - 1; d += .68, i++) { const a = route.at(d), b = route.at(d + .3), yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)), side = lane + (i % 2 ? .13 : -.13) + Math.sin(d * .21 + lane) * .3; feet.push([a.x + Math.cos(yaw) * side, a.z - Math.sin(yaw) * side, yaw + (dir < 0 ? Math.PI : 0) + (r() - .5) * .25]); }
  // sledders and wanderers have been across the bowl all day
  for (const [x0, z0, x1, z1, w] of [[-104, -8, -118, 34, 3], [-101, -9, -140, 38, -5], [-150, 88, -112, 62, 4], [-72, 40, -110, 74, 3], [-176, 62, -138, 56, -4], [-130, 92, -132, 60, 2]]) { const l = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(x1 - x0), -(z1 - z0)); for (let t = 0, i = 0; t < l; t += .66, i++) { const q = Math.sin(t / l * 5) * w + (i % 2 ? .13 : -.13); feet.push([x0 + (x1 - x0) * t / l + Math.cos(yaw) * q, z0 + (z1 - z0) * t / l - Math.sin(yaw) * q, yaw + (r() - .5) * .3]); } }
  for (const d of DOGS) { const s = route.at(route.nearest(...d.at)[1]), dx = d.at[0] - s.x, dz = d.at[1] - s.z, len = Math.hypot(dx, dz), yaw = Math.atan2(-dx, -dz); for (let t = .5, i = 0; t < len - .7; t += .32, i++) { const w = Math.sin(t * .5) * .5 + (i % 2 ? .1 : -.1); paws.push([s.x + dx * t / len + Math.cos(yaw) * w, s.z + dz * t / len - Math.sin(yaw) * w, yaw]); } }
  const inSnow = feet.filter(f => !onConcrete(f[0], f[1], .1));
  mk(art(false), inSnow, .17, .36); mk(art(true), paws, .17, .17);
}

// ---------- the dogs: real photos, nestled into the snow ----------
async function makeDogs(kit) {
  const load = new T.TextureLoader();
  const hatRed = lit(new T.MeshStandardMaterial({ color: 0xc21822, roughness: .9, emissive: 0x3a0508 })), fur = lit(new T.MeshStandardMaterial({ color: 0xf2f0ee, roughness: 1, emissive: 0x2a2723 }));
  await Promise.all(DOGS.map(async d => {
    const t = await load.loadAsync(`images/dogs/${d.id}.png`); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const w = d.h * t.image.width / t.image.height, g = new T.Group(), y = height(...d.at);
    const dark = d.id === 'otto' || d.id === 'river', body = new T.Mesh(new T.PlaneGeometry(w, d.h), new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, side: T.DoubleSide, color: dark ? 0xffeedd : d.id === 'nilla' ? 0xd6cbbf : 0xb8aa9a }));
    d.sink -= .12; body.position.y = d.h / 2 - d.sink; g.add(body);
    const [hx, hy, hw] = d.hat, H = hw * w, hat = new T.Group();
    const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new T.Vector3(u * u * H * .52, H * (.95 * u - .42 * u * u * u), 0)); }
    const cone = new T.BufferGeometry(), pos = [], idx = []; pts.forEach((c, i) => { for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.2832, R = H * .46 * (1 - i / 8) + .004; pos.push(c.x + Math.cos(a) * R, c.y, Math.sin(a) * R); } });
    for (let i = 0; i < 8; i++) for (let k = 0; k < 12; k++) { const q = i * 13 + k; idx.push(q, q + 13, q + 1, q + 1, q + 13, q + 14); }
    cone.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cone.setIndex(idx); cone.computeVertexNormals();
    const band = new T.Mesh(new T.TorusGeometry(H * .46, H * .115, 8, 20), fur); band.rotation.x = Math.PI / 2; const pom = new T.Mesh(new T.SphereGeometry(H * .14, 10, 8), fur); pom.position.copy(pts[8]);
    hat.add(new T.Mesh(cone, hatRed), band, pom); hat.position.set((hx - .5) * w, d.h * (1 - hy) - d.sink, .03); hat.scale.z = .6; hat.rotation.z = -.1; g.add(hat);
    g.position.set(d.at[0], y, d.at[1]); scene.add(g);
    dogs.push({ ...d, g, hat, found: false, x: d.at[0], z: d.at[1] });
  }));
}
function dogNests(kit) { // snow banks, a lantern each, and their light: built with the rest of the scenery
  kit.zone = 'dogs';
  for (const d of DOGS) { const [x, z] = d.at, y = height(x, z);
    const g = new T.SphereGeometry(1, 28, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = .92 + .1 * Math.sin(a * 2 + x) + .06 * Math.sin(a * 5 + z); p.setXYZ(i, p.getX(i) * q, p.getY(i) * .2 * (1 + .25 * Math.sin(a * 3 + z)), p.getZ(i) * q); } g.computeVertexNormals(); kit.add('snow', g, x, y, z, 0xdfe8f5);
    for (const [a, q] of [[.4, 1.15], [2.6, 1.2]]) { const lx = x + Math.cos(a) * q, lz = z + Math.sin(a) * q; kit.cyl('solid', .12, .13, .04, lx, y + .04, lz, 0x222222).cyl('glow', .07, .07, .2, lx, y + .17, lz, 0xffc36b).add('solid', new T.ConeGeometry(.13, .12, 6), lx, y + .34, lz, 0x222222).bulb(lx, y + .18, lz, '#ffc06a', .7); }
    kit.spill(x, z, 5, '#ff9d45', .8).solid(x, z, .55, .55);
  }
}

function lanterns(kit) { // ice lanterns, a Minnesota habit, along both sides of the walk
  kit.zone = 'park';
  const one = (x, z) => { const y = height(x, z); kit.cyl('ice', .13, .11, .24, x, y + .1, z, 0xffe0b0, 9); L.add(x, y + .13, z, '#ffb65c', .5, 0); glow.push([x, z, 2.6, '#ff9a3c', .55]); };
  const s0 = route.stops.find(s => s.name === 'Into the park').d, tun = route.stops.find(s => s.name === 'The tunnel of lights').d, tg0 = route.stops.find(s => s.name === 'The Tranquility Garden').d - 7, tg1 = route.stops.find(s => s.name === 'The moon door').d + 5;
  for (let d = s0 + 2; d < route.total; d += 4.6) { if ((d > tun - 6 && d < route.stops.find(s => s.name === 'The fountain').d + 2) || (d > tg0 && d < tg1)) continue; const a = route.at(d), b = route.at(d + .4), yaw = Math.atan2(b.x - a.x, b.z - a.z); for (const s of [-1, 1]) { const x = a.x + Math.cos(yaw) * s * 1.9, z = a.z - Math.sin(yaw) * s * 1.9; if (!onConcrete(x, z, .2) && Math.hypot(x - LAB.x, z - LAB.z) > 6) one(x, z); } }
}

function makeSleigh() { // crosses the sky now and then, small and far away
  const t = tex(canvas(512, 96, g => { g.fillStyle = g.strokeStyle = '#04060c'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const x = 60 + i * 72, y = 50 - i % 2 * 3; g.beginPath(); g.ellipse(x, y, 20, 8, -.08, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 14, y - 2); g.lineTo(x - 27, y - 19); g.lineWidth = 8; g.stroke(); g.beginPath(); g.ellipse(x - 32, y - 21, 9, 4.5, .3, 0, 7); g.fill(); g.lineWidth = 2; for (const [a, b, c, d] of [[-14, 5, -30, 17], [-10, 6, -20, 22], [12, 5, 26, 18], [15, 4, 32, 12], [-28, -24, -22, -40], [-25, -32, -15, -38]]) { g.beginPath(); g.moveTo(x + a, y + b); g.lineTo(x + c, y + d); g.stroke(); } }
    g.beginPath(); g.moveTo(30, 46); g.lineTo(390, 46); g.lineWidth = 1.2; g.stroke();
    g.beginPath(); g.moveTo(378, 40); g.quadraticCurveTo(384, 66, 410, 66); g.lineTo(456, 66); g.quadraticCurveTo(478, 50, 470, 26); g.lineTo(452, 44); g.lineTo(400, 48); g.fill(); g.lineWidth = 3; g.beginPath(); g.moveTo(372, 66); g.quadraticCurveTo(376, 78, 392, 77); g.lineTo(478, 77); g.stroke();
    g.beginPath(); g.arc(424, 36, 13, 0, 7); g.fill(); g.beginPath(); g.arc(422, 20, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(414, 15); g.lineTo(438, 8); g.lineTo(430, 20); g.fill(); g.beginPath(); g.arc(452, 34, 15, 0, 7); g.fill(); }));
  const m = new T.Mesh(new T.PlaneGeometry(46, 8.6), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); m.renderOrder = -5; m.visible = false; scene.add(m); return m;
}
function makeSmoke() {
  const t = tex(canvas(64, 64, g => { const k = g.createRadialGradient(32, 32, 2, 32, 32, 32); k.addColorStop(0, 'rgba(190,200,220,.5)'); k.addColorStop(1, 'rgba(190,200,220,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); }));
  return Array.from({ length: 9 }, (_, i) => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.userData.o = i / 9; m.renderOrder = 4; scene.add(m); return m; });
}

// ---------- build, a slice at a time so the title stays responsive ----------
async function build() {
  const step = async (pct, text) => { $('bar').style.transform = `scaleX(${pct})`; $('status').textContent = text; await nextFrame(); };
  await step(.08, 'Shovelling the walk');
  route = makeRoute();
  film = new Film(renderer, phone);
  const mats = buildMaterials(reflections(renderer)); mats.leaf = leafMaterial(); mats.puff = puffMaterial(calm); const kit = new Kit(mats, L, glow, solids);
  makeSky(); makeTreeline();
  await step(.2, 'Hanging lights on the house');
  buildHome(kit, scene); fire = buildFire(kit, scene); deer = buildDeer(kit, scene, calm); await nextFrame(); buildHood(kit);
  await step(.35, 'Opening the park');
  buildNutcracker(kit); buildPark(kit); buildGarden(kit); buildWalks(kit); buildLabyrinth(kit, scene); buildSouth(kit); lanterns(kit); dogNests(kit); await nextFrame(); kit.build(scene);
  await step(.5, 'Planting the pines');
  const trees = plantTrees(); forest = new Forest(scene, trees, phone ? 20 : 30, phone ? 60 : 90);
  await step(.7, 'Untangling the lights');
  const contacts = [];
  for (const t of trees) { if (t.lift) { dressTree(L, t, forest.anchors); continue; } contacts.push([t.x, t.z, t.kind === 'fir' ? t.h * .2 : t.kind === 'column' ? 1.3 : 1.1, .55]); solids.push({ x: t.x, z: t.z, r: t.kind === 'fir' ? Math.min(1.5, t.h * .11) : t.kind === 'column' ? .8 : .45 }); if (t.lights) { dressTree(L, t, forest.anchors, phone); const R = t.dense ? 15 : t.kind === 'fir' ? 2.6 + t.h * .34 : t.kind === 'column' ? (t.giant ? 4.2 : 2.6) : 2 + t.h * .28; glow.push([t.x, t.z, R, SPILL[t.lights], t.dense ? 1 : t.wood ? .3 : .8]); if (t.dense) glow.push([t.x, t.z, 9, SPILL.gold, .7]); } }
  L.build(scene);
  for (const { at: [x, z], turn, size } of DEER) for (const [u, r, q] of [[.33, .3, .75], [-.4, .3, .75], [0, .62, .4]]) contacts.push([x + Math.cos(turn) * u * size, z - Math.sin(turn) * u * size, r * size, q]);
  shared.uMask.value = groundMask(contacts); shared.uGlow.value = glowMap(glow);
  await step(.85, 'Letting it snow');
  makeGround(); buildMeadow(scene, calm); sledders = buildSledders(scene, calm); makePrints(); snowfall = makeSnowfall(); sleigh = makeSleigh(); smoke = makeSmoke();
  await makeDogs();
  scene.add(new T.HemisphereLight(0x7189b8, 0x39435a, .5));
  const moon = new T.DirectionalLight(0xb7c8ee, 1.25), c = new T.Vector3(WORLD.cx, 0, 47);
  moon.position.copy(MOON).multiplyScalar(320).add(c); moon.target.position.copy(c); scene.add(moon, moon.target);
  moon.castShadow = true; const sc = moon.shadow.camera; sc.left = -205; sc.right = 205; sc.top = 150; sc.bottom = -150; sc.near = 60; sc.far = 640;
  moon.shadow.mapSize.set(phone ? 2048 : 4096, phone ? 2048 : 4096); moon.shadow.bias = -.0006; moon.shadow.normalBias = .12;
  resize(); place(0); camera.updateMatrixWorld();
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; forest.showAll();
  film.render(scene, camera, 0); // shadows are drawn once here and kept
  await step(1, '');
}

// ---------- moving about ----------
const S = { mode: 'title', d: 0, speed: 0, x: 0, z: 0, yaw: 0, pitch: 0, oy: 0, op: 0, lookIdle: 9, bob: 0, y: 0, named: '', keys: new Set(), stick: [0, 0], found: 0, blend: null, still: 0 };
function place(d) { const p = route.at(d); S.x = p.x; S.z = p.z; S.y = height(p.x, p.z) + EYE; [S.yaw, S.pitch] = route.aim(d); }
function collide(x, z) {
  for (let n = 0; n < 2; n++) for (const s of solids) {
    const dx = x - s.x, dz = z - s.z;
    if (s.r) { const q = Math.hypot(dx, dz), R = s.r + .3; if (q < R && q > 1e-4) { x = s.x + dx / q * R; z = s.z + dz / q * R; } continue; }
    if (Math.abs(dx) > s.hw + s.hd + 1 || Math.abs(dz) > s.hw + s.hd + 1) continue;
    const c = Math.cos(s.ry), k = Math.sin(s.ry), lx = dx * c - dz * k, lz = dx * k + dz * c, ox = s.hw + .35 - Math.abs(lx), oz = s.hd + .35 - Math.abs(lz);
    if (ox > 0 && oz > 0) { const nx = ox < oz ? lx + Math.sign(lx || 1) * ox : lx, nz = ox < oz ? lz : lz + Math.sign(lz || 1) * oz; x = s.x + nx * c + nz * k; z = s.z - nx * k + nz * c; }
  }
  return [clamp(x, -285, 60), clamp(z, -100, 207)];
}
function setMode(m) { S.mode = m; document.body.dataset.mode = m; $('mode').textContent = m === 'free' ? 'Rejoin walk' : 'Free walk'; }
function begin() { sound.start(); syncSound(); setMode('tour'); S.speed = 0; $('mode').focus({ preventScroll: true }); }
// fade out, and in again at another point of the guided walk
let jumping = false;
function jump(d, then) {
  if (jumping) return; jumping = true; $('view').classList.add('cut');
  setTimeout(() => { jumping = false; S.d = d; S.speed = 0; S.oy = S.op = 0; S.hold = 0; S.blend = null; S.named = ''; setMode('tour'); then?.(); $('view').classList.remove('cut'); }, 650);
}
// back to the title with nothing found, nothing switched on and the music off
function home() {
  jump(0, () => {
    setMode('title'); clearTimeout(sayTimer); $('caption').classList.remove('on'); S.keys.clear(); S.stick = [0, 0]; S.vx = S.vz = 0;
    S.found = 0; for (const d of dogs) d.found = d.met = false;
    setLoop(false); setHunt(false); sound.set(false); syncSound(); $('begin').focus({ preventScroll: true });
  });
}
function setLoop(on) { S.loop = on; $('loop').setAttribute('aria-pressed', on); stayAwake(); }
// the scavenger hunt: arrows to the dogs, and a tally
function setHunt(on) { S.hunt = on; $('hunt').setAttribute('aria-pressed', on); tally(); }
function tally() { $('count').textContent = S.hunt ? `${S.found} of ${DOGS.length} dogs found` : ''; }
function toggleMode() {
  if (jumping) return;
  if (S.mode === 'tour') { S.yaw += S.oy; S.pitch = clamp(S.pitch + S.op, -1.2, 1.2); S.oy = S.op = 0; setMode('free'); say(phone ? 'Left thumb to walk, right thumb to look' : 'Arrow keys or WASD to walk, drag to look', 5); }
  else { let d = route.nearest(S.x, S.z)[1]; if (d > route.total - 4) d = 0;
    const to = route.at(d);
    if (Math.hypot(S.x - to.x, S.z - to.z) > 25) { // too far to stroll: fade out and in instead
      jump(d); return;
    }
    S.blend = { t: 0, x: S.x, z: S.z, yaw: S.yaw, pitch: S.pitch, y: S.y }; S.d = d; S.speed = 0; S.oy = S.op = 0; setMode('tour'); }
}
let sayTimer; function say(t, s = 4) { const e = $('caption'); e.textContent = t; e.classList.add('on'); clearTimeout(sayTimer); sayTimer = setTimeout(() => e.classList.remove('on'), s * 1000); }
function syncSound() { $('sound').setAttribute('aria-pressed', sound.on); }

const ptr = new Map();
$('view').addEventListener('pointerdown', e => { if (S.mode === 'title') return; const left = S.mode === 'free' && e.pointerType !== 'mouse' && e.clientX < innerWidth * .45 && ![...ptr.values()].some(p => p.stick); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, stick: left }); $('view').setPointerCapture(e.pointerId); if (left) { const k = $('stick'); k.style.left = e.clientX + 'px'; k.style.top = e.clientY + 'px'; k.classList.add('on'); } });
$('view').addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (p.stick) { let a = (p.x - p.x0) / 52, b = (p.y - p.y0) / 52; const l = Math.max(1, Math.hypot(a, b)); S.stick = [a / l, b / l]; $('nub').style.transform = `translate(${a / l * 34}px, ${b / l * 34}px)`; return; }
  const k = 2.6 / Math.min(900, Math.max(innerWidth, innerHeight)); if (S.mode === 'tour') { S.oy = clamp(S.oy + dx * k, -2.8, 2.8); S.op = clamp(S.op + dy * k, -.9, .9); S.lookIdle = 0; } else { S.yaw += dx * k; S.pitch = clamp(S.pitch + dy * k, -1.2, 1.2); } });
const lift = e => { const p = ptr.get(e.pointerId); if (p?.stick) { S.stick = [0, 0]; $('stick').classList.remove('on'); $('nub').style.transform = ''; } ptr.delete(e.pointerId); };
$('view').addEventListener('pointerup', lift); $('view').addEventListener('pointercancel', lift);
const KEY = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'tl', ArrowRight: 'tr', KeyA: 'l', KeyD: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', e => { const k = KEY[e.code]; if (!k || S.mode === 'title' || e.metaKey || e.ctrlKey) return; if (k !== 'run') e.preventDefault(); if (S.mode === 'tour' && 'fblr'.includes(k)) toggleMode(); S.keys.add(k); });
addEventListener('keyup', e => S.keys.delete(KEY[e.code])); addEventListener('blur', () => S.keys.clear());
$('begin').addEventListener('click', begin); $('mode').addEventListener('click', toggleMode); $('home').addEventListener('click', home);
$('hunt').addEventListener('click', () => { setHunt(!S.hunt); const left = DOGS.length - S.found; say(!S.hunt ? 'Scavenger hunt off' : left ? 'Scavenger hunt on. Arrows point to nearby dogs.' : 'You’ve found all five dogs.', 5); });
for (const b of document.querySelectorAll('#jumps [data-stop]')) b.addEventListener('click', () => jump(route.stops.find(s => s.name === b.dataset.stop).d));
// a looping walk keeps the screen awake where the browser allows it
let awake; const stayAwake = async () => { try { if (S.loop && !document.hidden) awake = await navigator.wakeLock?.request('screen'); else { await awake?.release(); awake = null; } } catch { /* not allowed just now */ } };
$('loop').addEventListener('click', () => { setLoop(!S.loop); say(S.loop ? 'Loop on' : 'Loop off', 2); });
document.addEventListener('visibilitychange', stayAwake);
$('toggle').addEventListener('click', () => $('toggle').setAttribute('aria-expanded', !document.body.classList.toggle('bare')));
$('sound').addEventListener('click', () => { sound.on ? sound.set(false) : sound.start(); syncSound(); say(sound.on ? 'Music on' : 'Music off', 2); });
document.addEventListener('visibilitychange', () => sound.hush(document.hidden));

let dpr = Math.min(devicePixelRatio || 1, phone ? 1.6 : 2);
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); film?.size(Math.floor(w * dpr), Math.floor(h * dpr));
  camera.aspect = w / h; camera.fov = w < h ? 70 : 56; camera.updateProjectionMatrix();
  const s = h * dpr / (2 * Math.tan(camera.fov * Math.PI / 360)); if (L.uniforms) { L.uniforms.uScale.value = s; L.uniforms.uDpr.value = dpr; } if (snowfall) snowfall.uScale.value = s;
}
addEventListener('resize', () => route && resize());

function advance(dt) {
  let moving = 0;
  if (S.mode === 'title') { S.d = 0; place(0); S.yaw += Math.sin(shared.uTime.value * .12) * .035; S.pitch = innerWidth < innerHeight ? -.2 : -.19; }
  else if (S.mode === 'tour') {
    const end = route.total - S.d; S.speed = lerp(S.speed, Math.min(WALK * route.pace(S.d + S.speed), end * .5), 1 - Math.exp(-dt * 1.2)); S.d = Math.min(route.total, S.d + S.speed * dt); moving = S.speed; place(S.d);
    // looping: a minute with the great tree, then back to the front lawn
    if (S.loop && end < 1 && !jumping) { S.hold = (S.hold || 0) + dt; if (S.hold >= 60) jump(0); } else S.hold = 0;
    S.lookIdle += dt; if (S.lookIdle > 2.2 && !ptr.size) { const k = Math.exp(-dt * .9); S.oy *= k; S.op *= k; }
    if (S.blend) { const b = S.blend; b.t += dt / 2.2; const k = ss(0, 1, b.t); S.x = lerp(b.x, S.x, k); S.z = lerp(b.z, S.z, k); S.y = lerp(b.y, S.y, k); S.yaw = b.yaw + wrap(S.yaw - b.yaw) * k; S.pitch = lerp(b.pitch, S.pitch, k); if (b.t >= 1) S.blend = null; }
    const stop = [...route.stops].reverse().find(s => s.name && s.d <= S.d + .5); if (stop && stop.name !== S.named) { S.named = stop.name; say(stop.name, stop.name === 'Merry Christmas' ? 60 : 4.5); if (stop.name === 'Merry Christmas') S.ended = true; }
  } else {
    const K = S.keys, on = k => K.has(k) ? 1 : 0; let f = on('f') - on('b') - S.stick[1], r = on('r') - on('l') + S.stick[0]; const l = Math.max(1, Math.hypot(f, r)), v = (on('run') ? 5.2 : 3.1) / l;
    S.yaw += (on('tl') - on('tr')) * dt * 1.5; const s = Math.sin(S.yaw), c = Math.cos(S.yaw), want = Math.hypot(f, r) * v; moving = want;
    S.vx = lerp(S.vx || 0, (-s * f + c * r) * v, 1 - Math.exp(-dt * 8)); S.vz = lerp(S.vz || 0, (-c * f - s * r) * v, 1 - Math.exp(-dt * 8));
    [S.x, S.z] = collide(S.x + S.vx * dt, S.z + S.vz * dt); S.y = lerp(S.y, height(S.x, S.z) + EYE, 1 - Math.exp(-dt * 10));
  }
  S.bob += moving * dt * (S.mode === 'tour' ? .95 : 1.35);
  const amp = calm ? 0 : Math.min(1, moving / 1.6) * .024;
  camera.position.set(S.x, S.y + Math.abs(Math.sin(S.bob * Math.PI)) * amp, S.z);
  camera.rotation.set(clamp(S.pitch + S.op, -1.3, 1.3), S.yaw + S.oy, 0);
}

function meetDogs(dt, t) {
  for (const d of dogs) {
    const dx = camera.position.x - d.x, dz = camera.position.z - d.z, q = Math.hypot(dx, dz);
    if (q < 60) { d.g.rotation.y = Math.atan2(dx, dz); d.hat.rotation.z = -.1 + Math.sin(t * 1.1 + d.x) * .05; }
    if (!(S.hunt ? d.found : d.met) && q < 7.5 && S.mode !== 'title') {
      const fx = -Math.sin(camera.rotation.y), fz = -Math.cos(camera.rotation.y); if (-(dx * fx + dz * fz) / q < .72) continue;
      d.met = true; if (!S.hunt) { say(`${d.name}, ${d.where}.`, 5); continue; } // just passing by
      d.found = true; S.found++; sound.found(); const left = DOGS.length - S.found;
      say(`You found ${d.name}, ${d.where}. ${left ? `${left} more ${left === 1 ? 'dog is' : 'dogs are'} hiding.` : 'That’s all five. Good dogs.'}`, 7);
      tally();
    }
  }
}

// An arrow to the nearest dog still hiding: over the dog when it is in view, otherwise at the edge of the screen on that side.
const AIM = new T.Vector3(), CLOSE = 40;
function pointToDog(t) {
  const el = $('pointer'); let near = null, best = CLOSE;
  if (S.hunt && S.mode !== 'title' && !jumping) for (const d of dogs) { const q = Math.hypot(camera.position.x - d.x, camera.position.z - d.z); if (!d.found && q < best) { best = q; near = d; } }
  el.classList.toggle('on', !!near); if (!near) return;
  AIM.set(near.x, near.g.position.y + near.h + .35, near.z).applyMatrix4(camera.matrixWorldInverse);
  const w = innerWidth, h = innerHeight, f = h / (2 * Math.tan(camera.fov * Math.PI / 360)), ahead = AIM.z < -.5, k = f / Math.max(.5, Math.abs(AIM.z));
  const x = w / 2 + AIM.x * k, y = h / 2 - AIM.y * k, l = 46, r = w - 46, top = 92, low = h - (h < 480 ? 150 : 215), seen = ahead && x > l && x < r && y > top && y < low;
  let px = clamp(x, l, r), py = clamp(y, top, low), turn = 0;
  if (seen) py -= 30 + (calm ? 0 : Math.sin(t * 3.2) * 5);
  else { if (!ahead) { px = AIM.x < 0 ? l : r; py = clamp(h * .5, top, low); } turn = !ahead || x < l || x > r ? (px < w / 2 ? 90 : -90) : y < top ? 180 : 0; }
  el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; el.firstElementChild.style.transform = `rotate(${turn}deg)`;
  el.dataset.side = turn === 90 ? 'left' : turn === -90 ? 'right' : ''; const say = `${near.name}, ${Math.max(5, Math.round(best * 3.281 / 5) * 5)} ft`; if (el.lastElementChild.textContent !== say) el.lastElementChild.textContent = say;
}

let last = 0, slow = 0, frames = 0, acc = 0;
function tick(now) {
  const raw = (now - last) / 1000 || 0, dt = Math.min(.05, raw), t = shared.uTime.value += dt; last = now;
  advance(dt); L.uniforms.uTime.value = t; snowfall.uTime.value = t; snowfall.uCam.value.copy(camera.position);
  camera.updateMatrixWorld(); forest.update(camera); L.update(camera, phone); meetDogs(dt, t); pointToDog(t);
  const st = (t % 80) / 24; sleigh.visible = st > .25 && st < 1.25; if (sleigh.visible) { const a = 2.5 - (st - .25) * 1.5; sleigh.position.set(camera.position.x - Math.sin(a) * 380, 165 + Math.sin(st * 5) * 6, camera.position.z + Math.cos(a) * 380); sleigh.lookAt(camera.position); }
  for (const m of smoke) { const u = (t * .07 + m.userData.o) % 1; m.position.set(3.9 + u * 1.6 + Math.sin(u * 7 + m.userData.o * 9) * .25, height(8, -3) + 7.9 + u * 4.5, 8.74 + u * .8); m.scale.setScalar(.5 + u * 2.4); m.material.opacity = Math.sin(u * 3.14) * .3; m.quaternion.copy(camera.quaternion); }
  fire(t, camera); sledders(t, camera); deer(t, camera);
  film.render(scene, camera, t);
  // if a phone struggles, trade a little sharpness for smoothness
  if (raw > 0 && raw < .25) { acc += raw; if (++frames === 50) { const f = acc / 50; slow = f > .026 ? slow + 1 : 0; if (slow >= 4 && film.glow) film.glow = false; else if (slow >= 2 && dpr > .85) { dpr = Math.max(.85, dpr * .84); slow = 0; resize(); } frames = acc = 0; } }
}

build().then(() => {
  document.body.classList.add('ready'); $('begin').disabled = false;
  renderer.setAnimationLoop(tick);
  window.xmas = { scene, S, route, L, renderer, film, forest, advance, height, solids, collide, setMode, dogs, get dpr() { return dpr; }, camera };
}).catch(e => { console.error(e); document.body.classList.add('nogl'); });
