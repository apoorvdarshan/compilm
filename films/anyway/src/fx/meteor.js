// The meteor (shot A) and its impact. A cyan-white fireball drops out of the sunset sky, high from the upper left of the
// lane camera, and slams into the ape's shoulder crystal at T.impact. Everything is a pure function of film time t.
//   - path: a straight dive along -D toward the crystal, decelerating like a real bolide (fast high up, slower low down)
//   - vapour trail: a world-space ribbon (camera-facing) along the path; fresh = glowing cyan, then cel-shaded smoke lit by
//     the low sun (lavender body, warm underside, gold rim when backlit). It widens, twists in the wind and breaks up by ~6 s
//   - head: screen-space toon flame (nested hard-edged teardrops: deep blue / cyan / pale / white core) with flame tongues,
//     a cyan glow with star spikes, burning fragments peeling off, and sparkles shed along the trail
//   - impact: blinding flash with anime light rays, two shock rings, spark streaks, tumbling crystal shards, a cyan light
import * as THREE from 'three';
import { T, LAYOUT, state as storyState, smooth, clamp } from '../story.js';

// ---------- path constants (tuned on the shot-A lane camera: the head enters at the upper-left corner at ~0.55 s) ----------
const DIR = new THREE.Vector3(-0.207, 0.773, -0.599).normalize();   // from the crystal back toward where the meteor came from
const VM = 190;          // speed at impact (m/s)
const KD = 40;           // deceleration term: d(tau) = VM*tau + KD*tau^2 (tau = seconds before impact)
const DMAX = 2600;       // the trail is drawn back to this distance (well outside every frame)
const HEAD_R = 7.0;      // world radius of the fireball's flame envelope (m)
const FLAME_L = 140;      // world length of the flame tail (m)
const FADE0 = 4.4, FADE1 = 6.3;   // the vapour trail breaks up and is gone by FADE1
const pathDist = (t) => { const tau = Math.max(T.impact - t, 0); return VM * tau + KD * tau * tau; };

const NOISE = /* glsl */`
float mh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float mnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(mh21(i), mh21(i + vec2(1., 0.)), u.x), mix(mh21(i + vec2(0., 1.)), mh21(i + vec2(1., 1.)), u.x), u.y); }
float mfbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * mnoise(p); p = p * 2.03 + vec2(17.1, 3.7); a *= .5; } return s / .9375; }
float mhash(float n){ return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
`;
const PATH = /* glsl */`
uniform vec3 uCi; uniform vec3 uD; uniform float uVm; uniform float uK; uniform float uTI;
float pathD(float te){ float tau = max(uTI - te, 0.); return uVm * tau + uK * tau * tau; }
vec3 pathP(float te){ return uCi + uD * pathD(te); }
`;
const FOG = /* glsl */`
uniform vec3 uFogColor; uniform float uFogDensity;
float fogF(vec3 wp){ float d = length(wp - cameraPosition) * uFogDensity; return 1. - exp(-d * d); }
`;
const HIDE = 'gl_Position = vec4(2., 2., 2., 1.); return;';

// ---------------------------------------------------------------------------------------------------------------------
// vapour trail: one strip, two materials (smoke = alpha blended, hot = additive glow near the head)
const TRAIL_VS = /* glsl */`
attribute float aS; attribute float aV;
uniform float uTime, uDmax, uHw0, uHwK, uPxAng, uHotMode;
uniform vec3 uWind;
varying float vD, vAge, vV; varying vec3 vW, vView, vWorld;
${PATH}
void main(){
  float d = uDmax * pow(aS, 1.75);
  float tau = (-uVm + sqrt(uVm * uVm + 4. * uK * d)) / (2. * uK);
  float te = uTI - tau;
  float age = uTime - te;
  float a = max(age, 0.);
  vec3 P = uCi + uD * d;
  // drift with the wind and lazy twisting, both growing with age (persistent meteor trains get bent by upper winds)
  float tw = a * (1.0 + 0.0012 * d);
  P += uWind * a + vec3(sin(d * 0.0105 + 1.3), 0.55 * sin(d * 0.0071 + 4.1), 0.6 * cos(d * 0.0089 + 0.7)) * tw * 1.5;
  float ign = smoothstep(uDmax, uDmax * 0.72, d);                       // thin, faint start high up
  float hw = uHotMode > 0.5 ? (2.2 + 3.0 * a) : (uHw0 + uHwK * sqrt(a));
  hw *= ign * mix(1., 0.55, uHotMode * 0.);
  vec3 view = normalize(cameraPosition - P);
  float dist = length(cameraPosition - P);
  hw = max(hw, dist * uPxAng * 1.6);                                     // never thinner than ~3 px
  vec3 W = normalize(cross(uD, view));
  vec3 Pw = P + W * aV * hw;
  vD = d; vAge = age; vV = aV; vW = W; vView = view; vWorld = Pw;
  gl_Position = projectionMatrix * viewMatrix * vec4(Pw, 1.);
}
`;
const TRAIL_FS = /* glsl */`
uniform float uTime, uDhead, uFade, uHotMode, uEat;
uniform vec3 uSun, uShade, uLit, uRim, uHot;
varying float vD, vAge, vV; varying vec3 vW, vView, vWorld;
${NOISE}
${FOG}
void main(){
  if (vD < uDhead || vAge < 0.) discard;
  float a = vAge;
  float x = vV;
  if (uHotMode > 0.5) {
    // the incandescent streak right behind the head: white core, cyan sheath, cooling in ~1 s
    float hot = exp(-a * 1.5) * (1. - uFade) * smoothstep(uEat - 5., uEat + 20., vD);
    float flick = 0.8 + 0.4 * mnoise(vec2(vD * 0.08 - uTime * 6., 2.));
    float core = exp(-x * x * 20.) * (1.8 + 6. * exp(-a * 6.)) + exp(-x * x * 3.) * 0.5;
    vec3 col = mix(uHot, vec3(1.6, 2.2, 2.6), exp(-x * x * 30.) * exp(-a * 5.)) * core * hot * flick;
    col *= 1. - fogF(vWorld) * 0.6;
    gl_FragColor = vec4(col, 1.);
    return;
  }
  // billowy cel-shaded smoke
  float n1 = mfbm(vec2(vD * 0.021, a * 0.16 + 3.));
  float n2 = mnoise(vec2(vD * 0.09 + 7., a * 0.35));
  float lobe = 0.5 + 0.42 * n1 + 0.2 * n2;
  float breakup = mfbm(vec2(vD * 0.016 + 3.1, 1.7 + a * 0.05));
  float keep = smoothstep(uFade * 1.15 - 0.08, uFade * 1.15 + 0.04, breakup * 0.85 + 0.15 * n2);   // separate puffs as it fades
  lobe *= keep;
  lobe *= smoothstep(uEat - 6., uEat + 28., vD);                        // the impact blows away the end near the crystal
  float r = abs(x) / max(lobe, 1e-3);
  float aa = max(fwidth(r) * 1.3, 0.02);
  float cov = 1. - smoothstep(1. - aa, 1. + aa, r);
  if (cov < 0.004) discard;
  // puffy tube normal + cauliflower bumps
  float xn = clamp(x / max(lobe, 1e-3), -1., 1.);
  float bump = mfbm(vec2(vD * 0.09 + xn * 1.7, a * 0.3 + xn * 1.3)) - 0.5;
  vec3 N = normalize(vW * (xn + bump * 0.5) + vView * sqrt(max(1. - xn * xn, 0.)) + vec3(0., bump * 0.6, 0.));
  float lam = dot(N, uSun) + 0.18 * (n2 - 0.5);
  vec3 col = mix(uShade, uLit, smoothstep(-0.1, 0.0, lam));
  col = mix(col, uLit * 1.25, smoothstep(0.42, 0.5, lam) * 0.5);
  // underside picks up the warm horizon, top the blue zenith
  col += vec3(0.30, 0.12, 0.08) * smoothstep(0.2, 0.9, -N.y) + vec3(0.02, 0.05, 0.14) * smoothstep(0.2, 0.9, N.y);
  // backlit silver lining (looking toward the low sun the thin edges glow)
  float fwd = max(dot(-vView, uSun), 0.);
  float rim = smoothstep(0.62, 0.95, abs(xn)) * (0.08 + pow(fwd, 4.) * 0.45);
  col += uRim * rim;
  // fresh trail is still glowing cyan
  float hot = exp(-a * 2.2);
  col = mix(col, uHot * (0.8 + 1.6 * exp(-a * 8.)), hot * exp(-xn * xn * 2.5) * 0.85);
  col += uHot * 0.1 * hot;
  float f = fogF(vWorld);
  col = mix(col, uFogColor, f * 0.8);
  float alpha = cov * mix(0.9, 0.62, smoothstep(0.8, 4.5, a)) * mix(1., 0.75, smoothstep(0.4, 1., abs(xn)));
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

// ---------------------------------------------------------------------------------------------------------------------
// screen-space toon fireball (instanced: 0 = the meteor, 1..4 = fragments that break off)
const FLAME_VS = /* glsl */`
attribute vec3 iPos; attribute vec4 iPar;          // radius (m), tail length (m), alpha, seed
uniform vec3 uD; uniform vec2 uRes; uniform float uMinPx;
varying vec2 vL; varying float vLen, vAlpha, vSeed; varying vec3 vWorld;
void main(){
  if (iPar.z <= 0.001) { ${HIDE} }
  vec4 ch = projectionMatrix * viewMatrix * vec4(iPos, 1.);
  if (ch.w < 0.5) { ${HIDE} }
  vec4 ct = projectionMatrix * viewMatrix * vec4(iPos + uD * iPar.y, 1.);
  vec2 sh = ch.xy / ch.w * 0.5 * uRes;
  vec2 st = ct.xy / max(ct.w, 0.5) * 0.5 * uRes;
  float rpx = max(iPar.x * projectionMatrix[1][1] / ch.w * 0.5 * uRes.y, uMinPx * (iPar.x / 4.6));
  vec2 dir = st - sh; float L = length(dir);
  dir = L > 1e-3 ? dir / L : vec2(-0.5, 0.866);
  L = clamp(L, 4.5 * rpx, 70. * rpx);
  vec2 perp = vec2(-dir.y, dir.x);
  float along = mix(-1.75 * rpx, L * 1.06, position.x);
  float across = position.y * 1.75 * rpx;
  vec2 px = sh + dir * along + perp * across;
  vL = vec2(along, across) / rpx; vLen = L / rpx; vAlpha = iPar.z; vSeed = iPar.w; vWorld = iPos;
  gl_Position = vec4(px / (0.5 * uRes) * ch.w, ch.z, ch.w);
}
`;
const FLAME_FS = /* glsl */`
uniform float uTime; uniform vec3 uC0, uC1, uC2, uC3;
varying vec2 vL; varying float vLen, vAlpha, vSeed; varying vec3 vWorld;
${NOISE}
${FOG}
float tear(vec2 p, float R, float Lt, float sh){
  float circ = length(p) / R;
  float k = clamp(p.x / Lt, 0., 1.);
  float w = R * pow(1. - k, sh);
  float cone = p.x > 0. ? abs(p.y) / max(w, 1e-3) : 1e3;
  return min(circ, cone);
}
float band(float f){ float w = max(fwidth(f), 1e-3); return 1. - smoothstep(1. - w, 1. + w, f); }
void main(){
  vec2 p = vL; float Lr = vLen;
  float t = uTime + vSeed * 7.31;
  float sx = clamp(p.x / Lr, 0., 1.);
  float turb = smoothstep(-0.3, 2.2, p.x);
  float n = mfbm(vec2(p.x * 0.42 - t * 11., p.y * 0.75 + vSeed * 5.));
  float n2 = mnoise(vec2(p.x * 1.1 - t * 17., p.y * 1.9 - 3. + vSeed));
  vec2 q = p;
  q.y *= 1. + turb * (n - 0.5) * 1.5;
  q.y += turb * (n2 - 0.5) * 0.55 * (1. + sx * 2.5);
  q.x += (n - 0.5) * 0.9 * turb;
  float fo = tear(q, 1.36, Lr, 0.8);
  float mo = band(fo);
  if (mo < 0.004) discard;
  vec2 q2 = p; q2.y *= 1. + turb * (n2 - 0.5) * 1.1; q2.x += (n - 0.5) * 0.5 * turb;
  float mm = band(tear(q2, 1.02, Lr * 0.7, 0.9));
  float mi = band(tear(q2 * vec2(1., 1.05), 0.64, Lr * 0.38, 1.05));
  float mc = band(tear(p, 0.36, Lr * 0.11, 1.3));
  vec3 col = uC0;
  float rimL = smoothstep(0.80, 0.86, fo) * (1. - smoothstep(0.93, 0.99, fo));
  col = mix(col, uC1 * 0.75, rimL * (1. - mm) * 0.8);
  col = mix(col, uC1, mm);
  col = mix(col, uC2, mi);
  col = mix(col, uC3, mc);
  // streaks of light inside the tail (speed lines of the fire)
  float st = smoothstep(0.82, 0.95, mnoise(vec2(p.x * 0.18 - t * 25., p.y * 5.)));
  col += uC2 * 0.35 * st * turb * (1. - mi);
  float tongues = step(smoothstep(0.45, 1.0, sx) * 0.85, mnoise(vec2(p.x * 0.35 - t * 13., p.y * 1.2 + 2.)));
  float alpha = mo * tongues * mix(1., 0.7, smoothstep(0.55, 1., sx)) * vAlpha;
  col *= 1. - fogF(vWorld) * 0.45;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;
// glow + star spikes around the head (additive)
const GLOW_VS = /* glsl */`
attribute vec3 iPos; attribute vec4 iPar;            // radius (m), size (radii), intensity, seed
uniform vec2 uRes; uniform float uMinPx;
varying vec2 vUv; varying float vI, vSeed, vK; varying vec3 vWorld;
void main(){
  if (iPar.z <= 0.001) { ${HIDE} }
  vec4 c = projectionMatrix * viewMatrix * vec4(iPos, 1.);
  if (c.w < 0.5) { ${HIDE} }
  float rpx = max(iPar.x * projectionMatrix[1][1] / c.w * 0.5 * uRes.y, uMinPx);
  float s = rpx * iPar.y;
  vUv = position.xy; vI = iPar.z; vSeed = iPar.w; vK = iPar.y; vWorld = iPos;
  gl_Position = c + vec4(position.xy * s / (0.5 * uRes) * c.w, 0., 0.);
}
`;
const GLOW_FS = /* glsl */`
uniform float uTime; uniform vec3 uGlow, uSpike;
varying vec2 vUv; varying float vI, vSeed, vK; varying vec3 vWorld;
${FOG}
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
void main(){
  vec2 p = vUv * vK;                    // in head radii
  float r = length(p);
  float g = 0.6 / (1. + r * r * 0.16) * smoothstep(0.9, 2.4, r) + exp(-r * r * 0.4) * 0.06;
  vec2 q = rot(0.35 + vSeed + uTime * 0.25) * p;
  float spk = exp(-abs(q.y) * 5.) * exp(-abs(q.x) * 0.3) + exp(-abs(q.x) * 5.) * exp(-abs(q.y) * 0.3);
  q = rot(0.785) * q;
  spk += 0.45 * (exp(-abs(q.y) * 7.) * exp(-abs(q.x) * 0.55) + exp(-abs(q.x) * 7.) * exp(-abs(q.y) * 0.55));
  float an = exp(-abs(p.y) * 3.5) * exp(-abs(p.x) * 0.09) * 0.3;      // anamorphic streak
  spk *= smoothstep(1.1, 2.2, r); an *= smoothstep(1.1, 2.4, r);
  float edge = 1. - smoothstep(0.75, 1., length(vUv));
  vec3 col = (uGlow * g + uSpike * (spk * 0.9 + an)) * vI * edge;
  col *= 1. - fogF(vWorld) * 0.5;
  gl_FragColor = vec4(col, 1.);
}
`;

// sparkles shed along the trail (additive, instanced 4-point stars)
const SPARK_VS = /* glsl */`
attribute float aSeed;
uniform float uTime; uniform vec2 uRes;
varying vec2 vUv; varying float vI; varying float vTint;
${PATH}
${NOISE}
float h(float k){ return mhash(aSeed * 7.13 + k * 1.37); }
void main(){
  float te = mix(0.42, 2.13, pow(h(1.), 0.75));
  float life = mix(0.25, 1.05, h(2.));
  float age = uTime - te;
  if (age < 0.06 || age > life) { ${HIDE} }
  vec3 rnd = normalize(vec3(h(3.), h(4.), h(5.)) - 0.5);
  vec3 p0 = pathP(te) + rnd * mix(1.5, 6.5, h(6.));
  vec3 vel = rnd * mix(4., 26., h(7.)) + uD * mix(8., 50., h(8.)) + vec3(0., -4., 0.);
  float k = 1.4;
  vec3 P = p0 + vel * (1. - exp(-age * k)) / k + vec3(0., -3., 0.) * age * age;
  vec4 c = projectionMatrix * viewMatrix * vec4(P, 1.);
  float u = age / life;
  float tw = 0.55 + 0.45 * sin(age * mix(22., 48., h(9.)) + h(10.) * 6.283);
  float big = step(0.93, h(11.));
  float spx = mix(2.2, 5.5, h(12.)) * (1. + big * 1.6) * uRes.y / 1080. * tw * (1. - u * u);
  spx *= clamp(600. / c.w, 0.6, 1.6);
  vUv = position.xy; vI = (1. - u) * mix(2.5, 6., h(13.)) * (1. + big); vTint = h(14.);
  gl_Position = c + vec4(position.xy * spx / (0.5 * uRes) * c.w, 0., 0.);
}
`;
const STAR_FS = /* glsl */`
uniform vec3 uSparkA, uSparkB;
varying vec2 vUv; varying float vI; varying float vTint;
void main(){
  vec2 a = abs(vUv);
  float s = sqrt(a.x) + sqrt(a.y);
  float star = 1. - smoothstep(0.82, 1.0, s);
  float core = exp(-dot(vUv, vUv) * 9.);
  float m = star * 0.85 + core * 0.8;
  if (m < 0.003) discard;
  vec3 col = mix(uSparkA, uSparkB, vTint) * m + vec3(1.) * core * 0.6;
  gl_FragColor = vec4(col * vI, 1.);
}
`;

// impact spark streaks (additive, instanced, stretched along their screen velocity)
const STREAK_VS = /* glsl */`
attribute float aSeed;
uniform float uImp; uniform vec2 uRes; uniform vec3 uImpactP, uSpray;
varying float vI, vU, vAcross;
${NOISE}
float h(float k){ return mhash(aSeed * 5.71 + k * 2.13); }
vec3 sparkPos(float age, vec3 dir, float spd){ float k = 2.0; return uImpactP + dir * spd * (1. - exp(-age * k)) / k + vec3(0., -16., 0.) * age * age; }
void main(){
  float life = mix(0.28, 1.0, h(2.));
  float age = uImp - h(12.) * 0.06;
  if (age < 0. || age > life) { ${HIDE} }
  vec3 rnd = normalize(vec3(h(3.), h(4.), h(5.)) * 2. - 1.);
  vec3 dir = normalize(rnd + uSpray * 0.85);
  float spd = mix(30., 150., pow(h(6.), 1.6));
  vec3 A = sparkPos(age, dir, spd), B = sparkPos(max(age - 0.045, 0.), dir, spd);
  vec4 ca = projectionMatrix * viewMatrix * vec4(A, 1.), cb = projectionMatrix * viewMatrix * vec4(B, 1.);
  if (ca.w < 0.5 || cb.w < 0.5) { ${HIDE} }
  vec2 sa = ca.xy / ca.w * 0.5 * uRes, sb = cb.xy / cb.w * 0.5 * uRes;
  vec2 d = sa - sb; float L = max(length(d), 1.); d /= L;
  vec2 n = vec2(-d.y, d.x);
  float u = age / life;
  float w = mix(1.0, 2.6, h(7.)) * uRes.y / 1080. * (1. - u * 0.6) * clamp(300. / ca.w, 0.7, 2.5);
  vec2 px = mix(sb - d * w, sa + d * w, position.x) + n * position.y * w;
  vec4 c = mix(cb, ca, position.x);
  vI = (1. - u) * (1. - u) * mix(3., 9., h(8.)); vU = u; vAcross = position.y;
  gl_Position = vec4(px / (0.5 * uRes) * c.w, c.z, c.w);
}
`;
const STREAK_FS = /* glsl */`
varying float vI, vU, vAcross;
void main(){
  float m = 1. - smoothstep(0.35, 1., abs(vAcross));
  vec3 col = mix(vec3(1.4, 1.8, 2.0), vec3(0.15, 0.7, 1.6), smoothstep(0.1, 0.7, vU));
  gl_FragColor = vec4(col * m * vI, 1.);
}
`;

// crystal shards (opaque, faceted)
const SHARD_VS = /* glsl */`
attribute float aSeed;
uniform float uImp; uniform vec3 uImpactP, uSpray;
varying vec3 vViewPos; varying float vGlow, vSeedF;
${NOISE}
float h(float k){ return mhash(aSeed * 3.91 + k * 1.77); }
mat3 rotAxis(vec3 ax, float a){ float c = cos(a), s = sin(a), ic = 1. - c;
  return mat3(c + ax.x * ax.x * ic, ax.y * ax.x * ic + ax.z * s, ax.z * ax.x * ic - ax.y * s,
              ax.x * ax.y * ic - ax.z * s, c + ax.y * ax.y * ic, ax.z * ax.y * ic + ax.x * s,
              ax.x * ax.z * ic + ax.y * s, ax.y * ax.z * ic - ax.x * s, c + ax.z * ax.z * ic); }
void main(){
  float age = uImp - h(13.) * 0.03;
  float life = mix(1.1, 2.0, h(2.));
  if (age < 0. || age > life) { ${HIDE} }
  float size = mix(0.45, 2.7, pow(h(1.), 2.0));
  vec3 rnd = normalize(vec3(h(3.), h(4.), h(5.)) * 2. - 1.);
  vec3 dir = normalize(rnd + uSpray * 0.75 + vec3(0., 0.25, 0.));
  float spd = mix(12., 46., h(6.)) / (0.7 + size * 0.25);
  float k = 1.25;
  vec3 P = uImpactP + rnd * 1.2 + dir * spd * (1. - exp(-age * k)) / k + vec3(0., -11., 0.) * age * age;
  vec3 ax = normalize(vec3(h(7.), h(8.), h(9.)) * 2. - 1.);
  float ang = h(10.) * 6.283 + age * mix(3., 13., h(11.));
  float shrink = 1. - smoothstep(life * 0.7, life, age);
  vec3 lp = rotAxis(ax, ang) * (position * size * shrink * vec3(1., mix(0.8, 1.5, h(12.)), 1.));
  vViewPos = (viewMatrix * vec4(P + lp, 1.)).xyz;
  vGlow = exp(-age * 2.2); vSeedF = aSeed;
  gl_Position = projectionMatrix * vec4(vViewPos, 1.);
}
`;
const SHARD_FS = /* glsl */`
uniform vec3 uSunView;
varying vec3 vViewPos; varying float vGlow, vSeedF;
void main(){
  vec3 N = normalize(cross(dFdx(vViewPos), dFdy(vViewPos)));
  vec3 V = normalize(-vViewPos);
  float lam = dot(N, uSunView);
  float facet = fract(sin(dot(floor(N * 3.0 + 0.5), vec3(12.9898, 78.233, 37.719)) + vSeedF) * 43758.5453);
  float fr = 1. - abs(dot(N, V));
  vec3 deep = vec3(0.02, 0.16, 0.36), mid = vec3(0.16, 0.78, 1.15), lite = vec3(0.9, 2.2, 2.6);
  vec3 col = mix(deep, mid, step(0.38, facet * 0.75 + lam * 0.35 + 0.15));
  col = mix(col, lite, step(0.9, facet + fr * 0.15));
  col += vec3(0.15, 0.85, 1.35) * smoothstep(0.55, 0.9, fr) * 1.2;
  col *= 1. + vGlow * 1.6;
  gl_FragColor = vec4(col, 1.);
}
`;

// impact flash with anime light rays (additive, camera-facing)
const FLASH_FS = /* glsl */`
uniform float uImp, uI; uniform vec3 uCore, uRay;
varying vec2 vUv; varying float vI, vSeed, vK; varying vec3 vWorld;
${NOISE}
void main(){
  vec2 p = vUv; float r = length(p);
  float ang = atan(p.y, p.x);
  vec2 cs = vec2(cos(ang), sin(ang));
  float grow = 1. - exp(-uImp * 24.);
  // sharp wedge rays: periodic angular noise, thresholded hard
  float rn = mnoise(cs * 7. + vec2(uImp * 2.5, 1.3)) * 0.65 + mnoise(cs * 19. + 4.) * 0.35;
  float rayLen = mix(0.35, 1.0, mnoise(cs * 11. + 9.)) * grow;
  float rays = step(0.56, rn) * (1. - smoothstep(rayLen * 0.75, rayLen, r));
  float core = 1. - smoothstep(0.1, 0.13, r / max(grow, 0.05));
  float glow = exp(-r * r * 14.) * 1.4 + exp(-r * 5.) * 0.5;
  float cr = exp(-abs(p.y) * 70.) * exp(-abs(p.x) * 2.) + exp(-abs(p.x) * 70.) * exp(-abs(p.y) * 2.);   // long cross glint
  float edge = 1. - smoothstep(0.85, 1., r);
  vec3 col = (uCore * (core * 3. + glow) + uRay * (rays * 0.9 + cr * 1.2)) * uI * edge;
  gl_FragColor = vec4(col, 1.);
}
`;
// shock rings (additive): plane quad, either world-oriented (uBill = 0) or camera-facing
const RING_VS = /* glsl */`
uniform vec3 uCenter, uAxU, uAxV; uniform float uR, uBill; uniform vec2 uRes;
varying vec2 vUv; varying vec3 vWorld;
void main(){
  vUv = position.xy;
  vec3 wp;
  if (uBill > 0.5) {
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    wp = uCenter + (right * position.x + up * position.y) * uR;
  } else wp = uCenter + (uAxU * position.x + uAxV * position.y) * uR;
  vWorld = wp;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}
`;
const RING_FS = /* glsl */`
uniform float uRad, uW, uI, uImp, uSeed; uniform vec3 uCol, uCol2;
varying vec2 vUv; varying vec3 vWorld;
${NOISE}
void main(){
  float r = length(vUv);
  float ang = atan(vUv.y, vUv.x); vec2 cs = vec2(cos(ang), sin(ang));
  float wob = (mnoise(cs * 3. + uSeed) - 0.5) * uW * 0.35;
  float dr = abs(r - uRad - wob);
  float aa = fwidth(r) * 1.2;
  float line = 1. - smoothstep(uW * 0.18 - aa, uW * 0.18 + aa, dr);
  float band = (1. - smoothstep(uW * 0.5 - aa, uW * 0.5 + aa, dr)) * step(r, uRad + wob);
  float brk = step(0.32, mnoise(cs * 9. + vec2(uSeed, uImp * 4.)));
  float m = (line * 1.6 + band * 0.45) * brk;
  if (m < 0.003) discard;
  vec3 col = mix(uCol2, uCol, line) * m * uI;
  gl_FragColor = vec4(col, 1.);
}
`;

// a bipyramid crystal shard (6 sides, slightly irregular, pointed)
function shardGeometry() {
  const pos = [];
  const n = 6, top = [0, 1, 0], bot = [0, -0.75, 0];
  const ring = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + (i % 2) * 0.12; const r = 0.26 + 0.06 * Math.sin(i * 2.3); ring.push([Math.cos(a) * r, 0.05 * Math.sin(i * 1.7), Math.sin(a) * r]); }
  for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; pos.push(...top, ...b, ...a, ...bot, ...a, ...b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const quadGeo = (x0 = -1, x1 = 1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x0, -1, 0, x1, -1, 0, x1, 1, 0, x0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
function instanced(base, n, attrs) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.attributes.position = base.attributes.position; if (base.attributes.normal) g.attributes.normal = base.attributes.normal;
  for (const [k, size, arr] of attrs) { const a = new THREE.InstancedBufferAttribute(arr ?? new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  g.instanceCount = n; return g;
}
const seeds = (n) => Float32Array.from({ length: n }, (_, i) => i + 1);

export default class Meteor {
  constructor(ctx) {
    this.ctx = ctx;
    const root = this.root = new THREE.Group(); root.name = 'meteor'; ctx.scene.add(root);
    const L = ctx.ST.light(0);
    // where the meteor hits: the ape's crystal joint as posed at the moment of impact (deterministic), else the layout
    this.Ci = new THREE.Vector3(LAYOUT.crystal[0], LAYOUT.crystal[1], LAYOUT.crystal[2] + 3);
    this.bodyC = new THREE.Vector3(0, 32, 30);
    try {
      const ape = ctx.get('ape');
      if (ape) { ape.update?.(T.impact, storyState(T.impact)); ape.joint('crystal', this.Ci); const b = ape.bounds?.(); if (b?.center) this.bodyC.copy(b.center); }
    } catch (e) { console.log('[meteor] could not pose the ape at impact: ' + e.message); }
    const out = this.Ci.clone().sub(this.bodyC).normalize();
    this.spray = new THREE.Vector3().addScaledVector(DIR, 0.55).addScaledVector(out, 0.8).add(new THREE.Vector3(0, 0.45, 0)).normalize();
    const W = ctx.W, H = ctx.H;
    const U = this.U = {
      uTime: { value: 0 }, uCi: { value: this.Ci.clone() }, uD: { value: DIR.clone() }, uVm: { value: VM }, uK: { value: KD }, uTI: { value: T.impact },
      uRes: { value: new THREE.Vector2(W, H) }, uFogColor: { value: L.fogColor.clone() }, uFogDensity: { value: L.fogDensity },
      uImp: { value: -1 }, uImpactP: { value: this.Ci.clone() }, uSpray: { value: this.spray.clone() },
    };
    const sunDir = L.sunDir.clone().normalize();
    const mk = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, ...o });
    const add = (m, order) => { m.renderOrder = order; m.frustumCulled = false; root.add(m); return m; };

    // ---- vapour trail ----
    const NS = 420;
    const tg = new THREE.BufferGeometry();
    const aS = new Float32Array((NS + 1) * 2), aV = new Float32Array((NS + 1) * 2), pos = new Float32Array((NS + 1) * 6), idx = [];
    for (let i = 0; i <= NS; i++) { for (let j = 0; j < 2; j++) { aS[i * 2 + j] = i / NS; aV[i * 2 + j] = j ? 1 : -1; } if (i < NS) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('aS', new THREE.BufferAttribute(aS, 1)); tg.setAttribute('aV', new THREE.BufferAttribute(aV, 1)); tg.setIndex(idx);
    const trailU = { uDmax: { value: DMAX }, uHw0: { value: 2.4 }, uHwK: { value: 6.0 }, uPxAng: { value: 0.001 }, uWind: { value: new THREE.Vector3(3.2, 1.1, 2.0) },
      uDhead: { value: 0 }, uFade: { value: 0 }, uSun: { value: sunDir },
      uShade: { value: new THREE.Color(0.19, 0.16, 0.34) }, uLit: { value: new THREE.Color(0.9, 0.52, 0.44) }, uRim: { value: new THREE.Color(0.95, 0.58, 0.32) }, uHot: { value: new THREE.Color(0.28, 1.05, 2.0) }, uEat: { value: 0 } };
    this.trailU = trailU;
    const shU = (extra) => ({ ...U, ...trailU, ...extra });
    this.smoke = add(new THREE.Mesh(tg, mk({ uniforms: shU({ uHotMode: { value: 0 } }), vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide })), 10);
    this.hot = add(new THREE.Mesh(tg, mk({ uniforms: shU({ uHotMode: { value: 1 } }), vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })), 11);

    // ---- fireball + fragments (screen-space toon flame) and glows ----
    this.NF = 5;
    const fg = instanced(quadGeo(0, 1), this.NF, [['iPos', 3], ['iPar', 4]]);
    // quadGeo(0,1) gives x in {0,1}: front .. back of the flame, y in {-1,1}
    this.flame = add(new THREE.Mesh(fg, mk({ uniforms: { ...U, uMinPx: { value: 16 * H / 1920 }, uC0: { value: new THREE.Color(0.015, 0.07, 0.72) }, uC1: { value: new THREE.Color(0.05, 0.55, 1.35) }, uC2: { value: new THREE.Color(0.45, 1.45, 2.0) }, uC3: { value: new THREE.Color(5, 6, 7) } },
      vertexShader: FLAME_VS, fragmentShader: FLAME_FS, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 13);
    const gg = instanced(quadGeo(), this.NF, [['iPos', 3], ['iPar', 4]]);
    this.glow = add(new THREE.Mesh(gg, mk({ uniforms: { ...U, uMinPx: { value: 16 * H / 1920 }, uGlow: { value: new THREE.Color(0.06, 0.30, 0.85) }, uSpike: { value: new THREE.Color(0.35, 0.8, 1.3) } },
      vertexShader: GLOW_VS, fragmentShader: GLOW_FS, blending: THREE.AdditiveBlending })), 14);

    // ---- sparkles along the trail ----
    const NSP = 260;
    this.sparkles = add(new THREE.Mesh(instanced(quadGeo(), NSP, [['aSeed', 1, seeds(NSP)]]), mk({ uniforms: { ...U, uSparkA: { value: new THREE.Color(0.35, 1.3, 2.2) }, uSparkB: { value: new THREE.Color(1.2, 1.5, 1.9) } },
      vertexShader: SPARK_VS, fragmentShader: STAR_FS, blending: THREE.AdditiveBlending })), 15);

    // ---- impact: sparks, shards, flash, rings ----
    const NST = 190;
    this.streaks = add(new THREE.Mesh(instanced(quadGeo(0, 1), NST, [['aSeed', 1, seeds(NST)]]), mk({ uniforms: U, vertexShader: STREAK_VS, fragmentShader: STREAK_FS, blending: THREE.AdditiveBlending })), 15);
    const NSH = 42;
    this.shardU = { uSunView: { value: new THREE.Vector3() } };
    this.shards = add(new THREE.Mesh(instanced(shardGeometry(), NSH, [['aSeed', 1, seeds(NSH)]]), new THREE.ShaderMaterial({ uniforms: { ...U, ...this.shardU }, vertexShader: SHARD_VS, fragmentShader: SHARD_FS })), 5);
    const flg = instanced(quadGeo(), 1, [['iPos', 3], ['iPar', 4]]);
    this.flashU = { uI: { value: 0 }, uCore: { value: new THREE.Color(2.2, 2.6, 2.8) }, uRay: { value: new THREE.Color(0.7, 1.6, 2.3) } };
    this.flash = add(new THREE.Mesh(flg, mk({ uniforms: { ...U, ...this.flashU, uMinPx: { value: 0 } }, vertexShader: GLOW_VS, fragmentShader: FLASH_FS, blending: THREE.AdditiveBlending })), 16);
    this.rings = [0, 1].map((k) => {
      const ru = { uCenter: { value: this.Ci.clone() }, uAxU: { value: new THREE.Vector3() }, uAxV: { value: new THREE.Vector3() }, uR: { value: 1 }, uBill: { value: k }, uRad: { value: 0.5 }, uW: { value: 0.05 }, uI: { value: 0 }, uSeed: { value: 3 + k * 11 },
        uCol: { value: k ? new THREE.Color(1.3, 1.9, 2.3) : new THREE.Color(1.6, 2.2, 2.5) }, uCol2: { value: k ? new THREE.Color(0.12, 0.55, 1.3) : new THREE.Color(0.2, 0.8, 1.5) } };
      const m = add(new THREE.Mesh(quadGeo(), mk({ uniforms: { ...U, ...ru }, vertexShader: RING_VS, fragmentShader: RING_FS, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })), 16);
      m.userData.u = ru; return m;
    });
    // ring A lies across the meteor's direction
    const ax = new THREE.Vector3(0, 1, 0).cross(DIR).normalize(), ay = DIR.clone().cross(ax).normalize();
    this.rings[0].userData.u.uAxU.value.copy(ax); this.rings[0].userData.u.uAxV.value.copy(ay);
    this._v = new THREE.Vector3(); this._j = new THREE.Vector3(); this._h = new THREE.Vector3();
  }

  headPos(t, target) {
    const d = pathDist(t);
    target.copy(this.Ci).addScaledVector(DIR, d);
    // land exactly on the live crystal (the ape breathes / moves a little)
    const w = Math.pow(1 - Math.min(d / 160, 1), 3);
    if (w > 0 && this.live) target.addScaledVector(this._v.copy(this.live).sub(this.Ci), w);
    return target;
  }

  update(t, S) {
    const on = t > T.meteorStart - 0.05 && t < FADE1 + 0.1;
    this.root.visible = this.root.visible && on;
    const fl = this.ctx.film?.flashLight;
    if (!this.root.visible) return;
    const U = this.U, cam = this.ctx.camera;
    U.uTime.value = t;
    const fog = this.ctx.scene.fog; if (fog) { U.uFogColor.value.copy(fog.color); U.uFogDensity.value = fog.density ?? 0; }
    this.trailU.uPxAng.value = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / this.ctx.H;
    // the live crystal
    this.live = null;
    try { const ape = this.ctx.get('ape'); if (ape) this.live = ape.joint('crystal', this._j); } catch (e) { this.live = null; }
    const imp = t - T.impact;
    U.uImp.value = imp;
    const impactP = this.live ? this.live : this.Ci;
    const flying = t < T.impact;
    const dHead = flying ? pathDist(t) : 0;
    this.trailU.uDhead.value = dHead;
    this.trailU.uFade.value = smooth(FADE0, FADE1, t);
    this.trailU.uEat.value = imp > 0 ? 40 * (1 - Math.exp(-imp * 3.5)) : -40;
    this.smoke.visible = this.hot.visible = t >= T.meteorStart - 0.02;

    // ---- fireball + fragments ----
    const fa = this.flame.geometry.attributes, ga = this.glow.geometry.attributes;
    const head = this.headPos(Math.min(t, T.impact), this._h);
    const appear = smooth(T.meteorStart - 0.05, T.meteorStart + 0.25, t);
    const alive = flying ? 1 : 0;
    const setI = (i, p, r, len, alpha, seed, gsize, gI) => {
      fa.iPos.setXYZ(i, p.x, p.y, p.z); fa.iPar.setXYZW(i, r, len, alpha, seed);
      ga.iPos.setXYZ(i, p.x, p.y, p.z); ga.iPar.setXYZW(i, r, gsize, gI, seed);
    };
    const near = smooth(1.5, T.impact, t);                         // grows hotter as it closes in
    setI(0, head, HEAD_R, FLAME_L * (1 + 0.2 * near), appear * alive, 0.3, 7 + 2 * near, appear * alive * (0.7 + 0.5 * near));
    const frag = [[0.92, 0.55, 1.9, 1.3], [1.22, 0.62, 1.5, 2.1], [1.52, 0.48, 1.3, 3.7], [1.78, 0.5, 1.6, 5.2]];
    for (let k = 0; k < 4; k++) {
      const [t0, life, r0, sd] = frag[k];
      const age = t - t0;
      if (age < 0 || age > life || !flying) { setI(k + 1, head, 1, 1, 0, 0, 1, 0); continue; }
      const p = this.headPos(t0 + age * 0.9, this._v.clone());
      const side = new THREE.Vector3(Math.sin(sd * 3.1), Math.cos(sd * 1.7) * 0.6, Math.sin(sd * 2.3 + 1)).normalize();
      p.addScaledVector(side, age * (14 + 6 * Math.sin(sd))).addScaledVector(DIR, age * 25);
      const u = age / life;
      setI(k + 1, p, r0 * (1 - u * 0.8), 22 * (1 - u * 0.5), (1 - u * u), sd, 7, 0.6 * (1 - u));
    }
    fa.iPos.needsUpdate = fa.iPar.needsUpdate = ga.iPos.needsUpdate = ga.iPar.needsUpdate = true;

    // ---- impact ----
    U.uImpactP.value.copy(this.Ci);
    const fi = this.flash.geometry.attributes;
    if (imp >= 0 && imp < 1.2) {
      const R = 14 + 85 * (1 - Math.exp(-imp * 25));
      fi.iPos.setXYZ(0, impactP.x, impactP.y, impactP.z); fi.iPar.setXYZW(0, R, 1, 1, 0);
      this.flashU.uI.value = 7 * Math.exp(-imp * 24) + 0.9 * Math.exp(-imp * 6.5);
      this.flash.material.uniforms.uImp.value = imp;
    } else fi.iPar.setXYZW(0, 1, 1, 0, 0);
    fi.iPos.needsUpdate = fi.iPar.needsUpdate = true;
    this.rings.forEach((m, k) => {
      const ru = m.userData.u, life = k ? 0.75 : 0.6;
      if (imp < 0 || imp > life) { m.visible = false; return; }
      m.visible = true;
      const u = imp / life, Rmax = k ? 95 : 150;
      ru.uCenter.value.copy(impactP); ru.uR.value = Rmax;
      if (!k) {   // ring A: across the meteor's line but turned toward the camera, so it reads as a ring in any shot
        const toCam = this._v.copy(cam.position).sub(impactP).normalize();
        const nrm = toCam.multiplyScalar(0.75).addScaledVector(DIR, 0.45).normalize();
        const a1 = new THREE.Vector3(0, 1, 0).cross(nrm).normalize(), a2 = nrm.clone().cross(a1).normalize();
        ru.uAxU.value.copy(a1); ru.uAxV.value.copy(a2);
      }
      ru.uRad.value = 0.97 * (1 - Math.pow(1 - u, k ? 2.2 : 3));
      ru.uW.value = (k ? 0.16 : 0.07) * (1 - 0.5 * u);
      ru.uI.value = (k ? 1.5 : 2.6) * Math.pow(1 - u, 1.5);
    });
    this.streaks.visible = imp > 0 && imp < 1.1;
    this.shards.visible = imp > 0 && imp < 2.1;
    if (this.shards.visible) this.shardU.uSunView.value.copy(this.ctx.ST.light(t).sunDir).transformDirection(cam.matrixWorldInverse);
    this.sparkles.visible = t < T.impact + 1.2;

    // ---- the meteor lights the town; the impact flashes cyan ----
    if (fl) {
      let I = 0;
      if (flying) { I = 1800 * appear * (0.6 + 0.4 * near); fl.position.copy(head); }
      if (imp >= 0 && imp < 1.5) { I = 2600 * Math.exp(-imp * 11) + 260 * Math.exp(-imp * 3.2); fl.position.copy(impactP).addScaledVector(this.spray, 6); }
      if (I > fl.intensity) { fl.intensity = I; fl.color.setRGB(0.45, 0.85, 1.0); }
    }
  }
}