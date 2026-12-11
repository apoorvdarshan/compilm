// What people left in the streets: cars, lamp posts, traffic lights, signs, bins, cables with old flags on them.
// Everything is flat-shaded shapes with a colour on each face; rust, moss and snow are added by the shader as the
// years pass, and in the end it all sinks under the green.
import * as THREE from 'three';
import { makeMat } from './look.js';
import { rng, col } from './util.js';
import { LAMP, TREE } from './city.js';

const VS = /* glsl */`
attribute vec3 aCol; attribute float aKind; attribute float aSeed; attribute float aBaseY;
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying float vKind; varying float vSeed; varying float vH;
uniform float uSink;
void main(){
  vec3 p = position;
  vH = p.y - aBaseY;
  p.y = aBaseY + vH * (1. - .92 * uSink * smoothstep(150., 420., uYear));        // in the end it sinks under the green
  vec4 w = modelMatrix * vec4(p, 1.);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vCol = aCol; vKind = aKind; vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const FS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying float vKind; varying float vSeed; varying float vH;
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = normalize(vN);
  float k = floor(vKind + .5);
  GB(n, fract(vSeed * .37) * .2 + .72 + k * .011)
  vec3 alb = vCol; float spec = 0.;
  if (k < 1.5) {                                   // paint (0) and bare metal (1): rust spreads from the edges and the top
    float r = smoothstep(.66 - uDecay * .5, .72 - uDecay * .45, fbm3(vW * 2.1 + vSeed * 9.) + (1. - abs(n.y)) * .04);
    alb = mix(alb, mix(vec3(.21, .09, .04), vec3(.12, .055, .035), fbm3(vW * 8.)), r * (k < .5 ? .9 : 1.));
    alb *= .9 + .2 * fbm3(vW * 4. + 2.);
    spec = (1. - r) * .25 * (k < .5 ? 1. : .5);
  } else if (k == 2.) {                            // glass
    vec3 V = normalize(cameraPosition - vW);
    alb = mix(vec3(.02, .035, .055), skyAt(reflect(-V, n)) * .5, .25 + .5 * pow(1. - max(dot(n, V), 0.), 2.));
    alb = mix(alb, vec3(.12, .11, .10), smoothstep(.45, .7, fbm3(vW * 3. + vSeed) + uDecay * .3));     // dust
    spec = .5;
  } else if (k == 5.) alb *= 1.;                    // a lamp's lens, a reflector
  alb *= mix(.78, 1., smoothstep(0., .5, vH));      // dirt at the foot
  float moss = sat((fbm3(vW * 1.7 + 3.) + uGreen * 1.5 - 1.02 - vH * .22) * 5.);
  vec3 gc = mix(vec3(.045, .115, .03), vec3(.13, .25, .05), smoothstep(.42, .5, fbm3(vW * 3.)));
  alb = mix(alb, gc, moss);
  alb *= mix(1., .7, uWet * (k == 2. ? 0. : 1.));
  alb = mix(alb, SNOW, snowOn(n, fbm3(vW * 1.2)));
  vec3 c = shade(alb, n, vW, spec + uWet * .3, 0., 1.);
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;

/** Collects flat-shaded triangles with a colour and a kind (0 paint, 1 metal, 2 glass, 3 rubber, 4 plain, 5 lens). */
export class Solid {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.kind = []; this.seed = []; this.base = []; this.m = new THREE.Matrix4(); this.stack = []; this.s = 0; this.by = 0; }
  push(m) { this.stack.push(this.m.clone()); this.m.multiply(m); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  /** Start a new thing: its random number (for rust) and the height it stands on. */
  begin(seed, baseY = 0) { this.s = seed; this.by = baseY; return this; }
  tri(a, b, c, colr, kind) {
    const A = a.clone().applyMatrix4(this.m), Bv = b.clone().applyMatrix4(this.m), C = c.clone().applyMatrix4(this.m);
    const n = new THREE.Vector3().subVectors(Bv, A).cross(new THREE.Vector3().subVectors(C, A)).normalize();
    for (const p of [A, Bv, C]) { this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); this.col.push(colr.x, colr.y, colr.z); this.kind.push(kind); this.seed.push(this.s); this.base.push(this.by); }
  }
  quad(a, b, c, d, colr, kind) { this.tri(a, b, c, colr, kind); this.tri(a, c, d, colr, kind); }
  geom(g, m, colr, kind = 0) {
    const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position;
    if (m) this.push(m);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 3) this.tri(a.fromBufferAttribute(P, i), b.fromBufferAttribute(P, i + 1), c.fromBufferAttribute(P, i + 2), colr, kind);
    if (m) this.pop();
    g.dispose(); if (src !== g) src.dispose();
  }
  box(sx, sy, sz, m, colr, kind = 0) { this.geom(new THREE.BoxGeometry(sx, sy, sz), m, colr, kind); }
  cyl(r0, r1, h, sides, m, colr, kind = 0, open = false) { this.geom(new THREE.CylinderGeometry(r1, r0, h, sides, 1, open), m, colr, kind); }
  /** A side profile (points [x, y], anticlockwise) pushed out sideways: w0 wide at its lowest point, w1 at its highest. */
  prism(pts, w0, w1, colr, kind = 0, capCol = null, capKind = null) {
    const ys = pts.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const wAt = (y) => (w0 + (w1 - w0) * (y1 > y0 ? (y - y0) / (y1 - y0) : 0)) / 2;
    const V = (p, s) => new THREE.Vector3(p[0], p[1], s * wAt(p[1]));
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length, ctr = [cx, cy];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      this.quad(V(p, 1), V(q, 1), V(q, -1), V(p, -1), colr, kind);                                          // the skin
      this.tri(V(ctr, 1), V(q, 1), V(p, 1), capCol ?? colr, capKind ?? kind);                                // one side
      this.tri(V(ctr, -1), V(p, -1), V(q, -1), capCol ?? colr, capKind ?? kind);                             // the other
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.kind, 1));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(this.seed, 1)); g.setAttribute('aBaseY', new THREE.Float32BufferAttribute(this.base, 1));
    return g;
  }
}

/** A mesh of the shapes collected in S, in the same material as the street's things. */
export function solidMesh(S, sink = 1) {
  const m = new THREE.Mesh(S.build(), makeMat({ vs: VS, fs: FS, uniforms: { uSink: { value: sink } }, side: THREE.DoubleSide }));
  m.userData.cast = true;
  return m;
}

export const T = (x, y, z, ry = 0, rz = 0, rx = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YZX')), new THREE.Vector3(s, s, s));
const PAINT = ['#b5443a', '#3f7f86', '#d2a43a', '#e9e2d0', '#4e6fa8', '#7c8a5c', '#c96f3c', '#8d8f96', '#3b4a5c', '#b9c7c2'];
const C = { tyre: col('#1c1c20'), dark: col('#2b2d33'), steel: col('#787c84'), glass: col('#1a2a3a'), lens: col('#e8e2c8'), red: col('#9c2f27'), amber: col('#b8791f'), green: col('#2f6b4a'), wood: col('#7a5a3c'), concrete: col('#8c8880'), white: col('#d8d4c8'), yellow: col('#d2a43a') };

/** A car, front towards +x. kind: 'sedan', 'hatch', 'van', 'pickup', 'taxi', 'bus'. */
function car(S, R, kind, paint) {
  const bus = kind === 'bus', van = kind === 'van';
  const L = bus ? 10.5 : van ? 4.9 : kind === 'pickup' ? 5.1 : kind === 'hatch' ? 3.7 : R.range(4.1, 4.5), h = L / 2, W = bus ? 2.45 : van ? 1.95 : 1.74;
  const r = bus ? 0.5 : 0.35, flat = R() < 0.6 ? 0.78 : 0.95, y0 = r * flat * 0.9;
  const lift = y0 + 0.02;
  if (bus) {
    S.prism([[-h, lift], [h, lift], [h, lift + 1.05], [-h, lift + 1.05]], W, W, paint);
    S.prism([[-h + 0.1, lift + 1.05], [h - 0.1, lift + 1.05], [h - 0.35, lift + 2.25], [-h + 0.15, lift + 2.25]], W * 0.97, W * 0.93, C.glass, 2);
    S.prism([[-h + 0.1, lift + 2.25], [h - 0.3, lift + 2.25], [h - 0.5, lift + 2.5], [-h + 0.3, lift + 2.5]], W * 0.94, W * 0.86, paint);
    for (let i = 0; i < 7; i++) S.box(0.12, 1.2, W * 0.985, T(-h + 0.9 + i * (L - 1.8) / 6, lift + 1.65, 0), paint);
    S.box(L * 0.9, 0.22, W * 0.99, T(0, lift + 0.62, 0), C.white);
  } else {
    const nose = kind === 'van' ? 0.7 : 1.05, tail = kind === 'hatch' ? 0.25 : kind === 'pickup' ? 1.9 : van ? 0.15 : 0.85;
    const hb = van ? 1.0 : 0.62, hc = van ? 0.85 : 0.56;
    S.prism([[-h, lift + 0.05], [h, lift + 0.05], [h, lift + hb * 0.7], [h - 0.3, lift + hb], [-h + 0.15, lift + hb + 0.04], [-h, lift + hb * 0.75]], W, W * 0.96, paint);
    const c0 = -h + tail, c1 = h - nose;
    S.prism([[c0, lift + hb], [c1, lift + hb], [c1 - (van ? 0.35 : 0.62), lift + hb + hc], [c0 + (kind === 'pickup' ? 0.1 : kind === 'hatch' ? 0.35 : 0.5), lift + hb + hc]], W * 0.9, W * 0.76, C.glass, 2);
    S.box(c1 - c0 - (van ? 0.45 : 1.0), 0.07, W * 0.77, T((c0 + c1) / 2 - (van ? 0.0 : 0.05), lift + hb + hc + 0.03, 0), paint);
    S.box(0.1, hc, W * 0.84, T((c0 + c1) / 2 - 0.05, lift + hb + hc / 2, 0), paint);                                  // the pillar between the doors
    if (kind === 'pickup') { S.box(tail - 0.1, 0.45, 0.08, T(-h + tail / 2, lift + hb + 0.2, W / 2 - 0.06), paint); S.box(tail - 0.1, 0.45, 0.08, T(-h + tail / 2, lift + hb + 0.2, -W / 2 + 0.06), paint); S.box(0.08, 0.45, W - 0.1, T(-h + 0.04, lift + hb + 0.2, 0), paint); }
    if (kind === 'taxi') S.box(0.5, 0.18, 0.22, T((c0 + c1) / 2, lift + hb + hc + 0.16, 0), C.white);
    if (R() < 0.3) S.box(0.06, hb * 0.95, 1.0, T(c1 - 0.9, lift + hb * 0.55, W / 2 + 0.42, 0.9), paint);       // a door left open
  }
  S.box(0.14, 0.2, W * 0.98, T(h + 0.02, lift + 0.22, 0), C.dark, 1); S.box(0.14, 0.2, W * 0.98, T(-h - 0.02, lift + 0.22, 0), C.dark, 1);
  for (const s of [-1, 1]) { S.box(0.06, 0.14, 0.3, T(h + 0.03, lift + (bus ? 0.7 : 0.48), s * W * 0.36), C.lens, 5); S.box(0.06, 0.12, 0.28, T(-h - 0.03, lift + (bus ? 0.7 : 0.5), s * W * 0.36), C.red, 5); }
  const wx = bus ? h - 2.0 : h - 0.82;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    S.push(T(sx * wx, r * flat, sz * (W / 2 - 0.1), 0, 0, Math.PI / 2));
    S.push(new THREE.Matrix4().makeScale(1, 1, flat));
    S.cyl(r, r, 0.24, 12, null, C.tyre, 3); S.cyl(r * 0.55, r * 0.55, 0.26, 8, null, C.steel, 1);
    S.pop(); S.pop();
  }
}

function lampPost(S, R, lean = 0, dead = false) {
  S.box(0.3, 0.36, 0.3, T(0, 0.18, 0), C.dark, 1);
  S.cyl(0.1, 0.07, 7.4, 8, T(0, 3.95, 0), C.steel, 1);
  for (let i = 0; i < 4; i++) { const a = 0.25 + i * 0.32; S.box(0.62, 0.09, 0.09, T(0.28 + Math.sin(a) * i * 0.5, 7.65 + (1 - Math.cos(a)) * 0.9 * (i ? 1 : 0) + i * 0.1 - i * i * 0.05, 0, 0, 0.5 - i * 0.22), C.steel, 1); }
  if (!dead) { S.box(0.8, 0.14, 0.32, T(2.0, 7.86, 0, 0, -0.12), C.dark, 1); S.box(0.6, 0.05, 0.24, T(2.0, 7.77, 0, 0, -0.12), C.lens, 5); }
}

function trafficLight(S, R, broken = false) {
  S.box(0.4, 0.45, 0.4, T(0, 0.22, 0), C.dark, 1);
  S.cyl(0.11, 0.09, 6.0, 8, T(0, 3.2, 0), C.steel, 1);
  const head = (m) => { S.push(m); S.box(0.34, 1.05, 0.3, null, C.dark, 0); [C.red, C.amber, C.green].forEach((c, i) => { S.cyl(0.11, 0.11, 0.05, 10, T(0, 0.33 - i * 0.33, 0.17, 0, 0, Math.PI / 2), c.clone().multiplyScalar(0.55), 5); S.box(0.26, 0.04, 0.16, T(0, 0.46 - i * 0.33, 0.22), C.dark, 0); }); S.pop(); };
  head(T(0.25, 3.4, 0));
  if (!broken) { S.box(5.2, 0.1, 0.1, T(2.6, 6.0, 0), C.steel, 1); head(T(4.9, 5.4, 0)); S.box(0.04, 0.3, 0.04, T(4.9, 5.95, 0), C.steel, 1); }
  else { S.box(2.6, 0.1, 0.1, T(1.2, 5.2, 0, 0, -0.75), C.steel, 1); head(T(2.3, 3.7, 0.1, 0.4, -0.9)); }
}

/** A cable hung between two points, sagging, with old flags or nothing on it. */
function cable(S, R, a, b, sag, flags) {
  const N = 14, pts = [];
  for (let i = 0; i <= N; i++) { const u = i / N; pts.push(a.clone().lerp(b, u).add(new THREE.Vector3(0, -sag * 4 * u * (1 - u), 0))); }
  for (let i = 0; i < N; i++) {
    const p = pts[i], q = pts[i + 1], mid = p.clone().add(q).multiplyScalar(0.5), d = q.clone().sub(p), len = d.length();
    const m = new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1));
    S.box(len, 0.035, 0.035, m, C.dark, 4);
    if (flags && R() < 0.8) {
      const fc = col(R.pick(['#b5443a', '#d2a43a', '#3f7f86', '#e9e2d0', '#4e6fa8'])).multiplyScalar(0.8), w = 0.26, hgt = 0.42 * R.range(0.6, 1);
      const o = mid.clone();
      const side = new THREE.Vector3(d.x, 0, d.z).normalize();
      S.tri(o.clone().addScaledVector(side, -w), o.clone().addScaledVector(side, w), o.clone().add(new THREE.Vector3(R.range(-0.06, 0.06), -hgt, R.range(-0.06, 0.06))), fc, 4);
      S.tri(o.clone().addScaledVector(side, w), o.clone().addScaledVector(side, -w), o.clone().add(new THREE.Vector3(R.range(-0.06, 0.06), -hgt, R.range(-0.06, 0.06))), fc, 4);
    }
  }
}

function small(S, R, what) {
  if (what === 'hydrant') { S.cyl(0.16, 0.14, 0.6, 8, T(0, 0.3, 0), C.red); S.cyl(0.1, 0.02, 0.16, 8, T(0, 0.68, 0), C.red); S.cyl(0.06, 0.06, 0.44, 6, T(0, 0.42, 0, 0, Math.PI / 2), C.red); }
  else if (what === 'bin') { S.cyl(0.3, 0.34, 0.9, 10, T(0, 0.45, 0), col('#3d5a4a')); S.cyl(0.36, 0.36, 0.06, 10, T(0, 0.92, 0), C.dark, 1); }
  else if (what === 'bench') { for (const z of [-0.18, 0, 0.18]) S.box(1.7, 0.05, 0.14, T(0, 0.46, z), C.wood, 4); for (const y of [0.7, 0.9]) S.box(1.7, 0.12, 0.04, T(0, y, -0.3), C.wood, 4); for (const x of [-0.7, 0.7]) S.box(0.07, 0.9, 0.5, T(x, 0.45, -0.05), C.dark, 1); }
  else if (what === 'stop') { S.cyl(0.04, 0.04, 2.6, 6, T(0, 1.3, 0), C.steel, 1); S.cyl(0.36, 0.36, 0.03, 8, T(0, 2.45, 0.03, Math.PI / 8, 0, Math.PI / 2), C.red); }
  else if (what === 'sign') { S.cyl(0.04, 0.04, 3.2, 6, T(0, 1.6, 0), C.steel, 1); S.box(0.95, 0.2, 0.03, T(0.4, 3.0, 0), C.green); S.box(0.03, 0.2, 0.95, T(0, 2.75, 0.4), C.green); }
  else if (what === 'cone') { S.cyl(0.2, 0.03, 0.55, 8, T(0, 0.3, 0), col('#d2652a'), 4); S.box(0.42, 0.04, 0.42, T(0, 0.02, 0), col('#d2652a'), 4); }
  else if (what === 'drum') { S.cyl(0.3, 0.3, 0.88, 10, T(0, 0.44, 0), col(R.pick(['#3f6f96', '#9c2f27', '#7c8a5c'])), 1); }
  else if (what === 'box') { S.box(0.55, 1.1, 0.5, T(0, 0.55, 0), col(R.pick(['#3f5f96', '#b5443a', '#d2a43a']))); S.box(0.5, 0.3, 0.04, T(0, 0.8, 0.26), C.glass, 2); }
  else if (what === 'barrier') { S.box(1.8, 0.22, 0.05, T(0, 0.85, 0), C.white, 4); for (let i = -2; i <= 2; i += 2) S.box(0.3, 0.225, 0.055, T(i * 0.36, 0.85, 0, 0, 0.5), C.red, 4); for (const x of [-0.75, 0.75]) { S.box(0.05, 0.95, 0.05, T(x, 0.47, 0.18, 0, 0, 0.35), C.steel, 1); S.box(0.05, 0.95, 0.05, T(x, 0.47, -0.18, 0, 0, -0.35), C.steel, 1); } }
  else if (what === 'shelter') {
    for (const [x, z] of [[-1.6, -0.6], [1.6, -0.6], [-1.6, 0.6], [1.6, 0.6]]) S.box(0.07, 2.4, 0.07, T(x, 1.2, z), C.steel, 1);
    S.box(3.6, 0.08, 1.6, T(0, 2.44, 0, 0, 0, 0.05), col('#4e6fa8')); S.box(3.2, 1.5, 0.03, T(0, 1.35, -0.6), C.glass, 2);
    for (const z of [-0.3, -0.12]) S.box(2.4, 0.05, 0.14, T(0, 0.5, z), C.wood, 4);
  } else if (what === 'rubble') {
    for (let i = 0; i < 9; i++) { const s = R.range(0.25, 1.0); S.box(s * R.range(0.8, 1.8), s * R.range(0.25, 0.6), s * R.range(0.6, 1.3), T(R.range(-1.7, 1.7), s * 0.2 + R.range(0, 0.25), R.range(-1.3, 1.3), R() * 6, R.range(-0.5, 0.5), R.range(-0.4, 0.4)), col(R.pick(['#8c8880', '#7a756e', '#9c958a', '#a39a8c'])), 4); }
    for (let i = 0; i < 3; i++) S.cyl(0.02, 0.02, R.range(0.8, 1.6), 4, T(R.range(-1, 1), 0.5, R.range(-0.8, 0.8), R() * 6, R.range(-1.1, 1.1)), C.dark, 1);
  } else if (what === 'tyres') { for (let i = 0; i < 3; i++) S.cyl(0.36, 0.36, 0.22, 12, T(R.range(-0.05, 0.05), 0.11 + i * 0.22, R.range(-0.05, 0.05)), C.tyre, 3); }
}

export function buildProps(film) {
  const R = rng(31), S = new Solid();
  const place = (x, z, ry, fn, y = 0, rz = 0) => { S.begin(R(), y); S.push(T(x, y, z, ry, rz)); fn(); S.pop(); };
  const kinds = ['sedan', 'sedan', 'hatch', 'van', 'pickup', 'taxi', 'sedan', 'hatch'];
  const paint = () => col(R.pick(PAINT)).multiplyScalar(R.range(0.75, 1.0));
  // ---- cars: left where they stopped. Chosen by hand along the east street (the first shot drives down it), scattered elsewhere.
  const cars = [[55.5, 5.4, 3.1, 'sedan', '#3f7f86'], [46, -5.5, 0.05, 'van', '#e9e2d0'], [38.5, 1.6, 2.5, 'taxi', '#d2a43a'], [30, -5.3, 0.0, 'hatch', '#b5443a'], [21, 5.5, 3.2, 'pickup', '#4e6fa8'],
    [24, -2.6, 0.22, 'bus', '#c96f3c'], [12.5, 2.9, 2.2, 'sedan', '#8d8f96'], [-3.5, -2.4, 1.2, 'hatch', '#7c8a5c'], [3.2, -14, 1.57, 'sedan', '#b5443a'], [-2.8, 22, 4.6, 'van', '#3b4a5c'],
    [-24, 5.4, 3.14, 'sedan', '#d2a43a'], [-38, -5.4, 0.1, 'pickup', '#b9c7c2'], [-52, 2.0, 2.8, 'taxi', '#d2a43a'], [5.4, 34, 1.5, 'hatch', '#3f7f86'], [-5.5, -30, 4.75, 'sedan', '#e9e2d0'], [2.2, -48, 1.3, 'van', '#b5443a']];
  for (const [x, z, ry, k, c] of cars) place(x, z, ry, () => car(S, R, k, col(c).multiplyScalar(0.9)), 0, R.range(-0.03, 0.03));
  for (let i = 0; i < 70; i++) {
    const along = R.range(-330, 330), street = R.int(-4, 4) * 70, side = R.sign() * R.range(4.9, 5.6), ew = R() < 0.5, lane = R() < 0.25;
    const x = ew ? along : street + (lane ? R.range(-3, 3) : side), z = ew ? street + (lane ? R.range(-3, 3) : side) : along;
    if (Math.abs(x) < 70 && Math.abs(z) < 70) continue;
    if (Math.abs(((along % 70) + 70) % 70 - 35) > 24) continue;                                  // not in the middle of a junction
    place(x, z, (ew ? 0 : Math.PI / 2) + (lane ? R.range(-1, 1) : R.range(-0.06, 0.06)) + (R() < 0.5 ? Math.PI : 0), () => car(S, R, R.pick(kinds), paint()));
  }
  // ---- lamp posts down every street, some leaning, a few fallen
  for (let s = -4; s <= 4; s++) for (let a = -332.5; a <= 332.5; a += 35) for (const side of [-1, 1]) for (const ew of [0, 1]) {
    if (Math.abs(((a % 70) + 70) % 70 - 35) > 22) continue;
    const x = ew ? a : s * 70 + side * 7.75, z = ew ? s * 70 + side * 7.75 : a;
    if (Math.hypot(x - LAMP.x, z - LAMP.z) < 12) continue;
    const ry = ew ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : (side > 0 ? Math.PI : 0);
    const r = R(), fallen = r < 0.05;
    place(x, z, ry + (fallen ? R.range(-0.6, 0.6) : 0), () => lampPost(S, R, 0, r > 0.8), 0.15, fallen ? -1.5 : R.range(-0.05, 0.05) + (r < 0.16 ? R.range(0.08, 0.2) : 0));
  }
  // ---- the junctions nearest the tree: traffic lights, signs, bits and pieces
  for (const [jx, jz] of [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70]]) {
    place(jx + 8.2, jz - 8.2, Math.PI, () => trafficLight(S, R, jx === 0 && jz === 0), 0.15);
    place(jx - 8.2 + (jx || jz ? 0 : 0.3), jz + 8.6 + (jx || jz ? 0 : 5.2), 0, () => trafficLight(S, R, false), 0.15);      // (not on top of where the seed lands)
    place(jx + 8.4, jz + 8.4 + (jx || jz ? 0 : 4.8), Math.PI / 2, () => trafficLight(S, R, R() < 0.3), 0.15);                     // (out of the way of the sun that finds the seed)
    place(jx - 8.4, jz - 8.4, -Math.PI / 2, () => trafficLight(S, R, R() < 0.3), 0.15);
  }
  const bits = [[9.2, 9.6, 0.3, 'hydrant'], [-8.3, -8.9, 0, 'bin'], [14, 9.4, 3.14, 'bench'], [9.0, -9.3, 0.8, 'stop'], [-9.4, 12.5, 0, 'sign'], [41, -9.2, 3.14, 'shelter'], [35, 3.5, 0.4, 'barrier'], [33.5, 4.6, 0, 'cone'],
    [36.2, 2.0, 1, 'cone'], [31.8, 2.8, 2, 'cone'], [48.5, 8.6, 0, 'box'], [52, -9.0, 0, 'bin'], [18, -9.2, 0, 'tyres'], [28.5, 9.3, 0, 'drum'], [29.3, 9.6, 0, 'drum'], [58, -8.4, 0, 'rubble'], [16, 10.2, 0, 'rubble'],
    [-14.5, -9.6, 0, 'rubble'], [44, 9.0, 1.57, 'bench'], [61, 8.8, 0, 'hydrant'], [-20, 9.3, 0, 'bin'], [10.5, -20, 1.2, 'barrier'], [-9.5, -22, 0, 'drum']];
  for (const [x, z, ry, what] of bits) place(x, z, ry, () => small(S, R, what), Math.abs(x) > 7 || Math.abs(z) > 7 ? (Math.abs(x) < 7.2 || Math.abs(z) < 7.2 ? 0 : 0.15) : 0, what === 'cone' && R() < 0.5 ? 1.45 : 0);
  for (let i = 0; i < 160; i++) {
    const along = R.range(-300, 300), street = R.int(-4, 4) * 70, side = R.sign() * R.range(8.2, 10.4), ew = R() < 0.5;
    const x = ew ? along : street + side, z = ew ? street + side : along;
    if (Math.abs(((along % 70) + 70) % 70 - 35) > 23 || (Math.abs(x) < 64 && Math.abs(z) < 64)) continue;
    place(x, z, R() * 6.28, () => small(S, R, R.pick(['bin', 'bench', 'hydrant', 'sign', 'rubble', 'drum', 'box', 'tyres', 'stop'])), 0.15);
  }
  // ---- grit on the paving where the seed lands
  for (let i = 0; i < 40; i++) {
    const a = R() * 6.283, d = 0.1 + R() * R() * 2.6, s = R.range(0.003, 0.011);
    place(TREE.x + Math.cos(a) * d, TREE.z + Math.sin(a) * d, R() * 6, () => S.geom(new THREE.IcosahedronGeometry(s, 1), new THREE.Matrix4().makeScale(1, 0.6, 1.3), col(R.pick(['#a8a39a', '#8f8a83', '#b5ac9f', '#7d7873'])), 4), 0.15 + s * 0.25);
  }
  // ---- cables across the streets, some still carrying flags from the last street party
  S.begin(R(), 0);
  const spans = [[[57, 9.5, 11.2], [52, 11.5, -11.2], 1.4, true], [[40, 12.5, 11.2], [44, 10.0, -11.2], 1.7, true], [[27, 8.5, 11.2], [22, 13.0, -11.2], 1.2, false], [[11.3, 10, 16], [-11.3, 12, 20], 1.6, true],
    [[11.2, 14, -15], [-11.2, 11, -22], 1.5, false], [[-22, 11, 11.2], [-27, 9, -11.2], 1.3, true], [[64, 15, 11.2], [69, 12, -11.2], 1.6, false], [[-11.2, 9, 30], [11.2, 12.5, 33], 1.4, false]];
  for (const [a, b, sag, flags] of spans) cable(S, R, new THREE.Vector3(...a), new THREE.Vector3(...b), sag, flags);
  const mat = makeMat({ vs: VS, fs: FS, uniforms: { uSink: { value: 1 } }, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(S.build(), mat);
  mesh.userData.cast = true;
  film.scene.add(mesh);
  // ---- the lamp post beside the seed: it leans as the trunk pushes it, and ends up in the bark
  const H = new Solid(); H.begin(0.37, 0); lampPost(H, R, 0, true);
  const hero = new THREE.Mesh(H.build(), makeMat({ vs: VS, fs: FS, uniforms: { uSink: { value: 0 } }, side: THREE.DoubleSide }));
  hero.userData.cast = true;
  hero.position.copy(LAMP); hero.rotation.order = 'YZX'; hero.rotation.y = -Math.PI / 4;
  film.scene.add(hero);
  return { mesh, hero, update(t, film) { /* the lean is set by the tree module */ } };
}