// What grows back: weeds in the cracks, grass, flowers, bushes and, over the centuries, a forest.
// Every plant is one copy of a few shared shapes; each copy knows the year it starts in, and the shaders grow it.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeMat } from './look.js';
import { rng } from './util.js';
import { TREE } from './city.js';
import * as ST from './story.js';

/** A lumpy ball: the outside of a handful of overlapping spheres, as one smooth mesh about 1 in radius. */
export function puff(detail, seed, lumps = 9, spread = 0.62) {
  const R = rng(seed), balls = [{ c: new THREE.Vector3(), r: 0.72 }];
  for (let i = 0; i < lumps; i++) {
    const d = new THREE.Vector3(R.range(-1, 1), R.range(-0.5, 1), R.range(-1, 1)).normalize();
    balls.push({ c: d.multiplyScalar(spread * R.range(0.75, 1.1)), r: R.range(0.3, 0.52) });
  }
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize();
    let rho = 0.2;
    for (const b of balls) { const dc = v.dot(b.c), disc = b.r * b.r - b.c.lengthSq() + dc * dc; if (disc > 0) rho = Math.max(rho, dc + Math.sqrt(disc)); }
    P.setXYZ(i, v.x * rho, v.y * rho, v.z * rho);
  }
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ crowns, bushes and trunks
const FOL_VS = /* glsl */`
attribute vec3 aBase; attribute vec4 aOff; attribute vec4 aShape; attribute vec4 aLife; attribute vec4 aRnd;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec4 vRnd; varying vec3 vKind;
uniform float uNear; uniform vec2 uNearAt;
void main(){
  float age = uYear - aLife.x;
  float g = clamp(age / aLife.y, 0., 1.); g = g * g * (3. - 2. * g);
  if (uNear > 0.) g *= smoothstep(uNear, uNear + 2.5, length(aBase.xz - uNearAt));          // no other tree stands right by the camera while it is up in the maple
  float kind = aLife.z;
  vec3 l = position * aShape.xyz * aOff.w, nl = normal / aShape.xyz;
  float cr = cos(aShape.w), sr = sin(aShape.w); mat2 Rm = mat2(cr, sr, -sr, cr);
  l.xz = Rm * l.xz; nl.xz = Rm * nl.xz;
  vec3 rel = (aOff.xyz + l) * g;
  float ph = aRnd.x * 6.28;
  float sw = uWind * (.6 + .5 * sin(uTime * 1.7 + aBase.x * .13 + ph) + .25 * sin(uTime * 3.1 + aBase.z * .21 + ph * 2.));
  rel += uWindDir * rel.y * .05 * sw;
  if (kind != 3.) rel += vec3(sin(uTime * 4.3 + ph + position.y * 3.), 0., cos(uTime * 3.7 + ph + position.x * 3.)) * .035 * uWind * aOff.w;
  vec3 w = aBase + rel;
  vW = w; vN = normalize(nl); vL = position + aRnd.xyz * 20.; vRnd = aRnd; vKind = vec3(kind, .05 + fract(aLife.w * .618) * .22, position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`;
const FOL_FS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec4 vRnd; varying vec3 vKind;
void main(){
  vec3 n = normalize(vN);
  float kind = floor(vKind.x + .5);
  #ifndef DEPTH
  if (kind != 3. && dot(n, normalize(cameraPosition - vW)) < .36 * smoothstep(.3, .72, vnoise3(vL * 6.5))) discard;      // a leafy outline
  #endif
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  GB(n, vKind.y + (kind == 3. ? .31 : 0.))
  vec3 alb, nn = n; float ao = 1., thin = 0.;
  if (kind == 3.) {
    alb = mix(vec3(.17, .12, .09), vec3(.30, .22, .15), vRnd.z) * (.75 + .5 * vnoise3(vec3(vL.x * 9., vL.y * 2.5, vL.z * 9.)));
    float moss = sat((fbm3(vW * .9) + sat(uGreen) * .5 - .78) * 6.);
    alb = mix(alb, vec3(.07, .17, .04), moss);
    ao = mix(.6, 1., smoothstep(0., .25, vKind.z));
  } else {
    float ph = fract(uSeason - .2);
    vec3 summer = mix(vec3(.045, .195, .040), vec3(.105, .285, .060), vRnd.z);
    summer = mix(summer, vec3(.070, .250, .130), step(.78, vRnd.w));                     // a few blue-green ones
    summer = mix(summer, vec3(.200, .290, .050), step(vRnd.w, .09));                       // a few golden
    summer = mix(summer, vec3(.240, .085, .060), step(.09, vRnd.w) * step(vRnd.w, .15));   // a few bronze
    vec3 spring = summer * vec3(1.7, 1.5, .9) + vec3(.03, .07, 0.);
    vec3 au = vRnd.y < .35 ? vec3(.86, .56, .04) : vRnd.y < .7 ? vec3(.82, .30, .03) : vec3(.55, .13, .03);
    float turn = smoothstep(.40 + vRnd.x * .1, .53 + vRnd.x * .1, ph) * (kind == 2. ? 0. : 1.);
    if (kind == 4.) { au = mix(summer, vec3(.34, .17, .05), .7); }
    alb = mix(mix(spring, summer, smoothstep(.02, .2, ph)), au, turn);
    float bloom = step(.34, vRnd.w) * step(vRnd.w, .46) * (1. - smoothstep(.28, .42, ph)) * (kind < 1.5 ? 1. : 0.);                    // and some in blossom
    alb = mix(alb, vRnd.y < .55 ? vec3(.92, .55, .66) : vec3(.92, .90, .84), bloom * (.35 + .65 * smoothstep(.45, .6, vnoise3(vL * 9.))));
    if (kind == 2.) alb = mix(vec3(.030, .135, .075), vec3(.060, .200, .090), vRnd.z);    // conifers keep their green
    // painted in dabs: the light and the shade meet along clumps of leaves
    nn = normalize(n + (vec3(vnoise3(vL * 4.2 + 1.), vnoise3(vL * 4.2 + 5.), vnoise3(vL * 4.2 + 9.)) - .5) * 1.3);
    float dab = vnoise3(vL * 12.);
    alb *= 1. + .22 * smoothstep(.62, .68, dab) - .2 * smoothstep(.36, .3, dab);
    ao = mix(.5, 1., smoothstep(-.6, .45, vKind.z));
    thin = .35;
    alb *= mix(1., .7, uWet * .5);
  }
  vec3 c = shade(alb, nn, vW, 0., thin, ao);
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;

// ------------------------------------------------------------------ grass, weeds and flowers
const GRASS_VS = /* glsl */`
attribute vec3 aPos; attribute vec4 aS; attribute float aPart;
varying vec3 vW; varying float vH; varying vec4 vS; varying float vPart;
uniform float uFlower;
void main(){
  vec2 p = aPos.xz;
  float grow;
  if (aS.w < -.5) {                                    // it comes up where the ground has gone green
    float gn = fbm(p * .28 + 3.) * .62 + fbm(p * 1.9) * .38;
    float fresh = sat(uGreen * 5.);
    float near = (1. - smoothstep(4., 60., length(p - uTreePos.xz))) * .22 * fresh;
    grow = sat((gn + uGreen * 1.16 + near - 1.07) * 3.5);
  } else grow = smoothstep(aS.w, aS.w + 1.4, uYear);     // or in a year of its own
  float ph = fract(uSeason - .2);
  float s = aS.x * grow * (1. - .8 * uSnow);
  if (uFlower > .5) s *= smoothstep(.02, .12, ph) * (1. - smoothstep(.40, .5, ph));
  float cr = cos(aS.y), sr = sin(aS.y);
  vec3 l = position; l.xz = mat2(cr, sr, -sr, cr) * l.xz;
  float h = position.y;
  vec3 w = aPos + l * s;
  float sw = uWind * (.7 + .5 * sin(uTime * 2.3 + p.x * .9 + aS.z * 6.) + .3 * sin(uTime * 5.1 + p.y * 1.3));
  w += (uWindDir * sw * .6 + vec3(sin(uTime * 1.3 + aS.z * 20.), 0., cos(uTime * 1.1 + aS.z * 13.)) * .035) * h * h * s;
  vW = w; vH = h; vS = aS; vPart = aPart;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`;
const GRASS_FS = /* glsl */`
varying vec3 vW; varying float vH; varying vec4 vS; varying float vPart;
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = vec3(0., 1., 0.);
  GB(n, vPart > .5 ? .47 : .04)
  float ph = fract(uSeason - .2);
  vec3 alb;
  if (vPart < .5) {
    vec3 root = vec3(.030, .100, .028), tip = mix(vec3(.115, .285, .045), vec3(.240, .420, .080), vS.z);
    tip = mix(tip, vec3(.44, .36, .11), smoothstep(.46, .62, ph) * .65);
    alb = mix(root, tip, smoothstep(0., .9, vH));
  } else if (vPart < 1.5) {
    float k = floor(vS.z * 5.);
    alb = k < 1. ? vec3(.92, .90, .84) : k < 2. ? vec3(.95, .72, .08) : k < 3. ? vec3(.52, .30, .85) : k < 4. ? vec3(.93, .36, .50) : vec3(.86, .12, .08);
  } else alb = vec3(.80, .50, .04);
  alb *= mix(1., .7, uWet * .5);
  alb = mix(alb, SNOW, uSnow * .6 * smoothstep(.4, 1., vH));
  vec3 c = shade(alb, n, vW, 0., .4, mix(.5, 1., vH));
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;

/** One tuft: a handful of bent blades, 1 unit tall. */
function tuftShape(R, blades = 6) {
  const pos = [], part = [];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * 6.283 + R.range(-0.4, 0.4), out = R.range(0.02, 0.1), lean = R.range(0.1, 0.55), hgt = R.range(0.6, 1), w = R.range(0.035, 0.055);
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
    const at = (h, side, wk) => { const o = out + lean * h * h; pos.push(dx * o + sx * side * w * wk, h * hgt, dz * o + sz * side * w * wk); part.push(0); };
    const lv = [[0, 1], [0.38, 0.85], [0.72, 0.5]];
    for (let i = 0; i < 2; i++) { const [h0, w0] = lv[i], [h1, w1] = lv[i + 1]; at(h0, -1, w0); at(h0, 1, w0); at(h1, 1, w1); at(h0, -1, w0); at(h1, 1, w1); at(h1, -1, w1); }
    at(0.72, -1, 0.5); at(0.72, 1, 0.5); at(1, 0, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}
/** One flower: a stalk 1 unit tall and a head of five petals. */
function flowerShape() {
  const pos = [], part = [], w = 0.012;
  const tri = (a, b, c, p) => { pos.push(...a, ...b, ...c); part.push(p, p, p); };
  tri([-w, 0, 0], [w, 0, 0], [w * 0.6, 1, 0], 0); tri([-w, 0, 0], [w * 0.6, 1, 0], [-w * 0.6, 1, 0], 0);
  tri([0, 0, -w], [0, 0, w], [0, 1, w * 0.6], 0); tri([0, 0, -w], [0, 1, w * 0.6], [0, 1, -w * 0.6], 0);
  tri([-0.02, 0.45, 0], [0.11, 0.6, 0.02], [0.0, 0.5, 0.0], 0);                              // a leaf on the stalk
  const r = 0.13, c = [0, 1.0, 0];
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * 6.283, a1 = a0 + 0.52, a2 = a0 + 1.04, up = 0.035;
    const p = (a, k) => [Math.cos(a) * r * k, 1.0 + up * k, Math.sin(a) * r * k];
    tri(c, p(a0 + 0.1, 0.55), p(a1, 1), 1); tri(c, p(a1, 1), p(a2 - 0.1, 0.55), 1);
  }
  for (let i = 0; i < 6; i++) { const a0 = (i / 6) * 6.283, a1 = ((i + 1) / 6) * 6.283; tri([0, 1.03, 0], [Math.cos(a0) * 0.04, 1.015, Math.sin(a0) * 0.04], [Math.cos(a1) * 0.04, 1.015, Math.sin(a1) * 0.04], 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}

const streetDist = (x) => Math.abs((((x + 35) % 70) + 70) % 70 - 35);
const groundY = (x, z) => (Math.min(streetDist(x), streetDist(z)) < 7 ? 0 : 0.15);

export function buildVeg(film) {
  const R = rng(404), towers = film.city.towers;
  // ---- where the towers stand, so nothing grows through a wall
  const cellOf = (x, z) => `${Math.floor(x / 35)},${Math.floor(z / 35)}`, grid = new Map();
  for (const t of towers) for (const [x, z] of [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1]]) { const k = cellOf(x, z); if (!grid.has(k)) grid.set(k, new Set()); grid.get(k).add(t); }
  const built = (x, z, m = 0.5) => { const s = grid.get(cellOf(x, z)); if (!s) return false; for (const t of s) if (x > t.x0 - m && x < t.x1 + m && z > t.z0 - m && z < t.z1 + m) return true; return false; };
  // ---- where no tree may stand: under the maple, in the junction (where the camera stands in the forest), where the last key falls
  const cam = [TREE.x + 3.6, TREE.z - 19];                                       // where the camera stands in the forest shot
  const lane = (x, z) => { const ax = TREE.x - cam[0], az = TREE.z - cam[1], k = Math.min(1, Math.max(0, ((x - cam[0]) * ax + (z - cam[1]) * az) / (ax * ax + az * az))); return Math.hypot(x - cam[0] - ax * k, z - cam[1] - az * k); };
  const keepOut = (x, z) => Math.hypot(x - TREE.x, z - TREE.z) < 15.5 || (Math.abs(x) < 9 && Math.abs(z) < 9) || lane(x, z) < 5.2;

  const fol = [[], [], []], trunks = [];
  let id = 1;
  const blob = (tier, base, off, scale, shape, born, grow, kind, tid) => fol[tier].push({ base, off: [...off, scale], shape: [...shape, R() * 6.283], life: [born, grow, kind, tid], rnd: [R(), R(), R(), R()] });
  const tree = (x, z, born, size, tier, forceKind = -1) => {
    const y = groundY(x, z), k = forceKind >= 0 ? forceKind : (R() < 0.16 ? 2 : R() < 0.2 ? 1 : 0), tid = id++, grow = R.range(35, 80), base = [x, y - 0.1, z];
    const H = (k === 2 ? R.range(2.2, 3.6) : R.range(3.2, 6.5)) * size, cr = R.range(2.3, 3.7) * size, rnd = [R(), R(), R(), R()];
    const shared = [rnd[0], rnd[1], rnd[2], rnd[3]];
    const put = (off, scale, shape) => { blob(tier, base, off, scale, shape, born, grow, k, tid); const b = fol[tier][fol[tier].length - 1]; b.rnd = [R(), shared[1], shared[2] * 0.8 + R() * 0.2, shared[3]]; };
    if (tier < 2) trunks.push({ base, off: [0, 0, 0, 1], shape: [0.13 * size + 0.035 * H, H + cr * 0.6, 0.13 * size + 0.035 * H, R() * 6.283], life: [born, grow, 3, tid], rnd });
    if (k === 2) for (let i = 0; i < 4; i++) put([0, H + i * cr * 0.6, 0], cr * (1 - i * 0.23), [1, 0.66, 1]);
    else if (k === 1) { put([0, H + cr * 1.05, 0], cr, [0.7, 1.5, 0.7]); if (tier < 2) put([R.range(-0.4, 0.4) * cr, H + cr * 0.4, R.range(-0.4, 0.4) * cr], cr * 0.6, [1, 1, 1]); }
    else {
      put([0, H + cr * 0.55, 0], cr, [1, 0.84, 1]);
      const n = tier === 0 ? R.int(2, 4) : tier === 1 ? 1 : 0, a0 = R() * 6.283;
      for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283 + R.range(-0.4, 0.4), d = cr * R.range(0.55, 0.75); put([Math.cos(a) * d, H + cr * R.range(0.1, 0.85), Math.sin(a) * d], cr * R.range(0.5, 0.72), [1, 0.85, 1]); }
    }
  };
  // ---- the forest: nearest the maple first, then outwards, street by street
  for (let gx = -560; gx <= 560; gx += 6) for (let gz = -560; gz <= 560; gz += 6) {
    const d0 = Math.hypot(gx, gz);
    if (d0 > 560) continue;
    const tier = d0 < 150 ? 0 : d0 < 300 ? 1 : 2;
    if (tier === 1 && R() < 0.35) continue;
    if (tier === 2 && R() < 0.62) continue;
    if (tier === 0 && R() < 0.3) continue;
    const x = gx + R.range(-2.4, 2.4), z = gz + R.range(-2.4, 2.4);
    if (built(x, z, 1.2) || keepOut(x, z)) continue;
    const d = Math.hypot(x - TREE.x, z - TREE.z);
    const born = 62 + Math.min(d, 420) * (tier === 0 ? 2.1 : 1.05) + R() * 170;
    const under = d < 30 ? 0.55 + 0.3 * (d - 15.5) / 14.5 : 1;                 // in the maple's shade they stay small
    tree(x, z, born, R.range(0.75, 1.35) * under * (tier === 2 ? 1.25 : 1), tier);
  }
  // a few placed by hand: they frame the giant in the forest shot
  for (const [x, z, s, k] of [[-27.5, 5.5, 1.5, 0], [-12.5, -10.5, 1.4, 0], [9.5, -8.5, 1.5, 1], [12.5, 11.5, 1.3, 0], [-30, -9.2, 1.3, 2], [2.5, 14, 1.4, 0]]) tree(x, z, 95 + R() * 80, s, 0, k);
  // ---- bushes: along the walls first, then anywhere
  const bush = (x, z, born, s) => { if (built(x, z, 0.2) || Math.hypot(x - TREE.x, z - TREE.z) < 3.5 || lane(x, z) < 3.6 || Math.hypot(x - TREE.x - 2.8, z - TREE.z + 15.6) < 11) return; blob(0, [x, groundY(x, z) - 0.05, z], [0, s * 0.42, 0], s, [1, R.range(0.6, 0.82), 1], born, R.range(6, 22), 4, id++); };
  for (const t of towers) {
    if (t.dist > 140) continue;
    const n = Math.round((t.x1 - t.x0 + t.z1 - t.z0) / 5);
    for (let i = 0; i < n; i++) {
      if (R() < 0.45) continue;
      const side = R.int(0, 3), u = R(), o = R.range(0.5, 1.5);
      const x = side < 2 ? t.x0 + u * (t.x1 - t.x0) : side === 2 ? t.x0 - o : t.x1 + o, z = side < 2 ? (side === 0 ? t.z0 - o : t.z1 + o) : t.z0 + u * (t.z1 - t.z0);
      bush(x, z, 9 + R() * R() * 190 + t.dist * 0.25, R.range(0.55, 1.5));
    }
  }
  for (let i = 0; i < 900; i++) { const a = R() * 6.283, d = 6 + R() * 130; bush(TREE.x + Math.cos(a) * d, TREE.z + Math.sin(a) * d, 30 + d * 1.2 + R() * 260, R.range(0.5, 1.7)); }

  const instanced = (geo, list, mat, cast) => {
    list.sort((a, b) => a.life[0] - b.life[0]);
    const n = list.length, g = new THREE.InstancedBufferGeometry();
    g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal);
    const base = new Float32Array(n * 3), off = new Float32Array(n * 4), shape = new Float32Array(n * 4), life = new Float32Array(n * 4), rnd = new Float32Array(n * 4);
    list.forEach((o, i) => { base.set(o.base, i * 3); off.set(o.off, i * 4); shape.set(o.shape, i * 4); life.set(o.life, i * 4); rnd.set(o.rnd, i * 4); });
    for (const [name, arr, k] of [['aBase', base, 3], ['aOff', off, 4], ['aShape', shape, 4], ['aLife', life, 4], ['aRnd', rnd, 4]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, k));
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.userData.cast = cast;
    film.scene.add(mesh);
    return { mesh, births: list.map((o) => o.life[0]), n };
  };
  const near = { uNear: { value: 0 }, uNearAt: { value: new THREE.Vector2() } };
  const folMat = makeMat({ vs: FOL_VS, fs: FOL_FS, uniforms: near });
  const trunkGeo = new THREE.CylinderGeometry(0.42, 1, 1, 7, 2, true).translate(0, 0.5, 0);
  const sets = [instanced(puff(3, 5), fol[0], folMat, true), instanced(puff(2, 6, 7), fol[1], folMat, true), instanced(puff(1, 7, 5), fol[2], folMat, false), instanced(trunkGeo, trunks, folMat, true)];

  // ---- grass: thick round the maple, thinner further off
  const grassSets = [];
  const scatter = (geo, pts, flower, cast = false) => {
    const n = pts.length, g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', geo.attributes.position); g.setAttribute('aPart', geo.attributes.aPart);
    const pos = new Float32Array(n * 3), s = new Float32Array(n * 4);
    pts.forEach((o, i) => { pos.set(o.p, i * 3); s.set(o.s, i * 4); });
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4));
    g.instanceCount = n;
    const mesh = new THREE.Mesh(g, makeMat({ vs: GRASS_VS, fs: GRASS_FS, uniforms: { uFlower: { value: flower } }, side: THREE.DoubleSide, cast }));
    mesh.frustumCulled = false;
    film.scene.add(mesh); grassSets.push(mesh);
    return mesh;
  };
  const grass = [];
  const ring = (cx, cz, r0, r1, per, lo, hi) => {
    const step = 1 / Math.sqrt(per);
    for (let x = cx - r1; x <= cx + r1; x += step) for (let z = cz - r1; z <= cz + r1; z += step) {
      const px = x + R.range(-0.5, 0.5) * step, pz = z + R.range(-0.5, 0.5) * step, d = Math.hypot(px - cx, pz - cz);
      if (d < r0 || d > r1 || built(px, pz, 0.15)) continue;
      grass.push({ p: [px, groundY(px, pz), pz], s: [R.range(lo, hi), R() * 6.283, R(), -1] });
    }
  };
  ring(TREE.x, TREE.z, 0.25, 12, 46, 0.1, 0.3);
  ring(-3, 3, 0, 46, 11, 0.18, 0.42);
  ring(-3, 3, 46, 118, 1.5, 0.4, 0.8);
  scatter(tuftShape(rng(9)), grass, 0);
  // weeds that come up in their own year: along the crack the seed fell in, and in the joints of the paving round it
  const weeds = [], c45 = Math.SQRT1_2;
  for (let i = 0; i < 70; i++) {
    const hx = R.range(-2.1, 2.1), hy = -(0.045 * Math.sin(hx * 4.3) + 0.02 * Math.sin(hx * 13 + 1) + 0.012 * Math.sin(hx * 31)) + R.range(-0.012, 0.012);
    weeds.push({ p: [TREE.x + c45 * (hx - hy), 0.15, TREE.z + c45 * (hx + hy)], s: [R.range(0.035, 0.11) * (Math.abs(hx) < 0.3 ? 0.6 : 1), R() * 6.283, R(), (Math.abs(hx) < 0.35 ? 1.6 : 0.85) + R() * R() * 7] });
  }
  for (let i = 0; i < 1500; i++) {
    const a = R() * 6.283, d = 0.5 + R() * R() * 26; let x = TREE.x + Math.cos(a) * d, z = TREE.z + Math.sin(a) * d;
    if (R() < 0.5) x = Math.round(x / 1.5) * 1.5 + R.range(-0.012, 0.012); else z = Math.round(z / 1.5) * 1.5 + R.range(-0.012, 0.012);
    if (groundY(x, z) < 0.1 || built(x, z, 0.1)) continue;
    weeds.push({ p: [x, 0.15, z], s: [R.range(0.04, 0.16), R() * 6.283, R(), 1.2 + R() * 14 + d * 0.3] });
  }
  for (let i = 0; i < 500; i++) {                                                  // and along the kerbs
    const along = R.range(-60, 60), ew = R() < 0.5, side = R.sign() * (7.0 + R.range(-0.03, 0.03)), x = ew ? along : side, z = ew ? side : along;
    if (Math.abs(along) < 7) continue;
    weeds.push({ p: [x, 0.0, z], s: [R.range(0.06, 0.22), R() * 6.283, R(), 2 + R() * 30] });
  }
  scatter(tuftShape(rng(10), 5), weeds, 0);
  // flowers in the grass
  const flowers = [];
  for (let i = 0; i < 9000; i++) {
    const a = R() * 6.283, d = 1.5 + Math.sqrt(R()) * 62, x = TREE.x + 4 + Math.cos(a) * d, z = TREE.z - 4 + Math.sin(a) * d;
    if (built(x, z, 0.2)) continue;
    const patch = Math.sin(x * 0.31 + 1.3) * Math.cos(z * 0.27 + 0.4) + Math.sin(x * 0.11 - z * 0.13);                 // they grow in drifts of one colour
    flowers.push({ p: [x, groundY(x, z), z], s: [R.range(0.16, 0.42), R() * 6.283, Math.min(0.999, Math.max(0, (patch + 2) / 4 + R.range(-0.12, 0.12))), -1] });
  }
  scatter(flowerShape(), flowers, 1);
  console.log(`[film] plants: ${id} trees and bushes (${fol[0].length}+${fol[1].length}+${fol[2].length} crowns, ${trunks.length} trunks), ${grass.length} tufts, ${weeds.length} weeds, ${flowers.length} flowers`);
  return {
    update(t, film) {
      const y = ST.year(t);
      near.uNear.value = t >= 76 && t < 84 ? 9 : 0; near.uNearAt.value.set(film.shot.pos.x, film.shot.pos.z);
      for (const s of sets) {
        let lo = 0, hi = s.n;
        while (lo < hi) { const m = (lo + hi) >> 1; if (s.births[m] <= y) lo = m + 1; else hi = m; }
        s.mesh.geometry.instanceCount = lo; s.mesh.visible = lo > 0;
      }
      const any = y > 0.8;
      for (const m of grassSets) m.visible = any;
    },
  };
}