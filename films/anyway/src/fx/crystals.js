// Crystals (opt-in): the space-crystal infection spreading into the ground around the ape (the trailer riff).
//   T.veins 2.75   cyan crystal clusters punch out of the ground round his feet in jagged bursts (synced to the zoom punches)
//   4.6 → 11       the infection runs outward along the gold crack rays from his feet (the same rays fx/debris.js draws),
//                  cluster after cluster, each ray on its own stuttering rhythm; every crystal grows in snapping spurts
//   T.gold 8.4     a gold wave rolls out from his feet: every crystal flares gold, and a surge of new gold crystals rips
//                  along the fresh gold cracks
//   T.hit 12.6     the shock shatters them from the centre outward into glittering shards that tumble, drift down and fade (~15.5)
// Look: faceted cel crystals (3 cuts) with a refracted glowing core thread, banded facets, bright ridge lines, sun
// translucency + rim light, a teal ink outline; shards share the material; star glints are additive billboards; a soft
// glow pool sits under each cluster. Everything is a pure function of t (seeded hashes, closed-form motion, no state).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT, T, smooth } from '../story.js';

const AX = LAYOUT.ape[0], AZ = LAYOUT.ape[2];
const GRAV = 20, DRAG = 1.5;                      // film gravity, linear air drag for the shards (closed form)
const END = T.hit + 3.4;                          // nothing left to draw after this

function mulberry(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const backOut = (u, s) => { const x = u - 1; return 1 + (s + 1) * x * x * x + s * x * x; };
const burst = (u, s = 2.6) => (u <= 0 ? 0 : u >= 1 ? 1 : backOut(u, s));

// ---------------------------------------------------------------- the crack rays (same walk + seed as fx/debris.js genCracks)
function crackRays() {
  const r = mulberry(4242), rays = [];
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const walk = (x, z, h, len, w0, t0, speed, depth, kind) => {
    const ray = { kind, id: rays.length, pts: [] }; rays.push(ray);
    let s = 0, dh = 0; const step = 1.1;
    while (s < len) {
      dh = dh * 0.6 + (r() - 0.5) * 0.6; h += dh * 0.45;
      h += angDiff(Math.atan2(z - AZ, x - AX), h) * 0.06;
      const nx = x + Math.cos(h) * step, nz = z + Math.sin(h) * step, f = s / len;
      const w = Math.max(0.07, w0 * Math.pow(1 - f, 0.75)), t = t0 + s / speed;
      ray.pts.push([x, z, t, s, w]);
      if (depth < 2 && len - s > 6 && r() < 0.05) walk(nx, nz, h + (r() < 0.5 ? -1 : 1) * (0.45 + 0.55 * r()), (len - s) * (0.25 + 0.4 * r()), w * 0.6, t, speed, depth + 1, kind === 'gold' ? 'gold' : 'branch');
      x = nx; z = nz; s += step;
      if (z < 0.6 || Math.abs(x) > 101 || z > 121) break;
    }
  };
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2 + (r() - 0.5) * 0.3, r0 = 3 + r() * 4;
    walk(AX + Math.cos(a) * r0, AZ + Math.sin(a) * r0, a, 40 + r() * 58, 0.8 + 0.6 * r(), 4.62 + r() * 0.12, 36 + r() * 16, 0, 'main');
  }
  for (let i = 0; i < 10; i++) {
    const a = r() * Math.PI * 2, r0 = 12 + r() * 18;
    walk(AX + Math.cos(a) * r0, AZ + Math.sin(a) * r0, a + (r() - 0.5) * 0.6, 30 + r() * 45, 0.55 + 0.35 * r(), T.gold + 0.02 + r() * 0.08, 70, 1, 'gold');
  }
  return rays;
}

// the infection front along the rays: distance from his feet (m) reached at time t, stuttering through the shots
const FRONT = [[4.5, 13], [5.3, 22], [7.2, 44], [8.36, 56], [8.8, 84], [11.6, 108]];
function frontTime(d) {
  if (d <= FRONT[0][1]) return FRONT[0][0];
  for (let i = 0; i < FRONT.length - 1; i++) { const [t0, d0] = FRONT[i], [t1, d1] = FRONT[i + 1]; if (d <= d1) return t0 + (t1 - t0) * (d - d0) / (d1 - d0); }
  return 99;
}

// ---------------------------------------------------------------- geometry: three crystal cuts + a shard
function crystalGeo(seed, o) {
  const r = mulberry(seed), n = 6, P = [], E = [], H = [];
  const ang = [], rad = [];
  for (let i = 0; i < n; i++) { ang.push((i / n) * Math.PI * 2 + (r() - 0.5) * o.aj); rad.push(1 + (r() - 0.5) * o.rj); }
  const y0 = -0.4, ys = o.shoulder;
  const ring = (y, k) => ang.map((a, i) => [Math.cos(a) * rad[i] * k, y, Math.sin(a) * rad[i] * k]);
  const B = ring(y0, 1 + (1 - o.taper) * 0.4), S = ring(ys, o.taper), A = [o.apex[0], 1, o.apex[1]], C = [0, y0, 0];
  const tri = (a, b, c, ea, eb, ec) => { P.push(...a, ...b, ...c); E.push(...ea, ...eb, ...ec); for (const v of [a, b, c]) H.push((v[1] - y0) / (1 - y0)); };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(B[i], S[i], S[j], [0, 1, 1], [0, 1, 0], [1, 0, 0]);
    tri(B[i], S[j], B[j], [0, 1, 1], [1, 0, 0], [1, 0, 1]);
    tri(S[i], A, S[j], [1, 0, 0], [0, 0, 1], [0, 1, 0]);
    tri(B[i], B[j], C, [1, 1, 1], [1, 1, 1], [1, 1, 1]);
  }
  return finish(P, E, H);
}
function shardGeo(seed) {
  const r = mulberry(seed), P = [], E = [], H = [];
  const M = [0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2 + (r() - 0.5) * 0.7, k = 0.75 + 0.5 * r(); return [Math.cos(a) * k, 0.1 + (r() - 0.5) * 0.2, Math.sin(a) * k]; });
  const A = [0.15, 1, -0.1], B = [-0.1, -0.6, 0.12];
  const tri = (a, b, c) => { P.push(...a, ...b, ...c); E.push(1, 0, 0, 0, 1, 0, 0, 0, 1); for (const v of [a, b, c]) H.push((v[1] + 0.6) / 1.6); };
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; tri(M[i], A, M[j]); tri(M[i], M[j], B); }
  return finish(P, E, H);
}
function finish(P, E, H) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 3));
  g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
// smooth-normal hull of a crystal for the ink outline
function hullGeo(g) {
  const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position.clone());
  const m = mergeVertices(h, 1e-4); m.computeVertexNormals(); return m;
}

// ---------------------------------------------------------------- shaders
const HASH = /* glsl */`
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
`;
const CRYSTAL_VS = /* glsl */`
attribute vec3 aEdge;
attribute float aH;
attribute vec4 aData;
varying vec3 vWPos;
varying vec3 vEdge;
varying float vH;
varying vec4 vData;
varying vec3 vBase;
varying vec3 vAxis;
varying float vRad;
varying float vLen;
#include <common>
#include <fog_pars_vertex>
void main() {
  mat4 im = modelMatrix * instanceMatrix;
  vec4 wp = im * vec4(position, 1.0);
  vWPos = wp.xyz;
  vBase = im[3].xyz;
  vLen = length(im[1].xyz);
  vAxis = im[1].xyz / max(vLen, 1e-5);
  vRad = length(im[0].xyz);
  vEdge = aEdge; vH = aH; vData = aData;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;
const CRYSTAL_FS = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSky;
uniform vec3 uFlash;
uniform float uTime;
uniform float uPower;
uniform float uShard;
uniform float uPxWorld;
varying vec3 vWPos;
varying vec3 vEdge;
varying float vH;
varying vec4 vData;
varying vec3 vBase;
varying vec3 vAxis;
varying float vRad;
varying float vLen;
#include <common>
#include <fog_pars_fragment>
${HASH}
void main() {
  vec3 N = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
  vec3 V = normalize(cameraPosition - vWPos);
  if (dot(N, V) < 0.0) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float seed = vData.x, glow = vData.y, gold = vData.z, vis = vData.w;
  vec3 L = uSunDir;
  float ndl = dot(N, L);
  float fid = h13(floor(N * 4.7 + 0.5) + vec3(seed * 37.0, seed * 11.0, 3.0));
  float px = vRad / max(uPxWorld * length(cameraPosition - vWPos), 1e-4);   // crystal radius in pixels
  float detail = smoothstep(1.5, 9.0, px);
  // palette (linear HDR): saturated cyan infection, deep amber after the transformation
  vec3 deep = mix(vec3(0.002, 0.014, 0.045), vec3(0.030, 0.005, 0.001), gold);
  vec3 mid  = mix(vec3(0.000, 0.150, 0.400), vec3(0.380, 0.085, 0.006), gold);
  vec3 lite = mix(vec3(0.280, 0.880, 1.000), vec3(1.000, 0.640, 0.200), gold);
  vec3 core = mix(vec3(0.250, 0.900, 1.000), vec3(1.000, 0.560, 0.120), gold);
  // the view ray refracted into the crystal and where it leaves the far side (the body as a cylinder round its axis):
  // the far facet it exits through gives the crisp internal mosaic that shifts as the camera moves (cut-gem look)
  vec3 rd = refract(-V, N, 0.66);
  vec3 w0 = vWPos - vBase;
  vec3 t1 = normalize(cross(vAxis, abs(vAxis.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 t2 = cross(vAxis, t1);
  vec3 pp = w0 - vAxis * dot(w0, vAxis), rp = rd - vAxis * dot(rd, vAxis);
  float qa = max(dot(rp, rp), 1e-5), qb = 2.0 * dot(pp, rp), qc = dot(pp, pp) - vRad * vRad * 1.05;
  float sx = max((-qb + sqrt(max(qb * qb - 4.0 * qa * qc, 0.0))) / (2.0 * qa), 0.0);
  vec3 ex = w0 + rd * sx;
  float th = atan(dot(ex, t2), dot(ex, t1));
  float sec = floor(th * 0.95493 + 0.5 + seed * 6.0);
  float band = floor(dot(ex, vAxis) / max(vLen, 1e-3) * 3.5 + seed * 2.0);
  float mos = mix(0.5, h13(vec3(sec + 11.0, band + 3.0, fid * 9.0 + seed * 23.0)), smoothstep(2.0, 8.0, px));
  // body: deep at the root -> mid toward the tip; every facet its own painted tone, every internal cell its own value
  float sky = 0.6 + 0.4 * N.y;
  float back = pow(max(dot(-V, L), 0.0), 3.0) * vis;
  vec3 body = mix(deep, mid, clamp(0.08 + 0.7 * vH + 0.4 * (fid - 0.5), 0.0, 1.0)) * mix(0.35, 1.5, mos);
  body += lite * smoothstep(0.82, 0.86, mos) * (0.25 + 0.8 * back) * 0.7;
  vec3 col = body * sky;
  // sun-lit facets: a cel step to a lighter, still saturated tone (the facets are flat, so steps fall on facet edges)
  float sun = vis * (smoothstep(0.0, 0.06, ndl) * 0.55 + smoothstep(0.42, 0.48, ndl) * 0.45);
  col = mix(col, mix(mid, lite, 0.4) * uSunCol, sun * 0.7);
  // the glowing core thread, seen refracted through the facet
  float b = dot(rd, vAxis), d = dot(rd, w0), e = dot(vAxis, w0);
  float den = max(1.0 - b * b, 1e-3);
  float u = clamp((e - b * d) / den, 0.0, vLen * 0.86);
  vec3 pq = vBase + vAxis * u - vWPos;
  float s = max(dot(pq, rd), 0.0);
  float dist = length(pq - rd * s) / max(vRad, 1e-3);
  float uu = u / max(vLen, 1e-3);
  float pulse = 0.65 + 0.35 * sin(uu * 11.0 - uTime * (5.0 + 7.0 * uPower) + seed * 40.0);
  float thread = exp(-dist * dist * 90.0) * (0.45 + 0.55 * (1.0 - uu)) * pulse;     // a thin hot line along the axis
  float column = exp(-dist * dist * 9.0);                                        // its soft glow inside the body
  col += core * (thread * (2.6 + 3.0 * glow) * (1.0 - 0.6 * uShard) * mix(0.35, 1.0, detail) + column * (0.06 + 0.3 * glow) * pulse);
  // looking toward the low sun: the body lights up from inside (saturated), then a hard anime rim on the glancing facets
  col += mid * back * (0.9 - 0.4 * gold) * (0.3 + 0.7 * (1.0 - ndv));
  float rim = smoothstep(0.66, 0.72, 1.0 - ndv);
  col = mix(col, lite * (0.9 + 1.3 * back + 0.6 * glow), rim * (0.4 + 0.5 * back) * mix(0.25, 1.0, detail));
  // bright ridge lines along the facet edges
  float ed = min(min(vEdge.x, vEdge.y), vEdge.z);
  float fw = fwidth(ed);
  float ridge = 1.0 - smoothstep(fw * 0.5, fw * 1.5, ed);
  col = mix(col, lite * (0.8 + 1.4 * sun + 1.0 * glow + 0.9 * back), ridge * (0.4 + 0.45 * fid) * mix(0.2, 1.0, detail));
  // facet glints: a hard specular flash, and a twinkle that hops from facet to facet
  float sp = dot(reflect(-L, N), V);
  col += vec3(1.0, 0.97, 0.9) * smoothstep(0.955, 0.975, sp) * 3.5 * vis;
  float tw = h13(vec3(floor(uTime * 10.0 + seed * 5.0), fid * 17.0, seed * 7.0));
  col += lite * step(0.985 - 0.04 * uShard, tw) * (1.5 + 2.0 * uShard);
  col += mid * glow * 0.35;
  col += uFlash * (0.2 + 0.8 * rim);  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}
`;
const OUTLINE_VS = /* glsl */`
attribute vec4 aData;
uniform float uPx;
uniform float uPxWorld;
varying float vGold;
#include <common>
#include <fog_pars_vertex>
void main() {
  mat4 im = instanceMatrix;
  vec3 sc = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
  vec3 n = normalize(mat3(modelMatrix) * (mat3(im) * (normal / max(sc * sc, vec3(1e-8)))));
  vec4 wp = modelMatrix * im * vec4(position, 1.0);
  vec4 mvPosition = viewMatrix * wp;
  float w = min(uPx * uPxWorld * max(-mvPosition.z, 0.1), sc.x * 0.22);
  wp.xyz += n * w;
  mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  vGold = aData.z;
  #include <fog_vertex>
}
`;
const OUTLINE_FS = /* glsl */`
varying float vGold;
#include <common>
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(mix(vec3(0.004, 0.022, 0.05), vec3(0.06, 0.018, 0.004), vGold), 1.0);
  #include <fog_fragment>
}
`;
const GLINT_VS = /* glsl */`
attribute vec4 aG;
uniform float uPxWorld;
varying vec2 vUv;
varying vec4 vG;
varying float vDepth;
void main() {
  vec4 mv = viewMatrix * (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0));
  float sz = max(aG.x, uPxWorld * max(-mv.z, 0.1) * 9.0) * step(0.002, aG.y);
  float c = cos(aG.z), s = sin(aG.z);
  mv.xy += mat2(c, s, -s, c) * position.xy * sz;
  gl_Position = projectionMatrix * mv;
  vUv = uv; vG = aG; vDepth = -mv.z;
}
`;
const GLINT_FS = /* glsl */`
uniform float fogDensity;
varying vec2 vUv;
varying vec4 vG;
varying float vDepth;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float star = max(exp(-abs(p.x) * 28.0) * (1.0 - smoothstep(0.0, 1.0, abs(p.y))), exp(-abs(p.y) * 28.0) * (1.0 - smoothstep(0.0, 1.0, abs(p.x))));
  float diag = max(exp(-abs(p.x - p.y) * 34.0), exp(-abs(p.x + p.y) * 34.0)) * (1.0 - smoothstep(0.0, 0.5, r)) * 0.45;
  float core = exp(-r * r * 40.0) * 1.6 + exp(-r * r * 7.0) * 0.18;
  float a = (star + diag + core) * vG.y;
  vec3 col = mix(vec3(0.6, 0.97, 1.0), vec3(1.0, 0.86, 0.5), vG.w);
  float fog = 1.0 - exp(-fogDensity * fogDensity * vDepth * vDepth);
  gl_FragColor = vec4((col * a + vec3(a * 0.25)) * (1.0 - fog), 1.0);
}
`;
const POOL_VS = /* glsl */`
attribute vec4 aP;
varying vec2 vUv;
varying vec4 vP;
varying float vDepth;
void main() {
  vec4 mv = viewMatrix * (modelMatrix * instanceMatrix * vec4(position, 1.0));
  gl_Position = projectionMatrix * mv;
  vUv = uv; vP = aP; vDepth = -mv.z;
}
`;
const POOL_FS = /* glsl */`
uniform float fogDensity;
varying vec2 vUv;
varying vec4 vP;
varying float vDepth;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p), a = atan(p.y, p.x);
  float spikes = 0.55 + 0.45 * pow(abs(cos(a * 2.5 + vP.z * 6.2831)), 4.0);
  float g = (exp(-r * r * 6.0) * 0.6 + exp(-r * r * 24.0) * 0.7) * mix(1.0, spikes, smoothstep(0.1, 0.5, r));
  g *= 1.0 - smoothstep(0.7, 1.0, r);
  vec3 col = mix(vec3(0.05, 0.55, 1.0), vec3(0.8, 0.36, 0.06), vP.y);
  float fog = 1.0 - exp(-fogDensity * fogDensity * vDepth * vDepth);
  gl_FragColor = vec4(col * g * vP.x * (1.0 - fog), 1.0);
}
`;

// ---------------------------------------------------------------- the module
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export default class Crystals {
  constructor(ctx) {
    this.ctx = ctx;
    const t0 = performance.now();
    this.root = new THREE.Group(); this.root.name = 'crystals'; ctx.scene.add(this.root);
    this.rays = crackRays();
    this.snapToDebris();
    this.buildSites();
    this.buildCrystals();
    this.buildMaterials();
    this.buildMeshes();
    this.buildShards();
    this.buildGlints();
    this.buildPools();
    console.log(`[crystals] built in ${((performance.now() - t0) / 1000).toFixed(2)}s: ${this.sites.length} clusters, ${this.crystals.length} crystals, ${this.shards.length} shards`);
  }

  // follow fx/debris.js's actual cracks if it is loaded (same seed today; this keeps us on them if it changes a little)
  snapToDebris() {
    let segs = null;
    try { const d = this.ctx.get('debris'); if (Array.isArray(d?.cracks) && d.cracks.length > 20 && Array.isArray(d.cracks[0]) && d.cracks[0].length >= 6) segs = d.cracks; } catch { segs = null; }
    if (!segs) return;
    const grid = new Map(), K = 4, key = (i, j) => i * 10007 + j;
    for (const s of segs) { const k = key(Math.floor(s[0] / K), Math.floor(s[1] / K)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
    for (const ray of this.rays) for (const p of ray.pts) {
      let best = null, bd = 9;
      const i0 = Math.floor(p[0] / K), j0 = Math.floor(p[1] / K);
      for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const s of grid.get(key(i, j)) ?? []) { const d = (s[0] - p[0]) ** 2 + (s[1] - p[1]) ** 2; if (d < bd) { bd = d; best = s; } }
      if (best) { p[0] = best[0]; p[1] = best[1]; p[2] = best[5]; }
    }
  }

  buildSites() {
    const r = mulberry(777), sites = [];
    const ok = (x, z) => z > 2.5 && Math.abs(x) < 104 && z < 124 && Math.hypot(x - LAYOUT.lizard[0], z - LAYOUT.lizard[2]) > 26 && !(x > -16 && x < 7 && z > 80);
    // 1. the ring round his feet: three bursts (the veins, then the two zoom punches)
    const ringT = [T.veins + 0.03, T.zoom1 - 0.03, T.zoom2 - 0.03];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (r() - 0.5) * 0.3, rad = 7.5 + 7 * r();
      const x = AX + Math.cos(a) * rad, z = AZ + Math.sin(a) * rad;
      if (!ok(x, z)) continue;
      sites.push({ x, z, kind: 'feet', ts: ringT[(i * 7) % 3] + 0.06 * r(), scale: (1.0 + 0.5 * r()) * (z > 37 ? 0.8 : 1.3), d: rad });
    }
    // 2. along the crack rays, on each ray's own stutter
    for (const ray of this.rays) {
      const P = ray.pts; if (P.length < 3) continue;
      const gold = ray.kind === 'gold', per = gold ? 0.09 + 0.05 * r() : 0.28 + 0.18 * r(), ph = r() * per;
      let next = ray.kind === 'main' ? 0 : 1.5 + 3 * r();
      for (const p of P) {
        const [x, z, tc, s] = p;
        if (s < next) continue;
        const d = Math.hypot(x - AX, z - AZ);
        if (ray.kind === 'main' && d < 15) continue;
        next = s + (gold ? 4.5 + 3.5 * r() : ray.kind === 'branch' ? 6 + 5 * r() : 4 + 3.6 * r());
        const jx = (r() - 0.5) * 1.4, jz = (r() - 0.5) * 1.4;
        if (!ok(x + jx, z + jz)) continue;
        let ts = gold ? tc + 0.03 + 0.05 * r() : frontTime(d);
        ts = ph + per * Math.ceil((ts - ph) / per);
        ts = Math.max(ts, tc + 0.04);
        if (ts > T.hit - 0.4) continue;
        let scale = (1 - 0.58 * smooth(14, 100, d)) * (0.72 + 0.5 * r()) * (ray.kind === 'branch' ? 0.72 : 1);
        if (r() < 0.12) scale *= 1.6;
        sites.push({ x: x + jx, z: z + jz, kind: ray.kind, ts, scale, d });
      }
    }
    this.sites = sites;
  }

  buildCrystals() {
    const r = mulberry(31337), C = this.crystals = [];
    this.sites.forEach((s, si) => {
      const out = Math.atan2(s.z - AZ, s.x - AX);
      const L0 = 5.4 * s.scale * (0.85 + 0.3 * r()), R0 = L0 * (0.16 + 0.06 * r());
      s.L0 = L0;
      const add = (o) => { o.site = si; o.d = Math.hypot(o.x - AX, o.z - AZ); o.gold0 = s.kind === 'gold' ? 1 : 0; o.seed = r(); C.push(o); return o; };
      s.main = add({ x: s.x, z: s.z, az: out + (r() - 0.5) * 1.1, tilt: 0.1 + 0.32 * r(), L: L0, R: R0, ts: s.ts, v: r() < 0.55 ? 0 : 2 });
      const n2 = 3 + Math.floor(r() * 4), rot = r() * 6.283;
      for (let k = 0; k < n2; k++) {
        const az = rot + (k / n2) * Math.PI * 2 + (r() - 0.5) * 0.8, off = R0 * (0.45 + 0.8 * r()), L = L0 * (0.3 + 0.45 * r());
        add({ x: s.x + Math.cos(az) * off, z: s.z + Math.sin(az) * off, az: az + (r() - 0.5) * 0.4, tilt: 0.32 + 0.55 * r(), L, R: L * (0.17 + 0.08 * r()), ts: s.ts + 0.03 + 0.2 * r(), v: Math.floor(r() * 3) });
      }
      const n3 = 2 + Math.floor(r() * 4);
      for (let k = 0; k < n3; k++) {
        const az = r() * 6.283, off = R0 * (1.2 + 1.4 * r()), L = L0 * (0.1 + 0.16 * r());
        add({ x: s.x + Math.cos(az) * off, z: s.z + Math.sin(az) * off, az, tilt: 0.75 + 0.55 * r(), L, R: L * (0.22 + 0.1 * r()), ts: s.ts + 0.08 + 0.3 * r(), v: r() < 0.5 ? 0 : 2 });
      }
    });
    for (const c of C) {
      const b0 = c.ts, b1 = b0 + 0.3 + 0.8 * r(), b2 = b1 + 0.45 + 1.3 * r();
      const a0 = 0.48 + 0.12 * r(), a1 = (1 - a0) * (0.45 + 0.25 * r());
      c.tb = [b0, b1, b2]; c.amp = [a0, a1, 1 - a0 - a1]; c.dur = [0.07 + 0.05 * r(), 0.07 + 0.06 * r(), 0.08 + 0.06 * r()];
      c.tGold = T.gold - 0.04 + c.d / 150;
      if (c.ts < c.tGold - 0.05) { c.tb.push(c.tGold + 0.02 + 0.04 * r()); c.amp.push(0.2 + 0.12 * r()); c.dur.push(0.09); }
      c.tS = T.hit + 0.01 + c.d / 420 + 0.03 * r();
      c.axis = new THREE.Vector3(Math.sin(c.tilt) * Math.cos(c.az), Math.cos(c.tilt), Math.sin(c.tilt) * Math.sin(c.az));
      c.q = new THREE.Quaternion().setFromUnitVectors(Y, c.axis).multiply(_q.setFromAxisAngle(Y, r() * 6.283));
      c.y = -0.03 * c.L;
    }
  }

  buildMaterials() {
    const fogU = THREE.UniformsLib.fog;
    this.U = {
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(1, 1, 1) },
      uFlash: { value: new THREE.Color(0, 0, 0) }, uTime: { value: 0 }, uPower: { value: 0 }, uShard: { value: 0 },
    };
    const U = this.U;
    const crystalU = THREE.UniformsUtils.merge([fogU, { uShard: { value: 0 } }]);
    for (const k of Object.keys(U)) if (k !== 'uShard') crystalU[k] = U[k];
    this.uPxWorld = { value: 0.001 }; crystalU.uPxWorld = this.uPxWorld;
    this.matCrystal = new THREE.ShaderMaterial({ uniforms: crystalU, vertexShader: CRYSTAL_VS, fragmentShader: CRYSTAL_FS, fog: true });
    const shardU = THREE.UniformsUtils.merge([fogU, { uShard: { value: 1 } }]);
    for (const k of Object.keys(U)) if (k !== 'uShard') shardU[k] = U[k];
    shardU.uPxWorld = this.uPxWorld;
    this.matShard = new THREE.ShaderMaterial({ uniforms: shardU, vertexShader: CRYSTAL_VS, fragmentShader: CRYSTAL_FS, fog: true });
    this.matOutline = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([fogU, { uPx: { value: 1.6 } }]), vertexShader: OUTLINE_VS, fragmentShader: OUTLINE_FS, side: THREE.BackSide, fog: true });
    this.matOutline.uniforms.uPxWorld = this.uPxWorld;
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true };
    this.matGlint = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([fogU]), vertexShader: GLINT_VS, fragmentShader: GLINT_FS, ...add });
    this.matGlint.uniforms.uPxWorld = this.uPxWorld;
    this.matPool = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([fogU]), vertexShader: POOL_VS, fragmentShader: POOL_FS, ...add });
  }

  buildMeshes() {
    const cuts = [
      crystalGeo(11, { aj: 0.25, rj: 0.2, shoulder: 0.66, taper: 0.92, apex: [0.05, -0.04] }),
      crystalGeo(12, { aj: 0.18, rj: 0.14, shoulder: 0.76, taper: 0.8, apex: [0, 0] }),
      crystalGeo(13, { aj: 0.5, rj: 0.38, shoulder: 0.56, taper: 0.97, apex: [0.34, 0.12] }),
    ];
    this.cuts = cuts.map((g, v) => {
      const list = this.crystals.filter((c) => c.v === v);
      list.forEach((c, i) => { c.mi = i; });
      const n = Math.max(1, list.length);
      const data = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); data.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aData', data);
      const mesh = new THREE.InstancedMesh(g, this.matCrystal, n); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const hg = hullGeo(g); hg.setAttribute('aData', data);
      const ol = new THREE.InstancedMesh(hg, this.matOutline, n); ol.frustumCulled = false; ol.instanceMatrix = mesh.instanceMatrix;
      this.root.add(mesh, ol);
      return { list, mesh, ol, data };
    });
  }

  buildShards() {
    const r = mulberry(9001), S = this.shards = [];
    for (const c of this.crystals) {
      let g = 0; for (let k = 0; k < c.tb.length; k++) g += c.amp[k] * burst((c.tS - c.tb[k]) / c.dur[k]);
      if (g < 0.05) continue;
      const len = c.L * g, rad = c.R * (0.45 + 0.55 * Math.sqrt(Math.min(1, g)));
      c.lenS = len;
      const K = Math.max(2, Math.min(7, Math.round(1.5 + len / (2.2 * rad))));
      const out = _v.set(c.x - AX, 0, c.z - AZ).normalize().clone();
      const near = 1 - 0.55 * smooth(10, 100, c.d);
      for (let j = 0; j < K; j++) {
        const f = (j + 0.25 + 0.5 * r()) / K;
        const p0 = new THREE.Vector3(c.x, c.y, c.z).addScaledVector(c.axis, len * f);
        p0.x += (r() - 0.5) * rad * 0.8; p0.z += (r() - 0.5) * rad * 0.8;
        const sp = (7 + 16 * r()) * near;
        const v0 = new THREE.Vector3(out.x * sp + (r() - 0.5) * 7, (5 + 13 * r()) * near + 2, out.z * sp + (r() - 0.5) * 7);
        const ax = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        const q0 = c.q.clone().multiply(_q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6)));
        const sl = Math.min(4.5, Math.max(0.22, (len / K) * (0.7 + 0.7 * r())) * 0.62), sw = Math.max(0.1, rad * (0.28 + 0.32 * r()));
        const f0 = 0.35 + 1.1 * r();
        S.push({ c, p0, v0, ax, w: 5 + 12 * r(), q0, sc: new THREE.Vector3(sw, sl, sw * (0.5 + 0.6 * r())), f0, f1: f0 + 0.5 + 0.9 * r(), seed: r(), glint: r() < 0.4, gph: r() * 6.28, gw: 7 + 9 * r() });
      }
    }
    const g = shardGeo(77), n = Math.max(1, S.length);
    const data = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); data.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aData', data);
    this.shardMesh = new THREE.InstancedMesh(g, this.matShard, n); this.shardMesh.frustumCulled = false; this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shardData = data;
    this.root.add(this.shardMesh);
  }

  buildGlints() {
    this.glintShards = this.shards.filter((s) => s.glint);
    const n = this.sites.length + this.glintShards.length;
    const g = new THREE.PlaneGeometry(2, 2);
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aG', attr);
    this.glints = new THREE.InstancedMesh(g, this.matGlint, n); this.glints.frustumCulled = false; this.glints.renderOrder = 3;
    this.glints.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.glintData = attr;
    this.root.add(this.glints);
  }

  buildPools() {
    const n = this.sites.length, g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
    const attr = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aP', attr);
    this.pools = new THREE.InstancedMesh(g, this.matPool, n); this.pools.frustumCulled = false; this.pools.renderOrder = 2;
    this.pools.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.poolData = attr;
    this.root.add(this.pools);
    this.sites.forEach((s, i) => { s.yaw = mulberry(i + 5)() * 6.283; });
  }

  // analytic sun shadow of a character (a vertical capsule) on a point: 0 in shadow, 1 lit
  occluders() {
    const L = this.S.light, sd = L.sunDir, hl = Math.hypot(sd.x, sd.z);
    const o = [];
    for (const n of ['ape', 'lizard']) {
      let b = null; try { b = this.ctx.get(n)?.bounds?.(); } catch { b = null; }
      if (!b) continue;
      o.push({ x: b.center.x, z: b.center.z, y0: b.center.y - b.height * 0.55, y1: b.center.y + b.height * 0.45, rad: Math.min(16, Math.max(7, b.radius * 0.8)) });
    }
    this.occ = { ux: sd.x / hl, uz: sd.z / hl, slope: sd.y / hl, o };
  }
  sunVis(x, y, z) {
    const { ux, uz, slope, o } = this.occ;
    let v = 1;
    for (const c of o) {
      const wx = c.x - x, wz = c.z - z, s = wx * ux + wz * uz;
      if (s <= 0) continue;
      const yy = y + s * slope; if (yy > c.y1 || yy < c.y0) continue;
      v = Math.min(v, smooth(c.rad * 0.7, c.rad * 1.1, Math.abs(wx * uz - wz * ux)));
    }
    return v;
  }

  update(t, S) {
    this.S = S;
    const on = t >= T.veins - 0.02 && t < END;
    this.root.visible = this.root.visible && on;
    if (!on) return;
    const cam = this.ctx.camera, L = S.light, U = this.U;
    this.uPxWorld.value = 2 * Math.tan((cam.fov * Math.PI) / 360) / this.ctx.H;
    U.uSunDir.value.copy(L.sunDir); U.uSunCol.value.copy(L.sunColor).multiplyScalar(L.sunIntensity / 2.6);
    U.uTime.value = t; U.uPower.value = S.power;
    U.uFlash.value.setRGB(...S.flashColor).multiplyScalar(S.flash * 0.5);
    this.occluders();
    const fade = 1 - smooth(14.0, 14.8, t);

    // crystals
    for (const cut of this.cuts) {
      const D = cut.data.array;
      for (const c of cut.list) {
        let g = 0, glow = 0;
        if (t >= c.tb[0] && t < c.tS) for (let k = 0; k < c.tb.length; k++) { const dt = t - c.tb[k]; if (dt > 0) { g += c.amp[k] * burst(dt / c.dur[k]); glow += Math.exp(-dt * 6) * (k === 0 ? 1.2 : 0.8); } }
        const i = c.mi;
        if (g <= 0.002) { cut.mesh.setMatrixAt(i, ZERO); D[i * 4 + 1] = 0; c.len = 0; continue; }
        const trem = 1 + 0.018 * S.power * Math.sin(t * 93 + c.seed * 60);
        const pre = smooth(c.tS - 0.1, c.tS, t);
        const len = c.L * g * trem, rad = c.R * (0.45 + 0.55 * Math.sqrt(Math.min(1, g))) * trem * (1 + 0.1 * pre);
        _p.set(c.x, c.y, c.z); _s.set(rad, len, rad);
        cut.mesh.setMatrixAt(i, _m.compose(_p, c.q, _s));
        const gw = c.gold0 ? 1 : smooth(0, 0.16, t - c.tGold), gf = t > c.tGold ? Math.exp(-(t - c.tGold) * 5) : 0;
        D[i * 4] = c.seed; D[i * 4 + 1] = glow + gf * 1.4 + pre * 2.2 + 0.25 * S.power; D[i * 4 + 2] = gw * fade;
        D[i * 4 + 3] = this.sunVis(c.x, c.y + len * 0.45 * c.axis.y, c.z);
        c.len = len;
      }
      cut.mesh.instanceMatrix.needsUpdate = true; cut.data.needsUpdate = true;
    }

    // shards
    const SD = this.shardData.array, sm = this.shardMesh;
    const shardsOn = t >= T.hit;
    sm.visible = shardsOn;
    if (!shardsOn) for (const sh of this.shards) sh.on = false;
    if (shardsOn) {
      this.shards.forEach((s, i) => {
        const tau = t - s.c.tS;
        if (tau < 0 || tau > s.f1) { sm.setMatrixAt(i, ZERO); s.on = false; return; }
        const e = Math.exp(-DRAG * tau), k1 = (1 - e) / DRAG, vt = GRAV / DRAG;
        _p.set(s.p0.x + s.v0.x * k1, s.p0.y + (s.v0.y + vt) * k1 - vt * tau, s.p0.z + s.v0.z * k1);
        const sz = 1 - smooth(s.f0, s.f1, tau);
        _p.y = Math.max(_p.y, s.sc.y * 0.4 * sz);
        _q.copy(s.q0).premultiply(_q2.setFromAxisAngle(s.ax, s.w * k1 + 0.8 * tau));
        _s.copy(s.sc).multiplyScalar(sz);
        sm.setMatrixAt(i, _m.compose(_p, _q, _s));
        s.on = true; s.px = _p.x; s.py = _p.y; s.pz = _p.z; s.sz = sz;
        SD[i * 4] = s.seed; SD[i * 4 + 1] = 0.6 * Math.exp(-tau * 3) + 0.15; SD[i * 4 + 2] = (s.c.gold0 ? 1 : smooth(0, 0.16, s.c.tS - s.c.tGold)) * fade; SD[i * 4 + 3] = 1;
      });
      sm.instanceMatrix.needsUpdate = true; this.shardData.needsUpdate = true;
    }

    // glints: crystal tips (on each burst, twinkles, the gold wave, the shatter), then the flying shards
    const GD = this.glintData.array, gm = this.glints, I = gm.instanceMatrix.array;
    let gi = 0;
    const put = (x, y, z, size, inten, rot, gold) => {
      _m.makeTranslation(x, y, z); _m.toArray(I, gi * 16);
      GD[gi * 4] = size; GD[gi * 4 + 1] = inten; GD[gi * 4 + 2] = rot; GD[gi * 4 + 3] = gold; gi++;
    };
    for (const s of this.sites) {
      const c = s.main;
      let inten = 0, x = c.x, y = 0, z = c.z;
      if (t >= c.tb[0] && t < c.tS) {
        if (c.len === undefined) c.len = 0;
        for (let k = 0; k < c.tb.length; k++) { const dt = t - c.tb[k] - c.dur[k] * 0.8; if (dt > 0) inten += Math.exp(-dt * 9) * 2.2; }
        inten += Math.pow(Math.max(0, Math.sin(t * (1.7 + 2 * c.seed) + c.seed * 40)), 60) * 2.0;
        if (t > c.tGold) inten += Math.exp(-(t - c.tGold) * 6) * 3.5;
        const len = c.len ?? 0; x += c.axis.x * len; y = c.y + c.axis.y * len; z += c.axis.z * len;
      } else if (t >= c.tS && t < c.tS + 0.35) {
        inten = 5 * Math.exp(-(t - c.tS) * 11); const len = c.lenS ?? c.L; x += c.axis.x * len * 0.5; y = c.axis.y * len * 0.5; z += c.axis.z * len * 0.5;
      }
      const gold = c.gold0 ? 1 : smooth(0, 0.16, t - c.tGold) * fade;
      put(x, y, z, 0.6 + s.L0 * 0.15, inten, c.seed * 3 + t * 0.6, gold);
    }
    for (const s of this.glintShards) {
      let inten = 0;
      if (s.on) inten = Math.pow(Math.max(0, Math.sin((t - s.c.tS) * s.gw + s.gph)), 12) * 3.2 * s.sz;
      put(s.on ? s.px : 0, s.on ? s.py : -50, s.on ? s.pz : 0, 0.5 + s.sc.y * 0.5, inten, s.seed * 6 + t * 1.5, s.c.gold0 ? 1 : fade);
    }
    gm.count = gi; gm.instanceMatrix.needsUpdate = true; this.glintData.needsUpdate = true;

    // glow pools under the clusters
    const PD = this.poolData.array, pm = this.pools;
    this.sites.forEach((s, i) => {
      const c = s.main;
      let g = 0; if (t >= c.tb[0]) for (let k = 0; k < c.tb.length; k++) g += c.amp[k] * burst((t - c.tb[k]) / c.dur[k], 1.2);
      const after = t >= c.tS ? Math.exp(-(t - c.tS) * 5) : 1;
      const R = s.L0 * (1.1 + 0.9 * Math.min(1, g)) * (t >= c.tS ? 1 + (t - c.tS) * 2 : 1);
      if (g <= 0.002 || after < 0.01) { pm.setMatrixAt(i, ZERO); PD[i * 4] = 0; return; }
      _q.setFromAxisAngle(Y, s.yaw); _p.set(s.x, 0.12, s.z); _s.set(R, 1, R);
      pm.setMatrixAt(i, _m.compose(_p, _q, _s));
      const gf = t > c.tGold ? Math.exp(-(t - c.tGold) * 4) : 0;
      PD[i * 4] = (0.22 + 0.25 * Math.exp(-Math.max(0, t - c.tb[0]) * 2) + 0.4 * gf + 0.1 * S.power) * Math.min(1, g) * after;
      PD[i * 4 + 1] = c.gold0 ? 1 : smooth(0, 0.16, t - c.tGold) * fade; PD[i * 4 + 2] = c.seed;
    });
    pm.instanceMatrix.needsUpdate = true; this.poolData.needsUpdate = true;
  }
}