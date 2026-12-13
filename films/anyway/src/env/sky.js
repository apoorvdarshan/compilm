// The magic-hour sky over the whole film: one shader on a sphere that follows whichever camera draws it
// (the main camera, a water reflection camera, the env-map cube camera).
//  - painted gradient: hot gold horizon under the sun -> orange -> pink -> violet -> deep blue zenith, sun disc + halos
//  - sculpted cumulus / cumulonimbus: clusters of puffs (spheres) generated once from seeded noise,
//    ray-traced per pixel with flat bases, scalloped anti-aliased edges, cast self-shadows, sky ambient, silver linings
//  - high cirrus streaks, a dappled altocumulus layer, thin stratus bars across the sun
//  - the power-up: a rotating ring / vortex of storm cloud above the ape (world ~(0, 480-1000, 30)), gold eye, lightning
// this.envMap: PMREM of the calm sky, computed once in init(), for scene.environment.
import * as THREE from 'three';

const R_SKY = 2000;            // sphere radius (depth test is off, so it never hides anything)

function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// az: degrees from -z (out to sea) toward +x; dist: metres from (0,0,150); base: cloud base altitude; w, h: size
const CLUSTERS = [
  // toward the sea (the sun sets at az -12.4 deg, 2 deg up)
  { az: 9, dist: 16000, base: 1000, w: 7600, h: 9400, kind: 'tower', seed: 11 },     // the tower behind the ape
  { az: -33, dist: 19000, base: 1100, w: 7000, h: 7600, kind: 'tower', seed: 23 },
  { az: 38, dist: 11500, base: 900, w: 4600, h: 5600, kind: 'tower', seed: 37 },
  { az: 64, dist: 15000, base: 1000, w: 6500, h: 6000, kind: 'tower', seed: 41 },
  { az: -58, dist: 14000, base: 900, w: 5200, h: 3800, kind: 'heap', seed: 53 },
  { az: -21, dist: 27000, base: 1100, w: 5200, h: 2600, kind: 'heap', seed: 67 },
  { az: 22, dist: 30000, base: 700, w: 9000, h: 1800, kind: 'heap', seed: 71, sy: 0.7 },
  { az: -78, dist: 30000, base: 1000, w: 6000, h: 3000, kind: 'heap', seed: 83 },
  { az: 86, dist: 26000, base: 1000, w: 6000, h: 3500, kind: 'heap', seed: 97 },
  { az: -3, dist: 38000, base: 1300, w: 5000, h: 1500, kind: 'heap', seed: 101, sy: 0.75 },
  // inland: lit full-on by the low sun
  { az: 150, dist: 15000, base: 1000, w: 7000, h: 8500, kind: 'tower', seed: 131 },
  { az: 202, dist: 19000, base: 1100, w: 8000, h: 6500, kind: 'tower', seed: 151 },
  { az: 245, dist: 13000, base: 900, w: 5500, h: 4200, kind: 'heap', seed: 173 },
  { az: 112, dist: 17000, base: 1000, w: 6000, h: 4000, kind: 'heap', seed: 191 },
  { az: 176, dist: 32000, base: 900, w: 9000, h: 2200, kind: 'heap', seed: 223, sy: 0.7 },
  { az: 272, dist: 21000, base: 1000, w: 6000, h: 5200, kind: 'tower', seed: 211 },
];

function genCluster(spec) {
  const R = rng(spec.seed);
  const { w, h } = spec;
  const tower = spec.kind === 'tower';
  const leanA = R() * Math.PI * 2, lean = tower ? 0.04 + R() * 0.07 : 0;
  const ax = (y) => Math.cos(leanA) * lean * y, az = (y) => Math.sin(leanA) * lean * y;
  // envelope radius at height fraction u: towers keep a broad body and a cauliflower crown, heaps are domes
  const env = (u) => tower ? w * 0.5 * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, u * 1.2))) * (1 - 0.36 * Math.pow(u, 1.7))
    : w * 0.5 * Math.sqrt(Math.max(0.08, 1 - u * u));
  const big = [];
  const N = tower ? Math.round(16 + 9 * (h / w)) : 9 + Math.floor(R() * 5);
  for (let i = 0; i < N; i++) {
    const u = tower ? (i / (N - 1)) * 0.9 + R() * 0.08 : Math.pow(R(), 1.4) * 0.6;
    const E = env(u);
    const a = R() * Math.PI * 2, d = E * (0.12 + 0.48 * R());
    const r = E * (0.40 + 0.26 * R()) * (tower ? 1 : Math.min(1, (h / w) * 2.2));
    const y = (tower ? u * h * 0.84 : u * h * 0.9) + r * 0.25;
    big.push([ax(y) + Math.cos(a) * d, y, az(y) + Math.sin(a) * d * 0.8, r]);
  }
  // children sit on the outer, upper surface of their parent, mostly buried, so the outline becomes a dense cauliflower
  const kids = (parents, nMin, nMax, rMin, rMax, dMin, dMax, up) => {
    const out = [];
    for (const p of parents) {
      let ox = p[0] - ax(p[1]), oz = p[2] - az(p[1]); const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
      const n = nMin + Math.floor(R() * (nMax - nMin + 1));
      for (let j = 0; j < n; j++) {
        let dx = (R() * 2 - 1) + ox * 0.7, dy = (R() * 2 - 1) * 0.8 + up, dz = (R() * 2 - 1) * 0.9 + oz * 0.7;
        if (dy < -0.35) dy = -0.35;
        const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
        const r = p[3] * (rMin + (rMax - rMin) * R());
        const d = p[3] * (dMin + (dMax - dMin) * R());
        out.push([p[0] + dx * d, p[1] + dy * d, p[2] + dz * d, r]);
      }
    }
    return out;
  };
  const mids = kids(big, 6, 9, 0.28, 0.44, 0.64, 0.86, 0.35);
  const smalls = kids(mids, 2, 4, 0.30, 0.46, 0.64, 0.86, 0.3);
  let all = [...big, ...mids, ...smalls].filter((s) => s[1] + s[3] > 0);
  all = all.filter((s, i) => !all.some((o, j) => j !== i && o[3] > s[3] && Math.hypot(o[0] - s[0], o[1] - s[1], o[2] - s[2]) + s[3] < o[3] * 0.985));
  return all;
}

function buildClouds() {
  const data = [], CB = [], CI = [];
  for (const spec of CLUSTERS) {
    const sy = spec.sy ?? 1;
    const sph = genCluster(spec);
    const a = (spec.az * Math.PI) / 180;
    const bx = Math.sin(a) * spec.dist, bz = 150 - Math.cos(a) * spec.dist;
    const hc = spec.h * 0.5;
    let rad = 0;
    const start = data.length / 4;
    for (const s of sph) {
      const lx = s[0], ly = s[1] - hc, lz = s[2];
      data.push(lx, ly, lz, s[3]);
      rad = Math.max(rad, Math.hypot(lx, ly * sy, lz) + s[3] * Math.max(1, sy) * 1.3);
    }
    CB.push(new THREE.Vector4(bx, spec.base + hc * sy, bz, rad));
    CI.push(new THREE.Vector4(start, sph.length, -hc, sy));
  }
  const n = data.length / 4, W = 1024, H = Math.ceil(n / W);
  const arr = new Float32Array(W * H * 4); arr.set(data);
  const tex = new THREE.DataTexture(arr, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, CB, CI, count: n };
}

const VERT = /* glsl */`
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = (NC) => /* glsl */`
#define NC ${NC}
uniform vec3 uSun;
uniform float uTime, uPower, uGold, uFlash, uCalm;
uniform vec3 uFlashCol;
uniform vec3 uFog;
uniform highp sampler2D uSph;
uniform vec4 uCB[NC];
uniform vec4 uCI[NC];
varying vec3 vW;

float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float h13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h12(i), h12(i + vec2(1., 0.)), u.x), mix(h12(i + vec2(0., 1.)), h12(i + vec2(1., 1.)), u.x), u.y);
}
float vn3(vec3 p) {
  vec3 i = floor(p), f = fract(p); vec3 u = f * f * (3. - 2. * f);
  float a = h13(i), b = h13(i + vec3(1., 0., 0.)), c = h13(i + vec3(0., 1., 0.)), d = h13(i + vec3(1., 1., 0.));
  float e = h13(i + vec3(0., 0., 1.)), g = h13(i + vec3(1., 0., 1.)), k = h13(i + vec3(0., 1., 1.)), l = h13(i + vec3(1., 1., 1.));
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, g, u.x), mix(k, l, u.x), u.y), u.z);
}
const mat2 M2 = mat2(1.6, 1.2, -1.2, 1.6);
float fbm4(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = M2 * p; a *= .5; } return s / .9375; }
float fbm6(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * vn(p); p = M2 * p; a *= .5; } return s / .984375; }
float fbm3(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= .5; } return s / .9375; }

vec3 skyGrad(vec3 rd) {
  float y = rd.y, e = max(y, 0.);
  vec2 hz = normalize(rd.xz + vec2(1e-6, 0.)), hs = normalize(uSun.xz);
  float ca = 0.5 + 0.5 * dot(hz, hs);
  float w0 = pow(ca, 3.5), w1 = pow(ca, 1.8), w2 = ca;
  vec3 H  = mix(vec3(0.78, 0.42, 0.42), vec3(2.10, 0.92, 0.28), w0);
  vec3 H2 = mix(vec3(0.62, 0.30, 0.42), vec3(1.25, 0.42, 0.16), w0);
  vec3 M  = mix(vec3(0.34, 0.20, 0.44), vec3(0.85, 0.34, 0.27), w1);
  vec3 U  = mix(vec3(0.11, 0.12, 0.42), vec3(0.26, 0.13, 0.42), w2);
  vec3 Z  = vec3(0.030, 0.050, 0.23);
  vec3 c = mix(H, H2, smoothstep(0.0, 0.05, e));
  c = mix(c, M, smoothstep(0.03, 0.22, e));
  c = mix(c, U, smoothstep(0.18, 0.58, e));
  c = mix(c, Z, smoothstep(0.5, 1.0, e));
  if (y < 0.) c = mix(c, vec3(0.17, 0.12, 0.19), smoothstep(0.0, 0.06, -y));
  return c;
}
vec3 sunGlow(vec3 rd, float ang) {
  float hor = 1. - smoothstep(0.0, 0.5, rd.y);
  return vec3(2.8, 1.5, 0.5) * exp(-ang * 32.) * 1.3
       + vec3(1.0, 0.40, 0.12) * exp(-ang * 8.) * (0.5 + 0.5 * hor)
       + vec3(0.28, 0.09, 0.05) * exp(-ang * 2.4) * hor;
}

vec4 cirrus(vec3 rd, vec3 ro) {
  if (rd.y < 0.012) return vec4(0.);
  float tp = (9500. - ro.y) / rd.y; vec2 P = ro.xz + rd.xz * tp;
  vec2 uv0 = P / 9000.;
  float rot = (fbm4(uv0 * 0.35 + 1.3) - 0.5) * 1.2 + 0.55;
  vec2 uv = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * uv0;
  vec2 wq = vec2(fbm4(uv * vec2(0.8, 2.0)), fbm4(uv * vec2(0.8, 2.0) + 5.2));
  float s = fbm6(vec2(uv.x * 1.1, uv.y * 6.0) + wq * 2.4);
  float m = smoothstep(0.48, 0.74, fbm4(uv0 * 0.5 + 3.1));
  float d = smoothstep(0.58, 0.82, s) * m * smoothstep(0.012, 0.13, rd.y);
  float fwd = pow(max(dot(rd, uSun), 0.), 5.);
  vec3 cc = mix(vec3(0.85, 0.38, 0.50), vec3(2.2, 1.0, 0.40), fwd);
  cc = mix(cc, vec3(0.34, 0.30, 0.66), smoothstep(0.30, 0.95, rd.y) * 0.6);
  return vec4(cc, d * 0.75);
}
vec4 altocu(vec3 rd, vec3 ro, out float dist) {
  dist = 1e9;
  if (rd.y < 0.02) return vec4(0.);
  float tp = (5200. - ro.y) / rd.y; dist = tp; vec2 P = ro.xz + rd.xz * tp;
  float mask = smoothstep(0.50, 0.74, fbm4(P / 11000. + 7.7));
  if (mask <= 0.) return vec4(0.);
  vec2 uv = P / 1300.;
  float n0 = fbm4(uv), n1 = fbm4(uv - normalize(uSun.xz) * 0.12);
  float d = smoothstep(0.52, 0.64, n0 * (0.55 + 0.6 * mask));
  float lit = clamp((n0 - n1) * 5. + 0.45, 0., 1.);
  vec3 cc = mix(vec3(0.20, 0.17, 0.42), vec3(1.25, 0.52, 0.42), lit);
  d *= smoothstep(0.02, 0.16, rd.y);
  return vec4(cc, d * 0.85);
}
vec3 stratus(vec3 col, vec3 rd, float pixA, float sunAng) {
  float el = rd.y;
  if (el > 0.075 || el < -0.004) return col;
  float az = atan(rd.x, -rd.z);
  float nearS = exp(-sunAng * 4.);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float e0 = 0.006 + fi * 0.0145;
    float wav = (fbm4(vec2(az * (5. + fi * 3.), fi * 7.3)) - 0.5) * 0.008;
    float thick = 0.0032 * smoothstep(0.40, 0.72, fbm4(vec2(az * (2.2 + fi), 11. + fi * 5.))) * (1. - fi * 0.18);
    if (thick < 0.0003) continue;
    float yc = e0 + wav;
    float dd = abs(el - yc) - thick;
    float a = clamp(0.5 - dd / pixA, 0., 1.);
    if (a <= 0.) continue;
    float side = uSun.y > yc ? 1. : -1.;
    float ein = clamp(((el - yc) * side / thick) * 0.5 + 0.5, 0., 1.);
    vec3 body = mix(vec3(0.42, 0.24, 0.34), vec3(0.30, 0.15, 0.24), nearS);
    vec3 rim = vec3(3.2, 1.7, 0.65) * nearS * pow(ein, 2.5) * 1.3;
    col = mix(col, body + rim, a * 0.92);
  }
  return col;
}

vec3 shadeCloud(int c, vec3 lp, vec3 nl, float thin, float rh, vec3 rd, float tw) {
  vec4 B = uCB[c]; vec4 I = uCI[c];
  float sy = I.w; vec3 isc = vec3(1., 1. / sy, 1.);
  vec3 nm = normalize((lp - vec3(0., mix(I.z, lp.y, 0.5), 0.)) * isc);
  bool base = nl.y < -0.99;
  vec3 Lk = normalize(uSun + vec3(0., 0.32, 0.) - vec3(rd.x, 0., rd.z) * 0.55);
  vec3 Ll = normalize(Lk * isc);
  int s0 = int(I.x), cnt = int(I.y);
  float od = 0., occ = 0.;
  // shadow rays start a little toward the light and AO probes go out along the smooth cluster normal,
  // so neither falls into the neighbouring puff at a seam (that made dark rings: the dimples)
  vec3 P = lp + (nl * 0.12 + Ll * 0.3) * rh;
  vec3 Pa = lp + normalize(nl + nm * 1.5) * rh * 0.6;
  vec3 nb = vec3(0.);
  for (int i = 0; i < cnt; i++) {
    int k = s0 + i;
    vec4 S = texelFetch(uSph, ivec2(k & 1023, k >> 10), 0);
    vec3 dp = lp - S.xyz; float dl = length(dp);
    nb += dp / max(dl, 1e-3) * exp(-7. * max((dl - S.w) / S.w, -0.1));    // smooth-union normal: seams blend
    vec3 o2 = S.xyz - P; float bb = dot(o2, Ll);
    vec3 oa = S.xyz - Pa; occ += max(0., 1. - dot(oa, oa) / (S.w * S.w));
    if (bb <= 0.) continue;
    vec3 q = o2 - Ll * bb; float x = 1. - dot(q, q) / (S.w * S.w);
    if (x > 0.) od += x * S.w;
  }
  vec3 ns = normalize(nb * isc + nl * isc * 0.15);
  vec3 n = base ? nl : normalize(mix(ns, nm, 0.4));
  float T = exp(-od / (B.w * 0.16));
  float ao = exp(-occ * 0.3);
  float wy = B.y + lp.y * sy;
  float alt = smoothstep(800., 9000., wy);
  vec3 sunC = mix(vec3(1.0, 0.28, 0.12), vec3(1.0, 0.42, 0.27), alt) * 1.75;
  float ndl = dot(n, Lk);
  float diff = smoothstep(-0.05, 0.5, ndl);
  vec3 ne = base ? nl : normalize(mix(ns, nm, 0.7));
  float rimS = pow(1. - abs(dot(ne, rd)), 4.) * smoothstep(-0.05, 0.5, dot(ne, Lk)) * (1. - 0.6 * thin);
  float lit = (diff * 0.85 + rimS * 0.8) * T;
  float lq = lit * 4.; lq = (floor(lq) + smoothstep(0.3, 0.7, fract(lq))) / 4.;      // soft posterize: no contour rings
  lit = mix(lit, lq, 0.25);
  vec2 nh = normalize(n.xz + vec2(1e-5, 0.)); float sunw = pow(0.5 + 0.5 * dot(nh, normalize(uSun.xz)), 2.);
  vec3 side = mix(vec3(0.16, 0.12, 0.32), vec3(0.55, 0.20, 0.20), sunw);
  vec3 up = vec3(0.08, 0.10, 0.32);
  vec3 dn = mix(vec3(0.15, 0.09, 0.18), vec3(0.55, 0.20, 0.12), sunw);
  vec3 amb = n.y > 0. ? mix(side, up, n.y) : mix(side, dn, -n.y);
  vec3 col = 0.95 * (sunC * lit + amb * (0.5 + 0.5 * ao) * (1. - 0.3 * lit));
  col += vec3(0.42, 0.04, 0.12) * clamp(lit * (1. - lit) * 4., 0., 1.) * (0.6 + 0.4 * sunw);   // saturated pink at the terminator
  float fwd = max(dot(rd, uSun), 0.);
  float lining = (pow(fwd, 5.) * 0.9 + pow(fwd, 50.) * 4.) * pow(1. - thin, 3.);
  col += sunC * lining * (0.35 + 0.65 * T);
  float haze = (1. - exp(-tw / 90000.)) * (0.5 + 0.5 * (1. - smoothstep(0.0, 0.25, rd.y)));
  col = mix(col, skyGrad(rd), clamp(haze, 0., 0.45));
  col += uFlashCol * uFlash * 0.35 * (0.3 + 0.7 * max(-n.y, 0.)) * (1. - uCalm);
  return col;
}

vec4 cumulus(vec3 rd, vec3 ro, float pixA, out float tNear) {
  float t1 = 1e9, a1 = 0., th1 = 0., r1 = 1.; vec3 n1 = vec3(0., 1., 0.), p1 = vec3(0.); int c1 = -1;
  float t2 = 1e9, a2 = 0., th2 = 0., r2 = 1.; vec3 n2 = vec3(0., 1., 0.), p2 = vec3(0.); int c2 = -1;
  vec3 tu = normalize(cross(rd, vec3(0., 1., 0.)) + vec3(1e-6, 0., 0.)); vec3 tv = cross(tu, rd);
  for (int c = 0; c < NC; c++) {
    vec4 B = uCB[c];
    vec3 oc = B.xyz - ro; float b = dot(oc, rd);
    if (b < 0.) continue;
    vec3 pp = oc - rd * b; if (dot(pp, pp) > B.w * B.w) continue;
    vec4 I = uCI[c]; int s0 = int(I.x), n = int(I.y); float baseL = I.z, sy = I.w;
    vec3 isc = vec3(1., 1. / sy, 1.);
    vec3 lro = (ro - B.xyz) * isc; vec3 lrdu = rd * isc; float lsc = length(lrdu); vec3 lrd = lrdu / lsc;
    for (int i = 0; i < n; i++) {
      int k = s0 + i;
      vec4 S = texelFetch(uSph, ivec2(k & 1023, k >> 10), 0);
      vec3 o2 = S.xyz - lro; float bb = dot(o2, lrd);
      if (bb <= 0.) continue;
      vec3 q = o2 - lrd * bb; float d2 = dot(q, q);
      float rm = S.w * 1.12;
      if (d2 > rm * rm) continue;
      vec2 uv = vec2(dot(q, tu), dot(q, tv)) / S.w;
      float fk = float(k);
      float nz = vn(uv * 2.6 + fk * 7.31) * 0.62 + vn(uv * 6.3 + fk * 3.17) * 0.38;
      float re = S.w * (0.84 + 0.26 * nz);
      float d = sqrt(d2);
      float fp = max(bb * pixA, 1e-3);
      float a = clamp(0.5 - (d - re) / fp, 0., 1.);
      if (a <= 0.) continue;
      float hh = sqrt(max(re * re - d2, 0.));
      float te = bb - hh, tx = bb + hh;
      vec3 nn = (lro + lrd * te - S.xyz) / re;
      if (d2 >= re * re) nn = -q / max(d, 1e-3);
      else { vec2 g = vec2(vn(uv * 3.3 + fk * 1.7), vn(uv * 3.3 + fk * 1.7 + 17.3)) - 0.5; nn = normalize(nn + (tu * g.x + tv * g.y) * 0.12); }
      if (lrd.y > 1e-5) {
        float tp = (baseL - lro.y) / lrd.y;
        if (tp > te) { te = tp; nn = vec3(0., -1., 0.); }
      }
      float ex = (lro.y + lrd.y * (d2 < re * re ? tx : bb) - baseL) / fp;
      a *= clamp(ex + 0.5, 0., 1.);
      if (a <= 0.) continue;
      float tw = te / lsc;
      float thn = hh / re;
      if (tw < t1) { t2 = t1; a2 = a1; n2 = n1; th2 = th1; c2 = c1; p2 = p1; r2 = r1; t1 = tw; a1 = a; n1 = nn; th1 = thn; c1 = c; p1 = lro + lrd * te; r1 = re; }
      else if (tw < t2) { t2 = tw; a2 = a; n2 = nn; th2 = thn; c2 = c; p2 = lro + lrd * te; r2 = re; }
    }
  }
  tNear = t1;
  if (c1 < 0) return vec4(0.);
  vec3 s1 = shadeCloud(c1, p1, n1, th1, r1, rd, t1);
  vec3 cc = s1 * a1; float A = a1;
  if (a1 < 0.999 && c2 >= 0) { vec3 s2 = shadeCloud(c2, p2, n2, th2, r2, rd, t2); cc += (1. - a1) * a2 * s2; A += (1. - a1) * a2; }
  return vec4(cc, A);
}

// ---- the power-up: a spiralling eyewall of storm cloud ringing the city around the ape, a glowing gold eye above it.
// The wall is the inner face of a slightly flared cylinder r = WR + WK (y - WY0) about the axis (0, *, 30), seen from inside
// (every camera of the film is within ~200 m of the axis), so it faces the lens instead of lying flat (no streaks).
// Three nested shells of billowing cloud (sheared into a helix, turning with t) give it depth; above the rim, the eye.
const vec2 VC = vec2(0., 30.);
const float WR = 820., WK = 0.15, WY0 = 270., WY1 = 1000.;
float vtxN(vec3 q) { return vn3(q) * 0.52 + vn3(q * 2.03 + 3.1) * 0.28 + vn3(q * 4.1 + 7.7) * 0.13 + vn3(q * 8.3 + 1.3) * 0.07; }
float vtxN2(vec3 q) { return vn3(q) * 0.65 + vn3(q * 2.03 + 3.1) * 0.35; }
// ray vs the shell's cone: the far (inner-face) hit for a camera inside; returns t or -1
float wallHit(vec3 ro, vec3 rd, float R0) {
  vec2 o = ro.xz - VC;
  float a0 = R0 + WK * (ro.y - WY0);
  float A = dot(rd.xz, rd.xz) - WK * WK * rd.y * rd.y;
  if (abs(A) < 1e-6) return -1.;
  float B = 2. * (dot(o, rd.xz) - WK * rd.y * a0);
  float Cc = dot(o, o) - a0 * a0;
  float D = B * B - 4. * A * Cc;
  if (D < 0.) return -1.;
  float sq = sqrt(D);
  float t1 = (-B - sq) / (2. * A), t2 = (-B + sq) / (2. * A);
  float tn = min(t1, t2), tf = max(t1, t2);
  float t = tn > 1. ? tn : tf;
  if (t <= 1.) return -1.;
  float y = ro.y + rd.y * t;
  if (R0 + WK * (y - WY0) <= 0.) return -1.;
  return t;
}
// one shell: premultiplied colour + alpha. fs: shell index 0 (inner, ragged) .. 2 (outer, solid)
vec4 wallShell(vec3 ro, vec3 rd, float t, float fs, float P, float pixA, out float yHit) {
  vec3 hp = ro + rd * t;
  yHit = hp.y;
  if (hp.y < WY0 - 300. || hp.y > WY1 + 220.) return vec4(0.);
  vec2 d = hp.xz - VC; float rr = length(d);
  vec2 er = d / max(rr, 1e-3);
  // helical swirl: the sample point turns about the axis with height and time
  float ang = uTime * (0.26 - 0.05 * fs) + hp.y * 0.0012 + fs * 2.1;
  float ca = cos(ang), sa = sin(ang);
  vec3 q = vec3(ca * d.x - sa * d.y, hp.y * 1.3, sa * d.x + ca * d.y) / 230. + vec3(fs * 5.3, 0., fs * 2.9);
  float n = vtxN(q);
  // ragged base with hanging lobes, lumpy rim, growing with the power
  float yb = WY0 + 110. * (vtxN2(q * 0.33 + 9.) - 0.5) * 2. + 120. * (1. - smoothstep(0.1, 0.8, P));
  float yt = WY1 + 120. * (vtxN2(q * 0.4 + 4.) - 0.5) * 2. - 160. * fs;
  float prof = smoothstep(yb - 140., yb + 220., hp.y) * (1. - smoothstep(yt - 280., yt + 60., hp.y));
  float grow = smoothstep(0.03, 0.85, P);
  float thr = mix(1.15, 0.52 - 0.08 * fs, grow);
  float dens = n * 0.95 + prof * 0.62 - thr;
  float fw = t * pixA / (230. * max(abs(dot(rd, vec3(er.x, 0., er.y))), 0.25));
  float aa = clamp(fw * 1.5, 0.015, 0.25);
  float al = smoothstep(-aa, aa, dens) * smoothstep(0., 0.2, prof);
  if (al <= 0.002) return vec4(0.);
  // billow normal: the noise as a height field bulging toward the axis
  vec3 tg = vec3(-er.y, 0., er.x);
  float n0 = vtxN2(q), nT = vtxN2(q + vec3(ca * tg.x - sa * tg.z, 0., sa * tg.x + ca * tg.z) * 0.18), nU = vtxN2(q + vec3(0., 0.18 * 1.3, 0.));
  vec3 Nin = normalize(vec3(-er.x, WK, -er.y));
  vec3 nrm = normalize(Nin - tg * (nT - n0) / 0.18 * 0.9 - vec3(0., 1., 0.) * (nU - n0) / 0.18 * 0.9);
  // light: the gold eye above the axis, the low sun behind the wall, warm bounce from the sunset city below
  vec3 Le = normalize(vec3(VC.x, WY1 + 900., VC.y) - hp);
  float de = clamp(dot(nrm, Le) * 0.6 + 0.4, 0., 1.);
  float dq = de * 3.; dq = (floor(dq) + smoothstep(0.25, 0.75, fract(dq))) / 3.;
  de = mix(de, dq, 0.45);
  float hgt = smoothstep(yb, yt, hp.y);
  float core = smoothstep(0., 0.5, dens);
  vec3 body = mix(vec3(0.14, 0.085, 0.19), vec3(0.075, 0.06, 0.15), core * (0.4 + 0.6 * fs * 0.5));
  body *= 0.85 + 0.3 * hgt;
  float gl = uGold * 1.45 + P * 0.38;
  vec3 col = body;
  col += vec3(1.0, 0.56, 0.20) * gl * de * de * (0.18 + 0.82 * hgt * hgt) * (1. - 0.35 * fs);
  float edge = 1. - smoothstep(0.0, 0.28, dens);
  col += vec3(1.0, 0.62, 0.26) * gl * edge * hgt * 0.55;                                   // thin edges glow with the eye
  float fwd = pow(max(dot(normalize(rd.xz + 1e-5), normalize(uSun.xz)), 0.), 3.);
  col += vec3(1.25, 0.46, 0.22) * fwd * edge * (1. - hgt) * 0.9;                           // sun through the ragged base
  col += vec3(0.42, 0.17, 0.18) * max(-nrm.y, 0.) * (1. - hgt) * 0.55;                     // sunset bounce on the undersides
  float fl = uFlash * 0.6 + step(0.84, h13(vec3(floor(uTime * 9.), fs, 3.))) * smoothstep(0.5, 1.0, P) * 1.6 * smoothstep(0.55, 0.8, vn3(q * 0.35 + floor(uTime * 9.)));
  col += mix(uFlashCol, vec3(0.75, 0.85, 1.0), step(uFlash, 0.05)) * fl * (0.4 + 0.6 * core) * (0.4 + 0.8 * edge);
  return vec4(col * al, al);
}
vec3 vortex(vec3 col, vec3 rd, vec3 ro, float pixA) {
  float P = uPower;
  float form = smoothstep(0.0, 0.2, P);
  // which part of the sky: under the wall (the sunset gap), the wall, or the eye above the rim
  float tO = wallHit(ro, rd, WR + 170.);
  float yO = tO > 0. ? ro.y + rd.y * tO : (rd.y > 0. ? 1e5 : -1e5);
  float above = smoothstep(WY1 - 150., WY1 + 250., yO);
  // the storm darkens and cools the sky it covers; the eye glows gold
  float cover = smoothstep(WY0 - 260., WY0 + 80., yO) * form;
  col = mix(col, col * vec3(0.62, 0.58, 0.80), 0.55 * cover * (1. - above));
  if (rd.y > 0.) {
    vec3 E = normalize(vec3(VC.x, WY1 + 1400., VC.y) - ro);
    float ce = max(dot(rd, E), 0.);
    float tp = (WY1 + 900. - ro.y) / max(rd.y, 0.02); vec2 pe = ro.xz + rd.xz * tp - VC; float rE = length(pe);
    float sp = atan(pe.y, pe.x) - 2.6 * log(rE / 160. + 1.) + uTime * 0.45;
    float arms = 0.5 + 0.5 * sin(sp * 3. + 2.5 * vn(pe / 420. + 3.));
    float gE = (uGold * 1.9 + P * 0.42) * form;
    vec3 eye = vec3(1.0, 0.60, 0.24) * gE * (0.55 + 0.9 * pow(ce, 6.) + 2.2 * pow(ce, 40.)) * mix(0.7, 1.25, arms);
    eye += vec3(1.0, 0.85, 0.55) * gE * 1.6 * exp(-rE / 260.);
    col = mix(col, col * 0.45 + eye, above);
  }
  // the wall: three shells, inner first
  vec4 acc = vec4(0.);
  for (int i = 0; i < 3; i++) {
    float fs = float(i);
    float t = wallHit(ro, rd, WR + fs * 80.);
    if (t < 0.) continue;
    float yH;
    vec4 c = wallShell(ro, rd, t, fs, P, pixA, yH);
    acc.rgb += (1. - acc.a) * c.rgb; acc.a += (1. - acc.a) * c.a;
    if (acc.a > 0.995) break;
  }
  acc *= form;
  return col * (1. - acc.a) + acc.rgb;
}

void main() {
  vec3 ro = cameraPosition;
  vec3 rd = normalize(vW - cameraPosition);
  float pixA = max(length(fwidth(rd)), 2e-5);
  vec3 col = skyGrad(rd);
  float cs = dot(rd, uSun);
  float sunAng = acos(clamp(cs, -1., 1.));
  if (rd.y > -0.03) {
    col += sunGlow(rd, sunAng);
    float sr = 0.0115;
    float disc = 1. - smoothstep(sr - pixA, sr + pixA, sunAng);
    float limb = 1. - 0.35 * pow(clamp(sunAng / sr, 0., 1.), 2.);
    col = mix(col, vec3(48., 26., 9.) * limb, disc);
    vec4 ci = cirrus(rd, ro);
    col = mix(col, ci.rgb, ci.a);
    col = stratus(col, rd, pixA, sunAng);
    float dA; vec4 ac = altocu(rd, ro, dA);
    float tC; vec4 cu = cumulus(rd, ro, pixA, tC);
    col = mix(col, ac.rgb, ac.a);                     // the dappled sheet always sits behind the towers
    col = col * (1. - cu.a) + cu.rgb;
  }
  // aerial haze: the last degrees above the horizon melt into the fog colour of the far sea, most toward the sun
  {
    float e = abs(rd.y);
    vec2 hz = normalize(rd.xz + vec2(1e-6, 0.)), hs = normalize(uSun.xz);
    float ts = pow(0.5 + 0.5 * dot(hz, hs), 2.);
    float hw = (1. - smoothstep(0.0, mix(0.03, 0.06, ts), e));
    hw = hw * hw * (3. - 2. * hw);
    vec3 hc = uFog * (1. + 0.6 * ts) + sunGlow(normalize(vec3(rd.x, 0.004, rd.z)), sunAng) * 0.35;
    col = mix(col, hc, hw * mix(0.45, 0.8, ts) * (1. - uCalm * 0.5));
  }
  if (uCalm < 0.5 && uPower > 0.001) col = vortex(col, rd, ro, pixA);
  gl_FragColor = vec4(max(col, 0.), 1.);
}
`;

export default class Sky {
  constructor(ctx) {
    this.ctx = ctx;
    const L = ctx.ST.light(0);
    const { tex, CB, CI, count } = buildClouds();
    this.puffs = count;
    this.uniforms = {
      uSun: { value: L.sunDir.clone().normalize() },
      uTime: { value: 0 }, uPower: { value: 0 }, uGold: { value: 0 }, uFlash: { value: 0 }, uCalm: { value: 0 },
      uFlashCol: { value: new THREE.Color(1, 1, 1) }, uFog: { value: L.fogColor.clone() },
      uSph: { value: tex }, uCB: { value: CB }, uCI: { value: CI },
    };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG(CB.length),
      side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1e6;
    this.mesh.matrixAutoUpdate = false;
    const cp = new THREE.Vector3();
    this.mesh.onBeforeRender = (renderer, scene, camera) => {
      cp.setFromMatrixPosition(camera.matrixWorld);
      const r = Math.min(R_SKY, (camera.far ?? 30000) * 0.5);
      this.mesh.matrixWorld.makeScale(r, r, r).setPosition(cp);
    };
    this.root = new THREE.Group();
    this.root.add(this.mesh);
    ctx.scene.add(this.root);
  }

  async init() {
    const r = this.ctx.renderer;
    const pmrem = new THREE.PMREMGenerator(r);
    const envScene = new THREE.Scene();
    envScene.add(this.mesh);
    this.uniforms.uCalm.value = 1;
    this.envMap = pmrem.fromScene(envScene, 0, 0.1, 100, { size: 512, position: new THREE.Vector3(0, 40, 150) }).texture;
    this.uniforms.uCalm.value = 0;
    this.root.add(this.mesh);
    pmrem.dispose();
  }

  update(t, S) {
    const u = this.uniforms;
    u.uSun.value.copy(S.light.sunDir).normalize();
    u.uTime.value = t;
    u.uPower.value = S.power ?? 0;
    u.uGold.value = S.gold ?? 0;
    u.uFlash.value = S.flash ?? 0;
    const fc = S.flashColor ?? [1, 1, 1];
    u.uFlashCol.value.setRGB(fc[0], fc[1], fc[2]);
    const fog = this.ctx.scene.fog;
    u.uFog.value.copy(fog?.color ?? S.light.fogColor);
  }
}