import * as T from 'three';
import {cuts} from './cues.js';

const vs = `
  varying vec2 uv0;
  void main() {uv0 = uv; gl_Position=vec4(position.xy,0.,1.);}
`;

// Sample the depth discontinuity on the *near* side of an edge. This keeps the
// outline attached to the feather even when it moves over a bright window.
const contour = `
  varying vec2 uv0;
  uniform sampler2D picture, zMap;
  uniform vec2 px;
  uniform float exposure, focus, ink;
  float zAt(vec2 p) {
    return 32.0 / (160.0 - texture2D(zMap, p).x*159.8);
  }
  float occ(float base,float front) {
    float d = (base-front)/base;
    return smoothstep(.001,.009,d)*(1.0-smoothstep(.023,.075,d));
  }
  void main() {
    vec3 c = clamp(texture2D(picture,uv0).rgb,0.,2.);
    float z = zAt(uv0);
    float edge = 0.;
    float ao = 0.;
    float far = smoothstep(focus+.6,focus+5.,z);
    if(z<135.) {
      vec2 dx = max(1.,1.72/(1080.*px.x)) * px;
      for(int i=0; i<4; ++i){
        vec2 dir = i==0?vec2(1.,0.):i==1?vec2(0.,1.):i==2?vec2(.71,.71):vec2(-.71,.71);
        float za=zAt(uv0+dx*dir);
        float zb=zAt(uv0-dx*dir);
        // Reject a steep but continuous surface.
        float jump = max(za+zb-2.*z,0.)/z;
        edge=max(edge,smoothstep(.005,.025,jump));
        ao+=occ(z,zAt(uv0+dx*dir*4.5))+occ(z,zAt(uv0-dx*dir*4.5));
      }
      // The distant market dissolves into the painted stalls. Its depth pass
      // must dissolve too, or it leaves a row of empty outlines in the sky.
      float clarity = 1.-smoothstep(29.,46.,z);
      c *= 1.-ao * vec3(.064,.067,.042) * (1.-.7*far)*clarity;
      vec3 line = mix(c*vec3(.19,.14,.29),vec3(.035,.018,.073),.73);
      c = mix(c,line,edge*ink*mix(.82,.22,far)*clarity);
    }
    gl_FragColor = vec4(c*exposure,1.);
  }
`;

const glow = `
  varying vec2 uv0;
  uniform sampler2D picture;
  uniform vec2 px;
  void main(){
    vec3 c=vec3(0.);
    for(int i=0;i<9;i++){
      vec2 o = vec2(i%3-1,i/3-1);
      vec3 s = clamp(texture2D(picture,uv0+o*px*1.75).rgb,0.,2.);
      c += smoothstep(.68,1.23,dot(s,vec3(.35,.54,.11)))*s;
    }
    gl_FragColor=vec4(c/9.,1.);
  }
`;

const grade = `
  varying vec2 uv0;
  uniform sampler2D picture, halo;
  uniform float frame, flash, warmth;
  uniform vec2 px;
  float paper(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
    q+=dot(q,q.yzx+19.19);
    return fract((q.x+q.y)*q.z);
  }
  void main() {
    vec2 p=uv0;
    vec3 c=texture2D(picture,p).rgb;
    vec3 fog=vec3(0.);
    for(int i=0;i<12;++i){
      float theta = 2.4*float(i);
      fog += texture2D(halo,p+vec2(cos(theta),sin(theta))*sqrt(float(i)+.4)*vec2(.010,.0056)).rgb;
    }
    c += fog * (vec3(1.,.83,.47)/118.);
    vec2 q = (p-.5)*vec2(.92,1.);
    float v = smoothstep(.12,.57,dot(q,q));
    c *= 1.-.12*v;
    // Warm reflected sun, warm whites, cool shadow toe.
    c = max(vec3(0.),c);
    c *= vec3(1.+.043*warmth,1.009,1.-.035*warmth);
    float y = dot(c,vec3(.25,.64,.11));
    c = mix(vec3(y),c,1.045);
    c = max(c, vec3(.0));
    c = sRGBTransferOETF(vec4(c,1.)).rgb;
    c += (1.-smoothstep(.0,.35,y))*vec3(.017,.003,.022);
    c = mix(c,vec3(1.,.964,.83),flash);
    float grain = paper(gl_FragCoord.xy + mod(frame,23.)*19.)-.5;
    float fleck = paper(floor(gl_FragCoord.xy*.51))-.5;
    c += (grain*.031 + fleck*.012) * (1.-.65*smoothstep(.75,1.,y));
    gl_FragColor=vec4(c,1.);
  }
`;

const quad = new T.PlaneGeometry(2,2);
const screenCam = new T.OrthographicCamera(-1,1,1,-1,0,1);
function pass(fs, values, extra={}) {
  const uniforms = Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
  const mesh = new T.Mesh(quad, new T.ShaderMaterial({
    vertexShader:vs, fragmentShader:fs, uniforms,
    depthTest:false,depthWrite:false,...extra,
  }));
  mesh.frustumCulled=false;
  mesh.u = uniforms;
  return mesh;
}

export function frameRenderer(r,scene,camera,{w,h,ink,samples,fps,raw}) {
  const capture = new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(w,h),
    samples:samples===1?4:0});
  const sum = new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false});
  const light = new T.WebGLRenderTarget(Math.ceil(w/6),Math.ceil(h/6),{type:T.HalfFloatType,depthBuffer:false});
  const px = new T.Vector2(1/w,1/h);
  const collect=pass(contour,{picture:capture.texture,zMap:capture.depthTexture,px,exposure:1/samples,focus:9,ink},
    {transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor});
  const highlight=pass(glow,{picture:sum.texture,px});
  const final=pass(grade,{picture:sum.texture,halo:light.texture,px,frame:0,flash:0,warmth:.5});
  const show=(target,mesh)=>{ r.setRenderTarget(target); r.render(mesh,screenCam); };
  const info = scene.userData;
  return (t, update) => {
    if(raw){update(t);r.render(scene,camera);return}
    r.autoClear=false;
    r.setClearColor(0x000000,1);
    r.setRenderTarget(sum); r.clear();
    // Forward exposure, shortened for a cut landing between two frame times.
    const end=cuts.find(c=>c>t)??Infinity;
    const exposure=Math.min(.325/fps,end-t);
    for(let i=0;i<samples;i++){
      const f = samples===1 ? 0 : (i+.5)/samples;
      update(t+f*exposure);
      if(samples>1){
        // Decorrelate the subpixel pattern from time so a moving edge doesn't
        // line up with the sample sequence. Opposite pairs have zero mean.
        const sign=i%2?1:-1, j=(i>>1)+1;
        const jitter=n=>i===samples-1&&i%2===0?0:sign*((j*n)%1-.5);
        camera.setViewOffset(w,h,jitter(.754877666),jitter(.569840291),w,h);
      }
      collect.u.focus.value=info.focus ?? camera.position.z;
      collect.u.ink.value=ink*(info.ink ?? 1);
      r.setRenderTarget(capture);
      r.clear();
      r.render(scene,camera);
      show(sum,collect);
      if(samples>1) camera.clearViewOffset();
    }
    show(light,highlight);
    final.u.frame.value=t*fps;
    final.u.flash.value=info.flash || 0;
    final.u.warmth.value=info.warmth ?? .5;
    show(null,final);
    r.autoClear=true;
    info.overlay?.(t,r);
  };
}
