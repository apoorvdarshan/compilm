// Dust & smoke — stylised anime puffs. Every lobe is a camera-facing sphere impostor (ray-traced per pixel, writes its
// true spherical depth, so it meets the ground, buildings and the characters along a round curve, never a card edge),
// cel-shaded in hard tones: warm-lit tops, dusty-rose mid, lavender shadow, a warm backlit rim. Lobes are clustered
// into cauliflower clouds from fixed templates; clouds dissolve by eroding into tatters. All of it is a pure function
// of film time t (no state between frames).
//   (1) shockwave rings from the ape's feet at T.auraIgnite and (bigger) at T.gold
//   (2) dust blown outward along the ground while the power-up runs (S.power)
//   (3) the burst where the tail hits the ape (T.hit) and a short smoke trail as he flies off
//   (4) puffs where debris lands (13.6–14.5) and where the little house lands (LAYOUT.house)
//   (5) smoke from the meteor impact at the crystal (2.15–3.5)
// Two draws share one shader: hard opaque lobes (alpha to coverage) and a SOFT pass for sunlit dust (the landing puffs
// and everything left at the ape's old spot in shot E): partly transparent, eroded edges, warm sunlit palette, its lobes
// sorted back to front on the CPU each frame. In C1 the dust on the camera side (z ≳ 40) hugs the ground so the fleeing
// crowd reads; in E the impact plume thins and stays under ~40 m so the start of his flight reads.
import * as THREE from 'three';
import { T, LAYOUT, hash, clamp, smooth, lerp, apeFlight } from '../story.js';

const MAX = 12000;
const MAXS = 6000;          // soft (blended, sorted) lobes
const TAU = Math.PI * 2;
const H = (a, b = 0) => hash(a * 1.7313 + b * 17.293 + 0.1234);

// ground height under a point (promenade/city at 0, the beach slopes down to the waterline, then the sea)
const groundY = (x, z) => (z >= 0 ? 0 : z > -30 ? lerp(-0.6, 0, (z + 30) / 30) : -0.6);

// cauliflower templates: a core lobe, medium lobes on it (upper hemisphere), small lobes on the medium ones
function makeTemplate(seed, nMed, nSmall, flat = 1, wide = 1) {
  const L = [{ x: 0, y: 0, z: 0, r: 1, dk: 1, s: 0 }];
  for (let j = 0; j < nMed; j++) {
    const a = TAU * (j + 0.7 * H(seed, j * 3 + 1)) / nMed, yv = lerp(-0.25, 0.8, H(seed, j * 3 + 2)), q = Math.sqrt(1 - yv * yv);
    const d = 0.48 + 0.26 * H(seed, j * 3 + 3), r = 0.46 + 0.26 * H(seed, j * 5 + 4);
    L.push({ x: Math.cos(a) * q * d * wide, y: yv * d * flat, z: Math.sin(a) * q * d * wide, r, dk: 1.2, s: 0.11 * (j + 1) });
  }
  for (let j = 0; j < nSmall; j++) {
    const p = L[1 + Math.floor(H(seed, j * 7 + 50) * nMed)];
    const a = TAU * H(seed, j * 7 + 51), yv = lerp(-0.2, 0.9, H(seed, j * 7 + 52)), q = Math.sqrt(1 - yv * yv);
    const len = Math.hypot(p.x, p.y, p.z) || 1;
    // push outward from the core, along the parent's own direction blended with a random one
    const dx = Math.cos(a) * q * 0.6 + (p.x / len) * 0.8, dy = yv * 0.6 + (p.y / len) * 0.8, dz = Math.sin(a) * q * 0.6 + (p.z / len) * 0.8;
    const dl = Math.hypot(dx, dy, dz);
    const r = 0.2 + 0.16 * H(seed, j * 7 + 53);
    L.push({ x: p.x + (dx / dl) * p.r * 0.72, y: p.y + (dy / dl) * p.r * 0.72 * flat, z: p.z + (dz / dl) * p.r * 0.72, r, dk: 1.5, s: 0.37 * (j + 1) });
  }
  return L;
}

const VERT = /* glsl */ `
attribute vec4 iPosRad;
attribute vec4 iClu;
attribute vec4 iPar;
varying vec3 vPosV;
varying vec3 vCenV;
varying float vRad;
varying vec4 vClu;
varying vec4 vPar;
void main() {
  vec3 cv = (viewMatrix * vec4(iPosRad.xyz, 1.0)).xyz;
  float r = iPosRad.w;
  float d = length(cv);
  vec3 dirC = cv / d;
  vec3 upv = abs(dirC.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 bx = normalize(cross(dirC, upv));      // counter-clockwise on screen (front face)
  vec3 by = cross(bx, dirC);
  // the sphere's silhouette radius in the plane through its centre (perspective-exact) plus a margin for the AA band
  float k = r * d / sqrt(max(d * d - r * r, 1e-3)) * 1.08;
  vec3 pv = cv + (bx * position.x + by * position.y) * k;
  vPosV = pv; vCenV = cv; vRad = r; vClu = iClu; vPar = iPar;
  gl_Position = projectionMatrix * vec4(pv, 1.0);
}
`;

const FRAG = /* glsl */ `
uniform mat4 projectionMatrix;
uniform vec3 uKey;
uniform vec3 uSun;
uniform vec3 uLit;
uniform vec3 uMid;
uniform vec3 uShadow;
uniform vec3 uDeep;
uniform vec3 uRim;
uniform vec3 uBounce;
uniform vec3 uGoldPos;
uniform vec3 uGoldCol;
uniform float uGoldR;
uniform vec3 uCyanPos;
uniform vec3 uCyanCol;
uniform float uCyanR;
uniform vec3 uFlash;
uniform vec3 uHot;
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec3 vPosV;
varying vec3 vCenV;
varying float vRad;
varying vec4 vClu;
varying vec4 vPar;

float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1.0, 0.0, 0.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 0.0)), h31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(h31(i + vec3(0.0, 0.0, 1.0)), h31(i + vec3(1.0, 0.0, 1.0)), f.x), mix(h31(i + vec3(0.0, 1.0, 1.0)), h31(i + vec3(1.0)), f.x), f.y), f.z);
}
float aastep(float th, float v) { float w = max(fwidth(v) * 0.75, 1e-5); return smoothstep(th - w, th + w, v); }

void main() {
  vec3 rd = normalize(vPosV);
  vec3 C = vCenV;
  float R = vRad;
  float b = dot(rd, C);
  float h = b * b - (dot(C, C) - R * R);
  float hn = h / (R * R);
  float cov = clamp(0.5 + hn / max(fwidth(hn), 1e-6), 0.0, 1.0);          // anti-aliased silhouette (alpha to coverage)
  float tHit = b - sqrt(max(h, 0.0));
  vec3 P = rd * tHit;
  vec3 N = normalize(P - C);
  vec3 Nw = normalize((vec4(N, 0.0) * viewMatrix).xyz);
  vec3 Pw = (vec4(P, 0.0) * viewMatrix).xyz + cameraPosition;
  vec3 Vw = -normalize((vec4(rd, 0.0) * viewMatrix).xyz);
  float seed = vPar.y;
  // the cloud's overall form: shade with the lobe normal bent toward the direction from the cloud's centre, so the
  // tone shapes run across the whole cloud and the lobes only scallop them (anime cloud drawing, not soap bubbles)
  vec3 Lc = (Pw - vClu.xyz) / max(vClu.w, 1e-3);
  vec3 Nc = normalize(Lc + vec3(0.0, 1e-4, 0.0));
  vec3 Nb = normalize(Nw * 0.42 + Nc * 0.58);
  float ndvB = clamp(dot(Nb, Vw), 0.0, 1.0);

  // erosion: coherent across the cloud (noise in the cloud's own frame), edges first, the core holds out longest
  float nz = vnoise(Lc * 1.7 + seed * 7.0) * 0.6 + vnoise(Lc * 3.9 + seed * 3.0 + 5.0) * 0.4;
  float ev = nz * 0.55 + ndvB * 0.42 + (1.0 - clamp(length(Lc) * 0.7, 0.0, 1.0)) * 0.25 - vPar.x * 1.25;
#ifdef SOFT
  // sunlit dust: a soft, noisy fringe on every lobe and soft erosion; vPar.z carries the opacity
  float nz2 = vnoise(Lc * 8.5 + seed * 11.0);
  float fr = smoothstep(0.02, 0.62, hn - nz * 0.24 - nz2 * 0.16);
  float alpha = fr * smoothstep(-0.08, 0.32, ev) * clamp(vPar.z, 0.0, 1.0);
  if (alpha < 0.008) discard;
#else
  float ec = clamp(0.5 + ev / max(fwidth(ev), 1e-4), 0.0, 1.0);
  cov *= vPar.x > 0.001 ? ec : 1.0;
#endif

  // hard tones: lit / shadow on the bent normal; crevices where a lobe turns in toward the cloud get the next tone down
  float wob = (vnoise(Lc * 2.6 + seed * 5.0) - 0.5) * 0.18;
  float ndl = dot(Nb, uKey) + wob;
#ifdef SOFT
  float tLit = smoothstep(-0.10, 0.26, ndl);
#else
  float tLit = aastep(0.06, ndl);
#endif
  float crev = 1.0 - dot(Nw, Nc);
  float tCrev = aastep(0.74, crev + wob * 1.2);
  float tint = vPar.w;
  vec3 tintC = tint < 0.5 ? vec3(1.0) : (tint < 1.5 ? vec3(0.80, 0.84, 0.98) : vec3(1.18, 1.14, 1.16));
  float var = 0.94 + 0.12 * fract(seed * 7.31);
  vec3 litC = mix(uLit, uMid, tCrev * 0.75);
  vec3 shC = mix(uShadow, uDeep, tCrev * 0.22);
  shC += uBounce * clamp(-Nb.y, 0.0, 1.0);                                  // warm bounce from the ground into the shadow
  vec3 col = mix(shC, litC, tLit) * tintC * var;
  // backlit rim on the cloud's silhouette (sun side), strongest when we look toward the sun
  float back = clamp(dot(-Vw, uSun), 0.0, 1.0);
  float rim = aastep(0.66, 1.0 - ndvB) * aastep(-0.15, dot(Nb, uKey) + wob) * (0.2 + 0.8 * back * back) * (1.0 - tCrev);
  col = mix(col, uRim * tintC, rim);
  // the ape's golden aura lights the dust around him (two bands)
  vec3 toG = uGoldPos - vClu.xyz; float dG = max(length(toG), 1e-3);
  float gI = clamp(dot(Nb, toG / dG) * 0.65 + 0.35, 0.0, 1.0) / (1.0 + dG * dG / (uGoldR * uGoldR));
  col += uGoldCol * (aastep(0.16, gI + wob * 0.3) * 0.5 + aastep(0.42, gI + wob * 0.3) * 0.5) * (1.0 - 0.5 * tCrev);
  // the crystal's cyan glow on the meteor smoke
  vec3 toC = uCyanPos - vClu.xyz; float dC = max(length(toC), 1e-3);
  float cI = clamp(dot(Nb, toC / dC) * 0.7 + 0.3, 0.0, 1.0) / (1.0 + dC * dC / (uCyanR * uCyanR));
  col += uCyanCol * (aastep(0.14, cI + wob * 0.3) * 0.5 + aastep(0.45, cI + wob * 0.3) * 0.5);
  // flashes and white-hot puffs
  col += uFlash * (0.45 + 0.55 * tLit);
#ifndef SOFT
  col = mix(col, uHot * mix(0.75, 1.0, tLit), clamp(vPar.z, 0.0, 1.0));
#endif
  // the scene's exp2 fog
  float fd = -P.z;
  col = mix(col, uFogColor, 1.0 - exp(-uFogDensity * uFogDensity * fd * fd));

#ifdef SOFT
  gl_FragColor = vec4(col, alpha);
#else
  if (cov < 0.004) discard;
  gl_FragColor = vec4(col, cov);
#endif
  vec4 cp = projectionMatrix * vec4(P, 1.0);
  #ifdef USE_REVERSED_DEPTH_BUFFER
    gl_FragDepth = cp.z / cp.w;
  #else
    gl_FragDepth = 0.5 * cp.z / cp.w + 0.5;
  #endif
}
`;

export default class Dust {
  constructor(ctx) {
    this.ctx = ctx;
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new Float32Array(MAX * 4); this.aClu = new Float32Array(MAX * 4); this.aPar = new Float32Array(MAX * 4);
    this.attrs = [['iPosRad', this.aPos], ['iClu', this.aClu], ['iPar', this.aPar]].map(([n, arr]) => {
      const at = new THREE.InstancedBufferAttribute(arr, 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); return at;
    });
    g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const v3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
    const c3 = (r, gg, b) => ({ value: new THREE.Color(r, gg, b) });
    this.u = {
      uKey: v3(0, 1, 0), uSun: v3(0, 0, -1),
      uLit: c3(1.0, 0.6, 0.36), uMid: c3(0.62, 0.36, 0.34), uShadow: c3(0.30, 0.22, 0.35), uDeep: c3(0.17, 0.12, 0.22), uRim: c3(1.5, 0.9, 0.5), uBounce: c3(0.08, 0.035, 0.02),
      uGoldPos: v3(0, 30, 30), uGoldCol: c3(0, 0, 0), uGoldR: { value: 45 },
      uCyanPos: v3(-11, 46, 30), uCyanCol: c3(0, 0, 0), uCyanR: { value: 7 },
      uFlash: c3(0, 0, 0), uHot: c3(3.2, 2.9, 2.6),
      uFogColor: c3(0.88, 0.58, 0.55), uFogDensity: { value: 0.00085 },
    };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, alphaToCoverage: true });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    // the soft pass: same lobes, alpha-blended (no depth writes), sorted back to front, warm sunlit-dust palette
    const gs = this.geoS = new THREE.InstancedBufferGeometry();
    gs.setAttribute('position', g.getAttribute('position')); gs.setIndex(g.getIndex());
    this.sPos = new Float32Array(MAXS * 4); this.sClu = new Float32Array(MAXS * 4); this.sPar = new Float32Array(MAXS * 4);
    this.tPos = new Float32Array(MAXS * 4); this.tClu = new Float32Array(MAXS * 4); this.tPar = new Float32Array(MAXS * 4);
    this.sDist = new Float32Array(MAXS); this.sIdx = new Uint32Array(MAXS);
    this.attrsS = [['iPosRad', this.sPos], ['iClu', this.sClu], ['iPar', this.sPar]].map(([n, arr]) => {
      const at = new THREE.InstancedBufferAttribute(arr, 4); at.setUsage(THREE.DynamicDrawUsage); gs.setAttribute(n, at); return at;
    });
    gs.instanceCount = 0;
    gs.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.uS = { ...this.u,
      uLit: c3(0.86, 0.42, 0.17), uMid: c3(0.44, 0.23, 0.2), uShadow: c3(0.17, 0.115, 0.235), uDeep: c3(0.11, 0.075, 0.15),
      uRim: c3(1.1, 0.54, 0.21), uBounce: c3(0.05, 0.025, 0.012) };
    this.matS = new THREE.ShaderMaterial({ uniforms: this.uS, vertexShader: VERT, fragmentShader: FRAG, defines: { SOFT: 1 },
      transparent: true, depthWrite: false });
    this.meshS = new THREE.Mesh(gs, this.matS);
    this.meshS.frustumCulled = false; this.meshS.castShadow = false; this.meshS.receiveShadow = false;
    this.soft = false; this.op = 1; this.lane = false; this.thin = 0; this.capY = Infinity; this.ns = 0;
    this.root = new THREE.Group(); this.root.name = 'dust'; this.root.add(this.mesh); this.root.add(this.meshS);
    ctx.scene.add(this.root);

    // cloud templates: big rolling ground clouds, small puffs
    this.tplB = Array.from({ length: 12 }, (_, i) => makeTemplate(100 + i * 13.7, 6, 9, 0.85));
    this.tplG = Array.from({ length: 12 }, (_, i) => makeTemplate(300 + i * 11.3, 7, 10, 0.6, 1.3));   // low, wide ground rollers
    this.tplS = Array.from({ length: 12 }, (_, i) => makeTemplate(500 + i * 7.3, 4, 4, 0.9));
    this.tplT = Array.from({ length: 8 }, (_, i) => makeTemplate(900 + i * 5.1, 2, 2, 1));

    // S.power over the film, sampled once (the continuous dust reads the power at each puff's birth time)
    this.lutHz = 120; this.powerLUT = new Float32Array(21 * this.lutHz + 2);
    for (let i = 0; i < this.powerLUT.length; i++) this.powerLUT[i] = ctx.ST.state(i / this.lutHz).power;

    // where the tail hits and the direction the ape is knocked
    const f0 = apeFlight(0).pos, f1 = apeFlight(0.01).pos;
    const D = new THREE.Vector3(f1[0] - f0[0], f1[1] - f0[1], f1[2] - f0[2]).normalize();
    this.flyDir = D;
    this.hitPos = new THREE.Vector3(LAYOUT.apeChest[0] + 7, LAYOUT.apeChest[1], LAYOUT.apeChest[2] + 6);
    const U = new THREE.Vector3().crossVectors(D, new THREE.Vector3(0, 1, 0)).normalize();
    this.hitU = U; this.hitW = new THREE.Vector3().crossVectors(U, D).normalize();

    // debris landings: from the debris module if it publishes them ({pos:[x,y,z], t, size}), else our own scatter
    const deb = ctx.get?.('debris');
    if (Array.isArray(deb?.landings) && deb.landings.length) {
      this.landings = deb.landings.map((l) => ({ x: l.pos[0], y: l.pos[1] ?? 0, z: l.pos[2], t: l.t, s: l.size ?? 2.5, house: !!l.house }));
    } else {
      this.landings = [];
      for (let k = 0; k < 15; k++) {
        const a = TAU * H(k, 301), rr = 24 + 66 * Math.sqrt(H(k, 302));
        const x = LAYOUT.plazaApe.c[0] + Math.cos(a) * rr, z = LAYOUT.plazaApe.c[1] + Math.sin(a) * rr * 0.85;
        if (Math.hypot(x - LAYOUT.house[0], z - LAYOUT.house[2]) < 14) continue;
        this.landings.push({ x, y: groundY(x, z), z, t: 13.6 + 0.85 * H(k, 303), s: 1.3 + 3.2 * Math.pow(H(k, 304), 1.6), house: false });
      }
    }
    if (!this.landings.some((l) => l.house)) this.landings.push({ x: LAYOUT.house[0], y: 0, z: LAYOUT.house[2], t: T.landed, s: 5.2, house: true });

    this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
    this.camPos = new THREE.Vector3(); this.camFwd = new THREE.Vector3();
    this.n = 0;
  }

  powerAt(t) { const x = clamp(t * this.lutHz, 0, this.powerLUT.length - 1.001); const i = Math.floor(x), f = x - i; return this.powerLUT[i] * (1 - f) + this.powerLUT[i + 1] * f; }

  // one lobe
  emit(x, y, z, r, diss, seed, heat = 0, tint = 0, cx = x, cy = y, cz = z, cr = r) {
    const soft = this.soft;
    if ((soft ? this.ns >= MAXS || this.op < 0.01 : this.n >= MAX) || r < 0.03 || diss >= 0.995) return;
    const c = this.camPos, dx = x - c.x, dy = y - c.y, dz = z - c.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < r * 1.3) return;                                                             // the camera is inside it
    if (dx * this.camFwd.x + dy * this.camFwd.y + dz * this.camFwd.z < -r * 1.5) return; // behind the camera
    diss = Math.max(diss, 1 - clamp((d - r * 1.3) / (r * 1.2 + 2)), smooth(0.2, 0.42, r / d)); // thin out in front of the lens
    if (diss >= 0.995) return;
    if (soft) { // the opacity rides in the heat slot (soft lobes are never white-hot)
      this.sDist[this.ns] = d;
      const i = this.ns++ * 4;
      this.tPos[i] = x; this.tPos[i + 1] = y; this.tPos[i + 2] = z; this.tPos[i + 3] = r;
      this.tClu[i] = cx; this.tClu[i + 1] = cy; this.tClu[i + 2] = cz; this.tClu[i + 3] = cr;
      this.tPar[i] = diss; this.tPar[i + 1] = seed % 97.0; this.tPar[i + 2] = this.op; this.tPar[i + 3] = tint;
      return;
    }
    const i = this.n++ * 4;
    this.aPos[i] = x; this.aPos[i + 1] = y; this.aPos[i + 2] = z; this.aPos[i + 3] = r;
    this.aClu[i] = cx; this.aClu[i + 1] = cy; this.aClu[i + 2] = cz; this.aClu[i + 3] = cr;
    this.aPar[i] = diss; this.aPar[i + 1] = seed % 97.0; this.aPar[i + 2] = heat; this.aPar[i + 3] = tint;
  }

  // C1: how much a ground cloud at (x, z) must hug the ground (the camera side of the ape, where the crowd runs)
  laneK(x, z) { return this.lane ? smooth(34, 46, z) : 0; }

  // a cauliflower cloud: template tp at centre c with size R; roll = rotation about the horizontal axis (ax, 0, az)
  cluster(tp, cx, cy, cz, R, diss, seed, heat, tint, spread = 1, roll = 0, ax = 1, az = 0, gy = -1e9, sq = 1) {
    if (this.lane && gy > -1e8) { // C1: on the camera side the dust stays a knee-high layer, the runners show above it
      const lk = this.laneK(cx, cz);
      if (lk > 0) {
        R = lerp(R, Math.min(R, 0.75 + 0.12 * R), lk); sq *= 1 - 0.6 * lk; spread *= 1 + 0.35 * lk;
        cy = lerp(cy, gy + R * 0.25, lk); diss = Math.max(diss, 0.12 * lk);
      }
    }
    if (this.thin > 0) diss = Math.max(diss, this.thin);
    const top = cy + R * spread * (0.85 + 0.25 * sq);
    if (top > this.capY) { cy -= top - this.capY; if (gy > -1e8 && cy < gy + R * 0.3) { R *= clamp((this.capY - gy) / (R * spread * 1.4 + 1e-3), 0.35, 1); cy = gy + R * 0.3; } }
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const ccy = Math.max(cy - R * 0.3, gy), cR = R * spread * 1.15;   // the cloud's centre for the bent normals (a little low: tops read as tops)
    for (let j = 0; j < tp.length; j++) {
      const L = tp[j];
      let ox = L.x * R * spread, oy = L.y * R * spread, oz = L.z * R * spread;
      if (roll !== 0) { // Rodrigues about k = (ax, 0, az)
        const kd = ax * ox + az * oz;
        const kx = -az * oy, ky = az * ox - ax * oz, kz = ax * oy; // k × o
        ox = ox * cr + kx * sr + ax * kd * (1 - cr); oy = oy * cr + ky * sr; oz = oz * cr + kz * sr + az * kd * (1 - cr);
      }
      oy *= sq;
      const r = L.r * R * (1 - 0.3 * diss);
      let y = cy + oy;
        if (y < gy + r * 0.15) y = gy + r * 0.15;
      this.emit(cx + ox, y, cz + oz, r, clamp(diss * L.dk), seed + L.s, heat, tint, cx, ccy, cz, cR);
    }
  }

  // (1) a shockwave ring of rolling ground clouds
  ring(t, o) {
    const age = t - o.t0;
    if (age < 0 || age > o.life * 1.15) return;
    for (let k = 0; k < o.n; k++) {
      const s = o.seed + k * 7.31;
      const a = age - H(s, 1) * o.stagger;
      if (a <= 0) continue;
      const th = TAU * (k + (H(s, 2) - 0.5) * 0.8) / o.n;
      const rmax = o.rMax * (0.8 + 0.4 * H(s, 3));
      const e = 1 - Math.exp(-a * o.speed * (0.75 + 0.5 * H(s, 4)));
      const rad = o.rMin + (rmax - o.rMin) * e;
      const R = o.size * (0.6 + 0.8 * H(s, 5)) * (0.3 + 0.7 * (1 - Math.exp(-a * 4.5))) * (1 + o.grow * a);
      const lifeK = o.life * (0.75 + 0.35 * H(s, 6));
      const diss = smooth(lifeK * 0.4, lifeK, a);
      if (diss >= 0.995) continue;
      const cs = Math.cos(th), sn = Math.sin(th);
      const cx = o.c[0] + cs * rad, cz = o.c[1] + sn * rad;
      const gy = groundY(cx, cz);
      const cy = gy + R * (0.45 + 0.25 * H(s, 9)) + o.rise * a * (0.5 + H(s, 7));
      const roll = -(1 - Math.exp(-a * 1.8)) * 1.9 * (0.6 + 0.8 * H(s, 8));
      const tp = (o.small ? this.tplS : o.tall ? this.tplB : this.tplG)[(k * 5 + o.tplOff) % 12];
      this.cluster(tp, cx, cy, cz, R, diss, s, 0, o.tint ?? 0, 1 + 0.3 * e, roll, -sn, cs, gy);
    }
  }

  // (2) dust blown outward along the ground by the power-up
  powerDust(t) {
    const c = [LAYOUT.ape[0], LAYOUT.ape[2]];
    const t0 = T.roar + 0.3, t1 = T.hit + 0.25, dt = 1 / 75, life = 1.9;
    const i0 = Math.max(0, Math.ceil((t - life - t0) / dt)), i1 = Math.floor((Math.min(t, t1) - t0) / dt);
    for (let i = i0; i <= i1; i++) {
      const tb = t0 + i * dt, a = t - tb;
      if (a < 0) continue;
      const pw = this.powerAt(tb), s = 1000 + i * 3.17;
      if (H(s, 0) > pw * 1.5 + 0.05) continue;
      const lifeK = life * (0.65 + 0.4 * H(s, 4));
      if (a > lifeK) continue;
      const th = TAU * H(s, 1), cs = Math.cos(th), sn = Math.sin(th);
      const r0 = 12 + 10 * H(s, 2);
      const v0 = (18 + 32 * H(s, 3)) * (0.3 + 0.7 * pw), drag = 1.9;
      const dist = r0 + (v0 / drag) * (1 - Math.exp(-drag * a));
      const R = (1.4 + 2.6 * H(s, 5)) * (0.5 + 0.8 * pw) * (0.35 + 0.65 * (1 - Math.exp(-a * 3.5))) * (1 + 0.65 * a);
      const diss = smooth(lifeK * 0.3, lifeK, a);
      const cx = c[0] + cs * dist, cz = c[1] + sn * dist, gy = groundY(cx, cz);
      const cy = gy + R * 0.4 + a * (1.2 + 2.5 * H(s, 6));
      this.cluster(this.tplS[i % 12], cx, cy, cz, R, diss, s, 0, 0, 1 + 0.3 * a, -a * 2.0, -sn, cs, gy);
      // a streak trailing behind it toward the ape: smaller and thinner lobes, wind-blown dust
      if (H(s, 8) < 0.55) {
        for (let q = 1; q <= 3; q++) {
          const dq = dist - R * (0.9 * q), rq = R * (0.62 - 0.14 * q);
          if (dq < r0 * 0.7 || rq <= 0) break;
          const x = c[0] + cs * dq, z = c[1] + sn * dq, lk = this.laneK(x, z), rl = lerp(rq, Math.min(rq, 0.55), lk);
          this.emit(x, groundY(x, z) + rl * lerp(0.55, 0.3, lk), z, rl, clamp(diss + 0.12 * q + 0.1 * lk), s + q * 0.7, 0, 0, x, groundY(x, z), z, rl * 1.6);
        }
      }
    }
    // the skirt: a churning bank of dust round his feet that grows with the power
    const st0 = T.auraIgnite + 0.1, sdt = 1 / 30, slife = 1.6;
    const j0 = Math.max(0, Math.ceil((t - slife - st0) / sdt)), j1 = Math.floor((Math.min(t, t1) - st0) / sdt);
    for (let j = j0; j <= j1; j++) {
      const tb = st0 + j * sdt, a = t - tb;
      if (a < 0) continue;
      const pw = this.powerAt(tb), s = 2000 + j * 2.71;
      const lifeK = slife * (0.7 + 0.4 * H(s, 4));
      if (a > lifeK || pw < 0.05) continue;
      const th = TAU * H(s, 1), cs = Math.cos(th), sn = Math.sin(th);
      const dist = 13 + 8 * H(s, 2) + (6 + 8 * pw) * (1 - Math.exp(-a * 1.5));
      const R = (3.2 + 2.8 * H(s, 3)) * (0.45 + 0.75 * pw) * (0.4 + 0.6 * (1 - Math.exp(-a * 3))) * (1 + 0.35 * a);
      const diss = smooth(lifeK * 0.35, lifeK, a);
      const cx = c[0] + cs * dist, cz = c[1] + sn * dist, gy = groundY(cx, cz);
      this.cluster(this.tplG[j % 12], cx, gy + R * 0.42 + a * (1 + 2.5 * pw), cz, R, diss, s, 0, 0, 1 + 0.2 * a, -a * 1.4, -sn, cs, gy);
    }
  }

  // (3) the hit: a ring of smoke around the contact (perpendicular to the knock), a cone burst, and the flight trail
  hitBurst(t) {
    const a = t - T.hit;
    if (a < 0 || a > 2.4) return;
    const P = this.hitPos, D = this.flyDir, U = this.hitU, W = this.hitW;
    const heat = Math.exp(-a * 13) * 0.95;
    const late = t >= 13.0, lk = smooth(13.0, 13.85, t);
    if (late) { this.soft = true; this.op = 0.72 * (1 - lk); this.thin = 0.2 + 0.55 * lk; this.capY = 40; }
    if (a < 1.4) {
      for (let k = 0; k < 22; k++) {
        const s = 3000 + k * 5.3, th = TAU * (k + 0.6 * H(s, 1)) / 22, cs = Math.cos(th), sn = Math.sin(th);
        const e = 1 - Math.exp(-a * 5.5), rad = 24 * (0.8 + 0.4 * H(s, 2)) * e;
        const R = 3.2 * (0.7 + 0.6 * H(s, 3)) * (0.35 + 0.65 * (1 - Math.exp(-a * 7))) * (1 + 0.9 * a);
        const lifeK = 1.15 * (0.8 + 0.3 * H(s, 4)), diss = smooth(lifeK * 0.3, lifeK, a);
        const dx = U.x * cs + W.x * sn, dy = U.y * cs + W.y * sn, dz = U.z * cs + W.z * sn;
        this.cluster(this.tplS[k % 12], P.x + dx * rad - D.x * 3 * e, P.y + dy * rad - D.y * 3 * e, P.z + dz * rad - D.z * 3 * e, R, diss, s, heat, 2);
      }
    }
    if (a < 1.8) {
      for (let k = 0; k < 16; k++) {
        const s = 3500 + k * 4.7;
        let x = H(s, 1) * 2 - 1, y = H(s, 2) * 2 - 1, z = H(s, 3) * 2 - 1; const l = Math.hypot(x, y, z) || 1;
        x = x / l * 0.9 + D.x * 0.8; y = y / l * 0.9 + D.y * 0.8; z = z / l * 0.9 + D.z * 0.8; const l2 = Math.hypot(x, y, z) || 1;
        const dist = 30 * (0.5 + 0.8 * H(s, 4)) * (1 - Math.exp(-a * 3.5));
        const R = 4.2 * (0.7 + 0.6 * H(s, 5)) * (0.3 + 0.7 * (1 - Math.exp(-a * 6))) * (1 + 0.7 * a);
        const lifeK = 1.5 * (0.75 + 0.35 * H(s, 6)), diss = smooth(lifeK * 0.3, lifeK, a);
        this.cluster(this.tplB[k % 12], P.x + x / l2 * dist, P.y + y / l2 * dist + 2 * a, P.z + z / l2 * dist, R * (late ? 0.75 : 1), diss, s, heat, 2, 1 + 0.2 * a);
      }
    }
    this.thin = 0; this.capY = Infinity;
    if (late) this.op = 0.85;
    // trail: puffs left along the flight path, evenly spaced along the path
    for (let j = 0; j < 110; j++) {
      const kk = 0.004 + j * 0.005;                                   // fraction of the horizontal flight
      const u = 1 - Math.pow(1 - kk, 1 / 2.2);
      const tb = T.hit + u * (T.splash - T.hit), ab = t - tb;
      const lifeK = 0.75 + 0.25 * H(j, 41);
      if (ab < 0 || ab > lifeK) continue;
      const f = apeFlight(u).pos;
      const s = 4000 + j * 2.9;
      const R = (4.2 + 7 * ab) * (0.75 + 0.5 * H(s, 1)) * (1 + 1.5 * kk);
      const diss = smooth(lifeK * 0.25, lifeK, ab);
      this.cluster(this.tplS[j % 12], f[0] + (H(s, 2) - 0.5) * 5, f[1] + 30 + (H(s, 3) - 0.5) * 5, f[2], R, diss, s, Math.exp(-ab * 10) * 0.6, 2);
    }
    this.soft = false; this.op = 1;
  }

  // (4) debris and the house landing: soft, warm sunlit dust that hugs the ground (drawn in the soft pass)
  landingPuffs(t) {
    this.soft = true;
    for (let k = 0; k < this.landings.length; k++) {
      const L = this.landings[k], a = t - L.t, life = L.house ? 2.4 : 1.35 + 0.08 * L.s;
      if (a < 0 || a > life) continue;
      const s0 = 5000 + k * 31.1, n = L.house ? 12 : 6, sz = L.s * (L.house ? 0.6 : 0.5);
      const fade = 1 - smooth(life * 0.45, life, a);
      for (let j = 0; j < n; j++) {
        const s = s0 + j * 3.3, th = TAU * (j + 0.7 * H(s, 1)) / n, cs = Math.cos(th), sn = Math.sin(th);
        const e = 1 - Math.exp(-a * 5);
        const e2 = 1 - Math.exp(-a * 6);
        const rad = sz * (0.5 + (L.house ? 3.0 : 2.8) * e2) * (0.75 + 0.5 * H(s, 2));
        const R = sz * 0.5 * (0.6 + 0.8 * H(s, 3)) * (0.3 + 0.7 * (1 - Math.exp(-a * 8))) * (1 + 0.55 * a);
        const lifeK = life * (0.7 + 0.35 * H(s, 4)), diss = Math.max(0.1, smooth(lifeK * 0.3, lifeK, a));
        const cx = L.x + cs * rad, cz = L.z + sn * rad, gy = groundY(cx, cz);
        this.op = 0.74 * fade;
        this.cluster(this.tplG[(k + j) % 12], cx, gy + R * 0.12 + 0.22 * a, cz, R, diss, s, 0, 0, 1 + 0.35 * e, -a * 2.2, -sn, cs, gy, 0.75);
      }
      // a low, short column over the impact
      const R = sz * (L.house ? 0.72 : 0.5) * (0.3 + 0.7 * (1 - Math.exp(-a * 6))) * (1 + 0.45 * a);
      const diss = smooth(life * 0.15, life * 0.75, a);
      this.op = 0.66 * fade;
      this.cluster(this.tplS[k % 12], L.x, L.y + R * 0.3 + (L.house ? 1.3 : 0.8) * a, L.z, R, diss, s0, 0, 0, 1 + 0.3 * a, 0, 1, 0, L.y, 0.8);
    }
    this.soft = false; this.op = 1;
  }

  // (5) the meteor's impact smoke at the crystal
  meteorSmoke(t) {
    const a = t - T.impact;
    if (a < 0 || a > 1.6) return;
    const ape = this.ctx.get('ape');
    const E = ape ? ape.joint('crystal', this._v) : this._v.set(...LAYOUT.crystal);
    const Cc = ape ? ape.joint('chest', this._w) : this._w.set(...LAYOUT.apeChest);
    let ox = E.x - Cc.x, oy = E.y - Cc.y + 3, oz = E.z - Cc.z + 3; const ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
    const wind = [-2.2, 3.6, 0.8];
    if (a < 1.45) {
      for (let k = 0; k < 13; k++) {
        const s = 6000 + k * 4.1;
        let x = H(s, 1) * 2 - 1, y = H(s, 2) * 2 - 1, z = H(s, 3) * 2 - 1; const l = Math.hypot(x, y, z) || 1;
        x = x / l * 0.8 + ox; y = y / l * 0.8 + oy; z = z / l * 0.8 + oz; const l2 = Math.hypot(x, y, z) || 1;
        const dist = (4 + 11 * H(s, 4)) * (1 - Math.exp(-a * 4.5));
        const R = (1.7 + 1.6 * H(s, 5)) * (0.3 + 0.7 * (1 - Math.exp(-a * 6))) * (1 + 0.9 * a);
        const lifeK = 1.3 * (0.75 + 0.3 * H(s, 6)), diss = smooth(lifeK * 0.3, lifeK, a);
        this.cluster(this.tplS[k % 12], E.x + x / l2 * dist + wind[0] * a, E.y + y / l2 * dist + wind[1] * a, E.z + z / l2 * dist + wind[2] * a, R, diss, s, Math.exp(-a * 14) * 0.7, 1);
      }
    }
    // smoulder: small puffs keep rolling off the crystal, weaker and weaker
    const t0 = T.impact + 0.06, t1 = 3.0, dt = 1 / 36, life = 0.85;
    const i0 = Math.max(0, Math.ceil((t - life - t0) / dt)), i1 = Math.floor((Math.min(t, t1) - t0) / dt);
    for (let i = i0; i <= i1; i++) {
      const tb = t0 + i * dt, ab = t - tb;
      if (ab < 0) continue;
      const s = 6500 + i * 2.3, amp = 1 - 0.75 * (tb - t0) / (t1 - t0);
      const lifeK = life * (0.7 + 0.4 * H(s, 1));
      if (ab > lifeK) continue;
      const R = (1.0 + 1.0 * H(s, 2)) * amp * (0.4 + 0.6 * (1 - Math.exp(-ab * 5))) * (1 + 1.4 * ab);
      const diss = smooth(lifeK * 0.3, lifeK, ab);
      const sp = 3 + 3 * H(s, 3);
      this.cluster(this.tplT[i % 8], E.x + ox * (1.2 + sp * ab) + (wind[0] - 0.5) * ab + (H(s, 4) - 0.5) * 1.5,
        E.y + oy * (1.2 + sp * ab) + (wind[1] + 3) * ab, E.z + oz * (1.2 + sp * ab) + wind[2] * ab + (H(s, 5) - 0.5) * 1.5, R, diss, s, 0, 1);
    }
  }

  update(t, S) {
    const cam = this.ctx.camera;
    this.camPos.setFromMatrixPosition(cam.matrixWorld);
    cam.getWorldDirection(this.camFwd);
    const u = this.u, L = S.light;
    // light from the story (stylised: the key is the low sun lifted toward the zenith so cloud tops catch it)
    u.uSun.value.copy(L.sunDir);
    u.uKey.value.set(L.sunDir.x, L.sunDir.y + 0.95, L.sunDir.z).normalize();
    const k = L.sunIntensity / 2.6;
    u.uLit.value.setRGB(0.98, 0.62, 0.42).multiplyScalar(k);
    u.uRim.value.setRGB(1.65, 1.02, 0.62).multiplyScalar(k);
    this.uS.uLit.value.setRGB(0.86, 0.42, 0.17).multiplyScalar(k);
    this.uS.uRim.value.setRGB(1.1, 0.54, 0.21).multiplyScalar(k);
    const fog = this.ctx.scene.fog;
    if (fog) { u.uFogColor.value.copy(fog.color); u.uFogDensity.value = fog.density ?? 0; } else u.uFogDensity.value = 0;
    // gold aura light while the power-up runs (and the big flash at T.gold)
    const ape = this.ctx.get('ape');
    if (ape) ape.joint('chest', u.uGoldPos.value);
    const grounded = 1 - smooth(T.hit, T.hit + 0.15, t);
    const gi = (0.55 * S.power + 2.2 * S.goldFlash + 0.35 * S.gold * S.power) * grounded;
    u.uGoldCol.value.setRGB(1.0, 0.68, 0.22).multiplyScalar(gi);
    u.uGoldR.value = 40 + 25 * S.power;
    // cyan from the crystal right after the meteor hits
    if (ape) ape.joint('crystal', u.uCyanPos.value);
    const ci = S.impact >= 0 ? 2.4 * Math.exp(-S.impact * 2.5) + 0.35 * S.crystal * (t < 4.4 ? 1 : 0) : 0;
    u.uCyanCol.value.setRGB(0.35, 0.9, 1.0).multiplyScalar(ci);
    u.uCyanR.value = 6 + 6 * Math.exp(-Math.max(0, S.impact) * 3);
    const fc = S.flashColor;
    u.uFlash.value.setRGB(fc[0], fc[1], fc[2]).multiplyScalar(0.55 * S.flash);

    this.n = 0; this.ns = 0;
    this.soft = false; this.op = 1; this.thin = 0; this.capY = Infinity;
    this.lane = S.shot === 'C1';
    const c = [LAYOUT.ape[0], LAYOUT.ape[2]];
    this.meteorSmoke(t);
    // (1) the two shockwave rings: outer rolling wall + a slower inner billow that piles up round his legs
    this.ring(t, { t0: T.auraIgnite, c, n: 36, rMin: 13, rMax: 36, size: 4.8, speed: 3.0, grow: 0.25, life: 2.3, rise: 1.2, stagger: 0.07, seed: 11, tplOff: 0 });
    this.ring(t, { t0: T.auraIgnite + 0.05, c, n: 20, rMin: 11, rMax: 22, size: 5.2, speed: 2.2, grow: 0.25, life: 2.5, rise: 2.4, stagger: 0.1, seed: 211, tplOff: 3, tall: true });
    this.ring(t, { t0: T.gold, c, n: 60, rMin: 15, rMax: 120, size: 8.5, speed: 2.5, grow: 0.3, life: 2.9, rise: 1.6, stagger: 0.06, seed: 37, tplOff: 5 });
    this.ring(t, { t0: T.gold + 0.04, c, n: 30, rMin: 12, rMax: 45, size: 9.0, speed: 2.0, grow: 0.3, life: 3.1, rise: 3.6, stagger: 0.1, seed: 437, tplOff: 7, tall: true });
    // after the cut to E (13.0) whatever is left round his old spot goes soft, thins out and stays low
    if (t >= 13.0) { const lk = smooth(13.0, 13.85, t); this.soft = true; this.op = 0.75 * (1 - lk); this.thin = 0.15 + 0.6 * lk; this.capY = 40; }
    this.ring(t, { t0: T.hit + 0.02, c, n: 26, rMin: 10, rMax: 38, size: 4.5, speed: 3.0, grow: 0.4, life: 1.8, rise: 1.5, stagger: 0.05, seed: 777, tplOff: 2, small: true });
    // (2)
    this.powerDust(t);
    this.soft = false; this.op = 1; this.thin = 0; this.capY = Infinity;
    // (3)
    this.hitBurst(t);
    // (4)
    this.landingPuffs(t);

    const n = this.n;
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const at of this.attrs) { at.clearUpdateRanges(); at.addUpdateRange(0, Math.max(4, n * 4)); at.needsUpdate = true; }
    // the soft lobes, back to front (ties by emission order, so the order is a pure function of t)
    const ns = this.ns, idx = this.sIdx.subarray(0, ns), dist = this.sDist;
    for (let i = 0; i < ns; i++) idx[i] = i;
    idx.sort((a, b) => dist[b] - dist[a] || a - b);
    for (let j = 0; j < ns; j++) {
      const i = idx[j] * 4, o = j * 4;
      for (let q = 0; q < 4; q++) { this.sPos[o + q] = this.tPos[i + q]; this.sClu[o + q] = this.tClu[i + q]; this.sPar[o + q] = this.tPar[i + q]; }
    }
    this.geoS.instanceCount = ns;
    this.meshS.visible = ns > 0;
    for (const at of this.attrsS) { at.clearUpdateRanges(); at.addUpdateRange(0, Math.max(4, ns * 4)); at.needsUpdate = true; }
    this.count = n + ns;
  }
}