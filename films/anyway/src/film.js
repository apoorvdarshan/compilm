// The film: builds every module once, then draws any frame from its number alone.
// Modules are loaded one by one and isolated: a module that fails to load or throws is reported and skipped,
// so the film always renders. Each module owns its own file (see CONTRACT.md).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import * as ST from './story.js';
import { PlaceholderApe, PlaceholderLizard } from './chars/placeholders.js';

// [name, path, { opt }]: opt-in modules are left out of the full film unless named in ?with= (or a test's modules list)
const OPT = { opt: true };
export const MODULES = [
  ['sky', './env/sky.js'], ['far', './env/far.js', OPT], ['haze', './env/haze.js', OPT], ['air', './env/air.js', OPT], ['sea', './env/sea.js'], ['shore', './env/shore.js'], ['city', './env/city.js'], ['street', './env/street.js'], ['life', './env/life.js'], ['gags', './env/gags.js', OPT],
  ['ape', './chars/ape.js'], ['lizard', './chars/lizard.js'],
  ['meteor', './fx/meteor.js'], ['aura', './fx/aura.js'], ['lightning', './fx/lightning.js'], ['debris', './fx/debris.js'], ['crystals', './fx/crystals.js', OPT], ['dust', './fx/dust.js'], ['splash', './fx/splash.js'], ['hit', './fx/hit.js', OPT], ['sparkles', './fx/sparkles.js', OPT],
  ['cam', './cam/shots.js'],
  ['rays', './look/rays.js', OPT], ['post', './look/post.js'], ['anime2d', './fx/anime2d.js'], ['hud', './hud/text.js'],
];
// alternative takes built in parallel; loaded only when asked for (?pick=ape:ape_b, a test's modules list, ?only=),
// and then they stand in for their base module everywhere (ctx.get('ape') returns ape_b)
export const ALTS = [
  ['sky_b', './env/sky_b.js'], ['sky_c', './env/sky_c.js'], ['sea_b', './env/sea_b.js'], ['shore_b', './env/shore_b.js'], ['city_b', './env/city_b.js'],
  ['street_b', './env/street_b.js'], ['street_c', './env/street_c.js'],
  ['ape_b', './chars/ape_b.js'], ['ape_c', './chars/ape_c.js'], ['ape_d', './chars/ape_d.js'],
  ['lizard_b', './chars/lizard_b.js'], ['lizard_c', './chars/lizard_c.js'], ['lizard_d', './chars/lizard_d.js'],
  ['meteor_b', './fx/meteor_b.js'], ['aura_b', './fx/aura_b.js'], ['aura_c', './fx/aura_c.js'], ['lightning_b', './fx/lightning_b.js'],
  ['debris_b', './fx/debris_b.js'], ['dust_b', './fx/dust_b.js'], ['splash_b', './fx/splash_b.js'],
  ['cam_b', './cam/shots_b.js'], ['cam_c', './cam/shots_c.js'],
  ['post_b', './look/post_b.js'], ['post_c', './look/post_c.js'], ['anime2d_b', './fx/anime2d_b.js'], ['hud_b', './hud/text_b.js'],
];const baseOf = (n) => n.split('_')[0];
const FallbackGrade = {
  uniforms: { tDiffuse: { value: null }, exposure: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float exposure; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
    vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * exposure; gl_FragColor = vec4(srgb(aces(c)), 1.); }`,
};
const Accum = {
  uniforms: { tDiffuse: { value: null }, weight: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float weight; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb * weight, 1.); }`,
};

// camera framing used until cam/shots.js exists (or when it fails)
function fallbackCamera(t, S) {
  const u = S.shotU;
  const C = {
    A: { pos: [-10, 1.7, 290 - 10 * u], look: [-2, 12 + 34 * u, 30], fov: 62 },
    B: { pos: [7, 47, 64], look: [0, 51, 30], fov: 34 },
    C1: { pos: [-40, 6, 150], look: [0, 32, 30], fov: 52 },
    C2: { pos: [22 * Math.cos(u * 0.8), 28, 30 + 46 * Math.cos(u * 0.6) + 20], look: [0, 50, 30], fov: 42 },
    C3: { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },
    D: { pos: [96, 30, 145], look: [62, 44, 70], fov: 40 },
    E: { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 },
    F: { pos: [78, 54, 112], look: [62, 57, 70], fov: 30 },
    G: { pos: [-200, 30, 260], look: [60, 34, -300], fov: 50 },
  }[S.shot];
  return { ...C, roll: 0, shadow: { center: C.look, radius: 160 } };
}

export class Film {
  constructor(canvas, w, h, opts = {}) { this.canvas = canvas; this.w = w; this.h = h; this.opts = opts; this.ready = false; this.status = {}; this.mods = {}; this.order = []; }

  async init() {
    const t0 = performance.now();
    await new FontFace('JetBrains Mono', 'url(./assets/fonts/JetBrainsMono-Bold.woff2)', { weight: '700' }).load().then((f) => document.fonts.add(f)).catch(() => {});
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', reversedDepthBuffer: true });
    r.setPixelRatio(1); r.setSize(this.w, this.h, false);
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;      // post outputs display-ready (sRGB) values
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const gl = r.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'webgl';
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(50, this.w / this.h, 0.1, 30000);
    this.scene.add(this.cam);
    const L = ST.light(0);
    this.scene.fog = new THREE.FogExp2(L.fogColor, L.fogDensity);
    this.hemi = new THREE.HemisphereLight(L.skyColor, L.groundColor, L.hemiIntensity); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(L.sunColor, L.sunIntensity); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);
    this.flashLight = new THREE.PointLight(0xffffff, 0, 0, 1.6); this.scene.add(this.flashLight);

    // the shared context every module receives
    const texCache = new Map();
    const loadTex = (p, srgb) => new Promise((res, rej) => new THREE.TextureLoader().load(p, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej));
    this.ctx = {
      THREE, film: this, scene: this.scene, renderer: r, camera: this.cam, W: this.w, H: this.h, ST, T: ST.T, LAYOUT: ST.LAYOUT,
      get: (name) => this.mods[name] ?? this.placeholder(name),
      // Poly Haven CC0 surfaces downloaded to assets/tex/<id>/{diff,nor,rough}.jpg
      tex: (id) => { if (!texCache.has(id)) texCache.set(id, Promise.all([loadTex(`./assets/tex/${id}/diff.jpg`, true), loadTex(`./assets/tex/${id}/nor.jpg`), loadTex(`./assets/tex/${id}/rough.jpg`)]).then(([diff, nor, rough]) => ({ diff, nor, rough }))); return texCache.get(id); },
      image: (p, srgb = true) => loadTex(p, srgb),
      hdr: (name) => new HDRLoader().loadAsync(`./assets/hdri/${name}.hdr`),
    };

    // which modules: the whole film (opt-in ones only if named in ?with=), a test scene (tests/<name>.js), or ?only=a,b;
    // ?pick=ape:ape_b swaps in an alternative take, which then stands in for its base everywhere
    const list = (v) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    let want = MODULES.filter((m) => !m[2]?.opt || list(this.opts.with).includes(m[0])).map((m) => m[0]);
    if (this.opts.test) {
      this.test = await import(`../tests/${this.opts.test}.js`);
      want = this.test.modules ?? [];
    }
    if (this.opts.only) want = list(this.opts.only);
    for (const p of list(this.opts.pick)) { const [b, a] = p.split(':'); if (!a) continue; want = want.filter((w) => baseOf(w) !== b); want.push(a); }
    for (const [slot, slotPath] of MODULES) {
      const name = want.find((w) => w !== slot && baseOf(w) === slot) ?? slot;
      const path = name === slot ? slotPath : ALTS.find((a) => a[0] === name)?.[1];
      const key = name === slot ? slot : `${slot}=${name}`;
      if (!want.includes(name) || !path) { this.status[key] = 'off'; continue; }
      let inst = null;
      try {
        const mod = await import(path);
        const Cls = mod.default;
        inst = new Cls(this.ctx);
        if (inst.init) await inst.init();
        this.mods[name] = inst; if (name !== slot) this.mods[slot] = inst;
        this.order.push(name); this.status[key] = 'ok';
      } catch (e) {
        if (inst?.root) inst.root.removeFromParent();
        this.status[key] = 'FAILED';
        const msg = String(e && (e.stack || e.message) || e);
        if (/Failed to fetch dynamically imported module|404|not found/i.test(msg)) this.status[key] = 'missing';
        else console.log(`[film] module ${name} failed: ${msg.slice(0, 1500)}`);
      }
    }    // stand-ins for characters that aren't there, so effects that need them still work
    for (const n of ['ape', 'lizard']) if (!this.mods[n] && (this.opts.test ? (this.test.placeholders ?? []).includes(n) : true)) this.placeholder(n);
    if (this.test?.setup) await this.test.setup(this);

    // environment light: from the sky module if it has one, else a soft gradient
    const pmrem = new THREE.PMREMGenerator(r);
    if (this.mods.sky?.envMap) this.scene.environment = this.mods.sky.envMap;
    else {
      const env = new THREE.Scene();
      const g = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: L.skyColor }, b: { value: L.fogColor }, c: { value: L.groundColor } },
        vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform vec3 a, b, c; varying vec3 d; void main(){ float y = normalize(d).y; gl_FragColor = vec4(y > 0. ? mix(b, a, pow(y, .6)) : c * .6, 1.); }' }));
      env.add(g); this.scene.environment = pmrem.fromScene(env, 0.02).texture;
      if (!this.mods.sky) this.scene.background = new THREE.Color().copy(L.fogColor).multiplyScalar(0.9);
    }
    this.scene.environmentIntensity = 0.6;

    // post: HDR -> (look/post) -> display-space effects (anime2d) -> text (hud). Fallback grade if look/post is missing.
    const rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.renderToScreen = false;
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    (this.mods.rays?.passes ?? []).forEach((p) => this.composer.addPass(p));
    const postPasses = this.mods.post?.passes;
    if (postPasses?.length) postPasses.forEach((p) => this.composer.addPass(p));
    else { this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.35, 0.5, 1.0)); this.composer.addPass(new ShaderPass(FallbackGrade)); }
    for (const n of ['anime2d', 'hud']) (this.mods[n]?.passes ?? []).forEach((p) => this.composer.addPass(p));
    // accumulation for motion blur, then the canvas
    this.accRT = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, depthBuffer: false });
    const mk = (additive) => new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(Accum.uniforms), vertexShader: Accum.vertexShader, fragmentShader: Accum.fragmentShader, depthTest: false, depthWrite: false, transparent: additive, blending: additive ? THREE.AdditiveBlending : THREE.NoBlending });
    this.accQuad = new FullScreenQuad(mk(true)); this.showQuad = new FullScreenQuad(mk(false));
    this.buildSeconds = ((performance.now() - t0) / 1000).toFixed(1);
    console.log('[film] modules ' + Object.entries(this.status).map(([k, v]) => `${k}:${v}`).join(' '));
    this.ready = true;
  }

  placeholder(name) {
    if (this.mods[name]) return this.mods[name];
    if (name !== 'ape' && name !== 'lizard') return null;
    this._ph = this._ph ?? {};
    if (!this._ph[name]) { this._ph[name] = name === 'ape' ? new PlaceholderApe(this.ctx) : new PlaceholderLizard(this.ctx); this.order.push(`_${name}`); }
    return this._ph[name];
  }

  update(t) {
    const S = ST.state(t);
    this.S = S;
    const L = S.light;
    // camera: test scene > cam module > fallback
    let c = null;
    try { c = this.test?.camera ? this.test.camera(t, S, this) : this.mods.cam ? this.mods.cam.camera(t, S) : null; } catch (e) { console.log('[film] camera failed: ' + e.message); }
    c = c ?? fallbackCamera(t, S);
    this.cam.position.set(...c.pos); this.cam.up.set(0, 1, 0); this.cam.lookAt(...c.look);
    if (c.roll) this.cam.rotateZ(c.roll);
    this.cam.fov = c.fov; this.cam.near = c.near ?? 0.1; this.cam.far = c.far ?? 30000; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    // light
    const sh = c.shadow ?? { center: c.look, radius: 160 };
    this.sun.color.copy(L.sunColor); this.sun.intensity = L.sunIntensity;
    this.sun.target.position.set(...sh.center); this.sun.position.copy(this.sun.target.position).addScaledVector(L.sunDir, 1500);
    const sc = this.sun.shadow.camera; sc.left = -sh.radius; sc.right = sh.radius; sc.top = sh.radius; sc.bottom = -sh.radius; sc.near = 100; sc.far = 3500; sc.updateProjectionMatrix();
    this.hemi.color.copy(L.skyColor); this.hemi.groundColor.copy(L.groundColor); this.hemi.intensity = L.hemiIntensity;
    this.scene.fog.color.copy(L.fogColor); this.scene.fog.density = L.fogDensity;
    const fc = S.flashColor; this.flashLight.color.setRGB(fc[0], fc[1], fc[2]); this.flashLight.intensity = 0;
    // visibility per shot, then every module
    const shot = ST.shotAt(t);
    for (const n of this.order) {
      const m = n.startsWith('_') ? this._ph[n.slice(1)] : this.mods[n];
      if (!m) continue;
      if (m.root) m.root.visible = !shot.hide.includes(n.startsWith('_') ? n.slice(1) : baseOf(n));
      try { m.update?.(t, S); } catch (e) { if (!this._warned?.[n]) { this._warned = { ...(this._warned ?? {}), [n]: 1 }; console.log(`[film] ${n}.update failed: ${String(e.stack || e).slice(0, 800)}`); } }
    }
    try { this.test?.update?.(t, S, this); } catch (e) { console.log('[test] update failed: ' + e.message); }
    return S;
  }

  /** Draw frame f (1 is the first) as the blend of `samples` sub-frames spread over a 180° shutter (never across a cut). */
  async renderFrame(f, samples = 1) {
    const r = this.renderer, N = Math.max(1, samples | 0);
    const tc = (f - 1) / ST.FPS, shot = ST.shotAt(tc), lo = shot.t0, hi = shot.t1 - 1e-4;
    r.setRenderTarget(this.accRT); r.setClearColor(0x000000, 1); r.clear();
    for (let i = 0; i < N; i++) {
      const t = Math.min(hi, Math.max(lo, tc + (N > 1 ? ((i + 0.5) / N - 0.5) * 0.5 / ST.FPS : 0)));
      this.update(Math.max(0, t));
      this.composer.render();
      const au = this.accQuad.material.uniforms; au.tDiffuse.value = this.composer.readBuffer.texture; au.weight.value = 1 / N;
      const ac = r.autoClear; r.autoClear = false;                     // accumulate: don't clear between sub-frames
      r.setRenderTarget(this.accRT); this.accQuad.render(r);
      r.autoClear = ac;
    }
    const su = this.showQuad.material.uniforms; su.tDiffuse.value = this.accRT.texture; su.weight.value = 1;
    r.setRenderTarget(null); this.showQuad.render(r);
  }
}