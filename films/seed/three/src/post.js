// After the scene is drawn: several sub-frames are blended into one (motion blur, soft focus and smooth edges all come
// from that), ink lines are found from the shapes, then bloom, the colour grade, a vignette, grain and the title.
import * as THREE from 'three';
import { NOISE } from './glsl.js';

const VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const quad = new THREE.PlaneGeometry(2, 2);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const pass = (fs, uniforms, extra = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra }); m.toneMapped = false; return new THREE.Mesh(quad, m); };
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true };

export class Post {
  constructor(renderer, w, h) {
    this.r = renderer; this.w = w; this.h = h;
    const rt = (W, H, type = THREE.HalfFloatType, depth = false) => {
      const t = new THREE.WebGLRenderTarget(W, H, { type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: depth, stencilBuffer: false });
      t.texture.generateMipmaps = false; return t;
    };
    this.scene = rt(w, h, THREE.HalfFloatType, true);
    this.accum = rt(w, h, THREE.FloatType);
    this.gbuf = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h) });
    this.lines = rt(w, h, THREE.HalfFloatType);
    this.levels = [];
    let W = w, H = h;
    for (let i = 0; i < 6; i++) { W = Math.max(2, Math.floor(W / 2)); H = Math.max(2, Math.floor(H / 2)); this.levels.push({ a: rt(W, H), b: rt(W, H) }); }
    this.add = pass(`varying vec2 vUv; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb * k, 1.); }`, { t: { value: null }, k: { value: 1 } }, ADD);
    // Ink: a line wherever the depth breaks, the surface turns sharply, or one part meets another. Lines thin out and
    // fade with distance, and where the lens is out of focus.
    this.edge = pass(`${NOISE}
      varying vec2 vUv; uniform sampler2D tG, tD; uniform vec2 px; uniform float uNear, uK, uFocus, uBlur, uFog, uScale;
      float rawD(vec2 uv){ return texture2D(tD, uv).r; }
      float linD(float r){ return uNear / max(1. - r, 1e-7); }
      void main(){
        float r0 = rawD(vUv);
        if (r0 >= .9999999) { gl_FragColor = vec4(0.); return; }
        float z0 = linD(r0);
        vec4 g0 = texture2D(tG, vUv); vec3 n0 = g0.xyz * 2. - 1.;
        float wob = (vnoise(vUv / px * .05) - .5) * .5;
        float wpx = (mix(1.5, .75, sat(z0 / 90.)) + wob * .35) * uScale;
        float eD = 0., eN = 0., eI = 0.;
        for (int i = 0; i < 4; i++) {
          vec2 o = (i == 0 ? vec2(1., 0.) : i == 1 ? vec2(0., 1.) : i == 2 ? vec2(.7, .7) : vec2(.7, -.7)) * px * wpx;
          float ra = rawD(vUv + o), rb = rawD(vUv - o);
          float lap = abs(ra + rb - 2. * r0) * z0 * z0 / uNear / z0;                  // a break in depth, relative to distance
          eD = max(eD, smoothstep(.02, .05, lap));
          vec4 ga = texture2D(tG, vUv + o), gb = texture2D(tG, vUv - o);
          float nd = min(dot(n0, ga.xyz * 2. - 1.), dot(n0, gb.xyz * 2. - 1.));
          float near = step(abs(linD(ra) - z0) + abs(linD(rb) - z0), z0 * .06);       // only a fold if the surface is continuous
          eN = max(eN, smoothstep(.55, .2, nd) * near);
          eI = max(eI, step(.006, max(abs(ga.a - g0.a), abs(gb.a - g0.a))) * near);
        }
        float line = max(eD, max(eN * .75, eI * .8));
        line *= exp(-z0 * uFog * 1.6) * mix(1., .35, sat(z0 / 260.));                // far lines sink into the haze
        float coc = abs(z0 - uFocus) / max(z0, 1e-3) * uBlur;                         // out of focus: softer
        line *= 1. - smoothstep(2.5, 11., coc);
        gl_FragColor = vec4(line * uK);
      }`, { tG: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, uNear: { value: 0.05 }, uK: { value: 1 }, uFocus: { value: 10 }, uBlur: { value: 0 }, uFog: { value: 0.004 }, uScale: { value: h / 818 } }, ADD);
    this.bright = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i % 2) - .5, float(i / 2) - .5) * px * 2.; c += texture2D(t, vUv + o).rgb; } c *= .25;
        float l = max(c.r, max(c.g, c.b)); float k = smoothstep(.8, 2., l); gl_FragColor = vec4(min(c, vec3(12.)) * k, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.down = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; c += texture2D(t, vUv + px * vec2(-1., -1.)).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb + texture2D(t, vUv + px * vec2(-1., 1.)).rgb + texture2D(t, vUv + px * vec2(1., 1.)).rgb;
        gl_FragColor = vec4(c / 8., 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.up = pass(`varying vec2 vUv; uniform sampler2D t, hi; uniform vec2 px; uniform float k;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; c += 2. * (texture2D(t, vUv + px * vec2(1., 0.)).rgb + texture2D(t, vUv - px * vec2(1., 0.)).rgb + texture2D(t, vUv + px * vec2(0., 1.)).rgb + texture2D(t, vUv - px * vec2(0., 1.)).rgb);
        c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb + texture2D(t, vUv + px * vec2(-1., 1.)).rgb;
        gl_FragColor = vec4(c / 16. * k + texture2D(hi, vUv).rgb, 1.); }`, { t: { value: null }, hi: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.final = pass(`${NOISE}
      varying vec2 vUv; uniform sampler2D tScene, tBloom, tLines, tTitle; uniform vec2 uRes; uniform vec3 uTint, uInk;
      uniform float uExposure, uSat, uBloom, uFade, uTitle, uFrame, uVignette, uGrain, uInkK, uContrast;
      vec3 film(vec3 x){ x = max(x, 0.); return (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); }
      vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb;
        c += texture2D(tBloom, vUv).rgb * uBloom;
        c *= uExposure * uTint;
        c = film(c);
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, uSat);
        c = mix(c, c * c * (3. - 2. * c), uContrast);                             // contrast, by the look of the shot
        float ink = sat(texture2D(tLines, vUv).r) * uInkK;
        c = mix(c, c * uInk, ink);                                                // ink: a darker, cooler version of what is under it
        vec2 q = vUv - .5; q.x *= .82;
        c *= mix(1. - uVignette, 1., smoothstep(.78, .22, length(q)));
        c += (hash21(vUv * uRes + uFrame * 13.7) - .5) * uGrain * (1. - .6 * l);
        c *= uFade;
        vec4 tt = texture2D(tTitle, vUv);
        c = mix(c, tt.rgb, tt.a * uTitle);
        gl_FragColor = vec4(srgb(c), 1.);
      }`, { tScene: { value: null }, tBloom: { value: null }, tLines: { value: null }, tTitle: { value: null }, uRes: { value: new THREE.Vector2(w, h) }, uTint: { value: new THREE.Vector3(1, 1, 1) },
      uInk: { value: new THREE.Vector3(0.2, 0.17, 0.27) }, uExposure: { value: 1 }, uSat: { value: 1 }, uBloom: { value: 0.6 }, uFade: { value: 1 }, uTitle: { value: 0 }, uFrame: { value: 0 },
      uVignette: { value: 0.3 }, uGrain: { value: 0.02 }, uInkK: { value: 0.85 }, uContrast: { value: 0.25 } });
  }

  draw(mesh, target) { this.r.setRenderTarget(target); this.r.render(mesh, cam); }

  beginFrame() {
    this.r.setClearColor(0x000000, 1);
    this.r.setRenderTarget(this.accum); this.r.clear(true, false, false);
    this.r.setRenderTarget(this.lines); this.r.clear(true, false, false);
  }

  /** Add the scene just drawn (in this.scene) to the frame being built, with weight k. */
  accumulate(k) { this.add.material.uniforms.t.value = this.scene.texture; this.add.material.uniforms.k.value = k; this.draw(this.add, this.accum); }

  /** Find the ink lines in the shapes just drawn (in this.gbuf) and add them, with weight k. */
  accumulateLines(k, o) {
    const u = this.edge.material.uniforms;
    u.tG.value = this.gbuf.texture; u.tD.value = this.gbuf.depthTexture; u.uK.value = k; u.uNear.value = o.near; u.uFocus.value = o.focus; u.uBlur.value = o.blur; u.uFog.value = o.fog;
    this.draw(this.edge, this.lines);
  }

  finish(opts) {
    const L = this.levels;
    this.bright.material.uniforms.t.value = this.accum.texture; this.bright.material.uniforms.px.value.set(1 / this.w, 1 / this.h);
    this.draw(this.bright, L[0].a);
    for (let i = 1; i < L.length; i++) { const u = this.down.material.uniforms; u.t.value = L[i - 1].a.texture; u.px.value.set(1 / L[i - 1].a.width, 1 / L[i - 1].a.height); this.draw(this.down, L[i].a); }
    let src = L[L.length - 1].a;
    for (let i = L.length - 2; i >= 0; i--) { const u = this.up.material.uniforms; u.t.value = src.texture; u.hi.value = L[i].a.texture; u.px.value.set(1 / src.width, 1 / src.height); u.k.value = 1.0; this.draw(this.up, L[i].b); src = L[i].b; }
    const f = this.final.material.uniforms;
    f.tScene.value = this.accum.texture; f.tBloom.value = src.texture; f.tLines.value = this.lines.texture; f.tTitle.value = opts.title ?? null;
    f.uExposure.value = opts.exposure; f.uSat.value = opts.sat; f.uBloom.value = opts.bloom * 0.22; f.uFade.value = opts.fade; f.uTitle.value = opts.titleMix ?? 0; f.uFrame.value = opts.frame;
    f.uTint.value.copy(opts.tint); f.uInkK.value = opts.ink ?? 0.85; f.uContrast.value = opts.contrast ?? 0.25;
    this.draw(this.final, null);
  }
}