import * as T from 'three';
import {lib} from './glsl.js';

// Cel materials for built sets. A rig is one lighting set-up shared by all the
// materials made from it: a key direction, a shadow colour, three point lights
// and distance haze. Everything is flat tones with hard steps.
//   const r=rig(); const wall=r.toon(0x2a1650,{grain:.5});
//   r.key(dir,colour,strength)  r.ambient(colour)  r.point(i,pos,colour,radius)  r.haze(colour,density)
const vertex = `
varying vec3 vN, vW, vV; varying vec2 vUv;
void main(){
  #ifdef USE_INSTANCING
    mat4 m=modelMatrix*instanceMatrix;
  #else
    mat4 m=modelMatrix;
  #endif
  vec4 w=m*vec4(position,1.); vW=w.xyz; vUv=uv;
  vN=normalize(mat3(m)*normal);
  vec4 mv=viewMatrix*w; vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;
const fragment = `
uniform vec3 uColor, uEmit, uKeyDir, uKey, uAmb, uRim, uHaze;
uniform vec4 uP[3]; uniform vec3 uPc[3];
uniform float uHazeK, uGrain, uRimK, uBands, uOpacity;
varying vec3 vN, vW, vV; varying vec2 vUv;
${lib}
float steps(float v){ return smoothstep(.02,.06,v)*.55+smoothstep(.46,.5,v)*.45; }
void main(){
  vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.);
  vec3 base=uColor;
  #ifdef USE_GRAIN
    base*=1.+uGrain*(fbm(vW.xy*3.+vW.z*2.7)-.5);
  #endif
  vec3 c=base*(uAmb+uKey*steps(dot(N,uKeyDir)*.5+.5*uBands));
  for(int i=0;i<3;i++){
    vec3 d=uP[i].xyz-vW; float dist=length(d);
    float f=1.-smoothstep(0.,uP[i].w,dist); f*=f;
    c+=base*uPc[i]*steps(max(dot(N,d/dist),0.)*f*1.6);
  }
  float edge=1.-abs(dot(N,normalize(vV)));
  c+=uRim*uRimK*smoothstep(.62,.7,edge);
  c+=uEmit;
  c=mix(uHaze,c,exp(-uHazeK*length(vV)));
  gl_FragColor=vec4(c,uOpacity);
}`;

const lin=h=>h instanceof T.Color?h:new T.Color(h).convertSRGBToLinear();
export function rig() {
  const shared={
    uKeyDir:{value:new T.Vector3(-.5,.8,.45).normalize()}, uKey:{value:lin(0x8f86c9)},
    uAmb:{value:lin(0x2a2452)}, uRim:{value:lin(0x36e0ff)}, uHaze:{value:lin(0x0d0b24)}, uHazeK:{value:0},
    uP:{value:[0,1,2].map(()=>new T.Vector4(0,0,0,.001))}, uPc:{value:[0,1,2].map(()=>new T.Color(0,0,0))},
  };
  return {
    u:shared,
    toon(hex,{emit=0x000000,emitK=1,grain=0,rim=0,bands=1,side=T.FrontSide,opacity=1}={}) {
      const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side,
        defines:grain?{USE_GRAIN:1}:{}, transparent:opacity<1,
        uniforms:{...shared,uColor:{value:lin(hex)},uEmit:{value:lin(emit).clone().multiplyScalar(emitK)},
          uGrain:{value:grain},uRimK:{value:rim},uBands:{value:bands},uOpacity:{value:opacity}}});
      return m;
    },
    key(dir,hex,k=1){shared.uKeyDir.value.copy(dir).normalize();shared.uKey.value.copy(lin(hex)).multiplyScalar(k);},
    ambient(hex,k=1){shared.uAmb.value.copy(lin(hex)).multiplyScalar(k);},
    rim(hex,k=1){shared.uRim.value.copy(lin(hex)).multiplyScalar(k);},
    point(i,pos,hex,radius,k=1){shared.uP.value[i].set(pos.x,pos.y,pos.z,radius);shared.uPc.value[i].copy(lin(hex)).multiplyScalar(k);},
    haze(hex,density){shared.uHaze.value.copy(lin(hex));shared.uHazeK.value=density;},
  };
}

// The film's colours (sRGB hex). Dark is indigo and violet, never grey.
export const pal = {
  night:0x0d0b24, indigo:0x1a1446, violet:0x2a1650, plum:0x4a1e6b,
  magenta:0xc2185b, pink:0xff3d8b, cyan:0x36e0ff, teal:0x0fa3b1,
  amber:0xffb347, blood:0xd61f3c, moon:0xbfe6ff,
  skin:0xffd9c0, skinShade:0xb87f9c, skinDeep:0x6b4470,
  hair:0x123c4a, hairLight:0x2b8a99, hoodie:0xf2b632, hoodieShade:0xb5761f,
  shorts:0x1b1730, ink:0x120818, paper:0xf3ead8,
};
