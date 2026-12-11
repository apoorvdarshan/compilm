// Weather and events: the two keys that fall, rain and its splashes, snow, lightning, leaves torn off by the storm,
// the tower that comes down in its own dust, and the motes that drift in the sun.
import * as THREE from 'three';
import { makeMat } from './look.js';
import { rng, col, inv, smooth, clamp } from './util.js';
import { TREE } from './city.js';
import { KEY1, KEY2, keyPos } from './paths.js';
import { puff } from './veg.js';
import { Solid, T, solidMesh } from './props.js';
import { leafShape, MAPLE_LOW } from './tree.js';
import * as ST from './story.js';

// ------------------------------------------------------------------ a maple key: a nutlet and its wing
const KEY_VS = /* glsl */`
attribute float aPart;
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv; varying float vPart;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vPart = aPart; gl_Position = projectionMatrix * viewMatrix * w; }
`;
const KEY_FS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vO; varying vec2 vUv; varying float vPart;
uniform float uDry;
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  GB(n, .93 + vPart * .03)
  vec3 alb; float thin = 0.;
  if (vPart < .5) alb = mix(vec3(.46, .30, .10), vec3(.30, .17, .07), fbm3(vO * 420.));
  else {
    float u = vUv.x, v = vUv.y;
    alb = mix(vec3(.56, .37, .15), vec3(.70, .56, .30), u);
    alb = mix(alb, vec3(.62, .27, .17), smoothstep(.4, 0., u) * .65);                   // a flush of pink by the nutlet
    float rib = smoothstep(.2, .07, v);
    float a = u * 12. - v * 3.4 + sin(v * 4.) * .4;
    float vein = (1. - smoothstep(.03, .1, abs(fract(a) - .5))) * smoothstep(.08, .25, v);
    alb = mix(alb, vec3(.30, .17, .07), max(rib * .85, vein * .55));
    thin = 1. - rib * .6;
  }
  alb = mix(alb, alb * vec3(.42, .34, .28), uDry);
  alb *= mix(1., .62, uWet);
  vec3 c = shade(alb, n, vW, .12 + uWet * .4, thin, 1.) + alb * uSkyCol * .8;
  c += alb * (uSkyCol * 2. + uSunCol * .15) * pow(1. - max(dot(n, normalize(cameraPosition - vW)), 0.), 2.5) * (1. - vPart);      // the nutlet catches the sky on its edge
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;
function samaraGeo() {
  const pos = [], nrm = [], uv = [], part = [];
  const ico = new THREE.IcosahedronGeometry(1, 2), P = ico.attributes.position, rx = 0.0078, ry = 0.0046, rz = 0.0056;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = new THREE.Vector3(x / rx, y / ry, z / rz).normalize();
    pos.push(x * rx, y * ry, z * rz); nrm.push(n.x, n.y, n.z); uv.push(0, 0); part.push(0);
  }
  // the wing: thick along its leading edge, widest two thirds out, a little cambered and twisted
  const N = 16, M = 6, wp = [], wuv = [], idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const u = i / N, v = j / M, x = 0.003 + 0.049 * u;
    let w = 0.0042 + 0.0058 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.8);
    if (u > 0.84) w *= Math.sqrt(Math.max(0, 1 - ((u - 0.84) / 0.16) ** 2));
    const zc = 0.001 + 0.0036 * u, z = zc + w * (-0.72 + 1.97 * v);
    wp.push(x, 0.0016 * Math.sin(Math.PI * u) - 0.05 * (z - zc) * u, z); wuv.push(u, v);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  let wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wuv, 2)); wg.setIndex(idx); wg.computeVertexNormals();
  wg = wg.toNonIndexed();
  for (let i = 0; i < wg.attributes.position.count; i++) {
    pos.push(wg.attributes.position.getX(i), wg.attributes.position.getY(i), wg.attributes.position.getZ(i));
    nrm.push(wg.attributes.normal.getX(i), wg.attributes.normal.getY(i), wg.attributes.normal.getZ(i)); uv.push(wg.attributes.uv.getX(i), wg.attributes.uv.getY(i)); part.push(1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  return g;
}
const qy = (a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), qz = (a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a), qx = (a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a);

// ------------------------------------------------------------------ rain, splashes, snow, motes: small things in a box that follows the camera
const WRAP = /* glsl */`
vec3 wrap(vec3 p, vec3 c, vec3 box){ return c + mod(p - c + box * .5, box) - box * .5; }
vec3 camRight(){ return vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); }
vec3 camUp(){ return vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); }
`;
const RAIN_VS = WRAP + /* glsl */`
attribute vec4 aSeed;
uniform vec3 uBox; uniform float uPx;
varying float vA; varying float vX;
void main(){
  float sp = 9.5 * (.8 + .4 * aSeed.w);
  vec3 vel = vec3(uWindDir.x * uWind * 8., -sp, uWindDir.z * uWind * 8.);
  vec3 p = wrap(aSeed.xyz * uBox + vel * uTime, cameraPosition + vec3(0., uBox.y * .3, 0.), uBox);
  vec3 dir = normalize(vel), toCam = cameraPosition - p; float dist = length(toCam);
  vec3 side = normalize(cross(dir, toCam));
  vec3 wp = p + dir * position.y * (.14 + .1 * aSeed.w) + side * position.x * max(.003, dist * uPx);
  vA = smoothstep(.12, .5, dist) * step(fract(aSeed.w * 7.13), uRain);
  vX = position.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}
`;
const RAIN_FS = /* glsl */`
varying float vA; varying float vX;
void main(){ gl_FragColor = vec4(uSkyCol * 1.5 + vec3(.22) + uFlash * .6, (1. - abs(vX) * 2.) * vA * .38); }
`;
const SPLASH_VS = WRAP + /* glsl */`
attribute vec4 aSeed;
uniform vec3 uBox;
varying vec2 vQ; varying float vPh;
float sd(float x){ return abs(mod(x + 35., 70.) - 35.); }
void main(){
  vec3 q = wrap(vec3(aSeed.x, 0., aSeed.y) * uBox, vec3(cameraPosition.x, 0., cameraPosition.z), vec3(uBox.x, 1., uBox.z));
  float life = fract(uTime * (2.2 + aSeed.w * 1.5) + aSeed.z) / .3;
  vec3 base = vec3(q.x, min(sd(q.x), sd(q.z)) < 7. ? 0. : .15, q.z);
  vec3 side = normalize(cross(vec3(0., 1., 0.), cameraPosition - base));
  float s = .011 + .014 * aSeed.w;
  vec3 wp = base + side * position.x * s * (1. + life) * 1.7 + vec3(0., 1., 0.) * (position.y + .5) * s * 1.4 * sin(min(life, 1.) * 3.14159);
  vQ = position.xy; vPh = life;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
  if (life > 1. || fract(aSeed.z * 13.7) > uRain) gl_Position = vec4(2., 2., 2., 1.);
}
`;
const SPLASH_FS = /* glsl */`
varying vec2 vQ; varying float vPh;
void main(){
  vec2 p = vec2(vQ.x * 2., vQ.y + .5);
  float a = 0.;
  for (int i = 0; i < 4; i++) { float x0 = (float(i) - 1.5) * .55 * p.y; a = max(a, (1. - smoothstep(.03, .13, abs(p.x - x0))) * smoothstep(1., .55, p.y)); }
  gl_FragColor = vec4(uSkyCol * 1.6 + vec3(.2), a * (1. - vPh) * .5);
}
`;
const SNOW_VS = WRAP + /* glsl */`
attribute vec4 aSeed;
uniform vec3 uBox; uniform float uPx, uFlakes;
varying vec2 vQ; varying float vA;
void main(){
  vec3 p = aSeed.xyz * uBox + vec3(sin(uTime * .9 + aSeed.w * 30.) * .25, -uTime * (1. + .6 * aSeed.w), cos(uTime * .7 + aSeed.w * 17.) * .25) + uWindDir * uTime * .5;
  p = wrap(p, cameraPosition + vec3(0., uBox.y * .25, 0.), uBox);
  float dist = length(cameraPosition - p), size = max(.006 + .006 * aSeed.w, dist * uPx * 1.2);
  vec3 wp = p + (camRight() * position.x + camUp() * position.y) * size * 2.;
  vQ = position.xy; vA = step(fract(aSeed.w * 5.3), uFlakes) * smoothstep(.08, .3, dist);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}
`;
const SNOW_FS = /* glsl */`
varying vec2 vQ; varying float vA;
void main(){ gl_FragColor = vec4((uSkyCol * .9 + uSunCol * .12 + vec3(.3)), smoothstep(.5, .25, length(vQ)) * vA * .95); }
`;
const MOTE_VS = WRAP + /* glsl */`
attribute vec4 aSeed;
uniform vec3 uBox, uCtr; uniform float uPx, uMotes, uFocus, uAp;
varying vec2 vQ; varying vec2 vB;
void main(){
  vec3 p = aSeed.xyz * uBox + vec3(sin(uTime * .31 + aSeed.w * 40.), sin(uTime * .23 + aSeed.w * 23.) * .6 + uTime * .03, cos(uTime * .27 + aSeed.w * 31.)) * .2;
  p = wrap(p, uCtr, uBox);
  float lit = 1.;
  vec3 s = (uShadowMatrix * vec4(p, 1.)).xyz;
  if (s.x > 0. && s.x < 1. && s.y > 0. && s.y < 1. && s.z < 1.) lit = step(s.z - uShadowZ, texture2D(uShadowMap, s.xy).r);
  else { vec3 s2 = (uShadowMatrix2 * vec4(p, 1.)).xyz; if (s2.x > 0. && s2.x < 1. && s2.y > 0. && s2.y < 1. && s2.z < 1.) lit = step(s2.z - uShadowZ2, texture2D(uShadowMap2, s2.xy).r); }
  float dist = length(cameraPosition - p), real = .0018 + .0026 * aSeed.w;
  float coc = .5 * uAp * abs(dist - uFocus) / max(uFocus, 1e-3);                  // out of focus, a mote is a disc of light
  float size = max(max(real, coc), dist * uPx * .8);
  vec3 wp = p + (camRight() * position.x + camUp() * position.y) * size * 2.;
  float tw = .5 + .5 * sin(uTime * (1.5 + 3. * aSeed.w) + aSeed.x * 50.);
  vQ = position.xy; vB = vec2(lit * tw * uMotes * smoothstep(.04, .2, dist) * min(1., 1.7 * real * real / (size * size)) * step(.02, p.y), step(real * 1.5, coc));
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}
`;
const MOTE_FS = /* glsl */`
varying vec2 vQ; varying vec2 vB;
void main(){ float d = length(vQ); gl_FragColor = vec4(uSunCol * 1.1 * mix(smoothstep(.5, .12, d), smoothstep(.5, .4, d) * (.75 + .5 * d), vB.y) * vB.x, 1.); }
`;
// ------------------------------------------------------------------ leaves in the storm
const FLY_VS = WRAP + /* glsl */`
attribute vec4 aSeed;
uniform vec3 uBox, uCtr; uniform float uCount;
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying float vId;
void main(){
  float sp = 6. + 10. * aSeed.w;
  vec3 vel = uWindDir * sp * (.35 + uWind) + vec3(0., -.5, 0.);
  vec3 p = aSeed.xyz * uBox + vel * uTime + vec3(0., sin(uTime * 2.1 + aSeed.x * 40.) * .7, cos(uTime * 1.7 + aSeed.y * 31.) * .8);
  p = wrap(p, uCtr, uBox);
  float a1 = uTime * (5. + 7. * aSeed.x) + aSeed.y * 30., a2 = uTime * (3. + 5. * aSeed.z) + aSeed.w * 20.;
  vec3 X = normalize(vec3(cos(a1), sin(a2) * .6, sin(a1))), Zt = normalize(vec3(sin(a2), cos(a2), .3)), Z = normalize(Zt - X * dot(Zt, X)), Y = cross(Z, X);
  float size = (.1 + .13 * aSeed.z) * step(aSeed.y, uCount);
  vec3 w = p + (X * uv.y + Y * uv.x) * size;
  vW = w; vN = Z; vId = .3 + aSeed.x * .3;
  vCol = aSeed.z < .4 ? vec3(.95, .62, .04) : aSeed.z < .75 ? vec3(.90, .32, .03) : vec3(.70, .09, .03);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`;
const FLY_FS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying float vId;
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  GB(n, vId)
  vec3 c = shade(vCol * mix(1., .7, uWet * .5), n, vW, .2, .85, 1.);
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;
// ------------------------------------------------------------------ birds, once there is a forest for them
const BIRD_VS = WRAP + /* glsl */`
attribute vec4 aSeed;
uniform vec3 uCtr; uniform float uBirds;
varying vec3 vW; varying float vId;
void main(){
  float turn = aSeed.w < .5 ? 1. : -1.;
  float r = 26. + 72. * aSeed.x, a = aSeed.z * 6.283 + uTime * (9. + 4. * aSeed.y) / r * turn;
  vec3 c = uCtr + vec3(cos(a) * r, 7. * sin(uTime * .3 + aSeed.w * 20.) + (aSeed.y - .5) * 28., sin(a) * r);
  vec3 fwd = vec3(-sin(a), 0., cos(a)) * turn, side = vec3(fwd.z, 0., -fwd.x);
  float beat = uTime * (7. + 3. * aSeed.x) + aSeed.z * 30., glide = smoothstep(.2, .6, sin(uTime * .7 + aSeed.z * 9.));      // they flap, then glide a while
  vec3 l = position;
  l.y += abs(position.x) * mix(sin(beat) * .6, .12, glide);
  vec3 w = c + (side * l.x + vec3(0., 1., 0.) * l.y + fwd * l.z) * (.5 + .3 * aSeed.y) * uBirds;
  vW = w; vId = .8 + aSeed.x * .1;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`;
const BIRD_FS = /* glsl */`
varying vec3 vW; varying float vId;
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  GB(vec3(0., 1., 0.), vId)
  vec3 c = shade(vec3(.07, .065, .08), vec3(0., 1., 0.), vW, 0., .3, 1.);
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;
// ------------------------------------------------------------------ lightning
const BOLT_VS = /* glsl */`
attribute vec3 aDir; attribute vec2 aSide;
void main(){
  vec3 side = normalize(cross(aDir, cameraPosition - position));
  gl_Position = projectionMatrix * viewMatrix * vec4(position + side * aSide.x * aSide.y, 1.);
}
`;
const BOLT_FS = /* glsl */`
uniform float uOn;
void main(){ gl_FragColor = vec4(vec3(3.2, 3.8, 6.) * uOn, 1.); }
`;
function boltGeo(R, a, b, width) {
  const pos = [], dir = [], side = [], idx = [];
  const strand = (p0, p1, w, depth) => {
    let pts = [p0, p1];
    for (let k = 0; k < depth; k++) {
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const m = pts[i].clone().add(pts[i + 1]).multiplyScalar(0.5), len = pts[i].distanceTo(pts[i + 1]);
        m.add(new THREE.Vector3(R.range(-1, 1), R.range(-0.3, 0.3), R.range(-1, 1)).multiplyScalar(len * 0.2));
        next.push(m, pts[i + 1]);
      }
      pts = next;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const d = pts[i + 1].clone().sub(pts[i]).normalize(), k = pos.length / 3;
      for (const [p, s] of [[pts[i], -1], [pts[i], 1], [pts[i + 1], -1], [pts[i + 1], 1]]) { pos.push(p.x, p.y, p.z); dir.push(d.x, d.y, d.z); side.push(s, w); }
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    return pts;
  };
  const main = strand(a, b, width, 6);
  for (let i = 0; i < 4; i++) {
    const p = main[Math.floor(R.range(0.2, 0.75) * main.length)], len = R.range(40, 120);
    strand(p, p.clone().add(new THREE.Vector3(R.range(-1, 1) * len, -len * R.range(0.5, 1.1), R.range(-1, 1) * len)), width * 0.45, 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2)); g.setIndex(idx);
  return g;
}
// ------------------------------------------------------------------ dust and falling masonry
const DUST_VS = /* glsl */`
attribute vec4 aP0; attribute vec4 aV; attribute vec4 aR;
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec2 vA;
void main(){
  float tau = uTime - aP0.w;
  vec3 c = aP0.xyz + aV.xyz * (1. - exp(-max(tau, 0.) * .9)) / .9 + vec3(0., max(tau, 0.) * aR.w, 0.);
  float r = tau < 0. ? 0. : aR.x + aR.y * (1. - exp(-tau * 1.0));
  float a = aR.z * 6.283 + tau * .25, ca = cos(a), sa = sin(a);
  vec3 l = position, nl = normal;
  l.xz = mat2(ca, sa, -sa, ca) * l.xz; nl.xz = mat2(ca, sa, -sa, ca) * nl.xz;
  c.y = max(c.y, r * .35);
  vec3 w = c + l * r;
  vW = w; vN = nl; vL = position + aR.z * 30.;
  vA = vec2(smoothstep(0., .2, tau) * (1. - smoothstep(aV.w * .55, aV.w, tau)), aR.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}
`;
const DUST_FS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying vec3 vL; varying vec2 vA;
void main(){
  if (hash21(gl_FragCoord.xy * .913 + uJitter * 7.31 + vA.y * 91.) > vA.x) discard;          // thinning out, a grain at a time
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = normalize(vN);
  GB(n, .55 + vA.y * .3)
  vec3 nn = normalize(n + (vec3(vnoise3(vL * 3.), vnoise3(vL * 3. + 5.), vnoise3(vL * 3. + 9.)) - .5) * .9);
  vec3 alb = mix(vec3(.50, .45, .41), vec3(.66, .60, .53), vnoise3(vL * 2.));
  vec3 c = shade(alb, nn, vW, 0., .25, mix(.55, 1., smoothstep(-.6, .5, n.y)));
  c = mix(c, vec3(dot(c, vec3(.3, .5, .2))) * vec3(.96, .98, 1.08), .6);                         // dust is grey whatever lights it
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;
const DEBRIS_VS = /* glsl */`
attribute vec4 aP0; attribute vec4 aV; attribute vec4 aAx;
varying vec3 vW; varying vec3 vN; varying float vS;
void main(){
  float tau = uTime - aP0.w;
  float hit = (aV.y + sqrt(aV.y * aV.y + 19.6 * max(aP0.y - aV.w * .4, 0.))) / 9.8;
  float tc = clamp(tau, 0., hit);
  vec3 c = aP0.xyz + aV.xyz * tc - vec3(0., 4.9 * tc * tc, 0.);
  float ang = tc * aAx.w; vec3 k = normalize(aAx.xyz);
  vec3 l = position * aV.w * mix(vec3(1., .6, .8), vec3(1.9, .22, 1.1), step(.6, fract(aAx.w * 3.7))) * step(0., tau);
  l = l * cos(ang) + cross(k, l) * sin(ang) + k * dot(k, l) * (1. - cos(ang));
  vec3 nl = normal; nl = nl * cos(ang) + cross(k, nl) * sin(ang) + k * dot(k, nl) * (1. - cos(ang));
  vW = c + l; vN = nl; vS = aAx.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}
`;
const DEBRIS_FS = /* glsl */`
varying vec3 vW; varying vec3 vN; varying float vS;
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = normalize(vN);
  GB(n, .6 + fract(vS * .37) * .2)
  vec3 c = shade(mix(vec3(.36, .34, .32), vec3(.52, .48, .43), fract(vS * 1.7)), n, vW, 0., 0., 1.);
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;

function cloud(n, R, quad = true) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) s[i] = R();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4));
  g.instanceCount = n;
  return g;
}

export function buildFx(film) {
  const R = rng(77), scene = film.scene, steps = [];
  const uPx = { value: 0.001 };
  const add = (mesh, cast = false) => { mesh.frustumCulled = false; mesh.userData.cast = cast; scene.add(mesh); return mesh; };
  const soft = (vs, fs, uniforms, blending = THREE.NormalBlending) => makeMat({ vs, fs, uniforms, transparent: true, depthWrite: false, cast: false, ink: false, blending, side: THREE.DoubleSide });

  // ---- the keys
  const keyGeo = samaraGeo(), KS = 1.25;
  const keyMesh = (dry) => { const u = { uDry: { value: dry } }; const m = add(new THREE.Mesh(keyGeo, makeMat({ vs: KEY_VS, fs: KEY_FS, uniforms: u, side: THREE.DoubleSide })), true); m.scale.setScalar(KS); m.userData.u = u; return m; };
  const key1 = keyMesh(0), key2 = keyMesh(0), hang = [];
  const spinQ = (yaw) => qy(yaw).multiply(qz(0.38)).multiply(qx(0.3));
  const rest1 = qy(0.75).multiply(qz(0.05)).multiply(qx(0.12)), restHang = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0.28, -0.93, 0.22).normalize());
  const pose = (m, K, t, from, to) => {
    const tt = clamp(t, K.t0, K.t1), u = inv(K.t0, K.t1, tt), settle = smooth(inv(0.93, 1.0, u));
    m.position.copy(keyPos(K, t));
    const q = spinQ(2 * Math.PI * K.spin * (tt - K.t0) * (1 - 0.5 * settle));
    if (from) q.copy(from.clone().slerp(q, smooth(inv(K.t0, K.t0 + 0.45, t))));
    if (to) q.slerp(to, settle);
    m.quaternion.copy(q);
  };
  // the last key hangs from a twig at the edge of the crown, among others, until it lets go
  const want = KEY2.start.clone(), G = ST.giant(80), world = (s) => TREE.clone().addScaledVector(s.p, G);
  const twigs = film.tree.sites.filter((s) => !s.special && s.death > 2000 && s.birth < 900).map((s) => ({ s, w: world(s) })).filter((o) => o.w.distanceTo(want) < 5).sort((a, b) => a.w.distanceTo(want) - b.w.distanceTo(want));
  if (twigs.length) {
    // of the twigs near there, the one with the clearest view from where the camera will be
    const camOff = new THREE.Vector3(0.66, -0.24, -0.2);
    let best = twigs[0], bestN = 1e9;
    for (const o of twigs.slice(0, 400)) {
      const c = o.w.clone().add(camOff); let n = 0;
      for (const q of twigs) { const d = q.w.clone().sub(o.w), along = d.dot(camOff) / camOff.lengthSq(); if (along > -0.6 && along < 1.4 && d.addScaledVector(camOff, -along).length() < 0.8) n++; }
      n += o.w.distanceTo(want) * 0.6;
      if (n < bestN) { bestN = n; best = o; }
    }
    const drop = KEY2.end.clone().sub(KEY2.start);
    KEY2.start.copy(best.w).add(new THREE.Vector3(0, -0.06, 0)); KEY2.end.copy(KEY2.start).add(drop);
    for (const o of twigs) { if (hang.length >= 9) break; if (o === best || o.w.distanceTo(best.w) < 0.3 || hang.some((h) => h.position.distanceTo(o.w) < 0.3)) continue;
      const m = keyMesh(0); m.position.copy(o.w).add(new THREE.Vector3(0, -0.06, 0)); m.quaternion.copy(qy(R() * 6.283).multiply(restHang)); hang.push(m); }
  }
  steps.push((t) => {
    const y = ST.year(t);
    key1.visible = t >= 6.9 && y < 0.62;
    if (key1.visible) { pose(key1, KEY1, t, null, rest1); const wither = smooth(inv(0.2, 0.6, y)); key1.userData.u.uDry.value = wither; key1.scale.setScalar(KS * (1 - 0.75 * wither)); key1.position.y -= 0.006 * wither; }
    key2.visible = t >= 76;
    if (key2.visible) pose(key2, KEY2, t, restHang, null);
    for (const m of hang) m.visible = t >= 76;
  });

  // ---- rain and its splashes
  const rainBox = { value: new THREE.Vector3(34, 20, 34) };
  const rain = add(new THREE.Mesh(cloud(16000, R), soft(RAIN_VS, RAIN_FS, { uBox: rainBox, uPx })));
  const splash = add(new THREE.Mesh(cloud(5000, R), soft(SPLASH_VS, SPLASH_FS, { uBox: { value: new THREE.Vector3(22, 1, 22) } })));
  // ---- snow
  const uFlakes = { value: 0 };
  const snow = add(new THREE.Mesh(cloud(9000, R), soft(SNOW_VS, SNOW_FS, { uBox: { value: new THREE.Vector3(26, 16, 26) }, uPx, uFlakes })));
  // ---- motes in the sun
  const uMotes = { value: 0 }, moteBox = { value: new THREE.Vector3(10, 6, 10) }, moteCtr = { value: new THREE.Vector3() }, uFocus = { value: 10 }, uAp = { value: 0.003 };
  const motes = add(new THREE.Mesh(cloud(2600, R), soft(MOTE_VS, MOTE_FS, { uBox: moteBox, uCtr: moteCtr, uPx, uMotes, uFocus, uAp }, THREE.AdditiveBlending)));
  const MOTE_BOX = { S2_fall: 3, S3_sprout: 2.4, S4_seasons: 5, S5_growth: 12, S9_forest: 15, S10_key: 4 };
  // ---- leaves in the storm
  const flyG = new THREE.InstancedBufferGeometry(), lf = leafShape(MAPLE_LOW, false), fs = new Float32Array(700 * 4);
  for (let i = 0; i < fs.length; i++) fs[i] = R();
  flyG.setAttribute('position', lf.attributes.position); flyG.setAttribute('uv', lf.attributes.uv); flyG.setAttribute('aSeed', new THREE.InstancedBufferAttribute(fs, 4)); flyG.instanceCount = 700;
  const uCount = { value: 0 };
  const fly = add(new THREE.Mesh(flyG, makeMat({ vs: FLY_VS, fs: FLY_FS, uniforms: { uBox: { value: new THREE.Vector3(64, 20, 52) }, uCtr: { value: TREE.clone().add(new THREE.Vector3(6, 7, 6)) }, uCount }, side: THREE.DoubleSide, cast: false })));
  steps.push((t, film) => {
    const s = film.shot, name = ST.shotAt(t)[0];
    uPx.value = 36 / (s.lens * film.w); uFocus.value = s.focus; uAp.value = s.lens / 1000 / s.fstop;
    rain.visible = splash.visible = ST.rain(t) > 0;
    uFlakes.value = ST.snowfall(t); snow.visible = uFlakes.value > 0;
    uMotes.value = ST.motes(t); motes.visible = uMotes.value > 0;
    if (motes.visible) { const b = MOTE_BOX[name] ?? 10, f = new THREE.Vector3().subVectors(s.tgt, s.pos).normalize(); moteBox.value.set(b, b * 0.6, b); moteCtr.value.copy(s.pos).addScaledVector(f, b * 0.36); }
    fly.visible = t >= 36 && t < 48; uCount.value = t < 42 ? 0.25 + 0.75 * smooth(inv(36.4, 40, t)) : 0.5;
  });

  // ---- birds over the forest
  const bg = new THREE.InstancedBufferGeometry(), bseed = new Float32Array(22 * 4);
  for (let i = 0; i < bseed.length; i++) bseed[i] = R();
  bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.15, -1, 0, -0.08, 0, 0, -0.15, 0, 0, 0.25, 1, 0, -0.08, 0, 0, 0.5, -0.07, 0, -0.42, 0.07, 0, -0.42], 3));
  bg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(bseed, 4)); bg.instanceCount = 22;
  const uBirds = { value: 0 };
  const birds = add(new THREE.Mesh(bg, makeMat({ vs: BIRD_VS, fs: BIRD_FS, uniforms: { uCtr: { value: TREE.clone().add(new THREE.Vector3(6, 44, -4)) }, uBirds }, side: THREE.DoubleSide, cast: false })));
  steps.push((t) => { uBirds.value = smooth(inv(51.5, 53, t)); birds.visible = t >= 51.5 && t < 84; });

  // ---- lightning: one bolt for each strike, somewhere beyond the towers
  const bolts = [[[-330, -40], [-300, -10]], [[-430, 60], [-470, 30]], [[-190, -30], [-175, -5]], [[-110, -250], [-95, -270]]].map(([a, b], i) => {
    const u = { uOn: { value: 0 } };
    const m = add(new THREE.Mesh(boltGeo(rng(900 + i), new THREE.Vector3(a[0], 380, a[1]), new THREE.Vector3(b[0], 18, b[1]), 1.5 + i * 0.25), makeMat({ vs: BOLT_VS, fs: BOLT_FS, uniforms: u, transparent: true, depthWrite: false, cast: false, ink: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
    m.userData.u = u; return m;
  });
  steps.push((t) => bolts.forEach((m, i) => {
    const d = t - ST.STRIKES[i], on = d >= 0 && d < 0.055 ? 1 : d > 0.095 && d < 0.14 ? 0.7 : d > 0.2 && d < 0.23 ? 0.35 : 0;
    m.visible = on > 0; m.userData.u.uOn.value = on;
  }));

  // ---- the tower that comes down
  const ft = film.city.fallTower, BREAK = 0.15 + 3.4 * 5, cx = (ft.x0 + ft.x1) / 2, cz = (ft.z0 + ft.z1) / 2, hw = (ft.x1 - ft.x0) / 2;
  const away = new THREE.Vector3(-1, 0, -0.25).normalize(), axis = new THREE.Vector3(0, 1, 0).cross(away).normalize();
  const pivot = new THREE.Vector3(cx + away.x * hw * 0.9, BREAK, cz + away.z * hw * 0.9);
  const top = film.city.fallTop, stump = film.city.falls;
  top.matrixAutoUpdate = false; top.material.uniforms.uCutLo.value = BREAK; top.material.uniforms.uClipY.value = BREAK - 2.5;
  const T0 = ST.FALL_T, T1 = T0 + 1.3, T2 = T0 + 2.5;                  // it groans, it goes, it lands
  const puffs = [], bits = [];
  const ringPt = (y) => { const a = R() * 6.283; return [new THREE.Vector3(cx + Math.cos(a) * hw * 1.15, y, cz + Math.sin(a) * hw * 1.15), new THREE.Vector3(Math.cos(a), 0, Math.sin(a))]; };
  for (let i = 0; i < 30; i++) { const [p, o] = ringPt(BREAK + R.range(-2, 3)); puffs.push({ p, v: o.multiplyScalar(R.range(1, 3.5)).add(new THREE.Vector3(0, R.range(-1.5, 0.3), 0)), t0: T0 + R() * 1.3, r0: 0.5, r1: R.range(1.8, 3.8), life: 3.6, rise: -0.4 }); }
  for (let i = 0; i < 60; i++) { const k = R(), [p, o] = ringPt(BREAK + R.range(-3, 8) - 8 * k); puffs.push({ p, v: o.multiplyScalar(R.range(4, 10)).add(new THREE.Vector3(0, R.range(-5, -1), 0)), t0: T1 + k * 1.2, r0: 1, r1: R.range(3.5, 7), life: 4.2, rise: 0.2 }); }
  for (let i = 0; i < 150; i++) {
    const toJunction = i < 46, a = toJunction ? Math.atan2(1, 1) + R.range(-0.55, 0.55) : R() * 6.283, along = R() * R() * 40;
    const p = new THREE.Vector3(cx + away.x * along + R.range(-9, 9), R.range(1.5, 6), cz + away.z * along + R.range(-9, 9)), sp = toJunction ? R.range(24, 44) : R.range(9, 26);
    puffs.push({ p, v: new THREE.Vector3(Math.cos(a) * sp, R.range(0, 5), Math.sin(a) * sp), t0: T2 - 0.1 + R() * 0.35, r0: 2, r1: R.range(7, 13), life: 7, rise: R.range(0.6, 2.2) });
  }
  for (let i = 0; i < 34; i++) puffs.push({ p: new THREE.Vector3(cx + R.range(-14, 6), R.range(4, 12), cz + R.range(-10, 10)), v: new THREE.Vector3(R.range(-3, 3), R.range(9, 22), R.range(-3, 3)), t0: T2 + R() * 0.5, r0: 2, r1: R.range(8, 14), life: 7, rise: 2.5 });
  for (let i = 0; i < 900; i++) {
    const early = i < 160, [p, o] = ringPt(BREAK + R.range(-1, early ? 4 : 30));
    bits.push({ p, v: o.multiplyScalar(early ? R.range(0.5, 3) : R.range(3, 15)).add(new THREE.Vector3(away.x * R.range(0, 6), early ? 0 : R.range(-3, 7), away.z * R.range(0, 6))), t0: early ? T0 + R() * 1.3 : T1 + R() * 1.2,
      size: early ? R.range(0.15, 0.5) : R.range(0.2, 1.5) * (R() < 0.12 ? 1.8 : 1), ax: new THREE.Vector3(R.range(-1, 1), R.range(-1, 1), R.range(-1, 1)).normalize(), spin: R.range(1, 7) });
  }
  const inst = (geo, n, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.setAttribute('normal', geo.attributes.normal);
    for (const [name, arr] of attrs) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(arr), 4)); g.instanceCount = n; return g; };
  const dust = add(new THREE.Mesh(inst(puff(3, 21, 11, 0.66), puffs.length, [['aP0', puffs.flatMap((o) => [o.p.x, o.p.y, o.p.z, o.t0])], ['aV', puffs.flatMap((o) => [o.v.x, o.v.y, o.v.z, o.life])], ['aR', puffs.flatMap((o) => [o.r0, o.r1, R(), o.rise])]]), makeMat({ vs: DUST_VS, fs: DUST_FS })), true);
  const debris = add(new THREE.Mesh(inst(new THREE.BoxGeometry(1, 1, 1), bits.length, [['aP0', bits.flatMap((o) => [o.p.x, o.p.y, o.p.z, o.t0])], ['aV', bits.flatMap((o) => [o.v.x, o.v.y, o.v.z, o.size])], ['aAx', bits.flatMap((o) => [o.ax.x, o.ax.y, o.ax.z, o.spin])]]), makeMat({ vs: DEBRIS_VS, fs: DEBRIS_FS })), true);
  // what is left of it: a heap of rubble beside the stump
  const S = new Solid(), grey = ['#8c8880', '#7a756e', '#9c958a', '#a39a8c', '#6d6a66'];
  for (let i = 0; i < 230; i++) {
    const along = R() * R() * 34, off = R.range(-11, 11), x = cx + away.x * along - away.z * off, z = cz + away.z * along + away.x * off, s = R.range(0.6, 3.6), pile = 6.5 * Math.max(0, 1 - along / 36) * (1 - Math.abs(off) / 12);
    S.begin(R(), 0.15); S.box(s * R.range(0.8, 1.9), s * R.range(0.3, 0.8), s * R.range(0.7, 1.4), T(x, 0.3 + pile * R(), z, R() * 6.283, R.range(-0.5, 0.5), R.range(-0.4, 0.4)), col(R.pick(grey)), 4);
  }
  const rubble = solidMesh(S, 0.6); rubble.frustumCulled = false; scene.add(rubble);
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), mC = new THREE.Matrix4();
  steps.push((t) => {
    const on = t >= T0;
    stump.material.uniforms.uCut.value = on ? BREAK : 4000;
    top.visible = on && t < T2 + 0.3;
    if (top.visible) {
      const u1 = inv(T0, T1, t), u2 = inv(T1, T2 + 0.2, t);
      const a = (3.5 * smooth(u1) + 56 * Math.pow(u2, 2.2)) * Math.PI / 180 + (1 - u2) * 0.004 * Math.sin(t * 43) * smooth(inv(T0, T0 + 0.3, t)), drop = 0.6 * smooth(u1) + 31 * u2 * u2;
      top.matrix.copy(mA.makeTranslation(pivot.x, pivot.y - drop, pivot.z)).multiply(mB.makeRotationAxis(axis, a)).multiply(mC.makeTranslation(-pivot.x, -pivot.y, -pivot.z));
      top.matrixWorldNeedsUpdate = true;
    }
    dust.visible = debris.visible = on && t < 48;
    rubble.visible = t >= T2 - 0.1;
  });
  return { update(t, film) { for (const s of steps) s(t, film); } };
}