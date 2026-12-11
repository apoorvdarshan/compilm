// One maple, grown from a seed over a thousand years.
//
// The whole tree is worked out once, as it will stand in the year 1000: every branch is a line of points, and every
// point carries the year the growing tip passed it. The shaders then show the tree as it was in any year: wood that is
// not born yet has no thickness, wood thickens with age, low branches are shed as the crown rises, and every leaf opens
// in spring, turns in autumn, falls, and comes back. So one object is the sprout, the sapling and the giant.
import * as THREE from 'three';
import { makeMat } from './look.js';
import { rng, lerp, inv, clamp, smooth, noise1 } from './util.js';
import { TREE, LAMP } from './city.js';
import * as ST from './story.js';

// ---- how tall the leader is in each year (the seedling takes its time: 15 cm in its first year, 1.4 m by its fourth)
const HPTS = [[0, 0], [0.1, 0.008], [0.2, 0.03], [0.4, 0.085], [1, 0.15], [2, 0.5], [3, 0.95], [4, 1.4], [10, 3.2], [20, 5.4], [40, 8.3], [60, 10.5], [100, 13.5], [200, 17], [400, 20], [700, 21.5], [1000, 22]];
export const TOP = 22;
export function heightAt(y) {
  if (y <= 0) return 0;
  for (let i = 0; i < HPTS.length - 1; i++) if (y <= HPTS[i + 1][0]) return lerp(HPTS[i][1], HPTS[i + 1][1], (y - HPTS[i][0]) / (HPTS[i + 1][0] - HPTS[i][0]));
  return TOP;
}
export function yearAtHeight(h) {
  if (h <= 0) return 0;
  for (let i = 0; i < HPTS.length - 1; i++) if (h <= HPTS[i + 1][1]) return lerp(HPTS[i][0], HPTS[i + 1][0], (h - HPTS[i][1]) / (HPTS[i + 1][1] - HPTS[i][1]));
  return 1000;
}
const CROWN_C = new THREE.Vector3(2.2, 13.2, -2.2), CROWN_R = new THREE.Vector3(11.5, 9.6, 11.5);      // the crown's envelope, leaning out over the junction
const inCrown = (p) => { const x = (p.x - CROWN_C.x) / CROWN_R.x, y = (p.y - CROWN_C.y) / CROWN_R.y, z = (p.z - CROWN_C.z) / CROWN_R.z; return x * x + y * y + z * z < 1; };
const THICKEN = [320, 150, 40, 8], SIDES = [14, 8, 5, 4], FLEX = [0.5, 1.0, 0.55, 0.3], R0 = [0.0022, 0.002, 0.0016, 0.0013];

class Branch {
  constructor(level, b0, tau, death = 1e9) { this.level = level; this.b0 = b0; this.tau = tau; this.death = death; this.pts = []; this.L = 0; this.rMax = 0.01; this.id = 0; this.kids = []; }
  birthAt(s) { return this.b0 - this.tau * Math.log(Math.max(1e-6, 1 - s / (this.L * 1.03))); }
  at(s) {
    const P = this.pts; let i = 0;
    while (i < P.length - 2 && P[i + 1].s < s) i++;
    const a = P[i], b = P[i + 1], u = clamp((s - a.s) / Math.max(1e-6, b.s - a.s));
    return { p: a.p.clone().lerp(b.p, u), d: b.p.clone().sub(a.p).normalize(), flex: lerp(a.flex, b.flex, u) };
  }
}

function path(R, start, dir, L, o) {
  const pts = [{ p: start.clone(), s: 0 }], n1 = R() * 100, n2 = R() * 100, ds = o.ds;
  let p = start.clone(), s = 0; const d = dir.clone().normalize();
  while (s < L - 1e-6) {
    const u = s / L, st = Math.min(ds, L - s);
    d.y += (o.up * (1 - u) - o.droop * u * u) * st;
    d.x += noise1(s * o.freq, n1) * o.wig * st; d.z += noise1(s * o.freq, n2) * o.wig * st;
    d.normalize();
    p = p.clone().addScaledVector(d, st); s += st;
    if (o.floor !== undefined && p.y < o.floor) { p.y = o.floor; d.y = Math.max(d.y, 0); }
    if (o.crown && !inCrown(p) && s > o.minLen) break;
    pts.push({ p, s });
  }
  return pts;
}

/** The whole skeleton, as it stands in the year 1000. */
function skeleton() {
  const R = rng(1967), all = [];
  const trunk = new Branch(0, 0, 0);
  for (let s = 0; s <= TOP + 1e-6; s += s < 0.3 ? 0.012 : s < 1.6 ? 0.07 : s < 6 ? 0.22 : 0.34) {
    const lean = 0.0058 * s * s;
    trunk.pts.push({ p: new THREE.Vector3(lean * 0.72 + 0.2 * Math.sin(s * 0.27 + 0.5) - 0.2 * Math.sin(0.5), s, -lean * 0.72 + 0.16 * Math.sin(s * 0.21 + 2.1) - 0.16 * Math.sin(2.1)), s, flex: FLEX[0] * (s / TOP) ** 2 });
  }
  trunk.L = TOP; trunk.rMax = 1.03; trunk.birthAt = (s) => yearAtHeight(s); all.push(trunk);
  const child = (parent, s, dir, level, L, o) => {
    const a = parent.at(s), b = new Branch(level, parent.birthAt(s) + o.delay, o.tau, o.death ?? parent.death);
    b.pts = path(R, a.p, dir, L, { ds: o.ds, up: o.up, droop: o.droop ?? 0, wig: o.wig ?? 0.1, freq: o.freq ?? 0.5, crown: o.crown, minLen: o.minLen ?? 1, floor: o.floor });
    b.L = b.pts[b.pts.length - 1].s;
    for (const q of b.pts) q.flex = a.flex + FLEX[level] * (q.s / Math.max(b.L, 1e-3)) ** 2 * Math.min(1, b.L / 3 + 0.25);
    b.rMax = o.rMax(b.L); b.id = all.length; parent.kids.push(b); all.push(b);
    return b;
  };
  const perp = (d, ang) => { const ref = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const u = new THREE.Vector3().crossVectors(d, ref).normalize(), v = new THREE.Vector3().crossVectors(d, u); return u.multiplyScalar(Math.cos(ang)).addScaledVector(v, Math.sin(ang)); };
  // twigs along a branch, in opposite pairs, each pair turned a quarter from the last (as maples grow)
  const twigs = (br, level, step, from, lenAt, o) => {
    let turn = R() * 6.28;
    for (let s = from * br.L + R() * step; s < br.L * 0.97; s += step * R.range(0.8, 1.25)) {
      const a = br.at(s); turn += Math.PI / 2 + R.range(-0.3, 0.3);
      for (const side of [0, Math.PI]) {
        if (R() < (o.skip ?? 0.12)) continue;
        const L = lenAt(s) * R.range(0.7, 1.15);
        if (L < (o.min ?? 0.2)) continue;
        const d = a.d.clone().multiplyScalar(Math.cos(o.ang)).addScaledVector(perp(a.d, turn + side), Math.sin(o.ang)); d.y += o.lift ?? 0.15; d.normalize();
        const inner = s < br.L * (o.inner ?? 0.3);
        const k = child(br, s, d, level, L, { delay: o.delay, tau: o.tau(L), ds: o.ds, up: o.up, droop: o.droop, wig: o.wig, rMax: o.rMax,
          death: Math.min(br.death, inner ? br.birthAt(s) + R.range(o.innerLife[0], o.innerLife[1]) : 1e9) });
        o.then?.(k);
      }
    }
  };
  const twigSet = (b2) => twigs(b2, 3, 0.55, 0.15, (s) => clamp(0.38 * (b2.L - s) + 0.45, 0.3, 1.5), { ang: 0.85, lift: 0.2, delay: 0.4, tau: () => 5, ds: 0.22, up: 0.1, wig: 0.25, rMax: (L) => 0.011 * L + 0.004, innerLife: [12, 40], inner: 0.3 });
  const branchSet = (b1, step) => twigs(b1, 2, step, 0.14, (s) => clamp(0.5 * (b1.L - s) + 0.9, 0.7, 4.2), { ang: 0.95, lift: 0.22, delay: 0.5, tau: (L) => 12 + 3 * L, ds: 0.28, up: 0.12, droop: 0.02, wig: 0.16,
    rMax: (L) => 0.02 * L + 0.01, innerLife: [40, 130], inner: 0.32, then: twigSet });
  // the young tree's branches: shed, lowest first, as the crown rises
  let turn = R() * 6.28;
  for (let h = 0.34; h < 4.4; h += lerp(0.2, 0.55, h / 4.4) * R.range(0.8, 1.2)) {
    turn += Math.PI / 2 + R.range(-0.4, 0.4);
    for (const side of [0, Math.PI]) {
      const a = trunk.at(h), ang = turn + side, el = R.range(0.6, 0.95);
      const d = new THREE.Vector3(Math.cos(ang) * Math.cos(el), Math.sin(el), Math.sin(ang) * Math.cos(el));
      const L = (0.22 + 0.62 * Math.pow(h, 0.95)) * R.range(0.75, 1.2), born = yearAtHeight(h);
      const b = child(trunk, h, d, 1, L, { delay: 0.25, tau: 3 + h * 2.2, ds: Math.max(0.03, L / 14), up: 0.25, wig: 0.2, freq: 1.5, rMax: (l) => 0.014 * l + 0.004, death: born + 5 + h * 9 + R() * 7 });
      twigs(b, 2, clamp(L * 0.22, 0.09, 0.5), 0.25, (s) => clamp(0.45 * (b.L - s) + 0.06, 0.04, 1.3), { ang: 0.9, lift: 0.25, delay: 0.4, tau: (l) => 2.5 + 2 * l, ds: 0.06, up: 0.2, wig: 0.3, rMax: (l) => 0.011 * l + 0.002, innerLife: [3, 9], inner: 0.2, min: 0.05, skip: 0.2 });
    }
  }
  // the limbs that stay: each sets out when the leader passes it, and reaches for the edge of the crown for centuries
  let az = R() * 6.28;
  const NL = 17;
  for (let i = 0; i < NL; i++) {
    const h = lerp(4.3, 20.8, Math.pow((i + R.range(0.1, 0.7)) / NL, 0.92));
    az += 2.4 + R.range(-0.4, 0.4);
    const el = lerp(0.3, 1.2, smooth(inv(4, 21, h))) * R.range(0.85, 1.12);
    const d = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const b = child(trunk, h, d, 1, 30, { delay: 1.2, tau: 70, ds: 0.32, up: lerp(0.075, 0.03, inv(4, 21, h)), droop: 0.035, wig: 0.09, freq: 0.35, crown: true, minLen: 2.5, rMax: (L) => 0.032 * L + 0.05 });
    b.rMax = Math.min(b.rMax, 0.7 * 1.03 * (1 - 0.8 * h / TOP));
    branchSet(b, 1.05);
  }
  branchSet(trunk, 1.4);                               // the leader carries branches too, near its top
  trunk.kids.filter((k) => k.level === 2).forEach((k) => { if (k.pts[0].p.y < 17.5) k.death = Math.min(k.death, k.b0 + 14); });
  // roots that rise out of the ground as it ages and heave the paving
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + R.range(-0.25, 0.25), L = R.range(2.4, 5.6);
    const st = new THREE.Vector3(Math.cos(a) * 0.25, 0.75, Math.sin(a) * 0.25), d = new THREE.Vector3(Math.cos(a), -0.75, Math.sin(a));
    const b = new Branch(1, 18 + R() * 90, 110);
    b.pts = path(R, st, d, L, { ds: 0.2, up: 0.22, droop: 0, wig: 0.25, freq: 0.9, floor: 0.02 });
    b.L = b.pts[b.pts.length - 1].s; for (const q of b.pts) q.flex = 0;
    b.rMax = 0.2 + 0.05 * L; b.root = true; b.id = all.length; all.push(b);
  }
  return all;
}

// ---- the wood: rings of points round every branch; the shader gives each ring its thickness for the year
function woodGeometry(all) {
  const ctr = [], ring = [], d1 = [], d2 = [], d3 = [], idx = [];
  for (const b of all) {
    const n = SIDES[b.level] + (b.level === 0 ? 0 : 0), P = b.pts, base = ctr.length / 3;
    let u = null;
    for (let k = 0; k < P.length; k++) {
      const t = (k < P.length - 1 ? P[k + 1].p.clone().sub(P[k].p) : P[k].p.clone().sub(P[k - 1].p)).normalize();
      if (!u) { const ref = Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); u = new THREE.Vector3().crossVectors(t, ref).normalize(); }
      else u.addScaledVector(t, -u.dot(t)).normalize();                                 // carry the frame along so the tube does not twist
      const v = new THREE.Vector3().crossVectors(t, u), s = P[k].s, f = s / Math.max(b.L, 1e-4);
      let taper = k === P.length - 1 ? 0 : 0.1 + 0.9 * Math.pow(1 - f, 0.85);
      let flare = 1;
      if (b.level === 0) flare = 1 + 0.85 * Math.exp(-s / 0.75) + 0.12 * Math.exp(-s / 3.5);
      if (b.root) taper *= 0.35 + 0.65 * smooth(inv(0, 0.9, s));
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        const bump = b.level === 0 ? 1 + 0.09 * Math.sin(a * 5 + s * 0.3) * Math.exp(-s / 2.2) * 2.2 + 0.03 * Math.sin(a * 9 + s) : 1;       // the foot of an old trunk is fluted
        ctr.push(P[k].p.x, P[k].p.y, P[k].p.z); ring.push(u.x * c + v.x * sn, u.y * c + v.y * sn, u.z * c + v.z * sn);
        d1.push(b.birthAt(s), b.death, b.rMax * taper * flare * bump, 1 / THICKEN[b.level]);
        d2.push(P[k].flex, (b.id * 0.618) % 1 * 6.28, b.level + (b.root ? 0.5 : 0), (b.id * 0.137) % 1);
        d3.push(k === P.length - 1 ? 0 : R0[b.level], a / (Math.PI * 2), s);
      }
    }
    for (let k = 0; k < P.length - 1; k++) for (let j = 0; j < n; j++) {
      const a = base + k * n + j, b2 = base + k * n + (j + 1) % n, c = a + n, d = b2 + n;
      idx.push(a, c, b2, b2, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(ctr, 3)); g.setAttribute('aRing', new THREE.Float32BufferAttribute(ring, 3));
  g.setAttribute('aD1', new THREE.Float32BufferAttribute(d1, 4)); g.setAttribute('aD2', new THREE.Float32BufferAttribute(d2, 4)); g.setAttribute('aD3', new THREE.Float32BufferAttribute(d3, 3));
  g.setIndex(idx);
  return g;
}

const SWAY = /* glsl */`
uniform vec3 uTreeBase;
uniform float uStrip;
// how far the wind moves a point on the tree (in the tree's own metres)
vec3 sway(vec3 p, float flex, float ph){
  float w = uWind;
  float g1 = sin(uTime * 1.9 + p.x * .11 + ph), g2 = sin(uTime * 3.3 + p.z * .17 + ph * 1.7), g3 = sin(uTime * .7 + ph * .3);
  vec3 d = uWindDir * flex * w * (.75 + .55 * g1 + .3 * g2 + .25 * g3);
  d += vec3(sin(uTime * 6.1 + ph * 9.), sin(uTime * 7.3 + ph * 5.), sin(uTime * 5.3 + ph * 3.)) * flex * w * .07;
  d.y -= length(d.xz) * .25;
  return d;
}
`;
const WOOD_VS = SWAY + /* glsl */`
attribute vec3 aRing; attribute vec4 aD1; attribute vec4 aD2; attribute vec3 aD3;
varying vec3 vW; varying vec3 vN; varying vec3 vP; varying float vAge; varying float vLevel; varying float vId; varying vec2 vBark;
void main(){
  float age = uYear - aD1.x;
  float alive = step(0., age) * (1. - smoothstep(aD1.y, aD1.y + 1.5 + uYearRate * .2, uYear));
  float thick = aD1.z * (1. - exp(-1.2 * max(age, 0.) * aD1.w));
  float grown = smoothstep(3., 40., uYear);                               // a young tree is slender, its foot does not flare yet, and its shoots end bluntly
  if (grown < 1.) thick *= mix(.4 / (aD2.z < .25 ? 1. + .85 * exp(-aD3.z / .75) + .12 * exp(-aD3.z / 3.5) : 1.), 1., grown);
  float r = alive * (thick + aD3.x * smoothstep(0., mix(.02, .12, grown), age));
  vec3 c = position + sway(position, aD2.x, aD2.y);
  vec3 p = c + aRing * r;
  vec3 w = uTreeBase + p * uGiant;
  vW = w; vN = aRing; vP = p; vAge = age; vLevel = aD2.z; vId = aD2.w; vBark = vec2(aD3.y, aD3.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`;
const WOOD_FS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vP; varying float vAge; varying float vLevel; varying float vId; varying vec2 vBark;
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = normalize(vN);
  #ifdef GBUF
  vec2 gq = vec2(vBark.x * 26. + vnoise(vec2(vBark.y * .5, vBark.x * 5.)) * 1.7, vBark.y * .85);
  float gp = step(.43, vnoise(gq) * .65 + vnoise(gq * vec2(2.3, 1.7) + 7.) * .35) * smoothstep(14., 110., vAge) * step(fwidth(vBark.y), .06);
  GB(n, .88 + vId * .06 + gp * .02)
  #endif
  // a green shoot, then a brown twig, then grey furrowed bark
  vec3 alb = mix(vec3(.11, .30, .07), vec3(.19, .10, .055), smoothstep(.3, 1.1, vAge));
  alb = mix(alb, vec3(.17, .125, .10), smoothstep(5., 45., vAge));
  float old = smoothstep(14., 110., vAge);
  vec2 bq = vec2(vBark.x * 26. + vnoise(vec2(vBark.y * .5, vBark.x * 5.)) * 1.7, vBark.y * .85);
  float fur = vnoise(bq) * .65 + vnoise(bq * vec2(2.3, 1.7) + 7.) * .35;
  float plate = smoothstep(.40, .46, fur);
  alb *= mix(1., mix(.40, 1.06, plate), old);
  alb = mix(alb, vec3(.37, .31, .25), old * smoothstep(.62, .7, fur) * .5);
  float isRoot = step(.25, fract(vLevel));
  float moss = sat((fbm3(vP * 1.1) + smoothstep(50., 600., vAge) * .42 - n.z * .12 + isRoot * .2 - .82 - max(vP.y - 2., 0.) * .018) * 6.);
  alb = mix(alb, mix(vec3(.05, .125, .03), vec3(.14, .26, .05), smoothstep(.42, .52, fbm3(vP * 3.))), moss);
  alb *= mix(1., .62, uWet);
  alb = mix(alb, SNOW, snowOn(n, fbm3(vP * 4.)));
  vec3 c = shade(alb, n, vW, uWet * .2, 0., 1.);
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;

// ---- the leaves
const LEAF_VS = SWAY + /* glsl */`
attribute vec3 aPos; attribute vec3 aDir; attribute vec3 aNrm; attribute vec4 aL1; attribute vec4 aRnd; attribute vec3 aSph; attribute float aRide;
varying vec3 vW; varying vec3 vN; varying vec3 vSph; varying vec2 vUv; varying vec3 vCol; varying float vId; varying float vNear;
uniform float uShape, uTip, uClearR;
uniform vec3 uClearA, uClearB;
uniform vec4 uFall; uniform vec2 uGone;                   // when leaves let go (first, spread), how long they take, and when they are gone
mat3 axisRot(vec3 a, float t){ float c = cos(t), s = sin(t), o = 1. - c;
  return mat3(o * a.x * a.x + c, o * a.x * a.y + a.z * s, o * a.z * a.x - a.y * s, o * a.x * a.y - a.z * s, o * a.y * a.y + c, o * a.y * a.z + a.x * s, o * a.z * a.x + a.y * s, o * a.y * a.z - a.x * s, o * a.z * a.z + c); }
void main(){
  float age = uYear - aL1.x;
  float alive = step(0., age) * step(uYear, aL1.y);
  float ph = fract(uSeason - .2);                          // 0 as spring begins; .35 summer; .5 the turn; .6 the fall; winter after
  float open = smoothstep(aRnd.x * .07, .08 + aRnd.x * .09, ph);
  if (age < ph) open = step(ph - age, .5) * smoothstep(0., max(.045, .012 * uYearRate), age);      // a leaf that first opened this year
  open *= smoothstep(0., max(.05, .02 * uYearRate), age);
  float turn = smoothstep(.40 + aRnd.y * .08, .52 + aRnd.y * .08, ph);
  float f0 = uFall.x + aRnd.z * uFall.y;
  float fall = smoothstep(f0, f0 + uFall.z, ph);
  float gone = smoothstep(uGone.x, uGone.y, ph);
  float torn = step(aRnd.w, uStrip);                        // the storm takes some
  float size = aL1.z * alive * open * (1. - gone) * (1. - torn);
  // the leaf's own frame: along it, across it, and its face
  vec3 X = normalize(aDir), Z = normalize(aNrm - X * dot(aNrm, X)), Y = cross(Z, X);
  float flut = (sin(uTime * (5. + aRnd.x * 4.) + aRnd.y * 40.) * .22 + sin(uTime * 2.1 + aRnd.z * 20.) * .12) * (uWind * 2.2 + .08);
  mat3 Rf = axisRot(X, flut + fall * mix(5. + 9. * aRnd.x, 2.2 + 3.5 * aRnd.x, uFall.w)) * axisRot(Y, flut * .6 + fall * fall * 2.5 * (aRnd.y - .5));      // (a slower tumble where the fall is drawn out)
  float flat_ = smoothstep(.82, 1., fall);
  vec3 lx = Rf * X, ly = Rf * Y, lz = Rf * Z;
  vec3 fx = normalize(vec3(X.x, 0., X.z) + 1e-4), fz = vec3(0., 1., 0.), fy = cross(fz, fx);           // lying on the ground
  lx = normalize(mix(lx, fx, flat_)); lz = normalize(mix(lz, fz, flat_)); ly = normalize(mix(ly, fy, flat_));
  // the mesh: uv.y runs from the foot of the stalk (-0.4) to the tip (1), uv.x across
  vec2 q = uv;
  if (uShape > .5) q.x *= .3;
  float cup = -abs(q.x) * .16 - q.y * q.y * .14 * step(0., q.y);
  vec3 local = lx * (q.y + .4) + ly * q.x + lz * cup;
  vec3 c = aPos + sway(aPos, aL1.w, aRnd.y * 6.28) * (1. - fall);
  if (uShape > .5) c.y = min(c.y, uTip);
  if (aRide > .5) c.y = min(c.y, uTip - .003);                            // the newest pair on a young leader rides up on its tip
  // falling: down to the ground, drifting out and with the wind
  float a = aRnd.y * 6.2831, drop = fall * (1.4 - .4 * fall), floorY = uTreeBase.y + .012 + aRnd.x * .01;
  vec2 drift = (vec2(cos(a), sin(a)) * (.25 + .5 * aRnd.z) + uWindDir.xz * (.5 + 3. * uWind)) * .42 * fall + vec2(sin(fall * 11. + a), cos(fall * 9. + a)) * .12 * fall * (1. - fall);
  if (uClearR > 0.) {                                                     // nothing between the camera and what it follows, and a widening clear view beyond it
    vec3 wa = uTreeBase + c * uGiant; float ha = max(wa.y - floorY, 0.);  // (where the foot of the leaf is, however far it has fallen)
    wa.y -= ha * drop; wa.xz += drift * ha;
    vec3 ab = uClearB - uClearA; float len = length(ab), kk = clamp(dot(wa - uClearA, ab) / (len * len), -.3, 8.);
    float rr = uClearR + .28 * max(kk - 1., 0.) * len + .6 * (1. - smoothstep(-.3, .5, kk));
    size *= smoothstep(rr, rr + .3, length(wa - uClearA - ab * kk));
  }
  vec3 w = uTreeBase + (c + local * size) * uGiant;
  float h = max(w.y - floorY, 0.);
  w.y -= h * drop;
  w.xz += drift * h;  vW = w; vN = lz; vSph = aSph; vUv = q;
  // colour through the year
  vec3 spring = vec3(.17, .40, .08), summer = mix(vec3(.065, .245, .045), vec3(.115, .325, .06), aRnd.x);
  vec3 au = aRnd.z < .4 ? vec3(.95, .62, .04) : aRnd.z < .75 ? vec3(.90, .32, .03) : vec3(.70, .09, .03);
  au = mix(au, vec3(.92, .50, .04), aRnd.w * .35);
  vec3 col = mix(spring, summer, smoothstep(.04, .2, ph));
  col = mix(col, mix(summer, au, .55), smoothstep(0., .5, turn));
  col = mix(col, au, smoothstep(.4, 1., turn));
  col = mix(col, vec3(.28, .14, .05), mix(smoothstep(.6, 1., fall) * .7 + gone * .3, gone * .8, uFall.w));
  vCol = col * (.88 + .24 * aRnd.w);
  vNear = step(aL1.x, 14.);
  vId = mix(.3 + .25 * fract(dot(floor(aPos / 1.5), vec3(.37, .71, .13))), .3 + aRnd.w * .3, vNear);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`;
const LEAF_FS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vSph; varying vec2 vUv; varying vec3 vCol; varying float vId; varying float vNear;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 ns = normalize(mix(vSph, n, .35 + .5 * vNear));       // far leaves are lit as clumps, near ones as leaves
  GB(ns, vId)
  vec3 alb = vCol;
  float px = fwidth(vUv.y);
  vec2 p = vec2(abs(vUv.x), vUv.y);
  float vein = min(min(seg(p, vec2(0., -.4), vec2(0., .97)), seg(p, vec2(0., .02), vec2(.53, .6))), seg(p, vec2(0., .02), vec2(.47, .02)));
  alb = mix(alb, alb * 1.5 + .035, (1. - smoothstep(.008, .016 + px, vein)) * (1. - sat(px * 22.)));
  if (vUv.y < -.02) alb = mix(vec3(.42, .16, .08), alb, .3);
  alb *= mix(1., .7, uWet * .5);
  alb = mix(alb, SNOW, uSnow * step(.5, n.y) * .5);
  vec3 c = shade(alb, ns, vW, uWet * .35, mix(.85, .4, vNear), 1.);      // (the young tree is seen close and against the light: less glow, so its leaves keep their shape)
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;

// the outline of a maple leaf (its right half, from the foot of the blade round to the tip)
const MAPLE = [[0, 0], [0.12, -0.02], [0.3, -0.1], [0.34, -0.02], [0.5, 0.02], [0.4, 0.12], [0.42, 0.2], [0.26, 0.24], [0.34, 0.36], [0.46, 0.4], [0.44, 0.5], [0.56, 0.62], [0.4, 0.6], [0.36, 0.68], [0.16, 0.52],
  [0.2, 0.7], [0.28, 0.76], [0.14, 0.82], [0.16, 0.9], [0, 1]];
export const MAPLE_LOW = [[0, 0], [0.3, -0.08], [0.5, 0.03], [0.26, 0.24], [0.56, 0.62], [0.16, 0.52], [0, 1]];
export function leafShape(half, stalk = true) {
  const out = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])], pos = [], uv = [], c = [0, 0.3];
  const tri = (a, b, d) => { for (const p of [a, b, d]) { pos.push(0, 0, 0); uv.push(p[0], p[1]); } };
  for (let i = 0; i < out.length; i++) tri(c, out[i], out[(i + 1) % out.length]);
  if (stalk) { tri([-0.014, -0.4], [0.014, -0.4], [0.02, 0.02]); tri([-0.014, -0.4], [0.02, 0.02], [-0.02, 0.02]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const OVAL = Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + (i / 6) * Math.PI; return [0.5 * Math.cos(a) * 0.999, 0.5 + 0.5 * Math.sin(a)]; });

function leafSites(all) {
  const R = rng(77), sites = [];
  const put = (b, s, dir, nrm, size, birth, death, special = 0) => {
    const a = b.at(s), sph = a.p.y < 4.3 ? new THREE.Vector3(a.p.x, 0.5, a.p.z).normalize() : a.p.clone().sub(CROWN_C).normalize();
    sites.push({ p: a.p, d: dir, n: nrm, size, birth, death, flex: a.flex * 1.1 + 0.05, rnd: [R(), R(), R(), R()], sph, special });
  };
  const along = (b, from, step, sizeOf, lifeOf, lead = 0) => {
    let turn = R() * 6.28;
    for (let s = Math.max(from, 0.004); s < b.L * 0.995; s += step * R.range(0.75, 1.3)) {
      const a = b.at(s), late = b.birthAt(s) + 0.02, ride = lead > 0 && late < 13.5, birth = ride ? late - lead : late;
      turn += Math.PI / 2 + R.range(-0.5, 0.5);
      const ref = Math.abs(a.d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const u = new THREE.Vector3().crossVectors(a.d, ref).normalize(), v = new THREE.Vector3().crossVectors(a.d, u);
      for (const side of [0, Math.PI]) {
        const o = u.clone().multiplyScalar(Math.cos(turn + side)).addScaledVector(v, Math.sin(turn + side));
        const dir = o.clone().multiplyScalar(0.8).addScaledVector(a.d, 0.5); dir.y += R.range(-0.25, 0.3); dir.normalize();
        const nrm = new THREE.Vector3(R.range(-0.35, 0.35), 1, R.range(-0.35, 0.35)).normalize();
        put(b, s, dir, nrm, sizeOf(birth) * R.range(0.8, 1.2), birth, Math.min(b.death, lifeOf(s, birth)));
        sites[sites.length - 1].ride = ride ? 1 : 0;
      }
    }
  };
  const sizeOf = (birth) => (birth < 0.6 ? 0.05 : birth < 2 ? 0.08 : lerp(0.13, 0.34, smooth(inv(2, 30, birth))));
  for (const b of all) {
    if (b.root) continue;
    if (b.level === 0) { along(b, 0.05, 0.035, sizeOf, (s, birth) => birth + (s < 0.16 ? 2.2 : 3.2), 0.09); continue; }
    const young = b.pts[0].p.y < 4.35 && b.level <= 2 && b.death < 400;
    const step = b.level === 3 ? 0.088 : b.level === 2 ? (young ? 0.07 : 0.12) : (young ? 0.09 : 0.16);
    along(b, b.L * (b.level === 3 || young ? 0.05 : 0.3), step, sizeOf, (s, birth) => (b.level === 3 || s > b.L * 0.78 ? 1e9 : birth + R.range(3, 6)));
  }
  // the seed leaves: two narrow straps, the first thing to open
  const tr = all[0];
  for (const sgn of [1, -1]) sites.push({ p: tr.at(0.03).p, d: new THREE.Vector3(sgn * 0.85, 0.5, 0.15 * sgn).normalize(), n: new THREE.Vector3(-sgn * 0.4, 1, 0).normalize(), size: 0.034, birth: 0.11, death: 0.62, flex: 0.02, rnd: [0.5, 0.2, 0.0, 0.9], sph: new THREE.Vector3(0, 1, 0), special: 1 });
  return sites;
}

function leafMesh(shape, sites, shapeFlag) {
  sites.sort((a, b) => a.birth - b.birth);
  const n = sites.length, g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', shape.attributes.position); g.setAttribute('uv', shape.attributes.uv);
  const A = (k) => new Float32Array(n * k), pos = A(3), dir = A(3), nrm = A(3), l1 = A(4), rnd = A(4), sph = A(3), ride = A(1);
  sites.forEach((s, i) => { pos.set([s.p.x, s.p.y, s.p.z], i * 3); dir.set([s.d.x, s.d.y, s.d.z], i * 3); nrm.set([s.n.x, s.n.y, s.n.z], i * 3); l1.set([s.birth, s.death, s.size, s.flex], i * 4); rnd.set(s.rnd, i * 4); sph.set([s.sph.x, s.sph.y, s.sph.z], i * 3); ride[i] = s.ride ? 1 : 0; });
  for (const [name, arr, k] of [['aPos', pos, 3], ['aDir', dir, 3], ['aNrm', nrm, 3], ['aL1', l1, 4], ['aRnd', rnd, 4], ['aSph', sph, 3], ['aRide', ride, 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, k));
  g.instanceCount = n;
  const u = { uFall: { value: new THREE.Vector4(0.53, 0.1, 0.055, 0) }, uGone: { value: new THREE.Vector2(0.69, 0.75) }, uTreeBase: { value: TREE.clone() }, uStrip: { value: 0 }, uShape: { value: shapeFlag }, uTip: { value: 0 }, uClearR: { value: 0 }, uClearA: { value: new THREE.Vector3() }, uClearB: { value: new THREE.Vector3() } };
  const mesh = new THREE.Mesh(g, makeMat({ vs: LEAF_VS, fs: LEAF_FS, uniforms: u, side: THREE.DoubleSide }));
  mesh.frustumCulled = false; mesh.userData.cast = true;
  return { mesh, u, births: sites.map((s) => s.birth), n };
}

export function buildTree(film) {
  const all = skeleton();
  const wu = { uTreeBase: { value: TREE.clone() }, uStrip: { value: 0 } };
  const wood = new THREE.Mesh(woodGeometry(all), makeMat({ vs: WOOD_VS, fs: WOOD_FS, uniforms: wu }));
  wood.frustumCulled = false; wood.userData.cast = true;
  film.scene.add(wood);
  const sites = leafSites(all);
  const sets = [leafMesh(leafShape(MAPLE), sites.filter((s) => !s.special && s.birth < 14), 0), leafMesh(leafShape(MAPLE_LOW), sites.filter((s) => !s.special && s.birth >= 14), 0), leafMesh(leafShape(OVAL, false), sites.filter((s) => s.special), 1)];
  for (const s of sets) film.scene.add(s.mesh);
  console.log(`[film] tree: ${all.length} branches, ${sites.length} leaves`);
  const away = new THREE.Vector3(LAMP.x - TREE.x, 0, LAMP.z - TREE.z).normalize(), axis = new THREE.Vector3(0, 1, 0).cross(away).normalize();
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 4);
  return {
    all, wood, sets, sites,
    update(t, film) {
      const y = ST.year(t), strip = t >= 36 && t < 48 ? 0.5 * smooth(inv(36.5, 42, t)) + 0.15 * smooth(inv(42, 48, t)) : 0;
      const early = t < 30;                                   // while the seasons fly past, leaves take longer over their fall and lie until the snow covers them
      for (const s of sets) {
        s.u.uFall.value.set(0.53, early ? 0.06 : 0.1, early ? 0.12 : 0.055, early ? 1 : 0); s.u.uGone.value.set(early ? 0.74 : 0.69, early ? 0.82 : 0.75);
        s.u.uStrip.value = strip; s.u.uTip.value = heightAt(y);
        s.u.uClearR.value = t >= 76 && t < 84 ? 0.9 : 0; s.u.uClearA.value.copy(film.shot.pos); s.u.uClearB.value.copy(film.shot.tgt);
        let lo = 0, hi = s.n;
        while (lo < hi) { const m = (lo + hi) >> 1; if (s.births[m] <= y) lo = m + 1; else hi = m; }
        s.mesh.geometry.instanceCount = lo; s.mesh.visible = lo > 0;
      }
      film.props.hero.quaternion.setFromAxisAngle(axis, ST.lampLean(t)).multiply(yaw);
    },
  };
}