// The stone labyrinth at the south end of the long lawn: seven rings, one path, no dead ends, six petals in the middle.
import * as T from '../vendor/three.min.js';
import { canvas, tex, lit } from './materials.js';
import { height, rng } from './layout.js';
import { PALETTES } from './lights.js';

export const LAB = { x: -217.5, z: 198, R: 4.7 };
// The walk, as ring * 4 + quarter. Ring 0 is outermost; quarters run clockwise from the entrance.
const WALK = [16, 12, 8, 4, 0, 1, 2, 3, 7, 6, 5, 9, 13, 17, 21, 20, 24, 25, 26, 22, 18, 14, 10, 11, 15, 19, 23, 27];
const INNER = .245, W = (.9 - INNER) / 7;

function centreline() {
  const pts = [], ent = -Math.PI / 2, rad = r => INNER + (6.5 - r) * W, P = (r, a) => [Math.cos(a) * rad(r), Math.sin(a) * rad(r)];
  const edge = (r, axis, q) => { // stop short of an axis where the path turns
    const side = axis === q ? 1 : -1, gap = axis === 0 ? 1.62 * W : .56 * W;
    return ent + axis * Math.PI / 2 + side * gap / rad(r);
  };
  const cells = WALK.map(n => [n >> 2, n % 4]);
  pts.push([W * .5, -1.05], [W * .5, -Math.sqrt(rad(cells[0][0]) ** 2 - (W * .5) ** 2)]);
  let dir = 1, a = ent + Math.asin(W * .5 / rad(cells[0][0]));
  cells.forEach(([r, q], i) => {
    const next = cells[i + 1], axis = dir > 0 ? q + 1 : q, turning = next && next[0] !== r;
    const to = !next ? ent + 2 * Math.PI - .5 * W / rad(r) : turning ? edge(r, axis, q) : ent + axis * Math.PI / 2;
    for (let k = 1; k <= 14; k++) pts.push(P(r, a + (to - a) * k / 14));
    if (turning) { a = edge(next[0], axis, q); pts.push(P(next[0], a)); dir = -dir; } else a = to;
  });
  pts.push([-W * .5, -INNER * .5], [0, 0]);
  return pts;
}

export function buildLabyrinth(k, scene) {
  const line = centreline(), { x, z, R } = LAB, y = height(x, z) + .07, N = 1024, r = rng(17);
  const petals = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 2 + (i - 2.5) * 1.02; return [Math.cos(a) * INNER * .6, Math.sin(a) * INNER * .6]; });
  const art = canvas(N, N, g => {
    g.fillStyle = '#23262c'; g.beginPath(); g.arc(N / 2, N / 2, N / 2, 0, 7); g.fill();
    g.setTransform(N / 2, 0, 0, N / 2, N / 2, N / 2); g.lineCap = g.lineJoin = 'round';
    for (let i = 0; i < 56; i++) { const a = -Math.PI / 2 + (i + .5) / 56 * 6.2832; if (Math.abs(Math.cos(a) * .95 - W * .5) < .09 && Math.sin(a) < 0) continue; g.fillStyle = i % 2 ? '#b0683a' : '#c9b79a'; g.beginPath(); g.arc(Math.cos(a) * .95, Math.sin(a) * .95, .043, 0, 7); g.fill(); }
    g.strokeStyle = '#bda98a'; g.lineWidth = W * .8; g.beginPath(); line.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
    g.fillStyle = '#bda98a'; g.beginPath(); g.arc(0, 0, INNER * .34, 0, 7); g.fill();
    for (const [px, py] of petals) { g.beginPath(); g.arc(px, py, INNER * .29, 0, 7); g.fill(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 5200; i++) { g.fillStyle = r() < .55 ? `rgba(228,236,248,${r() * .28})` : `rgba(70,50,30,${r() * .13})`; const a = r() * 6.28, q = Math.sqrt(r()) * N / 2, s = 1 + r() * 5; g.beginPath(); g.ellipse(N / 2 + Math.cos(a) * q, N / 2 + Math.sin(a) * q, s * 1.7, s, r() * 3, 0, 7); g.fill(); }
  });
  const m = new T.Mesh(new T.CircleGeometry(R, 72), lit(new T.MeshStandardMaterial({ map: tex(art, { aniso: 8 }), roughness: .75 }), { spill: 1.1 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m);
  k.zone = 'garden';
  k.cyl('solid', R, R + .02, .3, x, y - .16, z, 0x8b8074, 72).box('solid', 1.7, .1, 1.5, x, y - .06, z - R - .55, 0xd8cdb8);
  // the cleared snow, banked round the rim with a gap at the way in
  const bank = new T.TorusGeometry(R + .5, .5, 10, 120, 6.2832 - .52), bp = bank.attributes.position;
  bank.rotateX(Math.PI / 2); bank.rotateY(Math.PI / 2 - .26);
  for (let i = 0; i < bp.count; i++) { const px = bp.getX(i), pz = bp.getZ(i), q = Math.hypot(px, pz), a = Math.atan2(pz, px), off = Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2)), end = Math.min(1, (Math.abs(off) - .24) * 3.2), w = 1 + .1 * Math.sin(a * 9) + .07 * Math.sin(a * 23 + 1); bp.setX(i, px / q * (R + .5 + (q - R - .5) * (1.15 + .15 * w))); bp.setZ(i, pz / q * (R + .5 + (q - R - .5) * (1.15 + .15 * w))); bp.setY(i, bp.getY(i) * .62 * w * Math.max(.05, end)); }
  bank.computeVertexNormals(); k.add('snow', bank, x, y - .06, z, 0xdfe8f5);
  // bulbs laid along every dark line, found by testing how far each spot is from the path
  const far = (px, pz) => { let best = 9; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(ax + dx * t - px, az + dz * t - pz)); } return best; };
  for (let c = 0; c <= 7; c++) { const q = INNER + c * W, n = Math.round(q * R * 6.2832 / .16); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, px = Math.cos(a) * q, pz = Math.sin(a) * q; if (far(px, pz) > W * .46) k.bulb(x + px * R, y + .03, z + pz * R, PALETTES[c % 2 ? 'gold' : 'warm'][i % 3], .15, 2, c * .8 + 1); } }
  for (const [px, py] of petals) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, sx = px + Math.cos(a) * INNER * .32, sz = py + Math.sin(a) * INNER * .32; if (Math.hypot(sx, sz) > INNER * .55) k.bulb(x + sx * R, y + .03, z + sz * R, PALETTES.cool[i % 3], .14, 1); }
  k.spill(x, z, 10, '#ffab4f', .75).spill(x, z - R - 1, 4, '#ffb868', .6);
  // black iron fence along the park's south edge
  for (let i = -26; i < 26; i++) { const fx = x + i * .5, fy = height(fx, 209); k.box('solid', .03, 1.25, .03, fx, fy + .6, 209, 0x14161a); }
  k.box('solid', 26, .04, .04, x, height(x, 209) + 1.15, 209, 0x14161a).box('solid', 26, .04, .04, x, height(x, 209) + .25, 209, 0x14161a).string([x - 13, height(x, 209) + 1.25, 209], [x + 13, height(x, 209) + 1.25, 209], 'warm', { gap: .3 });
}
// ring of small ornamental trees behind it, taller ones beyond, as in the photo
export const LAB_TREES = [[-8.4, 3.2, 5], [-5.6, 6.4, 4.8], [-1.6, 7.6, 5.2], [2.6, 7.4, 4.8], [6.4, 5.4, 5.2], [8.8, 1.4, 4.7], [-9.5, 9, 13], [-3.6, 9.8, 14], [1, 10.2, 12], [5, 9.6, 13.5], [10.6, 8.4, 11]];
