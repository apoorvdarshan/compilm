// The film: builds everything once, then draws any frame from its number alone.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import * as ST from './story.js';
import { World, LAMPS, NEON_AT, VENDING } from './world.js';
import { Ground } from './ground.js';
import { Rain } from './rain.js';

const Finish = {
  uniforms: { tDiffuse: { value: null }, frame: { value: 0 }, fade: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float frame, fade; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 q = vUv - .5; q.x *= 1.9;
      float l = dot(c, vec3(.299, .587, .114));
      c = mix(vec3(l), c, 1.3);                                         // rich colour
      c += vec3(-.01, .005, .035) * (1. - smoothstep(0., .4, l));       // cool blue shadows
      c *= mix(vec3(1.), vec3(1.04, 1.0, .95), smoothstep(.5, 1., l));  // warm highlights
      c *= 1. - .35 * smoothstep(.45, 1.1, length(q));
      c += (h(vUv * 1000. + frame) - .5) * .028;
      gl_FragColor = vec4(c * fade, 1.);
    }`,
};

export class Film {
  constructor(canvas, w, h) { this.canvas = canvas; this.w = w; this.h = h; this.ready = false; }

  async init() {
    const t0 = performance.now();
    await new FontFace('JetBrains Mono', 'url(./assets/JetBrainsMono-Bold.woff2)', { weight: '700' }).load().then((f) => document.fonts.add(f));
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(this.w, this.h, false);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const gl = r.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'webgl';
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(46, this.w / this.h, 0.03, 900);
    // photo textures (Poly Haven, CC0): asphalt, walls, pavement
    const load = (p, srgb) => new Promise((res, rej) => new THREE.TextureLoader().load(p, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej));
    const set = async (id) => { const [diff, nor, rough] = await Promise.all([load(`./assets/tex/${id}/diff.jpg`, true), load(`./assets/tex/${id}/nor.jpg`), load(`./assets/tex/${id}/rough.jpg`)]); return { diff, nor, rough }; };
    const TEX = {}; for (const id of ['asphalt_02', 'beige_wall_001', 'concrete_wall_008', 'concrete_pavement_02', 'brick_wall_001']) TEX[id] = await set(id);
    // photo skies (Poly Haven, CC0) light the street's materials: a night street, and a sunrise for the morning
    const pm = new THREE.PMREMGenerator(r);
    const hdr = async (n) => { const t = await new HDRLoader().loadAsync(`./assets/hdri/${n}.hdr`); t.mapping = THREE.EquirectangularReflectionMapping; const e = pm.fromEquirectangular(t).texture; t.dispose(); return e; };
    this.envNight = await hdr('night'); this.envMorning = await hdr('morning');
    this.world = new World(this.scene, TEX);
    this.ground = new Ground(this.scene, this.w, this.h, TEX);
    this.rain = new Rain(this.scene);
    this.scene.fog = new THREE.FogExp2(0x000000, 0.02);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 0); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 30, bottom: -30, near: 1, far: 200 }); this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.points = [...LAMPS.map((L) => [L, 0xffd9a0]), [NEON_AT, 0xff3fae], [VENDING.clone().add(new THREE.Vector3(-0.6, 0.3, 0)), 0xcfe6ff]].map(([p, c]) => {
      const l = new THREE.PointLight(c, 0, 0, 2); l.position.copy(p); this.scene.add(l); return l; });
    const rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.35, 0.45, 1.1);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass(Finish); this.composer.addPass(this.finish);
    this.buildSeconds = ((performance.now() - t0) / 1000).toFixed(1);
    this.ready = true;
  }

  state(t) {
    const sky = ST.sky(t), pw = ST.power(t), flash = ST.lightning(t), nv = ST.neon(t);
    const sn = ST.sun(t);
    const sunDir = new THREE.Vector3(...sn.dir).normalize(), sunCol = new THREE.Color(...sn.col);
    const ambient = new THREE.Color().setRGB(...sky.zenith).multiplyScalar(1.4).add(new THREE.Color().setRGB(...sky.horizon).multiplyScalar(0.35)).addScalar(flash * 0.8);
    const fogCol = new THREE.Color().setRGB(...sky.horizon).multiplyScalar(0.55).lerp(new THREE.Color().setRGB(...sky.zenith), 0.4);
    const lamp = new THREE.Color(1, 0.85, 0.62);
    const lights = [
      ...LAMPS.map((L) => ({ pos: L.clone(), col: lamp.clone().multiplyScalar(18 * pw) })),
      { pos: NEON_AT.clone(), col: new THREE.Color(1, 0.25, 0.68).multiplyScalar(4 * nv) },
      { pos: VENDING.clone().add(new THREE.Vector3(-0.6, 0.3, 0)), col: new THREE.Color(0.8, 0.9, 1).multiplyScalar(1.0 * pw) },
      { pos: sunDir.clone().multiplyScalar(80), col: sunCol.clone().multiplyScalar(6400) },
    ];
    // the taxi: passes left to right just beyond the puddle, headlights low across the water
    const [a, b] = ST.TAXI; const k = ST.inv(a, b, t);
    const on = t > a && t < b ? Math.sin(Math.PI * k) ** 0.5 : 0;
    const spot = { pos: new THREE.Vector3(1.7, 0.7, 30 - 28 * k), dir: new THREE.Vector3(0, -0.08, -1).normalize(), col: new THREE.Color(1, 0.95, 0.85).multiplyScalar(6 * on) };
    return { t, sky, sunDir, sunCol, fogCol, fogDen: 0.012 + 0.008 * ST.rain(t), power: pw, flash, neon: nv, rain: ST.rain(t), windows: ST.windows(t), puddle: ST.puddle(t), wet: ST.wet(t), ambient, lights, spot, splashes: [] };
  }

  async renderFrame(f) {
    const t = (f - 1) / ST.FPS;
    const s = this.state(t);
    const c = ST.camera(t);
    this.cam.position.set(...c.pos); this.cam.lookAt(...c.look); this.cam.fov = c.fov; this.cam.updateProjectionMatrix();
    const morning = s.sky.day > 0.3;
    this.scene.environment = morning ? this.envMorning : this.envNight;
    this.scene.environmentIntensity = morning ? 0.25 + 0.5 * s.sky.day : 0.12 + 0.1 * s.power;
    this.scene.fog.color.copy(s.fogCol); this.scene.fog.density = s.fogDen;
    this.hemi.color.copy(s.ambient).multiplyScalar(1.1 + 1.6 * s.sky.day); this.hemi.groundColor.copy(s.ambient).multiplyScalar(0.3);
    this.sun.position.copy(s.sunDir).multiplyScalar(80).add(new THREE.Vector3(0, 0, 30)); this.sun.target.position.set(0, 0, 30); this.sun.color.copy(s.sunCol); this.sun.intensity = 2.5;
    s.lights.slice(0, 6).forEach((l, i) => { const m = Math.max(l.col.r, l.col.g, l.col.b, 1e-6); this.points[i].color.copy(l.col).multiplyScalar(1 / m); this.points[i].intensity = m * 1.5; });
    this.world.update(s); this.ground.update(s);
    this.rain.update(s, new THREE.Color(0.55, 0.5, 0.6).multiplyScalar(0.3 + s.power * 0.3 + s.flash * 2 + s.sky.day * 0.6));
    this.finish.uniforms.frame.value = f;
    this.finish.uniforms.fade.value = ST.smooth(0, 1.2, t) * (1 - ST.smooth(72.5, 73.5, t) * 0);
    this.composer.render();
  }
}
