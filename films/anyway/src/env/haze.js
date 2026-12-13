// …anyway — the atmosphere (opt-in module "haze"): soft 3D volumes that sell depth and the magic hour. Not a post pass.
//  - ground-hugging haze banks: soft upright sheets over the lane end / plaza, the coast, the harbour and the city distance.
//    Density comes from world height (thick at the ground, thinning upward), the sheets are faded analytically where
//    they meet the ground or the sea (no hard intersection line), faded near the camera, and lit by the low sun with a
//    strong forward-scatter lobe: hot gold toward the sun, rose-lavender away from it. The power-up aura and the story
//    flashes light them too.
//  - the marine layer: a glowing bank of sea mist on the horizon (a ribbon ~5 km out), thick and hot under the sun.
//  - light shafts: in the lane (shot A) a true volumetric march through the sun's shadow map inside the lane's air box,
//    so the light comes exactly through the real gaps; over the bay (E, G) long soft beam volumes aligned with the
//    sunlight, so they fan out of the sun from any camera.
//  - dust motes / pollen near the camera in A and F: warm glints when backlit.
//  - two chimneys at the east end of the harbour with thin smoke plumes bent over by the offshore evening breeze.
// Everything is a pure function of t (and S). No state between frames, no Math.random.
import * as THREE from 'three';
import { LAYOUT, hash, clamp, smooth } from '../story.js';

const SEA = LAYOUT.seaLevel;
const WIND = new THREE.Vector3(0.42, 0, -1).normalize().multiplyScalar(4.2);     // the land breeze, m/s (toward the sea)
const PLUME_N = 150, PLUME_LIFE = 80;                                            // puffs per chimney, seconds
const STACKS = [[-226, 0, 12, 40, 1.0], [-238, 0, -6, 32, 0.65]];                  // x, y, z, height, strength
const LANE_BOX = { min: [-12.55, 0.3, 146], max: [-7.45, 13, 300] };

function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// four channels of tileable value-noise fbm (different seeds / octave sets), mipmapped
function noiseTexture(N = 256) {
  const data = new Uint8Array(N * N * 4);
  const sets = [[4, 8, 16, 32, 64], [8, 16, 32, 64, 128], [4, 8, 32, 64], [16, 32, 64, 128]];
  const acc = new Float32Array(N * N);
  for (let c = 0; c < 4; c++) {
    acc.fill(0);
    let amp = 1;
    sets[c].forEach((P, o) => {
      const R = rng(1013 + c * 97 + o * 13);
      const g = new Float32Array(P * P); for (let i = 0; i < P * P; i++) g[i] = R();
      for (let y = 0; y < N; y++) {
        const fy = (y / N) * P, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty), y0 = iy % P, y1 = (iy + 1) % P;
        for (let x = 0; x < N; x++) {
          const fx = (x / N) * P, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx), x0 = ix % P, x1 = (ix + 1) % P;
          acc[y * N + x] += amp * ((g[y0 * P + x0] * (1 - sx) + g[y0 * P + x1] * sx) * (1 - sy) + (g[y1 * P + x0] * (1 - sx) + g[y1 * P + x1] * sx) * sy);
        }
      }
      amp *= 0.55;
    });
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < N * N; i++) { mn = Math.min(mn, acc[i]); mx = Math.max(mx, acc[i]); }
    for (let i = 0; i < N * N; i++) data[i * 4 + c] = Math.round((255 * (acc[i] - mn)) / (mx - mn));
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// ------------------------------------------------------------------ shared GLSL
const COMMON = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyCol;
uniform vec3 uFogCol;
uniform float uFogDen;
uniform float uSea;
uniform float uTime;
uniform vec4 uFlash;
uniform vec4 uAura;
uniform sampler2D uNoise;
float hgP(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566 * pow(max(1.0 + g2 - 2.0 * g * c, 1e-3), 1.5)); }
// light the haze scatters toward the eye along view direction V: the low sun (strong forward lobe) + the sky
vec3 scatterCol(vec3 V, float amb) {
  float c = dot(V, uSunDir);
  float ph = min(hgP(c, 0.76) * 2.0, 5.0) + hgP(c, 0.3) * 1.3 + 0.05;
  return uSunCol * ph + uSkyCol * amb;
}
// the sea's mirrored camera sits below the water: evaluate fades as the real eye would
vec3 eyeOf(inout vec3 P) { vec3 C = cameraPosition; if (C.y < uSea) { C.y = 2.0 * uSea - C.y; P.y = 2.0 * uSea - P.y; } return C; }
// 0 where a sheet meets the ground plane y = gy (along the view ray), 1 once it is 'soft' metres in front of it
float groundFade(vec3 P, float gy, float soft) {
  vec3 C = eyeOf(P);
  vec3 D = P - C; float s = length(D); D /= max(s, 1e-3);
  if (D.y > -1e-5) return 1.0;
  return smoothstep(0.0, soft, (gy - C.y) / D.y - s);
}
float fogK(float d) { float k = uFogDen * d; return 1.0 - exp(-k * k); }
vec3 glowAdd(vec3 P) {
  float d = length(P - uAura.xyz);
  return vec3(1.7, 1.05, 0.35) * uAura.w / (1.0 + d * d / 4900.0) + uFlash.rgb * uFlash.a;
}
`;

// ------------------------------------------------------------------ haze banks
const BANK_VS = /* glsl */`
attribute vec3 iPos;
attribute vec4 iDat;    // half width, half height, scale height, alpha
attribute vec2 iSeed;   // seed, zone
uniform float uTime;
uniform vec4 uZone;
varying vec3 vW;
varying vec2 vQ;
varying vec4 vD;
varying float vA;
void main() {
  vec3 c = iPos + vec3(${WIND.x.toFixed(4)}, 0.0, ${WIND.z.toFixed(4)}) * uTime * 0.5;
  vec2 f = normalize(cameraPosition.xz - c.xz + vec2(1e-4, 0.0));
  vec3 rgt = vec3(f.y, 0.0, -f.x);
  vec3 W = c + rgt * position.x * iDat.x + vec3(0.0, position.y * iDat.y, 0.0);
  int z = int(iSeed.y + 0.5);
  float zm = z == 0 ? uZone.x : (z == 1 ? uZone.y : (z == 2 ? uZone.z : uZone.w));
  vA = iDat.w * zm;
  vW = W; vQ = position.xy; vD = vec4(iDat.xyz, iSeed.x);
  gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(W, 1.0) : vec4(9.0, 9.0, 9.0, 1.0);
}
`;
const BANK_FS = COMMON + /* glsl */`
varying vec3 vW;
varying vec2 vQ;
varying vec4 vD;
varying float vA;
void main() {
  float ex = 1.0 - smoothstep(0.2, 1.0, abs(vQ.x));
  float ey = smoothstep(-1.0, -0.7, vQ.y) * (1.0 - smoothstep(0.0, 1.0, vQ.y));
  float h = max(vW.y, 0.0);
  float prof = exp(-h / vD.z);
  vec2 nu = vec2(vQ.x * 0.55 + vD.w * 7.31 + uTime * 0.004, vQ.y * 0.22 + vD.w * 3.17);
  float n1 = texture2D(uNoise, nu).r;
  float n2 = texture2D(uNoise, nu * vec2(2.7, 3.3) + vec2(0.31, 0.77)).g;
  float wisp = smoothstep(0.2, 0.95, n1 * 0.75 + n2 * 0.4);
  float dens = prof * ex * ey * (0.5 + 0.7 * wisp);
  vec3 dv = vW - cameraPosition;
  float dist = length(dv);
  float nearF = smoothstep(vD.x * 0.7, vD.x * 2.2, dist);
  float a = dens * vA * nearF * groundFade(vW, 0.0, 6.0 + dist * 0.12);
  if (a < 0.001) discard;
  vec3 col = scatterCol(dv / dist, 0.75) + glowAdd(vW);
  col = mix(col, uFogCol * 1.05, fogK(dist) * 0.6);
  gl_FragColor = vec4(col * a, a);
}
`;

// ------------------------------------------------------------------ marine layer
const MARINE_VS = /* glsl */`
attribute float aAz;
varying vec3 vW;
varying float vAz;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vAz = aAz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const MARINE_FS = COMMON + /* glsl */`
uniform float uMarine;
varying vec3 vW;
varying float vAz;
void main() {
  vec3 V = normalize(vW - cameraPosition);
  float hy = vW.y - uSea;
  vec2 hv = normalize(V.xz), hs = normalize(uSunDir.xz);
  float ca = max(dot(hv, hs), 0.0);
  float hot = pow(ca, 60.0), warm = pow(ca, 10.0), wide = pow(ca, 2.5);
  float n1 = texture2D(uNoise, vec2(vAz * 2.1 + uTime * 0.0015, 0.13)).r;
  float n2 = texture2D(uNoise, vec2(vAz * 9.0 - uTime * 0.002, 0.57)).g;
  float top = (70.0 + 170.0 * n1 * n1 + 50.0 * n2) * (1.0 - 0.45 * warm);
  float prof = exp(-max(hy, 0.0) / (top * 0.55)) * (1.0 - smoothstep(top * 0.5, top * 1.05, hy));
  float st = texture2D(uNoise, vec2(vAz * 30.0, hy * 0.01 + 0.3)).b;
  prof *= 0.7 + 0.6 * st;
  float a = prof * uMarine * (0.62 + 0.3 * wide) * groundFade(vW, uSea, 1400.0);
  if (a < 0.001) discard;
  vec3 col = mix(vec3(0.74, 0.46, 0.58), vec3(1.3, 0.64, 0.42), wide) + vec3(2.4, 1.1, 0.4) * warm + vec3(3.4, 1.8, 0.8) * hot;
  col += uFlash.rgb * uFlash.a * 0.5;
  gl_FragColor = vec4(col * a, a);
}
`;

// ------------------------------------------------------------------ bay light shafts (beam volumes along the sunlight)
const BEAM_VS = /* glsl */`
attribute vec3 iQ;
attribute vec4 iB;     // radius, s0, s1, seed
attribute float iK;    // strength
uniform vec3 uL;
varying float vSide;
varying float vAlong;
varying vec3 vW;
varying float vSeed;
varying float vK;
void main() {
  float u = position.y * 0.5 + 0.5;
  vec3 A = iQ + uL * mix(iB.y, iB.z, u);
  vec3 w = normalize(cross(uL, cameraPosition - A));
  vec3 W = A + w * position.x * iB.x * (0.65 + 0.7 * u);
  vSide = position.x; vAlong = u; vW = W; vSeed = iB.w; vK = iK;
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
}
`;
const BEAM_FS = COMMON + /* glsl */`
uniform float uBeam;
varying float vSide;
varying float vAlong;
varying vec3 vW;
varying float vSeed;
varying float vK;
void main() {
  float sd = 1.0 - smoothstep(0.0, 1.0, abs(vSide)); sd *= sd;
  float al = smoothstep(0.0, 0.2, vAlong) * (1.0 - smoothstep(0.7, 1.0, vAlong));
  float n = texture2D(uNoise, vec2(vAlong * 4.0 - uTime * 0.012 + vSeed, vSeed * 3.7 + vSide * 0.04)).r;
  float n2 = texture2D(uNoise, vec2(vAlong * 13.0 + vSeed * 1.3, vSeed * 1.9 + vSide * 0.1)).a;
  vec3 dv = vW - cameraPosition;
  float dist = length(dv);
  float c = dot(dv / dist, uSunDir);
  float ph = min(hgP(c, 0.8), 3.0) + 0.03;
  vec3 col = uSunCol * ph * sd * al * smoothstep(0.05, 0.8, n) * (0.6 + 0.6 * n2) * vK * uBeam * (1.0 - 0.45 * fogK(dist));
  gl_FragColor = vec4(col, 1.0);
}
`;

// ------------------------------------------------------------------ lane shafts: march through the sun's shadow map
const LANE_VS = /* glsl */`
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const LANE_FS = COMMON + /* glsl */`
uniform sampler2DShadow uShadow;
uniform mat4 uShadowM;
uniform vec3 uBoxMin;
uniform vec3 uBoxMax;
uniform float uLane;
varying vec3 vW;
void main() {
  if (uLane <= 0.0) discard;
  vec3 C = cameraPosition;
  vec3 D = vW - C; float tExit = length(D); D /= tExit;
  vec3 iv = 1.0 / D;
  vec3 t0 = (uBoxMin - C) * iv, t1 = (uBoxMax - C) * iv;
  vec3 tn = min(t0, t1);
  float tEnter = max(max(max(tn.x, tn.y), tn.z), 0.05);
  float len = tExit - tEnter;
  if (len <= 0.0) discard;
  const int N = 48;
  float dt = len / float(N);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float acc = 0.0;
  for (int i = 0; i < N; i++) {
    vec3 P = C + D * (tEnter + (float(i) + j) * dt);
    vec4 sc = uShadowM * vec4(P, 1.0);
    sc.xyz /= sc.w;
    float lit = 0.0;
    if (sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0) lit = texture(uShadow, vec3(sc.xy, sc.z + 0.0003));
    float wx = smoothstep(uBoxMin.x, uBoxMin.x + 0.7, P.x) * (1.0 - smoothstep(uBoxMax.x - 0.7, uBoxMax.x, P.x));
    float wz = smoothstep(uBoxMin.z, uBoxMin.z + 14.0, P.z) * (1.0 - smoothstep(uBoxMax.z - 6.0, uBoxMax.z, P.z));
    float wy = 1.0 - smoothstep(uBoxMax.y - 6.0, uBoxMax.y, P.y);
    float n = texture2D(uNoise, vec2(P.z * 0.021 + uTime * 0.018 + P.x * 0.05, P.y * 0.09 + P.x * 0.031)).r;
    float dens = (0.35 + exp(-P.y / 2.6)) * wx * wy * wz * (0.35 + 1.1 * n);
    acc += lit * dens * dt;
  }
  float c = dot(D, uSunDir);
  vec3 col = uSunCol * (min(hgP(c, 0.72), 4.0) + 0.04) * acc * uLane;
  gl_FragColor = vec4(col, 1.0);
}
`;

// ------------------------------------------------------------------ smoke plumes
const PLUME_VS = /* glsl */`
attribute vec4 iP;     // stack, phase, seed, -
uniform float uTime;
uniform vec4 uStack0;
uniform vec4 uStack1;
uniform vec3 uWind;
uniform float uLife;
varying vec2 vQ;
varying vec3 vW;
varying float vA;
varying float vAge;
varying float vSeed;
void main() {
  vec4 st = iP.x < 0.5 ? uStack0 : uStack1;
  float age = mod(uTime + iP.y * uLife + iP.x * 7.3, uLife);
  float te = uTime - age;
  float rise = (22.0 + 10.0 * iP.x) * (1.0 - exp(-age / 7.0)) + (0.45 - 0.2 * iP.x) * age;
  vec3 sideV = normalize(vec3(-uWind.z, 0.0, uWind.x));
  vec3 wv = uWind + sideV * (iP.x - 0.5) * 1.1;
  vec3 p = st.xyz + vec3(0.0, rise, 0.0) + wv * age * smoothstep(0.0, 6.0, age + 2.0);
  float sig = 0.45 * age + 0.3;
  p += sideV * sig * (0.6 * sin(te * 0.17 + iP.x * 3.0) + 0.4 * sin(te * 0.43 + 1.3 + iP.x * 5.0));
  p.y += sig * 0.5 * (0.6 * sin(te * 0.23 + 2.1 + iP.x * 2.0) + 0.4 * sin(te * 0.57 + 0.4));
  p += (vec3(fract(iP.z * 13.7), fract(iP.z * 7.31), fract(iP.z * 3.97)) - 0.5) * sig * 1.1;
  float r = 0.9 + 0.75 * pow(age, 0.85);
  vec3 toC = normalize(cameraPosition - p);
  vec3 rg = normalize(cross(vec3(0.0, 1.0, 0.0), toC));
  vec3 up = cross(toC, rg);
  float ang = iP.z * 6.2832 + age * 0.04 * (fract(iP.z * 5.3) - 0.5);
  vec2 q = vec2(cos(ang) * position.x - sin(ang) * position.y, sin(ang) * position.x + cos(ang) * position.y);
  vec3 W = p + (rg * q.x + up * q.y) * r;
  vQ = position.xy; vW = W; vAge = age; vSeed = iP.z;
  float spacing = length(uWind) * uLife / ${PLUME_N}.0 + 0.3;
  float column = 0.42 * exp(-age / 20.0);
  vA = st.w * min(0.35, column * spacing / (2.0 * r)) * smoothstep(0.0, 1.0, age) * (1.0 - smoothstep(uLife * 0.75, uLife, age));
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
}
`;
const PLUME_FS = COMMON + /* glsl */`
varying vec2 vQ;
varying vec3 vW;
varying float vA;
varying float vAge;
varying float vSeed;
void main() {
  float r = length(vQ);
  if (r > 1.0) discard;
  float n = texture2D(uNoise, vQ * 0.33 + vec2(vSeed * 7.1, vSeed * 3.3)).r;
  float n2 = texture2D(uNoise, vQ * 0.8 + vec2(vSeed * 2.3, 0.5)).a;
  float d = smoothstep(1.0, 0.05, r + (n - 0.5) * 0.9) * smoothstep(0.15, 0.75, n2 * 0.8 + n * 0.4);
  float a = d * vA;
  if (a < 0.001) discard;
  vec3 dv = vW - cameraPosition;
  float dist = length(dv);
  vec3 col = scatterCol(dv / dist, 0.8) * mix(vec3(0.30, 0.28, 0.32), vec3(0.62, 0.58, 0.66), smoothstep(0.0, 10.0, vAge)) + glowAdd(vW);
  col = mix(col, uFogCol, fogK(dist) * 0.6);
  gl_FragColor = vec4(col * a, a);
}
`;

// ------------------------------------------------------------------ motes
const MOTE_VS = /* glsl */`
attribute vec4 aR;
attribute float aSet;
uniform float uTime;
uniform vec3 uBoxMin0;
uniform vec3 uBoxSize0;
uniform vec3 uBoxMin1;
uniform vec3 uBoxSize1;
uniform vec2 uMoteAmt;
uniform vec2 uMoteSize;
uniform float uPx;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyCol;
varying float vA;
varying vec3 vC;
float hgM(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566 * pow(max(1.0 + g2 - 2.0 * g * c, 1e-3), 1.5)); }
void main() {
  bool s1 = aSet > 0.5;
  vec3 bmin = s1 ? uBoxMin1 : uBoxMin0;
  vec3 bs = s1 ? uBoxSize1 : uBoxSize0;
  float amt = s1 ? uMoteAmt.y : uMoteAmt.x;
  float ph = aR.w * 6.2832;
  vec3 drift = vec3(0.30, 0.05, -0.22) * uTime;
  vec3 sw = vec3(sin(uTime * 0.7 + ph) * 0.22, sin(uTime * 0.9 + ph * 1.3) * 0.16 + sin(uTime * 2.1 + ph * 3.0) * 0.03, cos(uTime * 0.6 + ph * 0.7) * 0.22);
  vec3 u = fract(aR.xyz + (drift + sw) / bs);
  vec3 P = bmin + u * bs;
  vec3 e = smoothstep(vec3(0.0), vec3(0.15), u) * (1.0 - smoothstep(vec3(0.85), vec3(1.0), u));
  vec4 mv = viewMatrix * vec4(P, 1.0);
  float dist = max(-mv.z, 0.05);
  float sizeM = mix(0.004, 0.011, fract(aR.w * 17.3)) * (s1 ? uMoteSize.y : uMoteSize.x);
  float px = sizeM * uPx / dist;
  float ps = clamp(px * 2.0, 2.0, 26.0);
  vec3 V = normalize(P - cameraPosition);
  float c = dot(V, uSunDir);
  float tw = 0.55 + 0.45 * pow(0.5 + 0.5 * sin(uTime * (2.0 + 3.0 * fract(aR.w * 7.7)) + ph * 5.0), 6.0);
  vC = (uSunCol * (min(hgM(c, 0.55), 3.0) * 0.9 + 0.12) + uSkyCol * 0.25) * tw;
  vA = amt * e.x * e.y * e.z * min(1.0, (px * 2.0) / ps) * (px * 2.0 > 26.0 ? 0.5 : 1.0) * smoothstep(0.25, 0.8, dist);
  gl_PointSize = ps;
  gl_Position = vA > 0.0 ? projectionMatrix * mv : vec4(9.0, 9.0, 9.0, 1.0);
}
`;
const MOTE_FS = /* glsl */`
varying float vA;
varying vec3 vC;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float a = vA * (exp(-r2 * 5.0) * 0.9 + 0.1 * (1.0 - r2));
  gl_FragColor = vec4(vC * a, a);
}
`;

// per-shot amounts. zone: [lane end + plaza, coast band, city distance, harbour]
const SHOT_AMT = {
  A: { zone: [1.0, 0.7, 0.0, 0.0], marine: 1, beam: 0, lane: 1, motes: [1, 0] },
  B: { zone: [0.0, 0.6, 0.5, 0.5], marine: 1, beam: 0.35, lane: 0, motes: [0, 0] },
  C1: { zone: [0.3, 0.8, 0.8, 0.6], marine: 1, beam: 0, lane: 0, motes: [0, 0] },
  C2: { zone: [0.0, 0.8, 0.8, 0.6], marine: 1, beam: 0, lane: 0, motes: [0, 0] },
  C3: { zone: [0.0, 1.0, 1.0, 1.0], marine: 1, beam: 0.35, lane: 0, motes: [0, 0] },
  D: { zone: [0.0, 0.9, 0.9, 0.8], marine: 1, beam: 0.35, lane: 0, motes: [0, 0] },
  E: { zone: [0.0, 0.8, 0.8, 1.0], marine: 1, beam: 1, lane: 0, motes: [0, 0] },
  F: { zone: [0.0, 0.9, 0.9, 0.8], marine: 1, beam: 0.45, lane: 0, motes: [0, 1] },
  G: { zone: [0.0, 0.8, 0.8, 1.0], marine: 1, beam: 1, lane: 0, motes: [0, 0] },
};

function instQuad(segX, segY, attrs, n, center, radius) {
  const base = new THREE.PlaneGeometry(2, 2, segX, segY);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.getAttribute('position'));
  for (const [name, arr, size] of attrs) g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, size));
  g.instanceCount = n;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...center), radius);
  return g;
}

export default class Haze {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.root.name = 'haze';
    ctx.scene.add(this.root);
    this.noise = noiseTexture(256);
    this.U = {
      uSunDir: { value: new THREE.Vector3(-0.22, 0.035, -1).normalize() }, uSunCol: { value: new THREE.Color() },
      uSkyCol: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFogDen: { value: 0.00085 },
      uSea: { value: SEA }, uTime: { value: 0 }, uFlash: { value: new THREE.Vector4() }, uAura: { value: new THREE.Vector4(0, 34, 30, 0) },
      uNoise: { value: this.noise },
    };
    this.buildBanks();
    this.buildMarine();
    this.buildBeams();
    this.buildLane();
    this.buildStacks();
    this.buildPlumes();
    this.buildMotes();
  }

  mat(vs, fs, extra = {}, opts = {}) {
    return new THREE.ShaderMaterial({
      uniforms: { ...this.U, ...extra }, vertexShader: vs, fragmentShader: fs,
      transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: opts.additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      side: opts.side ?? THREE.DoubleSide,
    });
  }

  buildBanks() {
    const R = rng(4242);
    const list = [];
    const add = (zone, n, x0, x1, z0, z1, wMin, wMax, hsMin, hsMax, aMin, aMax, skip) => {
      for (let i = 0, guard = 0; i < n && guard < n * 20; guard++) {
        const x = x0 + (x1 - x0) * R(), z = z0 + (z1 - z0) * R();
        if (skip && skip(x, z)) continue;
        const hw = wMin + (wMax - wMin) * R();
        const hs = hsMin + (hsMax - hsMin) * R();
        const hh = Math.max(hs * 2.4, hw * 0.16);
        list.push([x, hh * 0.62 - hs * 0.2, z, hw, hh, hs, aMin + (aMax - aMin) * R(), R(), zone]);
        i++;
      }
    };
    const inLane = (x, z) => Math.abs(x + 10) < 22 && z > 128;
    add(0, 26, -50, 30, 64, 168, 9, 24, 2.0, 5.0, 0.10, 0.20, (x, z) => Math.abs(x + 10) < 4 && z > 135);
    add(0, 10, -60, 60, 36, 70, 14, 30, 2.5, 5.0, 0.08, 0.15);
    add(1, 46, -700, 800, -40, 46, 45, 120, 3.0, 8.0, 0.06, 0.12);
    add(2, 70, -750, 850, 70, 1000, 70, 180, 5.0, 16.0, 0.08, 0.16, inLane);
    add(3, 16, -720, -190, -230, 30, 30, 70, 3.0, 8.0, 0.10, 0.20);
    const n = list.length;
    const P = new Float32Array(n * 3), D = new Float32Array(n * 4), S = new Float32Array(n * 2);
    list.forEach((b, i) => { P.set([b[0], b[1], b[2]], i * 3); D.set([b[3], b[4], b[5], b[6]], i * 4); S.set([b[7], b[8]], i * 2); });
    const g = instQuad(1, 1, [['iPos', P, 3], ['iDat', D, 4], ['iSeed', S, 2]], n, [0, 10, 120], 900);
    this.bankMat = this.mat(BANK_VS, BANK_FS, { uZone: { value: new THREE.Vector4(1, 1, 1, 1) } });
    const m = new THREE.Mesh(g, this.bankMat);
    m.frustumCulled = false; m.renderOrder = -2; m.name = 'haze.banks';
    this.root.add(m);
    this.banks = m;
  }

  buildMarine() {
    const NA = 360, R = 3600, cz = 150, a0 = -78 * Math.PI / 180, a1 = 72 * Math.PI / 180, y0 = -120, y1 = 420;
    const pos = [], az = [], idx = [];
    for (let i = 0; i <= NA; i++) {
      const a = a0 + (a1 - a0) * (i / NA);
      const x = Math.sin(a) * R, z = cz - Math.cos(a) * R;
      pos.push(x, y0, z, x, y1, z); az.push(a, a);
      if (i < NA) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aAz', new THREE.Float32BufferAttribute(az, 1));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-800, 0, -3400), 4200);
    this.marineMat = this.mat(MARINE_VS, MARINE_FS, { uMarine: { value: 1 } });
    const m = new THREE.Mesh(g, this.marineMat);
    m.frustumCulled = false; m.renderOrder = -10; m.name = 'haze.marine';
    this.root.add(m);
  }

  buildBeams() {
    const L = this.U.uSunDir.value.clone().negate();
    const X = new THREE.Vector3(L.z, 0, -L.x).normalize();
    const Y = new THREE.Vector3().crossVectors(X, L).normalize();
    if (Y.y < 0) Y.negate();
    const ref = new THREE.Vector3(-55, 22, 140);
    const R = rng(777);
    const n = 18;
    const Q = new Float32Array(n * 3), B = new Float32Array(n * 4), K = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const phi = (14 + 152 * ((i + R() * 0.8) / n)) * Math.PI / 180;
      const m = 45 + 330 * Math.pow(R(), 1.3);
      const q = ref.clone().addScaledVector(X, Math.cos(phi) * m).addScaledVector(Y, Math.sin(phi) * m * 0.75);
      Q.set([q.x, q.y, q.z], i * 3);
      B.set([14 + 40 * R(), -3200 - 1500 * R(), -220 - 200 * R(), R() * 10], i * 4);
      K[i] = 0.35 + 0.65 * R();
    }
    const g = instQuad(1, 24, [['iQ', Q, 3], ['iB', B, 4], ['iK', K, 1]], n, [-1000, 200, -4000], 6000);
    this.beamMat = this.mat(BEAM_VS, BEAM_FS, { uL: { value: L }, uBeam: { value: 0 } }, { additive: true });
    const m = new THREE.Mesh(g, this.beamMat);
    m.frustumCulled = false; m.renderOrder = -6; m.name = 'haze.beams';
    this.root.add(m);
    this.beams = m;
  }

  buildLane() {
    const { min, max } = LANE_BOX;
    const g = new THREE.BoxGeometry(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
    g.translate((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    this.laneMat = this.mat(LANE_VS, LANE_FS, {
      uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uLane: { value: 0 },
      uBoxMin: { value: new THREE.Vector3(...min) }, uBoxMax: { value: new THREE.Vector3(...max) },
    }, { additive: true, side: THREE.BackSide });
    const m = new THREE.Mesh(g, this.laneMat);
    m.frustumCulled = false; m.renderOrder = 4; m.name = 'haze.lane';
    const film = this.ctx.film, U = this.laneMat.uniforms;
    m.onBeforeRender = (r, s, cam) => {
      const sh = film?.sun?.shadow;
      const ok = cam === this.ctx.camera && sh?.map?.depthTexture;
      U.uShadow.value = ok ? sh.map.depthTexture : null;
      if (ok) U.uShadowM.value.copy(sh.matrix);
      U.uLane.value = ok ? this.laneAmt : 0;
    };
    this.root.add(m);
    this.lane = m;
    this.laneAmt = 0;
  }

  buildStacks() {
    const parts = [];
    const red = new THREE.Color(0xb8362a), wht = new THREE.Color(0xe9e4da), conc = new THREE.Color(0x9a948b), soot = new THREE.Color(0x2c2826);
    for (const [x, y, z, H] of STACKS) {
      const r0 = 1.75, r1 = 1.12, pts = [];
      pts.push(new THREE.Vector2(0.01, 0), new THREE.Vector2(r0 + 0.5, 0), new THREE.Vector2(r0 + 0.5, 0.9), new THREE.Vector2(r0 + 0.08, 1.05));
      for (let i = 1; i <= 24; i++) { const k = i / 24; pts.push(new THREE.Vector2(r0 + (r1 - r0) * k, 1.05 + k * (H - 1.4))); }
      pts.push(new THREE.Vector2(r1 + 0.16, H - 0.3), new THREE.Vector2(r1 + 0.16, H), new THREE.Vector2(r1 - 0.12, H), new THREE.Vector2(r1 - 0.12, H - 1.2));
      const g = new THREE.LatheGeometry(pts, 28);
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const py = g.attributes.position.getY(i), px = g.attributes.position.getX(i), pz = g.attributes.position.getZ(i);
        const u = py / H;
        let c = conc.clone();
        if (u > 0.58) c = Math.floor((u - 0.58) / (0.42 / 6)) % 2 === 0 ? red.clone() : wht.clone();
        c.lerp(soot, smooth(H - 3.5, H, py) * 0.85);
        c.multiplyScalar(0.86 + 0.14 * hash(Math.floor(py * 1.3) + x) - 0.12 * smooth(1.2, 0, py));
        const streak = 0.5 + 0.5 * Math.sin(Math.atan2(pz, px) * 9 + x);
        c.multiplyScalar(1 - 0.07 * streak * (1 - u));
        col.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.translate(x, y, z);
      parts.push(g);
      const yr = H * 0.56, rr = r0 + (r1 - r0) * 0.56;
      const ring = new THREE.TorusGeometry(rr + 0.55, 0.12, 6, 32); ring.rotateX(Math.PI / 2); ring.translate(x, y + yr, z);
      const rail = new THREE.TorusGeometry(rr + 0.6, 0.04, 4, 32); rail.rotateX(Math.PI / 2); rail.translate(x, y + yr + 1.0, z);
      for (const gg of [ring, rail]) { gg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gg.attributes.position.count * 3).fill(0.3), 3)); parts.push(gg); }
    }
    const merged = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    for (const g of merged) if (!g.attributes.normal) g.computeVertexNormals();
    const geo = new THREE.BufferGeometry();
    const cat = (name, size) => { let len = 0; for (const g of merged) len += g.attributes[name].count * size; const a = new Float32Array(len); let o = 0; for (const g of merged) { a.set(g.attributes[name].array, o); o += g.attributes[name].count * size; } return new THREE.BufferAttribute(a, size); };
    geo.setAttribute('position', cat('position', 3)); geo.setAttribute('normal', cat('normal', 3)); geo.setAttribute('color', cat('color', 3));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0 }));
    m.castShadow = true; m.receiveShadow = true; m.name = 'haze.stacks';
    this.root.add(m);
  }

  buildPlumes() {
    const n = PLUME_N * 2, P = new Float32Array(n * 4), R = rng(99);
    for (let s = 0; s < 2; s++) for (let i = 0; i < PLUME_N; i++) P.set([s, i / PLUME_N, R(), 0], (s * PLUME_N + i) * 4);
    const g = instQuad(1, 1, [['iP', P, 4]], n, [-150, 60, -150], 400);
    const top = (k) => new THREE.Vector4(STACKS[k][0], STACKS[k][1] + STACKS[k][3] + 0.3, STACKS[k][2], STACKS[k][4]);
    this.plumeMat = this.mat(PLUME_VS, PLUME_FS, { uStack0: { value: top(0) }, uStack1: { value: top(1) }, uWind: { value: WIND.clone() }, uLife: { value: PLUME_LIFE } });
    const m = new THREE.Mesh(g, this.plumeMat);
    m.frustumCulled = false; m.renderOrder = -1; m.name = 'haze.plumes';
    this.root.add(m);
  }

  buildMotes() {
    const nA = 700, nF = 500, n = nA + nF, R = rng(31337);
    const pos = new Float32Array(n * 3), r4 = new Float32Array(n * 4), set = new Float32Array(n);
    for (let i = 0; i < n; i++) { r4.set([R(), R(), R(), R()], i * 4); set[i] = i < nA ? 0 : 1; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(r4, 4));
    g.setAttribute('aSet', new THREE.BufferAttribute(set, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e5);
    const U = this.U;
    this.moteMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: U.uTime, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol,
        uBoxMin0: { value: new THREE.Vector3(-12.6, 0.2, 262) }, uBoxSize0: { value: new THREE.Vector3(5.2, 6.5, 34) },
        uBoxMin1: { value: new THREE.Vector3(52, 42, 90) }, uBoxSize1: { value: new THREE.Vector3(24, 22, 44) },
        uMoteAmt: { value: new THREE.Vector2(0, 0) }, uMoteSize: { value: new THREE.Vector2(1.6, 7.0) }, uPx: { value: 1000 },
      },
      vertexShader: MOTE_VS, fragmentShader: MOTE_FS, transparent: true, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
    });
    const m = new THREE.Points(g, this.moteMat);
    m.frustumCulled = false; m.renderOrder = 6; m.name = 'haze.motes';
    const amt = this.moteMat.uniforms.uMoteAmt, zero = new THREE.Vector2(0, 0);
    m.onBeforeRender = (r, s, cam) => { amt.value.copy(cam === this.ctx.camera ? this.moteAmt : zero); };
    this.moteAmt = new THREE.Vector2(0, 0);
    this.root.add(m);
  }

  update(t, S) {
    const L = S.light, U = this.U;
    U.uTime.value = t;
    U.uSunDir.value.copy(L.sunDir).normalize();
    U.uSunCol.value.copy(L.sunColor).multiplyScalar(L.sunIntensity);
    U.uSkyCol.value.copy(L.skyColor).multiplyScalar(L.hemiIntensity * 0.9);
    U.uFogCol.value.copy(L.fogColor); U.uFogDen.value = L.fogDensity;
    const fc = S.flashColor ?? [1, 1, 1];
    U.uFlash.value.set(fc[0] * 0.8, fc[1] * 0.8, fc[2] * 0.8, S.flash ?? 0);
    U.uAura.value.set(0, 34, 30, 0.35 * (S.power ?? 0) + 0.25 * (S.goldFlash ?? 0));
    const a = SHOT_AMT[S.shot] ?? SHOT_AMT.G;
    this.bankMat.uniforms.uZone.value.set(...a.zone);
    this.marineMat.uniforms.uMarine.value = a.marine;
    this.beamMat.uniforms.uBeam.value = a.beam * 0.35;
    this.beams.visible = a.beam > 0;
    this.laneAmt = a.lane * 0.07;
    this.lane.visible = a.lane > 0;
    this.moteAmt.set(a.motes[0], a.motes[1]);
    const cam = this.ctx.camera;
    this.moteMat.uniforms.uPx.value = this.ctx.H / (2 * Math.tan((cam.fov * Math.PI) / 360));
  }
}