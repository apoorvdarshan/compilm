// …anyway — life in the sky at magic hour (opt-in: node render.mjs --with=air).
//  - jet 1 (shot A): a wide-body twin climbing away over the lane toward the sunset, its twin engine trails
//    merging into one glowing pink-gold contrail (a camera-facing GPU ribbon, closed-form in t)
//  - jet 2 (shot G): a second airliner crossing the end-card sky side-on, nav lights steady, beacon and strobes blinking
//  - a small advertising blimp drifting over the town, its side screen softly glowing (blank, no branding)
//  - birds in loose V formations, flapping (instanced, flap computed on the GPU from film time)
// Everything is built in code (lofted airfoils, swept rings) and drawn with its own magic-hour shading: backlit
// silhouettes with a warm rim, sky-dome ambient, aerial haze toward the sky gradient (scene fog is off for these
// distant objects, the film's FogExp2 would wash them out at 1-3 km).
// Staging is per shot (STAGE below): each actor flies a straight closed-form path p(t) = p + v (t - tr) inside the shots
// it is listed in and is hidden elsewhere, so the lead can move or drop any of them by editing one table.
import * as THREE from 'three';

// ------------------------------------------------------------------------------------------------ staging (world metres)
// p: position at film time tr, v: velocity (m/s). Jets: heading = v. Blimp: heading = yaw (deg, 0 = -z, + toward +x).
// birds: list of formations { p, v, tr, n (birds), seed, s (scale) }.
const STAGE = {
  // A: high in the upper right, crossing right to left (westward) with its trail running off the right edge, clear of
  // the meteor's path (upper left -> centre); the camera's tilt reveals it. A V of birds over the town scatters at impact.
  A: {
    jet1: { p: [58, 878, -1017], v: [-103, 3, 18], tr: 1.5, trail: true, roll: 0.04 },
    birds: [{ p: [-29, 57, 159], v: [12, 0.5, -2], tr: 0.3, n: 9, seed: 3, s: 1.5, scatter: 0.75 }],
  },
  // G (end card, title band ~41-49% of the frame height): jet side-on in the upper left, heading for the sunset,
  // the blimp upper right, birds homing low on the left.
  G: {
    jet2: { p: [-316, 478, -755], v: [-82, -2, 22], tr: 20.2, roll: 0.02 },
    blimp: { p: [-200, 138, -222], v: [2.4, 0, -0.9], tr: 20.2, yaw: 70 },
    birds: [
      { p: [-70, 58, 72], v: [-2.5, 0.3, -11.7], tr: 20.2, n: 11, seed: 7, s: 1.6 },
      { p: [-55, 95, 7], v: [-3.1, 0.2, -11.6], tr: 20.2, n: 7, seed: 11, s: 1.6 },
    ],
  },
};

// ------------------------------------------------------------------------------------------------ shared GLSL
const SKY = /* glsl */`
uniform vec3 uSun;
uniform vec3 uSunCol;
// the sky module's painted gradient (src/env/sky.js skyGrad), so the haze matches the sky behind each object
vec3 airSky(vec3 rd) {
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
float airHaze(float d, vec3 rd) {
  return clamp((1. - exp(-d / 15000.)) * (0.65 + 0.35 * (1. - smoothstep(0.0, 0.35, rd.y))), 0., 0.9);
}
`;

// painted metal / fabric: cel terminator, sky-dome ambient, warm terminator band, backlit rim, sun glint, haze
const PAINT_VS = /* glsl */`
varying vec3 vN;
varying vec3 vW;
varying vec3 vCol;
#ifdef GORES
varying vec2 vUv;
#endif
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vCol = color;
#ifdef GORES
  vUv = uv;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const PAINT_FS = /* glsl */`
${SKY}
uniform float uRim;
uniform float uAmb;
varying vec3 vN;
varying vec3 vW;
varying vec3 vCol;
#ifdef GORES
varying vec2 vUv;
#endif
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 alb = vCol;
#ifdef GORES
  // envelope gores: thin seams every 1/16 of the girth, anti-aliased
  float gx = fract(vUv.x * 16.0);
  float gw = fwidth(vUv.x * 16.0);
  float seam = 1.0 - smoothstep(0.0, max(gw * 1.5, 0.04), min(gx, 1.0 - gx));
  alb *= 1.0 - 0.10 * seam;
#endif
  float ndl = dot(N, uSun);
  float lit = smoothstep(-0.02, 0.12, ndl);
  // sky dome ambient by normal: violet zenith, warm horizon toward the sun, dusky town below
  vec2 hs = normalize(uSun.xz);
  float tw = 0.5 + 0.5 * dot(normalize(N.xz + vec2(1e-5, 0.)), hs);
  vec3 skyUp = vec3(0.17, 0.18, 0.44);
  vec3 hor = mix(vec3(0.46, 0.30, 0.44), vec3(1.05, 0.50, 0.30), tw * tw);
  vec3 gnd = vec3(0.24, 0.16, 0.18);
  vec3 amb = N.y > 0. ? mix(hor, skyUp, pow(N.y, 0.8)) : mix(hor, gnd, pow(-N.y, 0.7));
  vec3 col = alb * (amb * uAmb + uSunCol * lit * 0.82);
  col += alb * vec3(0.55, 0.10, 0.14) * smoothstep(-0.22, 0.0, ndl) * (1. - lit) * 0.7;   // pink terminator band
  float nv = clamp(dot(N, V), 0., 1.);
  float fres = pow(1. - nv, 2.6);
  float behind = clamp(dot(-V, uSun), 0., 1.);
  col += uSunCol * fres * smoothstep(-0.35, 0.25, ndl) * (0.25 + 1.1 * behind) * uRim;     // warm backlit rim
  vec3 H = normalize(uSun + V);
  col += uSunCol * pow(max(dot(N, H), 0.), 160.) * 4.0 * lit;                              // sun glint on the paint
  float d = length(vW - cameraPosition);
  col = mix(col, airSky(-V), airHaze(d, -V));
  gl_FragColor = vec4(max(col, 0.), 1.0);
}
`;

// the blimp's blank screen: soft cool-lilac glow, LED grain that fades with distance, a slow shimmer, dark bezel
const SCREEN_FS = /* glsl */`
${SKY}
uniform float uTime;
uniform float uGlow;
varying vec3 vN;
varying vec3 vW;
varying vec3 vCol;
varying vec2 vUv;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  vec2 uv = vUv;
  vec2 fw = fwidth(uv);
  // rounded panel in metre-ish units (the screen is ~3x wider than tall), thin dark bezel
  vec2 p = (uv - 0.5) * vec2(3.0, 1.0);
  vec2 hb = vec2(1.5 - 0.07, 0.5 - 0.07);
  float rr = 0.13;
  vec2 dq = abs(p) - hb + rr;
  float sd = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - rr;
  float aa = max(fwidth(sd), 1e-4);
  float inside = 1.0 - smoothstep(-aa, aa, sd);
  float vig = 0.62 + 0.38 * exp(-dot(p, p) * 0.55);
  vec3 base = mix(vec3(0.56, 0.84, 1.0), vec3(0.98, 0.78, 1.0), smoothstep(0.1, 0.95, uv.y));
  float sweep = fract(uTime * 0.12 + 0.3);
  float sh = 0.94 + 0.10 * exp(-pow((uv.x + 0.4 * uv.y - sweep * 1.8 + 0.2) * 5.0, 2.0)) + 0.03 * sin(uv.y * 90.0);
  // LED grain: visible only when a cell is several pixels wide
  vec2 cell = uv * vec2(160.0, 40.0);
  vec2 cf = abs(fract(cell) - 0.5);
  float led = smoothstep(0.5, 0.32, max(cf.x, cf.y));
  float ledVis = 1.0 - smoothstep(0.15, 0.4, max(fw.x * 160.0, fw.y * 40.0));
  float g = mix(1.0, 0.82 + 0.18 * led, ledVis);
  vec3 em = base * vig * sh * g * uGlow;
  vec3 bezel = vec3(0.035, 0.035, 0.05) + uSunCol * 0.04 * pow(1.0 - clamp(dot(normalize(vN), V), 0., 1.), 2.0);
  vec3 col = mix(bezel, em, inside);
  float d = length(vW - cameraPosition);
  col = mix(col, airSky(-V), airHaze(d, -V) * 0.8);
  gl_FragColor = vec4(col, 1.0);
}
`;

// navigation / beacon / strobe lights: screen-space point sprites, additive HDR (the bloom makes the glow)
const LIGHT_VS = /* glsl */`
attribute vec3 aCol;
attribute vec3 aInfo;     // x: lens size (m), y: mode (0 steady, 1 beacon, 2 strobe), z: phase (s)
uniform float uTime;
uniform float uPx;        // pixels per metre at 1 m distance
uniform float uRes;       // render height / 1920
uniform float uGain;
varying vec3 vC;
float blink(float mode, float ph) {
  if (mode < 0.5) return 1.0;
  if (mode < 1.5) { float x = fract((uTime + ph) * 1.0); return smoothstep(0.0, 0.015, x) * (1.0 - smoothstep(0.07, 0.15, x)); }
  float x = mod(uTime + ph, 1.35);
  float f1 = smoothstep(0.0, 0.01, x) * (1.0 - smoothstep(0.05, 0.08, x));
  float f2 = smoothstep(0.17, 0.18, x) * (1.0 - smoothstep(0.22, 0.25, x));
  return max(f1, f2);
}
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float d = max(-mv.z, 1.0);
  mv.xyz += normalize(-mv.xyz) * min(3.0, d * 0.003);
  float b = blink(aInfo.y, aInfo.z);
  float px = aInfo.x * uPx / d;
  float sz = clamp(px * 7.0, 3.2 * uRes, 30.0 * uRes);
  gl_PointSize = sz * (aInfo.y > 0.5 ? (0.55 + 0.9 * b) : 1.0);
  // keep the energy of sub-pixel lamps roughly constant as they shrink
  float e = clamp(px * 7.0 / (3.2 * uRes), 0.25, 1.0);
  vC = aCol * b * uGain * mix(0.55, 1.0, e);
  gl_Position = projectionMatrix * mv;
}
`;
const LIGHT_FS = /* glsl */`
varying vec3 vC;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  float core = exp(-r2 * 14.0);
  float halo = exp(-r2 * 3.5) * 0.22;
  gl_FragColor = vec4(vC * (core + halo) * (1.0 - r2 * r2), 1.0);
}
`;

// the contrail: a ribbon of nSeg segments over age a in [0, uMaxAge] seconds behind the engines, rebuilt in the vertex
// shader every frame from the jet's straight path (closed-form), facing the camera, with two engine lines merging
const TRAIL_VS = /* glsl */`
attribute float aAge;
attribute float aSide;
uniform vec3 uJet;        // engine exit centre now
uniform vec3 uVel;        // jet velocity
uniform vec3 uWind;
uniform vec3 uLat;        // jet lateral axis (unit)
uniform float uMaxAge;
uniform float uSep;       // engine half-spacing (m)
uniform float uPixK;      // metres per pixel at 1 m distance
varying float vX;
varying float vSep;
varying float vW;
varying float vA;
varying float vD;
varying vec3 vDir;
varying float vPix;
vec3 centre(float a) {
  vec3 c = uJet - uVel * a + uWind * a;
  c.y -= 2.2 * a * (1.0 - 0.45 * min(a / 50.0, 1.0));                      // the vortex pair sinks, then slows
  float m = smoothstep(4.0, 30.0, a);
  c += uLat * (sin(a * 0.071 + 1.3) * 9.0 + sin(a * 0.23 + 0.5) * 2.5) * m;  // slow meander as it ages
  c.y += sin(a * 0.093 + 0.4) * 4.0 * m;
  return c;
}
float lineW(float a) { return 1.1 + 1.5 * a + 0.02 * a * a; }            // sigma of one engine line (m)
void main() {
  float a = aAge * aAge * uMaxAge;
  vec3 C = centre(a);
  vec3 T = normalize(centre(a + 0.35) - C);
  vec3 Vd = normalize(C - cameraPosition);
  vec3 B = normalize(cross(T, Vd));
  float sep = uSep * (1.0 - smoothstep(2.0, 11.0, a)) * clamp(length(cross(uLat, Vd)), 0.0, 1.0);
  float w = lineW(a);
  float d = length(C - cameraPosition);
  float pix = d * uPixK;
  float hw = max(sep + 3.0 * w, 3.0 * pix);
  vec3 P = C + B * hw * aSide;
  vX = aSide * hw; vSep = sep; vW = w; vA = a; vD = d; vDir = Vd; vPix = pix;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
}
`;
const TRAIL_FS = /* glsl */`
${SKY}
uniform float uMaxAge;
uniform float uOpacity;
varying float vX;
varying float vSep;
varying float vW;
varying float vA;
varying float vD;
varying vec3 vDir;
varying float vPix;
float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main() {
  float w = sqrt(vW * vW + 0.36 * vPix * vPix);                 // never thinner than the pixel
  float g1 = exp(-0.5 * pow((vX - vSep) / w, 2.0));
  float g2 = exp(-0.5 * pow((vX + vSep) / w, 2.0));
  float merge = smoothstep(0.0, 1.0, 1.0 - vSep / max(3.0 * w, 1e-3));
  float prof = mix(max(g1, g2), min(1.0, g1 + g2), merge);
  // optical depth: dense right behind the engines, thinning as the trail spreads (mass is conserved)
  float dens = 1.1 * (1.6 / (1.0 + 0.45 * vW)) + 0.14;
  dens *= smoothstep(0.08, 0.55, vA);                             // the clear gap before condensation
  dens *= 1.0 - smoothstep(uMaxAge * 0.35, uMaxAge, vA);
  // billows along the older trail
  float bil = 0.78 + 0.22 * n1(vA * 1.7 + 3.0) + 0.12 * n1(vA * 5.3 + vX * 0.08);
  dens *= mix(1.0, bil, smoothstep(2.0, 12.0, vA));
  float alpha = clamp(prof * dens, 0.0, 1.0) * uOpacity;
  // light: low sun from behind = strong forward scattering, gold near the sun, rose-pink away from it
  float fwd = max(dot(vDir, uSun), 0.0);
  float fs = pow(fwd, 3.0) * 0.9 + pow(fwd, 16.0) * 1.6;
  vec3 gold = vec3(1.75, 0.98, 0.46);
  vec3 rose = vec3(1.25, 0.56, 0.66);
  vec3 col = mix(rose, gold, clamp(fs * 0.85, 0.0, 1.0)) * (0.8 + 0.45 * fs);
  col *= mix(1.12, 0.78, smoothstep(1.0, 25.0, vA));              // fresh trail brightest
  col = mix(col, airSky(vDir) * 1.15, airHaze(vD, vDir));
  gl_FragColor = vec4(col, alpha);
}
`;

// birds: dark backlit silhouettes, wings flapping from film time (instanced)
const BIRD_VS = /* glsl */`
attribute float aPart;    // 0 body, 1 inner wing, 2 outer wing
attribute vec2 aSeed;     // per bird: flap phase (cycles), flap rate (Hz)
uniform float uTime;
uniform float uGlide;
varying vec3 vW;
varying float vPart;
void main() {
  vec3 p = position;
  float ph = 6.2831853 * (uTime * aSeed.y + aSeed.x);
  // flap with short glides: amplitude breathes on a slow per-bird cycle
  float amp = mix(0.72, 0.10, uGlide * smoothstep(0.55, 0.95, sin(6.2831853 * (uTime * 0.23 + aSeed.x * 0.37)) * 0.5 + 0.5));
  float th = sin(ph) * amp + 0.10;
  float th2 = 0.42 * sin(ph - 0.9) * amp;
  float side = p.x >= 0.0 ? 1.0 : -1.0;
  float sh = 0.05, wr = 0.40;
  float s = abs(p.x);
  if (aPart > 0.5 && aPart < 1.5) {
    float r = s - sh;
    p.x = side * (sh + r * cos(th));
    p.y += r * sin(th);
  } else if (aPart > 1.5) {
    float r1 = wr - sh, r2 = s - wr;
    float wx = sh + r1 * cos(th), wy = r1 * sin(th);
    p.x = side * (wx + r2 * cos(th + th2));
    p.y += wy + r2 * sin(th + th2);
  }
  p.y -= 0.06 * sin(ph) * amp;                                    // the body bobs against the wings
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vW = w.xyz; vPart = aPart;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const BIRD_FS = /* glsl */`
${SKY}
varying vec3 vW;
varying float vPart;
void main() {
  vec3 V = normalize(vW - cameraPosition);
  float fwd = max(dot(V, uSun), 0.0);
  vec3 col = vec3(0.030, 0.024, 0.040) + uSunCol * 0.05 * pow(fwd, 6.0);
  float d = length(vW - cameraPosition);
  col = mix(col, airSky(V), clamp(airHaze(d, V) + d / 5000.0, 0.0, 0.8));
  gl_FragColor = vec4(col, 1.0);
}
`;

// ------------------------------------------------------------------------------------------------ geometry building
const col = (hex) => new THREE.Color(hex);    // sRGB hex -> linear working colour

class GB {
  constructor() { this.p = []; this.c = []; this.uv = []; this.i = []; }
  v(x, y, z, c, u = 0, w = 0) { this.p.push(x, y, z); this.c.push(c.r, c.g, c.b); this.uv.push(u, w); return this.p.length / 3 - 1; }
  // rings: [{ pts: [[x,y,z]...] (closed loop, same count), c: [x,y,z] centre }]; colour fn (k, j, pt) -> Color
  loft(rings, cf, { capStart = false, capEnd = false, uvf = null } = {}) {
    const n = rings[0].pts.length, base = this.p.length / 3, i0 = this.i.length;
    rings.forEach((r, k) => r.pts.forEach((q, j) => { const uv = uvf ? uvf(k, j) : [0, 0]; this.v(q[0], q[1], q[2], cf(k, j, q), uv[0], uv[1]); }));
    for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < n; j++) {
      const a = base + k * n + j, b = base + k * n + ((j + 1) % n), c = base + (k + 1) * n + ((j + 1) % n), d = base + (k + 1) * n + j;
      this.orient([a, b, c], rings[k].c, rings[k + 1].c); this.orient([a, c, d], rings[k].c, rings[k + 1].c);
    }
    const cap = (k, kIn) => {
      const r = rings[k], cc = this.v(r.c[0], r.c[1], r.c[2], cf(k, 0, r.c));
      const inner = rings[kIn].c;
      for (let j = 0; j < n; j++) this.orientCap([cc, base + k * n + j, base + k * n + ((j + 1) % n)], inner);
    };
    if (capStart) cap(0, 1);
    if (capEnd) cap(rings.length - 1, rings.length - 2);
    return [i0, this.i.length];
  }
  _n(t) {
    const P = this.p, A = t[0] * 3, B = t[1] * 3, C = t[2] * 3;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2];
    const wx = P[C] - P[A], wy = P[C + 1] - P[A + 1], wz = P[C + 2] - P[A + 2];
    return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx, (P[A] + P[B] + P[C]) / 3, (P[A + 1] + P[B + 1] + P[C + 1]) / 3, (P[A + 2] + P[B + 2] + P[C + 2]) / 3];
  }
  // side face: its normal must point away from the axis segment between the two ring centres
  orient(t, c0, c1) {
    const [nx, ny, nz, mx, my, mz] = this._n(t);
    const ax = c1[0] - c0[0], ay = c1[1] - c0[1], az = c1[2] - c0[2], al = ax * ax + ay * ay + az * az || 1;
    const k = Math.min(1, Math.max(0, ((mx - c0[0]) * ax + (my - c0[1]) * ay + (mz - c0[2]) * az) / al));
    const rx = mx - (c0[0] + ax * k), ry = my - (c0[1] + ay * k), rz = mz - (c0[2] + az * k);
    if (nx * rx + ny * ry + nz * rz < 0) this.i.push(t[0], t[2], t[1]); else this.i.push(t[0], t[1], t[2]);
  }
  orientCap(t, inner) {
    const [nx, ny, nz, mx, my, mz] = this._n(t);
    if (nx * (mx - inner[0]) + ny * (my - inner[1]) + nz * (mz - inner[2]) < 0) this.i.push(t[0], t[2], t[1]); else this.i.push(t[0], t[1], t[2]);
  }
  // mirror a range of vertices/triangles across x = 0 (new copies, winding reversed)
  mirrorX(vStart, vEnd, iStart, iEnd) {
    const off = this.p.length / 3 - vStart;
    for (let v = vStart; v < vEnd; v++) { this.p.push(-this.p[v * 3], this.p[v * 3 + 1], this.p[v * 3 + 2]); this.c.push(this.c[v * 3], this.c[v * 3 + 1], this.c[v * 3 + 2]); this.uv.push(this.uv[v * 2], this.uv[v * 2 + 1]); }
    for (let q = iStart; q < iEnd; q += 3) this.i.push(this.i[q] + off, this.i[q + 2] + off, this.i[q + 1] + off);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// NACA 4-digit thickness, closed loop TE -> upper -> LE -> lower, as [u (0 LE..1 TE), t (fraction of chord)]
function airfoil(N, tc, camber = 0) {
  const th = (u) => 5 * tc * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
  const cb = (u) => camber * 4 * u * (1 - u);
  const out = [];
  for (let k = N; k >= 0; k--) { const u = (1 - Math.cos((Math.PI * k) / N)) / 2; out.push([u, cb(u) + th(u)]); }
  for (let k = 1; k < N; k++) { const u = (1 - Math.cos((Math.PI * k) / N)) / 2; out.push([u, cb(u) - th(u)]); }
  return out;
}
// lofted lifting surface. stations: { x, y, zl (leading edge z), ch (chord), tc }, chord runs toward -z.
// thickness direction = span x chord, so the same code makes wings, winglets and fins.
function surface(gb, st, cf, N = 7, camber = 0) {
  const rings = st.map((s, k) => {
    const a = st[Math.max(0, k - 1)], b = st[Math.min(st.length - 1, k + 1)];
    let sx = b.x - a.x, sy = b.y - a.y; const l = Math.hypot(sx, sy) || 1; sx /= l; sy /= l;
    let tx = -sy, ty = sx, tz = 0;
    if (s.thick) [tx, ty, tz] = s.thick;
    const foil = airfoil(N, s.tc, camber);
    const pts = foil.map(([u, t]) => [s.x + tx * t * s.ch, s.y + ty * t * s.ch, s.zl - u * s.ch + tz * t * s.ch]);
    return { pts, c: [s.x, s.y, s.zl - 0.42 * s.ch] };
  });
  return gb.loft(rings, cf, { capStart: true, capEnd: true });
}
// swept rings (fuselage, nacelles, envelopes): stations { z, y, rx, ry, x }
function body(gb, st, seg, cf, opts = {}) {
  const rings = st.map((s) => {
    const pts = [];
    for (let j = 0; j < seg; j++) {
      const a = (2 * Math.PI * j) / seg;
      pts.push([(s.x ?? 0) + Math.cos(a) * s.rx, s.y + Math.sin(a) * s.ry, s.z]);
    }
    return { pts, c: [s.x ?? 0, s.y, s.z] };
  });
  return gb.loft(rings, cf, opts);
}

function buildJet(lv) {
  const gb = new GB();
  const R = 2.85;
  const C = { body: col(lv.body), belly: col(lv.belly), wing: col(lv.wing), fin: col(lv.fin), cowl: col(lv.cowl), dark: col(0x15171f), metal: col(0x8e939d), lip: col(0xc9ccd2) };
  // fuselage: blunt-ogive nose with a slight droop, constant barrel, upswept tapering tail cone
  const fz = [];
  for (let k = 0; k <= 10; k++) fz.push(-30 + 2 * k);
  for (let k = 1; k <= 8; k++) fz.push(-10 + 4 * k);
  for (let k = 1; k <= 9; k++) fz.push(22 + 8 * (1 - Math.cos((Math.PI / 2) * (k / 9))));
  const st = fz.map((z) => {
    if (z > 22) { const u = Math.min(1, (z - 22) / 8); const f = Math.pow(Math.max(0, 1 - Math.pow(u, 2.3)), 0.5); return { z, y: -0.45 * u * u, rx: Math.max(1e-4, R * f), ry: Math.max(1e-4, R * 1.03 * f) }; }
    if (z < -10) { const u = (-10 - z) / 20; const r = R * (1 - 0.86 * Math.pow(u, 1.35)); return { z, y: 1.75 * Math.pow(u, 1.6), rx: r, ry: r * (1 - 0.1 * u) }; }
    return { z, y: 0, rx: R, ry: R * 1.03 };
  });
  st.unshift({ z: -30.25, y: 1.75, rx: 0.0001, ry: 0.0001 });
  body(gb, st, 24, (k, j, q) => {
    const a = (2 * Math.PI * j) / 24, s = Math.sin(a);
    if (q[2] > 27.2 && q[2] < 29.4 && s > 0.2 && Math.abs(Math.cos(a)) < 0.75) return C.dark;
    return s < -0.38 ? C.belly : C.body;
  });
  // wings (port, then mirrored): kinked trailing edge, 31 deg sweep, 6 deg dihedral, blended winglet
  const wingSt = [
    { x: 1.6, y: -1.75, zl: 5.5, ch: 11.5, tc: 0.15 },
    { x: 5.5, y: -1.45, zl: 3.15, ch: 9.2, tc: 0.13 },
    { x: 10.2, y: -0.95, zl: 0.3, ch: 6.55, tc: 0.115 },
    { x: 19.5, y: 0.0, zl: -5.3, ch: 4.3, tc: 0.105 },
    { x: 27.6, y: 0.85, zl: -10.2, ch: 2.5, tc: 0.10 },
    { x: 28.9, y: 1.35, zl: -11.2, ch: 2.05, tc: 0.095 },
    { x: 29.6, y: 2.4, zl: -12.0, ch: 1.6, tc: 0.09 },
    { x: 30.0, y: 4.2, zl: -13.3, ch: 0.85, tc: 0.08 },
  ];
  const v0 = gb.p.length / 3, i0 = gb.i.length;
  surface(gb, wingSt, (k) => (k === 0 ? C.belly : C.wing), 8, 0.012);
  // engine nacelle + pylon (port)
  const ex = 10.2, ey = -3.25;
  const nac = [[6.95, 1.36], [6.85, 1.52], [6.55, 1.64], [5.6, 1.72], [3.9, 1.68], [2.0, 1.5], [0.4, 1.22], [-0.45, 1.1]];
  body(gb, nac.map(([z, r]) => ({ x: ex, y: ey, z, rx: r, ry: r })), 18, (k) => (k === 0 ? C.lip : C.cowl));
  body(gb, [{ x: ex, y: ey, z: 6.75, rx: 1.4, ry: 1.4 }, { x: ex, y: ey, z: 6.5, rx: 0.0001, ry: 0.0001 }], 18, () => C.dark);
  body(gb, [[-0.4, 0.86], [-1.3, 0.7], [-2.2, 0.36], [-2.55, 0.0001]].map(([z, r]) => ({ x: ex, y: ey, z, rx: r, ry: r })), 12, () => C.metal, { capStart: true });
  const py = [[4.6, 0.0], [3.6, 1], [-1.6, 1], [-3.4, 0.2]];
  const pylonRings = py.map(([z, s]) => ({ pts: [[ex + 0.26, ey + 1.2, z], [ex + 0.26 * Math.max(s, 0.05), ey + 2.6, z - 0.4], [ex - 0.26 * Math.max(s, 0.05), ey + 2.6, z - 0.4], [ex - 0.26, ey + 1.2, z]], c: [ex, ey + 1.9, z] }));
  gb.loft(pylonRings, () => C.wing, { capStart: true, capEnd: true });
  // horizontal stabiliser (port)
  surface(gb, [{ x: 0.6, y: 1.25, zl: -20.6, ch: 6.6, tc: 0.10 }, { x: 10.4, y: 2.35, zl: -27.5, ch: 2.3, tc: 0.09 }], () => C.wing, 6);
  gb.mirrorX(v0, gb.p.length / 3, i0, gb.i.length);
  // vertical fin
  surface(gb, [
    { x: 0, y: 2.0, zl: -15.6, ch: 10.6, tc: 0.11, thick: [1, 0, 0] },
    { x: 0, y: 7.8, zl: -20.6, ch: 6.6, tc: 0.105, thick: [1, 0, 0] },
    { x: 0, y: 12.9, zl: -24.7, ch: 3.4, tc: 0.10, thick: [1, 0, 0] },
  ], (k, j, q) => (q[1] < 2.6 ? C.body : C.fin), 7);
  // dorsal fillet in front of the fin
  surface(gb, [{ x: 0, y: 2.2, zl: -12.5, ch: 4.5, tc: 0.08, thick: [1, 0, 0] }, { x: 0, y: 3.4, zl: -15.9, ch: 2.0, tc: 0.12, thick: [1, 0, 0] }], () => C.body, 5);
  const g = gb.geometry();
  // lamps (local): [x, y, z, r, g, b, lens size m, mode, phase]
  const lamps = [
    [29.0, 1.3, -11.0, 9, 0.35, 0.22, 0.35, 0, 0], [-29.0, 1.3, -11.0, 0.25, 9, 1.8, 0.35, 0, 0],
    [0, 1.95, -30.4, 6, 6, 6.2, 0.3, 0, 0],
    [0, 2.98, 3.0, 40, 2.2, 1.2, 0.5, 1, lv.beacon], [0, -2.98, -5.0, 40, 2.2, 1.2, 0.5, 1, lv.beacon + 0.5],
    [28.8, 1.25, -12.6, 70, 70, 76, 0.5, 2, lv.strobe], [-28.8, 1.25, -12.6, 70, 70, 76, 0.5, 2, lv.strobe], [0, 1.95, -30.6, 55, 55, 60, 0.4, 2, lv.strobe],
  ];
  return { geometry: g, lamps };
}

function buildBlimp() {
  const gb = new GB();
  const L = 46, Rm = 6.1;
  const C = { env: col(0xeeecf2), nose: col(0x5a5e66), fin: col(0x2c5ea8), finTip: col(0xe8533f), gond: col(0xdcdce2), glass: col(0x182030), dark: col(0x202228) };
  const shape = (s) => (Math.pow(s, 0.45) * Math.pow(1 - s, 0.62)) / 0.483;
  const zAt = (s) => L / 2 - s * L;
  const rAt = (s) => Rm * shape(s);
  const ss = [];
  for (let k = 0; k <= 44; k++) { const u = k / 44; ss.push(0.5 - 0.5 * Math.cos(Math.PI * u)); }
  ss[0] = 0.0004; ss[ss.length - 1] = 0.9995;
  const SEG = 36;
  const envSt = ss.map((s) => ({ z: zAt(s), y: 0, rx: rAt(s), ry: rAt(s) }));
  body(gb, envSt, SEG, (k) => (ss[k] < 0.012 ? C.nose : C.env), { uvf: (k, j) => [j / SEG, ss[k]] });
  // X-tail fins
  for (let q = 0; q < 4; q++) {
    const a = Math.PI / 4 + (q * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
    const rootS0 = 0.74, rootS1 = 0.975, tipS0 = 0.865, tipS1 = 0.985;
    const r0 = rAt(0.83) - 0.3, span = 4.3;
    const rootL = { r: r0, zl: zAt(rootS0), ch: zAt(rootS0) - zAt(rootS1) };
    const tipL = { r: rAt(0.92) + span, zl: zAt(tipS0), ch: zAt(tipS0) - zAt(tipS1) };
    const mk = (o) => ({ x: ca * o.r, y: sa * o.r, zl: o.zl, ch: o.ch, tc: 0.06, thick: [-sa, ca, 0] });
    surface(gb, [mk(rootL), mk({ r: (rootL.r + tipL.r) * 0.5, zl: (rootL.zl + tipL.zl) * 0.5, ch: (rootL.ch + tipL.ch) * 0.5 }), mk(tipL)], (k) => (k === 2 ? C.finTip : C.fin), 5);
  }
  // gondola
  const gz = [[8.6, 0.25], [8.0, 0.7], [6.8, 0.95], [3.0, 1.0], [0.2, 0.92], [-1.0, 0.7], [-1.6, 0.3]];
  const gy = -Math.abs(rAt(0.42)) - 0.85;
  const loop = (w, h, sc) => {
    const pts = [];
    for (let j = 0; j < 16; j++) {
      const a = (2 * Math.PI * j) / 16, c = Math.cos(a), s = Math.sin(a);
      pts.push([Math.sign(c) * Math.pow(Math.abs(c), 0.55) * w * sc, Math.sign(s) * Math.pow(Math.abs(s), 0.55) * h * sc]);
    }
    return pts;
  };
  const grings = gz.map(([z, sc]) => ({ pts: loop(1.25, 1.05, sc).map(([x, y]) => [x, gy + y, z]), c: [0, gy, z] }));
  gb.loft(grings, (k, j) => { const a = (2 * Math.PI * j) / 16, s = Math.sin(a); return s > 0.05 && s < 0.75 && k > 0 && k < gz.length - 1 ? C.glass : C.gond; }, { capStart: true, capEnd: true });
  for (const sx of [1, -1]) {
    body(gb, [[0.6, 0.0001], [0.3, 0.38], [-0.9, 0.42], [-1.5, 0.2]].map(([z, r]) => ({ x: sx * 2.15, y: gy - 0.2, z, rx: r, ry: r })), 10, () => C.dark, { capEnd: true });
    gb.loft([0.05, -0.75].map((z) => ({ pts: [[sx * 0.9, gy - 0.05, z], [sx * 2.0, gy - 0.1, z - 0.15], [sx * 2.0, gy - 0.3, z - 0.15], [sx * 0.9, gy - 0.35, z]], c: [sx * 1.45, gy - 0.2, z] })), () => C.dark, { capStart: true, capEnd: true });
  }
  const g = gb.geometry();
  // side screens (both sides), slightly proud of the envelope
  const sg = new GB();
  const s0 = 0.23, s1 = 0.64, nS = 26, nT = 10, tc = 0.06, dT = 0.52;
  for (const side of [1, -1]) {
    const rings = [];
    for (let k = 0; k <= nS; k++) {
      const s = s0 + ((s1 - s0) * k) / nS, z = zAt(s), r = rAt(s) + 0.07;
      const pts = [];
      for (let j = 0; j <= nT; j++) { const a = tc - dT + (2 * dT * j) / nT; pts.push([side * Math.cos(a) * r, Math.sin(a) * r, z]); }
      rings.push(pts);
    }
    const base = sg.p.length / 3;
    rings.forEach((pts, k) => pts.forEach((q, j) => sg.v(q[0], q[1], q[2], C.dark, side > 0 ? 1 - k / nS : k / nS, j / nT)));
    for (let k = 0; k < nS; k++) for (let j = 0; j < nT; j++) {
      const a = base + k * (nT + 1) + j, b = a + 1, c = a + nT + 2, d = a + nT + 1;
      const zc = zAt(s0 + ((s1 - s0) * (k + 0.5)) / nS);
      sg.orient([a, b, c], [0, 0, zc + 0.01], [0, 0, zc - 0.01]); sg.orient([a, c, d], [0, 0, zc + 0.01], [0, 0, zc - 0.01]);
    }
  }
  const screen = sg.geometry();
  const yTop = rAt(0.4) + 0.05, gb2 = gy - 1.1;
  const lamps = [
    [1.35, gy + 0.2, 7.2, 8, 0.3, 0.2, 0.3, 0, 0], [-1.35, gy + 0.2, 7.2, 0.25, 8, 1.6, 0.3, 0, 0],
    [0, 0, zAt(0.999) - 0.2, 5, 5, 5.2, 0.3, 0, 0],
    [0, yTop, zAt(0.4), 36, 2, 1.1, 0.45, 1, 0.31], [0, gb2, 3.0, 36, 2, 1.1, 0.45, 1, 0.81],
  ];
  return { geometry: g, screen, lamps };
}

function buildBird() {
  // local: +z forward, +y up, +x left wing. ~1.6 m span (a goose / heron-sized silhouette)
  const P = [], part = [], idx = [];
  const v = (x, y, z, k) => { P.push(x, y, z); part.push(k); return P.length / 3 - 1; };
  const nose = v(0, 0.02, 0.62, 0), neck = v(0, 0.03, 0.36, 0), tail = v(0, 0.0, -0.42, 0);
  const l = v(0.07, 0.0, 0.05, 0), r = v(-0.07, 0.0, 0.05, 0), t = v(0, 0.06, 0.02, 0), b = v(0, -0.06, 0.02, 0);
  idx.push(neck, l, t, neck, t, r, neck, b, l, neck, r, b, tail, t, l, tail, r, t, tail, l, b, tail, b, r, nose, neck, t, nose, b, neck);
  const tl = v(0.11, 0.0, -0.5, 0), tr = v(-0.11, 0.0, -0.5, 0), tb = v(0, 0.0, -0.3, 0);
  idx.push(tb, tl, tr);
  for (const sd of [1, -1]) {
    const s0 = v(sd * 0.05, 0.01, 0.13, 1), s1 = v(sd * 0.05, 0.0, -0.1, 1);
    const w0 = v(sd * 0.40, 0.01, 0.10, 1), w1 = v(sd * 0.40, 0.0, -0.12, 1);
    const o0 = v(sd * 0.40, 0.01, 0.10, 2), o1 = v(sd * 0.40, 0.0, -0.12, 2);
    const tip = v(sd * 0.82, 0.0, -0.16, 2), tip2 = v(sd * 0.70, 0.0, -0.22, 2);
    idx.push(s0, w0, w1, s0, w1, s1, o0, tip, o1, o1, tip, tip2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function lampPoints(lamps, uniforms) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.slice(0, 3)), 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.slice(3, 6)), 3));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.slice(6, 9)), 3));
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 5;
  return p;
}

// ------------------------------------------------------------------------------------------------ the module
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };

function basis(out, fwd, roll = 0, pitch = 0) {
  _z.copy(fwd).normalize();
  if (pitch) { _z.y += pitch; _z.normalize(); }
  _x.crossVectors(UP, _z).normalize();
  _y.crossVectors(_z, _x);
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll); const xx = _x.clone().multiplyScalar(c).addScaledVector(_y, s); _y.multiplyScalar(c).addScaledVector(_x, -s); _x.copy(xx); }
  return out.makeBasis(_x, _y, _z);
}

export default class Air {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.root.name = 'air';
    ctx.scene.add(this.root);
    const L = ctx.ST.light(0);
    this.sunU = { value: L.sunDir.clone().normalize() };
    this.sunColU = { value: L.sunColor.clone().multiplyScalar(L.sunIntensity) };
    this.timeU = { value: 0 };
    const res = ctx.H / 1920;
    this.pxU = { value: 1000 };
    const shared = { uSun: this.sunU, uSunCol: this.sunColU };
    const paint = (extra = {}, defines = {}) => new THREE.ShaderMaterial({
      uniforms: { ...shared, uRim: { value: 1.0 }, uAmb: { value: 1.0 }, ...extra }, defines,
      vertexShader: PAINT_VS, fragmentShader: PAINT_FS, vertexColors: true, fog: false, toneMapped: false,
    });
    this.lampUniforms = () => ({ uTime: this.timeU, uPx: this.pxU, uRes: { value: res }, uGain: { value: 1 } });

    const mkJet = (lv) => {
      const j = buildJet(lv);
      const grp = new THREE.Group();
      const mesh = new THREE.Mesh(j.geometry, paint({ uRim: { value: 1.25 }, uAmb: { value: 1.15 } }));
      mesh.frustumCulled = false;
      grp.add(mesh);
      const lampsU = this.lampUniforms();
      grp.add(lampPoints(j.lamps, lampsU));
      grp.matrixAutoUpdate = false;
      grp.visible = false;
      this.root.add(grp);
      return { grp, mesh, lampsU, tris: j.geometry.index.count / 3 };
    };
    this.jet1 = mkJet({ body: 0xf2f2f6, belly: 0xc4c7cf, wing: 0xc9ccd4, fin: 0x1f3f78, cowl: 0x2a4d8c, beacon: 0.37, strobe: 0.62 });
    this.jet2 = mkJet({ body: 0xf4f3f2, belly: 0xc9cad0, wing: 0xcfd1d8, fin: 0xb8303a, cowl: 0xf0eff0, beacon: 0.15, strobe: 0.05 });

    // contrail ribbon (follows jet 1)
    const NSEG = 360;
    const age = new Float32Array((NSEG + 1) * 2), side = new Float32Array((NSEG + 1) * 2), pos = new Float32Array((NSEG + 1) * 6);
    const tidx = [];
    for (let k = 0; k <= NSEG; k++) {
      age[k * 2] = age[k * 2 + 1] = k / NSEG;
      side[k * 2] = -1; side[k * 2 + 1] = 1;
      if (k < NSEG) { const a = k * 2; tidx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tg.setAttribute('aAge', new THREE.BufferAttribute(age, 1));
    tg.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    tg.setIndex(tidx);
    this.trailU = {
      ...shared, uJet: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(3.5, 0, 6.0) },
      uLat: { value: new THREE.Vector3(1, 0, 0) }, uMaxAge: { value: 75 }, uSep: { value: 10.2 }, uPixK: { value: 0.001 }, uOpacity: { value: 1 },
    };
    this.trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({
      uniforms: this.trailU, vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
    }));
    this.trail.frustumCulled = false;
    this.trail.renderOrder = 2;
    this.trail.visible = false;
    this.root.add(this.trail);

    // blimp
    const b = buildBlimp();
    this.blimp = new THREE.Group();
    this.blimp.matrixAutoUpdate = false;
    const bm = new THREE.Mesh(b.geometry, paint({ uRim: { value: 1.1 }, uAmb: { value: 1.1 } }, { GORES: '' }));
    bm.frustumCulled = false;
    this.blimp.add(bm);
    this.screenU = { ...shared, uTime: this.timeU, uGlow: { value: 1.3 } };
    const sm = new THREE.Mesh(b.screen, new THREE.ShaderMaterial({
      uniforms: this.screenU, vertexShader: PAINT_VS, fragmentShader: SCREEN_FS, defines: { GORES: '' }, vertexColors: true, fog: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    sm.frustumCulled = false;
    this.blimp.add(sm);
    this.blimpLampsU = this.lampUniforms();
    this.blimp.add(lampPoints(b.lamps, this.blimpLampsU));
    this.blimp.visible = false;
    this.root.add(this.blimp);
    this.blimpTris = (b.geometry.index.count + b.screen.index.count) / 3;

    // birds
    this.maxBirds = 48;
    const bg = buildBird();
    const ig = new THREE.InstancedBufferGeometry();
    ig.index = bg.index; ig.setAttribute('position', bg.getAttribute('position')); ig.setAttribute('aPart', bg.getAttribute('aPart'));
    this.birdSeed = new THREE.InstancedBufferAttribute(new Float32Array(this.maxBirds * 2), 2);
    ig.setAttribute('aSeed', this.birdSeed);
    this.birdU = { ...shared, uTime: this.timeU, uGlide: { value: 1 } };
    this.birds = new THREE.InstancedMesh(ig, new THREE.ShaderMaterial({
      uniforms: this.birdU, vertexShader: BIRD_VS, fragmentShader: BIRD_FS, side: THREE.DoubleSide, fog: false, toneMapped: false,
    }), this.maxBirds);
    this.birds.frustumCulled = false;
    this.birds.count = 0;
    this.root.add(this.birds);
    this.stage = STAGE;
  }

  path(s, t) { const k = t - (s.tr ?? 0); return new THREE.Vector3(s.p[0] + s.v[0] * k, s.p[1] + s.v[1] * k, s.p[2] + s.v[2] * k); }

  placeJet(J, s, t) {
    if (!s) { J.grp.visible = false; return null; }
    const p = this.path(s, t), fwd = new THREE.Vector3(...s.v).normalize();
    const roll = (s.roll ?? 0) + 0.012 * Math.sin(t * 0.7 + (s.p[0] % 7));
    basis(J.grp.matrix, fwd, roll);
    J.grp.matrix.setPosition(p);
    J.grp.matrixWorldNeedsUpdate = true;
    J.grp.visible = true;
    return { p, fwd };
  }

  update(t, S) {
    const L = S.light;
    this.sunU.value.copy(L.sunDir).normalize();
    this.sunColU.value.copy(L.sunColor).multiplyScalar(L.sunIntensity);
    this.timeU.value = t;
    const cam = this.ctx.camera;
    const H = this.ctx.H;
    const tanH = Math.tan(((cam.fov ?? 50) * Math.PI) / 360);
    this.pxU.value = H / (2 * tanH);
    this.trailU.uPixK.value = (2 * tanH) / H;
    const st = this.stage[S.shot] ?? {};

    const j1 = this.placeJet(this.jet1, st.jet1, t);
    this.placeJet(this.jet2, st.jet2, t);
    if (j1 && st.jet1.trail) {
      const m = this.jet1.grp.matrix;
      this.trailU.uJet.value.set(0, -3.25, -2.6).applyMatrix4(m);
      this.trailU.uVel.value.set(...st.jet1.v);
      this.trailU.uLat.value.setFromMatrixColumn(m, 0).normalize();
      this.trail.visible = true;
    } else this.trail.visible = false;

    const sb = st.blimp;
    if (sb) {
      const p = this.path(sb, t);
      p.y += 0.6 * Math.sin(t * 0.45 + 1.1);
      const yaw = ((sb.yaw ?? 0) * Math.PI) / 180;
      const fwd = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
      basis(this.blimp.matrix, fwd, 0.02 * Math.sin(t * 0.33 + 0.7), 0.025 * Math.sin(t * 0.4));
      this.blimp.matrix.setPosition(p);
      this.blimp.matrixWorldNeedsUpdate = true;
      this.blimp.visible = true;
    } else this.blimp.visible = false;

    let n = 0;
    for (const f of st.birds ?? []) {
      const c = this.path(f, t);
      const fwd = new THREE.Vector3(...f.v).normalize();
      basis(_m, fwd, 0.04 * Math.sin(t * 0.6 + f.seed));
      _q.setFromRotationMatrix(_m);
      const right = new THREE.Vector3().setFromMatrixColumn(_m, 0), up = new THREE.Vector3().setFromMatrixColumn(_m, 1);
      const sc = f.scatter ? Math.max(0, t - (f.scatter === true ? this.ctx.T.impact : f.scatter)) : 0;
      for (let i = 0; i < f.n && n < this.maxBirds; i++) {
        const k = Math.ceil(i / 2), sd = i % 2 ? 1 : -1;
        const h = hash(f.seed * 31 + i * 7.3), h2 = hash(f.seed * 17 + i * 3.1);
        const back = k * (2.5 + 0.5 * h), lat = sd * k * (2.1 + 0.4 * h2);
        const wob = 0.35 * Math.sin(t * (0.5 + h) + i * 1.7);
        const pos = c.clone().addScaledVector(right, lat + wob).addScaledVector(fwd, -back).addScaledVector(up, -0.18 * k + 0.25 * Math.sin(t * 0.8 + i * 2.1));
        if (sc > 0) {
          const e = 1 - Math.exp(-sc * 1.6);
          pos.addScaledVector(right, sd * (6 + 10 * h) * e * k * 0.4).addScaledVector(up, (8 + 14 * h2) * e).addScaledVector(fwd, 9 * e * (h - 0.3));
        }
        const s = (f.s ?? 1) * (0.88 + 0.24 * h2);
        _m.compose(pos, _q, _s.set(s, s, s));
        this.birds.setMatrixAt(n, _m);
        this.birdSeed.setXY(n, h * 7.0, (sc > 0 ? 4.2 : 3.0) + 0.5 * h2);
        n++;
      }
    }
    this.birds.count = n;
    this.birds.visible = n > 0;
    if (n > 0) { this.birds.instanceMatrix.needsUpdate = true; this.birdSeed.needsUpdate = true; }
  }
}