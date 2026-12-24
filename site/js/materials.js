// Textures are all painted at load time, so there is nothing big to download.
import * as T from '../vendor/three.min.js';
import { WORLD, WALKS, PLAZA, PATHS, ROADS, DRIVES, rng, ss } from './layout.js';

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function tex(c, { srgb = true, repeat = false, aniso = 4 } = {}) {
  const t = new T.CanvasTexture(c);
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
const MAPW = 2048, MAPH = Math.round(2048 * WORLD.d / WORLD.w);
function worldCanvas(scale, draw) {
  return canvas(Math.round(MAPW * scale), Math.round(MAPH * scale), (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.setTransform(w / WORLD.w, 0, 0, h / WORLD.d, -(WORLD.cx - WORLD.w / 2) * w / WORLD.w, -(WORLD.cz - WORLD.d / 2) * h / WORLD.d);
    draw(g);
  });
}

// red = shovelled walk, green = road or driveway, blue = darkening where snow meets things
export function groundMask(contacts) {
  return tex(worldCanvas(1, g => {
    g.globalCompositeOperation = 'lighter';
    g.lineCap = g.lineJoin = 'round';
    const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); };
    for (const [w, ...pts] of ROADS) { line(pts, w + .7, 'rgb(0,70,0)'); line(pts, w, 'rgb(0,185,0)'); }
    g.fillStyle = 'rgb(0,255,0)';
    for (const [x0, z0, x1, z1] of DRIVES) g.fillRect(x0, z0, x1 - x0, z1 - z0);
    for (const [w, ...pts] of PATHS) { line(pts, w + .4, 'rgb(90,0,0)'); line(pts, w, 'rgb(165,0,0)'); }
    for (const [w, pts] of WALKS) line(pts, w + .5, 'rgb(150,0,0)');
    g.fillStyle = 'rgb(200,0,0)';
    g.beginPath(); g.arc(PLAZA.x, PLAZA.z, PLAZA.r + .4, 0, 7); g.fill();
    g.beginPath(); g.arc(-218, 34, 9.2, 0, 7); g.fill();
    for (const [x, z, r, a = .5] of contacts) {
      const k = g.createRadialGradient(x, z, 0, x, z, r);
      k.addColorStop(0, `rgba(0,0,255,${a})`); k.addColorStop(1, 'rgba(0,0,255,0)');
      g.fillStyle = k; g.fillRect(x - r, z - r, r * 2, r * 2);
    }
  }), { srgb: false });
}

// Every lit thing spills its colour here; snow, walls and branches then read it back.
export function glowMap(splats) {
  return tex(worldCanvas(.5, g => {
    g.globalCompositeOperation = 'lighter';
    const c = new T.Color();
    for (const [x, z, r, hex, a = .5] of splats) {
      c.set(hex);
      const s = c.getStyle().slice(4, -1);
      const k = g.createRadialGradient(x, z, 0, x, z, r);
      k.addColorStop(0, `rgba(${s},${a})`); k.addColorStop(.3, `rgba(${s},${a * .5})`);
      k.addColorStop(.65, `rgba(${s},${a * .14})`); k.addColorStop(1, `rgba(${s},0)`);
      g.fillStyle = k; g.fillRect(x - r, z - r, r * 2, r * 2);
    }
  }), { aniso: 1 });
}

// Tiling snow relief: slope in rg, height in b.
function snowRelief(n = 256) {
  const r = rng(7), H = new Float32Array(n * n);
  for (const [cells, amp] of [[4, 1], [9, .55], [21, .28], [50, .15], [110, .09]]) {
    const g = Float32Array.from({ length: cells * cells }, r);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * cells, v = y / n * cells, i = u | 0, j = v | 0, fu = ss(0, 1, u - i), fv = ss(0, 1, v - j);
      const q = (a, b) => g[(b % cells) * cells + (a % cells)];
      H[y * n + x] += amp * ((q(i, j) * (1 - fu) + q(i + 1, j) * fu) * (1 - fv) + (q(i, j + 1) * (1 - fu) + q(i + 1, j + 1) * fu) * fv);
    }
  }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const at = (a, b) => H[((b + n) % n) * n + (a + n) % n], o = (y * n + x) * 4;
    d[o] = T.MathUtils.clamp(128 + (at(x - 1, y) - at(x + 1, y)) * 520, 0, 255);
    d[o + 1] = T.MathUtils.clamp(128 + (at(x, y - 1) - at(x, y + 1)) * 520, 0, 255);
    d[o + 2] = H[y * n + x] / 2.07 * 255; d[o + 3] = 255;
  }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat, T.UnsignedByteType);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export const shared = {
  uGlow: { value: null }, uMask: { value: null }, uFire: { value: [0, 0, 0, 0] }, uRelief: { value: snowRelief() }, uTime: { value: 0 },
  uWorld: { value: [WORLD.cx - WORLD.w / 2, WORLD.cz - WORLD.d / 2, WORLD.w, WORLD.d] },
};

const VERT_POS = `
  vec4 wp4 = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    wp4 = instanceMatrix * wp4;
  #endif
  vWPos = (modelMatrix * wp4).xyz;`;

// Adds coloured light spill to any standard material. snowTop frosts upward faces.
// leaf breaks the light into pools the way a string of bulbs does; bark cuts fissures; the rest get wear and fine grain.
export function lit(mat, { spill = 1, snowTop = 0, ground = false, leaf = false, bark = false, grain = .3, inner = 0 } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', VERT_POS + '\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWPos;
      uniform sampler2D uGlow, uMask, uRelief; uniform vec4 uWorld, uFire; uniform float uTime;
      vec3 gMask; float gSnow;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`);
    if (!ground) {
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        ${bark ? `vec4 dT = texture2D(uRelief, vec2((vWPos.x + vWPos.z * .83) * 1.15, vWPos.y * .2)), dU = texture2D(uRelief, vec2((vWPos.x - vWPos.z * .9) * 3.1, vWPos.y * .55));
        float fis = smoothstep(.34, .62, dT.b * .6 + dU.b * .4); diffuseColor.rgb *= mix(.42, 1.35, fis);`
        : `vec2 dP = vec2(vWPos.x + vWPos.y * .62 + vWPos.z * .21, vWPos.z + vWPos.y * .71 - vWPos.x * .31);
        vec4 dT = texture2D(uRelief, dP * .19), dU = texture2D(uRelief, dP * ${leaf ? '.6' : '1.9'});
        ${leaf ? '' : 'diffuseColor.rgb *= .8 + .24 * dT.b + .16 * dU.b;'}`}`);
      if (!leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 q = (dU.rg - .5) * ${(bark ? 1.5 : grain).toFixed(2)} + (dT.rg - .5) * ${(bark ? 1.1 : grain * .6).toFixed(2)}; normal = normalize(normal + (viewMatrix * vec4(q.x, ${bark ? '0.' : 'q.y * .5'}, q.y, 0.)).xyz); }`);
    }
    if (ground) {
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
        vec2 muv = (vWPos.xz - uWorld.xy) / uWorld.zw; muv.y = 1. - muv.y;
        gMask = texture2D(uMask, muv).rgb;
        vec4 rA = texture2D(uRelief, vWPos.xz * .045), rB = texture2D(uRelief, vWPos.zx * .31);
        float road = smoothstep(.15, .75, gMask.g + (rA.b - .5) * .5);
        float bare = road * smoothstep(.44, .62, rA.b * .55 + rB.b * .45 + (gMask.g - .8) * .22);
        gSnow = 1. - bare;
        vec4 rC = texture2D(uRelief, vWPos.xz * 1.9); float nearby = smoothstep(26., 4., length(cameraPosition - vWPos));
        vec3 snowC = mix(vec3(.84, .87, .92), vec3(.62, .66, .73), smoothstep(.1, .8, gMask.r) * .55 + road * .4);
        snowC *= (.84 + .2 * rB.b + .12 * rA.b) * mix(1., .86 + .28 * rC.b, nearby);
        diffuseColor.rgb = mix(snowC, vec3(.045, .05, .06), bare * .85);
        diffuseColor.rgb *= 1. - gMask.b * .6;`)
        .replace('#include <normal_fragment_maps>', `
        vec2 sl = (rA.rg - .5) * .75 * (1. - road * .6) + (rB.rg - .5) * (.42 + .5 * smoothstep(.1, .8, gMask.r)) + (rC.rg - .5) * .5 * nearby;
        normal = normalize(normal + (viewMatrix * vec4(sl.x, 0., sl.y, 0.)).xyz);`);
    } else if (snowTop) {
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float upw = dot(${bark ? 'normal' : 'nonPerturbedNormal'}, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .88, .96), smoothstep(${(1 - snowTop).toFixed(2)}, ${(1.12 - snowTop).toFixed(2)}, upw));`);
    }
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 guv = (vWPos.xz - uWorld.xy) / uWorld.zw; guv.y = 1. - guv.y;
      vec3 spill = texture2D(uGlow, guv).rgb * ${(spill * 1.0).toFixed(2)} * exp(-max(vWPos.y - 1.5, 0.) * .13);
      ${leaf ? 'spill *= mix(.3, 1.9, smoothstep(.34, .72, dT.b * .5 + dU.b * .5));' : ''}
      ${ground ? '' : 'spill /= 1. + .45 * max(spill.r, max(spill.g, spill.b));'} // walls beside many bulbs keep their detail
      ${inner ? `outgoingLight += diffuseColor.rgb * vec3(1., .93, .82) * ${inner.toFixed(2)};` : ''}
      outgoingLight += diffuseColor.rgb * spill;
      ${leaf || bark ? '' : `{ vec3 fl = uFire.xyz - vWPos; float fq = dot(fl, fl); if (fq < 60.) outgoingLight += diffuseColor.rgb * vec3(1., .4, .1) * uFire.w * (.12 + .88 * max(dot(inverseTransformDirection(normal, viewMatrix), fl / sqrt(fq)), 0.)) * 1.5 / (fq + .35) * smoothstep(60., 20., fq); } // the patio fire`}
      ${ground ? `
      float dist = length(cameraPosition - vWPos);
      vec2 sg = vWPos.xz * 34.; vec2 cell = floor(sg); float hs = h21(cell);
      vec2 so = fract(sg) - .5 - (vec2(fract(hs * 71.), fract(hs * 193.)) - .5) * .6; float dot1 = smoothstep(.17, .05, length(so));
      vec3 vd = normalize(cameraPosition - vWPos);
      float tw = pow(.5 + .5 * sin(hs * 900. + vd.x * 38. + vd.z * 31.), 24.);
      outgoingLight += step(.93, hs) * dot1 * tw * gSnow * smoothstep(8.5, 2.5, dist) * (vec3(.35, .42, .55) + spill * 2.2);` : ''}
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `lit${spill}|${snowTop}|${ground}|${leaf}|${bark}|${grain}|${inner}`;
  return mat;
}

const speckle = (g, w, h, n, cols, r, s) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(r() * w, r() * h, s * (.5 + r()), s * (.5 + r())); } };

export function buildMaterials(env) {
  const r = rng(11);
  const std = (o, l) => lit(new T.MeshStandardMaterial({ roughness: .85, vertexColors: true, ...(o.map ? { bumpMap: o.map, bumpScale: 2.5 } : {}), ...o }), l);
  // one repeat = 1.2 m
  const brick = tex(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#c9c9c7'; g.fillRect(0, 0, w, h);
    const rows = 16, bh = h / rows, bw = w / 6;
    for (let y = 0; y < rows; y++) for (let x = -1; x < 6; x++) {
      const v = 226 + r() * 24 | 0;
      g.fillStyle = `rgb(${v},${v},${v - 2})`; g.fillRect(x * bw + (y % 2) * bw / 2 + 1, y * bh + 1, bw - 2, bh - 2);
      if (x === -1 && y % 2 === 0) continue;
    }
    speckle(g, w, h, 500, ['rgba(120,120,118,.12)', 'rgba(255,255,255,.2)'], r, 4);
  }), { repeat: true });
  // coursed stone in mixed blocks; one repeat = 1.6 m
  const stone = tex(canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#8d8a85'; g.fillRect(0, 0, w, h);
    const rows = [58, 40, 70, 46, 62, 38, 72, 54, 72]; let y = 0;
    for (const bh of rows) {
      const cuts = [0]; while (cuts.at(-1) < w - 150) cuts.push(cuts.at(-1) + 60 + r() * 85); cuts.push(w);
      const off = r() * w;
      for (let i = 0; i < cuts.length - 1; i++) { const v = 178 + r() * 70, t = r() * 14, bw = cuts[i + 1] - cuts[i]; for (const q of [0, -w]) { const x = cuts[i] + off + q;
        g.fillStyle = `rgb(${v | 0},${v - t * .5 | 0},${v - t * 1.5 | 0})`; g.beginPath(); g.roundRect(x + 2.5, y + 2.5, bw - 5, bh - 5, 6); g.fill();
        g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + 7, y + 3, bw - 14, 3); g.fillStyle = 'rgba(40,38,36,.3)'; g.fillRect(x + 7, y + bh - 7, bw - 14, 4); } }
      y += bh;
    }
    speckle(g, w, h, 2600, ['rgba(70,68,64,.13)', 'rgba(255,255,255,.16)'], r, 6);
  }), { repeat: true });
  const siding = tex(canvas(64, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) { const k = g.createLinearGradient(0, i * 32, 0, i * 32 + 32); k.addColorStop(0, '#fff'); k.addColorStop(.86, '#e2e2e2'); k.addColorStop(.9, '#777'); k.addColorStop(1, '#999'); g.fillStyle = k; g.fillRect(0, i * 32, w, 32); }
  }), { repeat: true });
  // vertical boards with a raised batten over each joint; one repeat = 1.6 m
  const batten = tex(canvas(256, 64, (g, w, h) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const x = i * w / 5 + 18; g.fillStyle = '#8a8a8a'; g.fillRect(x - 3, 0, 3, h); g.fillStyle = '#fff'; g.fillRect(x, 0, 11, h); g.fillStyle = '#585858'; g.fillRect(x + 11, 0, 5, h); } }), { repeat: true });
  const shingle = tex(canvas(256, 256, (g, w, h) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const v = 150 + r() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 32 - (y % 2) * 16, y * 32, 31, 29); }
  }), { repeat: true });
  const wood = tex(canvas(128, 128, (g, w, h) => {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < .5 ? '60,60,60' : '255,255,255'},${.05 + r() * .13})`; g.fillRect(r() * w, 0, .5 + r() * 2.5, h); }
  }), { repeat: true });
  const wicker = tex(canvas(64, 64, (g, w, h) => {
    g.fillStyle = '#222'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const v = 150 + r() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 16 + (y % 2) * 8 - 4, y * 8 + 1, 13, 5); }
  }), { repeat: true });
  // swept concrete with a control joint each 1.8 m, dusted with what the broom missed
  const dusting = (g, w, h, n) => { for (let i = 0; i < n; i++) { const e = r() < .6, x = e ? (r() < .5 ? r() ** 2 * w * .2 : w - r() ** 2 * w * .2) : r() * w, s = 1.5 + r() * 6; g.fillStyle = `rgba(226,235,248,${(e ? .5 : .16) * r()})`; g.beginPath(); g.ellipse(x, r() * h, s, s * 1.8, r() * 3, 0, 7); g.fill(); } };
  const concrete = tex(canvas(256, 256, (g, w, h) => { g.fillStyle = '#a9a7a3'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, ['rgba(80,80,82,.1)', 'rgba(235,235,232,.14)'], r, 3); g.fillStyle = '#5f5e5e'; g.fillRect(0, 0, w, 4); g.fillStyle = 'rgba(230,238,250,.35)'; g.fillRect(0, 4, w, 3); dusting(g, w, h, 520); }), { repeat: true, aniso: 8 });
  const pavers = tex(canvas(256, 256, (g, w, h) => { g.fillStyle = '#5d5750'; g.fillRect(0, 0, w, h); for (let y = 0; y < 12; y++) for (let x = -1; x < 7; x++) { const v = 150 + r() * 46 | 0; g.fillStyle = `rgb(${v},${v * .9 | 0},${v * .8 | 0})`; g.fillRect(x * w / 6 + (y % 2) * w / 12 + 1.5, y * h / 12 + 1.5, w / 6 - 3, h / 12 - 3); } dusting(g, w, h, 760); }), { repeat: true, aniso: 8 });
  return {
    // walls lit by their own porch and garden lights, for houses that turn their backs to the moon
    porchSiding: std({ map: siding }, { inner: .3 }), porchShingle: std({ map: shingle }, { inner: .5 }), porchBrick: std({ map: brick }, { inner: .24 }), porchTrim: std({}, { inner: .42 }),
    solid: std({}), frosted: std({}, { snowTop: .35 }),
    snow: std({ roughness: .95, vertexColors: true }, { grain: .75 }),
    gloss: lit(new T.MeshStandardMaterial({ roughness: .16, metalness: .55, vertexColors: true, envMap: env, envMapIntensity: 1.5 }), { grain: 0, spill: .7 }),
    brick: std({ map: brick }), stone: std({ map: stone }), siding: std({ map: siding }), batten: std({ map: batten }), shingle: std({ map: shingle }),
    wood: std({ map: wood }, { snowTop: .3 }), wicker: std({ map: wicker }),
    concrete: std({ map: concrete }, { spill: 1.1 }), pavers: std({ map: pavers }, { spill: 1.1 }),
    glow: new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2, 1.9, 1.7) }),
    window: new T.MeshBasicMaterial({ map: tex(windowArt(false)), color: new T.Color(1.5, 1.4, 1.3) }),
    picture: new T.MeshBasicMaterial({ map: tex(windowArt(true)), color: new T.Color(1.4, 1.35, 1.3) }), giant: new T.MeshBasicMaterial({ map: tex(giantTreeArt()), color: new T.Color(1.4, 1.35, 1.3) }),
    ice: std({ roughness: .12, envMap: env, envMapIntensity: 1.6, transparent: true, opacity: .3, depthWrite: false }, { spill: 1.1 }),
  };
}

// A lamplit room seen through glass: curtains, a lamp's falloff, and the family tree in the big one.
// The living room, filled wall to wall by the bottom of a tree far too tall for it. The window spans y 1.725 to 3.475 m; the tip is out on the roof at 5.4.
function giantTreeArt() {
  const r = rng(24), W = 1024, H = 588, S = W / 3.05;
  return canvas(W, H, (g, w, h) => {
    const k = g.createRadialGradient(w * .5, h * .5, 20, w * .5, h * .5, w * .62); k.addColorStop(0, '#ffe3a6'); k.addColorStop(.45, '#f0a957'); k.addColorStop(1, '#6d3412'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(80,34,14,.6)'; g.fillRect(0, h * .9, w, h * .1);
    const cw = w * .075; for (const x0 of [0, w - cw]) for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? 'rgba(255,214,150,.9)' : 'rgba(205,140,80,.9)'; g.fillRect(x0 + i * cw / 6, 0, cw / 6 + 1, h); }
    const half = y => 1.3 * (5.4 - y) / 3.65 * S, yOf = py => 3.475 - py / S;
    // boughs, laid from the bottom up so each row hangs over the one beneath
    for (let row = 15; row >= -2; row--) {
      const y = row * 38 + 20, R = half(yOf(y)), n = Math.round(R / 13);
      for (let i = 0; i <= n; i++) {
        const u = (i / n * 2 - 1) + (r() - .5) * .08, x = w / 2 + u * R * .9, L = 58 + r() * 34, dir = Math.PI / 2 - u * 1.05 + (r() - .5) * .3, shade = .55 + .45 * (1 - Math.abs(u)) + (r() - .5) * .25;
        for (let j = 0; j < 26; j++) { const t = j / 26, px = x + Math.cos(dir) * L * t, py = y + Math.sin(dir) * L * t * .8, nl = 15 * (1 - t * .65); for (const e of [-1, 1]) { const b = dir + e * (.75 + r() * .3); g.strokeStyle = `rgb(${18 + 30 * shade * t | 0},${46 + 62 * shade * (.4 + t * .6) | 0},${28 + 26 * shade * t | 0})`; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * nl, py + Math.sin(b) * nl); g.stroke(); } }
      }
    }
    for (let i = 0; i < 46; i++) { const y = r() * h * .94, u = r() * 1.7 - .85, x = w / 2 + u * half(yOf(y)), q = 9 + r() * 7, c = ['#c4161f', '#d9a441', '#2f62c8', '#e9e4da', '#b32a7a'][i % 5], o = g.createRadialGradient(x - q * .35, y - q * .4, 1, x, y, q); o.addColorStop(0, '#fff'); o.addColorStop(.25, c); o.addColorStop(1, '#2a0d0d'); g.fillStyle = o; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
    // presents crowded against the glass
    for (const [x, bw, bh, c, d] of [[120, 120, 70, '#a8202a', '#f0d9a0'], [790, 130, 84, '#1f5a86', '#eef2f6'], [255, 90, 52, '#2c6b40', '#f0d9a0'], [700, 80, 46, '#c9973e', '#8c1a22']]) { g.fillStyle = c; g.fillRect(x, h - 8 - bh, bw, bh); g.fillStyle = d; g.fillRect(x + bw / 2 - 7, h - 8 - bh, 14, bh); g.fillRect(x, h - 8 - bh * .62, bw, 11); }
    g.fillStyle = '#f1efe9'; for (const [x, y, a, b] of [[0, 0, w, 13], [0, h - 13, w, 13], [0, 0, 13, h], [w - 13, 0, 13, h], [w * .23, 0, 16, h], [w * .77 - 16, 0, 16, h]]) g.fillRect(x, y, a, b);
  });
}
function windowArt(big) {
  const r = rng(big ? 5 : 3);
  return canvas(big ? 512 : 128, big ? 256 : 192, (g, w, h) => {
    const k = g.createRadialGradient(w * .62, h * .42, 4, w * .55, h * .5, w * (big ? .62 : .95));
    k.addColorStop(0, '#ffe3a6'); k.addColorStop(.35, '#f0a957'); k.addColorStop(1, '#6d3412');
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    if (big) {
      g.fillStyle = 'rgba(90,38,14,.55)'; g.fillRect(0, h * .84, w, h * .16);
      g.fillStyle = 'rgba(70,30,12,.8)'; g.fillRect(w * .67, h * .28, 62, 44); g.fillStyle = '#c98a4e'; g.fillRect(w * .67 + 5, h * .28 + 5, 52, 34);
      const cx = w * .42;
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#16331b' : '#1d4022'; const y = h * .1 + i * 19, s = 12 + i * 9; g.beginPath(); g.moveTo(cx, y - 14); g.lineTo(cx - s, y + 26); g.lineTo(cx + s, y + 26); g.fill(); }
      for (let i = 0; i < 90; i++) { const t = r(), y = h * .1 + t * 175, s = (12 + t * 76) * (r() * 2 - 1) * .85; g.fillStyle = ['#ffd98a', '#ff6a4d', '#8fd0ff', '#ffd98a', '#9cf08a'][i % 5]; g.beginPath(); g.arc(cx + s, y, 2.3, 0, 7); g.fill(); }
      g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(cx, h * .06, 6, 0, 7); g.fill();
    }
    const cw = w * (big ? .09 : .2);
    for (const x0 of [0, w - cw]) for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? 'rgba(255,214,150,.85)' : 'rgba(205,140,80,.85)'; g.fillRect(x0 + i * cw / 5, 0, cw / 5 + 1, h); }
    g.fillStyle = '#f1efe9'; const f = big ? 7 : 8;
    g.fillRect(0, 0, w, f); g.fillRect(0, h - f, w, f); g.fillRect(0, 0, f, h); g.fillRect(w - f, 0, f, h);
    if (big) { g.fillRect(w * .23, 0, 9, h); g.fillRect(w * .77, 0, 9, h); g.fillRect(w * .115, 0, 4, h * .5); g.fillRect(w * .885, 0, 4, h * .5); g.fillRect(0, h * .5, w * .23, 5); g.fillRect(w * .77, h * .5, w * .23, 5); g.fillRect(0, h * .25, w * .23, 3); g.fillRect(w * .77, h * .25, w * .23, 3); }
    else { g.fillRect(0, h * .5 - 4, w, 8); g.fillRect(w / 2 - 2, 0, 4, h * .5); g.fillRect(0, h * .25, w, 3); }
  });
}
