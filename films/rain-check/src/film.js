// The film: builds the street once, then draws any frame from its number alone.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import * as ST from './story.js';
import { World, LAMPS, ROAD } from './world.js';
import { Road } from './road.js';
import { Rain } from './rain.js';

// the camera's film: lens distortion and fringing, a soft highlight shoulder, colour grade, vignette, grain
const FilmLook = {
  uniforms: { tDiffuse: { value: null }, frame: { value: 0 }, fade: { value: 1 }, exposure: { value: 1 }, sat: { value: 1.1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float frame, fade, exposure, sat; varying vec2 vUv;
    float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    vec3 shoulder(vec3 x){ x = max(x - .004, 0.); float y = dot(x, vec3(.24, .68, .08)); x = mix(x, vec3(y), .09 * smoothstep(1., 4., y));
      return clamp((x * (2.46 * x + .04)) / (x * (2.43 * x + .76) + .147), 0., 1.); }
    vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
    void main(){
      vec2 lens = vUv * 2. - 1.; float r2 = dot(lens, lens);
      vec2 uv = .5 + .5 * lens * (.975 + .02 * r2);
      vec2 ca = lens * r2 * .0005;
      vec3 c = vec3(texture2D(tDiffuse, uv + ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - ca).b);
      c = shoulder(c * exposure);
      float l = dot(c, vec3(.23, .69, .08));
      c = mix(vec3(l), c, sat);
      c *= mix(vec3(.93, .98, 1.08), vec3(1.04, 1., .95), smoothstep(.05, .6, l));
      c += vec3(.002, .006, .014) * (1. - smoothstep(0., .3, l));
      c *= 1. - .3 * r2;
      c = srgb(c) * fade;
      c += (h(gl_FragCoord.xy + fract(frame * .618) * 243.) - .5) * (.03 - .015 * l);
      gl_FragColor = vec4(c, 1.);
    }`,
};

export class Film {
  constructor(canvas, w, h) { this.canvas = canvas; this.w = w; this.h = h; this.ready = false; }

  async init() {
    const t0 = performance.now();
    await new FontFace('JetBrains Mono', 'url(./assets/JetBrainsMono-Bold.woff2)', { weight: '700' }).load().then((f) => document.fonts.add(f));
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(this.w, this.h, false);
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const gl = r.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'webgl';
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(50, this.w / this.h, 0.03, 900);

    // photo surfaces and skies (Poly Haven, CC0)
    const load = (p, srgb) => new Promise((res, rej) => new THREE.TextureLoader().load(p, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej));
    const set = async (id) => { const [diff, nor, rough] = await Promise.all([load(`./assets/tex/${id}/diff.jpg`, true), load(`./assets/tex/${id}/nor.jpg`), load(`./assets/tex/${id}/rough.jpg`)]); return { diff, nor, rough }; };
    const TEX = {};
    await Promise.all(['asphalt_02', 'beige_wall_001', 'concrete_wall_008', 'concrete_pavement_02', 'brick_wall_001', 'corrugated_iron', 'concrete_floor_worn_001', 'rusty_metal_04', 'plastered_wall_04', 'painted_metal_shutter'].map(async (id) => { TEX[id] = await set(id); }));
    console.log('[film] textures ' + ((performance.now() - t0) / 1000).toFixed(1));
    const hdr = async (n) => { const t = await new HDRLoader().loadAsync(`./assets/hdri/${n}.hdr`); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
    const [dusk, night, dawn] = await Promise.all(['sky_dusk', 'sky_night', 'sky_dawn'].map(hdr));
    console.log('[film] skies ' + ((performance.now() - t0) / 1000).toFixed(1));

    this.world = new World(this.scene, TEX);
    console.log('[film] world ' + ((performance.now() - t0) / 1000).toFixed(1));
    Object.assign(this.world.skyMat.uniforms, {});
    const su = this.world.skyMat.uniforms; su.dusk.value = dusk; su.night.value = night; su.dawn.value = dawn;
    // find each sky's sun and turn the sky so it sets / rises at the far end of the street
    this.suns = [dusk, night, dawn].map((t) => this.findSun(t));
    console.log('[film] suns ' + ((performance.now() - t0) / 1000).toFixed(1));
    const target = Math.atan2(1, 0.22) / (2 * Math.PI) + 0.5;
    su.rot.value.set(this.suns[0].u - target, 0, this.suns[2].u - target);
    this.road = new Road(this.scene, this.w, this.h, TEX);
    this.rainScene = new THREE.Scene(); this.rain = new Rain(this.rainScene);

    // lights: the sun, the street lamps (with shadows), every shop, sign and lantern, a little sky fill
    this.scene.fog = new THREE.FogExp2(0x000000, 0.012);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x202020, 0); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 0); this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 300 }); this.sun.shadow.bias = -0.0002; this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    this.lampLights = LAMPS.map((L) => { const l = new THREE.SpotLight(0xffe2b8, 0, 26, 1.05, 0.65, 2); l.position.copy(L).add(new THREE.Vector3(0, -0.06, 0)); l.target.position.set(L.x * 0.4, 0, L.z + 0.5); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.02; this.scene.add(l, l.target); return l; });
    this.points = this.world.lights.map((d) => { const l = new THREE.PointLight(d.color, 0, d.range ?? 9, 2); l.position.copy(d.pos); l.userData = d; this.scene.add(l); return l; });
    this.flashLight = new THREE.DirectionalLight(0xc8d8ff, 0); this.flashLight.position.set(-10, 40, 30); this.scene.add(this.flashLight);

    // the street reflects itself: capture it into a cube each frame and use it as the environment
    this.cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    this.cubeCam = new THREE.CubeCamera(0.1, 500, this.cubeRT); this.cubeCam.position.set(0, 2.2, 14); this.cubeCam.isCubeCamera = true;
    this.cubeCam.children.forEach((c) => { c.userData.noRefl = true; });
    this.pmrem = new THREE.PMREMGenerator(r); this.envRT = null;

    const rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.gtao = new GTAOPass(this.scene, this.cam, this.w, this.h);
    this.gtao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.5, thickness: 1.5, scale: 1.4, samples: 16 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 8, rings: 2, samples: 16 });
    this.composer.addPass(this.gtao);
    const rp = new RenderPass(this.rainScene, this.cam); rp.clear = false; rp.clearDepth = true; this.composer.addPass(rp);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.w, this.h), 0.35, 0.6, 1.6); this.composer.addPass(this.bloom);
    this.finish = new ShaderPass(FilmLook); this.composer.addPass(this.finish);
    this.buildSeconds = ((performance.now() - t0) / 1000).toFixed(1);
    this.ready = true;
  }

  findSun(tex) {
    const { data, width, height } = tex.image; const half = data instanceof Uint16Array;
    const f = half ? THREE.DataUtils.fromHalfFloat : (x) => x;
    let best = -1, bi = 0;
    for (let y = 0; y < height / 2; y += 2) for (let x = 0; x < width; x += 2) { const i = (y * width + x) * 4; const l = f(data[i]) + f(data[i + 1]) + f(data[i + 2]); if (l > best) { best = l; bi = y * width + x; } }
    const x = bi % width, y = Math.floor(bi / width);
    const u = (x + 0.5) / width, v = 1 - (y + 0.5) / height;
    return { u, el: (v - 0.5) * Math.PI, power: best };
  }

  state(t) {
    const sky = ST.sky(t), pw = ST.power(t), flash = ST.lightning(t), nv = ST.neon(t);
    const wDusk = 1 - ST.smooth(10, 22, t), wDawn = ST.smooth(54, 62, t), wNight = Math.max(0, 1 - wDusk - wDawn);
    return { t, sky, power: pw, flash, neon: nv, rain: ST.rain(t), windows: ST.windows(t), puddle: ST.puddle(t), wet: ST.wet(t), w: [wDusk, wNight, wDawn], splashes: [] };
  }

  async renderFrame(f) {
    const t = (f - 1) / ST.FPS;
    const s = this.state(t);
    const c = ST.camera(t);
    this.cam.position.set(...c.pos); this.cam.lookAt(...c.look); this.cam.fov = c.fov; this.cam.updateProjectionMatrix();
    const su = this.world.skyMat.uniforms;
    su.w.value.set(...s.w);
    su.gain.value = ST.keys([[0, 0.35], [12, 0.12], [22, 0.05], [54, 0.05], [60, 0.15], [66, 0.35]], t);
    su.glow.value.setRGB(0.05, 0.03, 0.025).multiplyScalar(s.power * s.w[1]);
    // the sun: from the dusk sky into night, and again from the dawn sky
    const sun = s.w[0] > s.w[2] ? this.suns[0] : this.suns[2], wsun = Math.max(s.w[0], s.w[2]);
    const az = Math.atan2(1, 0.22), el = Math.max(0.03, sun.el);
    this.sun.position.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(120).add(new THREE.Vector3(0, 0, 25));
    this.sun.target.position.set(0, 0, 25);
    const sunCol = s.w[0] > s.w[2] ? new THREE.Color(1.0, 0.55, 0.3) : new THREE.Color(1.0, 0.72, 0.5);
    this.sun.color.copy(sunCol); this.sun.intensity = 2.2 * wsun * ST.keys([[0, 1], [8, 0.25], [14, 0], [58, 0], [64, 0.5], [72, 1]], t);
    this.hemi.color.setRGB(0.45, 0.5, 0.65); this.hemi.groundColor.setRGB(0.12, 0.1, 0.1); this.hemi.intensity = 0.02 + 1.6 * s.sky.day;
    for (const l of this.lampLights) l.intensity = 30 * s.power;
    for (const l of this.points) { const k = l.userData.kind === 'neon' ? s.neon : s.power; l.intensity = l.userData.power * k * 1.2; }
    this.flashLight.intensity = s.flash * 6;
    this.scene.fog.color.setRGB(...ST.keys([[0, [0.42, 0.3, 0.3]], [12, [0.12, 0.1, 0.16]], [22, [0.045, 0.05, 0.08]], [54, [0.045, 0.05, 0.08]], [62, [0.4, 0.3, 0.35]], [70, [0.62, 0.58, 0.55]]], t));
    this.scene.fog.density = 0.006 + 0.008 * s.rain;
    this.world.update(s); this.road.update(s);
    this.rain.update(s, new THREE.Color(0.6, 0.62, 0.7).multiplyScalar(0.25 + 0.35 * s.power + s.flash * 2 + su.gain.value * 0.4));
    // environment: capture the lit street, prefilter it, light everything with it
    this.scene.environment = null;
    this.cubeCam.update(this.renderer, this.scene);
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromCubemap(this.cubeRT.texture);
    this.scene.environment = this.envRT.texture; this.scene.environmentIntensity = 0.45 + 0.8 * s.sky.day;
    this.finish.uniforms.frame.value = f;
    this.finish.uniforms.exposure.value = ST.keys([[0, 0.8], [14, 1.0], [22, 1.1], [54, 1.1], [62, 0.9], [70, 0.75]], t);
    this.finish.uniforms.fade.value = ST.smooth(0, 1.2, t);
    this.composer.render();
  }
}