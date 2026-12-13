// The ocean: z < -30 out to a ~20 km horizon at LAYOUT.seaLevel, plus the harbour basin (x -700..-200, z up to 40).
//
// Planar reflection: the scene is rendered once per (sub)frame from the mirrored camera into a half-resolution HDR target
// (from the water's onBeforeRender, so every other module has already posed itself for this t). The oblique near plane at
// the water surface is derived for three's reversed depth buffer ([0,1] clip range, near = 1, far = 0) and falls back to
// the classic OpenGL form when reversed depth is unavailable. The reflection camera's projection is locked so the renderer
// cannot rebuild it.
//
// Water shader (all a pure function of t and S): directional deep-water waves + animated noise chop, filtered by pixel
// footprint (the slope variance that can't be resolved becomes roughness), vertically streaked reflections, a Cox–Munk sun
// glitter path with sparkles near the camera, depth colour (turquoise shallows → teal → deep blue-violet), backlit crest
// glow, a shore foam line that swashes with t, a breaking-wave foam line, horizon haze, and after the splash
// (S.splash > 0) expanding ring ripples and churned foam around LAYOUT.splash.
import * as THREE from 'three';
import { LAYOUT } from '../story.js';

const SEA = LAYOUT.seaLevel;
const SHORE = LAYOUT.beach.z0;           // -30
const HB = LAYOUT.harbor;

function seaGeometry() {
  // a grid dense near the shore, coarse far out; the far rim is lifted to the horizon line in the vertex shader
  const zs = [45, 30, 15, 0, -15, -24, -30, -36, -45, -60];
  for (let z = -60; z > -24000;) { z *= 1.32; zs.push(Math.max(z, -24000)); }
  const xa = [0];
  for (let x = 40; x < 24000;) { xa.push(x); x = x * 1.3 + 30; }
  xa.push(24000);
  const xs = [...xa.slice(1).reverse().map((x) => -x), ...xa];
  const pos = [], idx = [];
  for (const z of zs) for (const x of xs) pos.push(x, SEA, z);
  const nx = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const VERT = /* glsl */`
varying vec3 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  // lift the far rim to the camera's height so the sea meets the sky exactly at the horizon line
  float dh = length(wp.xz - cameraPosition.xz);
  wp.y = mix(wp.y, cameraPosition.y, smoothstep(12000.0, 19500.0, dh));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */`
uniform sampler2D tRefl;
uniform mat4 texMatrix;
uniform float reflOn;
uniform vec2 reflSize;
uniform float uTime;
uniform vec3 sunDir;
uniform vec3 sunCol;
uniform vec3 skyCol;
uniform vec3 fogCol;
uniform float fogDens;
uniform float seaY;
uniform vec3 splashP;
uniform float splashT;
uniform vec4 harbor;
uniform float shoreZ;
uniform vec3 cShallow;
uniform vec3 cMid;
uniform vec3 cDeep;
uniform vec3 cSand;
varying vec3 vP;

#define PI 3.14159265

float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// value noise with analytic derivatives: (value, d/dx, d/dy)
vec3 noised(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = h12(i), b = h12(i + vec2(1.0, 0.0)), c = h12(i + vec2(0.0, 1.0)), d = h12(i + vec2(1.0, 1.0));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
float vnoise(vec2 p) { return noised(p).x; }
float fbm3(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }

// sea surface: (height, dh/dx, dh/dz); fw = pixel footprint in metres; unres = slope variance too fine to resolve
vec3 seaWaves(vec2 p, float t, vec2 fw2, out float unres) {
  float fw = max(fw2.x, fw2.y);
  vec3 acc = vec3(0.0);
  unres = 0.0;
  float grp = 0.55 + 0.9 * vnoise(p * 0.004 + vec2(t * 0.01, 0.0));   // wave groups: some patches calmer than others
  vec3 wq = noised(p * 0.045 + vec2(0.0, t * 0.03));
  vec3 wr = noised(p * 0.11 + vec2(t * 0.05, 3.7));
  p += vec2(wq.x - 0.5, wq.y * 0.0 + wr.x - 0.5) * vec2(7.0, 5.0);
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float lam = 52.0 * pow(0.74, fi) * (0.85 + 0.3 * h12(vec2(fi, 5.3)));
    float amp = lam * (0.006 + 0.004 * h12(vec2(fi, 3.1))) * grp;
    float th = 1.62 + (h12(vec2(fi, 9.7)) - 0.5) * 2.4;           // travelling mostly toward the shore (+z), wide spread
    vec2 d = vec2(cos(th), sin(th));
    float k = 2.0 * PI / lam;
    float ph = k * dot(d, p) - sqrt(9.81 * k) * t + 6.2831 * h12(vec2(fi, 1.3));
    float fwd = abs(d.x) * fw2.x + abs(d.y) * fw2.y;               // footprint along this wave's direction
    float res = 1.0 - smoothstep(0.1, 0.4, fwd / lam);
    float s = amp * k;
    acc += res * vec3(amp * sin(ph), s * d * cos(ph));
    unres += (1.0 - res) * 0.5 * s * s;
  }
  float a = 0.09, sc = 0.32;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 dir = vec2(sin(fi * 2.1 + 0.4), cos(fi * 2.1 + 0.4));
    float c = sqrt(9.81 / (2.0 * PI * sc));                       // phase speed of a 1/sc wavelength
    vec3 nz = noised(p * sc + dir * t * c * sc + fi * 17.0);
    float res = 1.0 - smoothstep(0.1, 0.4, fw * sc);
    acc += res * vec3(a * (nz.x - 0.5), a * sc * nz.yz);
    unres += (1.0 - res) * 0.6 * (a * sc) * (a * sc);
    a *= 0.52; sc *= 2.05;
  }
  return acc;
}

float swash(float x, float t) {
  return 1.3 * sin(t * 0.78 + x * 0.011) + 0.6 * sin(t * 1.31 - x * 0.027 + 1.7) + 1.2 * (vnoise(vec2(x * 0.045, t * 0.35)) - 0.5);
}

float ringH(float d, float s) {
  // a train of rings behind a front that runs out from the splash
  float front = 14.0 + 30.0 * s - 2.2 * s * s / (1.0 + 0.25 * s);
  float x = front - d;
  if (x < 0.0) return 0.0;
  float amp = 1.1 * exp(-0.32 * s) * 40.0 / (d + 40.0);
  return amp * sin(x * 0.42) * exp(-x / 30.0) * smoothstep(0.0, 3.0, x);
}

void main() {
  vec3 P = vP;
  vec2 p = P.xz;
  float t = uTime;
  bool inHarbor = p.x > harbor.x && p.x < harbor.y && p.y > harbor.z;
  if (inHarbor && p.y > harbor.w) discard;
  float beachMask = smoothstep(harbor.y - 20.0, harbor.y + 30.0, p.x);   // no foam along the harbour quays
  float zs = shoreZ - 1.0 + swash(p.x, t) * beachMask;                 // the swash line (waterline + wobble)
  float inland = p.y - zs;                                              // > 0: landward of the waterline
  if (!inHarbor && inland > 1.2) discard;

  vec3 toCam = cameraPosition - P;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 fw2 = max(vec2(fwidth(P.x), fwidth(P.z)), vec2(0.002));
  float fw = max(fw2.x, fw2.y);

  float unres;
  vec3 w = seaWaves(p, t, fw2, unres);
  vec2 grad = w.yz;
  // splash rings
  float churn = 0.0;
  if (splashT > 0.0) {
    vec2 rel = p - splashP.xz;
    float d = length(rel) + 1e-3;
    vec2 dir = rel / d;
    float dh = (ringH(d + 0.6, splashT) - ringH(d - 0.6, splashT)) / 1.2;
    float fwr = abs(dir.x) * fw2.x + abs(dir.y) * fw2.y;
    grad += dh * dir * (1.0 - smoothstep(0.25, 0.9, fwr / 15.0));
    float R = 12.0 + 26.0 * min(splashT, 2.5);
    churn = (1.0 - smoothstep(0.5 * R, R, d)) * exp(-0.3 * splashT) * smoothstep(0.0, 0.12, splashT);
    float front = 14.0 + 30.0 * splashT - 2.2 * splashT * splashT / (1.0 + 0.25 * splashT);
    churn = max(churn, exp(-pow((d - front + 3.0) / 4.0, 2.0)) * exp(-0.9 * splashT) * 0.9);
  }
  // calm the waves in the swash zone so the foam edge reads cleanly
  float nearShore = 1.0 - smoothstep(-25.0, -2.0, inland) * beachMask;
  grad *= mix(0.35, 1.0, nearShore);
  vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
  float s2 = 0.004 + unres;                                            // roughness: unresolved slope variance

  // ---- reflection: march the perturbed reflected ray to an assumed distance and look it up in the planar reflection
  vec3 R = reflect(-V, N);
  float sig = sqrt(s2);
  R.y += sig * 0.55 * (1.0 - smoothstep(0.0, 0.35, V.y));          // rough water at grazing angles sees higher (bluer) sky
  R.y = max(R.y, 0.004);
  R = normalize(R);
  float Ld = 120.0 + dist * 0.6;
  vec4 tc = texMatrix * vec4(P + R * Ld, 1.0);
  vec2 uv = tc.xy / tc.w;
  vec3 refl;
  if (reflOn > 0.5) {
    // vertical streaks: unresolved slope along the view smears the image vertically (more at grazing angles)
    float nv0 = max(V.y, 0.02);
    float streak = sig * 0.7 / (0.3 + 4.0 * nv0);                      // in uv units (reflection height ~ fov)
    streak = min(streak, 0.09);
    float lod = clamp(log2(max(streak * reflSize.y * 0.18, 1.0)), 0.0, 4.0);
    refl = vec3(0.0); float wsum = 0.0;
    for (int i = -3; i <= 3; i++) {
      float fi = float(i) / 3.0;
      float wt = exp(-2.2 * fi * fi);
      vec2 u2 = uv + vec2(0.0, fi * streak);
      u2 = clamp(u2, vec2(0.001), vec2(0.999));
      refl += textureLod(tRefl, u2, lod).rgb * wt; wsum += wt;
    }
    refl /= wsum;
  } else {
    refl = mix(fogCol, skyCol, pow(clamp(R.y, 0.0, 1.0), 0.5));
  }

  float nv = max(dot(N, V), 0.0);
  float nvF = max(nv, sig * 0.75);                                     // facets tilt toward the eye: no perfect grazing mirror
  float F = 0.02 + 0.98 * pow(1.0 - nvF, 5.0);

  // ---- water body: analytic seabed depth → turquoise shallows, teal, deep blue-violet
  float off = max(-inland, 0.0);                                       // metres seaward of the waterline
  float depth = inHarbor ? 9.0 : off * 0.055 + off * off * 0.00003;
  float tau = depth * (1.0 + 0.7 / max(nv, 0.12));
  vec3 body = mix(cShallow, cMid, smoothstep(0.0, 9.0, tau));
  body = mix(body, cDeep, smoothstep(7.0, 70.0, tau));
  body = mix(cSand * 0.55, body, smoothstep(0.0, 1.6, tau));
  vec3 amb = skyCol * 0.55 + sunCol * 0.12;
  vec3 bodyLit = body * amb;
  // backlit crests glow teal-gold when looking toward the sun
  vec2 Lh = normalize(sunDir.xz), Vh = normalize(-V.xz + 1e-4);
  float back = pow(max(dot(Vh, Lh), 0.0), 5.0);
  float crest = smoothstep(0.0, 0.5, w.x) * (1.0 - smoothstep(0.3, 1.2, fw));
  bodyLit += back * crest * (cShallow * 0.7 + vec3(0.25, 0.12, 0.0)) * sunCol * 0.35;

  // ---- sun glitter: Cox–Munk (Beckmann) lobe about the resolved normal + sparkles near the camera
  vec3 L = normalize(sunDir);
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 1e-3);
  float nh2 = nh * nh;
  float sg2 = s2 + 0.0012;                                             // + the (stylised) sun disc size
  float D = exp(-(1.0 - nh2) / (nh2 * sg2)) / (PI * sg2 * nh2 * nh2);
  float Fs = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
  float G = smoothstep(0.0, 0.15, dot(N, L) + 0.06) * smoothstep(0.0, 0.08, nv);
  float spec = Fs * D * G / (4.0 * max(nv, 0.08));
  // sparkles: discrete glints that come and go, averaging out to the smooth lobe with distance
  vec2 cp = p / 1.4;
  vec2 cid = floor(cp), cf = fract(cp);
  float hid = h12(cid);
  float life = fract(t * 1.6 + hid);
  float seed = floor(t * 1.6 + hid);
  vec2 jo = vec2(h12(cid + seed * 1.37), h12(cid.yx + seed * 2.11)) * 2.0 - 1.0;
  float sz = 0.16 + 0.1 * h12(cid + 7.7);
  float dotm = smoothstep(sz, 0.0, length(cf - 0.5 - jo * 0.3)) * sin(PI * life);
  float sparkle = mix(dotm * 9.0, 1.0, smoothstep(0.05, 0.4, fw));
  spec *= mix(1.0, sparkle, smoothstep(0.0, 0.3, D * 0.02));
  vec3 glit = sunCol * min(spec, 60.0);

  // ---- foam: shore line + breaking line + splash churn
  float lace = fbm3(p * vec2(0.55, 0.9) + vec2(t * 0.15, -t * 0.4));
  float lace2 = mix(fbm3(p * 2.3 + vec2(-t * 0.3, t * 0.2) + 11.0), fbm3(p * 0.35 + vec2(-t * 0.05, t * 0.03) + 11.0), smoothstep(0.08, 0.35, fw));
  float edge = smoothstep(-0.25, 0.0, inland) * (1.0 - smoothstep(0.0, 0.35, inland));
  float band = (1.0 - smoothstep(0.0, 3.5 + 2.0 * lace, -inland)) * smoothstep(0.38, 0.62, lace2 + 0.25 * (1.0 + inland / 3.5));
  float bph = fract(t / 7.0 + p.x * 0.0009 + 0.3);
  float bpos = -(3.0 + 15.0 * (1.0 - bph));
  float brk = exp(-pow((inland - bpos) / (0.9 + 1.5 * lace), 2.0)) * sin(PI * bph) * smoothstep(0.42, 0.6, lace2 + 0.1);
  float foam = max(max(edge * 0.95, band * 0.8), brk * 0.7) * beachMask;
  foam = max(foam, churn * smoothstep(0.35, 0.6, lace2 + 0.25 * churn));
  vec3 foamCol = skyCol * 0.85 + sunCol * 0.32 + vec3(0.06);

  // ---- compose
  float fd = fogDens * dist;
  float fog = 1.0 - exp(-fd * fd);
  vec3 col = mix(bodyLit, fogCol, fog) * (1.0 - F) + refl * F;
  col += glit * mix(1.0, 0.45, fog);
  col = mix(col, mix(foamCol, fogCol, fog), foam);
  // the swash film: thin water over the sand fades out landward of the line
  float alpha = inHarbor ? 1.0 : 1.0 - smoothstep(0.15, 1.2, inland);
  alpha = max(alpha, foam * (1.0 - smoothstep(0.3, 1.1, inland)));
  gl_FragColor = vec4(col, alpha);
}
`;

export default class Sea {
  constructor(ctx) {
    this.ctx = ctx;
    const { scene, renderer, W, H } = ctx;
    this.root = new THREE.Group();
    this.root.name = 'sea';
    scene.add(this.root);
    this.rev = renderer.capabilities.reversedDepthBuffer === true;

    // ---- planar reflection target (half resolution, HDR, mipmapped for roughness blur)
    const rw = Math.max(2, Math.round(W * 0.5)), rh = Math.max(2, Math.round(H * 0.5));
    this.rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.rt.texture.name = 'sea.reflection';
    this.reflCam = new THREE.PerspectiveCamera();
    this.reflCam._reversedDepth = this.rev;                 // matches the renderer, so it never rebuilds our oblique matrix
    this.reflCam.updateProjectionMatrix = () => {};         // and keep it locked regardless
    this.texMatrix = new THREE.Matrix4();

    // ---- water
    this.uniforms = {
      tRefl: { value: this.rt.texture }, texMatrix: { value: this.texMatrix }, reflOn: { value: 0 }, reflSize: { value: new THREE.Vector2(rw, rh) },
      uTime: { value: 0 }, sunDir: { value: new THREE.Vector3(-0.22, 0.035, -1).normalize() }, sunCol: { value: new THREE.Color(2.6, 1.5, 0.9) },
      skyCol: { value: new THREE.Color(0.4, 0.46, 0.8) }, fogCol: { value: new THREE.Color(0.88, 0.58, 0.55) }, fogDens: { value: 0.00085 },
      seaY: { value: SEA }, splashP: { value: new THREE.Vector3(...LAYOUT.splash) }, splashT: { value: -1 },
      harbor: { value: new THREE.Vector4(HB.x0, HB.x1, HB.z0, HB.z1) }, shoreZ: { value: SHORE },
      cShallow: { value: new THREE.Color(0.06, 0.52, 0.50) }, cMid: { value: new THREE.Color(0.015, 0.20, 0.28) },
      cDeep: { value: new THREE.Color(0.022, 0.026, 0.12) }, cSand: { value: new THREE.Color(0.62, 0.50, 0.38) },
    };
    this.mat = new THREE.ShaderMaterial({ name: 'sea.water', uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: true, side: THREE.DoubleSide, fog: false });
    this.water = new THREE.Mesh(seaGeometry(), this.mat);
    this.water.name = 'sea.water';
    this.water.frustumCulled = false;
    this.water.renderOrder = -1;
    this.water.onBeforeRender = (r, s, cam) => this.renderReflection(r, s, cam);
    this.root.add(this.water);

    // ---- underwater sand under the shallows (seen through the swash film)
    const sg = new THREE.PlaneGeometry(2400, 420, 48, 42);
    sg.rotateX(-Math.PI / 2);
    const sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const z = sp.getZ(i) - 236, x = sp.getX(i);             // z from -26 to -446
      const off = Math.max(0, -30 - z);
      const y = SEA - 0.25 - off * 0.055 - off * off * 0.00003 + 0.05 * Math.sin(x * 0.21 + z * 0.13);
      sp.setXYZ(i, x + 400, y, z);
    }
    sg.computeVertexNormals();
    this.sand = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: new THREE.Color(0.42, 0.34, 0.26), roughness: 0.85 }));
    this.sand.name = 'sea.sand';
    this.root.add(this.sand);

    this.box = new THREE.Box3(new THREE.Vector3(-24000, SEA - 2, -24000), new THREE.Vector3(24000, SEA + 2, 45));
    this.frustum = new THREE.Frustum();
    this._pm = new THREE.Matrix4();
    this._pending = false;
    this.reflectMask = null;
    this._v = { camPos: new THREE.Vector3(), look: new THREE.Vector3(), rot: new THREE.Matrix4(), tgt: new THREE.Vector3(), plane: new THREE.Plane(), C: new THREE.Vector4(), q: new THREE.Vector4(), up: new THREE.Vector3(0, 1, 0), pt: new THREE.Vector3(0, SEA, 0) };
  }

  update(t, S) {
    const u = this.uniforms, L = S.light, scene = this.ctx.scene;
    u.uTime.value = t;
    u.sunDir.value.copy(L.sunDir).normalize();
    u.sunCol.value.copy(L.sunColor).multiplyScalar(L.sunIntensity);
    u.skyCol.value.copy(L.skyColor).multiplyScalar(L.hemiIntensity);
    if (scene.fog) { u.fogCol.value.copy(scene.fog.color); u.fogDens.value = scene.fog.density ?? 0.00085; }
    u.splashT.value = S.splash;
    // only draw (and reflect) when the sea is actually in view
    const cam = this.ctx.camera;
    cam.updateMatrixWorld();
    this._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this._pm, THREE.WebGLCoordinateSystem, cam.reversedDepth);
    const vis = this.frustum.intersectsBox(this.box) && cam.position.y > SEA + 0.05;
    this.water.visible = vis; this.sand.visible = vis;
    this._pending = vis;
  }

  renderReflection(renderer, scene, camera) {
    if (!this._pending || camera !== this.ctx.camera) return;
    this._pending = false;
    const v = this._v, rc = this.reflCam;
    v.camPos.setFromMatrixPosition(camera.matrixWorld);
    if (v.camPos.y <= SEA + 0.05) { this.uniforms.reflOn.value = 0; return; }
    // mirrored camera (a proper rotation: the texture lookup does the mirroring)
    v.rot.extractRotation(camera.matrixWorld);
    v.look.set(0, 0, -1).applyMatrix4(v.rot).add(v.camPos);
    rc.position.set(v.camPos.x, 2 * SEA - v.camPos.y, v.camPos.z);
    v.tgt.set(v.look.x, 2 * SEA - v.look.y, v.look.z);
    rc.up.set(0, 1, 0).applyMatrix4(v.rot); rc.up.y *= -1;
    rc.lookAt(v.tgt);
    rc.updateMatrixWorld();
    rc.layers.mask = this.reflectMask ?? camera.layers.mask;   // the lead may set sea.reflectMask to skip inland-only layers
    rc.near = camera.near; rc.far = camera.far; rc.fov = camera.fov; rc.aspect = camera.aspect;
    const top = camera.near * Math.tan(THREE.MathUtils.DEG2RAD * 0.5 * camera.fov) / (camera.zoom || 1);
    const height = 2 * top, width = camera.aspect * height, left = -0.5 * width;
    const P = rc.projectionMatrix;
    P.makePerspective(left, left + width, top, top - height, camera.near, camera.far, THREE.WebGLCoordinateSystem, this.rev);
    const e = P.elements;
    e[8] *= -1; e[12] *= -1;
    // texture matrix (world → reflection uv), before the oblique clip (it only changes the depth row)
    this.texMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(P).multiply(rc.matrixWorldInverse);
    // oblique near plane = the water surface (Lengyel), reversed-depth aware
    v.plane.setFromNormalAndCoplanarPoint(v.up, v.pt).applyMatrix4(rc.matrixWorldInverse);
    const C = v.C.set(v.plane.normal.x, v.plane.normal.y, v.plane.normal.z, v.plane.constant);
    const q = v.q.set((Math.sign(C.x) + e[8]) / e[0], (Math.sign(C.y) + e[9]) / e[5], -1, this.rev ? e[10] / e[14] : (1 + e[10]) / e[14]);
    if (this.rev) {
      const s = 1 / C.dot(q);
      e[2] = -C.x * s; e[6] = -C.y * s; e[10] = -1 - C.z * s; e[14] = -C.w * s;
    } else {
      C.multiplyScalar(2 / C.dot(q));
      e[2] = C.x; e[6] = C.y; e[10] = C.z + 1; e[14] = C.w;
    }
    rc.projectionMatrixInverse.copy(P).invert();

    const prevRT = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled, prevSM = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
    this.water.visible = false; this.sand.visible = false;
    renderer.setRenderTarget(this.rt);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, rc);
    this.water.visible = true; this.sand.visible = true;
    renderer.xr.enabled = prevXr; renderer.shadowMap.autoUpdate = prevSM;
    renderer.setRenderTarget(prevRT);
    this.uniforms.reflOn.value = 1;
  }
}