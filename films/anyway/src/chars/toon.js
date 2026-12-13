// Character shading shared by the ape and the lizard (v2): anime feature-film cel shading.
// Everything here works on Mesh, SkinnedMesh and InstancedMesh, with the film's lights (one DirectionalLight sun with
// shadows, a HemisphereLight sky fill, point lights for flashes), fog, and the reversed depth buffer.
//
// toonMaterial(opts) -> THREE.MeshToonMaterial with the v2 lighting. All colours are sRGB hex (or THREE.Color).
//   color (0xffffff)        albedo                         map            albedo texture (sRGB)
//   steps (3)               2: lit/shade · 3: + cast-shadow deep tone · 4: + bright highlight band
//   shade (0x8078d0)        hue of the shade tint (lavender/blue); only its hue counts, see shadeSat
//   shadeSat (0.42)         0 = grey shade, 1 = full shade hue
//   ambient (2.8)           sky-fill strength in the shade      fill (0.3)    sun bounce in the shade (x sun)
//   ambForm (0.6)           0 = flat ambient, 1 = full sky/ground gradient
//   edge (0.0)              where the terminator sits in N·L (raise it for more shade)   soft (0.0) extra edge softness
//   shadowHard (0.75)       0 = soft received shadows, 1 = razor-cut cel shadows
//   deep (0.62)             cast-shadow tone (x shade) when steps >= 3
//   hi (0.18), hiEdge (0.62)  bright band strength / N·L threshold when steps >= 4
//   rim (0xffc890)          hard warm rim on the sun side      rimStrength (1.0)   rimWidth (0.56, 0..1 of 1-N·V)
//   rimAlbedo (0.35)        how much the albedo tints the rim  rimPower (3.0)     falloff of the soft fill rim
//   fillRim (0x9fb6ff)      soft cool rim all round            fillRimStrength (0.35)
//   spec (0 = off)          anime highlight strength          specColor (0xfff2dd)   specSize (0.08, 0..1)
//   specType ('blob')       'blob' (round, eyes/scales/nails) | 'band' (hair angel ring along specAxis)
//   specAxis ([0,1,0])      object-space strand direction for 'band'
//   term (0.35)             saturated warm band on the shade side of the terminator   termColor (0xff5a3a)
//   scales (0 = off)        procedural reptile scales, cell size in object units   scaleDepth (0.5)  scaleLine (0.6 px, ink width)
//                           (scale lines fade out when a cell is < ~10 px on screen, and are lighter on the lit side)
//   scaleTint (0.08)        per-scale value variation
//   emissive, emissiveIntensity, emissiveMap   glowing parts (HDR, feeds the bloom); animate m.emissiveIntensity
//   transparent, opacity, side, alphaTest, vertexColors, normalMap, fog (true), flatShading
//   m.userData.uniforms holds every uniform above (rimColor, rimStrength, rimPower, shadeColor, ...) for animation.
//
// outline(mesh, opts) -> inverted-hull outline added as a child; constant width on screen; works on SkinnedMesh.
//   px (2.6)                line width in pixels at 1080 px (scales with the render size)
//   width                   v1 option (fraction of distance): kept, mapped to px relative to the v1 default 0.0022
//   color (0x1c1424), opacity (1)
//   depthBias (0)           metres: push the hull back so small creases / fur tufts don't get interior lines
//   maxWorld (0 = off)      cap the line width in metres (thin lines when the character is tiny on screen)
//   uses geometry attribute 'olNormal' when present (see smoothOutlineNormals) so hard-edged geometry doesn't crack.
// outlineAll(root, opts)   outline every mesh under root (skips outlines, glows and meshes with userData.noOutline)
// smoothOutlineNormals(geometry)  adds 'olNormal': normals averaged over welded positions (for boxes, cylinders...)
//
// eyeMaterial(opts) -> toon-lit procedural anime eye for a sphere/ellipsoid centred at its local origin looking along +z.
//   iris (0x7a4a22), pupil (0x0c0a10), sclera (0xfffaf2), glow (0xbff8ff: colour of the blank/glow state)
//   irisSize (0.62 rad), pupilSize (0.45 of the iris), slit (0 round .. 1 reptile slit), ring (0.35 dark iris rim)
//   lid (0 open .. 0.5 half-lidded .. 1 shut), lidBottom (0), lidColor (0x3a2c26), lidTilt (0), lidLine (0.06)
//   look ([0,0] radians: gaze x right, y up), catchlight (1.0), axis ([0,0,1]), up ([0,1,0]), center ([0,0,0])
//   uniforms (m.userData.uniforms): blank (0..1 eyes go blank white), glowAmount (0..1 HDR glow), lid, lidBottom,
//   look (Vector2), irisSize, pupilSize, slit, catchlight, glowIntensity (6)
//
// glowMaterial(color, intensity, opts) -> unlit HDR emissive (crystals, veins, hot cores) or an additive halo shell.
//   opts.mode ('solid' | 'halo'), core (0.6: white-hot where the surface faces the camera), power (2.0 halo falloff),
//   opacity (1), fog (true), facets (0: >0 adds hard crystal facet banding), pulse (uniform, 1)
//   uniforms: color, intensity, opacity, core, power, pulse
//
// furShells(mesh, opts) -> jagged anime fur tufts (pointed clumps) grown over the surface, as one child mesh that shares
//   the skeleton (SkinnedMesh ok), with its own depth-biased outline, so the silhouette reads as fur, not a blob.
//   count (auto from spacing), spacing (1.2), length (2.2), width (1.1), lift (0.32: 0 combed flat, 1 standing up)
//   (tip: spacing ~ 0.5 x length, width ~ 0.55 x length reads as anime clumps; tufts don't cast shadows by default)
//   flow ([0,-1,0] object-space comb direction, or a function (x,y,z,nx,ny,nz) -> [x,y,z]), jitter (0.22 rad)
//   curl (0.25), sizeJitter (0.35), mask((x,y,z,nx,ny,nz) -> 0..1 growth probability x size), seed (1)
//   normalBlend (0.93: tufts shade like the body), material (mesh.material), outline (true or outline opts: px 2.2,
//   depthBias 1.4 x width by default), castShadow (false)
//
// rampTexture(steps) -> v1 gradient map (kept for compatibility).
import * as THREE from 'three';

const ramps = new Map();
export function rampTexture(steps = 3) {
  if (ramps.has(steps)) return ramps.get(steps);
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i++) { const v = Math.round(255 * (0.35 + 0.65 * (i / Math.max(1, steps - 1)))); data.set([v, v, v, 255], i * 4); }
  const t = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  ramps.set(steps, t); return t;
}

const col = (c, d) => (c instanceof THREE.Color ? c.clone() : new THREE.Color(c ?? d));
const v3 = (a, d) => (a instanceof THREE.Vector3 ? a.clone() : new THREE.Vector3(...(a ?? d)));

// ---------------------------------------------------------------------------------------------------------------
// GLSL shared by the toon and eye materials
const TOON_PARS = /* glsl */`
uniform vec3 shadeColor; uniform float toonShadeSat; uniform float toonAmbient; uniform float toonFill; uniform float toonAmbForm;
uniform float toonEdge; uniform float toonSoft; uniform float toonShadowHard; uniform float toonDeep; uniform float toonHi; uniform float toonHiEdge;
uniform vec3 rimColor; uniform float rimStrength; uniform float rimWidth; uniform float rimPower; uniform float rimAlbedo;
uniform vec3 fillRimColor; uniform float fillRimStrength;
uniform vec3 specColor; uniform float specStrength; uniform float specSize;
uniform vec3 termColor; uniform float termStrength;
uniform float scaleSize; uniform float scaleDepth; uniform float scaleLine; uniform float scaleTint;
varying vec3 vToonObj;
varying vec3 vToonAxis;
const vec3 TLUM = vec3( 0.2126, 0.7152, 0.0722 );

float toonStep( float x, float e, float soft ) {
  float w = max( fwidth( x ) * 0.8, soft ) + 1e-5;
  return smoothstep( e - w, e + w, x );
}
vec3 toonHash3( vec3 p ) {
  p = vec3( dot( p, vec3( 127.1, 311.7, 74.7 ) ), dot( p, vec3( 269.5, 183.3, 246.1 ) ), dot( p, vec3( 113.5, 271.9, 124.6 ) ) );
  return fract( sin( p ) * 43758.5453123 );
}
// cellular noise: x = F1, y = F2; cellId = hash of the nearest cell
vec2 toonCells( vec3 x, out vec3 cellId ) {
  vec3 p = floor( x ); vec3 f = fract( x );
  float d1 = 8.0; float d2 = 8.0; cellId = vec3( 0.0 );
  for ( int k = - 1; k <= 1; k ++ ) for ( int j = - 1; j <= 1; j ++ ) for ( int i = - 1; i <= 1; i ++ ) {
    vec3 b = vec3( float( i ), float( j ), float( k ) );
    vec3 h = toonHash3( p + b );
    vec3 r = b + 0.15 + h * 0.7 - f;
    float d = dot( r, r );
    if ( d < d1 ) { d2 = d1; d1 = d; cellId = h; } else if ( d < d2 ) { d2 = d; }
  }
  return vec2( sqrt( d1 ), sqrt( d2 ) );
}
vec3 toonBump( vec3 surfPos, vec3 surfNorm, float h ) {
  vec3 sx = dFdx( surfPos ); vec3 sy = dFdy( surfPos );
  vec3 r1 = cross( sy, surfNorm ); vec3 r2 = cross( surfNorm, sx );
  float det = dot( sx, r1 );
  vec3 grad = sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 );
  return normalize( abs( det ) * surfNorm - grad );
}

// one light: cel coverage with a hardened shadow, hard warm rim on its side, anime highlight, terminator band
void toonLight( vec3 L, vec3 C, float sh, vec3 N, vec3 Ns, vec3 V, float NdV, vec3 alb,
    inout vec3 lit, inout vec3 allC, inout vec3 rim, inout vec3 spec, inout float castS, inout float term ) {
  float ndl = dot( N, L );
  float hs = 0.5 * ( 1.0 - toonShadowHard ) + 0.02;
  float shH = smoothstep( 0.5 - hs, 0.5 + hs, sh );
  float c = toonStep( ndl, toonEdge, toonSoft );
  float cs = c * shH;
  float clum = dot( C, TLUM );
  #if TOON_STEPS >= 4
    float hi = toonStep( ndl, toonHiEdge, toonSoft ) * shH;
    lit += C * ( cs + hi * toonHi );
  #else
    lit += C * cs;
  #endif
  allC += C;
  castS = max( castS, c * ( 1.0 - shH ) );
  // terminator: a thin saturated band just inside the shade
  term += toonStep( ndl, toonEdge - 0.22, toonSoft ) * ( 1.0 - c ) * shH * clum;
  // hard rim on the side of the silhouette that faces the light (screen-space, so a light behind still rims)
  float fres = 1.0 - NdV;
  float rimE = toonStep( fres, rimWidth, 0.0 );
  vec2 n2 = Ns.xy / max( length( Ns.xy ), 1e-4 );
  float l2len = length( L.xy );
  vec2 l2 = L.xy / max( l2len, 1e-4 );
  float spread = 1.0 - smoothstep( 0.05, 0.85, l2len );
  float side = smoothstep( - 0.15 - 0.9 * spread, 0.45 - 0.5 * spread, dot( n2, l2 ) );
  float back = smoothstep( - 0.35, 0.5, - L.z );
  side *= mix( 0.3, 1.0, back ) * smoothstep( - 0.75, - 0.2, dot( Ns, L ) + 0.5 * back );
  rim += C * mix( vec3( 1.0 ), alb * 3.0, rimAlbedo ) * rimE * side * mix( 1.0, shH, 0.9 );
  // anime specular
  vec3 H = normalize( L + V );
  #if TOON_SPEC == 2
    vec3 T = normalize( vToonAxis - N * dot( vToonAxis, N ) );
    float th = dot( T, H );
    float kk = sqrt( max( 0.0, 1.0 - th * th ) );
    float jag = 0.012 * sin( dot( vToonObj, vec3( 3.1, 0.7, 2.3 ) ) * 2.0 ) + 0.01 * sin( dot( vToonObj, vec3( - 1.3, 2.9, 0.4 ) ) * 3.7 );
    float s = toonStep( kk, 1.0 - specSize * 0.5 + jag, 0.0 );
  #elif TOON_SPEC == 1
    float s = toonStep( dot( N, H ), 1.0 - specSize * 0.5, 0.0 );
  #else
    float s = 0.0;
  #endif
  spec += C * s * cs;
}
`;

// replaces lights_fragment_begin/maps/end: builds the final cel colour into reflectedLight.directDiffuse
const TOON_LIGHTS = /* glsl */`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 tN = normalize( normal );
vec3 tNs = tN;
vec3 tV = geometryViewDir;
vec3 tAlb = diffuseColor.rgb;
float tCrease = 0.0;
#ifdef TOON_SCALES
{
  vec3 cid;
  vec2 cf = toonCells( vToonObj / scaleSize, cid );
  float edgeD = cf.y - cf.x;
  float cellPx = scaleSize / max( length( fwidth( vToonObj ) ), 1e-5 );
  float vis = smoothstep( 5.0, 14.0, cellPx );
  float dome = smoothstep( 0.0, 0.6, edgeD );
  tN = toonBump( geometryPosition, tN, dome * scaleDepth * scaleSize * 0.16 * vis );
  float lw = fwidth( edgeD );
  tCrease = ( 1.0 - smoothstep( lw * scaleLine, lw * ( scaleLine + 1.2 ), edgeD ) ) * vis;
  tAlb *= 1.0 + scaleTint * ( cid.x * 2.0 - 1.0 ) * vis;
}
#endif
float tNdV = saturate( dot( tNs, tV ) );
// sky fill (hemisphere + ambient), partly flattened like a cel ambient
vec3 tAmb = ambientLightColor;
#if NUM_HEMI_LIGHTS > 0
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
    {
      float hw = mix( 0.5, 0.5 * dot( tN, hemisphereLights[ i ].direction ) + 0.5, toonAmbForm );
      tAmb += mix( hemisphereLights[ i ].groundColor, hemisphereLights[ i ].skyColor, hw );
    }
  }
  #pragma unroll_loop_end
#endif
vec3 tLit = vec3( 0.0 ); vec3 tAll = vec3( 0.0 ); vec3 tRim = vec3( 0.0 ); vec3 tSpec = vec3( 0.0 );
float tCast = 0.0; float tTerm = 0.0;
#if NUM_DIR_LIGHTS > 0
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
    {
      float tSh = 1.0;
      #if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
        tSh = receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
      #endif
      toonLight( directionalLights[ i ].direction, directionalLights[ i ].color, tSh, tN, tNs, tV, tNdV, tAlb, tLit, tAll, tRim, tSpec, tCast, tTerm );
    }
  }
  #pragma unroll_loop_end
#endif
#if NUM_POINT_LIGHTS > 0
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
    {
      vec3 tLv = pointLights[ i ].position - geometryPosition;
      float tLd = length( tLv );
      vec3 tLc = pointLights[ i ].color * getDistanceAttenuation( tLd, pointLights[ i ].distance, pointLights[ i ].decay );
      tLit += tLc * toonStep( dot( tN, tLv / max( tLd, 1e-4 ) ), toonEdge, toonSoft );
    }
  }
  #pragma unroll_loop_end
#endif
float tSunLum = dot( tAll, TLUM );
vec3 tShadeHue = shadeColor / max( dot( shadeColor, TLUM ), 1e-3 );
vec3 tTint = mix( vec3( 1.0 ), tShadeHue, toonShadeSat );
vec3 tShadeE = tTint * ( tAmb * toonAmbient + tSunLum * toonFill );
#if TOON_STEPS >= 3
  tShadeE *= mix( 1.0, toonDeep, tCast );
#endif
vec3 tOut = tAlb * RECIPROCAL_PI * ( tShadeE + tLit );
tOut += tAlb * RECIPROCAL_PI * termColor * tTerm * termStrength * 0.6;
float tLitK = saturate( dot( tLit, TLUM ) / max( tSunLum, 1e-4 ) );
tOut = mix( tOut, tOut * mix( 0.6, 0.82, tLitK ), tCrease );
float tFr = pow( 1.0 - tNdV, rimPower );
tOut += fillRimColor * fillRimStrength * tFr * ( dot( tAmb, TLUM ) * toonAmbient ) * RECIPROCAL_PI * mix( 1.0, length( tAlb ) * 2.0, 0.3 );
tOut += tRim * rimColor * rimStrength * 1.8 * RECIPROCAL_PI;
tOut += tSpec * specColor * specStrength * RECIPROCAL_PI;
reflectedLight.directDiffuse = tOut;
reflectedLight.indirectDiffuse = vec3( 0.0 );
`;

function toonUniforms(o) {
  return {
    shadeColor: { value: col(o.shade, 0x8078d0) }, toonShadeSat: { value: o.shadeSat ?? 0.42 },
    toonAmbient: { value: o.ambient ?? 2.8 }, toonFill: { value: o.fill ?? 0.3 }, toonAmbForm: { value: o.ambForm ?? 0.6 },
    toonEdge: { value: o.edge ?? 0.0 }, toonSoft: { value: o.soft ?? 0.0 }, toonShadowHard: { value: o.shadowHard ?? 0.75 },
    toonDeep: { value: o.deep ?? 0.62 }, toonHi: { value: o.hi ?? 0.18 }, toonHiEdge: { value: o.hiEdge ?? 0.62 },
    rimColor: { value: col(o.rim, 0xffc890) }, rimStrength: { value: o.rimStrength ?? 1.0 }, rimWidth: { value: o.rimWidth ?? 0.56 },
    rimPower: { value: o.rimPower ?? 3.0 }, rimAlbedo: { value: o.rimAlbedo ?? 0.35 },
    fillRimColor: { value: col(o.fillRim, 0x9fb6ff) }, fillRimStrength: { value: o.fillRimStrength ?? 0.35 },
    specColor: { value: col(o.specColor, 0xfff2dd) }, specStrength: { value: o.spec ?? 0 }, specSize: { value: o.specSize ?? 0.08 },
    toonSpecAxis: { value: v3(o.specAxis, [0, 1, 0]).normalize() },
    termColor: { value: col(o.termColor, 0xff5a3a) }, termStrength: { value: o.term ?? 0.35 },
    scaleSize: { value: o.scales || 1 }, scaleDepth: { value: o.scaleDepth ?? 0.5 }, scaleLine: { value: o.scaleLine ?? 0.6 }, scaleTint: { value: o.scaleTint ?? 0.08 },
  };
}

function patchToon(m, U, extra = {}) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vToonObj;\nvarying vec3 vToonAxis;\nuniform vec3 toonSpecAxis;\n' + (extra.vpars ?? ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvToonObj = position;\nvToonAxis = normalize( normalMatrix * toonSpecAxis );\n' + (extra.vmain ?? ''));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <lights_toon_pars_fragment>', '#include <lights_toon_pars_fragment>\n' + TOON_PARS + (extra.fpars ?? ''))
      .replace('#include <lights_fragment_begin>', (extra.fpre ?? '') + TOON_LIGHTS + (extra.fpost ?? ''))
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <lights_fragment_end>', '');
  };
  m.customProgramCacheKey = () => 'toonv2' + (extra.key ?? '');
}

export function toonMaterial(o = {}) {
  const m = new THREE.MeshToonMaterial({
    color: col(o.color, 0xffffff), map: o.map ?? null, gradientMap: rampTexture(o.steps ?? 3),
    emissive: col(o.emissive, 0x000000), emissiveIntensity: o.emissiveIntensity ?? 1, emissiveMap: o.emissiveMap ?? null,
    transparent: !!o.transparent, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, alphaTest: o.alphaTest ?? 0,
    vertexColors: !!o.vertexColors, normalMap: o.normalMap ?? null, fog: o.fog ?? true, flatShading: !!o.flatShading,
  });
  const U = toonUniforms(o);
  const specType = o.spec ? (o.specType === 'band' ? 2 : 1) : 0;
  m.defines = { TOON_STEPS: o.steps ?? 3, TOON_SPEC: specType };
  if (o.scales) m.defines.TOON_SCALES = '';
  m.userData.uniforms = U;
  m.userData.toon = true;
  patchToon(m, U);
  return m;
}

// ---------------------------------------------------------------------------------------------------------------
// Outlines: inverted hull, extruded in screen space so the width is constant in pixels.
const OL_RES = { value: new THREE.Vector2(1080, 1920) };
const OL_VS = /* glsl */`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
#include <clipping_planes_pars_vertex>
uniform float olPx; uniform vec2 olRes; uniform float olBias; uniform float olMaxWorld;
#ifdef OL_NORMAL
attribute vec3 olNormal;
#endif
void main() {
  #include <morphinstance_vertex>
  #ifdef OL_NORMAL
    vec3 objectNormal = olNormal;
  #else
    vec3 objectNormal = vec3( normal );
  #endif
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vec3 olN = objectNormal;
  #ifdef USE_INSTANCING
    olN = mat3( instanceMatrix ) * olN;
  #endif
  vec3 nV = normalize( normalMatrix * olN );
  // push the hull back along the view ray (same pixel, farther depth)
  if ( olBias > 0.0 ) {
    mvPosition.xyz += normalize( mvPosition.xyz ) * olBias;
    gl_Position = projectionMatrix * mvPosition;
  }
  vec4 nC = projectionMatrix * vec4( nV, 0.0 );
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vec2 dPx = ( nC.xy - ndc * nC.w ) * olRes;
  float dl = length( dPx );
  vec2 dir = dl > 1e-6 ? dPx / dl : vec2( 0.0 );
  float px = olPx * min( olRes.x, olRes.y ) / 1080.0;
  if ( olMaxWorld > 0.0 ) {
    float worldPerPx = 2.0 * max( gl_Position.w, 1e-3 ) / ( projectionMatrix[ 1 ][ 1 ] * olRes.y );
    px = min( px, olMaxWorld / worldPerPx );
  }
  gl_Position.xy += dir * px * 2.0 / olRes * gl_Position.w;
  #include <clipping_planes_vertex>
  #include <fog_vertex>
}
`;
const OL_FS = /* glsl */`
#include <common>
#include <fog_pars_fragment>
#include <clipping_planes_pars_fragment>
uniform vec3 olColor; uniform float olOpacity;
void main() {
  #include <clipping_planes_fragment>
  gl_FragColor = vec4( olColor, olOpacity );
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export function outlineMaterial(o = {}) {
  const px = o.px ?? (o.width != null ? 2.6 * (o.width / 0.0022) : 2.6);
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      olPx: { value: px }, olBias: { value: o.depthBias ?? 0 }, olMaxWorld: { value: o.maxWorld ?? 0 },
      olColor: { value: col(o.color, 0x1c1424) }, olOpacity: { value: o.opacity ?? 1 },
    }]),
    vertexShader: OL_VS, fragmentShader: OL_FS, side: THREE.BackSide, fog: true, transparent: (o.opacity ?? 1) < 1,
  });
  mat.uniforms.olRes = OL_RES;
  mat.userData.isOutline = true;
  mat.userData.uniforms = mat.uniforms;
  return mat;
}

/** average normals over welded positions -> attribute 'olNormal' (outline hulls without cracks at hard edges) */
export function smoothOutlineNormals(geo, tol = 1e-4) {
  const p = geo.attributes.position; if (!p) return geo;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nn = geo.attributes.normal;
  const map = new Map(), acc = [], key = (i) => `${Math.round(p.getX(i) / tol)},${Math.round(p.getY(i) / tol)},${Math.round(p.getZ(i) / tol)}`;
  const tmpN = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const k = key(i); let a = map.get(k); if (a === undefined) { a = acc.length; acc.push(new THREE.Vector3()); map.set(k, a); } acc[a].add(tmpN.fromBufferAttribute(nn, i)); }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = acc[map.get(key(i))]; const l = v.length() || 1; out[i * 3] = v.x / l; out[i * 3 + 1] = v.y / l; out[i * 3 + 2] = v.z / l; }
  geo.setAttribute('olNormal', new THREE.BufferAttribute(out, 3));
  return geo;
}

export function outline(mesh, o = {}) {
  const mat = outlineMaterial(o);
  if (mesh.geometry.attributes.olNormal) mat.defines = { OL_NORMAL: '' };
  let ol;
  if (mesh.isSkinnedMesh) { ol = new THREE.SkinnedMesh(mesh.geometry, mat); ol.bind(mesh.skeleton, mesh.bindMatrix); ol.bindMode = mesh.bindMode; }
  else if (mesh.isInstancedMesh) { ol = new THREE.InstancedMesh(mesh.geometry, mat, mesh.count); ol.instanceMatrix = mesh.instanceMatrix; }
  else ol = new THREE.Mesh(mesh.geometry, mat);
  ol.frustumCulled = false; ol.castShadow = false; ol.receiveShadow = false; ol.userData.isOutline = true;
  ol.renderOrder = mesh.renderOrder;
  ol.onBeforeRender = (renderer) => {
    const rt = renderer.getRenderTarget(); const w = rt ? rt.width : renderer.domElement.width, h = rt ? rt.height : renderer.domElement.height;
    if (OL_RES.value.x !== w || OL_RES.value.y !== h) { OL_RES.value.set(w, h); mat.uniformsNeedUpdate = true; }
  };
  mesh.add(ol);
  ol.matrixAutoUpdate = false; ol.matrix.identity();
  return ol;
}

export function outlineAll(root, o = {}) {
  const list = [];
  root.traverse((m) => { if (m.isMesh && !m.userData.isOutline && !m.userData.noOutline && !m.material?.userData?.isGlow && !m.material?.userData?.isOutline) list.push(m); });
  return list.map((m) => outline(m, o));
}

// ---------------------------------------------------------------------------------------------------------------
// Eyes
const EYE_PARS = /* glsl */`
uniform vec3 eyeIris; uniform vec3 eyePupil; uniform vec3 eyeSclera; uniform vec3 eyeGlow; uniform vec3 eyeLidColor;
uniform float eyeIrisSize; uniform float eyePupilSize; uniform float eyeSlit; uniform float eyeRing;
uniform float eyeLid; uniform float eyeLidBottom; uniform float eyeLidTilt; uniform float eyeLidLine;
uniform vec2 eyeLook; uniform float eyeCatch; uniform float eyeBlank; uniform float eyeGlowAmt; uniform float eyeGlowI;
uniform vec3 eyeAxis; uniform vec3 eyeUp; uniform vec3 eyeCenter;
`;
const EYE_ALBEDO = /* glsl */`
vec3 eyeEmit = vec3( 0.0 );
{
  vec3 ef = normalize( eyeAxis ); vec3 er = normalize( cross( eyeUp, ef ) ); vec3 eu = cross( ef, er );
  vec3 ed = normalize( vToonObj - eyeCenter );
  float ex = dot( ed, er ), ey = dot( ed, eu ), ez = dot( ed, ef );
  // angular coordinates (radians) around the forward axis, minus the gaze
  float lon = atan( ex, ez ), lat = asin( clamp( ey, - 1.0, 1.0 ) );
  vec2 q = vec2( lon, lat ) - eyeLook;
  float ir = length( q ) / eyeIrisSize;
  float aaI = fwidth( ir ) * 0.8 + 1e-4;
  float inIris = 1.0 - smoothstep( 1.0 - aaI, 1.0 + aaI, ir );
  // iris: dark top, lighter bottom, a darker ring at its rim, fine radial streaks
  vec3 irisC = eyeIris * mix( 0.55, 1.35, smoothstep( 0.6, - 0.8, q.y / eyeIrisSize ) );
  irisC *= mix( 1.0, 0.35, smoothstep( 0.72, 0.98, ir ) * eyeRing / 0.35 );
  float ang = atan( q.y, q.x );
  irisC *= 0.9 + 0.1 * sin( ang * 23.0 + sin( ang * 7.0 ) * 2.0 );
  vec2 pq = q / ( eyeIrisSize * eyePupilSize );
  pq.x *= mix( 1.0, 4.5, eyeSlit );
  pq.y *= mix( 1.0, 0.62, eyeSlit );
  float pr = length( pq );
  float aaP = fwidth( pr ) * 0.8 + 1e-4;
  float inPupil = 1.0 - smoothstep( 1.0 - aaP, 1.0 + aaP, pr );
  vec3 eyeC = mix( eyeSclera, irisC, inIris );
  eyeC = mix( eyeC, eyePupil, inPupil * inIris );
  // blank: iris and pupil wash out to glowing white
  eyeC = mix( eyeC, eyeSclera, eyeBlank );
  // catchlights (fixed in eye space, upper-left of the iris), hidden when blank
  vec2 c1 = q - eyeIrisSize * vec2( - 0.38, 0.4 );
  vec2 c2 = q - eyeIrisSize * vec2( 0.34, - 0.42 );
  float k1 = 1.0 - smoothstep( 0.2 * eyeIrisSize - aaI, 0.2 * eyeIrisSize + aaI, length( c1 * vec2( 1.0, 0.85 ) ) );
  float k2 = 1.0 - smoothstep( 0.09 * eyeIrisSize - aaI, 0.09 * eyeIrisSize + aaI, length( c2 ) );
  float kk = max( k1, k2 * 0.85 ) * eyeCatch * ( 1.0 - eyeBlank ) * inIris;
  // eyelids: the top lid comes down (lid 0.5 = half-lidded), the bottom lid comes up; dark lash line on the lid edge
  float lidTop = cos( clamp( eyeLid, 0.0, 1.0 ) * PI ) + eyeLidTilt * ex - 0.12 * ex * ex;
  float lidBot = - cos( clamp( eyeLidBottom, 0.0, 1.0 ) * PI ) + 0.08 * ex * ex;
  float aaL = fwidth( ey ) * 0.8 + 1e-4;
  float underTop = smoothstep( lidTop - aaL, lidTop + aaL, ey );
  float underBot = 1.0 - smoothstep( lidBot - aaL, lidBot + aaL, ey );
  float lashT = smoothstep( lidTop - eyeLidLine - aaL, lidTop - eyeLidLine + aaL, ey ) * ( 1.0 - underTop ) * step( 0.001, eyeLid );
  float lashB = ( 1.0 - smoothstep( lidBot + eyeLidLine * 0.5 - aaL, lidBot + eyeLidLine * 0.5 + aaL, ey ) ) * ( 1.0 - underBot ) * step( 0.001, eyeLidBottom );
  // a soft lid shadow on the eyeball under the top lid
  float lidShade = smoothstep( lidTop - 0.45, lidTop - 0.02, ey ) * ( 1.0 - underTop );
  eyeC *= mix( 1.0, 0.72, lidShade * ( 1.0 - eyeBlank * 0.7 ) );
  float lid = max( underTop, underBot );
  eyeC = mix( eyeC, eyePupil * 1.4, max( lashT, lashB ) );
  eyeC = mix( eyeC, eyeLidColor, lid );
  diffuseColor.rgb = eyeC;
  float open = 1.0 - max( lid, max( lashT, lashB ) );
  eyeEmit = ( vec3( 1.0, 0.98, 0.95 ) * kk * 2.2 + eyeGlow * eyeGlowAmt * eyeGlowI * mix( 0.35, 1.0, eyeBlank ) ) * open;
}
`;

export function eyeMaterial(o = {}) {
  const m = toonMaterial({ rimStrength: 0.5, fillRimStrength: 0.2, term: 0, ambient: 2.0, ...o, color: 0xffffff, steps: 2 });
  const U = m.userData.uniforms;
  Object.assign(U, {
    eyeIris: { value: col(o.iris, 0x7a4a22) }, eyePupil: { value: col(o.pupil, 0x0c0a10) }, eyeSclera: { value: col(o.sclera, 0xfffaf2) },
    eyeGlow: { value: col(o.glow, 0xbff8ff) }, eyeLidColor: { value: col(o.lidColor, 0x3a2c26) },
    eyeIrisSize: { value: o.irisSize ?? 0.62 }, eyePupilSize: { value: o.pupilSize ?? 0.45 }, eyeSlit: { value: o.slit ?? 0 }, eyeRing: { value: o.ring ?? 0.35 },
    eyeLid: { value: o.lid ?? 0 }, eyeLidBottom: { value: o.lidBottom ?? 0 }, eyeLidTilt: { value: o.lidTilt ?? 0 }, eyeLidLine: { value: o.lidLine ?? 0.06 },
    eyeLook: { value: new THREE.Vector2(...(o.look ?? [0, 0])) }, eyeCatch: { value: o.catchlight ?? 1 },
    eyeBlank: { value: o.blank ?? 0 }, eyeGlowAmt: { value: o.glowAmount ?? 0 }, eyeGlowI: { value: o.glowIntensity ?? 6 },
    eyeAxis: { value: v3(o.axis, [0, 0, 1]) }, eyeUp: { value: v3(o.up, [0, 1, 0]) }, eyeCenter: { value: v3(o.center, [0, 0, 0]) },
  });
  const alias = { blank: 'eyeBlank', glowAmount: 'eyeGlowAmt', glowIntensity: 'eyeGlowI', lid: 'eyeLid', lidBottom: 'eyeLidBottom', look: 'eyeLook', irisSize: 'eyeIrisSize', pupilSize: 'eyePupilSize', slit: 'eyeSlit', catchlight: 'eyeCatch' };
  for (const [a, b] of Object.entries(alias)) U[a] = U[b];
  patchToon(m, U, { fpars: EYE_PARS, fpre: EYE_ALBEDO, fpost: '\ntotalEmissiveRadiance += eyeEmit;\n', key: 'eye' });
  m.userData.eye = true;
  return m;
}

// ---------------------------------------------------------------------------------------------------------------
// Glow
export function glowMaterial(color = 0x7ff6ff, intensity = 4, o = {}) {
  const halo = o.mode === 'halo';
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      color: { value: col(color, 0x7ff6ff) }, intensity: { value: intensity }, opacity: { value: o.opacity ?? 1 },
      core: { value: o.core ?? (halo ? 0 : 0.6) }, power: { value: o.power ?? 2.0 }, pulse: { value: o.pulse ?? 1 }, facets: { value: o.facets ?? 0 },
    }]),
    vertexShader: /* glsl */`
      #include <common>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      #include <fog_pars_vertex>
      varying vec3 vN; varying vec3 vV; varying vec3 vObj;
      void main() {
        #include <morphinstance_vertex>
        #include <beginnormal_vertex>
        #include <morphnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vN = normalize( transformedNormal ); vV = - mvPosition.xyz; vObj = position;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 color; uniform float intensity; uniform float opacity; uniform float core; uniform float power; uniform float pulse; uniform float facets;
      varying vec3 vN; varying vec3 vV; varying vec3 vObj;
      void main() {
        vec3 N = normalize( vN ); vec3 V = normalize( vV );
        float ndv = abs( dot( N, V ) );
        ${halo ? `
        float a = pow( ndv, power ) * opacity * pulse;
        gl_FragColor = vec4( color * intensity * a, a );
        ` : `
        vec3 c = color * intensity * pulse;
        if ( facets > 0.0 ) {
          vec3 fn = normalize( cross( dFdx( vV ), dFdy( vV ) ) );
          float f = fract( dot( fn, vec3( 0.37, 0.61, 0.23 ) ) * 3.0 * facets );
          c *= 0.7 + 0.6 * step( 0.5, f );
        }
        c = mix( c, vec3( max( c.r, max( c.g, c.b ) ) ) * 1.15, core * smoothstep( 0.55, 0.95, ndv ) );
        gl_FragColor = vec4( c, opacity );
        `}
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: o.fog ?? true, transparent: halo || (o.opacity ?? 1) < 1, depthWrite: !halo, blending: halo ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: halo ? THREE.FrontSide : (o.side ?? THREE.FrontSide), toneMapped: false,
  });
  mat.userData.isGlow = true;
  mat.userData.uniforms = mat.uniforms;
  return mat;
}

// ---------------------------------------------------------------------------------------------------------------
// Fur tufts
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export function furShells(mesh, o = {}) {
  const g = mesh.geometry, P = g.attributes.position, Nn = g.attributes.normal, I = g.index;
  const skinned = !!(mesh.isSkinnedMesh && g.attributes.skinIndex);
  const SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const tri = I ? I.count / 3 : P.count / 3;
  const vi = (t, k) => (I ? I.getX(t * 3 + k) : t * 3 + k);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  const cdf = new Float64Array(tri); let total = 0;
  for (let t = 0; t < tri; t++) { a.fromBufferAttribute(P, vi(t, 0)); b.fromBufferAttribute(P, vi(t, 1)); c.fromBufferAttribute(P, vi(t, 2)); total += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() * 0.5; cdf[t] = total; }
  const spacing = o.spacing ?? 1.2;
  const count = Math.min(o.count ?? Math.round(total / (spacing * spacing)), 60000);
  const R = rng(o.seed ?? 1);
  const L0 = o.length ?? 2.2, W0 = o.width ?? 1.1, lift = o.lift ?? 0.32, curl = o.curl ?? 0.25, jit = o.jitter ?? 0.22, sj = o.sizeJitter ?? 0.35, nb = o.normalBlend ?? 0.93;
  const flowFn = typeof o.flow === 'function' ? o.flow : null; const flow0 = new THREE.Vector3(...(Array.isArray(o.flow) ? o.flow : [0, -1, 0])).normalize();
  const pos = [], nor = [], oln = [], idx = [], skI = [], skW = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), na = new THREE.Vector3(), nbv = new THREE.Vector3(), nc = new THREE.Vector3();
  const tg = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), m = new THREE.Vector3(), tmp = new THREE.Vector3(), fl = new THREE.Vector3();
  const ring = (center, axisS, axisM, ws, wm, out) => { for (let k = 0; k < 4; k++) { const ang = (k / 4) * Math.PI * 2; const cx = Math.cos(ang), cy = Math.sin(ang); out.push(new THREE.Vector3().copy(center).addScaledVector(axisS, cx * ws).addScaledVector(axisM, cy * wm)); } };
  for (let k = 0; k < count; k++) {
    const r = R() * total; let lo = 0, hi = tri - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < r) lo = mid + 1; else hi = mid; }
    const t = lo; let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v;
    const i0 = vi(t, 0), i1 = vi(t, 1), i2 = vi(t, 2);
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2);
    p.set(0, 0, 0).addScaledVector(a, w).addScaledVector(b, u).addScaledVector(c, v);
    na.fromBufferAttribute(Nn, i0); nbv.fromBufferAttribute(Nn, i1); nc.fromBufferAttribute(Nn, i2);
    n.set(0, 0, 0).addScaledVector(na, w).addScaledVector(nbv, u).addScaledVector(nc, v).normalize();
    const mk = o.mask ? o.mask(p.x, p.y, p.z, n.x, n.y, n.z) : 1;
    if (mk <= 0 || R() > mk) continue;
    const sz = (1 + (R() * 2 - 1) * sj) * (0.6 + 0.4 * mk);
    const L = L0 * sz, W = W0 * sz * (0.8 + 0.4 * R());
    if (flowFn) fl.set(...flowFn(p.x, p.y, p.z, n.x, n.y, n.z)).normalize(); else fl.copy(flow0);
    tg.copy(fl).addScaledVector(n, -fl.dot(n)); if (tg.lengthSq() < 1e-6) tg.set(1, 0, 0).addScaledVector(n, -n.x); tg.normalize();
    tg.applyAxisAngle(n, (R() * 2 - 1) * jit);
    d.copy(n).multiplyScalar(lift).addScaledVector(tg, 1 - lift).normalize();
    s.crossVectors(d, n); if (s.lengthSq() < 1e-6) s.crossVectors(d, tmp.set(0, 1, 0)); s.normalize();
    m.crossVectors(s, d).normalize();
    const base = tmp.copy(p).addScaledVector(n, -0.3 * W).clone();
    const midC = base.clone().addScaledVector(d, L * 0.5).addScaledVector(n, L * 0.06);
    const tipC = base.clone().addScaledVector(d, L).addScaledVector(tg, L * curl * 0.35).addScaledVector(n, -L * curl * 0.15);
    const verts = []; ring(base, s, m, W * 0.5, W * 0.3, verts); ring(midC, s, m, W * 0.38, W * 0.2, verts); verts.push(tipC);
    const start = pos.length / 3;
    const axisPts = [base, base, base, base, midC, midC, midC, midC, tipC];
    for (let q = 0; q < 9; q++) {
      const vv = verts[q]; pos.push(vv.x, vv.y, vv.z);
      const rad = q < 8 ? new THREE.Vector3().subVectors(vv, axisPts[q]).normalize() : d.clone();
      const sn = rad.clone().multiplyScalar(1 - nb).addScaledVector(n, nb).normalize();
      nor.push(sn.x, sn.y, sn.z); oln.push(rad.x, rad.y, rad.z);
      if (skinned) { const best = w >= u && w >= v ? i0 : u >= v ? i1 : i2; skI.push(SI.getX(best), SI.getY(best), SI.getZ(best), SI.getW(best)); skW.push(SW.getX(best), SW.getY(best), SW.getZ(best), SW.getW(best)); }
    }
    for (let q = 0; q < 4; q++) { const q1 = (q + 1) % 4; idx.push(start + q, start + q1, start + 4 + q1, start + q, start + 4 + q1, start + 4 + q); idx.push(start + 4 + q, start + 4 + q1, start + 8); }
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  fg.setAttribute('olNormal', new THREE.Float32BufferAttribute(oln, 3));
  fg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  if (skinned) { fg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skI, 4)); fg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skW, 4)); }
  fg.setIndex(idx);
  { const ix = fg.index.array, pp = fg.attributes.position.array, on = fg.attributes.olNormal.array;
    for (let t = 0; t < ix.length; t += 3) { const A = ix[t] * 3, B = ix[t + 1] * 3, C = ix[t + 2] * 3;
      const ux = pp[B] - pp[A], uy = pp[B + 1] - pp[A + 1], uz = pp[B + 2] - pp[A + 2], wx = pp[C] - pp[A], wy = pp[C + 1] - pp[A + 1], wz = pp[C + 2] - pp[A + 2];
      const fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx;
      if (fx * (on[A] + on[B] + on[C]) + fy * (on[A + 1] + on[B + 1] + on[C + 1]) + fz * (on[A + 2] + on[B + 2] + on[C + 2]) < 0) { const tt = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tt; } } }
  fg.computeBoundingSphere();
  const mat = o.material ?? mesh.material;
  let fm;
  if (skinned) { fm = new THREE.SkinnedMesh(fg, mat); fm.bind(mesh.skeleton, mesh.bindMatrix); fm.bindMode = mesh.bindMode; }
  else fm = new THREE.Mesh(fg, mat);
  fm.castShadow = o.castShadow ?? false; fm.receiveShadow = true; fm.frustumCulled = false; fm.userData.isFur = true;
  mesh.add(fm); fm.matrixAutoUpdate = false; fm.matrix.identity();
  if (o.outline !== false) outline(fm, { depthBias: W0 * 1.4, px: 2.2, ...(typeof o.outline === 'object' ? o.outline : {}) });
  return fm;
}