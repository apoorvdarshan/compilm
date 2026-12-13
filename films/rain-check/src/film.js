// The film: builds everything once, then draws any frame from its number alone.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as ST from './story.js';
import { World, SIGN, LAMP, STREET_Z } from './world.js';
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
      c *= 1. - .55 * smoothstep(.35, 1.05, length(q));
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
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.85;
    const gl = r.getContext(); const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'webgl';
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(34, this.w / this.h, 0.03, 900);
    this.world = new World(this.scene);
    this.ground = new Ground(this.scene, this.w, this.h);
    this.rain = new Rain(this.scene);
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
    const ambient = new THREE.Color().setRGB(...sky.zenith).multiplyScalar(0.8).add(new THREE.Color().setRGB(...sky.horizon).multiplyScalar(0.08 + 0.6 * sky.day)).addScalar(flash * 0.8);
    const lights = [
      { pos: new THREE.Vector3(LAMP.x, LAMP.y, LAMP.z), col: new THREE.Color(1, 0.82, 0.58).multiplyScalar(7 * pw) },
      { pos: SIGN.clone().add(new THREE.Vector3(0, 0, -0.4)), col: new THREE.Color(1, 0.18, 0.55).multiplyScalar(5 * nv) },
      { pos: new THREE.Vector3(0.9, 1.4, STREET_Z - 0.8), col: new THREE.Color(1, 0.7, 0.4).multiplyScalar(5 * pw) },
      { pos: new THREE.Vector3(0, 30, 10), col: new THREE.Color().setRGB(...sky.horizon).multiplyScalar(500 * sky.day) },
    ];
    // the taxi: passes left to right just beyond the puddle, headlights low across the water
    const [a, b] = ST.TAXI; const k = ST.inv(a, b, t);
    const on = t > a && t < b ? Math.sin(Math.PI * k) ** 0.5 : 0;
    const spot = { pos: new THREE.Vector3(-6 + 12 * k, 0.65, 3.2), dir: new THREE.Vector3(0.35, -0.12, -1).normalize(), col: new THREE.Color(1, 0.95, 0.85).multiplyScalar(6 * on) };
    return { t, sky, power: pw, flash, neon: nv, rain: ST.rain(t), windows: ST.windows(t), puddle: ST.puddle(t), wet: ST.wet(t), ambient, lights, spot, splashes: [] };
  }

  async renderFrame(f) {
    const t = (f - 1) / ST.FPS;
    const s = this.state(t);
    const c = ST.camera(t);
    this.cam.position.set(...c.pos); this.cam.lookAt(...c.look); this.cam.fov = c.fov; this.cam.updateProjectionMatrix();
    this.world.update(s); this.ground.update(s);
    this.rain.update(s, new THREE.Color(0.55, 0.5, 0.6).multiplyScalar(0.5 + s.power * 0.6 + s.flash * 2 + s.sky.day));
    this.finish.uniforms.frame.value = f;
    this.finish.uniforms.fade.value = ST.smooth(0, 1.2, t) * (1 - ST.smooth(72.5, 73.5, t) * 0);
    this.composer.render();
  }
}
