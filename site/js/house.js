// 7000 West Shore Drive, measured from the architect's four elevations (26.2 drawing pixels to the metre).
// Origin is the front grade; +x faces the street, +z is south. J is where the two-storey block meets the living wing.
import * as T from '../vendor/three.min.js';
import { PALETTES } from './lights.js';

const J = 1.7, WHITE = 0xf4f4f1, TRIM = 0xfafaf7, STONE = 0xe8e5de, LAP = 1 / 1.6;
export const HOUSE = {
  main: { x0: -2.03, x1: 6.9, z0: J - 10.35, z1: J, eave: 5.4, rise: 2.37 },
  mainRear: { x0: -5.58, z: -5.17, half: 3.36, eave: 5.48, rise: 1.81 },
  wing: { x0: -2.07, x1: 6.17, z0: J, z1: J + 6.95, eave: 3.88, rise: 2.3 },
  wingRear: { x0: -6.31, z: 5.14, half: 3.4, eave: 3.98, rise: 1.78 },
};

// a flat plate with thickness, from a convex outline seen from above (counter-clockwise or not)
function plate(k, mat, pts, t, color) {
  const p = [], u = [], n = pts.length, tri = (...v) => { for (const q of v) { p.push(...q); u.push(q[0] / 1.2, q[2] / 1.2); } };
  let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[2] - b[0] * a[2]; }
  const P = area > 0 ? [...pts].reverse() : pts, up = P.map(q => [q[0], q[1] + t, q[2]]);
  for (let i = 1; i < n - 1; i++) { tri(up[0], up[i], up[i + 1]); tri(P[0], P[i + 1], P[i]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(P[i], P[j], up[j]); tri(P[i], up[j], up[i]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.computeVertexNormals();
  k.add(mat, g, 0, 0, 0, color);
}

// lapped gable end or infill: outline in (z, y), standing on the plane x
function infill(k, x, pts, wall = 'siding') {
  const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: .1, bevelEnabled: false }), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * LAP, u.getY(i) * LAP);
  k.add(wall, g, x + .1, 0, 0, WHITE, 0, -Math.PI / 2, 0);
}

// rear addition: walls, gable facing the yard, and a roof that dies into the slope of the house in front of it
function rearWing(k, a, host, color, wall = 'siding', over = .45) {
  const s = a.rise / a.half, top = a.eave + a.rise, hs = host.rise / ((host.x1 - host.x0) / 2), mid = (host.x0 + host.x1) / 2, hostX = y => Math.min(mid, mid - (host.eave + host.rise - y) / hs);
  k.box(wall, host.x0 - a.x0 + .2, a.eave + .6, a.half * 2, (host.x0 + .2 + a.x0) / 2, a.eave / 2 - .3, a.z, WHITE, 0, 0, 0, LAP);
  infill(k, a.x0, [[a.z - a.half, a.eave - .02], [a.z + a.half, a.eave - .02], [a.z, top]], wall);
  for (const d of [-1, 1]) {
    const e = a.half + over, ey = top - s * e, out = a.x0 - over;
    const outline = (i, dy) => [[out + i, top + dy, a.z], [out + i, ey + s * i + dy, a.z + d * (e - i)], [hostX(ey), ey + s * i + dy, a.z + d * (e - i)], [hostX(top) + .1, top + dy, a.z]];
    plate(k, 'shingle', outline(0, .02), .13, color); plate(k, 'snow', outline(.07, .15), .22, 0xdfe8f5);
    k.bar('solid', [out - .02, top, a.z], [out - .02, ey, a.z + d * e], .16, TRIM).bar('solid', [out, ey, a.z + d * e], [Math.min(host.x0, hostX(ey)), ey, a.z + d * e], .15, TRIM);
    k.string([out - .1, top, a.z], [out - .1, ey, a.z + d * e], 'warm', { gap: .26 }).string([out, ey - .05, a.z + d * (e + .08)], [host.x0 - .3, ey - .05, a.z + d * (e + .08)], 'warm', { gap: .26 });
  }
}

// The living room tree is too tall for the living room: its bottom fills the picture window and its top metre has come out through the roof.
export const ROOF_TREE = { x: 5.88, z: 5.1, h: 1.18, lift: 4.28, wide: 1.75 };
// planters on the front porch: x, z, width, height, tree height
export const PORCH_FIRS = [[7.42, -1.63, .42, .5, 1.35], [7.42, .77, .42, .5, 1.35], [8.2, -1.72, .34, .34, .85], [8.2, .86, .34, .34, .85]];
function roofTree(k, r) {
  const { x, z } = ROOF_TREE, slope = .51, roofY = q => 3.88 + (6.17 - q) * .558 + .42;
  // lights glimpsed on the part indoors, just behind the glass
  for (let i = 0; i < 150; i++) { const v = 1.8 + r() ** 1.15 * 1.6, R = 1.3 * (5.4 - v) / 3.65, q = z + (r() * 2 - 1) * R * .92; if (Math.abs(Math.abs(q - z) - .8) < .06) continue; k.bulb(6.27, v, q, PALETTES.multi[i % 5], .2, i % 3 ? 0 : 1); }
  // burst shingles and shoved-up snow round the hole
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + r() * .2, q = .4 + r() * .16, X = x + Math.cos(a) * q * .8, Z = z + Math.sin(a) * q; k.box('shingle', .26, .025, .2, X, roofY(X) + .06 + r() * .1, Z, [0x3d3532, 0x54473f, 0x6b5a4c][i % 3], Math.sin(a) * (.5 + r() * .7), r() * .6, -slope + Math.cos(a) * (.4 + r() * .7)); }
  for (let i = 0; i < 16; i++) { const a = r() * 6.283, q = .58 + r() * .35, s = .1 + r() * .14, X = x + Math.cos(a) * q * .7, Z = z + Math.sin(a) * q; k.snow(s * 1.5, s, s * 1.3, X, roofY(X) + .02, Z, r(), r() * 3, r()); }
  for (let i = 0; i < 7; i++) k.box('wood', .04, .3 + r() * .16, .05, x + Math.cos(i * .9) * .33, roofY(x) + .08, z + Math.sin(i * .9) * .36, 0xc79a63, Math.sin(i * .9) * .5, 0, -Math.cos(i * .9) * .5);
  for (let i = 0; i < 46; i++) { const t = i / 46, a = i * 2.4, R = .46 * (1 - t); k.bulb(x + Math.cos(a) * R, 4.45 + t * .85, z + Math.sin(a) * R, PALETTES.multi[i % 5], .27, i % 3 ? 0 : 1); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, q = .2 * (Math.abs(((i / 40 * 5) % 1) - .5) * 1.25 + .3); k.bulb(x, 5.56 + Math.cos(a) * q, z + Math.sin(a) * q, '#ffe2a0', .13); }
  k.bulb(x + .03, 5.56, z, '#ffd070', .7, 1);
}

export function buildHouse(k, { icicles, wreath, r }) {
  const { main: M, mainRear: MR, wing: W, wingRear: WR } = HOUSE, back = Math.PI, north = Math.PI / 2, south = -Math.PI / 2;
  k.gable(M.x0, M.x1, M.z0, M.z1, M.eave, M.rise, { color: WHITE, roof: 0x7a4b36, gap: .26, lap: LAP });
  k.gable(W.x0, W.x1, W.z0, W.z1, W.eave, W.rise, { wall: 'batten', color: WHITE, roof: 0x3d3532, gap: .26, lap: LAP });
  rearWing(k, MR, M, 0x7a4b36); rearWing(k, WR, W, 0x3d3532, 'batten');
  // back entry tucked between the two additions, under one long slope
  const ex = -4.3, z0 = MR.z + MR.half - .05, z1 = WR.z - WR.half + .05;
  k.box('siding', M.x0 - ex + .1, 3.7, z1 - z0, (M.x0 + ex + .1) / 2, 1.25, (z0 + z1) / 2, WHITE, 0, 0, 0, LAP); infill(k, ex, [[z0, 3.08], [z1, 3.08], [z1, 3.9]]);
  plate(k, 'shingle', [[ex - .4, 3.12, z0], [ex - .4, 3.92, z1], [M.x0, 3.92, z1], [M.x0, 3.12, z0]], .12, 0x3d3532); plate(k, 'snow', [[ex - .34, 3.24, z0], [ex - .34, 4.04, z1], [M.x0, 4.04, z1], [M.x0, 3.24, z0]], .22, 0xdfe8f5);
  k.string([ex - .46, 3.1, z0], [ex - .46, 3.9, z1], 'warm', { gap: .22 });
  k.solid((M.x1 + MR.x0) / 2, (M.z0 + z0) / 2, (M.x1 - MR.x0) / 2, (z0 - M.z0) / 2).solid((M.x1 + ex) / 2, (z0 + J) / 2, (M.x1 - ex) / 2, (J - z0) / 2).solid((W.x1 + WR.x0) / 2, (W.z0 + W.z1) / 2, (W.x1 - WR.x0) / 2, (W.z1 - W.z0) / 2 + .3);

  // stone: the full lowest level across the front and round the garage corner, then a plinth following the higher ground behind
  const stone = (xa, xb, za, zb, top, p = .06) => k.box('stone', xb - xa + p * 2, top + .7, zb - za + p * 2, (xa + xb) / 2, (top - .7) / 2, (za + zb) / 2, STONE, 0, 0, 0, 1 / 1.6);
  stone(4.42, M.x1, M.z0, M.z1, 2.42); stone(M.x0, 4.42, M.z0, M.z1, 1.05, .05); stone(MR.x0, M.x0, MR.z - MR.half, MR.z + MR.half, 1.13, .04);
  stone(W.x0, W.x1, W.z0, W.z1, 1.13); stone(WR.x0, W.x0, WR.z - WR.half, WR.z + WR.half, 1.13, .05); stone(ex, M.x0, z0, z1, 1.03, .03);
  // drip boards where siding stops, corner boards, and a frieze under the eaves
  k.box('solid', .1, .16, 10.5, M.x1 + .06, 2.5, (M.z0 + M.z1) / 2, TRIM).box('solid', 2.6, .16, .1, 5.68, 2.5, M.z0 - .06, TRIM).box('solid', .1, .16, 6.98, W.x1 + .06, 1.21, (W.z0 + W.z1) / 2, TRIM).snow(.12, .06, 6.9, W.x1 + .1, 1.31, (W.z0 + W.z1) / 2);
  k.box('solid', .05, .2, 10.3, M.x1 + .02, 5.27, (M.z0 + M.z1) / 2, TRIM).box('solid', .05, .2, 6.9, W.x1 + .02, 3.76, (W.z0 + W.z1) / 2, TRIM);
  const corner = (x, z, a, b) => k.box('solid', .15, b - a, .15, x, (a + b) / 2, z, TRIM);
  corner(M.x1 - .04, M.z0 + .04, 2.5, 5.38); corner(M.x1 - .04, M.z1 - .04, 2.5, 5.38); corner(W.x1 - .04, W.z1 - .04, 1.2, 3.86); corner(M.x0 + .04, M.z0 + .04, 1, 5.38);
  for (const d of [-1, 1]) { corner(MR.x0 + .04, MR.z + d * (MR.half - .04), 1, 5.46); corner(WR.x0 + .04, WR.z + d * (WR.half - .04), 1, 3.96); }
  icicles(k, M.x1 + .5, 5.05, M.z0 - .1, M.z1 + .1, r); icicles(k, W.x1 + .5, 3.5, W.z0 + .5, W.z1 + .2, r);

  // front: three shuttered bedroom windows
  for (const z of [-.32, -3.53, -6.54]) {
    k.window(M.x1, 4.27, z, 1.07, 1.4); wreath(k, M.x1 + .12, 4.5, z, .26);
    for (const d of [-1, 1]) { k.box('solid', .05, 1.46, .34, M.x1 + .04, 4.27, z + d * .87, 0xdfe0dd); for (let i = 0; i < 12; i++) k.box('solid', .02, .025, .27, M.x1 + .07, 3.66 + i * .11, z + d * .87, 0xb4b6b5); }
  }
  // living room window on its bracketed shelf, and the garden-level pair set in the stone
  k.window(W.x1, 2.6, 5.1, 3.05, 1.75, 0, 'giant').box('solid', .46, .12, 3.9, W.x1 + .25, 1.58, 5.1, TRIM).snow(.46, .16, 3.9, W.x1 + .25, 1.71, 5.1);
  for (let i = 0; i < 6; i++) k.box('solid', .34, .16, .1, W.x1 + .18, 1.45, 3.4 + i * .68, TRIM);
  k.string([W.x1 + .5, 1.64, 3.2], [W.x1 + .5, 1.64, 7], 'multi', { gap: .16, size: .17 });
  for (const z of [6.62, 3.65]) k.window(W.x1 + .06, .55, z, 1.15, .72);
  roofTree(k, r);
  // garage: four sections with a row of lights, two barn lamps
  const gz = -5.36, gx = M.x1 + .07;
  k.box('solid', .1, 2.2, 4.9, gx, 1.08, gz, 0xe9e9e7).box('solid', .14, .16, 5.2, gx + .02, 2.26, gz, TRIM); for (const d of [-1, 1]) k.box('solid', .14, 2.2, .14, gx + .02, 1.1, gz + d * 2.52, TRIM);
  for (let i = 0; i < 4; i++) { const z = gz - 1.83 + i * 1.22; for (let j = 0; j < 4; j++) k.box('glow', .02, .3, .22, gx + .055, 1.92, z - .39 + j * .26, 0xffb45c); for (const y of [.55, 1.2]) k.box('solid', .015, .5, 1.02, gx + .055, y, z, 0xf6f6f4); if (i) k.box('solid', .02, 2.1, .05, gx + .055, 1.05, z - .61, 0xb9b9b6); }
  for (const z of [-4.18, -6.54]) {
    k.bar('solid', [6.9, 3.02, z], [7.35, 3.07, z], .05, 0x222222).cyl('solid', .06, .24, .2, 7.38, 2.9, z, 0x26282b, 12).cyl('glow', .1, .1, .04, 7.38, 2.79, z, 0xffe2a8, 10);
    k.bulb(7.38, 2.75, z, '#ffd9a0', .7).spill(9, z, 6, '#ffb35c', .5);
  }
  k.string([gx + .1, 2.4, gz + 2.6], [gx + .1, 2.4, gz - 2.6], 'warm', { gap: .2 });
  // portico, door with sidelights, garlanded columns
  const pz = -.43;
  k.box('solid', 2.2, .16, 3.7, 8, .06, pz, 0xb9b6b0);
  for (const z of [pz - 1.34, pz + 1.34]) {
    k.box('solid', .3, 2.4, .3, 8.75, 1.25, z, TRIM).box('solid', .42, .2, .42, 8.75, .2, z, TRIM).box('solid', .3, 2.3, .16, 7, 1.2, z, TRIM);
    for (let i = 0; i < 64; i++) { const a = i * .55; k.bulb(8.75 + Math.cos(a) * .24, .35 + i * .033, z + Math.sin(a) * .24, PALETTES.warm[i % 3], .14); }
  }
  // square planters under the portico, a pair either side of the door; their evergreens are planted with the other trees
  for (const [x, z, s, h] of PORCH_FIRS) { k.box('solid', s, h, s, x, .14 + h / 2, z, 0x2b2e33).box('solid', s + .06, .06, s + .06, x, .14 + h, z, 0x383c42).box('solid', s + .04, .06, s + .04, x, .17, z, 0x383c42).snow(s - .04, .07, s - .04, x, .17 + h, z); for (const a of [0, 1, 2, 3]) k.at(x, .14 + h / 2, z, a * Math.PI / 2, () => k.box('solid', .012, h * .6, s * .66, s / 2 + .004, 0, 0, 0x3a3e45)); k.solid(x, z, s / 2, s / 2); }
  k.at(7.9, 0, pz, Math.PI / 2, () => k.gable(-1.62, 1.62, -1, 1.1, 2.6, .84, { body: false, color: WHITE, roof: 0x55443a, over: .16, gap: .18, lap: LAP }));
  k.box('solid', 2.1, .24, 3.24, 7.95, 2.5, pz, TRIM);
  k.box('solid', .1, 2.14, .95, M.x1 + .07, 1.2, pz, 0x17191b); wreath(k, M.x1 + .17, 1.62, pz, .27);
  for (const d of [-1, 1]) { k.box('glow', .05, 1.85, .28, M.x1 + .07, 1.22, pz + d * .74, 0xe89a48); for (const e of [.55, .93]) k.box('solid', .09, 2.14, .07, M.x1 + .07, 1.2, pz + d * e, TRIM); }
  k.bulb(8, 2.3, pz, '#ffdca0', .65).spill(9.4, pz, 5, '#ffb066', .6).spill(9, 6, 7, '#ffb878', .35).spill(6.5, -4, 10, '#e8dccb', .8).spill(6, 6, 8, '#e8dccb', .8).spill(-8, -4, 8, '#ff9d45', .6).spill(-8.5, 5.5, 6, '#ff9d45', .5);

  // chimney on the south wall, painted brick with clay pots
  k.box('brick', 1.72, 8, .9, 3.9, 3.33, 8.74, WHITE).box('solid', 1.9, .14, 1.08, 3.9, 7.36, 8.74, 0xdedcd6).snow(1.84, .16, 1.02, 3.9, 7.5, 8.74);
  for (const x of [3.4, 3.9, 4.4]) k.cyl('solid', .13, .15, .5, x, 7.72, 8.74, 0x9a4e32);
  // garage side
  k.window(3.5, 4.3, M.z0, 1, 1.45, north).window(-.75, 4.64, M.z0, .88, .78, north).window(-4.7, 4.64, MR.z - MR.half, .88, .78, north).window(.87, 1.75, M.z0, 1.07, 1.05, north);
  k.box('solid', .86, 2.1, .1, 4.96, 1.05, M.z0 - .08, 0xe4e4e0).add('window', new T.PlaneGeometry(.56, .7), 4.96, 1.5, M.z0 - .14, 0xffffff, 0, Math.PI, 0).bulb(4.96, 2.42, M.z0 - .3, '#ffd9a0', .5).spill(4.96, M.z0 - 1.6, 4, '#ffb35c', .5);
  // chimney side
  k.window(-2.93, 2.94, WR.z + WR.half, .88, 1.3, south).window(2.43, .7, W.z1 + .06, 1, .5, south);
  // yard side: bedroom bay on brackets, bedroom pair, lower windows, back door, and the family room's glass
  k.box('siding', .55, 2.75, 3.1, MR.x0 - .27, 4.2, -6.31, WHITE, 0, 0, 0, LAP).box('solid', .66, .14, 3.24, MR.x0 - .27, 2.8, -6.31, TRIM).box('shingle', .74, .1, 3.3, MR.x0 - .3, 5.6, -6.31, 0x7a4b36).snow(.72, .18, 3.26, MR.x0 - .3, 5.73, -6.31);
  for (const z of [-7.45, -5.17]) k.bar('solid', [MR.x0, 2.1, z], [MR.x0 - .45, 2.75, z], .1, TRIM);
  k.window(MR.x0 - .55, 4.1, -6.31, 2.7, 1.9, back, 'picture').window(MR.x0, 4.3, -2.95, 1.6, 1.45, back).window(MR.x0, 1.75, -2.78, .88, .95, back).window(M.x0, 4.6, -.6, .85, .7, back).window(ex, 1.75, -1.3, .8, .95, back);
  k.box('solid', .1, 2.2, 1.02, ex - .03, 2.02, .86, TRIM).add('window', new T.PlaneGeometry(.68, 1.8), ex - .09, 2.05, .86, 0xffffff, 0, -Math.PI / 2, 0).box('solid', 1.1, .16, 1.6, ex - .6, .98, .86, 0xb9b6b0).bulb(ex - .25, 3.0, 1.55, '#ffd9a0', .45);
  for (const z of [2.77, 4.07]) k.window(WR.x0, 2.54, z, .9, 1.9, back); for (const z of [5.46, 6.36]) k.window(WR.x0, 2.38, z, .8, 2.2, back);
  k.box('solid', .08, 2.3, .12, WR.x0 - .05, 2.38, 5.91, TRIM); k.at(MR.x0 - .12, 6.3, MR.z, Math.PI, () => wreath(k, 0, 0, 0, .3));
}
