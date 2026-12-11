// The dead city: a grid of streets between towers, long after everyone left. The ground and the towers are drawn by
// shaders that read the film's clock: cracks widen, paint fades, moss and grass spread, towers break off lower and lower.
import * as THREE from 'three';
import { makeMat } from './look.js';
import { rng, col, ss } from './util.js';

export const PITCH = 70, STREET = 7, WALK = 4;
export const TREE = new THREE.Vector3(-9.2, 0.15, 9.2);        // where the seed lands: a crack in the corner sidewalk
export const LAMP = new THREE.Vector3(-10.15, 0.15, 8.35);     // the lamp post beside it

/** Collects shapes into one mesh, with what the tower shader needs on every corner. */
export class Geo {
  constructor() { this.pos = []; this.nrm = []; this.uv = []; this.info = []; this.tint = []; this.ctr = []; this.idx = []; }
  vert(p, n, uv, info, tint, ctr) {
    this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]);
    this.info.push(info[0], info[1], info[2], info[3]); this.tint.push(tint.x, tint.y, tint.z); this.ctr.push(ctr[0], ctr[1], ctr[2]);
  }
  quad(a, b, c, d, n, uvs, info, tint, ctr) {
    const i = this.pos.length / 3;
    [a, b, c, d].forEach((p, k) => this.vert(p, n, uvs[k], info, tint, ctr));
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** A box without a floor. `base` is the height the wall pattern is measured from, `uo` shifts the pattern sideways. */
  box(x0, x1, y0, y1, z0, z1, base, info, tint, ctr, uo = 0) {
    const dx = x1 - x0, dz = z1 - z0, v0 = y0 - base, v1 = y1 - base;
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [[uo, v0], [uo + dz, v0], [uo + dz, v1], [uo, v1]], info, tint, ctr);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [[uo + 31, v0], [uo + 31 + dz, v0], [uo + 31 + dz, v1], [uo + 31, v1]], info, tint, ctr);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [[uo + 57, v0], [uo + 57 + dx, v0], [uo + 57 + dx, v1], [uo + 57, v1]], info, tint, ctr);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [[uo + 83, v0], [uo + 83 + dx, v0], [uo + 83 + dx, v1], [uo + 83, v1]], info, tint, ctr);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], info, tint, ctr);
  }
  /** Any Three.js shape, moved into place by `m`, flat-shaded. `us`, `vs` scale its texture coordinates to metres. */
  geom(g, m, info, tint, ctr, us = 1, vs = 1) {
    const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position, UV = src.attributes.uv;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i).applyMatrix4(m); b.fromBufferAttribute(P, i + 1).applyMatrix4(m); c.fromBufferAttribute(P, i + 2).applyMatrix4(m);
      n.subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
      const k = this.pos.length / 3;
      [a, b, c].forEach((p, j) => this.vert([p.x, p.y, p.z], [n.x, n.y, n.z], UV ? [UV.getX(i + j) * us, UV.getY(i + j) * vs] : [p.x + p.z, p.y], info, tint, ctr));
      this.idx.push(k, k + 1, k + 2);
    }
    g.dispose();
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 4));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.tint, 3));
    g.setAttribute('aCtr', new THREE.Float32BufferAttribute(this.ctr, 3));
    g.setIndex(this.idx);
    return g;
  }
}

// ------------------------------------------------------------------ the ground
const GROUND_VS = /* glsl */`
varying vec3 vW; varying vec3 vN;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }
`;
const GROUND_FS = /* glsl */`
varying vec3 vW; varying vec3 vN;
float streetDist(float x){ return abs(mod(x + 35., 70.) - 35.); }
float aa(float edge, float x, float w){ return smoothstep(edge - w, edge + w, x); }
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec2 p = vW.xz; vec3 n = normalize(vN);
  float dx = streetDist(p.x), dz = streetDist(p.y), d = min(dx, dz);
  bool road = vW.y < .07, kerb = !road && abs(n.y) < .5;
  GB(n, road ? .02 : kerb ? .5 : .04)
  float fw = max(fwidth(p.x), fwidth(p.y));
  float big = fbm(p * .05), mid = fbm(p * .35 + 7.);
  float distTree = length(p - uTreePos.xz);
  float fresh = sat(uGreen * 5.);
  vec3 alb; float line = 0.;
  if (road) {
    // asphalt: patches, a web of cracks that widens with the years, paint that fades
    alb = mix(vec3(.046, .050, .066), vec3(.090, .088, .096), big) * (.86 + .28 * mid);
    alb = mix(alb, alb * 1.35, smoothstep(.6, .62, fbm(p * .12 + 30.)) * .45);                       // mended patches
    alb = mix(alb, alb * .62, (1. - aa(.5, length(fract(p * vec2(.05, .05) + .3) - .5) * 9., .1)) * step(.82, hash21(floor(p * .05 + .3))));  // old stains
    vec2 w1 = p + 1.6 * vec2(vnoise(p * .9), vnoise(p * .9 + 9.));
    float cw = .016 + .075 * uDecay;
    float crack = 1. - aa(cw, voro(w1 * .55).x, fw * .55 + .004);
    crack = max(crack, (1. - aa(cw * .5, voro(w1 * 2.1 + 4.).x, fw * 2.1 + .004)) * sat(.1 + uDecay * 1.2));
    float cl = (1. - aa(.1, dx, fw)) * step(.5, fract(p.y / 6.)) * step(14., dz) + (1. - aa(.1, dz, fw)) * step(.5, fract(p.x / 6.)) * step(14., dx);
    float zb = step(8.5, dz) * step(dz, 12.) * step(dx, 6.2) * aa(.5, abs(fract(p.x) - .5) * 2., fw * 2.)
             + step(8.5, dx) * step(dx, 12.) * step(dz, 6.2) * aa(.5, abs(fract(p.y) - .5) * 2., fw * 2.);
    float edgeLine = (1. - aa(.07, abs(d - 6.4), fw)) * step(13., max(dx, dz));
    float paint = max(max(cl, zb), edgeLine * .7) * sat((fbm(p * 1.4 + 11.) - .3) * 3.) * (1. - .9 * uDecay);
    alb = mix(alb, vec3(.60, .58, .48), paint * .85);
    alb = mix(alb, vec3(.012, .012, .018), crack * (1. - fresh));
    alb *= 1. - .35 * (1. - aa(6.6, d, .5));                                                         // dirt in the gutter
    line = crack;
  } else if (kerb) {
    alb = vec3(.33, .32, .30) * (.85 + .3 * mid);
  } else if (d < 11.05) {
    // sidewalk slabs
    vec2 g = p / 1.5; vec2 gi = floor(g), gf = fract(g);
    float e = min(min(gf.x, 1. - gf.x), min(gf.y, 1. - gf.y));
    float joint = 1. - aa(.006 + .014 * uDecay, e, fw / 1.5 + .001);
    float sr = hash21(gi);
    alb = mix(vec3(.30, .29, .285), vec3(.44, .42, .385), sr) * (.9 + .2 * mid);
    alb = mix(alb, alb * .72, step(.9, sr));
    vec2 c2 = voro(p * .8 + 20.);
    joint = max(joint, (1. - aa(.005 + .013 * uDecay, c2.x, fw * .8 + .001)) * step(.55, c2.y) * sat(.2 + uDecay));
    vec2 hq = rot2(.785) * (p - uTreePos.xz);                                                        // the crack the seed lands in
    float hc = abs(hq.y + .045 * sin(hq.x * 4.3) + .02 * sin(hq.x * 13. + 1.) + .012 * sin(hq.x * 31.));
    float hero = (1. - aa(.007 + .02 * uDecay, hc, fw + .001)) * smoothstep(2.3, 1.1, abs(hq.x));
    joint = max(joint, hero);
    alb *= 1. - .25 * smoothstep(.09, .0, hc) * smoothstep(2.3, 1.1, abs(hq.x));                     // dirt along it
    alb = mix(alb, vec3(.50, .49, .46), (1. - aa(7.42, d, fw)) * .85);                               // the kerb stone
    alb = mix(alb, vec3(.055, .048, .045), joint * (1. - fresh));
    line = joint;
  } else {
    alb = mix(vec3(.20, .185, .17), vec3(.29, .265, .23), mid);
  }
  alb *= .93 + .14 * vnoise(p * 140.) * (1. - sat(fw * 90.));                                         // grit, close up
  // what comes back: moss in every joint first, then grass over everything, sooner near the tree
  float gn = fbm(p * .28 + 3.) * .62 + fbm(p * 1.9) * .38;
  float near = (1. - smoothstep(4., 60., distTree)) * .22 * fresh;
  float cover = sat((gn + uGreen * 1.16 + near - 1.03) * 6.);
  float g = max(cover, line * fresh);
  float tone = fbm(p * 2.3 + 40.);
  vec3 gc = mix(vec3(.045, .115, .030), vec3(.110, .220, .050), smoothstep(.42, .5, tone));
  gc = mix(gc, vec3(.19, .30, .085), smoothstep(.62, .68, tone));
  float aut = smoothstep(.62, .78, uSeason) * (1. - smoothstep(.9, .98, uSeason));
  gc = mix(gc, gc * 1.4 + vec3(.02, .025, 0.), smoothstep(.46, .56, fbm(p * .021 + 9.)));                // meadows
  float drift = smoothstep(.56, .64, fbm(p * .045 + 21.)) * smoothstep(.45, .8, uGreen) * (1. - smoothstep(.55, .68, uSeason)) * step(.5, vnoise(p * 2.6));
  gc = mix(gc, fbm(p * .03 + 40.) > .5 ? vec3(.62, .56, .22) : vec3(.50, .40, .62), drift * .5);          // drifts of flowers
  gc = mix(gc, vec3(.32, .25, .07), aut * .45);
  alb = mix(alb, gc, g);
  // rain: darker, with puddles that hold the sky
  float pud = smoothstep(.34, .27, fbm(p * .22 + 5.)) * uWet * (1. - g);
  alb *= mix(1., .58, uWet);
  vec3 V = normalize(cameraPosition - vW);
  alb = mix(alb, skyAt(reflect(-V, n)) * .55, pud * (.3 + .7 * pow(1. - max(V.y, 0.), 3.)));
  float sn = sat((fbm(p * .6 + 2.) * .5 + uSnow * 1.25 - .52) * 5.);
  alb = mix(alb, SNOW, sn);
  vec3 c = shade(alb, n, vW, pud * .6 + uWet * .15, 0., 1.);
  if (uRain > 0. && n.y > .5) {                                                                      // rings where drops land
    float rip = 0.;
    for (int k = 0; k < 2; k++) {
      vec2 rg = p / .46 + float(k) * 7.37, ri = floor(rg);
      float ph = fract(uTime * (1.5 + .7 * hash21(ri + 5.)) + hash21(ri));
      float dd = length(fract(rg) - (hash22(ri + 3.1) * .5 + .25)) * .46;
      rip += (1. - smoothstep(0., .007 + fw * 1.5, abs(dd - ph * .11))) * (1. - ph) * step(hash21(ri + 9.), uRain * .8);
    }
    c += rip * (uSkyCol * .9 + .05) * (1. - g * .7) * (1. - sat(fw * 25.));
  }
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;

// ------------------------------------------------------------------ the towers
const TOWER_VS = /* glsl */`
attribute vec4 aInfo; attribute vec3 aTint; attribute vec3 aCtr;
varying vec3 vW; varying vec3 vO; varying vec3 vN; varying vec2 vUv; varying vec4 vInfo; varying vec3 vTint; varying vec3 vCtr;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.);
  vO = position; vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vInfo = aInfo; vTint = aTint; vCtr = aCtr;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const TOWER_FS = /* glsl */`
varying vec3 vW; varying vec3 vO; varying vec3 vN; varying vec2 vUv; varying vec4 vInfo; varying vec3 vTint; varying vec3 vCtr;
uniform float uCut, uCutLo, uClipY;
// the height above which this tower has fallen away
float brokenAt(vec2 xz, float H, float rnd, float k){
  float c = uCrumble * k;
  float jag = fbm(xz * .12 + rnd * 40.) * .7 + vnoise(xz * .8 + rnd * 7.) * .16;
  return mix(4000., H * (1. - .86 * c) + (jag - .4) * H * .55 * c, step(.002, c));
}
bool inRect(vec2 p, vec2 lo, vec2 hi){ return p.x > lo.x && p.x < hi.x && p.y > lo.y && p.y < hi.y; }
vec3 greens(float tone){ vec3 g = mix(vec3(.030, .090, .035), vec3(.060, .160, .055), smoothstep(.42, .5, tone)); return mix(g, vec3(.105, .215, .075), smoothstep(.63, .69, tone)); }
void main(){
  float H = vInfo.z, rnd = vInfo.x, style = vInfo.y;
  float jag = (fbm(vO.xz * .3 + rnd * 7.) - .5) * 7.;                    // a ragged break
  float top = min(brokenAt(vO.xz, vCtr.z, rnd, vInfo.w), uCut + jag);
  if (vO.y > top || vO.y < uCutLo + jag || vW.y < uClipY) discard;
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 n = normalize(vN);
  bool inside = !gl_FrontFacing;
  if (inside) n = -n;
  float idB = fract(rnd * .713 + .11) * .6 + .1;
  float grn = sat(uGreen * 1.1);
  float aut = smoothstep(.62, .78, uSeason) * (1. - smoothstep(.9, .98, uSeason));
  float snowUp = snowOn(n, fbm(vO.xz * .5));
  vec3 c;
  if (inside) {
    GB(n, idB + .2)
    vec3 alb = mix(vec3(.15, .14, .15), vec3(.27, .25, .23), step(.86, fract((vO.y - .15) / 3.4))) * (.8 + .4 * fbm(vO.xz * .6 + vO.y * .4));
    alb = mix(alb, greens(fbm(vO.xz * 1.3 + vO.y)), sat((fbm(vO.xz * .4 + vO.y * .3) + grn * 1.3 - 1.) * 5.));
    c = shade(alb, n, vW, 0., 0., .75);
  } else if (style > 1.5) {
    // plain things: what stands on the roofs, metal, wood, cloth
    float sty = floor(style + .5);
    GB(n, idB + .07 * sty)
    vec3 alb = vTint * (.86 + .28 * fbm(vO.xz * .9 + vO.y * .7));
    if (sty == 3.) alb = mix(alb, vec3(.26, .10, .04), smoothstep(.45, .75, fbm(vec2(vO.x * 2. + vO.z * 2., vO.y * .5) + rnd * 9.) + uDecay * .25) * .85);
    else if (sty == 4.) {
      float blk = hash21(floor(vUv * vec2(.45, .8)) + rnd * 13.);
      vec3 poster = mix(vec3(.55, .15, .09), vec3(.09, .30, .42), step(.5, blk)); poster = mix(poster, vec3(.72, .60, .26), step(.8, blk));
      alb = mix(poster * .85, vec3(.44, .42, .38), smoothstep(.42, .5, fbm(vUv * .6 + rnd * 5.) + uDecay * .25));
    } else if (sty == 5.) alb = mix(vTint, vec3(.66, .62, .52), step(.5, fract(vUv.x * 1.5))) * (.72 + .28 * fbm(vUv * 3.)) * (1. - .4 * uDecay);
    else if (sty == 6.) alb *= (.78 + .34 * hash11(floor(vUv.x * 4.5) + rnd * 7.)) * (1. - .45 * step(.9, fract(vUv.x * 4.5)));
    float moss = sat((fbm(vO.xz * .8 + vO.y * .4) + grn * 1.1 - 1.05) * 6.);
    alb = mix(alb, greens(fbm(vO.xz * 2. + vO.y)), moss);
    alb = mix(alb, SNOW, snowUp);
    c = shade(alb, n, vW, 0., 0., 1.);
  } else if (abs(n.y) > .5) {
    GB(n, idB + .05)
    vec3 alb = mix(vec3(.20, .195, .20), vec3(.29, .28, .26), fbm(vO.xz * .4));
    alb = mix(alb, greens(fbm(vO.xz * 1.5) + .1), sat((fbm(vO.xz * .25) + grn * 1.5 - .9) * 4.) * (1. - .7 * smoothstep(.5, .62, fbm(vO.xz * .33 + 11.))));
    alb = mix(alb, SNOW, snowUp);
    c = shade(alb, n, vW, 0., 0., 1.);
  } else {
    // a facade: a wall with openings that really go in (the eye ray is followed to the glass)
    vec3 T = cross(vec3(0., 1., 0.), n);
    vec3 Vw = normalize(cameraPosition - vW);
    vec3 Vt = vec3(dot(Vw, T), Vw.y, max(dot(Vw, n), .06));
    vec3 Lt = vec3(dot(uSunDir, T), uSunDir.y, dot(uSunDir, n));
    float floorH = 3.4, bay = mix(2.7, 3.9, fract(rnd * 7.31));
    vec2 cell = vec2(vUv.x / bay, vUv.y / floorH), ci = floor(cell), cf = fract(cell), pm = cf * vec2(bay, floorH);
    float cr = hash21(ci + rnd * 91.7), cr2 = hash21(ci * 1.7 + rnd * 33.1);
    vec2 px = fwidth(vUv) + 1e-4; float pxm = max(px.x, px.y);
    float far = smoothstep(.22, 1.0, pxm);
    bool street = ci.y < .5;
    vec2 lo = vec2(mix(.17, .29, fract(rnd * 3.7)) * bay, .27 * floorH), hi = vec2(bay - lo.x, .85 * floorH); float depth = .36;
    if (style > .66) { lo = vec2(.05 * bay, .36 * floorH); hi = vec2(.95 * bay, .8 * floorH); }
    else if (style < .22) { lo = vec2(.31 * bay, .16 * floorH); hi = vec2(.69 * bay, .9 * floorH); }
    bool shutter = false;
    if (street) { lo = vec2(.1 * bay, -1.); hi = vec2(.9 * bay, .78 * floorH); depth = 1.1; if (cr > .7) { lo.x = .3 * bay; hi.x = .7 * bay; hi.y = .68 * floorH; } shutter = cr2 > .78; if (shutter) depth = .12; }
    // --- the wall
    vec3 wallc = vTint * mix(.82, 1.1, sat(vUv.y / max(H, 1.))) * (.9 + .2 * fbm(vUv * .22 + rnd * 5.));
    wallc *= 1. - .2 * smoothstep(.5, .9, vnoise(vec2(vUv.x * 1.9 + rnd * 9., vUv.y * .06)));
    wallc *= mix(.7, 1., smoothstep(0., 2.2, vUv.y));
    float sy = .94 * floorH;
    wallc = mix(wallc, wallc * 1.13, (1. - smoothstep(.05, .05 + pxm, abs(pm.y - sy))) * (1. - far));                 // the slab line between floors
    wallc *= 1. - .22 * (1. - far) * smoothstep(sy - .3, sy - .06, pm.y) * step(pm.y, sy - .05) * step(.02, Lt.z);
    float bp = smoothstep(.6, .63, fbm(vUv * .16 + rnd * 30.) + uDecay * .12);                                        // bricks where the render fell away
    vec2 bq = vec2(vUv.x / .62 + .5 * floor(vUv.y / .26), vUv.y / .26), bf = fract(bq);
    vec3 brick = mix(vec3(.30, .11, .07), vec3(.44, .17, .09), hash21(floor(bq) + rnd));
    brick = mix(brick, vec3(.50, .46, .40), sat(step(bf.x, .06) + step(bf.y, .12)) * (1. - sat(pxm * 6.)));
    wallc = mix(wallc, brick, bp * (1. - far * .8));
    if (street && pm.y > .8 * floorH && pm.y < .97 * floorH && cr2 < .5) {                                            // what is left of a shop sign
      float h3 = fract(cr2 * 17.3);
      vec3 sg = h3 < .25 ? vec3(.50, .10, .08) : h3 < .5 ? vec3(.07, .26, .30) : h3 < .75 ? vec3(.62, .45, .08) : vec3(.60, .58, .52);
      float letters = step(.45, hash21(vec2(floor(pm.x * 3.2), ci.x + rnd * 7.))) * step(.84 * floorH, pm.y) * step(pm.y, .93 * floorH) * step(.2 * bay, pm.x) * step(pm.x, .8 * bay);
      sg = mix(sg, vec3(.75, .72, .62), letters * .8);
      wallc = mix(wallc, mix(sg, wallc, smoothstep(.3, .7, fbm(vUv * .9 + rnd * 3.) + uDecay * .3) * .7), step(.06 * bay, pm.x) * step(pm.x, .94 * bay) * (1. - far));
    }
    vec2 dlo = pm - lo, dhi = hi - pm;
    float din = min(min(dlo.x, dhi.x), min(dlo.y, dhi.y));
    float nostreet = street ? 0. : 1.;
    float frame = (1. - smoothstep(.07, .07 + pxm, -din)) * step(din, 0.);
    float sill = step(lo.y - .13, pm.y) * step(pm.y, lo.y) * step(lo.x - .12, pm.x) * step(pm.x, hi.x + .12) * nostreet;
    wallc = mix(wallc, vTint * 1.18, max(frame * .55, sill) * (1. - far));
    wallc *= 1. - .3 * (1. - far) * nostreet * step(lo.y - .13 - .34 * sat(Lt.y / max(Lt.z, .15)), pm.y) * step(pm.y, lo.y - .13) * step(lo.x - .1, pm.x) * step(pm.x, hi.x + .1) * step(.02, Lt.z);
    wallc = mix(wallc, vTint * 1.15, step(H - 1.2, vUv.y) * (1. - far) * .8);                                         // the parapet
    // --- the opening
    float open = sat(din / pxm + .5) * (1. - step(H - 1.25, vUv.y));
    vec3 nn = n, oc = wallc; float litK = 1., id = idB;
    if (open > 0.) {
      vec2 g = pm - Vt.xy / Vt.z * depth;
      if (inRect(g, lo, hi)) {
        vec2 gf = (g - lo) / (hi - lo);
        bool broken = cr < .2 + .5 * uDecay || street;
        vec3 R = reflect(-Vw, n);
        vec3 glass = mix(vec3(.012, .024, .050), skyAt(normalize(vec3(R.x, abs(R.y) * .6 + .12, R.z))) * .5, sat(.06 + .5 * pow(1. - Vt.z, 3.) + .1 * gf.y * gf.y));
        float gx = gf.x + gf.y * .7 - .5 - cr * .35;
        glass += uSkyCol * .16 * step(.35, cr2) * (step(0., gx) * step(gx, .11) + step(.2, gx) * step(gx, .245));   // a cartoon glint
        if (abs(g.x - (lo.x + hi.x) * .5) < .04 || abs(g.y - mix(lo.y, hi.y, .62)) < .035) glass = vTint * .55;       // glazing bars
        if (broken) glass = mix(vec3(.010, .011, .017), glass, nostreet * step(.58, vnoise(gf * vec2(4., 5.) + cr * 20.)) * step(.55, max(abs(gf.x - .5), abs(gf.y - .5)) * 2.));
        if (shutter) glass = vec3(.16, .19, .21) * (.7 + .3 * step(.5, fract(g.y * 7.))) * (1. - .4 * smoothstep(.4, .7, fbm(g * 2. + cr)));
        if (cr2 > .9 && !street) { vec3 cur = cr > .5 ? vec3(.45, .12, .10) : vec3(.50, .42, .20); glass = mix(glass, cur * (.7 + .3 * sin(gf.x * 40.)), step(.45 + .1 * sin(gf.x * 9. + cr * 6.), gf.y)); }
        float plant = step(cr2, grn * .75) * step(gf.y, (.2 + .6 * vnoise(vec2(gf.x * 5. + cr * 9., cr))) * grn * 1.3);   // something growing in the window
        glass = mix(glass, greens(vnoise(gf * 6. + cr * 5.) + .15), plant);
        if (Lt.z > .02) { vec2 s = g + Lt.xy / Lt.z * depth; litK = inRect(s, lo, hi) ? 1. : 0.; } else litK = 0.;
        oc = glass; id = idB + .37;
      } else {
        vec2 dir = -Vt.xy / Vt.z;
        float tx = dir.x > 0. ? (hi.x - pm.x) / dir.x : dir.x < 0. ? (lo.x - pm.x) / dir.x : 1e9;
        float ty = dir.y > 0. ? (hi.y - pm.y) / dir.y : dir.y < 0. ? (lo.y - pm.y) / dir.y : 1e9;
        if (tx < ty) nn = dir.x > 0. ? -T : T; else nn = dir.y > 0. ? vec3(0., -1., 0.) : vec3(0., 1., 0.);
        oc = vTint * .95;
        litK = step(.02, Lt.z);
      }
    }
    oc = mix(oc, mix(vec3(.025, .04, .075), vTint, .22), far);
    GB(mix(n, nn, step(.5, open) * (1. - far)), open > .5 && far < .5 ? id : idB)
    // green: ivy climbing from the street, moss from every ledge
    float ivyTop = grn * H * (.25 + 1.1 * vnoise(vec2(vUv.x * .13 + rnd * 5., rnd)));
    float ivy = smoothstep(ivyTop, ivyTop - 2.5, vUv.y + (fbm(vUv * .7) - .5) * 5.) * step(.01, grn);
    float moss = sat((fbm(vec2(vUv.x * .3, vUv.y * .11) + rnd * 9.) + grn * .95 - 1.02) * 7.);
    float gcov = max(ivy, moss);
    float tone = fbm(vUv * 1.3 + rnd * 20.);
    vec3 gc = greens(tone);
    gc = mix(gc, vec3(.36, .20, .05), aut * .5 * step(.5, fract(tone * 7.)));
    wallc = mix(wallc, gc, gcov); oc = mix(oc, gc, gcov * (.55 + .45 * grn));
    wallc = mix(wallc, vec3(.44, .42, .38), smoothstep(top - 1.2, top - .2, vO.y) * step(top, 3000.) * (1. - gcov));    // the broken edge is pale
    wallc *= mix(1., .62, uWet); oc *= mix(1., .7, uWet);
    wallc = mix(wallc, SNOW, max(snowUp, sill * uSnow * (1. - far)));
    vec3 cw = shade(wallc, n, vW, 0., 0., 1.);
    c = open > 0. ? mix(cw, shadeL(oc, mix(n, nn, 1. - far), vW, 0., 0., 1., mix(litK, 1., far)), open) : cw;
  }
  gl_FragColor = vec4(haze(c, vW), 1.);
}
`;

const TINTS = ['#b9b1a3', '#a3b4c0', '#d2b98f', '#c79a82', '#9fb8a6', '#d9d2c0', '#8f9bb5', '#cda58c', '#b3a6c0', '#c4c08f', '#7fa9a6'];
const AWN = ['#b8483a', '#3e7d74', '#c79a2e', '#3f5f96', '#a8a091'];

/** Where every tower stands. The four round the junction are chosen by hand; the rest fill the blocks. */
function layout() {
  const R = rng(11), towers = [];
  const hero = { '-1,-1': { name: 'nw', h: 62, style: 0.5, tint: '#b9b4a8', inset: [0, 2, 0, 2] }, '-1,0': { name: 'sw', h: 31, style: 0.1, tint: '#d3b48f', inset: [0, 3, 2, 0] },
    '0,-1': { name: 'ne', h: 47, style: 0.8, tint: '#9fb4c2', inset: [3, 0, 0, 3] }, '0,0': { name: 'se', h: 26, style: 0.4, tint: '#c99c84', inset: [2, 0, 3, 0] } };
  const N = 9;
  for (let bi = -N; bi < N; bi++) for (let bj = -N; bj < N; bj++) {
    const X0 = bi * PITCH + STREET + WALK, Z0 = bj * PITCH + STREET + WALK;
    for (let li = 0; li < 2; li++) for (let lj = 0; lj < 2; lj++) {
      let x0 = X0 + li * 26, x1 = x0 + 22, z0 = Z0 + lj * 26, z1 = z0 + 22;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dist = Math.hypot(cx, cz);
      const nearest = (bi < 0 ? li === 1 : li === 0) && (bj < 0 ? lj === 1 : lj === 0);
      const hk = nearest ? hero[`${bi},${bj}`] : null;
      let h, style, tint, name = null;
      if (hk) { h = hk.h; style = hk.style; tint = hk.tint; name = hk.name; x0 += hk.inset[0]; x1 -= hk.inset[1]; z0 += hk.inset[2]; z1 -= hk.inset[3]; }
      else {
        if (R() < 0.1 + 0.5 * ss(250, 640, dist)) { for (let k = 0; k < 8; k++) R(); continue; }
        x0 += R.range(0, 4); x1 -= R.range(0, 4); z0 += R.range(0, 4); z1 -= R.range(0, 4);
        h = R.range(14, 44) + (R() < 0.3 ? R.range(10, 34) : 0); style = R(); tint = R.pick(TINTS);
      }
      h = Math.round((h - 0.15) / 3.4) * 3.4 + 0.15 + 1.3;                          // whole floors, then a parapet
      const d = Math.hypot((x0 + x1) / 2 - TREE.x, (z0 + z1) / 2 - TREE.z);
      towers.push({ name, x0, x1, z0, z1, h, style, tint: col(tint, 0.82 + 0.3 * R()), rnd: R(), dist: d, crumbleK: (0.42 + 0.5 * ss(20, 140, d)) * (0.75 + 0.5 * R()),
        setback: !hk && R() < 0.38 ? R.range(0.55, 0.8) : (name === 'ne' ? 0.72 : 0), clutter: R.int(0, 3), seed: R() });
    }
  }
  return towers;
}

const m4 = (x, y, z, ry = 0, rz = 0, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YZX')), new THREE.Vector3(1, 1, 1));
const fract = (x) => x - Math.floor(x);

/** The four walls of a tower as frames: where the wall pattern starts, which way it runs, which way it faces. */
function facades(t) {
  const uo = t.rnd * 50;
  return [
    { o: [t.x1, t.z1], u: [0, -1], n: [1, 0], len: t.z1 - t.z0, off: uo, ry: Math.PI / 2 },
    { o: [t.x0, t.z0], u: [0, 1], n: [-1, 0], len: t.z1 - t.z0, off: uo + 31, ry: -Math.PI / 2 },
    { o: [t.x0, t.z1], u: [1, 0], n: [0, 1], len: t.x1 - t.x0, off: uo + 57, ry: 0 },
    { o: [t.x1, t.z0], u: [-1, 0], n: [0, -1], len: t.x1 - t.x0, off: uo + 83, ry: Math.PI },
  ];
}
const streetDist = (x) => Math.abs((((x + 35) % 70) + 70) % 70 - 35);

function towerGeo(G, t, R) {
  const info = [t.rnd, t.style, t.h, t.crumbleK], ctr = [(t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, t.h];
  const plain = (sty) => [t.rnd, sty, t.h, t.crumbleK];
  let hs = t.h, ins = 0;
  if (t.setback) {
    hs = Math.round(t.h * t.setback / 3.4) * 3.4 + 0.15; ins = 2.5 + 2 * t.seed;
    G.box(t.x0, t.x1, 0.15, hs, t.z0, t.z1, 0.15, [t.rnd, t.style, hs, t.crumbleK], t.tint, ctr, t.rnd * 50);
    G.box(t.x0 + ins, t.x1 - ins, hs, t.h, t.z0 + ins, t.z1 - ins, 0.15, info, t.tint, ctr, t.rnd * 50 + 7);
  } else G.box(t.x0, t.x1, 0.15, t.h, t.z0, t.z1, 0.15, info, t.tint, ctr, t.rnd * 50);
  const every = t.dist < 260 ? 2 : 4;
  for (let k = every; 0.15 + k * 3.4 < t.h - 2; k += every) {
    const y = 0.15 + k * 3.4, a = (y > hs ? ins : 0) + 0.04;
    G.quad([t.x0 + a, y, t.z1 - a], [t.x1 - a, y, t.z1 - a], [t.x1 - a, y, t.z0 + a], [t.x0 + a, y, t.z0 + a], [0, 1, 0], [[t.x0, t.z1], [t.x1, t.z1], [t.x1, t.z0], [t.x0, t.z0]], info, t.tint, ctr);
  }
  const light = t.tint.clone().multiplyScalar(1.12), dark = t.tint.clone().multiplyScalar(0.8), metal = col('#6f7379'), top = t.h;
  const X0 = t.x0 + ins, X1 = t.x1 - ins, Z0 = t.z0 + ins, Z1 = t.z1 - ins;
  // a cornice round the roof
  G.box(X0 - 0.3, X1 + 0.3, top - 0.25, top + 0.2, Z0 - 0.3, Z1 + 0.3, top - 40, plain(2), light, ctr, 3);
  if (t.dist > 420) return;
  // what is left on the roof: a stair head, boxes, a water tank on legs, a mast, sometimes a hoarding
  const w = X1 - X0 - 4, d = Z1 - Z0 - 4;
  for (let i = 0; i < t.clutter; i++) {
    const bw = R.range(2, 5), bd = R.range(2, 4.5), bh = R.range(1.6, 3.8), bx = X0 + 2 + R() * Math.max(0.1, w - bw), bz = Z0 + 2 + R() * Math.max(0.1, d - bd);
    G.box(bx, bx + bw, top, top + bh, bz, bz + bd, top - 40, plain(2), dark, ctr, 3);
  }
  if (R() < 0.42 || t.name === 'sw' || t.name === 'se') {
    const s = R.range(0.9, 1.25), wx = X0 + 3 + R() * Math.max(0.1, w - 2), wz = Z0 + 3 + R() * Math.max(0.1, d - 2), wood = col(R.pick(['#8a5a3a', '#7a6248', '#94553a']));
    for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) G.geom(new THREE.BoxGeometry(0.16 * s, 2.3 * s, 0.16 * s), m4(wx + lx * 0.95 * s, top + 1.15 * s, wz + lz * 0.95 * s), plain(3), metal, ctr);
    G.geom(new THREE.CylinderGeometry(1.55 * s, 1.45 * s, 2.5 * s, 12), m4(wx, top + 3.55 * s, wz), plain(6), wood, ctr, 2 * Math.PI * 1.5 * s, 2.5 * s);
    for (const by of [2.7, 3.6, 4.4]) G.geom(new THREE.CylinderGeometry(1.6 * s, 1.6 * s, 0.1 * s, 12, 1, true), m4(wx, top + by * s, wz), plain(3), metal, ctr);
    G.geom(new THREE.ConeGeometry(1.75 * s, 1.0 * s, 12), m4(wx, top + 5.3 * s, wz), plain(3), col('#4c4f58'), ctr);
  }
  if (R() < 0.5) {
    const ah = R.range(5, 11), ax = X0 + 2 + R() * w, az = Z0 + 2 + R() * d;
    G.geom(new THREE.BoxGeometry(0.14, ah, 0.14), m4(ax, top + ah / 2, az), plain(3), metal, ctr);
    for (const k of [0.55, 0.75, 0.9]) G.geom(new THREE.BoxGeometry(1.6 * (1.2 - k), 0.07, 0.07), m4(ax, top + ah * k, az, R() * 3), plain(3), metal, ctr);
  }
  const F = facades({ ...t, x0: X0, x1: X1, z0: Z0, z1: Z1 });
  const facing = F.filter((f) => { const px = (f.n[0] ? (f.n[0] > 0 ? X1 : X0) : 0), pz = (f.n[1] ? (f.n[1] > 0 ? Z1 : Z0) : 0); return f.n[0] ? streetDist(px + f.n[0] * 6) < 9 : streetDist(pz + f.n[1] * 6) < 9; });
  if (R() < 0.16 && facing.length) {
    const f = R.pick(facing), bw = 9, cxm = f.o[0] + f.u[0] * f.len / 2 - f.n[0] * 1.5, czm = f.o[1] + f.u[1] * f.len / 2 - f.n[1] * 1.5;
    for (const k of [-3, 3]) G.geom(new THREE.BoxGeometry(0.22, 4.4, 0.22), m4(cxm + f.u[0] * k, top + 2.2, czm + f.u[1] * k), plain(3), metal, ctr);
    G.geom(new THREE.BoxGeometry(bw, 3.6, 0.22), m4(cxm + f.n[0] * 0.2, top + 4.0, czm + f.n[1] * 0.2, f.ry), plain(4), col('#8a8478'), ctr, bw, 3.6);
  }
  if (t.dist > 135) return;
  // near the junction the walls get more: a fire escape, balconies, boxes under windows, awnings over the street doors
  const bay = 2.7 + (3.9 - 2.7) * fract(t.rnd * 7.31), floors = Math.round((hs - 0.15 - 1.3) / 3.4);
  const tf = new THREE.Matrix4();
  const onWall = (f, u, y, out, g, sty, tint, rz = 0, rx = 0, us = 1, vs = 1) => {
    tf.multiplyMatrices(m4(f.o[0] + f.u[0] * u + f.n[0] * out, y, f.o[1] + f.u[1] * u + f.n[1] * out, f.ry), m4(0, 0, 0, 0, rz, rx));
    G.geom(g, tf.clone(), plain(sty), tint, ctr, us, vs);
  };
  const colU = (f, k) => (Math.ceil((f.off) / bay) + k + 0.5) * bay - f.off;         // the middle of the k-th window column on this wall
  const fs = t.setback ? F : facades(t);
  for (const f of fs) {
    const cols = Math.floor((f.len - 0.6) / bay), isStreet = facing.some((g) => g.n[0] === f.n[0] && g.n[1] === f.n[1]);
    if (cols < 2) continue;
    if (isStreet && R() < 0.5 && floors > 3) {                                          // a fire escape zigzagging down the wall
      const k0 = R.int(0, Math.max(0, cols - 2)), u = colU(f, k0) + bay / 2;
      for (let fl = 1; fl <= Math.min(floors - 1, 16); fl++) {
        const y = 0.15 + fl * 3.4 + 0.5;
        onWall(f, u, y, 0.6, new THREE.BoxGeometry(bay * 1.7, 0.08, 1.1), 3, metal);
        onWall(f, u, y + 0.95, 1.12, new THREE.BoxGeometry(bay * 1.7, 0.06, 0.06), 3, metal);
        for (const e of [-1, 0, 1]) onWall(f, u + e * bay * 0.83, y + 0.5, 1.12, new THREE.BoxGeometry(0.06, 0.95, 0.06), 3, metal);
        if (fl > 1) onWall(f, u + (fl % 2 ? 0.45 : -0.45) * bay, y - 1.7, 0.75, new THREE.BoxGeometry(0.5, 4.1, 0.07), 3, metal, (fl % 2 ? 1 : -1) * 0.62);
      }
    }
    if (t.style < 0.22 || R() < 0.22) {                                                 // balconies
      for (let k = 0; k < cols; k++) if (R() < 0.6) for (let fl = 1; fl < floors; fl++) {
        if (R() < 0.2) continue;
        const u = colU(f, k), y = 0.15 + fl * 3.4 + 0.42;
        if (u < 1 || u > f.len - 1) continue;
        onWall(f, u, y, 0.5, new THREE.BoxGeometry(bay * 0.78, 0.14, 1.0), 2, light);
        onWall(f, u, y + 0.5, 0.97, new THREE.BoxGeometry(bay * 0.78, 0.9, 0.07), 2, R() < 0.5 ? light : dark);
      }
    }
    for (let k = 0; k < cols; k++) for (let fl = 1; fl < floors; fl++) if (R() < 0.05) {  // boxes under windows
      const u = colU(f, k) + R.range(-0.3, 0.3), y = 0.15 + fl * 3.4 + 0.6;
      if (u > 0.8 && u < f.len - 0.8) onWall(f, u, y, 0.24, new THREE.BoxGeometry(0.85, 0.52, 0.46), 3, col('#9a9c98'));
    }
    if (isStreet) for (let k = 0; k < cols; k++) if (R() < 0.38) {                       // awnings
      const u = colU(f, k);
      if (u > 1.4 && u < f.len - 1.4) onWall(f, u, 3.05, 0.7, new THREE.BoxGeometry(bay * 0.86, 0.06, 1.5), 5, col(R.pick(AWN)), 0, 0.42 + R.range(-0.1, 0.25), bay * 0.86, 1.5);
    }
    if (R() < 0.6) onWall(f, R() < 0.5 ? 0.45 : f.len - 0.45, 0.15 + (hs - 0.15) / 2, 0.1, new THREE.BoxGeometry(0.16, hs - 0.6, 0.16), 3, metal);   // a drainpipe
  }
}

export function buildCity(scene) {
  const towers = layout(), R = rng(5);
  const ground = makeMat({ vs: GROUND_VS, fs: GROUND_FS });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), ground);
  scene.add(plane);
  // the raised blocks between the streets (sidewalk round the edge)
  const boxes = [];
  const N = 9;
  for (let bi = -N; bi < N; bi++) for (let bj = -N; bj < N; bj++) {
    const g = new THREE.BoxGeometry(PITCH - 2 * STREET, 0.15, PITCH - 2 * STREET);
    g.translate(bi * PITCH + PITCH / 2, 0.075, bj * PITCH + PITCH / 2);
    boxes.push(g);
  }
  const slabs = new THREE.Mesh(mergeBoxes(boxes), ground);
  scene.add(slabs);
  const G = new Geo(), GF = new Geo();
  for (const t of towers) towerGeo(t.name === 'nw' ? GF : G, t, R);
  const mat = makeMat({ vs: TOWER_VS, fs: TOWER_FS, side: THREE.DoubleSide, uniforms: { uCut: { value: 4000 }, uCutLo: { value: -1000 }, uClipY: { value: -1000 } } });
  const mesh = new THREE.Mesh(G.build(), mat);
  scene.add(mesh);
  // the tower that falls is its own mesh so it can move
  const fallMat = makeMat({ vs: TOWER_VS, fs: TOWER_FS, side: THREE.DoubleSide, uniforms: { uCut: { value: 4000 }, uCutLo: { value: -1000 }, uClipY: { value: -1000 } } });
  const fallGeo = GF.build(), falls = new THREE.Mesh(fallGeo, fallMat);
  scene.add(falls);
  const topMat = makeMat({ vs: TOWER_VS, fs: TOWER_FS, side: THREE.DoubleSide, uniforms: { uCut: { value: 4000 }, uCutLo: { value: -1000 }, uClipY: { value: -1000 } } });
  const fallTop = new THREE.Mesh(fallGeo, topMat);
  fallTop.visible = false; fallTop.frustumCulled = false; falls.frustumCulled = false;
  scene.add(fallTop);
  for (const m of [slabs, mesh, falls, fallTop]) m.userData.cast = true;
  return { towers, ground, mesh, falls, fallTop, fallTower: towers.find((t) => t.name === 'nw') };
}

function mergeBoxes(list) {
  let n = 0, ni = 0;
  for (const g of list) { n += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3); nrm.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + o;
    o += g.attributes.position.count; oi += g.index.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); m.setIndex(new THREE.BufferAttribute(idx, 1));
  return m;
}