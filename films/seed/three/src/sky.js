// The sky, painted like a backdrop: a gradient from the horizon up, the sun, flat-bottomed cumulus in bands above the
// horizon, and a higher deck of cloud that closes over in bad weather and tears open towards the sun.
import * as THREE from 'three';
import { makeMat } from './look.js';

const VS = /* glsl */`
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position * 3000. + cameraPosition, 1.); gl_Position = p.xyww; }
`;
const FS = /* glsl */`
varying vec3 vDir;
uniform vec3 uCloudLit, uCloudShade;
uniform float uCloudCover, uCloudClock, uCloudK;
float billow(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * (1. - abs(vnoise3(p) * 2. - 1.)); p = p * 2.02 + 11.3; a *= .5; } return s; }
// one band of cumulus: x = how lit, y = how thick, w = how much cloud
vec4 cumulus(vec3 d, float y0, float hgt, float freq, float seed, float cover){
  d.xz = rot2(uCloudClock * .1 * (.7 + seed * .25)) * d.xz;
  vec3 p = vec3(d.x, d.y * 2.4, d.z) * freq + seed * 17.;
  float n = billow(p) * .72 + vnoise3(p * .45 + 3.) * .62;
  float above = (d.y - y0) / hgt;
  float shape = n - (1. - cover) * 1.02 - smoothstep(.3, 1.15, above) * .6;
  float m = smoothstep(0., .03, shape) * smoothstep(0., .035, above);
  float lit = smoothstep(.2, .62, above * .8 + (n - .6) * 1.1);
  return vec4(lit, smoothstep(.04, .3, shape), above, m);
}
float deckField(vec2 q){ return fbm(q + .55 * vec2(fbm(q * 1.6 + 3.1), fbm(q * 1.6 - 5.2))); }
void main(){
  #ifdef DEPTH
  gl_FragColor = vec4(0.); return;
  #endif
  vec3 d = normalize(vDir);
  float sd = max(dot(d, uSunDir), 0.);
  vec3 c = skyAt(d);
  c += uFogSun * pow(sd, 60.) * .4;
  float tear = pow(sd, 3.) * .5;                                     // the cloud is thinner towards the sun
  // the high deck
  vec2 q = d.xz / (d.y + .25) * .5 + vec2(uCloudClock * .3, uCloudClock * .1);
  float th = mix(.82, .28, uCloudCover) + tear * .25;
  float n = deckField(q);
  float dm = smoothstep(th, th + .06, n) * smoothstep(.0, .22, d.y);
  float dcore = smoothstep(th + .03, th + .3, n);
  float dlit = smoothstep(-.03, .04, n - deckField(q + normalize(uSunDir.xz + 1e-4) * .08));
  vec3 dc = mix(uCloudShade, uCloudLit, clamp(dlit * .7 + (1. - dcore) * .4, 0., 1.) * uCloudK + (1. - uCloudK) * .22);
  dc = mix(dc, uFogSun, pow(sd, 4.) * .55 * (1. - dcore * .6));
  c = mix(c, dc, dm * .97);
  // cumulus near the horizon, in three bands (the nearer, the higher and bigger)
  float cov = clamp(uCloudCover * 1.15 - tear * .2, 0., 1.);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec4 k = cumulus(d, .035 + fi * .075, .16 + fi * .09, 5.2 - fi * 1.3, 1. + fi * 2.7, cov);
    vec3 cc = mix(uCloudShade, uCloudLit, clamp(k.x * .85 + (1. - k.y) * .3, 0., 1.) * uCloudK + (1. - uCloudK) * .2);
    cc = mix(cc, uFogSun * 1.15, pow(sd, 3.) * (1. - k.y) * .8);     // a bright lining towards the sun
    cc = mix(cc, uHorizon, (1. - smoothstep(.0, .16, d.y)) * .55);    // the far ones sink into the haze
    c = mix(c, cc, k.w * .96);
  }
  c += uFlash * vec3(.5, .58, .8) * (.35 + .65 * dm);
  // the sun's disc
  c += uSunCol * smoothstep(.99935, .9997, dot(d, uSunDir)) * (1. - dm) * 5.;
  // below the horizon: the same haze the ground fades into
  c = haze(c, cameraPosition + d * 280.);
  c = mix(c, hazeColour(d, 1.), smoothstep(.02, -.04, d.y));
  gl_FragColor = vec4(c, 1.);
}
`;

export function buildSky(scene) {
  const u = { uCloudLit: { value: new THREE.Vector3() }, uCloudShade: { value: new THREE.Vector3() }, uCloudCover: { value: 0.5 }, uCloudClock: { value: 0 }, uCloudK: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), makeMat({ vs: VS, fs: FS, uniforms: u, side: THREE.BackSide, depthWrite: false, cast: false, ink: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 900;
  mesh.userData.sky = true;
  scene.add(mesh);
  return {
    mesh,
    update(look, clouds) { u.uCloudLit.value.copy(look.cloudLit); u.uCloudShade.value.copy(look.cloudShade); u.uCloudCover.value = clouds.cover; u.uCloudClock.value = clouds.clock; u.uCloudK.value = clouds.lit; },
  };
}