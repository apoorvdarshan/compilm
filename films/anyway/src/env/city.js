// City: the coastal town inland of the promenade (z 40..1100, x -700..700) and the green hills behind it.
// Built once from a seeded RNG: chunked merged geometry for every building/road/pad (one facade shader draws windows,
// balconies, shop fronts, signs, weathering), instancing for small props, screen-space ribbons for wires.
// Static at draw time apart from blinking aviation lights; nothing carries state between frames.
// Public helpers on the instance: groundY(x,z) terrain height, roads (list), lots (footprints) for other modules.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT } from '../story.js';
import * as Foliage from './foliage.js';

// ---------------------------------------------------------------- GLSL
const NOISE = /* glsl */`
float ch12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float cno(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(ch12(i), ch12(i + vec2(1., 0.)), f.x), mix(ch12(i + vec2(0., 1.)), ch12(i + vec2(1., 1.)), f.x), f.y); }
float cfbm(vec2 p){ return .5 * cno(p) + .25 * cno(p * 2.03 + 17.1) + .125 * cno(p * 4.07 + 31.7) + .0625 * cno(p * 8.11 + 5.3); }
float cbox(vec2 f, vec2 a, vec2 b, vec2 aa){ vec2 s = smoothstep(a - aa, a + aa, f) * (1. - smoothstep(b - aa, b + aa, f)); return s.x * s.y; }
float cline(float d, float w, float aa){ return 1. - smoothstep(w - aa, w + aa, abs(d)); }
vec3 cityBump(vec3 sp, vec3 sn, float h, float faceDir){
  vec3 sx = dFdx(sp), sy = dFdy(sp);
  vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * sn - grad);
}
`;

const FACADE_VERT_PARS = /* glsl */`
attribute vec2 fuv; attribute vec4 fa; attribute vec4 fb; attribute vec3 bcol;
varying vec2 vFuv; varying vec4 vFa; varying vec4 vFb; varying vec3 vBc; varying vec3 vWP;
`;
const FACADE_VERT_MAIN = /* glsl */`
vFuv = fuv; vFa = fa; vFb = fb; vBc = pow(bcol, vec3(2.2)); vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
`;

const FACADE_FRAG_PARS = /* glsl */`
varying vec2 vFuv; varying vec4 vFa; varying vec4 vFb; varying vec3 vBc; varying vec3 vWP;
` + NOISE + /* glsl */`
struct Fac { vec3 alb; float rough; float metal; vec3 emit; float bh; };
vec3 lightCol(float r, float cool){
  vec3 w = mix(vec3(1., .5, .2), vec3(1., .72, .42), r);
  vec3 c = mix(vec3(.7, .85, 1.), vec3(.92, .96, 1.), r);
  return mix(w, c, cool);
}
float glyph(vec2 f, float r){
  vec2 q = (f - .15) / .7;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 0.;
  float g = 0.;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float a = fract(r * (7.13 + fi * 3.31)), b = fract(r * (13.7 + fi * 5.1)), c = fract(r * (3.77 + fi * 11.3));
    float hy = (fi + .5) / 3.;
    if (a > .4) g = max(g, step(abs(q.y - hy), .09) * step(b * .45, q.x) * step(q.x, 1. - c * .45));
    if (b > .5) g = max(g, step(abs(q.x - hy), .09) * step(c * .5, q.y) * step(q.y, 1. - a * .45));
  }
  if (fract(r * 91.3) > .72) g = max(g, max(step(.41, abs(q.x - .5)), step(.41, abs(q.y - .5))));
  return g;
}
// windows on a grid of cells (cell in metres), window rect r0..r1 in cell units
void cWin(inout Fac F, vec2 uv, vec2 cell, vec2 r0, vec2 r1, float lit, float seed, float cool, float px, vec3 frameC, float presence, float lattice){
  vec2 g = uv / cell; vec2 id = floor(g); vec2 f = fract(g);
  vec2 aa = max(vec2(px) / cell * .75, vec2(1e-4));
  float far = max(aa.x, aa.y);
  float fd = smoothstep(.16, .5, far);
  float fc = smoothstep(.55, 1.1, far);
  float pres = step(ch12(id * 1.31 + seed * 5.7 + 2.), presence);
  float A = (r1.x - r0.x) * (r1.y - r0.y);
  float w = cbox(f, r0, r1, aa) * pres;
  vec2 fw = vec2(.075) / cell;
  float fr = (cbox(f, r0 - fw, r1 + fw, aa) * pres - w) * (1. - fd);
  float sill = cbox(f, vec2(r0.x - fw.x * 1.6, r0.y - fw.y * 2.6), vec2(r1.x + fw.x * 1.6, r0.y - fw.y * .9), aa) * pres * (1. - fd);
  float ra = ch12(id + seed * 71.3), rb = ch12(id * 1.73 + seed * 13.1 + 5.2), rc = ch12(id.yx * 2.31 + seed * 3.7 + 9.4);
  float on = step(ra, lit);
  vec2 wl = clamp((f - r0) / max(r1 - r0, vec2(1e-3)), 0., 1.);
  vec3 glass = mix(vec3(.2, .24, .31), vec3(.5, .55, .64), rb);
  float curt = step(.6, rc) * step(wl.x, .3 + .55 * rb) * (1. - fd);
  vec3 curtC = mix(vec3(.78, .7, .56), vec3(.66, .7, .78), step(.78, rb));
  vec3 alb = mix(glass, curtC, curt);
  float metal = mix(.8, 0., curt), rough = mix(.06 + .22 * rc, .9, curt);
  vec3 lc = lightCol(rb, step(rc, cool));
  float inten = (.8 + 2.0 * rb * rb) * mix(.75, 1.15, wl.y) * mix(1., .4, curt);
  float latM = lattice * (1. - fd) * max(step(.42, abs(fract(wl.x * 5.) - .5)), step(.42, abs(fract(wl.y * 4.) - .5)));
  vec3 em = on * lc * inten * (1. - .85 * latM);
  if (on > .5) { alb = mix(alb * .2, vec3(.35, .25, .15), latM); metal *= .3; rough = .6; }
  em = mix(em, vec3(1., .58, .28) * lit * 1.5, fc);
  alb = mix(alb, mix(vec3(.35, .4, .48), vec3(.08), lit * .5), fc);
  metal = mix(metal, .6, fc); rough = mix(rough, .2, fc);
  float wc = mix(w, A * mix(1., presence, fc), fd);
  F.alb = mix(F.alb, alb, wc); F.metal = mix(F.metal, metal, wc); F.rough = mix(F.rough, rough, wc);
  F.emit += em * wc;
  F.alb = mix(F.alb, frameC, fr); F.metal = mix(F.metal, .4, fr); F.rough = mix(F.rough, .45, fr);
  F.alb = mix(F.alb, F.alb * 1.25 + .015, sill);
  F.bh += -.06 * w * (1. - fd) + .02 * sill;
  float under = step(r0.x + .06, f.x) * step(f.x, r1.x - .06) * step(f.y, r0.y - fw.y) * (1. - f.y / max(r0.y, .01)) * pres;
  F.alb *= 1. - .28 * under * cno(vec2(uv.x * 7., uv.y * .8) + seed * 9.) * (1. - fd);
}

Fac cityFacade(){
  Fac F;
  int kind = int(vFa.x + .5);
  float seed = vFa.y / 255.;
  float p1 = vFa.z / 20., p2 = vFa.w / 20.;
  float lit = vFb.x / 255.; float style = vFb.y; float tint = vFb.z; float htot = vFb.w * 2.;
  vec2 uv = vFuv;
  vec2 duv = fwidth(uv); float px = max(max(duv.x, duv.y), 1e-4);
  vec3 base = vBc;
  float n1 = cfbm(uv * vec2(.42, .3) + seed * 37.);
  float n2 = cno(vec2(uv.x * 2.6 + seed * 50., uv.y * .15));
  F.alb = base * (.84 + .26 * n1) * (.92 + .1 * n2);
  F.rough = .88; F.metal = 0.; F.emit = vec3(0.); F.bh = 0.;
  float nearK = 1. - smoothstep(.03, .1, px);
  bool wallK = kind <= 4;
  if (wallK) {
    F.alb *= mix(.68, 1., smoothstep(0., 1.1, uv.y));
    F.alb *= 1. - .16 * smoothstep(htot - 3.5, htot, uv.y) * n2;
    F.alb *= 1. - .14 * smoothstep(.55, .9, cno(vec2(uv.x * 1.7 + seed * 9., uv.y * .09))) * nearK;
  }
  if (kind == 1) {
    vec2 cell = vec2(p2, p1);
    vec2 r0 = vec2(.2, .3), r1 = vec2(.8, .82); float pres = 1.;
    if (style > .5 && style < 1.5) { r0 = vec2(.07, .03); r1 = vec2(.93, .83); }
    else if (style > 1.5 && style < 2.5) { r0 = vec2(.04, .36); r1 = vec2(.96, .84); }
    else if (style > 2.5 && style < 3.5) { r0 = vec2(.55, .42); r1 = vec2(.9, .8); }
    else if (style > 3.5) { r0 = vec2(.36, .34); r1 = vec2(.64, .76); pres = .5; }
    float fy = mod(uv.y, p1);
    F.alb = mix(F.alb, F.alb * 1.14, 1. - smoothstep(.24 - px, .24 + px, fy));
    if (style > .5 && style < 1.5) F.alb *= 1. - .3 * smoothstep(p1 - .7, p1, fy);
    vec3 frameC = fract(seed * 5.3) > .5 ? vec3(.62, .62, .6) : vec3(.12, .12, .13);
    cWin(F, uv, cell, r0, r1, lit, seed, .12, px, frameC, pres, 0.);
    if (style > 2.5 && style < 3.5) {
      vec2 g = uv / cell; vec2 f = fract(g); vec2 aa = max(vec2(px) / cell * .75, vec2(1e-4));
      float door = cbox(f, vec2(.1, .0), vec2(.36, .76), aa);
      vec3 dc = mix(vec3(.32, .3, .28), vec3(.5, .42, .32), ch12(floor(g) + seed));
      F.alb = mix(F.alb, dc, door); F.metal = mix(F.metal, .35, door); F.rough = mix(F.rough, .45, door);
      float lamp = cbox(f, vec2(.41, .8), vec2(.47, .88), aa);
      F.emit += vec3(1., .78, .5) * 4. * lamp; F.bh -= .03 * door * nearK;
    }
  } else if (kind == 2) {
    vec2 cell = vec2(p2, p1);
    if (style > .5) {
      cWin(F, uv, cell, vec2(.12, .2), vec2(.88, .9), lit, seed, .1, px, vec3(.5), 1., 0.);
    } else {
      vec2 g = uv / cell; vec2 id = floor(g); vec2 f = fract(g);
      vec2 aa = max(vec2(px) / cell * .75, vec2(1e-4));
      float far = smoothstep(.3, 1., max(aa.x, aa.y));
      float spand = 1. - smoothstep(.27 - aa.y, .27 + aa.y, f.y);
      float mull = 1. - smoothstep(.04 / cell.x - aa.x, .04 / cell.x + aa.x, min(f.x, 1. - f.x));
      float rf = ch12(vec2(id.y, seed * 40.));
      vec3 glass = base * (.75 + .5 * rf);
      vec3 spc = base * .35 + .05;
      float on = step(ch12(vec2(floor(id.x / 4.), id.y) + seed * 7.), lit);
      float desk = mix(.6 + .4 * ch12(id + 3.), 1., far);
      vec3 em = on * vec3(.78, .88, 1.) * 1.5 * desk * mix(.7, 1.2, f.y);
      em = mix(em, vec3(.8, .9, 1.) * 1.4 * lit, far);
      float gm = (1. - spand) * (1. - mull);
      F.alb = mix(spc, glass * mix(1., .3, on), gm);
      F.alb = mix(F.alb, vec3(.55, .57, .6), mull * (1. - far));
      F.metal = mix(.6, .95, gm); F.rough = mix(.35, .05 + .06 * rf, gm);
      F.emit += em * gm * mix(1., .75, far);
      F.bh += (-.04 * gm) * nearK;
    }
  } else if (kind == 3) {
    if (style > .5) { float sl = fract(uv.y / .2); F.alb *= .8 + .2 * smoothstep(0., .18, sl); F.bh += .012 * sl * nearK; }
    else F.alb *= .93 + .1 * cno(uv * 6.);
    float ws = fract(seed * 7.3);
    vec2 r0 = ws < .5 ? vec2(.22, .38) : vec2(.14, .24), r1 = ws < .5 ? vec2(.78, .8) : vec2(.86, .82);
    cWin(F, uv, vec2(p2, p1), r0, r1, lit, seed, .05, px, ws < .3 ? vec3(.3, .2, .12) : vec3(.6, .6, .58), .62, step(.45, fract(seed * 3.1)));
  } else if (kind == 4) {
    float sh = 4.2;
    if (uv.y < sh) {
      vec2 cell = vec2(max(p2 * 2., 3.), sh);
      vec2 g = uv / cell; vec2 id = floor(g); vec2 fm = fract(g) * cell;
      vec2 aa = vec2(px * .75);
      float gl = cbox(fm, vec2(.22, .28), vec2(cell.x - .22, 3.0), aa);
      float sg = cbox(fm, vec2(.05, 3.18), vec2(cell.x - .05, 4.05), aa);
      float r = ch12(id + seed * 17.);
      float closed = step(.88, r);
      vec3 sl = mix(vec3(1., .78, .52), vec3(.92, .96, 1.), step(.6, r)) * (1.4 + 1.6 * r);
      vec3 goods = .55 + .45 * cos(6.2832 * (vec3(0., .33, .67) + ch12(floor(fm * vec2(2.2, 2.4)) + id * 3.1)));
      float shelf = step(.55, fract(fm.y / .5));
      vec3 inter = sl * mix(vec3(1.), goods, .4 * shelf * (1. - smoothstep(.03, .08, px)));
      vec3 shut = vec3(.42, .43, .45) * (.8 + .2 * step(.5, fract(fm.y / .12)));
      F.alb = mix(F.alb, mix(vec3(.03), shut, closed), gl);
      F.metal = mix(F.metal, closed * .5, gl); F.rough = mix(F.rough, mix(.1, .5, closed), gl);
      F.emit += inter * gl * (1. - closed);
      vec3 sc = .5 + .5 * cos(6.2832 * (fract(r * 3.7 + seed) + vec3(0., .33, .67)));
      sc = mix(sc, vec3(1.), step(.75, fract(r * 9.1)));
      float gx = (fm.x - .05) / .8, gy = (fm.y - 3.2) / .82;
      float gly = glyph(vec2(fract(gx), clamp(gy, 0., 1.)), ch12(vec2(floor(gx), id.x) + seed * 3.)) * step(.6, fm.x) * step(fm.x, cell.x - .6);
      gly *= 1. - smoothstep(.04, .1, px);
      vec3 ink = fract(r * 5.3) > .5 ? vec3(.04) : vec3(1.2);
      vec3 sgc = mix(sc, ink, gly);
      F.alb = mix(F.alb, sgc * .4, sg); F.emit += sgc * sg * (fract(r * 2.9) > .3 ? 1.6 : .0); F.rough = mix(F.rough, .4, sg);
    } else {
      vec2 uv2 = uv - vec2(0., sh);
      float fy = mod(uv2.y, p1);
      F.alb = mix(F.alb, F.alb * 1.12, 1. - smoothstep(.22 - px, .22 + px, fy));
      cWin(F, uv2, vec2(p2, p1), vec2(.14, .3), vec2(.86, .84), lit, seed, .45, px, vec3(.55, .56, .58), 1., 0.);
    }
  } else if (kind == 5) {
    vec2 q = uv;
    float j = max(1. - smoothstep(0., .06, abs(fract(q.x / 3.2) - .5) * 3.2 - 1.55), 1. - smoothstep(0., .06, abs(fract(q.y / 3.2) - .5) * 3.2 - 1.55));
    F.alb = base * (.75 + .35 * cfbm(q * .35 + seed * 9.)) * (1. - .18 * j * nearK);
    F.alb = mix(F.alb, base * vec3(.75, .9, .8), step(.6, cno(q * .12 + seed * 3.)) * .5);
    F.rough = .95;
  } else if (kind == 6) {
    float t = uv.x / .3; float c = abs(fract(t) - .5) * 2.;
    float row = fract(uv.y / .27);
    float tv = ch12(vec2(floor(t), floor(uv.y / .27)) + seed * 5.);
    float det = 1. - smoothstep(.015, .05, px);
    F.alb = base * mix(1., (.78 + .32 * (1. - c * c)) * (.9 + .2 * tv) * (1. - .28 * smoothstep(.82, 1., row)), det);
    F.alb *= .82 + .26 * cfbm(uv * .45 + seed * 7.);
    F.bh += (.035 * (1. - c * c) - .02 * smoothstep(.82, 1., row)) * det;
    F.rough = .42; F.metal = .2;
  } else if (kind == 7) {
    float c = sin(uv.x * 6.2832 / .22);
    F.alb = base * (.88 + .1 * c * nearK);
    F.alb = mix(F.alb, vec3(.33, .15, .07), smoothstep(.58, .82, cfbm(vec2(uv.x * .6, uv.y * .22) + seed * 4.)) * .65);
    F.bh += .014 * c * nearK; F.metal = .5; F.rough = .5;
    if (style > .5) {
      float bay = mod(uv.x, 14.);
      float sh = cbox(vec2(bay, uv.y), vec2(4., 0.), vec2(10., 5.2), vec2(px));
      F.alb = mix(F.alb, vec3(.5, .52, .55) * (.8 + .2 * step(.5, fract(uv.y / .15))), sh);
      F.bh += sh * .01 * step(.5, fract(uv.y / .15)) * nearK;
    }
  } else if (kind == 8) {
    float cw = max(p2, .5);
    float fx = fract(uv.x / cw); float id = floor(uv.x / cw);
    float postW = .05 / cw, aax = px / cw;
    float post = 1. - smoothstep(postW - aax, postW + aax, min(fx, 1. - fx));
    if (style < .5) { F.alb = vec3(.5, .56, .6) * (.85 + .25 * uv.y); F.metal = .35; F.rough = .25; }
    else if (style < 1.5) {
      float barK = 1. - smoothstep(.0, .5, px / .11);
      float bar = 1. - smoothstep(.18 - px / .11, .18 + px / .11, abs(fract(uv.x / .11) - .5) * 2. - .64);
      F.alb = mix(vec3(.12, .12, .14), mix(vec3(.04, .04, .05), base * .7, bar), barK);
      F.metal = .3; F.rough = .5;
    } else { F.alb = base * (.9 + .1 * step(.5, fract(uv.y / .28))); }
    float topRail = smoothstep(1.0 - px, 1.0 + px, uv.y);
    F.alb = mix(F.alb, vec3(.55, .55, .56), max(post * .9, topRail)); F.metal = mix(F.metal, .5, topRail);
    float r = ch12(vec2(id, seed * 97.));
    if (r < .22) {
      float x0 = .12 + .2 * fract(r * 13.), x1 = x0 + .3 + .25 * fract(r * 7.);
      float fut = cbox(vec2(fx, uv.y), vec2(x0, .28 + .2 * fract(r * 3.)), vec2(x1, 1.12), vec2(aax, px));
      vec3 fc = .55 + .45 * cos(6.2832 * (fract(r * 31.) + vec3(0., .33, .67)));
      fc = mix(fc, vec3(.92, .9, .86), step(.5, fract(r * 17.)));
      fc *= .85 + .15 * smoothstep(.3, 1.1, uv.y);
      F.alb = mix(F.alb, fc, fut); F.metal = mix(F.metal, 0., fut); F.rough = mix(F.rough, .95, fut);
    }
  } else if (kind == 9) {
    float W = max(p2, .3);
    vec2 q = uv / W; vec2 id = floor(q); vec2 f = fract(q);
    float r = ch12(id + seed * 31.);
    float det = 1. - smoothstep(.03, .09, px);
    float gl = glyph(f, r) * det;
    vec3 ink = fract(seed * 7.7) > .5 ? vec3(1.2) : vec3(.03);
    vec3 col = mix(base, ink, gl);
    float edge = min(min(uv.x, W - uv.x), min(uv.y, htot - uv.y));
    float fr = 1. - smoothstep(.06 - px, .06 + px, edge);
    col = mix(col, vec3(.08), fr);
    F.alb = col * .35; F.rough = .35;
    F.emit += col * (style < .5 ? 2.2 : 0.) * (1. - fr);
  } else if (kind == 10) {
    float W = max(tint / 10., 1.), H = max(htot, 1.);
    vec2 q = vec2(uv.x / W, uv.y / H);
    vec3 c2 = base.gbr * 1.1 + .05;
    vec3 col = mix(base, c2, smoothstep(.1, .9, q.y + .2 * sin(q.x * 3. + seed * 6.)));
    float d = length((q - vec2(.25 + .5 * fract(seed * 3.3), .55)) * vec2(W / H, 1.));
    col = mix(col, vec3(1., .95, .8), 1. - smoothstep(.28 - px / H, .28 + px / H, d));
    float gx = q.x * 6., gy = (q.y - .08) / .3;
    float gly = glyph(vec2(fract(gx), clamp(gy, 0., 1.)), ch12(vec2(floor(gx), seed * 77.))) * step(0., gy) * step(gy, 1.);
    col = mix(col, vec3(1.15), gly * (1. - smoothstep(.05, .14, px)));
    float edge = min(min(uv.x, W - uv.x), min(uv.y, H - uv.y));
    float fr = 1. - smoothstep(.18 - px, .18 + px, edge);
    col = mix(col, vec3(.1), fr);
    F.alb = col * .5; F.rough = .5; F.emit += col * (1. - fr) * .6;
  } else if (kind == 11) {
    float s = step(.5, fract(uv.x / .55));
    F.alb = mix(base, vec3(.9, .88, .84), s * step(.4, fract(seed * 5.))) * (.9 + .1 * n1);
    F.rough = .85;
    F.emit += F.alb * .08;
  } else if (kind == 12) {
    vec2 q = uv / .3; vec2 id = floor(q); vec2 f = fract(q);
    float jn = max(1. - smoothstep(0., .07, min(f.x, 1. - f.x)), 1. - smoothstep(0., .07, min(f.y, 1. - f.y)));
    float det = 1. - smoothstep(.02, .06, px);
    F.alb = base * mix(1., (.86 + .16 * ch12(id)) * (1. - .3 * jn), det) * (.85 + .25 * cfbm(uv * .2));
    float wet = smoothstep(.55, .7, cfbm(uv * .15 + 3.));
    F.rough = mix(.85, .2, wet); F.alb *= mix(1., .7, wet);
  } else if (kind == 13) {
    vec2 f = fract(uv);
    float e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
    F.alb = base * (.84 + .16 * smoothstep(0., .12, e)); F.bh += .03 * smoothstep(0., .25, e) * nearK; F.rough = .55;
  } else if (kind == 14) {
    vec2 q = uv / vec2(.165); vec2 f = fract(q);
    float gr = max(step(.92, f.x), step(.92, f.y)) * (1. - smoothstep(.01, .04, px));
    vec2 pf = fract(uv / vec2(1., 1.65));
    float fr = max(step(.97, pf.x), step(.975, pf.y)) * (1. - smoothstep(.03, .1, px));
    F.alb = mix(vec3(.03, .05, .12), vec3(.3, .32, .36), max(gr * .5, fr)); F.metal = .75; F.rough = .1;
  } else if (kind == 15) {
    F.alb = base * (.9 + .15 * n1); F.rough = .38; F.emit += base * .06;
  } else if (kind == 16) {
    F.alb = mix(vec3(.045, .085, .025), vec3(.13, .17, .05), cfbm(uv * .25)) * (.8 + .4 * cno(uv * 3.));
    F.rough = 1.; F.bh += .03 * cno(uv * 5.) * nearK;
  } else if (kind == 17 || kind == 18) {
    vec2 q = uv;
    vec3 asp = vec3(.072, .072, .08) * (.78 + .44 * cfbm(q * .33 + seed * 5.));
    vec2 pc = floor(q / vec2(3.5, 7.));
    asp *= 1. - .22 * step(.82, ch12(pc + seed * 3.)) * cbox(fract(q / vec2(3.5, 7.)), vec2(.1), vec2(.9), vec2(.02));
    float crk = 1. - smoothstep(.0, .025, abs(cno(q * .55 + seed) - .5));
    asp *= 1. - .35 * crk * nearK;
    float wet = smoothstep(.5, .64, cfbm(q * .11 + seed * 3. + 2.));
    float m = 0.; float yel = 0.;
    float aa = px * .8;
    if (kind == 17) {
      float W = tint / 10., L = vFb.w * 4.; int fl = int(style + .5);
      float x = q.x, y = q.y;
      if ((fl & 16) == 0) {
        if (W > 7.) m = max(m, max(cline(x - .4, .075, aa), cline(W - .4 - x, .075, aa)));
        float cx = x - W * .5;
        if ((fl & 4) != 0) yel = max(cline(cx - .17, .07, aa), cline(cx + .17, .07, aa));
        else if (W > 5.) m = max(m, cline(cx, .07, aa) * step(fract(y / 9.), .55));
        if ((fl & 8) != 0) m = max(m, max(cline(x - W * .25, .07, aa), cline(x - W * .75, .07, aa)) * step(fract(y / 12.), .5));
        float zb = step(fract(x / .9), .5) * step(1., x) * step(x, W - 1.);
        if ((fl & 1) != 0) { m = max(m, zb * step(1.8, y) * step(y, 5.8)); m = max(m, step(6.6, y) * step(y, 7.05) * step(x, W * .5)); }
        if ((fl & 2) != 0) { m = max(m, zb * step(L - 5.8, y) * step(y, L - 1.8)); m = max(m, step(L - 7.05, y) * step(y, L - 6.6) * step(W * .5, x)); }
      }
    } else {
      float x = q.x, z = q.y;
      if (z > 43. && z < 79.) {
        float cz = z - 61.;
        yel = max(cline(cz - .17, .08, aa), cline(cz + .17, .08, aa));
        m = max(m, (cline(z - 49., .08, aa) + cline(z - 55., .08, aa) + cline(z - 67., .08, aa) + cline(z - 73., .08, aa)) * step(fract(x / 12.), .5));
        m = max(m, cline(z - 43.4, .1, aa) + cline(z - 78.6, .1, aa));
        for (int i = 0; i < 4; i++) {
          float xc = i == 0 ? -104. : (i == 1 ? -14. : (i == 2 ? 60. : 134.));
          float zbr = step(fract(z / .9), .5) * step(abs(x - xc), 2.2) * step(44.5, z) * step(z, 77.5);
          m = max(m, zbr);
          m = max(m, step(abs(x - (xc - 4.)), .25) * step(61., z) * step(z, 78.));
          m = max(m, step(abs(x - (xc + 4.)), .25) * step(44., z) * step(z, 61.));
        }
      } else if (z >= 79.) {
        vec2 e = (vec2(x, z) - vec2(24., 101.)) / vec2(30., 9.);
        float rr = length(e);
        float edge = cline(rr - 1., .012, .01);
        float hatch = step(rr, 1.) * step(fract((x + z) / 1.7), .28);
        yel = max(yel, max(edge, hatch));
        float bay = step(abs(z - 86.), 3.2) * max(cline(fract((x + 3.) / 14.) * 14. - 7., .07, aa), max(cline(z - 82.8, .07, aa), cline(z - 89.2, .07, aa)));
        m = max(m, bay * step(-95., x) * step(x, 128.) * (1. - step(abs(x + 14.), 4.)) * (1. - step(abs(x - 60.), 13.)));
        m = max(m, step(fract(z / .9), .5) * step(abs(x + 14.), 2.2) * step(92., z) * step(z, 121.));
        m = max(m, step(fract(x / .9), .5) * step(abs(z - 117.5), 2.) * step(-108., x) * step(x, 138.));
      }
      vec2 mc = floor(vec2(x, z) / 11.); vec2 mo = (mc + .5 + (vec2(ch12(mc), ch12(mc + 7.)) - .5) * .6) * 11.;
      float md = length(vec2(x, z) - mo);
      float hole = step(ch12(mc + 3.), .3) * (1. - smoothstep(.29, .31, md));
      asp = mix(asp, vec3(.11, .1, .09) * (.8 + .4 * step(.5, fract((x + z) * 6.))), hole);
    }
    float wear = .75 + .25 * cfbm(q * 1.3 + 9.);
    asp = mix(asp, vec3(.78, .78, .74) * wear, clamp(m, 0., 1.));
    asp = mix(asp, vec3(.82, .55, .12) * wear, clamp(yel, 0., 1.));
    F.alb = asp * mix(1., .55, wet);
    F.rough = mix(mix(.78, .5, clamp(m + yel, 0., 1.)), .05, wet);
  } else if (kind == 19) {
    vec2 q = vec2(uv.x / .4, uv.y / .2); q.x += .5 * mod(floor(q.y), 2.);
    vec2 f = fract(q);
    float jn = max(1. - smoothstep(0., .12, min(f.x, 1. - f.x)), 1. - smoothstep(0., .1, min(f.y, 1. - f.y)));
    float det = 1. - smoothstep(.02, .06, px);
    F.alb = base * (.9 + .12 * ch12(floor(q))) * (1. - .25 * jn * det);
    float holeRow = step(abs(uv.y - (htot - .5)), .1);
    float hole = holeRow * step(mod(floor(q.x), 3.), .5) * cbox(f, vec2(.2, .1), vec2(.8, .9), vec2(.05)) * det;
    F.alb = mix(F.alb, vec3(.05), hole);
    F.alb = mix(F.alb, F.alb * vec3(.7, .85, .55), (1. - smoothstep(0., .5, uv.y)) * cno(uv * 3.));
  } else if (kind == 20) {
    float s = fract(uv.y / .26);
    F.alb = base * (.55 + .55 * smoothstep(0., .7, s)); F.bh += .025 * s * nearK; F.metal = .3; F.rough = .5;
  }
  F.bh *= nearK;
  return F;
}
`;

const TERRAIN_PARS = /* glsl */`
varying vec3 vWP2;
` + NOISE;
const TERRAIN_MAIN = /* glsl */`
  float tpx = max(length(fwidth(vWP2.xz)), 1e-3);
  vec2 tq = vWP2.xz;
  float hill = smoothstep(4., 30., vWP2.y);
  float fn = cfbm(tq * .012), fn2 = cfbm(tq * .05 + 3.), fn3 = cno(tq * .18);
  vec3 forest = mix(vec3(.028, .05, .03), vec3(.07, .1, .04), fn2);
  forest = mix(forest, vec3(.13, .15, .06), smoothstep(.6, .78, fn) * .8);
  forest *= .75 + .5 * fn3 * (1. - smoothstep(.2, 1.2, tpx));
  vec3 urban = vec3(.13, .12, .11) * (.8 + .4 * fn2);
  vec3 tc = mix(urban, forest, max(hill, smoothstep(.55, .8, fn) * step(650., vWP2.z)));
  float steep = 1. - vNormalW.y;
  tc = mix(tc, vec3(.17, .14, .11), smoothstep(.45, .7, steep) * .6);
  diffuseColor.rgb = tc;
  float terrH = (fn3 * .9 + cno(tq * .7) * .3) * (1. - smoothstep(.15, .8, tpx));
`;

// ---------------------------------------------------------------- helpers
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (R, a) => a[Math.min(a.length - 1, Math.floor(R() * a.length))];
const shade = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
const K = { PLAIN: 0, APT: 1, OFFICE: 2, HOUSE: 3, SHOP: 4, ROOF: 5, TILE: 6, METAL: 7, RAIL: 8, SIGN: 9, BOARD: 10, AWNING: 11, PAVE: 12, TANK: 13, SOLAR: 14, LACQUER: 15, GRASS: 16, ROAD: 17, PLAZA: 18, BLOCK: 19, LOUVER: 20 };

// palettes (sRGB 0..255)
const WALL_APT = [[222, 196, 168], [196, 162, 132], [228, 206, 176], [184, 196, 186], [206, 178, 158], [170, 160, 150], [236, 230, 218], [226, 214, 196], [214, 200, 180], [240, 236, 228], [200, 190, 176], [222, 206, 188], [204, 196, 190], [232, 220, 198], [190, 172, 152], [214, 186, 162], [226, 226, 220], [196, 204, 208], [232, 210, 194], [178, 150, 128], [208, 214, 200]];
const WALL_HOUSE = [[242, 236, 224], [232, 222, 206], [216, 208, 194], [198, 188, 172], [150, 118, 92], [118, 90, 68], [228, 228, 224], [206, 212, 216], [238, 226, 208], [186, 178, 170], [216, 198, 178], [200, 214, 206], [236, 214, 200]];
const ROOF_TILE = [[62, 68, 82], [52, 58, 72], [80, 86, 98], [122, 72, 52], [142, 86, 60], [62, 88, 116], [56, 98, 108], [98, 80, 70], [44, 50, 62], [110, 104, 98], [150, 60, 46], [70, 110, 90]];
const ROOF_FLAT = [[150, 150, 146], [118, 140, 124], [104, 128, 118], [158, 150, 136], [96, 104, 108], [140, 130, 146], [170, 160, 140], [126, 112, 100], [90, 120, 130]];
const SIGN_COL = [[255, 64, 64], [255, 205, 50], [50, 150, 255], [255, 96, 176], [70, 225, 150], [236, 232, 220], [255, 146, 46], [130, 92, 255], [40, 210, 230]];
const GLASS = [[96, 132, 156], [74, 108, 132], [120, 140, 160], [86, 122, 112], [128, 128, 142], [150, 160, 176]];
const RAILC = [[200, 204, 206], [236, 232, 222], [120, 124, 130], [180, 160, 140], [90, 96, 104]];

// ---------------------------------------------------------------- terrain
export function groundY(x, z) {
  let h = 0;
  const a = sstep(640, 1240, z);
  h += Math.pow(a, 1.5) * 118;
  h += sstep(1150, 2700, z) * 170;
  const ax = Math.abs(x);
  const side = sstep(600, 1150, ax) * sstep(140, 760, z);
  h += side * 150;
  const und = Math.sin(x * 0.0061 + 1.3) * Math.sin(z * 0.0047 + 0.4) + 0.5 * Math.sin(x * 0.013 - z * 0.009 + 2.0);
  h += und * 18 * sstep(700, 1300, z) + und * 40 * side;
  h += (Math.sin(x * 0.0021 + 0.7) * 0.6 + Math.sin(x * 0.0057 + 2.1) * 0.4 + Math.sin(x * 0.011 + z * 0.002) * 0.25) * 90 * sstep(1400, 3200, z);
  h += 16 * Math.exp(-((x - 62) ** 2 + (z - 845) ** 2) / (55 * 55)) * sstep(700, 760, z);
  return h;
}

// ---------------------------------------------------------------- merged geometry builder (packed attributes)
class Geo {
  constructor() {
    this.cap = 8192; this.nv = 0; this.ni = 0; this.icap = 16384;
    this.P = new Float32Array(this.cap * 3); this.N = new Int8Array(this.cap * 3); this.U = new Float32Array(this.cap * 2);
    this.A = new Uint8Array(this.cap * 4); this.B = new Uint8Array(this.cap * 4); this.C = new Uint8Array(this.cap * 3);
    this.I = new Uint32Array(this.icap);
    this.a = [0, 0, 60, 60]; this.b = [80, 0, 0, 5]; this.c = [200, 200, 200]; this.cw0 = 3; this.fit = false;
    this.tf = null;
  }
  ensure(nv, ni) {
    if (this.nv + nv > this.cap) {
      let c = this.cap; while (this.nv + nv > c) c *= 2;
      const re = (arr, k, Ctor) => { const b = new Ctor(c * k); b.set(arr.subarray(0, this.nv * k)); return b; };
      this.P = re(this.P, 3, Float32Array); this.N = re(this.N, 3, Int8Array); this.U = re(this.U, 2, Float32Array);
      this.A = re(this.A, 4, Uint8Array); this.B = re(this.B, 4, Uint8Array); this.C = re(this.C, 3, Uint8Array); this.cap = c;
    }
    if (this.ni + ni > this.icap) { let c = this.icap; while (this.ni + ni > c) c *= 2; const b = new Uint32Array(c); b.set(this.I.subarray(0, this.ni)); this.I = b; this.icap = c; }
  }
  set(kind, o = {}) {
    const A = this.a, B = this.b, C = this.c;
    A[0] = kind; A[1] = Math.round((o.seed ?? 0.5) * 255) & 255; A[2] = Math.min(255, Math.round((o.fh ?? 3) * 20)); this.cw0 = o.cw ?? 3; A[3] = Math.min(255, Math.round(this.cw0 * 20));
    B[0] = Math.round(Math.min(1, Math.max(0, o.lit ?? 0.3)) * 255); B[1] = o.style ?? 0; B[2] = Math.min(255, Math.round(o.tint ?? 0)); B[3] = Math.min(255, Math.round((o.h ?? 10) / 2));
    const c = o.col ?? [200, 200, 200]; C[0] = c[0]; C[1] = c[1]; C[2] = c[2];
    this.fit = !!o.fit;
    return this;
  }
  frame(ox, oz, ang) { this.tf = { ox, oz, c: Math.cos(ang), s: Math.sin(ang), ang }; }
  noframe() { this.tf = null; }
  W(x, z) { if (!this.tf) return [x, z]; const { ox, oz, c, s } = this.tf; return [ox + c * x - s * z, oz + s * x + c * z]; }
  v(x, y, z, nx, ny, nz, u, w, cwq) {
    if (this.tf) { const { ox, oz, c, s } = this.tf; const X = ox + c * x - s * z, Z = oz + s * x + c * z; x = X; z = Z; const NX = c * nx - s * nz, NZ = s * nx + c * nz; nx = NX; nz = NZ; }
    const i = this.nv++;
    this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z;
    this.N[i * 3] = Math.round(nx * 127); this.N[i * 3 + 1] = Math.round(ny * 127); this.N[i * 3 + 2] = Math.round(nz * 127);
    this.U[i * 2] = u; this.U[i * 2 + 1] = w;
    const A = this.a, B = this.b, C = this.c;
    this.A[i * 4] = A[0]; this.A[i * 4 + 1] = A[1]; this.A[i * 4 + 2] = A[2]; this.A[i * 4 + 3] = cwq ?? A[3];
    this.B[i * 4] = B[0]; this.B[i * 4 + 1] = B[1]; this.B[i * 4 + 2] = B[2]; this.B[i * 4 + 3] = B[3];
    this.C[i * 3] = C[0]; this.C[i * 3 + 1] = C[1]; this.C[i * 3 + 2] = C[2];
  }
  quad(p, t, cwq) {
    const e1x = p[3] - p[0], e1y = p[4] - p[1], e1z = p[5] - p[2], e2x = p[9] - p[0], e2y = p[10] - p[1], e2z = p[11] - p[2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.ensure(4, 6); const i0 = this.nv;
    for (let k = 0; k < 4; k++) this.v(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], nx, ny, nz, t[k * 2], t[k * 2 + 1], cwq);
    const I = this.I; I[this.ni++] = i0; I[this.ni++] = i0 + 1; I[this.ni++] = i0 + 2; I[this.ni++] = i0; I[this.ni++] = i0 + 2; I[this.ni++] = i0 + 3;
  }
  tri(p, t) {
    const e1x = p[3] - p[0], e1y = p[4] - p[1], e1z = p[5] - p[2], e2x = p[6] - p[0], e2y = p[7] - p[1], e2z = p[8] - p[2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.ensure(3, 3); const i0 = this.nv;
    for (let k = 0; k < 3; k++) this.v(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], nx, ny, nz, t[k * 2], t[k * 2 + 1]);
    this.I[this.ni++] = i0; this.I[this.ni++] = i0 + 1; this.I[this.ni++] = i0 + 2;
  }
  wall(xa, za, xb, zb, y0, y1, base = y0, u0 = 0) {
    const L = Math.hypot(xb - xa, zb - za); if (L < 1e-4 || y1 - y0 < 1e-4) return;
    let cwq;
    if (this.fit) { const n = Math.max(1, Math.round(L / this.cw0)); cwq = Math.min(255, Math.round((L / n) * 20)); }
    this.quad([xa, y0, za, xb, y0, zb, xb, y1, zb, xa, y1, za], [u0, y0 - base, u0 + L, y0 - base, u0 + L, y1 - base, u0, y1 - base], cwq);
  }
  top(x0, z0, x1, z1, y) { this.quad([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0], [x0, z1, x1, z1, x1, z0, x0, z0]); }
  bottom(x0, z0, x1, z1, y) { this.quad([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], [x0, z0, x1, z0, x1, z1, x0, z1]); }
  box(x0, y0, z0, x1, y1, z1, o = {}) {
    const base = o.base ?? y0;
    this.wall(x1, z0, x0, z0, y0, y1, base); this.wall(x0, z0, x0, z1, y0, y1, base);
    this.wall(x0, z1, x1, z1, y0, y1, base); this.wall(x1, z1, x1, z0, y0, y1, base);
    if (o.top !== false) this.top(x0, z0, x1, z1, y1);
    if (o.bottom) this.bottom(x0, z0, x1, z1, y0);
  }
  mesh(mat, shadow = true) {
    const g = new THREE.BufferGeometry(), n = this.nv;
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 3), 3, true));
    g.setAttribute('fuv', new THREE.BufferAttribute(this.U.slice(0, n * 2), 2));
    g.setAttribute('fa', new THREE.BufferAttribute(this.A.slice(0, n * 4), 4));
    g.setAttribute('fb', new THREE.BufferAttribute(this.B.slice(0, n * 4), 4));
    g.setAttribute('bcol', new THREE.BufferAttribute(this.C.slice(0, n * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(this.I.slice(0, this.ni), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    return m;
  }
}

// ---------------------------------------------------------------- screen-space ribbons
const LINE_VERT = /* glsl */`
attribute vec3 tangent; attribute float side; attribute float lw; attribute vec3 lcol;
uniform vec2 res;
varying vec3 vCol; varying float vEdge; varying float vHalf; varying float vCov;
#include <common>
#include <fog_pars_vertex>
void main(){
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vec3 dv = normalize(mat3(modelViewMatrix) * tangent);
  float eps = max(.05, .01 * abs(mvPosition.z));
  vec4 c0 = projectionMatrix * mvPosition;
  vec4 c1 = projectionMatrix * vec4(mvPosition.xyz + dv * eps, 1.0);
  vec2 s0 = c0.xy / c0.w, s1 = c1.xy / c1.w;
  vec2 d = (s1 - s0) * res; float dl = length(d); d = dl > 1e-6 ? d / dl : vec2(1., 0.);
  vec2 n = vec2(-d.y, d.x);
  float wpx = lw * projectionMatrix[1][1] * res.y * .5 / max(c0.w, 1e-3);
  float core = max(wpx, 1.0);
  float full = core + 1.5;
  c0.xy += n * side * full / res * c0.w;
  gl_Position = c0;
  vCol = lcol; vEdge = side * full * .5; vHalf = core * .5; vCov = min(1., wpx / 1.0);
  #include <fog_vertex>
}
`;
const LINE_FRAG = /* glsl */`
varying vec3 vCol; varying float vEdge; varying float vHalf; varying float vCov;
#include <common>
#include <fog_pars_fragment>
void main(){
  float a = clamp(vHalf + .5 - abs(vEdge), 0., 1.) * clamp(vCov * 1.4, 0.15, 1.);
  if (a < .01) discard;
  gl_FragColor = vec4(vCol, a);
  #include <fog_fragment>
}
`;
class Lines {
  constructor() { this.P = []; this.T = []; this.S = []; this.Wd = []; this.Cl = []; this.I = []; this.nv = 0; }
  poly(pts, w, col) {
    const n = pts.length / 3; if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const j = Math.min(n - 1, i + 1), k = Math.max(0, i - 1);
      const tx = pts[j * 3] - pts[k * 3], ty = pts[j * 3 + 1] - pts[k * 3 + 1], tz = pts[j * 3 + 2] - pts[k * 3 + 2];
      for (let s = -1; s <= 1; s += 2) { this.P.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]); this.T.push(tx, ty, tz); this.S.push(s); this.Wd.push(w); this.Cl.push(col[0], col[1], col[2]); }
    }
    for (let i = 0; i < n - 1; i++) { const a = this.nv + i * 2; this.I.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    this.nv += n * 2;
  }
  seg(x0, y0, z0, x1, y1, z1, w, col) { this.poly([x0, y0, z0, x1, y1, z1], w, col); }
  sag(x0, y0, z0, x1, y1, z1, sag, w, col, n = 10) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t); }
    this.poly(pts, w, col);
  }
  mesh(W, H) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('tangent', new THREE.Float32BufferAttribute(this.T, 3));
    g.setAttribute('side', new THREE.Float32BufferAttribute(this.S, 1));
    g.setAttribute('lw', new THREE.Float32BufferAttribute(this.Wd, 1));
    g.setAttribute('lcol', new THREE.Float32BufferAttribute(this.Cl, 3));
    g.setIndex(this.I);
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { res: { value: new THREE.Vector2(W, H) } }]),
      vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, fog: true, transparent: true, depthWrite: false,
    });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 2; m.matrixAutoUpdate = false;
    return m;
  }
}

// ---------------------------------------------------------------- layout
const PLAZA = { x0: -110, x1: 140, z0: 40, z1: 122 };
const LANE = { x0: -27, x1: 7, z0: 133, z1: 318 };
// camera positions from src/cam/shots.js (start and end of each move) — buildings near a camera are capped by heightCap
const CAMS = [
  [-37, 16, 116], [-36.5, 15.2, 111.5],          // E   bye: from the plaza edge out to sea, over the house landing spot
  [43, 31, 120], [41.5, 31.5, 116.5],            // D   flick: medium low angle on the lizard
  [-2, 46, 182], [5, 49, 172],                   // C3  the whole city: mid-air over the lane looking north
  [66.5, 54, 137],                               // F   "…anyway.": close on the lizard's face
  [-74, 30, 166], [-70, 31, 160],                // G   end card: wide over the bay
];
// sightlines that must stay low (x0, x1, z0, z1, max height): E looks over LAYOUT.house at the sea
const KEEP_LOW = [[-45, -25, 90, 120, 10]];
// the elevated railway (life module: z 132, deck y 8–12, piers every 32 m): nothing of ours in this corridor
// except the road that runs under it (centred on the viaduct so the piers stand in its median)
const CORR = { z0: 126, z1: 138, zc: 132 };
const inCorr = (z0, z1, m = 0) => z1 > CORR.z0 - m && z0 < CORR.z1 + m;
const COAST_ROAD = { z: 34.75, w: 9.5 };          // the shore module's coastal road (z 30..39.5), listed for the traffic
const NS = [[-690, 10], [-612, 12], [-532, 10], [-456, 14], [-382, 10], [-306, 12], [-232, 10], [-160, 14], [-88, 10], [-10, 6], [62, 22], [138, 10], [210, 12], [286, 10], [360, 14], [436, 10], [510, 12], [586, 10], [662, 12]];
const EW = [[CORR.zc, 12], [196, 8], [262, 8], [330, 14], [398, 10], [462, 10], [528, 14], [596, 10], [664, 12]];
const HILL_ROADS = [712, 780, 850, 922, 996, 1070];
const hillRoadZ = (i, x) => HILL_ROADS[i] + 11 * Math.sin(x / 95 + i * 1.7) + 6 * Math.sin(x / 37 + i);

function nsExtent(x, w) {
  if (Math.abs(x + 10) < 1) return [316, 670];
  if (x + w / 2 > PLAZA.x0 && x - w / 2 < PLAZA.x1) return [122, 670];
  return [40, 670];
}
function heightCap(x, z, hw = 0) {
  let cap = 999;
  for (const [cx, cy, cz] of CAMS) {
    const d = Math.hypot(x - cx, z - cz) - hw;
    if (d < 16 && cy < 16) return -1;
    if (d < 70) cap = Math.min(cap, Math.max(5.5, cy - 6 + Math.max(0, d - 18) * 0.25));
  }
  for (const [x0, x1, z0, z1, h] of KEEP_LOW) if (x + hw > x0 && x - hw < x1 && z + hw > z0 && z - hw < z1) cap = Math.min(cap, h);
  if (z < 210 && x > -100 && x < 150) cap = Math.min(cap, 14);
  if (z < 300 && x > -70 && x < 50) cap = Math.min(cap, 10.5);
  return cap;
}
function blocked(x0, z0, x1, z1) {
  if (x1 > PLAZA.x0 - 1 && x0 < PLAZA.x1 + 1 && z0 < PLAZA.z1 + 1) return true;
  if (x1 > LANE.x0 && x0 < LANE.x1 && z1 > LANE.z0 && z0 < LANE.z1) return true;
  if (inCorr(z0, z1, 1)) return true;
  for (const p of [LAYOUT.plazaApe, LAYOUT.plazaLizard]) {
    const cx = Math.max(x0, Math.min(p.c[0], x1)), cz = Math.max(z0, Math.min(p.c[1], z1));
    if (Math.hypot(cx - p.c[0], cz - p.c[1]) < p.r + 8) return true;
  }
  return false;
}
function zoneOf(x, z) {
  if (z > 676) return 'hill';
  if (x < -200 && z < 200) return 'port';
  if (z < 126) return 'sea';
  if (Math.abs(x - 62) < 160 && z > 330 && z < 600) return 'down';
  if (x > -100 && x < 140 && z < 330) return 'low';
  return 'mix';
}
// ---------------------------------------------------------------- building generators (local frame: +z = front)
// Every builder works in a frame centred on the lot (g.frame), half extents hw (local x) and hd (local z).
function parapet(g, hw, hd, y, h, t, col, seed) {
  g.set(K.PLAIN, { col, seed, h: h });
  g.box(-hw, y, -hd, hw, y + h, -hd + t, { top: true }); g.box(-hw, y, hd - t, hw, y + h, hd, { top: true });
  g.box(-hw, y, -hd + t, -hw + t, y + h, hd - t, { top: true }); g.box(hw - t, y, -hd + t, hw, y + h, hd - t, { top: true });
}
function roofStuff(C, g, R, hw, hd, y, o = {}) {
  // stair house, panel water tank on a frame, antennas, condensers
  const seed = R();
  if (o.stair !== false && hw > 5 && hd > 4) {
    const sx = (R() < 0.5 ? -1 : 1) * (hw - 3), sz = (R() - 0.5) * (hd - 3);
    g.set(K.APT, { col: o.col ?? [210, 206, 198], seed, fh: 3, cw: 3, lit: 0.0, style: 4, h: 3.2 });
    g.box(sx - 1.8, y, sz - 1.6, sx + 1.8, y + 3.1, sz + 1.6, { top: false });
    g.set(K.ROOF, { col: [140, 140, 136], seed }); g.top(sx - 1.9, sz - 1.7, sx + 1.9, sz + 1.7, y + 3.1);
  }
  if (R() < (o.tank ?? 0.55)) {
    const tx = (R() - 0.5) * (hw - 3), tz = (R() - 0.5) * (hd - 3);
    const tw = 1.5 + R() * 1.5, td = 1.5 + R() * 1.2, th = 1.5 + R() * 1.0, legs = 1.2 + R() * 1.0;
    g.set(K.TANK, { col: pick(R, [[178, 206, 222], [226, 222, 204], [196, 214, 200], [210, 210, 212]]), seed });
    g.box(tx - tw, y + legs, tz - td, tx + tw, y + legs + th * 2, tz + td, { bottom: true, base: y + legs });
    g.set(K.PLAIN, { col: [90, 92, 96], seed });
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(tx + px * (tw - 0.15) - 0.08, y, tz + pz * (td - 0.15) - 0.08, tx + px * (tw - 0.15) + 0.08, y + legs, tz + pz * (td - 0.15) + 0.08, { top: false });
    g.box(tx - tw, y + legs - 0.15, tz - td, tx + tw, y + legs, tz + td, { bottom: true });
  }
  const [wx, wz] = g.W(0, 0);
  if (R() < (o.antenna ?? 0.4)) {
    const ax = (R() - 0.5) * hw, az = (R() - 0.5) * hd; const [X, Z] = g.W(ax, az); const h = 4 + R() * 6;
    C.lines.seg(X, y, Z, X, y + h, Z, 0.06, [0.05, 0.05, 0.06]);
    for (let k = 0; k < 3; k++) { const yy = y + h * (0.6 + k * 0.14), a = R() * 3; C.lines.seg(X - Math.cos(a) * 0.8, yy, Z - Math.sin(a) * 0.8, X + Math.cos(a) * 0.8, yy, Z + Math.sin(a) * 0.8, 0.03, [0.06, 0.06, 0.07]); }
  }
  if (o.condensers) {
    const n = Math.floor(R() * 5);
    for (let k = 0; k < n; k++) { const [X, Z] = g.W((R() - 0.5) * (hw * 1.6), (R() - 0.5) * (hd * 1.6)); C.props.ac.push([X, y, Z, (g.tf?.ang ?? 0) + Math.round(R() * 4) * Math.PI / 2, 1.3, 1.2, 1.3]); }
  }
  void wx; void wz;
}

function house(C, g, R, hw, hd, base, o = {}) {
  const floors = o.floors ?? (R() < 0.8 ? 2 : 1);
  const fh = 2.75 + R() * 0.3;
  const wallH = floors * fh + 0.45;
  const col = pick(R, WALL_HOUSE), seed = R();
  const style = R() < 0.32 ? 1 : 0;
  const lit = 0.3 + R() * 0.35;
  g.set(K.HOUSE, { seed, fh, cw: 2.6 + R() * 1.4, lit, style, col, h: wallH, fit: true });
  g.box(-hw, base - 0.6, -hd, hw, base + wallH, hd, { top: false, base });
  g.set(K.PLAIN, { col: [128, 124, 116], seed, h: 1 });
  g.box(-hw - 0.04, base - 0.6, -hd - 0.04, hw + 0.04, base + 0.45, hd + 0.04, { top: false, base: base - 0.6 });
  // roof
  const roofCol = pick(R, ROOF_TILE);
  const pitch = 0.42 + R() * 0.22, ov = 0.5 + R() * 0.3, hip = R() < 0.45;
  const ye = base + wallH;
  const flat = R() < 0.12;
  if (flat) {
    g.set(K.ROOF, { col: pick(R, ROOF_FLAT), seed }); g.top(-hw, -hd, hw, hd, ye);
    parapet(g, hw, hd, ye, 0.7, 0.18, shade(col, 0.92), seed);
  } else {
    roof(g, hw, hd, ye, pitch, ov, hip, roofCol, col, seed);
    if (R() < 0.18) { const yr = ye + hd * pitch; g.set(K.SOLAR, { seed }); const z0 = hd * 0.1, z1 = hd * 0.85; g.quad([-hw * 0.7, ye + (hd - z1) * pitch + 0.08, z1, hw * 0.7, ye + (hd - z1) * pitch + 0.08, z1, hw * 0.7, ye + (hd - z0) * pitch + 0.08, z0, -hw * 0.7, ye + (hd - z0) * pitch + 0.08, z0], [0, 0, hw * 1.4, 0, hw * 1.4, (z1 - z0) * 1.15, 0, (z1 - z0) * 1.15]); void yr; }
  }
  // second-floor balcony on the front
  if (floors === 2 && R() < 0.55) {
    const bw = Math.min(hw * 1.6, 3 + R() * 3), bx = (R() - 0.5) * (2 * hw - bw), y = base + fh + 0.45, bd = 0.9 + R() * 0.3;
    g.set(K.PLAIN, { col: shade(col, 0.95), seed }); g.box(bx - bw / 2, y - 0.18, hd, bx + bw / 2, y, hd + bd, { bottom: true });
    g.set(K.RAIL, { col: pick(R, RAILC), seed: R(), cw: bw / 2, style: R() < 0.5 ? 1 : 2, h: 1.1 });
    g.box(bx - bw / 2, y, hd + bd - 0.06, bx + bw / 2, y + 1.05, hd + bd, { base: y });
    if (R() < 0.5) laundry(C, g, R, bx - bw / 2 + 0.3, bx + bw / 2 - 0.3, y + 2.0, hd + bd * 0.5);
  }
  // door canopy + AC unit + antenna
  g.set(K.PLAIN, { col: [70, 72, 78], seed });
  const dx = (R() - 0.5) * (hw * 1.2);
  g.box(dx - 0.9, base + 2.25, hd, dx + 0.9, base + 2.35, hd + 0.7, { bottom: true });
  const [ax, az] = g.W(-hw + 0.9 + R() * (hw * 2 - 1.8), hd + 0.35);
  C.props.ac.push([ax, base, az, g.tf.ang, 1, 1, 1]);
  if (R() < 0.35) { const [X, Z] = g.W(-hw * 0.5, 0); const y0 = ye + hd * pitch; C.lines.seg(X, y0 - 0.5, Z, X, y0 + 2.4, Z, 0.04, [0.08, 0.08, 0.09]); for (let k = 0; k < 4; k++) { const [X1, Z1] = g.W(-hw * 0.5 - 0.7, k * 0.25 - 0.4); const [X2, Z2] = g.W(-hw * 0.5 + 0.7, k * 0.25 - 0.4); C.lines.seg(X1, y0 + 2.2 - k * 0.05, Z1, X2, y0 + 2.2 - k * 0.05, Z2, 0.025, [0.1, 0.1, 0.11]); } }
  return ye + hd * pitch;
}
function roof(g, hw, hd, ye, pitch, ov, hip, roofCol, wallCol, seed) {
  const xo = hw + ov, zo = hd + ov, yeo = ye - ov * pitch, yr = ye + hd * pitch, sl = Math.hypot(zo, yr - yeo);
  const rl = hip ? Math.max(0.2, xo - zo) : xo;
  g.set(K.TILE, { col: roofCol, seed });
  g.quad([xo, yeo, -zo, -xo, yeo, -zo, -rl, yr, 0, rl, yr, 0], [xo, 0, -xo, 0, -rl, sl, rl, sl]);
  g.quad([-xo, yeo, zo, xo, yeo, zo, rl, yr, 0, -rl, yr, 0], [-xo, 0, xo, 0, rl, sl, -rl, sl]);
  if (hip) {
    g.tri([xo, yeo, zo, xo, yeo, -zo, rl, yr, 0], [zo, 0, -zo, 0, 0, sl]);
    g.tri([-xo, yeo, -zo, -xo, yeo, zo, -rl, yr, 0], [-zo, 0, zo, 0, 0, sl]);
  } else {
    g.set(K.PLAIN, { col: shade(wallCol, 0.95), seed, h: 3 });
    g.tri([-hw, ye, -hd, -hw, ye, hd, -hw, yr, 0], [0, 0, 2 * hd, 0, hd, yr - ye]);
    g.tri([hw, ye, hd, hw, ye, -hd, hw, yr, 0], [0, 0, 2 * hd, 0, hd, yr - ye]);
  }
  // fascia + soffit + ridge cap
  const t = 0.16, dark = shade(roofCol, 0.55);
  g.set(K.PLAIN, { col: dark, seed, h: 1 });
  g.wall(xo, -zo, -xo, -zo, yeo - t, yeo); g.wall(-xo, zo, xo, zo, yeo - t, yeo);
  g.set(K.PLAIN, { col: shade(wallCol, 0.7), seed, h: 1 });
  g.quad([-xo, yeo - t, -zo, xo, yeo - t, -zo, xo, ye - t, -hd, -xo, ye - t, -hd], [0, 0, 1, 0, 1, 1, 0, 1]);
  g.quad([xo, yeo - t, zo, -xo, yeo - t, zo, -xo, ye - t, hd, xo, ye - t, hd], [0, 0, 1, 0, 1, 1, 0, 1]);
  if (!hip) {
    g.set(K.PLAIN, { col: dark, seed, h: 1 });
    g.quad([-xo, yeo - t, -zo, -xo, yr - t, 0, -xo, yr, 0, -xo, yeo, -zo], [0, 0, 1, 0, 1, 1, 0, 1]);
    g.quad([-xo, yr - t, 0, -xo, yeo - t, zo, -xo, yeo, zo, -xo, yr, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
    g.quad([xo, yeo - t, zo, xo, yr - t, 0, xo, yr, 0, xo, yeo, zo], [0, 0, 1, 0, 1, 1, 0, 1]);
    g.quad([xo, yr - t, 0, xo, yeo - t, -zo, xo, yeo, -zo, xo, yr, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
  }
  g.set(K.PLAIN, { col: shade(roofCol, 0.7), seed, h: 1 });
  g.box(-rl - 0.05, yr - 0.08, -0.17, rl + 0.05, yr + 0.16, 0.17);
}
function laundry(C, g, R, x0, x1, ytop, z) {
  const [X0, Z0] = g.W(x0, z), [X1, Z1] = g.W(x1, z);
  C.lines.seg(X0, ytop, Z0, X1, ytop, Z1, 0.025, [0.5, 0.5, 0.52]);
  const n = 2 + Math.floor(R() * 4), ang = g.tf ? g.tf.ang : 0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5 + (R() - 0.5) * 0.4) / n; const w = 0.35 + R() * 0.45, h = 0.45 + R() * 0.55;
    const X = X0 + (X1 - X0) * t, Z = Z0 + (Z1 - Z0) * t;
    const c = pick(R, [[0.9, 0.9, 0.88], [0.55, 0.7, 0.9], [0.95, 0.6, 0.65], [0.2, 0.25, 0.4], [0.95, 0.85, 0.4], [0.6, 0.6, 0.62], [0.95, 0.95, 0.95], [0.4, 0.62, 0.45]]);
    C.props.laundry.push([X, ytop - h / 2 - 0.05, Z, ang + (R() - 0.5) * 0.3, w, h, 1, c]);
  }
}

function apartment(C, g, R, hw, hd, base, floors, o = {}) {
  const fh = 2.85 + R() * 0.25;
  const H = floors * fh + 0.5;
  const col = o.col ?? pick(R, WALL_APT), trim = shade(col, R() < 0.5 ? 0.86 : 1.06), seed = R();
  const lit = o.lit ?? (0.25 + R() * 0.3);
  const units = Math.max(1, Math.round((2 * hw) / (5.6 + R() * 1.6))), uw = (2 * hw) / units;
  const bd = 1.15 + R() * 0.45, cd = 1.3;
  const detail = o.detail ?? true;
  const corridor = detail && R() < 0.75 && hd > 4.5;
  const railStyle = Math.floor(R() * 3), railCol = pick(R, RAILC);
  // walls
  g.set(K.APT, { seed, fh, cw: uw / 2, lit, style: 1, col, h: H }); g.wall(-hw, hd, hw, hd, base - 0.5, base + H, base);
  g.set(K.APT, { seed, fh, cw: uw, lit, style: corridor ? 3 : 0, col, h: H }); g.wall(hw, -hd, -hw, -hd, base - 0.5, base + H, base);
  g.set(K.APT, { seed, fh, cw: 3.2, lit, style: 4, col: shade(col, 0.97), h: H, fit: true });
  g.wall(-hw, -hd, -hw, hd, base - 0.5, base + H, base); g.wall(hw, hd, hw, -hd, base - 0.5, base + H, base);
  g.set(K.ROOF, { col: pick(R, ROOF_FLAT), seed }); g.top(-hw, -hd, hw, hd, base + H);
  parapet(g, hw + (detail ? 0 : 0), hd, base + H, 0.9, 0.22, trim, seed);
  if (detail) {
    for (let f = 1; f <= floors; f++) {
      const y = base + f * fh;
      g.set(K.PLAIN, { col: trim, seed, h: 1 });
      g.box(-hw - 0.15, y - 0.2, hd, hw + 0.15, y, hd + bd, { bottom: true });
      if (f === floors) continue;
      g.set(K.RAIL, { col: railCol, seed: R(), cw: uw, style: railStyle, h: 1.1 });
      g.box(-hw - 0.1, y, hd + bd - 0.07, hw + 0.1, y + 1.08, hd + bd, { base: y });
      g.set(K.PLAIN, { col: [226, 224, 216], seed, h: 1 });
      for (let u = 0; u <= units; u++) { const x = -hw + u * uw; g.box(x - 0.05, y, hd, x + 0.05, y + fh - 0.25, hd + bd - 0.08, { top: true }); }
      for (let u = 0; u < units; u++) {
        const x0 = -hw + u * uw;
        if (R() < 0.62) { const [X, Z] = g.W(x0 + 0.55 + R() * (uw - 1.4), hd + bd - 0.55); C.props.ac.push([X, y, Z, g.tf.ang, 1, 1, 1]); }
        if (R() < 0.3) laundry(C, g, R, x0 + 0.3, x0 + uw - 0.3, y + 2.15, hd + bd * 0.45);
      }
      if (corridor) {
        g.set(K.PLAIN, { col: trim, seed, h: 1 });
        g.box(-hw, y - 0.22, -hd - cd, hw, y, -hd, { bottom: true });
        g.set(K.LOUVER, { col: shade(trim, 1.02), seed, h: 1.2 });
        g.box(-hw, y, -hd - cd, hw, y + 1.15, -hd - cd + 0.16, { base: y });
      }
    }
    if (corridor) {
      g.set(K.PLAIN, { col: trim, seed, h: 1 }); g.box(-hw, base + floors * fh - 0.22, -hd - cd, hw, base + floors * fh, -hd, { bottom: true });
      const sx = R() < 0.5 ? -hw - 2.6 : hw;
      g.set(K.APT, { seed, fh, cw: 2.6, lit: 0.6, style: 4, col: shade(col, 0.92), h: H + 1.5, fit: true });
      g.box(sx, base - 0.5, -hd - cd - 1.2, sx + 2.6, base + H + 1.5, -hd + 1.2, { top: false, base });
      g.set(K.ROOF, { col: [140, 140, 136], seed }); g.top(sx, -hd - cd - 1.2, sx + 2.6, -hd + 1.2, base + H + 1.5);
    }
  }
  roofStuff(C, g, R, hw, hd, base + H, { col: shade(col, 0.95), condensers: false, tank: detail ? 0.6 : 0.3 });
  if (o.billboard) billboard(C, g, R, hw, hd, base + H);
  return base + H;
}

function billboard(C, g, R, hw, hd, y) {
  const W = Math.min(2 * hw - 1, 8 + R() * 8), H = 3.5 + R() * 3, z = (R() < 0.5 ? -1 : 1) * (hd * 0.4), legs = 2 + R() * 2;
  const seed = R(), col = pick(R, SIGN_COL);
  g.set(K.BOARD, { col, seed, tint: W * 10, h: H });
  g.wall(-W / 2, z + 0.2, W / 2, z + 0.2, y + legs, y + legs + H, y + legs); // faces +z... (A->B gives normal -z? see wall rule)
  g.wall(W / 2, z - 0.2, -W / 2, z - 0.2, y + legs, y + legs + H, y + legs);
  g.set(K.PLAIN, { col: [60, 62, 66], seed, h: 1 });
  g.top(-W / 2, z - 0.2, W / 2, z + 0.2, y + legs + H);
  g.box(-W / 2 - 0.1, y + legs - 0.1, z - 0.25, W / 2 + 0.1, y + legs, z + 0.25, { bottom: true });
  for (let k = 0; k <= 4; k++) { const [X, Z] = g.W(-W / 2 + (W * k) / 4, z); C.lines.seg(X, y, Z, X, y + legs, Z, 0.12, [0.12, 0.12, 0.13]); }
}

function mixed(C, g, R, hw, hd, base, floors, o = {}) {
  const fh = 3.0 + R() * 0.2, sh = 4.2;
  const H = sh + (floors - 1) * fh + 0.4;
  const col = pick(R, WALL_APT), seed = R(), lit = 0.35 + R() * 0.35;
  g.set(K.SHOP, { seed, fh, cw: 2.4 + R(), lit, col, h: H }); g.wall(-hw, hd, hw, hd, base - 0.5, base + H, base);
  g.set(K.APT, { seed, fh, cw: 3, lit, style: 0, col, h: H, fit: true }); g.wall(hw, -hd, -hw, -hd, base - 0.5, base + H, base);
  g.set(K.APT, { seed, fh, cw: 3.4, lit, style: 4, col: shade(col, 0.95), h: H, fit: true });
  g.wall(-hw, -hd, -hw, hd, base - 0.5, base + H, base); g.wall(hw, hd, hw, -hd, base - 0.5, base + H, base);
  g.set(K.ROOF, { col: pick(R, ROOF_FLAT), seed }); g.top(-hw, -hd, hw, hd, base + H);
  parapet(g, hw, hd, base + H, 0.8, 0.2, shade(col, 0.88), seed);
  // awning
  if (R() < 0.7) {
    const ac = pick(R, [[200, 40, 40], [40, 110, 70], [30, 70, 140], [230, 150, 40], [120, 60, 40], [70, 70, 75]]);
    g.set(K.AWNING, { col: ac, seed: R() });
    const y0 = base + 3.15, d = 1.1 + R() * 0.5;
    g.quad([-hw + 0.1, y0 - 0.55, hd + d, hw - 0.1, y0 - 0.55, hd + d, hw - 0.1, y0, hd, -hw + 0.1, y0, hd], [0, 0, 2 * hw, 0, 2 * hw, d, 0, d]);
    g.wall(-hw + 0.1, hd + d, hw - 0.1, hd + d, y0 - 0.85, y0 - 0.55, y0 - 0.85);
    g.quad([hw - 0.1, y0 - 0.55, hd + d, -hw + 0.1, y0 - 0.55, hd + d, -hw + 0.1, y0, hd, hw - 0.1, y0, hd], [0, 0, 1, 0, 1, 1, 0, 1]);
  }
  // vertical sign at a front corner
  if (R() < 0.75 && floors >= 2) {
    const s = R() < 0.5 ? -1 : 1, x = s * (hw - 0.6), sw = 0.9 + R() * 0.6, shh = Math.min(H - 5, 3 + R() * 6), y0 = base + 4.6;
    const scol = pick(R, SIGN_COL), sseed = R();
    g.set(K.SIGN, { col: scol, seed: sseed, cw: sw, h: shh, style: R() < 0.85 ? 0 : 1 });
    g.box(x - 0.18, y0, hd + 0.15, x + 0.18, y0 + shh, hd + 0.15 + sw, { base: y0 });
  }
  roofStuff(C, g, R, hw, hd, base + H, { col: shade(col, 0.95), condensers: true, tank: 0.5 });
  if (o.billboard || R() < 0.12) billboard(C, g, R, hw, hd, base + H);
  return base + H;
}

function tower(C, g, R, hw, hd, base, floors, o = {}) {
  const hotel = o.hotel ?? R() < 0.35;
  const fh = hotel ? 3.2 : 3.8;
  const pod = 2, podH = 4.6 * pod;
  const H = podH + (floors - pod) * fh;
  const seed = R();
  const glass = pick(R, GLASS), col = pick(R, WALL_APT);
  const lit = hotel ? 0.35 + R() * 0.25 : 0.45 + R() * 0.3;
  // podium with shop fronts
  const pw = hw + 2, pd = hd + 2;
  g.set(K.SHOP, { seed, fh: 4.6, cw: 3, lit: 0.8, col: shade(col, 0.9), h: podH });
  g.box(-pw, base - 0.5, -pd, pw, base + podH, pd, { top: false, base });
  g.set(K.ROOF, { col: [150, 150, 146], seed }); g.top(-pw, -pd, pw, pd, base + podH);
  // shaft with chamfered corners
  const c = Math.min(hw, hd) * 0.18;
  const pts = [[hw - c, -hd], [-hw + c, -hd], [-hw, -hd + c], [-hw, hd - c], [-hw + c, hd], [hw - c, hd], [hw, hd - c], [hw, -hd + c]];
  const y0 = base + podH, y1 = base + H;
  for (let i = 0; i < 8; i++) {
    const a = pts[i], b = pts[(i + 1) % 8];
    if (hotel) g.set(K.OFFICE, { seed, fh, cw: 3.3, lit, style: 1, col, h: H, fit: true });
    else g.set(K.OFFICE, { seed, fh, cw: 1.6, lit, style: 0, col: glass, h: H, fit: true });
    g.wall(a[0], a[1], b[0], b[1], y0, y1, y0);
  }
  // crown
  const cw = hw - 1.5, cdd = hd - 1.5, ch = 4.5;
  g.set(K.LOUVER, { col: [200, 200, 198], seed, h: ch }); g.box(-cw, y1, -cdd, cw, y1 + ch, cdd, { top: false, base: y1 });
  g.set(K.ROOF, { col: [128, 130, 128], seed }); g.top(-hw, -hd, hw, hd, y1); g.top(-cw, -cdd, cw, cdd, y1 + ch);
  parapet(g, hw, hd, y1, 1.1, 0.25, shade(hotel ? col : [170, 176, 180], 0.95), seed);
  // a sign band on the crown
  const scol = pick(R, SIGN_COL);
  g.set(K.SIGN, { col: scol, seed: R(), cw: 2.6, h: 2.6, style: 0 });
  g.wall(-cw * 0.7, cdd + 0.05, cw * 0.7, cdd + 0.05, y1 + 1.0, y1 + 3.6, y1 + 1.0);
  g.wall(cw * 0.7, -cdd - 0.05, -cw * 0.7, -cdd - 0.05, y1 + 1.0, y1 + 3.6, y1 + 1.0);
  // mast + aviation lights
  const [X, Z] = g.W(cw * 0.5, 0);
  const mh = 8 + R() * 10;
  C.lines.seg(X, y1 + ch, Z, X, y1 + ch + mh, Z, 0.25, [0.12, 0.12, 0.13]);
  C.props.av.push([X, y1 + ch + mh, Z]);
  for (const [px, pz] of [[-hw, -hd], [hw, hd]]) { const [x2, z2] = g.W(px * 0.95, pz * 0.95); C.props.av.push([x2, y1 + 1.2, z2]); }
  roofStuff(C, g, R, cw, cdd, y1 + ch, { stair: false, condensers: true, tank: 0.3, antenna: 0.6 });
  return y1 + ch;
}

function warehouse(C, g, R, hw, hd, base) {
  const H = 7 + R() * 6, seed = R();
  const col = pick(R, [[150, 170, 186], [206, 200, 186], [170, 120, 96], [120, 140, 150], [190, 196, 200], [96, 120, 110]]);
  g.set(K.METAL, { col, seed, style: 1, h: H }); g.box(-hw, base - 0.5, -hd, hw, base + H, hd, { top: false, base });
  const pitch = 0.18;
  g.set(K.METAL, { col: shade(col, 0.8), seed, h: 1 });
  const yr = base + H + hd * pitch;
  g.quad([hw + 0.4, base + H - 0.06, -hd - 0.4, -hw - 0.4, base + H - 0.06, -hd - 0.4, -hw - 0.4, yr, 0, hw + 0.4, yr, 0], [0, 0, 2 * hw, 0, 2 * hw, hd, 0, hd]);
  g.quad([-hw - 0.4, base + H - 0.06, hd + 0.4, hw + 0.4, base + H - 0.06, hd + 0.4, hw + 0.4, yr, 0, -hw - 0.4, yr, 0], [0, 0, 2 * hw, 0, 2 * hw, hd, 0, hd]);
  g.set(K.METAL, { col, seed, h: 1 });
  g.tri([-hw, base + H, -hd, -hw, base + H, hd, -hw, yr, 0], [0, 0, 2 * hd, 0, hd, yr - base - H]);
  g.tri([hw, base + H, hd, hw, base + H, -hd, hw, yr, 0], [0, 0, 2 * hd, 0, hd, yr - base - H]);
  g.set(K.SIGN, { col: pick(R, SIGN_COL), seed: R(), cw: 2.2, h: 2.2, style: 1 });
  g.wall(-hw * 0.6, hd + 0.05, hw * 0.6, hd + 0.05, base + H - 2.8, base + H - 0.6, base + H - 2.8);
  return yr;
}
// ---------------------------------------------------------------- props: shared geometry and canvas textures
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function acFront() {
  return canvasTex(128, 96, (x, w, h) => {
    x.fillStyle = '#e4e2dc'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#2a2b2e'; x.beginPath(); x.arc(w * 0.38, h * 0.5, h * 0.36, 0, 7); x.fill();
    x.strokeStyle = '#8a8c90'; x.lineWidth = 2; for (let r = 6; r < h * 0.36; r += 5) { x.beginPath(); x.arc(w * 0.38, h * 0.5, r, 0, 7); x.stroke(); }
    x.fillStyle = '#b8b6b0'; x.fillRect(w * 0.78, h * 0.15, w * 0.14, h * 0.7);
  });
}
function vendFront() {
  return canvasTex(64, 128, (x, w, h) => {
    x.fillStyle = '#f4f6ff'; x.fillRect(0, 0, w, h);
    const cols = ['#e33', '#38f', '#fc2', '#3c6', '#f6a', '#fff', '#a52', '#2bd'];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { x.fillStyle = cols[(r * 7 + i * 3) % cols.length]; x.fillRect(4 + i * 9.5, 12 + r * 18, 6, 12); }
    x.fillStyle = '#222'; x.fillRect(6, 92, w - 12, 10); x.fillStyle = '#666'; x.fillRect(w - 18, 84, 10, 6);
  });
}

// ---------------------------------------------------------------- the module
export default class City {
  constructor(ctx) {
    this.ctx = ctx;
    this.root = new THREE.Group(); this.root.name = 'city';
    ctx.scene.add(this.root);
    this.groundY = groundY;
    this.lots = []; this.roads = []; this.strips = [];
    const t0 = performance.now();
    this.mat = this.facadeMaterial();
    const C = this.C = { lines: new Lines(), props: { ac: [], laundry: [], av: [], lamps: [], poles: [], signals: [], vend: [] }, chunks: new Map(), trees: [], fronts: [] };
    this.ground = new Geo();       // roads, pads, plaza (no shadow casting)
    const steps = [['roads', () => this.buildRoads()], ['plaza', () => this.buildPlaza()], ['blocks', () => this.buildBlocks()], ['hill', () => this.buildHill()], ['shrine', () => this.buildShrine()],
      ['poles', () => this.buildPoles()], ['laneFill', () => this.buildLaneFill()], ['terrain', () => this.buildTerrain()], ['forest', () => this.buildForest()], ['meshes', () => this.buildMeshes()], ['trees', () => this.buildTrees()]];
    this.timing = {};
    for (const [n, f] of steps) { const a = performance.now(); try { f(); } catch (e) { console.log(`[city] ${n} failed: ${String(e.stack || e).slice(0, 900)}`); } this.timing[n] = Math.round(performance.now() - a); }
    this.buildMs = Math.round(performance.now() - t0);
    console.log('[film] city built in ' + this.buildMs + ' ms ' + JSON.stringify(this.timing) + ' tris ' + this.tris + ' ' + JSON.stringify(this.counts) + ' forest ' + this.forestCount + ' trees ' + this.treeCount);
  }

  chunk(x, z) {
    const k = `${Math.floor((x + 900) / 240)}_${Math.floor((z + 100) / 240)}`;
    let g = this.C.chunks.get(k); if (!g) { g = new Geo(); this.C.chunks.set(k, g); } return g;
  }

  facadeMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.0, envMapIntensity: 1.0 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + FACADE_VERT_PARS)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + FACADE_VERT_MAIN);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FACADE_FRAG_PARS)
        .replace('#include <color_fragment>', '#include <color_fragment>\n  Fac FF = cityFacade(); diffuseColor.rgb = FF.alb;\n')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  roughnessFactor = FF.rough; metalnessFactor = FF.metal;\n')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = cityBump(-vViewPosition, normal, FF.bh, faceDirection);\n')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += FF.emit;\n');
    };
    m.customProgramCacheKey = () => 'cityFacade3';
    return m;
  }

  // ------------------------------------------------------------ roads (strips draped on the terrain)
  roadStrip(xa, za, xb, zb, w, flags, seed = 0.5) {
    const g = this.ground, L = Math.hypot(xb - xa, zb - za); if (L < 0.5) return;
    const dx = (xb - xa) / L, dz = (zb - za) / L, nx = -dz, nz = dx;
    g.set(K.ROAD, { seed, tint: w * 10, style: flags, h: L / 2 });
    const n = Math.max(1, Math.ceil(L / 24));
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * L, t1 = ((i + 1) / n) * L;
      const p = (t, s) => { const x = xa + dx * t + nx * s, z = za + dz * t + nz * s; return [x, groundY(x, z) + 0.03, z]; };
      const a = p(t0, -w / 2), b = p(t0, w / 2), c = p(t1, w / 2), d = p(t1, -w / 2);
      this.gquad(g, [...a, ...b, ...c, ...d], [0, t0, w, t0, w, t1, 0, t1]);
    }
    this.strips.push({ a: [xa, za], b: [xb, zb], w, width: w });
  }
  gquad(g, p, t) {   // ground quad: make sure it faces up
    const e1x = p[3] - p[0], e1z = p[5] - p[2], e2x = p[9] - p[0], e2z = p[11] - p[2];
    if (e1z * e2x - e1x * e2z < 0) g.quad([p[0], p[1], p[2], p[9], p[10], p[11], p[6], p[7], p[8], p[3], p[4], p[5]], [t[0], t[1], t[6], t[7], t[4], t[5], t[2], t[3]]);
    else g.quad(p, t);
  }
  buildRoads() {
    const ewAt = (z) => EW.filter(([ez]) => Math.abs(ez - z) < 0.1)[0];
    // north-south
    for (const [x, w] of NS) {
      const [zA, zB] = nsExtent(x, w);
      const cr = EW.filter(([z]) => z > zA && z < zB && !(z > LANE.z0 - 6 && z < LANE.z1 + 6 && x > LANE.x0 && x < LANE.x1)).sort((a, b) => a[0] - b[0]);
      let z = zA, prevX = zA > 100 && zA !== 40;
      for (const [cz, cw] of cr) {
        const e = cz - cw / 2;
        this.roadStrip(x, z, x, e, w, (prevX ? 1 : 0) | 2 | (w >= 12 ? 4 : 0) | (w >= 14 ? 8 : 0), 0.3);
        this.roadStrip(x, cz - cw / 2, x, cz + cw / 2, w, 16, 0.6);
        z = cz + cw / 2; prevX = true;
      }
      this.roadStrip(x, z, x, zB, w, (prevX ? 1 : 0) | (w >= 12 ? 4 : 0) | (w >= 14 ? 8 : 0), 0.3);
    }
    // east-west
    for (const [z, w] of EW) {
      const gap = z - w / 2 > LANE.z0 - 6 && z < LANE.z1 + 6;     // the viaduct road (z 126..138) runs across the lane's mouth
      const xs = NS.filter(([x, nw]) => { const [a, b] = nsExtent(x, nw); return z > a && z < b; }).map(([x, nw]) => [x, nw]).sort((a, b) => a[0] - b[0]);
      const cuts = [[-720, 0]];
      for (const c of xs) cuts.push(c);
      cuts.push([720, 0]);
      for (let i = 0; i < cuts.length - 1; i++) {
        let a = cuts[i][0] + cuts[i][1] / 2, b = cuts[i + 1][0] - cuts[i + 1][1] / 2;
        const fl = (cuts[i][1] ? 1 : 0) | (cuts[i + 1][1] ? 2 : 0) | (w >= 12 ? 4 : 0) | (w >= 14 ? 8 : 0);
        if (gap && a < LANE.x1 && b > LANE.x0) {
          if (LANE.x0 - a > 2) this.roadStrip(a, z, LANE.x0, z, w, fl & ~2, 0.5);
          if (b - LANE.x1 > 2) this.roadStrip(LANE.x1, z, b, z, w, fl & ~1, 0.5);
          continue;
        }
        this.roadStrip(a, z, b, z, w, fl, 0.5);
      }
    }
    void ewAt;
    // the viaduct road: a low planted median under the deck, broken at every crossing (the piers stand in it)
    {
      const g = this.ground, zc = CORR.zc;
      const xs = NS.filter(([x, nw]) => { const [a, b] = nsExtent(x, nw); return zc > a && zc < b; }).map(([x, nw]) => [x - nw / 2 - 3, x + nw / 2 + 3]).sort((p, q) => p[0] - q[0]);
      let xa = -716;
      for (const [c0, c1] of [...xs, [716, 720]]) {
        const xb = c0;
        if (xb - xa > 6) {
          g.set(K.PLAIN, { col: [170, 166, 158], seed: 0.4, h: 1 });
          g.box(xa, -0.1, zc - 1.75, xb, 0.24, zc + 1.75, { top: false });
          g.set(K.GRASS, { seed: 0.6 });
          g.top(xa + 0.15, zc - 1.6, xb - 0.15, zc + 1.6, 0.24);
        }
        xa = c1;
      }
    }
    // hillside roads: wiggly, draped
    for (let i = 0; i < HILL_ROADS.length; i++) {
      const pts = []; for (let x = -720; x <= 720; x += 12) pts.push([x, hillRoadZ(i, x)]);
      for (let k = 0; k < pts.length - 1; k++) this.roadStrip(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 6.5, 0, 0.7);
    }
    // the lane's tail and a road up the hill on the avenue axis is the shrine stair (built in buildShrine)
    this.listRoads();
  }
  // Public road list for the traffic (life module): whole straight runs (crossings included) with both w and width,
  // clipped to flat ground (cars sit at y = 0), plus the shore module's coastal road. The hill roads wiggle up the
  // slope and are left out. Fields: a, b ([x, z]), w = width (metres), lanes 2, prom (coastal road), viaduct (under the rail).
  listRoads() {
    const out = [];
    const push = (xa, za, xb, zb, w, extra = {}) => {
      const L = Math.hypot(xb - xa, zb - za), n = Math.max(1, Math.ceil(L / 8));
      const P = (u) => [xa + (xb - xa) * u, za + (zb - za) * u];
      let s0 = null;
      for (let i = 0; i <= n; i++) {
        const u = i / n, [x, z] = P(u), ok = groundY(x, z) < 0.35;
        if (ok && s0 === null) s0 = u;
        if (s0 !== null && (!ok || i === n)) {
          const u1 = ok ? u : (i - 1) / n;
          if ((u1 - s0) * L > 40) out.push({ a: P(s0), b: P(u1), w, width: w, lanes: 2, ...extra });
          s0 = null;
        }
      }
    };
    push(-1500, COAST_ROAD.z, 1500, COAST_ROAD.z, COAST_ROAD.w, { prom: true });
    for (const [x, w] of NS) { const [a, b] = nsExtent(x, w); push(x, a, x, b, w); }
    for (const [z, w] of EW) {
      const gap = z - w / 2 > LANE.z0 - 6 && z < LANE.z1 + 6, extra = Math.abs(z - CORR.zc) < 0.1 ? { viaduct: true } : {};
      if (gap) { push(-720, z, LANE.x0, z, w, extra); push(LANE.x1, z, 720, z, w, extra); } else push(-720, z, 720, z, w, extra);
    }
    this.roads = out;
  }

  // ------------------------------------------------------------ plaza: one paved, marked surface over both plazas
  buildPlaza() {
    const g = this.ground; g.set(K.PLAZA, { seed: 0.4 });
    const { x0, x1, z0, z1 } = PLAZA, s = 6;
    const ze = CORR.z0;                 // the paving runs up to the viaduct road's north edge
    for (let x = x0; x < x1; x += s) for (let z = z0; z < ze - 0.01; z += s) {
      const xb = Math.min(x1, x + s), zb = Math.min(ze, z + s);
      g.top(x, z, xb, zb, 0.035);
    }
    // curbs along the plaza's east and west ends
    g.set(K.PLAIN, { col: [176, 174, 168], seed: 0.2, h: 1 });
    g.box(x0 - 0.4, -0.2, z0, x0, 0.15, ze); g.box(x1, -0.2, z0, x1 + 0.4, 0.15, ze);
    void z1;
  }

  // ------------------------------------------------------------ blocks, lots, buildings
  buildBlocks() {
    const xs = NS.slice().sort((a, b) => a[0] - b[0]);
    const edges = [[-760, 0], ...xs.filter(([x]) => Math.abs(x + 10) > 1), [760, 0]];
    const zs = [[34, 0], ...EW, [676, 0]];
    let bi = 0;
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < edges.length - 1; i++) {
      let X0 = edges[i][0] + edges[i][1] / 2, X1 = edges[i + 1][0] - edges[i + 1][1] / 2;
      const Z0 = zs[j][0] + zs[j][1] / 2 + (j === 0 ? 6 : 0), Z1 = zs[j + 1][0] - zs[j + 1][1] / 2;
      const pads = [];
      // the lane-tail road (x=-10, z>316) splits blocks below the lane
      const split = (a, b) => { if (Z0 >= 316 && a < -13 && b > -7) return [[a, -13], [-7, b]]; return [[a, b]]; };
      for (const [a, b] of split(X0, X1)) {
        if (Z1 > PLAZA.z0 && Z0 < PLAZA.z1 + 2 && b > PLAZA.x0 && a < PLAZA.x1) { if (a < PLAZA.x0 - 4) pads.push([a, Z0, PLAZA.x0 - 4, Z1]); if (b > PLAZA.x1 + 4) pads.push([PLAZA.x1 + 4, Z0, b, Z1]); continue; }
        if (Z1 > LANE.z0 && Z0 < LANE.z1 && b > LANE.x0 && a < LANE.x1) { if (LANE.x0 - a > 6) pads.push([a, Z0, LANE.x0, Z1]); if (b - LANE.x1 > 6) pads.push([LANE.x1, Z0, b, Z1]); continue; }
        pads.push([a, Z0, b, Z1]);
      }
      for (const p of pads) this.fillPad(p, bi++);
    }
  }
  fillPad([X0, Z0, X1, Z1], bi) {
    const R = mulberry(1000 + bi * 7919);
    const g0 = this.ground;
    const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
    const park = (cx > -153 && cx < -93 && cz > 262 && cz < 330) || (cx > 286 && cx < 360 && cz > 398 && cz < 462) || (cx > -456 && cx < -382 && cz > 528 && cz < 596);
    g0.set(park ? K.GRASS : K.PAVE, { col: [128, 124, 118], seed: R() });
    g0.top(X0, Z0, X1, Z1, 0.15);
    g0.set(K.PLAIN, { col: [182, 180, 174], seed: 0.3, h: 1 });
    g0.wall(X1, Z0, X0, Z0, -0.3, 0.15); g0.wall(X0, Z0, X0, Z1, -0.3, 0.15); g0.wall(X0, Z1, X1, Z1, -0.3, 0.15); g0.wall(X1, Z1, X1, Z0, -0.3, 0.15);
    if (park) { this.makePark(X0, Z0, X1, Z1, R); return; }
    const inset = 2.6;
    const x0 = X0 + inset, x1 = X1 - inset, z0 = Z0 + inset, z1 = Z1 - inset;
    const bw = x1 - x0, bd = z1 - z0; if (bw < 7 || bd < 7) return;
    const zone = zoneOf(cx, cz);
    const alongX = bw >= bd, depth = alongX ? bd : bw, length = alongX ? bw : bd;
    const rows = depth > 38 ? 2 : 1;
    for (let r = 0; r < rows; r++) {
      let pos = 0;
      while (pos < length - 5) {
        const type = this.pickType(zone, R, depth / rows);
        const want = { house: 8 + R() * 4.5, apt: 16 + R() * 14, mixed: 8 + R() * 8, tower: 26 + R() * 12, ware: 26 + R() * 26, hotel: 30 + R() * 24 }[type];
        let end = Math.min(length, pos + want); if (length - end < 7) end = length;
        let lx0, lx1, lz0, lz1, front;
        if (alongX) { lx0 = x0 + pos; lx1 = x0 + end; if (rows === 2) { lz0 = r === 0 ? z0 : z0 + bd / 2; lz1 = r === 0 ? z0 + bd / 2 : z1; front = r === 0 ? 'n' : 's'; } else { lz0 = z0; lz1 = z1; front = R() < 0.5 ? 'n' : 's'; } }
        else { lz0 = z0 + pos; lz1 = z0 + end; if (rows === 2) { lx0 = r === 0 ? x0 : x0 + bw / 2; lx1 = r === 0 ? x0 + bw / 2 : x1; front = r === 0 ? 'w' : 'e'; } else { lx0 = x0; lx1 = x1; front = R() < 0.5 ? 'w' : 'e'; } }
        this.makeLot(type, lx0, lz0, lx1, lz1, front, zone, R);
        pos = end;
      }
    }
  }
  pickType(zone, R, depth) {
    const u = R();
    if (zone === 'low') return u < 0.74 ? 'house' : u < 0.88 ? 'apt' : 'mixed';
    if (zone === 'mix') return u < 0.4 ? 'apt' : u < 0.7 ? 'house' : u < 0.94 ? 'mixed' : (depth > 26 ? 'tower' : 'apt');
    if (zone === 'down') return u < 0.34 && depth > 26 ? 'tower' : u < 0.74 ? 'mixed' : 'apt';
    if (zone === 'sea') return u < 0.62 ? 'hotel' : (depth > 26 ? 'tower' : 'apt');
    if (zone === 'port') return u < 0.72 ? 'ware' : 'mixed';
    return 'house';
  }
  makeLot(type, x0, z0, x1, z1, front, zone, R) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (blocked(x0, z0, x1, z1)) return;
    const W = x1 - x0, D = z1 - z0;
    let ang = { n: Math.PI, s: 0, w: Math.PI / 2, e: -Math.PI / 2 }[front];
    let hw = (front === 'n' || front === 's') ? W / 2 : D / 2, hd = (front === 'n' || front === 's') ? D / 2 : W / 2;
    // apartments in east-west rows face south (sun side) or the sea
    if ((type === 'apt' || type === 'hotel') && (front === 'n' || front === 's')) ang = zone === 'sea' ? Math.PI : 0;
    const cap = heightCap(cx, cz, Math.max(hw, hd) * 0.7);
    if (cap < 0) { this.ground.set(K.GRASS, { seed: R() }); this.ground.top(x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, 0.165); for (let k = 0; k < 2; k++) this.C.trees.push({ kind: 'broadleaf', x: x0 + 2 + R() * (W - 4), z: z0 + 2 + R() * (D - 4), height: 5 + R() * 3, seed: R() * 1000 }); return; }
    const g = this.chunk(cx, cz);
    const sb = { house: [1.6, 0.55, 0.8], apt: [1.8, 1.4, 1.2], mixed: [0.3, 0.15, 0.6], tower: [3, 2.5, 2.5], ware: [3, 2, 2], hotel: [2.5, 2, 2] }[type];
    const lhw = hw - sb[1], lhd = hd - (sb[0] + sb[2]) / 2, oz = (sb[2] - sb[0]) / 2;
    if (lhw < 2.5 || lhd < 2.5) return;
    const c = Math.cos(ang), s = Math.sin(ang);
    const ox = cx - s * oz, ozw = cz + c * oz;
    g.frame(ox, ozw, ang);
    const base = 0.15;
    const dist = Math.hypot(cx - 0, (cz - 220) * 1.2);
    let top = 0;
    const floorsBy = (lo, hi) => Math.floor(lo + R() * (hi - lo + 1));
    const capF = (fh) => Math.max(1, Math.floor((cap - 1.5) / fh));
    const at = (zc, fn) => { const [wx, wz] = g.W(0, zc); g.frame(wx, wz, ang); const r = fn(); g.frame(ox, ozw, ang); return r; };
    const houseAt = (zc, dd, floors) => at(zc, () => {
      const ww = Math.min(lhw, 4.2 + R() * 2.2), d2 = Math.min(dd, 5.6);
      const tp = house(this.C, g, R, ww, d2, base, { floors });
      if (R() < 0.2) { const [tx, tz] = g.W((R() - 0.5) * hw, d2 + 0.8); this.C.trees.push({ kind: R() < 0.5 ? 'broadleaf' : 'pine', x: tx, z: tz, height: 4 + R() * 3, seed: R() * 1000 }); }
      return tp;
    });
    const fillBehind = (zFront, depth) => {      // houses in the depth left behind a bigger building
      const k = Math.floor(depth / 11); if (k < 1) return;
      const seg = depth / k;
      for (let i = 0; i < k; i++) { const zc = zFront - seg * (i + 0.5); const fl = cap < 6.5 ? 1 : undefined; houseAt(zc, seg / 2 - 0.7, fl); }
    };
    if (type === 'house' || (cap < 7.5 && type !== 'ware')) {
      const k = Math.max(1, Math.floor((2 * lhd) / 11)), seg = (2 * lhd) / k;
      for (let i = 0; i < k; i++) top = Math.max(top, houseAt(lhd - seg * (i + 0.5), seg / 2 - 0.7, cap < 6.5 ? 1 : undefined));
      if (zone !== 'down' && R() < 0.7) { g.set(K.BLOCK, { col: pick(R, [[178, 176, 170], [160, 156, 150], [196, 190, 180]]), seed: R(), h: 1.3 }); g.box(-hw + 0.3, base, lhd + 0.4, -1.2, base + 1.3, lhd + 0.55, { base }); g.box(1.2, base, lhd + 0.4, hw - 0.3, base + 1.3, lhd + 0.55, { base }); }
      if (R() < 0.14) { const [vx, vz] = g.W(hw - 1.2, lhd + 1.0); this.C.props.vend.push([vx, base, vz, ang]); }
    } else if (type === 'apt' || type === 'hotel') {
      const hotel = type === 'hotel';
      const fl = Math.min(capF(3), hotel ? floorsBy(8, 15) : zone === 'low' ? floorsBy(3, 4) : zone === 'down' ? floorsBy(6, 12) : floorsBy(4, 10));
      const ahd = Math.max(3.5, Math.min(lhd - 1.4, hotel ? 8 : 7 + R() * 3));
      const zc = lhd - (ahd + 1.6);
      top = at(zc, () => apartment(this.C, g, R, lhw - 1.4, ahd, base, fl, hotel ? { detail: dist < 700, lit: 0.45, col: pick(R, [[240, 236, 228], [226, 214, 196], [214, 220, 222], [236, 222, 204], [210, 170, 140]]), billboard: R() < 0.25 } : { detail: dist < 620, billboard: R() < 0.07 }));
      fillBehind(zc - ahd - 1.6, 2 * lhd - (2 * ahd + 3.2));
    } else if (type === 'mixed') {
      const fl = Math.min(capF(3.1), zone === 'down' ? floorsBy(4, 8) : zone === 'port' ? floorsBy(2, 3) : floorsBy(2, 5));
      const mhd = Math.min(lhd, 5.5 + R() * 3.5);
      top = at(lhd - mhd, () => mixed(this.C, g, R, lhw, mhd, base, fl));
      fillBehind(lhd - 2 * mhd - 0.6, 2 * lhd - 2 * mhd - 0.6);
    } else if (type === 'tower') {
      const fl = Math.min(capF(3.6), zone === 'sea' ? floorsBy(12, 20) : floorsBy(12, 26));
      const thd = Math.min(lhd - 2.4, 15);
      if (fl < 6) top = apartment(this.C, g, R, lhw - 1.4, lhd - 1.3, base, Math.min(fl, capF(3)), {});
      else top = at(lhd - thd - 2.4, () => tower(this.C, g, R, Math.min(lhw - 2.4, 16), thd, base, fl, { hotel: zone === 'sea' ? true : undefined }));
    } else if (type === 'ware') {
      top = warehouse(this.C, g, R, lhw, lhd, base);
    }
    const [fx, fz] = g.W(0, lhd);
    this.C.fronts.push([fx, Math.min(top - 1, 6), fz]);
    this.lots.push({ x0, z0, x1, z1, top, type });
    g.noframe();
  }
  makePark(X0, Z0, X1, Z1, R) {
    const g = this.ground;
    g.set(K.PAVE, { col: [196, 184, 160], seed: R() });
    const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
    g.top(cx - 1.6, Z0, cx + 1.6, Z1, 0.17); g.top(X0, cz - 1.6, X1, cz + 1.6, 0.171);
    for (let x = X0 + 4; x < X1 - 3; x += 7 + R() * 4) for (let z = Z0 + 4; z < Z1 - 3; z += 7 + R() * 4) {
      if (Math.abs(x - cx) < 3 || Math.abs(z - cz) < 3) continue;
      if (R() < 0.6) this.C.trees.push({ kind: R() < 0.75 ? 'broadleaf' : 'pine', x: x + (R() - 0.5) * 3, z: z + (R() - 0.5) * 3, height: 6 + R() * 6, seed: R() * 1000, y: 0.15 });
    }
  }

  // ------------------------------------------------------------ hillside houses along the contour roads
  buildHill() {
    const R = mulberry(777);
    const occ = this.occ = new Set();
    const mark = (x, z, r) => { for (let a = Math.floor((x - r) / 10); a <= Math.floor((x + r) / 10); a++) for (let b = Math.floor((z - r) / 10); b <= Math.floor((z + r) / 10); b++) occ.add(a + ',' + b); };
    const rows = [{ zf: (x) => 664, side: [1] }];
    for (let i = 0; i < HILL_ROADS.length; i++) rows.push({ zf: (x) => hillRoadZ(i, x), side: [-1, 1] });
    for (const row of rows) {
      for (const sd of row.side) {
        let x = -700 + R() * 8;
        while (x < 700) {
          const step = 10 + R() * 5;
          const cl = Math.sin(x * 0.011 + sd * 2.1 + row.zf(0) * 0.03) + Math.sin(x * 0.031 + row.zf(0)) * 0.6;
          const zc = row.zf(x), z2 = row.zf(x + 1);
          const tx = 1, tz = z2 - zc, tl = Math.hypot(tx, tz);
          const nx = -tz / tl, nz = tx / tl;            // normal pointing +z (uphill/south)
          const off = sd * (9.5 + R() * 2.5);
          const hx = x + nx * off, hz = zc + nz * off;
          const nearShrine = Math.abs(hx - 62) < 34 && hz > 690 && hz < 900;
          if (cl > -0.35 && !nearShrine && Math.abs(hx) < 690 && !(row.side.length === 1 && hz < 672)) {
            const hw = 3.6 + R() * 2.2, hd = 3.2 + R() * 1.6;
            const ang = Math.atan2(-nz * -sd, nx * -sd) * 0 + Math.atan2(tz, tx) + (sd > 0 ? Math.PI : 0);
            // terrace: flatten under the house
            let ymin = 1e9, ymax = -1e9;
            for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const y = groundY(hx + a * (hw + 1), hz + b * (hd + 1)); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
            const base = ymax + 0.2;
            const g = this.chunk(hx, hz);
            g.frame(hx, hz, ang);
            if (base - ymin > 0.6) { g.set(K.BLOCK, { col: pick(R, [[150, 146, 136], [128, 124, 116], [170, 164, 150]]), seed: R(), h: base - ymin + 1 }); g.box(-hw - 1, ymin - 1, -hd - 1, hw + 1, base, hd + 1, { base: ymin - 1 }); }
            if (R() < 0.08) apartment(this.C, g, R, hw + 3, hd + 1, base, 3 + Math.floor(R() * 2), { detail: false });
            else house(this.C, g, R, hw, hd, base, {});
            g.noframe();
            mark(hx, hz, Math.max(hw, hd) + 3);
            if (R() < 0.35) this.C.trees.push({ kind: R() < 0.6 ? 'broadleaf' : 'pine', x: hx + (R() - 0.5) * 12, z: hz + sd * (hd + 3), y: groundY(hx, hz + sd * (hd + 3)), height: 5 + R() * 4, seed: R() * 1000 });
          }
          x += step;
        }
      }
      for (let x = -700; x < 700; x += 8) mark(x, row.zf(x), 5);
    }
  }

  // ------------------------------------------------------------ shrine at the head of the avenue
  buildShrine() {
    const R = mulberry(4242);
    const g = this.chunk(62, 800);
    const x = 62, zT = 692, zTop = 812;
    const yT = groundY(x, zT), yTop = groundY(x, zTop + 12);
    const lac = [214, 62, 34], black = [26, 24, 24];
    const torii = (cx, cy, cz, s) => {
      g.set(K.LACQUER, { col: lac, seed: 0.3 });
      for (const sx of [-1, 1]) g.box(cx + sx * 3.1 * s - 0.32 * s, cy - 0.5, cz - 0.32 * s, cx + sx * 3.1 * s + 0.32 * s, cy + 7.2 * s, cz + 0.32 * s, { top: false });
      g.box(cx - 4.2 * s, cy + 5.6 * s, cz - 0.22 * s, cx + 4.2 * s, cy + 6.1 * s, cz + 0.22 * s, { bottom: true });
      g.box(cx - 5.0 * s, cy + 6.9 * s, cz - 0.4 * s, cx + 5.0 * s, cy + 7.45 * s, cz + 0.4 * s, { bottom: true });
      g.set(K.PLAIN, { col: black, seed: 0.3, h: 1 });
      g.box(cx - 5.6 * s, cy + 7.45 * s, cz - 0.5 * s, cx + 5.6 * s, cy + 7.85 * s, cz + 0.5 * s, { bottom: true });
      g.set(K.PLAIN, { col: [60, 58, 56], seed: 0.4, h: 1 });
      for (const sx of [-1, 1]) g.box(cx + sx * 3.1 * s - 0.4 * s, cy - 0.5, cz - 0.4 * s, cx + sx * 3.1 * s + 0.4 * s, cy + 0.6 * s, cz + 0.4 * s, { top: true });
    };
    torii(x, yT + 0.15, zT, 1.6);
    // stone stairs climbing to the shrine
    const n = 40;
    g.set(K.PLAIN, { col: [150, 146, 138], seed: 0.6, h: 1 });
    for (let i = 0; i < n; i++) {
      const za = zT + 6 + (i / n) * (zTop - zT - 6), zb = zT + 6 + ((i + 1) / n) * (zTop - zT - 6);
      const y = Math.max(groundY(x, za), yT + (yTop - yT) * (i + 1) / n);
      g.box(x - 3, groundY(x, za) - 1.5, za, x + 3, y + 0.15, zb + 0.4, { base: y - 1 });
    }
    torii(x, yTop + 0.15, zTop - 6, 1.1);
    // the hall on a stone platform with a big sweeping roof
    g.set(K.BLOCK, { col: [140, 136, 128], seed: 0.5, h: 2 });
    g.box(x - 14, yTop - 3, zTop - 2, x + 14, yTop + 0.9, zTop + 26, { base: yTop - 3 });
    g.frame(x, zTop + 14, 0);
    g.set(K.HOUSE, { col: [120, 76, 48], seed: 0.7, fh: 3.2, cw: 2.2, lit: 0.8, style: 1, h: 5, fit: true });
    g.box(-8, yTop + 0.9, -6, 8, yTop + 5.6, 6, { top: false, base: yTop + 0.9 });
    roof(g, 8, 6, yTop + 5.6, 0.62, 2.4, false, [70, 104, 92], [120, 76, 48], 0.4);
    g.noframe();
    // stone lanterns along the stairs (glowing)
    for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) {
      const z = zT + 14 + i * 16, y = groundY(x + sx * 4.5, z);
      g.set(K.PLAIN, { col: [130, 128, 122], seed: 0.5, h: 1 });
      g.box(x + sx * 4.5 - 0.3, y - 0.5, z - 0.3, x + sx * 4.5 + 0.3, y + 1.2, z + 0.3);
      g.box(x + sx * 4.5 - 0.5, y + 1.2, z - 0.5, x + sx * 4.5 + 0.5, y + 1.25, z + 0.5);
      this.C.props.lamps.push([x + sx * 4.5, y + 1.0, z, 0, 2]);
      g.box(x + sx * 4.5 - 0.55, y + 1.65, z - 0.55, x + sx * 4.5 + 0.55, y + 1.85, z + 0.55, { bottom: true });
    }
    for (let i = 0; i < 46; i++) {
      const a = R() * Math.PI * 2, r = 18 + R() * 40;
      const tx = x + Math.cos(a) * r, tz = zTop + 10 + Math.sin(a) * r * 0.9;
      if (Math.abs(tx - x) < 8 && tz < zTop + 30) continue;
      this.C.trees.push({ kind: R() < 0.55 ? 'pine' : 'broadleaf', x: tx, z: tz, y: groundY(tx, tz), height: 12 + R() * 9, seed: R() * 1000 });
    }
    this.occ?.add?.('6,80');
  }

  // ------------------------------------------------------------ utility poles, wires, lamps, signals
  buildPoles() {
    const R = mulberry(31337), L = this.C.lines, P = this.C.props;
    const wireC = [0.035, 0.035, 0.04];
    const fronts = new Map();
    for (const f of this.C.fronts) { const k = Math.floor(f[0] / 20) + ',' + Math.floor(f[2] / 20); if (!fronts.has(k)) fronts.set(k, []); fronts.get(k).push(f); }
    const near = (x, z) => { const out = []; const a = Math.floor(x / 20), b = Math.floor(z / 20); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const f of fronts.get((a + i) + ',' + (b + j)) ?? []) { const d = Math.hypot(f[0] - x, f[2] - z); if (d < 16 && d > 2) out.push(f); } return out; };
    const line = (pts, w) => {   // pts: list of [x,z], poles along it, wires between
      const poles = [];
      let next = 4, dist = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const [xa, za] = pts[i], [xb, zb] = pts[i + 1]; const Lg = Math.hypot(xb - xa, zb - za);
        while (next <= dist + Lg) { const u = (next - dist) / Lg; poles.push([xa + (xb - xa) * u, za + (zb - za) * u, Math.atan2(zb - za, xb - xa)]); next += 30 + R() * 6; }
        dist += Lg;
      }
      let prev = null;
      for (const [x, z, a] of poles) {
        const y = groundY(x, z) + 0.15, h = 11 + R() * 1.5;
        if (blockedPole(x, z) || inCorr(z, z, 1.5)) { prev = null; continue; }
        if (prev && inCorr(Math.min(prev.z, z), Math.max(prev.z, z), 1)) prev = null;     // no wires through the viaduct
        P.poles.push([x, y, z, a, h]);
        const nx = -Math.sin(a), nz = Math.cos(a);
        const tops = [[0.95, h - 0.3], [-0.95, h - 0.3], [0, h + 0.1], [0.75, h - 1.6], [-0.75, h - 1.6], [0.25, h - 4.2], [-0.25, h - 4.6]];
        if (prev) {
          for (let k = 0; k < tops.length; k++) {
            const [o, hh] = tops[k], [po, phh] = prev.tops[k];
            const w = k >= 5 ? 0.05 : 0.025;
            L.sag(prev.x + prev.nx * po, prev.y + phh, prev.z + prev.nz * po, x + nx * o, y + hh, z + nz * o, (k >= 5 ? 0.5 : 0.35) + R() * 0.3, w, wireC, 10);
          }
        }
        for (const f of near(x, z).filter((f) => !inCorr(Math.min(z, f[2]), Math.max(z, f[2]), 1)).slice(0, R() < 0.5 ? 1 : 2)) L.sag(x, y + h - 4.4, z, f[0], f[1], f[2], 0.4, 0.018, wireC, 8);
        prev = { x, y, z, nx, nz, tops };
      }
    };
    const blockedPole = (x, z) => (x > PLAZA.x0 - 2 && x < PLAZA.x1 + 2 && z < PLAZA.z1 + 2) || (x > LANE.x0 - 1 && x < LANE.x1 + 1 && z > LANE.z0 - 2 && z < LANE.z1 + 2);
    for (const [x, w] of NS) { const [a, b] = nsExtent(x, w); const sx = x + (w / 2 + 0.7) * (R() < 0.5 ? -1 : 1); line([[sx, a + 2], [sx, b]], w); }
    for (const [z, w] of EW) { const sz = z + (w / 2 + 0.7) * (R() < 0.5 ? -1 : 1); if (Math.abs(z - CORR.zc) > 0.1) line([[-700, sz], [700, sz]], w); }   // the viaduct carries its own wires
    for (let i = 0; i < HILL_ROADS.length; i++) { const pts = []; for (let x = -700; x <= 700; x += 20) pts.push([x, hillRoadZ(i, x) + 4]); line(pts, 6.5); }
    // street lamps along the wide roads and the avenue, signals at big crossings
    for (const [x, w] of NS) {
      if (w < 12) continue; const [a, b] = nsExtent(x, w);
      for (let z = a + 6; z < b; z += x === 62 ? 22 : 30) for (const sd of [-1, 1]) { const lx = x + sd * (w / 2 + 1.2); if (!blockedPole(lx, z)) P.lamps.push([lx, 0.15, z + (sd > 0 ? 11 : 0), sd < 0 ? Math.PI / 2 : -Math.PI / 2, 1]); }
    }
    for (const [z, w] of EW) {
      if (w < 12) continue;
      for (let x = -700; x < 700; x += 30) for (const sd of [-1, 1]) { const lz = z + sd * (w / 2 + 1.2); if (!blockedPole(x, lz)) P.lamps.push([x + (sd > 0 ? 15 : 0), 0.15, lz, sd < 0 ? 0 : Math.PI, 1]); }
    }
    for (const [x, w] of NS) for (const [z, ew] of EW) {
      if (w < 10 || ew < 10) continue; const [a, b] = nsExtent(x, w); if (z < a || z > b) continue;
      P.signals.push([x - w / 2 - 1, 0.15, z - ew / 2 - 1, Math.PI / 2, w], [x + w / 2 + 1, 0.15, z + ew / 2 + 1, -Math.PI / 2, w]);
      P.signals.push([x + w / 2 + 1, 0.15, z - ew / 2 - 1, 0, ew], [x - w / 2 - 1, 0.15, z + ew / 2 + 1, Math.PI, ew]);
    }
  }
  // ------------------------------------------------------------ the lane's houses for the other shots
  // The street module draws the shot-A lane in full detail and is hidden after A, which left an empty strip under C3's
  // camera. This is a lighter stand-in (paving, the lane's asphalt, a row of houses on each side facing it), shown in
  // every shot except A. Its houses keep their small props to themselves (nothing leaks into shot A).
  buildLaneFill() {
    const R = mulberry(2468), g = new Geo();
    const Cx = { lines: new Lines(), props: { ac: [], laundry: [], av: [], lamps: [], poles: [], signals: [], vend: [] }, chunks: new Map(), trees: [], fronts: [] };
    const LX0 = LAYOUT.street.x - LAYOUT.street.width / 2, LX1 = LAYOUT.street.x + LAYOUT.street.width / 2;   // -12.75 .. -7.25
    const z0 = CORR.z1 + 0.5, z1 = LANE.z1;
    g.set(K.PAVE, { col: [124, 120, 114], seed: 0.37 });
    g.top(LANE.x0, z0, LX0, z1, 0.15); g.top(LX1, z0, LANE.x1, z1, 0.15);
    g.set(K.PLAIN, { col: [182, 180, 174], seed: 0.3, h: 1 });
    g.wall(LX0, z0, LX0, z1, -0.3, 0.15); g.wall(LX1, z1, LX1, z0, -0.3, 0.15);
    g.set(K.ROAD, { seed: 0.52, tint: 55, style: 16, h: (z1 - z0) / 2 });
    g.top(LX0, z0, LX1, z1, 0.04);
    // the cross streets that stop at the lane (cut in buildRoads) meet it here
    const cross = EW.filter(([z, w]) => z - w / 2 > LANE.z0 - 6 && z < LANE.z1 + 6).map(([z, w]) => [z - w / 2 - 1, z + w / 2 + 1, z, w]);
    g.set(K.ROAD, { seed: 0.5, tint: 80, style: 16, h: 17 });
    for (const [, , z, w] of cross) { g.top(LANE.x0, z - w / 2, LX0, z + w / 2, 0.16); g.top(LX1, z - w / 2, LANE.x1, z + w / 2, 0.16); }
    for (const side of [-1, 1]) {
      const edge = side < 0 ? LX0 - 0.4 : LX1 + 0.4, room = side < 0 ? edge - LANE.x0 : LANE.x1 - edge;
      let z = z0 + 1.5 + R() * 2;
      while (z < z1 - 8) {
        const len = 8.5 + R() * 4.5, hw = len / 2 - 0.55 - R() * 0.4, hd = Math.min(5.4, room / 2 - 1.1 - R() * 0.8);
        const hit = cross.find(([a, b]) => z + len > a && z < b);
        if (hit) { z = hit[1] + 0.5; continue; }
        const set = 1.0 + R() * 1.4, cx = edge + side * (set + hd), cz = z + len / 2;
        g.frame(cx, cz, side < 0 ? -Math.PI / 2 : Math.PI / 2);
        house(Cx, g, R, hw, hd, 0.15, { floors: R() < 0.7 ? 2 : 1 });
        if (R() < 0.6) { g.set(K.BLOCK, { col: pick(R, [[178, 176, 170], [160, 156, 150], [196, 190, 180]]), seed: R(), h: 1.3 }); g.box(-hw - 0.2, 0.15, hd + set - 0.35, -0.9, 1.45, hd + set - 0.2, { base: 0.15 }); g.box(0.9, 0.15, hd + set - 0.35, hw + 0.2, 1.45, hd + set - 0.2, { base: 0.15 }); }
        g.noframe();
        z += len;
      }
    }
    const m = g.mesh(this.mat, true); m.name = 'laneFill'; this.root.add(m); this.laneFill = m;
  }

  // ------------------------------------------------------------ terrain under and around the town
  buildTerrain() {
    const xs = [], zs = [];
    for (let x = -2800; x <= 2800;) { xs.push(x); x += Math.abs(x) < 950 ? 25 : Math.abs(x) < 1800 ? 60 : 140; }
    for (let z = 36; z <= 2800;) { zs.push(z); z += z < 1350 ? 20 : 55; }
    const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), idx = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = xs[i], z = zs[j]; let y = groundY(x, z); if (y > 0.5) y -= 0.35; else y = 0;
      const k = (j * nx + i) * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
    }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2; varying vec3 vNW2;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz; vNW2 = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNW2;\n' + TERRAIN_PARS)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + TERRAIN_MAIN.replace('vNormalW', 'vNW2'))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = cityBump(-vViewPosition, normal, terrH * 1.2, faceDirection);\n');
    };
    m.customProgramCacheKey = () => 'cityTerrain2';
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = false; mesh.matrixAutoUpdate = false;
    this.root.add(mesh); this.terrain = mesh;
  }

  // ------------------------------------------------------------ forest canopy on the hills (instanced blobs)
  buildForest() {
    const R = mulberry(99);
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.16 * Math.sin(x * 4.1 + y * 2.3) * Math.cos(z * 3.7 - y * 1.9) + 0.08 * Math.sin(x * 9 + z * 7); p.setXYZ(i, x * k, y * k * 0.85 + 0.1, z * k); }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNY; varying vec3 vFP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvNY = normal.y; vFP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNY; varying vec3 vFP;\n' + NOISE)
        .replace('#include <color_fragment>', '#include <color_fragment>\n  float lf = cno(vFP.xz * .45 + vFP.y * .3) * .6 + cno(vFP.xy * 1.1 + vFP.z * .7) * .4;\n  diffuseColor.rgb *= mix(.42, 1.08, smoothstep(-.6, .9, vNY)) * (.78 + .44 * lf);\n  float fh = lf;\n')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = cityBump(-vViewPosition, normal, fh * .5 * (1. - smoothstep(.2, 1.2, length(fwidth(vFP)))), faceDirection);\n');
    };
    mat.customProgramCacheKey = () => 'cityForest2';
    const pal = [[0.05, 0.1, 0.04], [0.07, 0.13, 0.05], [0.04, 0.08, 0.04], [0.1, 0.15, 0.05], [0.06, 0.11, 0.06], [0.13, 0.17, 0.06], [0.03, 0.07, 0.05]];
    const buckets = new Map();
    const occ = this.occ ?? new Set();
    for (let z = 80; z < 1420; z += 15) for (let x = -1300; x < 1300; x += 15) {
      const jx = x + (R() - 0.5) * 12, jz = z + (R() - 0.5) * 12;
      const y = groundY(jx, jz);
      const side = Math.abs(jx) > 690 && jz > 60;
      if (!(y > 2.5 || side)) continue;
      if (Math.abs(jx) < 700 && jz < 676) continue;
      if (occ.has(Math.floor(jx / 10) + ',' + Math.floor(jz / 10))) continue;
      if (Math.abs(jx - 62) < 10 && jz > 680 && jz < 830) continue;
      const dens = Math.sin(jx * 0.013 + 1.1) * Math.sin(jz * 0.017 + 0.3) + Math.sin(jx * 0.041 - jz * 0.023) * 0.5;
      if (dens < -0.55 && R() < 0.85) continue;
      const far = Math.hypot(jx, jz - 300);
      if (far > 1100 && R() < 0.5) continue;
      const r = 4.5 + R() * 4.5 + (far > 900 ? 3 : 0);
      const k = `${Math.floor((jx + 1500) / 500)}_${Math.floor(jz / 500)}`;
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push([jx, y - 1.2, jz, r, R() * 6.3, pick(R, pal), R()]);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    let n = 0;
    for (const list of buckets.values()) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z, r, a, col, h], i) => {
        q.setFromAxisAngle(up, a); s.set(r * (0.9 + 0.3 * h), r * (0.75 + 0.4 * h), r * (1.15 - 0.3 * h)); v.set(x, y + r * 0.55, z);
        m4.compose(v, q, s); im.setMatrixAt(i, m4); c.setRGB(col[0], col[1], col[2]); im.setColorAt(i, c);
      });
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = true; this.root.add(im); n += list.length;
    }
    this.forestCount = n;
  }

  // ------------------------------------------------------------ all the merged and instanced meshes
  buildMeshes() {
    let tris = 0;
    for (const g of this.C.chunks.values()) { if (!g.ni) continue; const m = g.mesh(this.mat, true); this.root.add(m); tris += g.ni / 3; }
    const gm = this.ground.mesh(this.mat, false); this.root.add(gm); tris += this.ground.ni / 3;
    const lm = this.C.lines.mesh(this.ctx.W, this.ctx.H); this.root.add(lm); this.linesMesh = lm;
    const P = this.C.props, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const inst = (geo, mat, list, f, shadow = true) => {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((e, i) => { f(e, i, im); im.setMatrixAt(i, m4); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = shadow; im.receiveShadow = true; this.root.add(im); return im;
    };
    // AC outdoor units
    const acG = new THREE.BoxGeometry(0.82, 0.62, 0.3); acG.translate(0, 0.31, 0);
    const acSide = new THREE.MeshStandardMaterial({ color: 0xd8d6d0, roughness: 0.6 });
    const acF = new THREE.MeshStandardMaterial({ map: acFront(), roughness: 0.55 });
    inst(acG, [acSide, acSide, acSide, acSide, acF, acSide], P.ac, (e) => { q.setFromAxisAngle(up, e[3]); s.set(e[4], e[5], e[6]); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); });
    // laundry
    const laG = new THREE.PlaneGeometry(1, 1);
    const laM = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
    inst(laG, laM, P.laundry, (e, i, im) => { q.setFromAxisAngle(up, e[3]); s.set(e[4], e[5], 1); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); col.setRGB(...e[7]).convertSRGBToLinear(); im.setColorAt(i, col); }, false);
    // utility poles
    const parts = [];
    const cyl = new THREE.CylinderGeometry(0.13, 0.19, 12, 10); cyl.translate(0, 6, 0); parts.push(cyl);
    const a1 = new THREE.BoxGeometry(2.3, 0.12, 0.12); a1.translate(0, 11.65, 0); parts.push(a1);
    const a2 = new THREE.BoxGeometry(1.8, 0.1, 0.1); a2.translate(0, 10.35, 0); parts.push(a2);
    const tr = new THREE.CylinderGeometry(0.3, 0.3, 1.0, 10); tr.translate(0.46, 8.4, 0); parts.push(tr);
    const tr2 = new THREE.CylinderGeometry(0.26, 0.26, 0.9, 10); tr2.translate(-0.42, 8.6, 0.1); parts.push(tr2);
    const st = new THREE.BoxGeometry(0.5, 0.08, 0.05); for (let k = 0; k < 6; k++) { const b = st.clone(); b.rotateY(k); b.translate(0, 2.6 + k * 0.45, 0); parts.push(b); }
    const poleG = mergeGeometries(parts.map((g) => g.toNonIndexed()));
    const poleM = new THREE.MeshStandardMaterial({ color: 0xb8b4ac, roughness: 0.85 });
    poleM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        float guard = step(.35, vLP.y) * step(vLP.y, 2.3) * step(length(vLP.xz), .25);
        float sp = step(.5, fract((vLP.y + atan(vLP.z, vLP.x) * .08) / .32));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.02), vec3(.85, .62, .05), sp), guard);
        diffuseColor.rgb *= mix(.75, 1., smoothstep(0., 1.2, vLP.y));
        if (vLP.y > 8. && length(vLP.xz - vec2(.44, 0.)) < .35 || vLP.y > 8. && length(vLP.xz - vec2(-.42, .1)) < .3) diffuseColor.rgb = vec3(.35, .37, .4);
        `);
    };
    poleM.customProgramCacheKey = () => 'cityPole1';
    inst(poleG, poleM, P.poles, (e) => { q.setFromAxisAngle(up, -e[3] - Math.PI / 2); s.set(1, e[4] / 12, 1); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); });
    // street lamps (+ glowing heads)
    const lp = [];
    const lc = new THREE.CylinderGeometry(0.07, 0.11, 7.5, 8); lc.translate(0, 3.75, 0); lp.push(lc);
    const la = new THREE.BoxGeometry(0.08, 0.08, 1.7); la.translate(0, 7.42, 0.8); lp.push(la);
    const lh = new THREE.BoxGeometry(0.36, 0.16, 0.62); lh.translate(0, 7.38, 1.55); lp.push(lh);
    const lampG = mergeGeometries(lp.map((g) => g.toNonIndexed()));
    const lampM = new THREE.MeshStandardMaterial({ color: 0x4a4c50, roughness: 0.5, metalness: 0.5 });
    const street = P.lamps.filter((e) => e[4] === 1), glow = P.lamps.filter((e) => e[4] === 2);
    inst(lampG, lampM, street, (e) => { q.setFromAxisAngle(up, e[3]); s.set(1, 1, 1); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); });
    const bulbG = new THREE.BoxGeometry(0.3, 0.05, 0.5); bulbG.translate(0, 7.28, 1.55);
    const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.0, 3.2, 1.6) });
    inst(bulbG, bulbM, street, (e) => { q.setFromAxisAngle(up, e[3]); s.set(1, 1, 1); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); }, false);
    const glowG = new THREE.BoxGeometry(0.5, 0.42, 0.5); glowG.translate(0, 0.4, 0);
    inst(glowG, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 1.9, 0.8) }), glow, (e) => { q.identity(); s.set(1, 1, 1); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); }, false);
    // traffic signals
    const sp = [];
    const sc = new THREE.CylinderGeometry(0.1, 0.13, 5.6, 8); sc.translate(0, 2.8, 0); sp.push(sc);
    const sa = new THREE.BoxGeometry(0.09, 0.09, 4.6); sa.translate(0, 5.4, 2.3); sp.push(sa);
    const shd = new THREE.BoxGeometry(1.3, 0.44, 0.32); shd.translate(0, 5.05, 4.3); sp.push(shd);
    const sigG = mergeGeometries(sp.map((g) => g.toNonIndexed()));
    const sigM = new THREE.MeshStandardMaterial({ color: 0x55575c, roughness: 0.5, metalness: 0.4 });
    inst(sigG, sigM, P.signals, (e) => { q.setFromAxisAngle(up, e[3]); s.set(1, 1, 1); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); });
    const lamps = [];
    P.signals.forEach((e, i) => { const st = (i * 7 + Math.floor(e[0] * 0.1)) % 3; for (let k = 0; k < 3; k++) for (const face of [-1, 1]) lamps.push([e, k, st, face]); });
    const lampHG = new THREE.CircleGeometry(0.15, 12);
    const lampHM = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const LC = [[0.05, 2.6, 1.4], [3.2, 2.0, 0.1], [3.6, 0.12, 0.08]];
    inst(lampHG, lampHM, lamps, ([e, k, st, face], i, im) => {
      q.setFromAxisAngle(up, e[3] + (face > 0 ? 0 : Math.PI)); const ca = Math.cos(e[3]), sa2 = Math.sin(e[3]);
      const lx = (k - 1) * 0.4, lz = 4.3 + face * 0.17;
      v.set(e[0] + ca * lx + sa2 * lz, e[1] + 5.05, e[2] - sa2 * lx + ca * lz); s.set(1, 1, 1); m4.compose(v, q, s);
      const on = k === [0, 1, 2][st]; const c = on ? LC[k] : [0.04, 0.04, 0.045]; col.setRGB(c[0], c[1], c[2]); im.setColorAt(i, col);
    }, false);
    // vending machines
    const vG = new THREE.BoxGeometry(1.0, 1.8, 0.75); vG.translate(0, 0.9, 0);
    const vS = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const vF = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveMap: vendFront(), emissiveIntensity: 1.6, roughness: 0.3 });
    inst(vG, [vS, vS, vS, vS, vF, vS], P.vend, (e, i, im) => { q.setFromAxisAngle(up, e[3]); s.set(1, 1, 1); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); col.set(pick(mulberry(i + 5), [0xd83030, 0x2a64c8, 0xf2f2f2, 0x30a050])); im.setColorAt(i, col); });
    // aviation lights
    this.avMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.25, 0.12) });
    inst(new THREE.SphereGeometry(0.4, 10, 8), this.avMat, P.av, (e) => { q.identity(); s.set(1, 1, 1); v.set(e[0], e[1], e[2]); m4.compose(v, q, s); }, false);
    this.tris = Math.round(tris);
    this.counts = { ac: P.ac.length, laundry: P.laundry.length, poles: P.poles.length, lamps: street.length, signals: P.signals.length, vend: P.vend.length, lots: this.lots.length, lines: this.C.lines.nv, chunks: this.C.chunks.size };
  }

  buildTrees() {
    let list = this.C.trees.map((t) => ({ ...t, y: t.y ?? 0.15, rotY: (t.seed ?? 0) % 6.28 }));
    // street trees along the avenue and the two wide cross streets
    const R = mulberry(5150);
    for (let z = 140; z < 660; z += 12) for (const sd of [-1, 1]) { if ((z > 322 && z < 338) || (z > 520 && z < 536)) continue; list.push({ kind: 'street', x: 62 + sd * 12.6, z: z + R() * 2, y: 0.15, height: 7 + R() * 2.5, seed: Math.floor(R() * 1000), rotY: R() * 6.28 }); }
    for (const zz of [330, 528]) for (let x = -690; x < 690; x += 16) for (const sd of [-1, 1]) {
      const tz = zz + sd * 8.4; if (Math.abs(x - 62) < 16 || NS.some(([nx, nw]) => Math.abs(x - nx) < nw / 2 + 3)) continue;
      if (R() < 0.75) list.push({ kind: 'street', x, z: tz, y: 0.15, height: 6 + R() * 2, seed: Math.floor(R() * 1000), rotY: R() * 6.28 });
    }
    list = list.filter((t) => !inCorr(t.z - 3.5, t.z + 3.5) && !KEEP_LOW.some(([x0, x1, z0, z1]) => t.x > x0 - 4 && t.x < x1 + 4 && t.z > z0 - 4 && t.z < z1 + 4));
    if (list.length > 430) { const keep = []; const Rk = mulberry(3); for (const t of list) { const d = Math.hypot(t.x, t.z - 250); if (d < 450 || Rk() < 0.35) keep.push(t); } list = keep.slice(0, 430); }
    this.treeCount = list.length;
    const g = Foliage.scatter(list);
    if (g) this.root.add(g);
  }

  update(t, S) {
    if (this.laneFill) this.laneFill.visible = (S?.shot ?? 'A') !== 'A';      // the street module owns the lane in shot A
    if (this.avMat) { const k = Math.sin(t * Math.PI * 2 * 0.8) > 0.2 ? 1 : 0.08; this.avMat.color.setRGB(5 * k, 0.25 * k, 0.12 * k); }
  }
}