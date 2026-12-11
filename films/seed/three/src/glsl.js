// Shader code shared by every material: noise, the film's lighting model, shadows and haze.
export const NOISE = /* glsl */`
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float hash31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 hash33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= .5; } return s; }
float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise3(p); p = p * 2.03 + vec3(17.3, 9.1, 4.7); a *= .5; } return s; }
// distance to the nearest cell edge of a Voronoi pattern (x), and a random number for the cell (y)
vec2 voro(vec2 x){
  vec2 n = floor(x), f = fract(x), mg = vec2(0.), mr = vec2(0.); float md = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 r = g + hash22(n + g) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
  md = 8.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)); vec2 r = g + hash22(n + g) - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); }
  return vec2(md, hash21(n + mg));
}
float sat(float x){ return clamp(x, 0., 1.); }
float remap(float a, float b, float x){ return clamp((x - a) / (b - a), 0., 1.); }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
`;

export const SHARED = /* glsl */`
uniform float uTime, uYear, uSeason, uSnow, uWet, uRain, uGreen, uGrass, uDecay, uCrumble, uWind, uGiant, uFlash, uJitter, uYearRate, uShaft, uShaftMax;
uniform vec3 uSunDir, uSunCol, uSkyCol, uGroundCol, uFogCol, uFogSun, uWindDir, uFlashDir, uTreePos, uZenith, uHorizon, uShadeCol, uAirShade;
uniform float uFogDensity, uFogFalloff, uFogSunPow, uCloudSh;
uniform vec2 uCloudOff;
uniform sampler2D uShadowMap, uShadowMap2;
uniform mat4 uShadowMatrix, uShadowMatrix2;
uniform float uShadowTexel, uShadowBias, uShadowSoft, uShadowZ, uShadowBias2, uShadowSoft2, uShadowZ2;
`;

export const LIGHT = /* glsl */`
// In the pass that finds the ink lines, a material only says which way its surface faces and which part it is.
#ifdef GBUF
#define GB(n, id) { gl_FragColor = vec4(normalize(n) * .5 + .5, id); return; }
#else
#define GB(n, id)
#endif
const vec2 POISSON[8] = vec2[8](vec2(-0.326, -0.406), vec2(-0.840, -0.074), vec2(-0.696, 0.457), vec2(-0.203, 0.621),
                                vec2(0.962, -0.195), vec2(0.473, -0.480), vec2(0.519, 0.767), vec2(0.185, -0.893));
float shadowIn(sampler2D map, vec3 s, float soft, float zb){
  mat2 R = rot2(hash21(gl_FragCoord.xy + uJitter * 17.) * 6.2831);
  float sum = 0.;
  for (int i = 0; i < 8; i++) sum += step(s.z - zb, texture2D(map, s.xy + R * POISSON[i] * soft * uShadowTexel).r);
  return sum / 8.;
}
// The sun's shadow: a sharp map close to what the shot is about, a wide one for everything else.
float shadowAt(vec3 wp, vec3 n){
  vec3 s = (uShadowMatrix * vec4(wp + n * uShadowBias, 1.)).xyz;
  vec2 e = abs(s.xy - .5);
  float near = (1. - smoothstep(.44, .49, max(e.x, e.y))) * step(s.z, 1.);
  float a = 1., b = 1.;
  if (near > 0.) a = shadowIn(uShadowMap, s, uShadowSoft, uShadowZ);
  if (near < 1.) {
    vec3 s2 = (uShadowMatrix2 * vec4(wp + n * uShadowBias2, 1.)).xyz;
    if (s2.x > 0. && s2.x < 1. && s2.y > 0. && s2.y < 1. && s2.z < 1.) b = shadowIn(uShadowMap2, s2, uShadowSoft2, uShadowZ2);
  }
  return mix(b, a, near);
}
const vec3 SNOW = vec3(.50, .56, .66);
// How much snow lies on a surface facing n (k is any noise, so its edge is uneven).
float snowOn(vec3 n, float k){ return sat((n.y - .45) * 4.) * sat((uSnow - max(.95 - 1.25 * k, .03)) * 6.); }      // (it settles in patches that spread, and melts back the same way)
// The shadows of clouds drifting over the ground.
float cloudShade(vec3 wp){
  if (uCloudSh <= 0.) return 1.;
  vec2 q = (wp.xz + uCloudOff) * .0042;
  return 1. - uCloudSh * smoothstep(.48, .6, vnoise(q) * .55 + vnoise(q * 2.1 + 7.) * .3 + vnoise(q * 4.3 + 3.) * .15);
}
vec3 skyAt(vec3 d){
  vec3 c = mix(uHorizon, uZenith, pow(smoothstep(0., .7, max(d.y, 0.)), .55));
  return mix(c, uFogSun, pow(max(dot(d, uSunDir), 0.), uFogSunPow) * (1. - smoothstep(0., .6, max(d.y, 0.))) * .9);
}
// The film's lighting. Two flat tones, in the sun and out of it, with an edge between them that wobbles a little like
// a brush line; a brighter band facing the sun; the shade is filled by the sky and coloured, never grey; light glows
// through thin things; a rim of sky light on what turns away.
vec3 shadeL(vec3 albedo, vec3 n, vec3 wp, float spec, float thin, float ao, float litK){
  vec3 V = normalize(cameraPosition - wp);
  float wob = (vnoise3(wp * 1.3) - .5) * .12 + (vnoise3(wp * 7.) - .5) * .03;
  float ndl = dot(n, uSunDir) + wob;
  float sh = shadowAt(wp, n) * litK * cloudShade(wp);
  float lit = smoothstep(.0, .1, ndl) * sh;
  float hi = smoothstep(.6, .72, ndl) * sh;
  vec3 amb = mix(uGroundCol, uSkyCol, n.y * .5 + .5) * ao;
  vec3 shadeTone = albedo * amb * mix(vec3(1.), uShadeCol, .75);
  vec3 sunTone = albedo * (amb * .55 + uSunCol * (.85 + .2 * hi));
  vec3 c = mix(shadeTone, sunTone, lit);
  float back = smoothstep(-0.2, 0.9, -ndl) * thin * (.3 + .7 * sh);
  c += albedo * uSunCol * back * vec3(1.2, 1.05, .55);
  c += albedo * mix(uGroundCol, uSkyCol, .5 - n.y * .5) * thin * .7 * ao;        // and the sky's light comes through from behind
  float rim = smoothstep(.62, .8, 1. - max(dot(n, V), 0.)) * (.5 + .5 * n.y);
  c += albedo * uSkyCol * rim * .32 * ao;
  vec3 Hh = normalize(uSunDir + V);
  c += uSunCol * smoothstep(.93, .96, dot(n, Hh)) * spec * sh;
  c += albedo * uFlash * vec3(.75, .85, 1.25) * (.3 + .7 * max(dot(n, uFlashDir), 0.));
  return c;
}
vec3 shade(vec3 albedo, vec3 n, vec3 wp, float spec, float thin, float ao){ return shadeL(albedo, n, wp, spec, thin, ao, 1.); }
// Haze: thicker near the ground, glowing towards the sun.
float hazeAmount(vec3 wp){
  vec3 v = wp - cameraPosition; float d = length(v);
  float x = uFogFalloff * (wp.y - cameraPosition.y);
  float avg = exp(-uFogFalloff * max(cameraPosition.y, 0.)) * (abs(x) < 1e-3 ? 1. : (1. - exp(-x)) / x);
  return sat(1. - exp(-d * uFogDensity * avg));
}
// Is the air at this point in the sun? (-1 where the wide shadow map does not reach)
float airLit(vec3 p){
  vec3 s = (uShadowMatrix2 * vec4(p, 1.)).xyz;
  if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1. || s.z < 0.) return -1.;
  return step(s.z - uShadowZ2, texture2D(uShadowMap2, s.xy).r);
}
// How much of the air between the eye and a point is in the sun. This is what makes the sun's beams show in the haze.
float sunnyAir(vec3 wp){
  vec3 v = wp - cameraPosition; float d = length(v); vec3 dir = v / max(d, 1e-4);
  float dm = min(d, uShaftMax), j = hash21(gl_FragCoord.xy * 1.37 + uJitter * 3.1);
  float s = 0., n = 0.;
  for (int i = 0; i < 8; i++) { float l = airLit(cameraPosition + dir * dm * (float(i) + j) / 8.); if (l >= 0.) { s += l; n += 1.; } }
  return n > 0. ? s / n : 1.;
}
vec3 hazeColour(vec3 dir, float lit){
  float cone = pow(max(dot(dir, uSunDir), 0.), uFogSunPow);
  vec3 inSun = mix(uFogCol, uFogSun, cone) + uFogSun * uShaft * (.12 + .88 * cone);
  return mix(uFogCol * uAirShade, inSun, lit) + uFlash * vec3(.3, .36, .5);
}
vec3 haze(vec3 c, vec3 wp){
  return mix(c, hazeColour(normalize(wp - cameraPosition), sunnyAir(wp)), hazeAmount(wp));
}
`;