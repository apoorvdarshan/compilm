// env/sky_c.js — the magic-hour sky, take C: raymarched volumetric cumulus.
//
//  • A big dome that follows whichever camera draws it (onBeforeRender moves it there; no xyww trick, no depth writes,
//    drawn first). Clear sky is analytic: hot gold→orange→pink horizon toward the sun, Belt-of-Venus pink-lavender
//    away from it, deep blue-violet zenith, Mie glow and a limb-darkened sun disc. High cirrus is a 2-D layer at full res.
//  • Cumulus: a slab of noise density (Perlin-Worley shape + Worley erosion from a tileable 64³ texture built at init,
//    coverage and tower height from a 2-D weather map plus a few designed massifs), marched front to back with jittered
//    steps, Beer-Powder sun light toward a slightly lowered "cloud sun" (so undersides glow at magic hour), a 3-octave
//    multiple-scattering approximation, height-graded lavender ambient and aerial perspective into the horizon haze.
//    For the main camera the clouds are marched once per (sub)frame at half resolution into a texture (update()); any
//    other camera (the sea's mirrored reflection camera, the PMREM cube) marches directly with fewer steps.
//  • Power-up: a vortex ring of cloud condenses ~400–1000 m above the ape as S.power rises, rotating differentially,
//    lit from below by the golden aura (S.gold) and flickering with S.flash (in the flash's colour); the deck above it
//    opens into an eye with a gold glow.
//  • this.envMap: PMREM of this sky (clouds included, sun disc left out) computed once in init().
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const N3 = 64, N2 = 256;
const CLOUD_SCALE = 0.5;          // cloud pass resolution relative to the frame

// ---------------------------------------------------------------- noise textures (built once, seeded) ----------------
function hashU(x, y, z, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177) + Math.imul(s | 0, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
const GR = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function perlin3(x, y, z, P, seed) {   // tileable with period P lattice cells
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = fade(xf), v = fade(yf), w = fade(zf);
  const g = (ix, iy, iz, dx, dy, dz) => {
    const G = GR[(hashU(((ix % P) + P) % P, ((iy % P) + P) % P, ((iz % P) + P) % P, seed) * 12) | 0];
    return G[0] * dx + G[1] * dy + G[2] * dz;
  };
  const l = (a, b, t) => a + (b - a) * t;
  const x00 = l(g(xi, yi, zi, xf, yf, zf), g(xi + 1, yi, zi, xf - 1, yf, zf), u);
  const x10 = l(g(xi, yi + 1, zi, xf, yf - 1, zf), g(xi + 1, yi + 1, zi, xf - 1, yf - 1, zf), u);
  const x01 = l(g(xi, yi, zi + 1, xf, yf, zf - 1), g(xi + 1, yi, zi + 1, xf - 1, yf, zf - 1), u);
  const x11 = l(g(xi, yi + 1, zi + 1, xf, yf - 1, zf - 1), g(xi + 1, yi + 1, zi + 1, xf - 1, yf - 1, zf - 1), u);
  return l(l(x00, x10, v), l(x01, x11, v), w);
}
function worleyGrid(C, seed) {
  const f = new Float32Array(C * C * C * 3);
  for (let z = 0; z < C; z++) for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const i = ((z * C + y) * C + x) * 3;
    f[i] = hashU(x, y, z, seed); f[i + 1] = hashU(x, y, z, seed + 11); f[i + 2] = hashU(x, y, z, seed + 23);
  }
  return f;
}
function worley(px, py, pz, C, F) {    // p in cell units, tileable over C cells; returns nearest distance (cells)
  const xi = Math.floor(px), yi = Math.floor(py), zi = Math.floor(pz);
  let md = 1e9;
  for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cx = xi + dx, cy = yi + dy, cz = zi + dz;
    const X = ((cx % C) + C) % C, Y = ((cy % C) + C) % C, Z = ((cz % C) + C) % C;
    const i = ((Z * C + Y) * C + X) * 3;
    const ex = cx + F[i] - px, ey = cy + F[i + 1] - py, ez = cz + F[i + 2] - pz;
    const d = ex * ex + ey * ey + ez * ez;
    if (d < md) md = d;
  }
  return Math.sqrt(md);
}
function normalizeChannel(arr) {
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < arr.length; i++) { if (arr[i] < lo) lo = arr[i]; if (arr[i] > hi) hi = arr[i]; }
  const k = 1 / Math.max(1e-6, hi - lo);
  for (let i = 0; i < arr.length; i++) arr[i] = (arr[i] - lo) * k;
}
function makeNoise3D() {
  const N = N3, M = N * N * N;
  const R = new Float32Array(M), G = new Float32Array(M), B = new Float32Array(M), A = new Float32Array(M);
  const W4 = worleyGrid(4, 101), W8 = worleyGrid(8, 202), W16 = worleyGrid(16, 303), W32 = worleyGrid(32, 404);
  let i = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const ux = (x + 0.5) / N, uy = (y + 0.5) / N, uz = (z + 0.5) / N;
    const w4 = Math.min(1, worley(ux * 4, uy * 4, uz * 4, 4, W4)), w8 = Math.min(1, worley(ux * 8, uy * 8, uz * 8, 8, W8));
    const w16 = Math.min(1, worley(ux * 16, uy * 16, uz * 16, 16, W16)), w32 = Math.min(1, worley(ux * 32, uy * 32, uz * 32, 32, W32));
    const pf = perlin3(ux * 4, uy * 4, uz * 4, 4, 7) * 0.57 + perlin3(ux * 8, uy * 8, uz * 8, 8, 8) * 0.29 + perlin3(ux * 16, uy * 16, uz * 16, 16, 9) * 0.14;
    R[i] = pf; G[i] = (1 - w4) * 0.55 + (1 - w8) * 0.3 + (1 - w16) * 0.15;   // R/G combined below into Perlin-Worley
    B[i] = (1 - w8) * 0.625 + (1 - w16) * 0.25 + (1 - w32) * 0.125;
    A[i] = (1 - w16) * 0.6 + (1 - w32) * 0.4;
  }
  normalizeChannel(R); normalizeChannel(G); normalizeChannel(B); normalizeChannel(A);
  const data = new Uint8Array(M * 4);
  for (let j = 0; j < M; j++) {
    // Perlin-Worley: perlin remapped by the billowy worley fbm (Schneider)
    const wf = G[j], pf = R[j];
    const pw = Math.min(1, Math.max(0, (pf - (wf - 1)) / (2 - wf)));
    data[j * 4] = Math.round(pw * 255); data[j * 4 + 1] = Math.round(G[j] * 255); data[j * 4 + 2] = Math.round(B[j] * 255); data[j * 4 + 3] = Math.round(A[j] * 255);
  }
  // stretch the perlin-worley channel to the full range
  let lo = 255, hi = 0; for (let j = 0; j < M; j++) { const v = data[j * 4]; if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let j = 0; j < M; j++) data[j * 4] = Math.round((data[j * 4] - lo) / Math.max(1, hi - lo) * 255);
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1; tex.needsUpdate = true;
  return tex;
}
function makeWeather() {
  const N = N2, M = N * N;
  const R = new Float32Array(M), G = new Float32Array(M), B = new Float32Array(M), A = new Float32Array(M);
  let i = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
    const u = (x + 0.5) / N, v = (y + 0.5) / N;
    let r = 0, g = 0, b = 0, a = 0, amp = 1, sum = 0;
    for (let o = 0; o < 5; o++) { const P = 4 << o; r += amp * perlin3(u * P, v * P, 0.37, P, 31 + o); g += amp * perlin3(u * P, v * P, 0.71, P, 61 + o); sum += amp; amp *= 0.5; }
    amp = 1;
    for (let o = 0; o < 3; o++) { const P = 32 << o; b += amp * perlin3(u * P, v * P, 0.53, P, 91 + o); a += amp * perlin3(u * P, v * P, 0.19, P, 97 + o); amp *= 0.5; }
    R[i] = r / sum; G[i] = g / sum; B[i] = b; A[i] = a;
  }
  normalizeChannel(R); normalizeChannel(G); normalizeChannel(B); normalizeChannel(A);
  const data = new Uint8Array(M * 4);
  for (let j = 0; j < M; j++) { data[j * 4] = R[j] * 255; data[j * 4 + 1] = G[j] * 255; data[j * 4 + 2] = B[j] * 255; data[j * 4 + 3] = A[j] * 255; }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------- GLSL ----------------------------------------------
const UNIFORMS_GLSL = /* glsl */`
uniform sampler3D uNoise;
uniform sampler2D uWeather;
uniform sampler2D uWeatherMap;
uniform vec3 uSunDir;
uniform vec3 uLightDir;
uniform vec3 uSunCol;
uniform float uTime;
uniform float uPower;
uniform float uGold;
uniform float uFlash;
uniform vec3 uFlashCol;
uniform vec3 uEye;
uniform vec3 uGoldPos;
uniform float uGoldI;
`;

const SKY_GLSL = /* glsl */`
#define PI 3.14159265
float sat(float x) { return clamp(x, 0.0, 1.0); }
float remap(float x, float a, float b, float c, float d) { return c + (x - a) / (b - a) * (d - c); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

// analytic magic-hour sky (no sun disc)
vec3 skyColor(vec3 d) {
  float h = d.y;
  float hp = max(h, 0.0);
  float mu = dot(d, uSunDir);
  vec2 dh = d.xz / max(length(d.xz), 1e-4);
  vec2 sh = normalize(uSunDir.xz);
  float az = dot(dh, sh) * 0.5 + 0.5;            // 1 toward the sun, 0 away
  float az2 = az * az, az4 = az2 * az2;
  // palette (linear HDR)
  vec3 zen = vec3(0.016, 0.026, 0.150);
  vec3 upper = vec3(0.050, 0.068, 0.300);
  vec3 midA = vec3(0.24, 0.19, 0.52);            // lavender, away from the sun
  vec3 midS = vec3(0.86, 0.40, 0.48);            // salmon rose, toward the sun
  vec3 horA = vec3(0.86, 0.55, 0.62);            // belt of venus pink near the anti-sun horizon (≈ fog colour)
  vec3 horS = vec3(2.30, 1.02, 0.36);            // hot gold-orange toward the sun
  vec3 mid = mix(midA, midS, az2);
  vec3 hor = mix(horA, horS, az4 * az);
  vec3 band = mix(vec3(1.02, 0.44, 0.62), vec3(1.80, 0.62, 0.40), az4);
  float e = pow(hp, 0.5);
  vec3 c = hor;
  c = mix(c, band, smoothstep(0.0, 0.14, e) * 0.92);
  c = mix(c, mid, smoothstep(0.10, 0.40, e));
  c = mix(c, upper, smoothstep(0.32, 0.72, e));
  c = mix(c, zen, smoothstep(0.66, 1.0, e));
  float m = max(mu, 0.0);
  float hz = exp(-hp * 7.0);
  c += uSunCol * (pow(m, 6.0) * 0.6 * (0.35 + 0.65 * hz) + pow(m, 40.0) * 1.4 + pow(m, 400.0) * 3.2 + pow(m, 4000.0) * 10.0);
  if (h < 0.0) {
    float k = smoothstep(0.0, -0.12, h);
    c = mix(c, vec3(0.20, 0.15, 0.20), k);
  }
  return c;
}
vec3 sunDisc(vec3 d) {
  float mu = dot(d, uSunDir);
  float cr = cos(0.0115);
  float w = max(fwidth(mu), 1e-6);
  float disc = smoothstep(cr - w, cr + w, mu);
  float r = sqrt(max(0.0, 1.0 - mu * mu)) / sin(0.0115);
  float limb = 0.55 + 0.45 * sqrt(max(0.0, 1.0 - r * r));
  return vec3(42.0, 30.0, 17.0) * disc * limb;
}

// high cirrus: thin wisps at 8.5 km, streaked along the wind, lit gold/pink
vec4 cirrus(vec3 ro, vec3 d) {
  if (d.y < 0.012) return vec4(0.0);
  float t = (8500.0 - ro.y) / d.y;
  vec2 p = ro.xz + d.xz * t + vec2(9.0, 3.0) * uTime;
  float fadeD = exp(-t / 60000.0) * smoothstep(0.012, 0.09, d.y);
  vec2 q = vec2(p.x * 0.82 + p.y * 0.57, -p.x * 0.57 + p.y * 0.82);
  float n1 = texture(uWeather, q * vec2(1.0 / 60000.0, 1.0 / 26000.0) + vec2(0.13, 0.41)).g;
  float n2 = texture(uWeather, q * vec2(1.0 / 14000.0, 1.0 / 4200.0)).b;
  float n3 = texture(uWeather, q * vec2(1.0 / 9000.0, 1.0 / 2600.0) + vec2(0.7, 0.2)).a;
  float cov = smoothstep(0.52, 0.85, n1);
  float a = cov * smoothstep(0.50, 0.95, n2 * 0.85 + n3 * 0.2);
  a = sat(a * 0.30) * fadeD;
  float mu = dot(d, uSunDir);
  float az = dot(normalize(d.xz), normalize(uSunDir.xz)) * 0.5 + 0.5;
  vec3 lit = mix(vec3(0.95, 0.50, 0.74), vec3(1.9, 0.92, 0.52), az * az) * (1.0 + 2.5 * pow(max(mu, 0.0), 12.0));
  return vec4(lit * a, a);
}
`;

const CLOUD_GLSL = /* glsl */`
#define CB 1300.0
#define CT 8600.0
#define MAXD 52000.0
// towering cumulus: xz centre, radius, height of the tower top above the base
const int NT = 11;
const vec4 TOWERS[11] = vec4[11](
  vec4(1500.0, -10900.0, 3300.0, 6200.0),     // sun side, right of the sun
  vec4(-7300.0, -10800.0, 3900.0, 6800.0),    // sun side, left
  vec4(-6200.0, -29000.0, 6500.0, 5600.0),    // far, behind the sun (the sun peeks under its base)
  vec4(11500.0, -16500.0, 4600.0, 6000.0),    // sea, right
  vec4(-17000.0, -21000.0, 5200.0, 5200.0),   // sea, far left
  vec4(700.0, 12500.0, 3800.0, 7000.0),       // inland, the big one
  vec4(8800.0, 14500.0, 4200.0, 5600.0),      // inland right
  vec4(-8200.0, 11800.0, 4200.0, 6100.0),     // inland left
  vec4(-15000.0, 1500.0, 4200.0, 5200.0),     // west
  vec4(14000.0, 1200.0, 3800.0, 5900.0),      // east
  vec4(4500.0, -4200.0, 2000.0, 2600.0)       // a mid-size one over the bay
);

// x: coverage 0..1, y: column top above the cloud base (metres) — baked once into uWeatherMap (96 km square)
vec2 weatherAnalytic(vec2 xz) {
  vec2 w = xz;
  float n1 = textureLod(uWeather, w / 46000.0, 0.0).r;
  float n2 = textureLod(uWeather, w / 13000.0 + vec2(0.31, 0.77), 0.0).r;
  float n = n1 * 0.6 + n2 * 0.4;
  float cov = smoothstep(0.24, 0.68, n) * 0.70;
  float top = 650.0 + 1700.0 * smoothstep(0.45, 0.85, n);
  for (int i = 0; i < NT; i++) {
    vec4 tw = TOWERS[i];
    vec2 q = (xz - tw.xy) / tw.z;
    float e = sat(1.0 - dot(q, q));
    if (e > 0.0) {
      cov = max(cov, (tw.z < 1600.0 ? 0.64 : 0.78) * smoothstep(0.0, 0.55, e));
      top = max(top, tw.w * pow(e, 0.45));
    }
  }
  return vec2(cov, max(top, 1.0));
}
vec2 weather(vec2 xz) {
  vec2 w = textureLod(uWeatherMap, xz / 96000.0 + 0.5, 0.0).rg;
  float cov = w.x;
  if (uPower > 0.0) {
    float r = length(xz - vec2(0.0, 30.0));
    cov *= 1.0 - uPower * (1.0 - smoothstep(700.0, 1700.0 + 600.0 * uPower, r));
  }
  return vec2(cov, max(w.y * 9000.0, 1.0));
}

// signed shape field: > 0 inside the cloud (before erosion); hf = height fraction in the column
float cloudShape(vec3 p, out float hf, out float cov) {
  vec2 wt = weather(p.xz);
  cov = wt.x;
  hf = (p.y - CB) / wt.y;
  if (cov < 0.01 || hf < 0.0 || hf > 1.0) return -1.0;
  float hp = smoothstep(0.0, 0.15, hf) * (1.0 - smoothstep(0.32, 1.0, hf));
  vec3 q = p + vec3(7.0, 0.0, 2.5) * uTime;
  float s1 = textureLod(uNoise, q * vec3(1.0 / 7400.0, 1.0 / 5800.0, 1.0 / 7400.0), 0.0).r;
  float s2 = textureLod(uNoise, q * vec3(1.0 / 2700.0, 1.0 / 2300.0, 1.0 / 2700.0) + vec3(0.37, 0.11, 0.73), 0.0).r;
  float shape = s1 * 0.66 + s2 * 0.34;
  return shape * hp - (1.0 - cov);
}
float cloudShapeCheap(vec3 p) {
  vec2 wt = weather(p.xz);
  float hf = (p.y - CB) / wt.y;
  if (wt.x < 0.01 || hf < 0.0 || hf > 1.0) return -1.0;
  float hp = smoothstep(0.0, 0.15, hf) * (1.0 - smoothstep(0.32, 1.0, hf));
  vec3 q = p + vec3(7.0, 0.0, 2.5) * uTime;
  float s1 = textureLod(uNoise, q * vec3(1.0 / 7400.0, 1.0 / 5800.0, 1.0 / 7400.0), 0.0).r;
  return (s1 * 0.66 + 0.17) * hp - (1.0 - wt.x);
}
float cloudDensityH(vec3 p, bool detail, out float hf) {
  float cov;
  float s = cloudShape(p, hf, cov);
  if (s <= 0.0) return 0.0;
  float d = s / max(cov, 0.01);
  if (detail) {
    vec3 qd = p + vec3(7.0, -4.0, 2.5) * uTime;
    float g1 = textureLod(uNoise, qd * (1.0 / 3300.0), 0.0).g;
    vec4 dn = textureLod(uNoise, qd * (1.0 / 1050.0), 0.0);
    float det = g1 * 0.58 + dn.b * 0.30 + dn.a * 0.12;
    det = mix(1.0 - det, det, sat(hf * 3.0));
    d = remap(d, det * 0.58, 1.0, 0.0, 1.0);
  }
  return max(d, 0.0);
}
float cloudDensity(vec3 p, bool detail) { float hf; return cloudDensityH(p, detail, hf); }

// the power-up vortex ring above the ape
float vortexDensity(vec3 p) {
  vec3 q = p - vec3(0.0, 0.0, 30.0);
  float r = length(q.xz);
  float ang = atan(q.z, q.x);
  float rot = uTime * 0.16 * (650.0 / max(r, 260.0));
  float a2 = ang - rot;
  float yc = mix(860.0, 520.0, smoothstep(320.0, 1500.0, r));
  float th = mix(110.0, 300.0, smoothstep(320.0, 1500.0, r));
  float hy = 1.0 - smoothstep(0.25, 1.0, abs(q.y - yc) / th);
  float band = smoothstep(280.0, 560.0, r) * (1.0 - smoothstep(1050.0, 1650.0, r));
  float arms = 0.62 + 0.38 * sin(a2 * 3.0 + log(max(r, 1.0)) * 6.0);
  vec3 qr = vec3(r * cos(a2), q.y, r * sin(a2));
  float sh = textureLod(uNoise, qr * (1.0 / 1500.0), 0.0).r;
  float d = remap(sh * band * hy * arms, 1.0 - 0.78 * uPower, 1.0, 0.0, 1.0);
  if (d <= 0.0) return 0.0;
  float det = textureLod(uNoise, qr * (1.0 / 520.0), 0.0).g;
  d = d - 0.22 * (0.55 - det);
  return clamp(d * 4.0, 0.0, 1.6);
}

float hg(float mu, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5)); }

float lightOD(vec3 p) {
  float od = 0.0, s = 70.0;
  vec3 q = p;
  for (int i = 0; i < 4; i++) { q += uLightDir * s; od += max(cloudShapeCheap(q), 0.0) * 1.6 * s; s *= 2.1; }
  return od;
}

vec3 cloudLight(vec3 p, float dens, float od, float mu, float hfrac, float sigmaE) {
  vec3 sun = vec3(0.0);
  float a = 1.0, b = 1.0, c = 1.0;
  for (int k = 0; k < 3; k++) {
    float ph = mix(hg(mu, 0.80 * c), hg(mu, -0.20 * c), 0.28);
    sun += a * ph * exp(-b * od * sigmaE);
    a *= 0.55; b *= 0.30; c *= 0.5;
  }
  float powder = 1.0 - exp(-dens * sigmaE * 300.0);
  sun *= mix(1.0, powder, 0.7 * sat(0.6 - 0.6 * mu));
  float lit = exp(-od * sigmaE * 0.3);
  vec3 sunTint = mix(vec3(1.0, 0.34, 0.50), vec3(1.0, 0.60, 0.36), lit);
  vec3 col = uSunCol * sunTint * sun * 4.0 * PI * 0.55;
  vec3 ambTop = vec3(0.22, 0.21, 0.52), ambBot = vec3(0.10, 0.075, 0.20);
  col += mix(ambBot, ambTop, sat(hfrac)) * (0.40 + 0.60 * exp(-dens * 1.5));
  vec3 tg = uGoldPos - p;
  float dl2 = dot(tg, tg);
  col += uFlashCol * (uGoldI / (1.0 + dl2 / (300.0 * 300.0)));
  return col;
}

// adaptive march: coarse steps through empty air with the cheap density, fine steps (scaled with distance) inside
vec4 marchClouds(vec3 ro, vec3 rd, float jit, int maxSteps, int vsteps) {
  vec3 col = vec3(0.0);
  float T = 1.0;
  float mu = dot(rd, uLightDir);
  const float SIG = 0.050;
  float depthW = 0.0, depthT = 0.0;
  if (uPower > 0.02 && vsteps > 0 && abs(rd.y) > 1e-4) {
    float ty0 = (330.0 - ro.y) / rd.y, ty1 = (1100.0 - ro.y) / rd.y;
    float t0 = max(min(ty0, ty1), 0.0), t1 = max(ty0, ty1);
    vec2 oc = ro.xz - vec2(0.0, 30.0);
    float A = dot(rd.xz, rd.xz), B = dot(oc, rd.xz), C = dot(oc, oc) - 1700.0 * 1700.0;
    float disc = B * B - A * C;
    if (A > 1e-6) {
      if (disc > 0.0) { float s = sqrt(disc); t0 = max(t0, (-B - s) / A); t1 = min(t1, (-B + s) / A); }
      else t1 = -1.0;
    }
    if (t1 > t0) {
      float dt = (t1 - t0) / float(vsteps);
      float t = t0 + dt * jit;
      for (int i = 0; i < 48; i++) {
        if (i >= vsteps || T < 0.02) break;
        vec3 p = ro + rd * t;
        float d = vortexDensity(p);
        if (d > 0.002) {
          float od = 0.0; vec3 q = p; float s2 = 50.0;
          for (int k = 0; k < 3; k++) { q += uLightDir * s2; od += vortexDensity(q) * s2; s2 *= 2.2; }
          float hf = sat((p.y - 330.0) / 700.0);
          vec3 L = cloudLight(p, d, od, mu, hf, SIG) * vec3(0.62, 0.56, 0.78);
          float Tr = exp(-d * SIG * dt);
          col += T * L * (1.0 - Tr);
          depthW += T * (1.0 - Tr); depthT += T * (1.0 - Tr) * t;
          T *= Tr;
        }
        t += dt;
      }
    }
  }
  if (rd.y > 0.003 && T > 0.02) {
    float t0 = (CB - ro.y) / rd.y, t1 = min((CT - ro.y) / rd.y, MAXD);
    if (t1 > t0) {
      float coarse = clamp((t1 - t0) / 48.0, 90.0, 380.0);
      float t = t0 + coarse * jit;
      bool fine = false;
      int outside = 0;
      for (int i = 0; i < 200; i++) {
        if (i >= maxSteps || t > t1 || T < 0.015) break;
        vec3 p = ro + rd * t;
        if (!fine) {
          if (cloudShapeCheap(p) > -0.22) { fine = true; outside = 0; t = max(t0, t - coarse * 0.999); continue; }
          t += coarse;
        } else {
          float hf, cv;
          float sh = cloudShape(p, hf, cv);
          float fs = clamp(t * 0.0058, 45.0, 380.0);
          float grow = 1.0;
          if (sh > -0.16) {
            outside = 0;
            vec3 qd = p + vec3(7.0, -4.0, 2.5) * uTime;
            float g1 = textureLod(uNoise, qd * (1.0 / 2100.0), 0.0).g;
            float b1 = textureLod(uNoise, qd * (1.0 / 760.0), 0.0).b;
            float lod = 1.0 - smoothstep(9000.0, 26000.0, t);
            float up = smoothstep(0.02, 0.25, hf);                    // flat bases, cauliflower above
            float f = sh + (0.24 * (g1 - 0.45) + 0.07 * lod * (b1 - 0.5)) * (0.30 + 0.70 * up);
            float d = min(f * 7.0, 1.6);
            if (d > 0.002) {
              float od = lightOD(p);
              vec3 L = cloudLight(p, d, od, mu, hf, SIG);
              float Tr = exp(-d * SIG * fs);
              col += T * L * (1.0 - Tr);
              depthW += T * (1.0 - Tr); depthT += T * (1.0 - Tr) * t;
              T *= Tr;
            } else grow = 2.2;                                     // inside the envelope but eroded away: stride on
          } else if (++outside > 3) { fine = false; }
          t += fs * grow;
        }
      }
    }
  }
  float a = 1.0 - T;
  if (depthW > 1e-4) {
    float dist = depthT / depthW;
    float fog = 1.0 - exp(-dist / 34000.0);
    fog = fog * fog * (3.0 - 2.0 * fog);
    col = mix(col, skyColor(rd) * a, fog * 0.9);
  }
  return vec4(col, a);
}

// panorama mapping for the direction LUT used by non-main cameras: u = azimuth, v = sqrt-ish elevation
vec2 panoUV(vec3 d) {
  float az = atan(d.x, -d.z) / (2.0 * PI) + 0.5;
  float el = asin(clamp(d.y, -1.0, 1.0));
  float v = sqrt(clamp(el / (0.5 * PI), 0.0, 1.0));
  return vec2(az, v);
}
vec3 panoDir(vec2 uv) {
  float az = (uv.x - 0.5) * 2.0 * PI;
  float el = uv.y * uv.y * 0.5 * PI;
  return vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
}
`;

const DOME_VS = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const DOME_FS = UNIFORMS_GLSL + /* glsl */`
uniform sampler2D uCloudTex;
uniform sampler2D uPanoTex;
uniform int uMode;            // 0: main camera (clouds from the half-res pass), 1: clouds from the panorama
uniform float uDiscK;
uniform mat3 uViewRot;
uniform vec4 uProjK;
varying vec3 vDir;
` + SKY_GLSL + /* glsl */`
vec2 panoUV(vec3 d) {
  float az = atan(d.x, -d.z) / (2.0 * PI) + 0.5;
  float el = asin(clamp(d.y, -1.0, 1.0));
  return vec2(az, sqrt(clamp(el / (0.5 * PI), 0.0, 1.0)));
}
vec4 cloudTex(vec3 d) {
  vec3 v = uViewRot * d;
  float w = max(-v.z, 1e-4);
  vec2 ndc = vec2((uProjK.x * v.x + uProjK.z * v.z) / w, (uProjK.y * v.y + uProjK.w * v.z) / w);
  return texture(uCloudTex, ndc * 0.5 + 0.5);
}
void main() {
  vec3 d = normalize(vDir);
  vec3 col = skyColor(d) + sunDisc(d) * uDiscK;
  vec4 ci = cirrus(uEye, d);
  col = col * (1.0 - ci.a) + ci.rgb;
  vec4 cl = vec4(0.0);
  if (uMode == 0) cl = cloudTex(d);
  else if (d.y > 0.0) {
    vec2 uv = panoUV(d);
    cl = textureLod(uPanoTex, uv, 0.0);   // no mips: the azimuth seam would show
  }
  col = col * (1.0 - cl.a) + cl.rgb;
  if (uPower > 0.02 && d.y > 0.0) {
    float t = (1200.0 - uEye.y) / d.y;
    vec2 p = uEye.xz + d.xz * t - vec2(0.0, 30.0);
    float r = length(p);
    float g = exp(-r * r / (300.0 * 300.0)) * (1.0 - cl.a * 0.85) * uPower;
    col += vec3(1.6, 1.0, 0.35) * g * min(uGoldI, 8.0) * 0.03;
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

const PASS_VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
// main camera: rays through the frame
const PASS_FS = UNIFORMS_GLSL + /* glsl */`
uniform mat3 uCamRot;
uniform vec4 uProjK;
uniform int uSteps;
varying vec2 vUv;
` + SKY_GLSL + CLOUD_GLSL + /* glsl */`
void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  vec3 vd = vec3((ndc.x + uProjK.z) / uProjK.x, (ndc.y + uProjK.w) / uProjK.y, -1.0);
  vec3 d = normalize(uCamRot * vd);
  gl_FragColor = marchClouds(uEye, d, ign(gl_FragCoord.xy), uSteps, 40);
}
`;
// the weather map: coverage + column top over a 96 km square, baked once
const WEATHER_FS = UNIFORMS_GLSL + /* glsl */`
varying vec2 vUv;
` + SKY_GLSL + CLOUD_GLSL + /* glsl */`
void main() {
  vec2 w = weatherAnalytic((vUv - 0.5) * 96000.0);
  gl_FragColor = vec4(w.x, w.y / 9000.0, 0.0, 1.0);
}
`;
// panorama of the clouds (upper hemisphere) for reflections and the env map
const PANO_FS = UNIFORMS_GLSL + /* glsl */`
uniform int uSteps;
varying vec2 vUv;
` + SKY_GLSL + CLOUD_GLSL + /* glsl */`
void main() {
  vec3 d = panoDir(vUv);
  gl_FragColor = marchClouds(uEye, d, ign(gl_FragCoord.xy), uSteps, 20);
}
`;
const PANO_W = 768, PANO_H = 240;

export default class SkyC {
  constructor(ctx) {
    this.ctx = ctx;
    const { W, H } = ctx;
    const t0 = performance.now();
    this.noise = makeNoise3D();
    this.weather = makeWeather();
    this.buildMs = performance.now() - t0;
    const L = ctx.ST.light(0);
    this.shared = {
      uNoise: { value: this.noise }, uWeather: { value: this.weather },
      uSunDir: { value: L.sunDir.clone() }, uLightDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Vector3(1.0, 0.58, 0.34) },
      uTime: { value: 0 }, uPower: { value: 0 }, uGold: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Vector3(1, 0.75, 0.3) },
      uEye: { value: new THREE.Vector3() }, uGoldPos: { value: new THREE.Vector3(0, 50, 30) }, uGoldI: { value: 0 },
    };
    this.weatherRT = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.shared.uWeatherMap = { value: this.weatherRT.texture };
    // cloud light comes from a sun a touch below the horizon: the undersides of the clouds catch it (magic hour)
    this.shared.uLightDir.value.set(L.sunDir.x, -0.075, L.sunDir.z).normalize();
    const rtOpts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };

    // ---- half-res cloud pass for the main camera
    this.cw = Math.max(16, Math.round(W * CLOUD_SCALE)); this.ch = Math.max(16, Math.round(H * CLOUD_SCALE));
    this.cloudRT = new THREE.WebGLRenderTarget(this.cw, this.ch, rtOpts);
    this.cloudRT.texture.name = 'sky_c.clouds';
    this.eyeMain = new THREE.Vector3();
    this.passMat = new THREE.ShaderMaterial({
      uniforms: { ...this.shared, uEye: { value: this.eyeMain }, uCamRot: { value: new THREE.Matrix3() }, uProjK: { value: new THREE.Vector4(1, 1, 0, 0) }, uSteps: { value: 140 } },
      vertexShader: PASS_VS, fragmentShader: PASS_FS, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    });
    this.quad = new FullScreenQuad(this.passMat);

    // ---- cloud panorama (directions) for every other camera: the sea's mirror camera, the env map
    this.panoRT = new THREE.WebGLRenderTarget(PANO_W, PANO_H, { ...rtOpts, wrapS: THREE.RepeatWrapping });
    this.panoRT.texture.name = 'sky_c.pano';
    this.eyePano = new THREE.Vector3(0, 20, 100);
    this.panoMat = new THREE.ShaderMaterial({
      uniforms: { ...this.shared, uEye: { value: this.eyePano }, uSteps: { value: 70 } },
      vertexShader: PASS_VS, fragmentShader: PANO_FS, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false,
    });
    this.panoQuad = new FullScreenQuad(this.panoMat);
    this.panoKey = null;

    // ---- the dome
    this.domeEye = new THREE.Vector3();
    const domeUniforms = () => ({ ...this.shared, uEye: { value: this.domeEye }, uCloudTex: { value: this.cloudRT.texture }, uPanoTex: { value: this.panoRT.texture },
      uMode: { value: 0 }, uDiscK: { value: 1 }, uViewRot: { value: new THREE.Matrix3() }, uProjK: { value: new THREE.Vector4(1, 1, 0, 0) } });
    this.domeMat = new THREE.ShaderMaterial({ uniforms: domeUniforms(), vertexShader: DOME_VS, fragmentShader: DOME_FS, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    this.envMat = new THREE.ShaderMaterial({ uniforms: domeUniforms(), vertexShader: DOME_VS, fragmentShader: DOME_FS, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
    this.envMat.uniforms.uMode.value = 1; this.envMat.uniforms.uDiscK.value = 0;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), this.domeMat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -1e9;
    this.dome.matrixAutoUpdate = false;
    const tmp = new THREE.Vector3();
    this.dome.onBeforeRender = (renderer, scene, camera) => {
      tmp.setFromMatrixPosition(camera.matrixWorld);
      const far = camera.far ?? 30000, near = camera.near ?? 0.1;
      this.dome.matrix.makeScale(1, 1, 1).multiplyScalar(1);
      const s = THREE.MathUtils.clamp(far * 0.5, near * 20, 2000);
      this.dome.matrix.makeScale(s, s, s).setPosition(tmp);
      this.dome.matrixWorld.copy(this.dome.matrix);
      this.domeMat.uniforms.uMode.value = camera === this.ctx.camera && this.cloudsReady ? 0 : 1;
      this.domeEye.copy(tmp);
    };
    this.root = new THREE.Group();
    this.root.name = 'sky_c';
    this.root.add(this.dome);
    ctx.scene.add(this.root);
    this.cloudsReady = false;
    this.envMap = null;
  }

  renderPano(key) {
    if (this.panoKey === key) return;
    const r = this.ctx.renderer, prev = r.getRenderTarget();
    r.setRenderTarget(this.panoRT); this.panoQuad.render(r); r.setRenderTarget(prev);
    this.panoKey = key;
  }

  async init() {
    const r = this.ctx.renderer;
    {
      const m = new THREE.ShaderMaterial({ uniforms: { ...this.shared }, vertexShader: PASS_VS, fragmentShader: WEATHER_FS, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
      const q = new FullScreenQuad(m), prev = r.getRenderTarget();
      r.setRenderTarget(this.weatherRT); q.render(r); r.setRenderTarget(prev);
      m.dispose(); q.dispose();
    }
    this.applyState(0, this.ctx.ST.state(0));
    this.eyePano.set(0, 20, 100);
    this.renderPano('static');
    // env map: the same sky (clouds from the panorama), sun disc left out (the sun light covers it). Once.
    const envScene = new THREE.Scene();
    const envDome = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), this.envMat);
    envDome.frustumCulled = false;
    envDome.onBeforeRender = () => { this.domeEye.set(0, 20, 100); };
    envScene.add(envDome);
    const pmrem = new THREE.PMREMGenerator(r);
    const rt = pmrem.fromScene(envScene, 0, 0.1, 100, { size: 256 });
    this.envMap = rt.texture;
    pmrem.dispose();
    envDome.geometry.dispose();
    this.cloudsReady = true;
  }

  applyState(t, S) {
    const u = this.shared;
    const L = S.light ?? this.ctx.ST.light(t);
    u.uTime.value = t;
    u.uSunDir.value.copy(L.sunDir);
    u.uLightDir.value.set(L.sunDir.x, -0.075, L.sunDir.z).normalize();
    u.uPower.value = S.power ?? 0;
    u.uGold.value = S.gold ?? 0;
    const fl = S.flash ?? 0;
    u.uFlash.value = fl;
    // aura light on the clouds: gold, stronger once the hair turns gold; the flashes add their own colour and flicker
    const flick = fl > 0.01 ? 0.55 + 0.45 * Math.abs(Math.sin(t * 91.7) * Math.sin(t * 57.3 + 1.3)) : 1;
    const gold = (S.power ?? 0) * (0.35 + 0.65 * (S.gold ?? 0));
    const fc = S.flashColor ?? [1, 1, 1];
    const goldCol = [1.0, 0.66, 0.24];
    const wG = gold * 7, wF = fl * 11 * flick;
    const tot = wG + wF;
    u.uGoldI.value = tot;
    if (tot > 1e-4) u.uFlashCol.value.set((goldCol[0] * wG + fc[0] * wF) / tot, (goldCol[1] * wG + fc[1] * wF) / tot, (goldCol[2] * wG + fc[2] * wF) / tot);
    try {
      const ape = this.ctx.get('ape');
      if (ape?.joint) { const p = ape.joint('head'); if (p) u.uGoldPos.value.set(p.x, p.y, p.z); }
    } catch (e) { /* stand-in absent */ }
  }

  update(t, S) {
    this.applyState(t, S);
    if (!this.cloudsReady) return;
    const cam = this.ctx.camera;
    cam.updateMatrixWorld();
    const e = cam.projectionMatrix.elements;
    this.passMat.uniforms.uProjK.value.set(e[0], e[5], e[8], e[9]);
    this.passMat.uniforms.uCamRot.value.setFromMatrix4(cam.matrixWorld);
    this.domeMat.uniforms.uProjK.value.set(e[0], e[5], e[8], e[9]);
    this.domeMat.uniforms.uViewRot.value.setFromMatrix4(cam.matrixWorldInverse);
    this.eyeMain.setFromMatrixPosition(cam.matrixWorld);
    const r = this.ctx.renderer;
    // the panorama only changes while the power-up or a flash lights the clouds; otherwise the static one (t = 0)
    const live = this.shared.uPower.value > 0.02 || this.shared.uGoldI.value > 0.05;
    if (live) { this.eyePano.copy(this.eyeMain); this.renderPano('t' + t.toFixed(4)); }
    else if (this.panoKey !== 'static') {
      const u = this.shared, keep = [u.uTime.value, u.uPower.value, u.uGoldI.value];
      u.uTime.value = 0; u.uPower.value = 0; u.uGoldI.value = 0; this.eyePano.set(0, 20, 100);
      this.renderPano('static');
      [u.uTime.value, u.uPower.value, u.uGoldI.value] = keep;
    }
    // march the clouds for this camera into the half-res texture
    const prev = r.getRenderTarget();
    r.setRenderTarget(this.cloudRT);
    this.quad.render(r);
    r.setRenderTarget(prev);
  }
}