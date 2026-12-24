// White-tailed deer on the lawn of the long corridor: a buck keeping watch, a doe browsing, and her yearling.
// They stand facing +x. Neck, head, ears and tail are jointed, so they can feed, look round and flick.
import * as T from '../vendor/three.min.js';
import { DEER, drawnHeight, rng } from './layout.js';
import { Fig, ball, tube } from './people.js';
import { lit } from './materials.js';

const COAT = 0x8d745a, DARK = 0x5a4431, PALE = 0xd9cdb9, WHITE = 0xf2eee6, HORN = 0xb79a72, BLACK = 0x14100d;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = q => q * q * (3 - 2 * q);

function torso(f, buck) {
  const g = buck ? 1.08 : 1, s = { sides: 22, step: .03 };
  f.add(tube([[-.5, .93, 0, .1, .85], [-.4, .89, 0, .165, .84], [-.22, .86, 0, .18, .84], [.02, .84, 0, .192 * g, .84], [.22, .85, 0, .2 * g, .78], [.38, .89, 0, .17 * g, .72], [.47, .95, 0, .115 * g, .7]], s), COAT);
  f.add(tube([[-.32, .765, 0, .11, .85], [0, .725, 0, .115, .9], [.24, .745, 0, .1, .85]], s), PALE); // pale belly
  f.add(ball(.05, .12, .075), WHITE, -.565, .87, 0); // rump patch
  const l = { sides: 12, step: .025 };
  for (const [side, on] of [[1, .03], [-1, -.03]]) {
    const z = side * .095;
    f.add(tube([[.31, .86, z * .85, .098, .7], [.29, .66, z, .06, .8], [.31, .5, z, .037], [.32, .4, z, .034], [.315, .22, z, .02], [.31 + on, .1, z, .023], [.33 + on, .05, z, .02]], l), COAT);
    f.add(tube([[-.37, .88, z * .8, .14, .62], [-.3, .68, z * 1.1, .088, .7], [-.4, .52, z * 1.1, .045], [-.48, .42, z * 1.1, .036], [-.455, .24, z * 1.1, .022], [-.43 - on, .1, z * 1.1, .024], [-.41 - on, .05, z * 1.1, .02]], l), COAT);
    for (const x of [.345 + on, -.395 - on]) f.add(tube([[x - .015, .06, z * (x < 0 ? 1.1 : 1), .022], [x + .02, .012, z * (x < 0 ? 1.1 : 1), .026]], { sides: 10, step: .02 }), BLACK);
  }
}
function neck(f, buck) {
  const g = buck ? 1.22 : 1, s = { sides: 20, step: .025 };
  f.add(tube([[-.1, -.09, 0, .145 * g, .72], [.03, .04, 0, .122 * g, .74], [.14, .22, 0, .088 * g, .8], [.22, .38, 0, .07 * g, .86], [.25, .47, 0, .064, .9]], s), COAT);
  f.add(tube([[.262, .37, 0, .026, 1.3], [.283, .425, 0, .026, 1.3]], { sides: 12, step: .02 }), PALE); // throat patch
}
function skull(f, buck, r) {
  const s = { sides: 18, step: .014 };
  f.add(tube([[-.035, .005, 0, .062, .9], [.05, .02, 0, .072, .86], [.12, -.005, 0, .056, .82], [.2, -.042, 0, .038, .86], [.275, -.07, 0, .033, .95]], s), COAT);
  f.add(tube([[.06, -.035, 0, .04, .9], [.18, -.068, 0, .027, 1], [.262, -.086, 0, .023, 1.1]], s), PALE); // chin
  f.add(tube([[.246, -.059, 0, .0345, 1], [.256, -.062, 0, .0345, 1]], s), PALE).add(ball(.02, .022, .028), BLACK, .302, -.07, 0);
  for (const z of [-1, 1]) f.add(ball(.0215, .019, .011), PALE, .085, .036, z * .052).add(ball(.0165, .0155, .012), 0x0b0806, .087, .037, z * .058).add(ball(.004, .004, .004, 6), 0xffffff, .094, .044, z * .068);
  f.add(ball(.05, .025, .042), DARK, .04, .078, 0);
  if (!buck) return;
  const h = { sides: 9, step: .02 };
  for (const z of [-1, 1]) { // four points a side
    f.add(tube([[-.005, .065, z * .032, .018], [-.055, .14, z * .085, .0155], [-.075, .215, z * .155, .014], [-.015, .28, z * .205, .012], [.08, .305, z * .2, .01], [.16, .31, z * .15, .005]], h), HORN);
    for (const t of [[[-.03, .1, z * .055, .011], [.015, .145, z * .05, .008], [.02, .185, z * .048, .0035]], [[-.07, .19, z * .135, .012], [-.055, .29, z * .14, .009], [-.035, .37, z * .135, .0035]], [[-.01, .285, z * .205, .011], [.005, .36, z * .195, .008], [.025, .42, z * .185, .0035]], [[.085, .305, z * .198, .009], [.1, .355, z * .188, .006], [.115, .395, z * .18, .003]]]) f.add(tube(t, h), HORN);
  }
}

export function buildDeer(k, scene, calm) {
  const mat = lit(new T.MeshStandardMaterial({ roughness: .95, vertexColors: true }), { grain: .5, inner: .32 }), all = [], r = rng(77);
  const mesh = fn => { const f = new Fig(); fn(f); const m = new T.Mesh(f.done(), mat); m.castShadow = m.receiveShadow = true; return m; };
  for (const { at: [x, z], turn, size, kind } of DEER) {
    const buck = kind === 'buck', body = new T.Group(), nk = new T.Group(), hd = new T.Group(), tail = new T.Group(), y = drawnHeight(x, z);
    nk.position.set(.4, .95, 0); nk.rotation.order = 'YZX'; hd.position.set(.25, .47, 0); hd.rotation.order = 'YZX'; tail.position.set(-.54, .97, 0);
    const ears = [-1, 1].map(s => { const e = new T.Group(); e.position.set(-.012, .055, s * .045); e.rotation.x = s * .95; e.add(mesh(f => f.add(ball(.014, .082, .036), COAT, 0, .078, 0).add(ball(.009, .064, .025), PALE, .009, .078, 0))); hd.add(e); return e; });
    tail.add(mesh(f => f.add(tube([[0, 0, 0, .03, 1.3], [-.05, -.1, 0, .036, 1.5], [-.06, -.22, 0, .014, 1.5]], { sides: 10, step: .02 }), DARK).add(tube([[.012, -.03, 0, .026, 1.6], [-.028, -.11, 0, .034, 1.7], [-.042, -.225, 0, .012, 1.6]], { sides: 10, step: .02 }), WHITE)));
    hd.add(mesh(f => skull(f, buck, r))); nk.add(mesh(f => neck(f, buck)), hd); body.add(mesh(f => torso(f, buck)), nk, tail);
    body.position.set(x, y - .03, z); body.rotation.y = turn; body.scale.setScalar(size); scene.add(body);
    // winter grass poking through where they feed
    const gx = x + Math.cos(turn) * .75 * size, gz = z - Math.sin(turn) * .75 * size, gy = drawnHeight(gx, gz);
    if (!buck) for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = r() * .2; k.bar('solid', [gx + Math.cos(a) * q, gy - .04, gz + Math.sin(a) * q], [gx + Math.cos(a) * (q + .08), gy + .1 + r() * .14, gz + Math.sin(a) * (q + .08)], .007, [0xd8b878, 0xb8965a][i % 2]); }
    k.round(x, z, .6 * size).spill(x, z, 3.6, '#ffb878', .4);
    all.push({ x, z, turn, buck, body, nk, hd, tail, ears, seed: all.length * 2.7 + 1, down: buck ? 0 : 1, look: 0, pitch: 0 });
  }
  let last = 0;
  // a quick twitch now and then: 0 most of the time, a couple of beats when it comes
  const flick = (t, every, seed) => { const q = (t + seed * 3.1) % every; return q < .5 ? Math.sin(q / .5 * Math.PI * 4) * (1 - q / .5) : 0; };
  return (t, camera) => {
    const dt = Math.min(.1, Math.max(0, t - last)); last = t; const cx = camera.position.x, cz = camera.position.z;
    if (Math.hypot(cx - all[0].x, cz - all[0].z) > 70) return;
    for (const o of all) {
      const d = Math.hypot(cx - o.x, cz - o.z), T0 = calm ? 0 : t, near = d < (o.buck ? 24 : 13);
      // the doe and yearling feed in spells, and lift their heads when someone comes close; the buck never stops watching
      const feeding = !o.buck && !near && Math.sin(T0 * .32 + o.seed * 1.9) > -.55 ? 1 : 0;
      o.down += clamp(feeding - o.down, -dt * .85, dt * .5);
      const seen = wrap(Math.atan2(-(cz - o.z), cx - o.x) - o.turn), want = near ? clamp(seen, -1.9, 1.9) : Math.sin(T0 * .21 + o.seed) * .7;
      o.look += (want - o.look) * (1 - Math.exp(-dt * 1.7));
      const g = ease(clamp(o.down, 0, 1)), free = 1 - g, chew = g > .95 ? Math.sin(T0 * 5.5 + o.seed) * .03 : 0;
      o.nk.rotation.y = o.look * .45 * free + Math.sin(T0 * .5 + o.seed) * .1 * g; o.nk.rotation.z = -.1 - g * 1.98;
      o.hd.rotation.y = o.look * .55 * free; o.hd.rotation.z = .1 + g * .98 + chew + Math.sin(T0 * .7 + o.seed) * .025 * free;
      o.ears.forEach((e, i) => { e.rotation.y = (i ? -1 : 1) * (.15 + .3 * g) + (calm ? 0 : flick(t, 5.3 + i * 2.1, o.seed + i) * .55); });
      o.tail.rotation.z = calm ? 0 : -Math.abs(flick(t, 7.9, o.seed)) * .5; o.tail.rotation.x = calm ? 0 : flick(t, 7.9, o.seed) * .5;
      o.body.rotation.x = Math.sin(T0 * .45 + o.seed) * .006; // breathing and shifting weight
    }
  };
}
