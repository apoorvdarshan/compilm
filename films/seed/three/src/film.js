// The film itself: builds everything once, then can draw any frame from its number alone.
import * as THREE from 'three';
import * as ST from './story.js';
import { uni, lookAt, sunDir } from './look.js';
import { buildSky } from './sky.js';
import { buildCity, TREE } from './city.js';
import { CAMS } from './shots.js';
import { buildProps } from './props.js';
import { buildTree } from './tree.js';
import { buildVeg } from './veg.js';
import { buildFx } from './fx.js';
import { buildTitle } from './title.js';
import { Post } from './post.js';
import { clamp, inv, smooth } from './util.js';

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const SHADOW = 4096;

export class Film {
  constructor(canvas, w, h) { this.canvas = canvas; this.w = w; this.h = h; this.ready = false; this.error = null; this.parts = []; }

  async init() {
    const t0 = performance.now();
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(this.w, this.h, false); r.autoClear = false;
    const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, this.w / this.h, 0.05, 9000);
    uni.uTreePos.value.copy(TREE);
    this.sky = buildSky(this.scene);
    this.city = buildCity(this.scene);
    const ft = this.city.fallTower;
    this.ctx = { fallBase: new THREE.Vector3((ft.x0 + ft.x1) / 2, 0, (ft.z0 + ft.z1) / 2) };
    this.props = buildProps(this); this.parts.push(this.props);
    this.tree = buildTree(this); this.parts.push(this.tree);
    this.veg = buildVeg(this); this.parts.push(this.veg);
    this.fx = buildFx(this); this.parts.push(this.fx);
    this.title = await buildTitle(this.w, this.h);
    for (const mod of (this.constructor.modules ?? [])) this.parts.push(await mod(this));
    const smap = () => new THREE.WebGLRenderTarget(SHADOW, SHADOW, { depthBuffer: true, depthTexture: new THREE.DepthTexture(SHADOW, SHADOW) });
    this.shadowRT = smap(); this.shadowRT2 = smap();
    this.shadowCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2400);
    uni.uShadowMap.value = this.shadowRT.depthTexture; uni.uShadowMap2.value = this.shadowRT2.depthTexture; uni.uShadowTexel.value = 1 / SHADOW;
    this.post = new Post(r, this.w, this.h);
    this.meshes = [];
    this.scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine) this.meshes.push(o); });
    this.setTime(0);
    this.buildSeconds = ((performance.now() - t0) / 1000).toFixed(1);
    this.ready = true;
  }

  /** Set every value in the film from film time (seconds). */
  setTime(t) {
    this.t = t;
    const s = ST.season(t);
    uni.uTime.value = t; uni.uYear.value = ST.year(t); uni.uSeason.value = s - Math.floor(s); uni.uSnow.value = ST.snow(t); uni.uWet.value = ST.wet(t);
    uni.uGreen.value = ST.green(t); uni.uGrass.value = ST.grass(t); uni.uDecay.value = ST.decay(t); uni.uCrumble.value = ST.crumble(t); uni.uWind.value = ST.wind(t);
    uni.uGiant.value = ST.giant(t); uni.uFlash.value = ST.flash(t); uni.uYearRate.value = ST.yearRate(t); uni.uRain.value = ST.rain(t);
    const L = this.look = lookAt(t);
    uni.uSunDir.value.copy(sunDir(L.el, L.az)); uni.uSunCol.value.copy(L.sun); uni.uSkyCol.value.copy(L.sky); uni.uGroundCol.value.copy(L.ground);
    uni.uFogCol.value.copy(L.horizon); uni.uFogSun.value.copy(L.fogSun); uni.uFogDensity.value = L.fog; uni.uFogFalloff.value = L.fall; uni.uFogSunPow.value = L.sunPow;
    uni.uZenith.value.copy(L.zenith); uni.uHorizon.value.copy(L.horizon); uni.uShadeCol.value.copy(L.shade); uni.uAirShade.value.copy(L.air); uni.uShaft.value = L.shaft;
    const cl = ST.clouds(t);
    uni.uCloudSh.value = L.cloudsh; uni.uCloudOff.value.set(cl.clock * 46, cl.clock * 19);
    this.sky.update(L, cl);
    const c = this.shot = CAMS[ST.shotAt(t)[0]](t, this.ctx), cam = this.cam;
    for (const p of this.parts) p.update?.(t, this);
    cam.position.copy(c.pos); cam.up.set(0, 1, 0); cam.lookAt(c.tgt);
    cam.fov = 2 * Math.atan((18 / c.lens) * (this.h / this.w)) * 180 / Math.PI;
    cam.near = c.near ?? 0.05;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  /** Nudge the camera for one sub-frame: a fraction of a pixel (smooth edges) and a point on the lens (soft focus). */
  jitter(jx, jy, lx, ly) {
    const cam = this.cam, e = cam.projectionMatrix.elements, F = Math.max(0.01, this.shot.focus);
    e[8] += 2 * jx / this.w - e[0] * lx / F; e[9] += 2 * jy / this.h - e[5] * ly / F;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    cam.position.addScaledVector(right, lx).addScaledVector(up, ly);
    cam.updateMatrixWorld();
  }

  /** Draw the scene with every mesh swapped to one of its twin materials (`which`); meshes without one are hidden. */
  drawWith(which, target, camera) {
    const keep = [];
    for (const o of this.meshes) {
      const d = (which !== 'depth' || o.userData.cast) && o.material.userData[which];
      keep.push([o, o.material, o.visible]);
      if (d) o.material = d; else o.visible = false;
    }
    const r = this.renderer;
    r.setRenderTarget(target); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(this.scene, camera);
    for (const [o, m, v] of keep) { o.material = m; o.visible = v; }
  }

  /** Draw what the sun sees of the square of ground `R` metres either side of `centre`. */
  fitShadow(centre, R, target, matrix) {
    const sc = this.shadowCam, sun = uni.uSunDir.value, texel = 2 * R / SHADOW;
    sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 2400;
    sc.position.copy(centre).addScaledVector(sun, 1200); sc.up.set(0, 1, 0); sc.lookAt(centre); sc.updateMatrixWorld();
    // move it by whole texels only, so shadows do not crawl as the camera moves
    const rx = new THREE.Vector3().setFromMatrixColumn(sc.matrixWorld, 0), ry = new THREE.Vector3().setFromMatrixColumn(sc.matrixWorld, 1);
    const dx = sc.position.dot(rx), dy = sc.position.dot(ry);
    sc.position.addScaledVector(rx, Math.round(dx / texel) * texel - dx).addScaledVector(ry, Math.round(dy / texel) * texel - dy);
    sc.updateProjectionMatrix(); sc.updateMatrixWorld();
    matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse);
    this.drawWith('depth', target, sc);
    return texel;
  }

  /** The sun's shadows: a sharp map round what the shot is about, and a wide one for the rest (and for the beams in the air). */
  renderShadow() {
    const s = this.shot, R1 = s.shadow, R2 = s.shadowFar ?? Math.max(R1 * 5, 220);
    const fwd = new THREE.Vector3().subVectors(s.tgt, s.pos), dist = fwd.length(); fwd.y = 0; fwd.normalize();
    const at = (R, k) => { const c = s.pos.clone().addScaledVector(fwd, Math.min(R * k, dist)); c.y = 0; return c; };
    const c1 = s.shadowAt ? new THREE.Vector3(s.shadowAt.x, 0, s.shadowAt.z) : at(R1, 0.75);
    const t1 = this.fitShadow(c1, R1, this.shadowRT, uni.uShadowMatrix.value);
    const t2 = this.fitShadow(at(R2, 0.55), R2, this.shadowRT2, uni.uShadowMatrix2.value);
    uni.uShadowBias.value = t1 * 2.2; uni.uShadowSoft.value = Math.max(1.3, (0.003 + R1 * 0.0009) / t1); uni.uShadowZ.value = Math.max(t1 * 0.6, 0.002) / 2399;
    uni.uShadowBias2.value = t2 * 2.2; uni.uShadowSoft2.value = Math.max(1.3, (0.012 + R2 * 0.0009) / t2); uni.uShadowZ2.value = Math.max(t2 * 0.6, 0.002) / 2399;
    uni.uShaftMax.value = R2 * 1.4;
  }

  /** Draw frame f (1 is the first) as the blend of `samples` sub-frames spread over the time the shutter is open. */
  async renderFrame(f, samples = 1) {
    const r = this.renderer, t = (f - 1) / ST.FPS, shot = ST.shotAt(t), ask = CAMS[shot[0]](t, this.ctx), S = Math.max(1, Math.round(samples * (samples > 1 ? ask.more ?? 1 : 1)));
    const inkEvery = Math.max(1, Math.floor(S / (ask.ink ?? 8))), inkN = Math.ceil(S / inkEvery);      // the ink lines are found in 8 of the sub-frames, or in as many as a shot with fast things in it asks for
    this.post.beginFrame();
    if (t >= 84.0) {                                   // the title card: nothing of the scene is left to draw
      this.title.draw(t);
      this.post.finish({ exposure: 1, sat: 1, bloom: 0, tint: this.look.tint, ink: 0, contrast: 0, fade: 0, frame: f, title: this.title.tex, titleMix: 1 });
      return;
    }
    for (let i = 0; i < S; i++) {
      this.setTime(clamp(t + (S > 1 ? (this.shot?.shutter ?? 0.5) * (i + 0.5) / S / ST.FPS : 0), shot[1], shot[2] - 1e-4));
      const c = this.shot, f_m = c.lens / 1000, aperture = f_m / c.fstop;
      if (S > 1) {
        const k = i + 1 + (f % 7) * 3, a = 2 * Math.PI * halton(k, 5), rr = Math.sqrt(halton(k, 7));
        this.jitter(halton(k, 2) - 0.5, halton(k, 3) - 0.5, Math.cos(a) * rr * aperture / 2, Math.sin(a) * rr * aperture / 2);
      }
      uni.uJitter.value = f * 7 + i;
      if (i === 0) this.renderShadow();
      r.setRenderTarget(this.post.scene); r.setClearColor(0x000000, 1); r.clear(true, true, false); r.render(this.scene, this.cam);
      this.post.accumulate(1 / S);
      if (i % inkEvery === 0) {
        this.drawWith('gbuf', this.post.gbuf, this.cam);
        this.post.accumulateLines(1 / inkN, { near: this.cam.near, focus: c.focus, blur: aperture * f_m / Math.max(1e-4, c.focus - f_m) / 0.036 * this.w, fog: uni.uFogDensity.value });
      }
    }
    const L = this.look;
    const fade = smooth(inv(0.0, 1.4, t)) * (1 - smooth(inv(83.5, 84.0, t)));
    this.post.finish({ exposure: L.exposure, sat: L.sat, bloom: L.bloom, tint: L.tint, ink: L.ink, contrast: L.contrast, fade, frame: f });
  }
}