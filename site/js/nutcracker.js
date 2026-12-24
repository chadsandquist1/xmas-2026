// A 6 ft inflatable nutcracker for the front lawn, lit from inside. Faces +x. Heights are in metres from the snow.
import * as T from '../vendor/three.min.js';
import { canvas, tex, lit } from './materials.js';
import { height, rng } from './layout.js';

export const NUTCRACKER = [11.2, 2.75];
const TAU = Math.PI * 2, RED = 0xd3141c, GREEN = 0x0c6b3c, GOLD = 0xf2b91e, BLACK = 0x0b0b0e, CREAM = 0xf6ecd8, WHITE = 0xf7f7f7;
const BODY = [.2, 1.33], HEAD = [1.31, 1.6]; // the painted parts, by height

// left half: head; right half: body. The front of the figure is a quarter of the way across each. Plain parts use the white strip.
function paint() {
  const r = rng(6);
  return canvas(2048, 1024, (g, W, H) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
    const F = 256, HH = H - 64, hy = y => (HEAD[1] - y) / (HEAD[1] - HEAD[0]) * HH, by = y => (BODY[1] - y) / (BODY[1] - BODY[0]) * H;
    // face: 1 cm across the front is about 14 px
    g.fillStyle = '#f8ecd6'; g.fillRect(0, 0, 1024, HH);
    const oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }, both = fn => { for (const s of [-1, 1]) fn(s); };
    const eye = hy(1.492), cheek = hy(1.443), lip = hy(1.425), k = 3.3 / 1.0;
    both(s => { const x = F + s * 74;
      oval(x, eye, 34, 26 * k * .62, '#fff'); oval(x - s * 2, eye, 19, 33, '#2f7fd6'); oval(x - s * 2, eye, 9, 17, '#0a0a0a'); oval(x - s * 2 + 7, eye - 13, 5, 8, '#fff');
      g.strokeStyle = '#0a0a0a'; g.lineWidth = 9; g.beginPath(); g.ellipse(x, eye, 36, 52, 0, 3.4, 6.05); g.stroke();
      g.lineWidth = 15; g.beginPath(); g.moveTo(x - 38, eye - 78 + (s < 0 ? 12 : 0)); g.quadraticCurveTo(x, eye - 122, x + 38, eye - 78 + (s < 0 ? 0 : 12)); g.stroke();
      oval(F + s * 118, cheek - 4, 26, 42, '#f58fa8'); });
    // moustache, curled up at the ends, over a row of teeth
    g.fillStyle = '#fff'; g.fillRect(F - 50, lip + 50, 100, 76); g.strokeStyle = '#8d2a22'; g.lineWidth = 5; g.strokeRect(F - 50, lip + 50, 100, 76); g.beginPath(); for (const q of [-25, 0, 25]) { g.moveTo(F + q, lip + 50); g.lineTo(F + q, lip + 126); } g.moveTo(F - 50, lip + 88); g.lineTo(F + 50, lip + 88); g.stroke();
    g.fillStyle = '#0a0a0a'; both(s => { g.beginPath(); g.moveTo(F, lip + 8); g.bezierCurveTo(F + s * 36, lip - 36, F + s * 82, lip + 20, F + s * 122, lip - 40); g.bezierCurveTo(F + s * 142, lip + 40, F + s * 70, lip + 92, F, lip + 48); g.fill(); });
    // coat, from the collar down to the boots
    const X = 1024, C = X + F, band = (y0, y1, c) => { g.fillStyle = c; g.fillRect(X, by(y1), 1024, by(y0) - by(y1)); };
    band(.95, 1.33, '#d3141c'); band(.7, 1, '#d3141c'); band(.47, .75, '#0c6b3c'); band(.44, .49, '#f2b91e'); band(.2, .44, '#0b0b0e');
    g.fillStyle = '#d3141c'; g.beginPath(); g.moveTo(X, by(.75)); g.lineTo(X + 1024, by(.75)); g.lineTo(X + 1024, by(.71)); g.lineTo(X, by(.71)); g.fill();
    // the hem rises to a point in front
    const hem = (o, c) => { g.strokeStyle = c; g.lineWidth = 46; g.beginPath(); g.moveTo(X - 20, by(.715) + o); g.lineTo(C - 110, by(.715) + o); g.lineTo(C, by(.76) + o); g.lineTo(C + 110, by(.715) + o); g.lineTo(X + 1044, by(.715) + o); g.stroke(); };
    g.fillStyle = '#0c6b3c'; g.beginPath(); g.moveTo(C - 110, by(.7)); g.lineTo(C, by(.75)); g.lineTo(C + 110, by(.7)); g.fill(); hem(0, '#f2b91e');
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 4; g.beginPath(); g.moveTo(C, by(.73)); g.lineTo(C, by(.49)); g.moveTo(C, by(1.3)); g.lineTo(C, by(1)); g.stroke();
    // gold frogging either side of the buttons
    g.strokeStyle = '#f2b91e'; g.lineWidth = 13; both(s => { for (const y of [1.235, 1.165, 1.095, 1.035]) { const Y = by(y); g.beginPath(); g.moveTo(C + s * 34, Y + 16); g.bezierCurveTo(C + s * 60, Y - 40, C + s * 150, Y - 44, C + s * 150, Y - 4); g.bezierCurveTo(C + s * 150, Y + 22, C + s * 112, Y + 22, C + s * 112, Y - 2); g.stroke(); } g.beginPath(); g.moveTo(C + s * 34, by(1.27)); g.lineTo(C + s * 34, by(1.02)); g.stroke(); });
    band(.915, .995, '#0b0b0e'); g.strokeStyle = '#f2b91e'; g.lineWidth = 17; g.strokeRect(C - 62, by(.993), 124, by(.917) - by(.993)); g.fillStyle = '#b98512'; g.fillRect(C - 8, by(.98), 16, by(.93) - by(.98));
    // crossed gold bars on the boots
    g.strokeStyle = '#f2b91e'; g.lineWidth = 15; both(s => { const x = C + s * 118, y = by(.345); g.beginPath(); g.moveTo(x - 46, y - 26); g.lineTo(x + 46, y + 26); g.moveTo(x + 46, y - 26); g.lineTo(x - 46, y + 26); g.stroke(); });
    // cloth puckers along every sewn seam
    for (const y of [.44, .49, .915, .995, 1.3]) for (let x = 0; x < 1024; x += 9 + r() * 9) { const l = 12 + r() * 26; g.strokeStyle = `rgba(0,0,0,${.1 + r() * .16})`; g.lineWidth = 3; g.beginPath(); g.moveTo(X + x, by(y) - l / 2); g.lineTo(X + x + (r() - .5) * 6, by(y) + l / 2); g.stroke(); }
  });
}

export function puffMaterial(calm) {
  const base = height(...NUTCRACKER), m = lit(new T.MeshStandardMaterial({ map: tex(paint(), { aniso: 8 }), vertexColors: true, roughness: .42 }), { grain: .1, spill: .7, inner: .62 }), old = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = s => { old(s); if (calm) return; // held up by a fan, so it nods a little
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float q = max(0., position.y - ${base.toFixed(3)}); q *= q; transformed.x += q * .011 * sin(uTime * 1.1); transformed.z += q * .014 * sin(uTime * .83 + 1.); }`); };
  m.customProgramCacheKey = () => key + 'puff' + calm; return m;
}

export function buildNutcracker(k) {
  const [x, z] = NUTCRACKER, r = rng(12);
  k.zone = 'home';
  k.at(x, height(x, z), z, -.06, () => {
    // plain parts read the white strip under the face; brighter low down, where the lamp sits
    const plain = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, .25, .02); return g; };
    const lamp = g => { g.userData.shade = (a, b, c, nx, ny) => .8 + .2 * ny; return g; };
    const part = (g, px, py, pz, c, rx, ry, rz) => k.add('puff', lamp(plain(g)), px, py, pz, c, rx, ry, rz);
    const turned = (pts, n = 40) => new T.LatheGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), false, 'centripetal').getPoints(n).map(p => new T.Vector2(Math.max(0, p.x), p.y)), 48);
    const ball = (a, b, c) => { const g = new T.SphereGeometry(1, 28, 20); g.scale(a, b, c); return g; };
    const painted = (g, [lo, hi], half) => { const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const v = Math.min(1, Math.max(0, (p.getY(i) - lo) / (hi - lo))); u.setXY(i, half * .5 + u.getX(i) * .5, half ? v : .0625 + v * .9375); } return k.add('puff', lamp(g), 0, 0, 0, 0xffffff); };
    painted(turned([[.165, .2], [.178, .26], [.182, .36], [.176, .44], [.19, .47], [.19, .58], [.178, .7], [.184, .74], [.18, .86], [.168, .92], [.166, .99], [.178, 1.05], [.19, 1.18], [.176, 1.26], [.13, 1.31], [.1, 1.33]], 80), BODY, 1);
    painted(turned([[.096, 1.31], [.108, 1.35], [.118, 1.43], [.117, 1.52], [.11, 1.6]], 40), HEAD, 0);
    for (const s of [-1, 1]) part(ball(.215, .125, .118), .085, .115, s * .098, BLACK);
    part(new T.TorusGeometry(.102, .024, 12, 36), 0, 1.325, 0, GOLD, Math.PI / 2, 0, 0);
    // hair, nose, beard
    for (const s of [-1, 1]) part(ball(.082, .1, .062), -.02, 1.43, s * .128, WHITE);
    part(ball(.075, .1, .12), -.085, 1.42, 0, WHITE); part(ball(.03, .036, .02), .124, 1.462, 0, CREAM);
    { const g = new T.CylinderGeometry(.07, .012, .25, 28, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / .25 + .5, a = Math.atan2(p.getZ(i), p.getX(i)); p.setX(i, p.getX(i) * .55 * (1 + .1 * Math.sin(a * 7)) + .05 * Math.sin(v * 3)); p.setZ(i, p.getZ(i) * (.75 + .45 * Math.sin(v * 2.6))); } g.computeVertexNormals(); part(g, .15, 1.255, 0, WHITE, 0, 0, .06); }
    // the tall hat and its crest
    part(turned([[.112, 1.555], [.138, 1.56], [.143, 1.585], [.138, 1.61], [.115, 1.615]]), 0, 0, 0, RED);
    part(turned([[.122, 1.605], [.128, 1.66], [.138, 1.74], [.143, 1.8], [.13, 1.825], [.06, 1.832], [0, 1.832]]), 0, 0, 0, BLACK);
    part(ball(.012, .034, .024), .137, 1.7, 0, 0x14934f); part(new T.TorusGeometry(.032, .008, 8, 24), .137, 1.7, 0, GOLD, 0, Math.PI / 2, 0);
    for (const s of [-1, 1]) { part(new T.TorusGeometry(.021, .007, 8, 20), .132, 1.683, s * .05, GOLD, 0, Math.PI / 2 - s * .35, 0); part(new T.TorusGeometry(.014, .006, 8, 18), .127, 1.7, s * .073, GOLD, 0, Math.PI / 2 - s * .5, 0); } part(ball(.01, .014, .012), .138, 1.747, 0, GOLD);
    // arms: +z hangs at the side, -z holds the candy-cane staff
    const limb = (a, b, r0, r1, c) => { const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), g = new T.CylinderGeometry(r1, r0, d.length(), 24, 4); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); part(g, a[0] + d.x / 2, a[1] + d.y / 2, a[2] + d.z / 2, c); };
    limb([0, 1.24, .215], [.01, .95, .245], .066, .068, RED); limb([.01, .955, .245], [.02, .79, .25], .067, .062, GREEN); part(ball(.055, .078, .05), .025, .735, .25, CREAM);
    limb([0, 1.24, -.215], [.03, 1.0, -.25], .066, .066, RED); part(ball(.068, .068, .068), .03, 1.0, -.25, GREEN); limb([.03, 1.0, -.25], [.17, .97, -.29], .066, .058, GREEN); part(ball(.062, .06, .06), .215, .965, -.3, CREAM);
    for (const s of [-1, 1]) { // epaulettes with fringe
      part(ball(.082, .04, .075), 0, 1.285, s * .205, GOLD); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; part(new T.CylinderGeometry(.011, .009, .085, 6), Math.cos(a) * .073, 1.235 + r() * .008, s * .212 + Math.sin(a) * .066, GOLD); } }
    // staff
    for (let i = 0; i < 19; i++) part(new T.CylinderGeometry(.026, .026, .0425, 20), .245, .3 + i * .042, -.3, i % 2 ? WHITE : RED);
    for (let i = 0; i < 4; i++) part(new T.SphereGeometry(.068, 10, 20, i * TAU / 4, TAU / 4), .245, 1.14, -.3, i % 2 ? WHITE : RED);
    // tethers, stakes and a little drift over the base
    for (const [px, pz] of [[-.55, .75], [-.55, -.8], [.75, .7]]) { k.bar('solid', [0, 1.0, Math.sign(pz) * .17], [px, .02, pz], .006, 0x1a1a1a); k.bar('solid', [px, -.04, pz], [px * 1.04, .09, pz * 1.04], .016, 0xd9b22c); }
    k.snow(.5, .09, .6, -.16, .02, 0);
    k.spill(.15, 0, 2.4, '#ffb98a', .75).round(0, 0, .42);
  });
}
