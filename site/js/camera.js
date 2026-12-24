// The "camera": the scene is drawn in true light levels, bright bulbs bleed into the air like they do in a lens,
// and the result is exposed, graded and given a little film grain.
import * as T from '../vendor/three.min.js';

const QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export class Film {
  constructor(renderer, phone) {
    this.r = renderer; this.levels = phone ? 5 : 6;
    this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    this.down = Array.from({ length: this.levels }, () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
    const mat = (uniforms, fragmentShader, o) => new T.ShaderMaterial({ uniforms, vertexShader: QUAD, fragmentShader: 'varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx;\n' + fragmentShader, depthTest: false, depthWrite: false, blending: T.NoBlending, ...o });
    const px = () => ({ tA: { value: null }, uPx: { value: new T.Vector2() } });
    // first step also tames single hot pixels, so distant bulbs do not flicker in the glow
    this.first = mat(px(), `vec3 g(vec2 o){ vec3 c = min(texture2D(tA, vUv + o * uPx).rgb, vec3(24.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.6, l); return c / (1. + l * .25); }
      void main(){ gl_FragColor = vec4((g(vec2(-.5)) + g(vec2(.5)) + g(vec2(-.5, .5)) + g(vec2(.5, -.5))) * .25, 1.); }`);
    this.shrink = mat(px(), `void main(){ vec3 c = texture2D(tA, vUv).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.); c += texture2D(tA, vUv + o * uPx).rgb; } gl_FragColor = vec4(c / 8., 1.); }`);
    this.grow = mat({ ...px(), uK: { value: 1 } }, `uniform float uK; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.); c += texture2D(tA, vUv + o * uPx).rgb * 2.; }
      c += texture2D(tA, vUv + vec2(2., 0.) * uPx).rgb + texture2D(tA, vUv - vec2(2., 0.) * uPx).rgb + texture2D(tA, vUv + vec2(0., 2.) * uPx).rgb + texture2D(tA, vUv - vec2(0., 2.) * uPx).rgb; gl_FragColor = vec4(c / 12. * uK, 1.); }`, { blending: T.AdditiveBlending, transparent: true });
    this.out = mat({ ...px(), tB: { value: null }, uBloom: { value: 1 }, uTime: { value: 0 } }, `uniform sampler2D tB; uniform float uBloom, uTime;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){
        vec3 c = texture2D(tA, vUv).rgb + texture2D(tB, vUv).rgb * uBloom;
        vec2 v = vUv - .5; c *= 1. - dot(v, v) * .55;
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, .9);                                            // eyes see less colour at night
        c = mix(c, vec3(l) * vec3(.82, .95, 1.22), .34 * smoothstep(.12, .0, l)); // and what is left in shadow leans cool
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (h(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .022;
      }`);
    this.scene = new T.Scene(); this.eye = new T.PerspectiveCamera();
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.out); this.quad.frustumCulled = false; this.scene.add(this.quad);
    renderer.info.autoReset = false; this.glow = true;
  }
  size(w, h) {
    this.main.setSize(w, h);
    this.down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  pass(mat, from, to, clear = true) {
    mat.uniforms.tA.value = from.texture; mat.uniforms.uPx.value.set(1 / from.width, 1 / from.height);
    this.quad.material = mat; this.r.setRenderTarget(to); this.r.autoClear = clear; this.r.render(this.scene, this.eye); this.r.autoClear = true;
  }
  render(scene, camera, time) {
    const { r, main, down } = this;
    r.info.reset(); r.setRenderTarget(main); r.render(scene, camera);
    if (this.glow) {
      this.pass(this.first, main, down[0]);
      for (let i = 1; i < down.length; i++) this.pass(this.shrink, down[i - 1], down[i]);
      for (let i = down.length - 1; i; i--) { this.grow.uniforms.uK.value = .8; this.pass(this.grow, down[i], down[i - 1], false); }
    }
    this.out.uniforms.tB.value = down[0].texture; this.out.uniforms.uBloom.value = this.glow ? .24 : 0; this.out.uniforms.uTime.value = time;
    this.pass(this.out, main, null);
  }
}

// A small stand-in for the park at night, for shiny things to reflect.
export function reflections(renderer) {
  const s = new T.Scene(), ball = (x, y, z, q, c, k) => { const m = new T.Mesh(new T.SphereGeometry(q, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  s.background = new T.Color(0x0c1426);
  const floor = new T.Mesh(new T.CircleGeometry(40, 24), new T.MeshBasicMaterial({ color: 0x53617c })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.5; s.add(floor);
  for (let i = 0; i < 46; i++) { const a = i * 2.4, y = -1.4 + (i * .37 % 1) * 6; ball(Math.cos(a) * 10, y, Math.sin(a) * 10, .16 + (i % 3) * .07, ['#ffc46b', '#ffd9a0', '#cfe4ff', '#ff5038', '#5cf08a'][i % 5], 26); }
  ball(-10, 8, 6, .8, '#dfe8ff', 12);
  const g = new T.PMREMGenerator(renderer), t = g.fromScene(s, .015).texture; g.dispose(); return t;
}
