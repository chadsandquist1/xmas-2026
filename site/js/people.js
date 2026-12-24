// People in winter clothes, built from soft tubes: three round the fire on the patio, and sledders on the hill inside the park. Everyone faces +x.
import * as T from '../vendor/three.min.js';
import { RUNS, STOVE, drawnHeight, height, rng, ss } from './layout.js';
import { lit, shared } from './materials.js';

const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);

// a rounded tube through points [x, y, z, radius, squash]; quilt puffs it into the sections of a down jacket
export function tube(pts, { sides = 14, quilt = 0, step = .025 } = {}) {
  const curve = new T.CatmullRomCurve3(pts.map(p => V(p[0], p[1], p[2])), false, 'centripetal'), L = curve.getLength(), n = Math.max(6, Math.ceil(L / step)), pos = [], idx = [], c = V(), t = V(), a = V(), b = V();
  const at = u => { const q = u * (pts.length - 1), i = Math.min(pts.length - 2, q | 0), f = q - i, k = f * f * (3 - 2 * f); return [3, 4].map(j => { const v = m => pts[m][j] ?? 1; return v(i) + (v(i + 1) - v(i)) * k; }); };
  const ring = (u, k, push) => { curve.getPoint(u, c); curve.getTangent(u, t); c.addScaledVector(t, push); a.crossVectors(t, Math.abs(t.z) > .9 ? UP : V(0, 0, 1)).normalize(); b.crossVectors(t, a); const [r, sq] = at(u), R = r * k * (1 + quilt * (Math.abs(Math.sin(u * L * 34)) - .6)); for (let j = 0; j <= sides; j++) { const w = j / sides * 6.2832, x = Math.cos(w) * R, z = Math.sin(w) * R * sq; pos.push(c.x + a.x * x + b.x * z, c.y + a.y * x + b.y * z, c.z + a.z * x + b.z * z); } };
  const r0 = pts[0][3], r1 = pts.at(-1)[3], cap = [0, .5, .87]; let rows = 0;
  for (const k of cap) { ring(0, Math.max(.001, k), -r0 * .55 * Math.sqrt(1 - k * k)); rows++; }
  for (let i = 0; i <= n; i++) { ring(i / n, 1, 0); rows++; }
  for (const k of [.87, .5, 0]) { ring(1, Math.max(.001, k), r1 * .55 * Math.sqrt(1 - k * k)); rows++; }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < sides; j++) { const q = i * (sides + 1) + j; idx.push(q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const ball = (a, b, c, n = 16) => { const g = new T.SphereGeometry(1, n, Math.ceil(n * .7)); g.scale(a, b, c); return g; };

// collects coloured parts into one shape
export class Fig {
  constructor() { this.list = []; this.m = new T.Matrix4(); }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z).premultiply(this.m));
    const n = g.attributes.position.count, c = new T.Color(color), a = new Float32Array(n * 3), N = g.attributes.normal; for (let i = 0; i < n; i++) { const q = .78 + .22 * N.getY(i); a.set([c.r * q, c.g * q, c.b * q], i * 3); }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.list.push(g); return this;
  }
  within(m, fn) { const old = this.m; this.m = old.clone().multiply(m); fn(); this.m = old; return this; }
  done() { return T.mergeGeometries(this.list); }
}

// Heights are for someone 1.72 m tall. hands are given as if standing; hip, knees and feet place the legs; legs: false leaves them off.
function person(f, { coat, pants = 0x20242e, hat, scarf, glove = 0x22242a, boot = 0x3a2a20, skin = 0xd9a483, hair = 0x3b2618, long = false, beard = false, size = 1, hip = [0, .9], lean = 0, nod = 0, hands = [[.12, .84, .27], [.12, .84, -.27]], sip = 0, knees, feet, legs = true, fine = true, at = [0, 0, 0], turn = 0 }) {
  const sides = fine ? 18 : 10, step = fine ? .016 : .035, seed = Math.round(coat % 97), r = rng(seed + 5);
  const place = new T.Matrix4().makeRotationY(turn).setPosition(...at).multiply(new T.Matrix4().makeScale(size, size, size));
  f.within(place, () => {
    if (legs) for (const [i, s] of [[0, 1], [1, -1]]) leg(f, pants, boot, [hip[0], hip[1] - .02, s * .075], knees?.[i] || [.03, .5, s * .1], feet?.[i] || [0, 0, s * .11], sides, step);
    // the upper body turns about the hips
    const M = new T.Matrix4().makeTranslation(hip[0], hip[1], 0).multiply(new T.Matrix4().makeRotationZ(-lean)).multiply(new T.Matrix4().makeTranslation(0, -.9, 0));
    f.within(M, () => {
      const dark = new T.Color(coat).multiplyScalar(.55).getHex();
      f.add(tube([[0, .74, 0, .142, 1.32], [0, .95, 0, .137, 1.34], [.01, 1.15, 0, .14, 1.38], [0, 1.33, 0, .135, 1.42], [0, 1.44, 0, .085, 1.3]], { sides: sides + 6, quilt: .1, step: step * .8 }), coat);
      f.add(tube([[0, .722, 0, .14, 1.32], [0, .752, 0, .144, 1.32]], { sides: sides + 6, step }), dark);
      f.add(tube([[.138, .74, 0, .007], [.133, .95, 0, .007], [.146, 1.15, 0, .007], [.132, 1.33, 0, .007]], { sides: 6, step }), dark);
      hands.forEach((h, i) => { const s = i ? -1 : 1, S = [0, 1.375, s * .17], e = sip && !i ? [.17, 1.15, .28] : [(S[0] + h[0]) / 2 - .05, (S[1] + h[1]) / 2 - (h[0] > .3 ? .11 : .01), (S[2] + h[2]) / 2 + s * .07], d = V(h[0] - e[0], h[1] - e[1], h[2] - e[2]).normalize();
        f.add(tube([[...S, .078], [...e, .068], [...h, .05]], { sides, quilt: .11, step }), coat); f.add(tube([[h[0], h[1], h[2], .052], [h[0] + d.x * .03, h[1] + d.y * .03, h[2] + d.z * .03, .05]], { sides, step }), glove);
        // an open mitten, palm towards whatever the arm reaches for
        f.add(tube([[h[0] + d.x * .02, h[1] + d.y * .02, h[2] + d.z * .02, .04, .7], [h[0] + d.x * .08, h[1] + d.y * .08 + .012, h[2] + d.z * .08, .05, .6], [h[0] + d.x * .15, h[1] + d.y * .15 + .03, h[2] + d.z * .15, .036, .6]], { sides, step }), glove);
        f.add(tube([[h[0] + d.x * .04, h[1] + .01, h[2] - s * .03, .018], [h[0] + d.x * .09, h[1] + .035, h[2] - s * .062, .016]], { sides: 8, step }), glove); });
      // a mug of egg nog tipped to the lips, in the left hand
      if (sip) { const a = sip, u = [-Math.sin(a), Math.cos(a)], c = [.112 + .055 * u[1] * .84 - .05 * u[0], 1.552 + .046 * Math.sin(a) - .05 * u[1]], on = q => [c[0] + u[0] * q, c[1] + u[1] * q, 0];
        f.add(new T.CylinderGeometry(.046, .04, .1, 28), 0xf6f2ea, ...on(0), 0, 0, a).add(new T.CylinderGeometry(.0465, .0445, .028, 28), 0xc4202a, ...on(.012), 0, 0, a).add(new T.CylinderGeometry(.04, .04, .004, 24), 0xf3dca0, ...on(.0495), 0, 0, a).add(new T.TorusGeometry(.028, .0075, 8, 20), 0xf6f2ea, c[0], c[1], -.056, 0, Math.PI / 2, 0); }
      // scarf, with an end hanging down the front
      f.add(new T.TorusGeometry(.083, .04, 10, 24), scarf, .008, 1.468, 0, Math.PI / 2, .12, 0); f.add(new T.TorusGeometry(.08, .034, 10, 24), scarf, .012, 1.505, 0, Math.PI / 2 + .1, -.1, 0);
      f.add(tube([[.1, 1.45, .05, .034, 1.5], [.15, 1.33, .065, .032, 1.8], [.155, 1.18, .07, .034, 1.8]], { sides: 10, step }), scarf);
      f.within(new T.Matrix4().makeTranslation(0, 1.5, 0).multiply(new T.Matrix4().makeRotationZ(-nod)).multiply(new T.Matrix4().makeTranslation(0, -1.5, 0)), () => {
        f.add(ball(.096, .122, .082, fine ? 28 : 14), skin, .012, 1.605, 0).add(ball(.07, .05, .058), skin, .034, 1.535, 0); // skull and jaw
        f.add(ball(.097, .118, .09), hair, -.014, 1.612, 0); if (long) for (const s of [-1, 1]) f.add(tube([[-.01, 1.62, s * .078, .03], [0, 1.5, s * .1, .034], [.05, 1.36, s * .115, .022]], { sides: 10, step }), hair);
        if (beard) f.add(ball(.062, .055, .064), hair, .05, 1.53, 0);
        if (fine) {
          f.add(ball(.02, .024, .013), skin, .112, 1.592, 0).add(ball(.011, .034, .009), skin, .104, 1.612, 0);
          for (const s of [-1, 1]) { f.add(ball(.006, .0095, .0145), 0xf0ece6, .099, 1.626, s * .031).add(ball(.005, .0085, .0075), 0x2a1a12, .1038, 1.626, s * .0305).add(ball(.007, .004, .019), skin, .1005, 1.6365, s * .031).add(ball(.008, .0045, .021), hair, .103, 1.649, s * .032, s * .12, 0, 0);
            f.add(ball(.016, .018, .019), new T.Color(skin).lerp(new T.Color(0xdb7a68), .3).getHex(), .0775, 1.585, s * .042); }
          f.add(tube([[.093, 1.557, .027, .0045], [.1, 1.55, 0, .006], [.093, 1.557, -.027, .0045]], { sides: 6, step: .008 }), 0x9c4a42);
        }
        // knitted hat: ribbed cuff, crown and bobble
        const crown = new T.SphereGeometry(1, fine ? 40 : 16, 12, 0, 6.2832, 0, 1.62), p = crown.attributes.position; for (let i = 0; i < p.count; i++) { const w = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + (fine ? .02 * Math.sin(w * 20) : 0); p.setXYZ(i, p.getX(i) * .108 * k, p.getY(i) * .118, p.getZ(i) * .1 * k); } crown.computeVertexNormals();
        f.add(crown, hat, -.006, 1.65, 0, 0, 0, .12); f.add(new T.TorusGeometry(.098, .021, 10, 30), new T.Color(hat).multiplyScalar(.72).getHex(), -.002, 1.662, 0, Math.PI / 2, -.12, 0);
        for (let i = 0; i < (fine ? 16 : 1); i++) f.add(ball(fine ? .021 : .042, fine ? .021 : .042, fine ? .021 : .042, 8), 0xf1ede6, -.022 + (fine ? (r() - .5) * .05 : 0), 1.79 + (fine ? (r() - .5) * .05 : 0), fine ? (r() - .5) * .05 : 0);
      });
    });
  });
}
function leg(f, pants, boot, h, k, a, sides, step) {
  const d = V(a[0] - k[0], a[1] - k[1], a[2] - k[2]).normalize(), up = [a[0] - d.x * .24, a[1] - d.y * .24, a[2] - d.z * .24];
  f.add(tube([[...h, .084], [...k, .076], [...up, .068]], { sides, step }), pants);
  f.add(tube([[a[0] - d.x * .3, a[1] - d.y * .3, a[2] - d.z * .3, .076], [a[0] - d.x * .1, a[1] - d.y * .1, a[2] - d.z * .1, .066]], { sides, step }), boot);
  // toes point at right angles to the shin
  const tx = -d.y, ty = d.x; f.add(tube([[a[0] - d.x * .055 - tx * .04, a[1] - d.y * .055 - ty * .04, a[2], .055], [a[0] - d.x * .05 + tx * .15, a[1] - d.y * .05 + ty * .15, a[2], .05, 1.1]], { sides, step }), boot);
}

const cloth = (inner = 0) => lit(new T.MeshStandardMaterial({ roughness: .92, vertexColors: true }), { grain: .3, inner });

// ---------- the smokeless fire pit on the patio ----------
export function buildFire(k, scene) {
  const [x, z] = STOVE, y = height(x, z), r = rng(12);
  // snow shovelled back to the pavers
  { const g = new T.CircleGeometry(2.3, 44), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const w = Math.atan2(p.getY(i), p.getX(i)), q = 1 + .05 * Math.sin(w * 3 + 1) + .03 * Math.sin(w * 7); p.setXY(i, p.getX(i) * q, p.getY(i) * q); u.setXY(i, p.getX(i) / 1.2, p.getY(i) / 1.2); } k.add('pavers', g, x, y + .05, z, 0xffffff, -Math.PI / 2, 0, 0); }
  { const g = new T.TorusGeometry(2.5, .3, 10, 160), p = g.attributes.position; g.rotateX(Math.PI / 2); // banked round the edge, trodden down where the walk comes in
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), w = Math.atan2(-Z, X), a = Math.atan2(Z, X), q = 1 + .05 * Math.sin(w * 3 + 1) + .03 * Math.sin(w * 7), lump = 1 + .16 * Math.sin(a * 11) + .12 * Math.sin(a * 23 + 2) + .08 * Math.sin(a * 41), gap = 1 - ss(.86, .98, -Math.sin(a)); p.setXYZ(i, X * q, p.getY(i) * .55 * lump * (.12 + .88 * gap), Z * q); }
    g.computeVertexNormals(); k.add('snow', g, x, y - .01, z, 0xdfe8f5); }
  k.at(x, y + .05, z, 0, () => {
    k.cyl('gloss', .27, .27, .05, 0, .03, 0, 0x303236, 40).cyl('gloss', .25, .25, .34, 0, .24, 0, 0x3d4044, 48).add('gloss', new T.TorusGeometry(.232, .026, 12, 48), 0, .425, 0, 0x5a5e63, Math.PI / 2, 0, 0).cyl('glow', .205, .205, .01, 0, .418, 0, 0xff7a22, 32);
    for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; k.add('solid', new T.SphereGeometry(.011, 6, 5), Math.cos(a) * .25, .115, Math.sin(a) * .25, 0x090909); }
    for (const [a, b, c] of [[.3, .5, .1], [2.2, .4, -.1], [4.1, .55, .05]]) k.bar('wood', [Math.cos(a) * .15, .36, Math.sin(a) * .15], [-Math.cos(a) * .09, b + .06, -Math.sin(a) * .09 + c], .07, 0x2a1810);
  });
  // a stack of split logs beside the sofa
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) k.cyl('wood', .075, .08, .42, x + 2.75 + (r() - .5) * .04, y + .09 + row * .135, z - .55 + (i + row / 2) * .16, [0x8a6238, 0x735030, 0x9b7446][(i + row) % 3], 7, 0, 0, Math.PI / 2);
  k.spill(x, z, 6.5, '#ff7a24', .55).round(x, z + .25, 1.35);

  const mat = cloth(), crowd = [], fold = [
    { at: [-.92, .2], size: 1.05, coat: 0x24517e, hat: 0x8e1f25, scarf: 0xb9b2a4, pants: 0x23262f, beard: true, hair: 0x4a3524, nod: -.06, lean: .04, sip: .75, hands: [[.19, 1.43, .115], [.42, 1.16, -.13]] },
    { at: [.12, 1], size: .97, coat: 0xa92430, hat: 0xe9e4da, scarf: 0x2f5b45, pants: 0x2b2f3c, long: true, hair: 0x6b4122, skin: 0xe2b08f, nod: -.04, lean: .03, sip: .6, hands: [[.19, 1.43, .115], [.39, 1.13, -.12]] },
    { at: [.95, .1], size: .76, coat: 0x2f7d4f, hat: 0xe3a21d, scarf: 0xb3202a, pants: 0x1f2a44, hair: 0x7a5230, skin: 0xe2b08f, nod: -.02, lean: .12, hands: [[.42, 1.2, .12], [.4, 1.17, -.12]] },
  ];
  for (const o of fold) { const f = new Fig(), [dx, dz] = o.at; person(f, { ...o, at: [0, 0, 0] }); const m = new T.Mesh(f.done(), mat); m.position.set(x + dx, y + .05, z + dz); m.rotation.y = Math.atan2(dz, -dx); m.castShadow = m.receiveShadow = true; scene.add(m); crowd.push(m); }

  // flames: a card that turns to the walker, drawn from rising noise
  shared.uFire.value = [x, y + .85, z, 1];
  const flame = new T.Mesh(new T.PlaneGeometry(.78, 1.15), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uTime: shared.uTime },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; uniform float uTime;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ float t = uTime, y = vU.y, x = (vU.x - .5) * 2.;
        x += (n(vec2(y * 2.2 - t * 1.5, 3.)) - .5) * .75 * y + (n(vec2(y * 6. - t * 3.2, x * 2.)) - .5) * .3 * y;
        float f = n(vec2(x * 3.2, y * 2.3 - t * 2.1)) * .6 + n(vec2(x * 7.5 + 4., y * 5. - t * 3.7)) * .4, w = .58 * pow(max(1. - y, 0.), .55) * smoothstep(-.12, .14, y);
        float body = smoothstep(w, w * .25, abs(x)), a = body * smoothstep(y * .95 - .12, y * .95 + .2, f + .12);
        vec3 c = mix(vec3(1., .13, .01), vec3(1., .5, .08), smoothstep(.1, .7, a)); c = mix(c, vec3(1., .84, .42), smoothstep(.72, 1., a) * (1. - y));
        gl_FragColor = vec4(c * a * 2.1, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  flame.position.set(x, y + .97, z); flame.renderOrder = 3; scene.add(flame);
  // sparks
  const n = 26, S = new T.BufferGeometry(), q = new Float32Array(n * 3).map(() => r()); S.setAttribute('position', new T.BufferAttribute(q, 3));
  const sparks = new T.Points(S, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: shared.uTime },
    vertexShader: 'uniform float uTime; varying float vA; void main(){ float u = fract(uTime * (.22 + position.y * .2) + position.x); vec3 p = vec3((position.x - .5) * .24 + sin(u * 9. + position.z * 30.) * .16 * u + u * .25, .5 + u * 2.3, (position.z - .5) * .24 + cos(u * 7. + position.x * 40.) * .16 * u); vA = (1. - u) * step(.35, position.y); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = clamp(9. / -mv.z, 1., 6.); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(2.4, .95, .25) * vA * smoothstep(.5, .1, length(gl_PointCoord - .5)), 1.); }' }));
  sparks.frustumCulled = false; sparks.position.set(x, y, z); sparks.renderOrder = 3; scene.add(sparks);

  return (t, camera) => {
    flame.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
    sparks.visible = Math.hypot(camera.position.x - x, camera.position.z - z) < 40;
    shared.uFire.value[3] = 1 + .16 * Math.sin(t * 9.1) + .12 * Math.sin(t * 14.7 + 1) + .1 * Math.sin(t * 23.3 + 2);
    crowd.forEach((m, i) => { m.rotation.z = -.012 + Math.sin(t * .8 + i * 2.1) * .014; m.rotation.x = Math.sin(t * .55 + i * 1.7) * .014; });
  };
}

// ---------- the sledding hill ----------
function sled(f, kind, color) {
  if (kind === 'tube') { f.add(new T.TorusGeometry(.36, .15, 12, 28), color, 0, .16, 0, Math.PI / 2, 0, 0).add(new T.CylinderGeometry(.3, .3, .05, 20), 0x15161a, 0, .12, 0); return; }
  const L = kind === 'long' ? 1.75 : 1.2, bend = (w, h, y, z) => { const g = new T.BoxGeometry(L, h, w, 20, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.max(0, p.getX(i) / L + .5 - .74) / .26; p.setX(i, p.getX(i) - u * u * .1); p.setY(i, p.getY(i) + y + u * u * .26); p.setZ(i, p.getZ(i) + z); } g.computeVertexNormals(); return g; };
  f.add(bend(.5, .035, .06, 0), color); for (const s of [-1, 1]) f.add(bend(.04, .1, .1, s * .25), new T.Color(color).multiplyScalar(.75).getHex());
}
const seated = (o, x = 0, y = .16) => ({ ...o, fine: false, hip: [-.12, .13], lean: -.16, knees: [[.24, .36, .13], [.24, .36, -.13]], feet: [[.5, .06, .12], [.5, .06, -.12]], hands: [[.36, 1.05, .22], [.36, 1.05, -.22]], at: [x, y - .05, 0] });

export function buildSledders(scene, calm) {
  const mat = cloth(.3), glowing = new T.MeshBasicMaterial({ vertexColors: true }), dim = new T.MeshBasicMaterial({ color: 0x050a18, transparent: true, opacity: .4, depthWrite: false }), all = [];
  const mesh = (fn, m = mat) => { const f = new Fig(); fn(f); return new T.Mesh(f.done(), m); };
  const kid = .74, folk = [ // run, start of cycle, sled, riders
    [0, 0, 'long', 0xc4242c, [{ coat: 0x1f5fa8, hat: 0xd8342c, scarf: 0xf0e6d0, size: .98 }, { coat: 0xf0b323, hat: 0x2d7a4b, scarf: 0xc02a30, size: .64 }]],
    [0, .55, 'tube', 0x2a7be0, [{ coat: 0xd8433a, hat: 0xf2efe6, scarf: 0x27508a, size: kid }]],
    [1, .22, 'short', 0xf08a1c, [{ coat: 0x7a3f9c, hat: 0xf0c02e, scarf: 0x52b0a0, size: kid, pants: 0x31406a }]],
    [1, .72, 'short', 0x32a852, [{ coat: 0xe0601f, hat: 0x24508c, scarf: 0xf0ede4, size: .82 }]],
    [2, .1, 'tube', 0xd23a7a, [{ coat: 0x2aa3a8, hat: 0xe8543f, scarf: 0xf4e3b0, size: kid }]],
    [2, .6, 'long', 0x8a5a2c, [{ coat: 0x3a4a35, hat: 0xb9382f, scarf: 0xd9cdb4, size: 1.02, beard: true }]],
    [3, .35, 'short', 0xc4242c, [{ coat: 0xd94f86, hat: 0xf4f0ea, scarf: 0x3a68b0, size: .7 }]],
    [3, .85, 'tube', 0x6a3fc0, [{ coat: 0x2459a6, hat: 0xf08a1c, scarf: 0xe8e2d2, size: .86 }]],
  ];
  for (const [run, start, kind, color, riders] of folk) {
    const [[x0, z0], [x1, z1], side] = RUNS[run], L = Math.hypot(x1 - x0, z1 - z0), ride = L / 5.6, walk = L / 1.75, one = riders[0], hipY = .9 * one.size;
    const down = new T.Group(), up = new T.Group(), toy = new T.Group(), top = kind === 'tube' ? .27 : .1;
    const lights = () => mesh(f => { const n = kind === 'tube' ? 14 : 12; for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = [0xff3a28, 0xffc04a, 0x3f8cff, 0x48e070][i % 4], l = kind === 'long' ? .8 : .55; const [px, pz, py] = kind === 'tube' ? [Math.cos(a) * .47, Math.sin(a) * .47, .22] : [((i >> 1) / 5 - .6) * l * 1.6, i % 2 ? .28 : -.28, .16]; f.add(ball(.026, .026, .026, 6), c, px, py, pz); } }, glowing);
    const shade = (l, w) => { const m = new T.Mesh(new T.CircleGeometry(1, 20), dim); m.rotation.x = -Math.PI / 2; m.scale.set(l, w, 1); m.position.y = .035; m.renderOrder = 1; return m; };
    down.add(mesh(f => { sled(f, kind, color); riders.forEach((o, i) => person(f, seated({ ...o, size: o.size }, riders.length > 1 ? (i ? .38 : -.36) : -.05, top + (i ? .02 : 0)))); }), lights(), shade(.95, .45));
    // walking back up, sled in tow
    const legs = [1, -1].map(s => { const m = mesh(f => leg(f, one.pants || 0x20242e, 0x3a2a20, [0, 0, s * .09], [.03, -.4, s * .1], [0, -.9, s * .11], 10, .035)); m.position.y = hipY; m.scale.setScalar(one.size); return m; });
    up.add(mesh(f => { person(f, { ...one, fine: false, legs: false, lean: .2, hands: [[.16, .95, .27], [-.26, .9, -.24]] }); if (riders[1]) person(f, { ...riders[1], fine: false, at: [-.1, 0, .75], lean: .12 }); }), ...legs, shade(.38, .3));
    toy.add(mesh(f => { sled(f, kind, color); f.add(tube([[.5, .2, 0, .008], [1, .42, 0, .008], [1.55, .82 * one.size, -.12, .008]], { sides: 5, step: .1 }), 0xe8e2d2); }), lights(), shade(.75, .4));
    scene.add(down, up, toy); all.push({ x0, z0, dx: (x1 - x0) / L, dz: (z1 - z0) / L, L, side, ride, walk, start, down, up, toy, legs, total: ride + walk + 3 });
  }
  // someone at the top, cheering them on
  { const m = mesh(f => person(f, { coat: 0x8c2f39, hat: 0x2f4f7a, scarf: 0xe9dcc0, long: true, hair: 0x2a1a12, fine: true, hands: [[.12, 1.78, .3], [.1, .9, -.28]] })), [[x0, z0], [x1, z1]] = RUNS[0]; const x = x0 + 1.5, z = z0 + 2; m.position.set(x, drawnHeight(x, z), z); m.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); m.castShadow = m.receiveShadow = true; scene.add(m); }
  const a = V(), b = V(), fwd = V(), nrm = V(), side = V(), M = new T.Matrix4();
  // stand something on the slope at a point along a run, facing down it (1) or back up it (-1)
  const set = (g, o, s, off, way, upright) => {
    const px = o.x0 + o.dx * s - o.dz * off, pz = o.z0 + o.dz * s + o.dx * off, y = drawnHeight(px, pz); g.position.set(px, y, pz);
    if (upright) { g.rotation.set(0, Math.atan2(-o.dz * way, o.dx * way), 0); return; }
    a.set(px + o.dx * .7, 0, pz + o.dz * .7); b.set(px - o.dx * .7, 0, pz - o.dz * .7); a.y = drawnHeight(a.x, a.z); b.y = drawnHeight(b.x, b.z); fwd.subVectors(a, b).normalize().multiplyScalar(way); side.crossVectors(fwd, UP).normalize(); nrm.crossVectors(side, fwd); g.quaternion.setFromRotationMatrix(M.makeBasis(fwd, nrm, side));
  };
  return (t, camera) => {
    const near = Math.hypot(camera.position.x + 90, camera.position.z - 15) < 110;
    for (const o of all) {
      if (!near) { o.down.visible = o.up.visible = o.toy.visible = false; continue; }
      const c = calm ? o.start * o.total : (t + o.start * o.total) % o.total, riding = c < o.ride + 1.5; o.down.visible = riding; o.up.visible = o.toy.visible = !riding;
      if (riding) { const u = Math.min(1, c / o.ride), s = o.L * (u < .8 ? .9 * (u / .8) ** 1.5 : 1 - .1 * ((1 - u) / .2) ** 2); set(o.down, o, s, Math.sin(s * .16 + o.start * 9) * .5, 1); }
      else { const s = Math.max(0, o.L - (c - o.ride - 1.5) * o.L / o.walk), off = o.side * 2.3 * ss(0, 5, o.L - s) * ss(0, 5, s), p = t * 6.4 + o.start * 20, w = Math.sin(p) * (s > 0 ? .5 : 0);
        set(o.up, o, s, off, -1, true); o.up.position.y += Math.abs(Math.cos(p)) * .03 - .03; set(o.toy, o, Math.min(o.L, s + 1.75), off, -1); o.legs[0].rotation.z = w; o.legs[1].rotation.z = -w; }
    }
  };
}
