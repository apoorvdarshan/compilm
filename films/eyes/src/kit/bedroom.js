import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pal} from './toon.js';
import {lib} from './glsl.js';
import {rng} from './scatter.js';

// Her bedroom, at night, as a painted background. Floor y=0, ceiling y=2.7, x from -2 to 2,
// z from -2.5 (the window wall) to 2.5 (the door wall). She stands near (0,0,.4).
//   const b=bedroom(rig); root.add(b.root);
//   b.surfaces  flat rectangles for kit/scatter.js {name,origin,u,v,normal}:
//               back, front, left, right, ceiling, floor, bedTop, deskTop, wardrobe, door, and extras:
//               poster1, poster2, poster3 (left wall), clock (its face, back wall), laptop (its screen),
//               glass (the window panes), curtainL, curtainR, rug, wardrobeSide
//   b.at        named points: lamp, window, door, bed, desk, stand (where she stands), and extras:
//               chair, shelf, clock, switch, wardrobe, rug, plush, pillow, ceilingLamp, laptop, plant, handle
//   b.avoid     [{at,r}] world circles eyes on the big walls should keep clear of (window and curtains,
//               door, wardrobe); also b.avoid.back and b.avoid.front for one wall each
//   b.bulbs     [Vector3] the fairy lights over the bed
//   b.light(t,{lamp=1,moon=1})  sets the rig's lights for this room; call it every update.
//               lamp and moon (0-1) scale the desk lamp and the moonlight, and the painted light with them.
//               More options: fairy (fairy lights, default = lamp), city (the view in the window,
//               default = moon), screen (laptop, default = lamp), hall (light under the door, default 1),
//               her (a Vector3: paints a soft contact shadow on the floor under her).
// The room is lit in its own materials (pools of lamp light, the moonlit patch thrown through the
// window, bounce colour, corner and contact shadows), using the rig's lights so shots can still steer it.
// Points 0 and 1 of the rig are the lamp and the window; point 2 is free for the shot.
export const room={w:4,h:2.7,d:5};

const VS=`
attribute vec4 aM; // emission, emission channel, cloth, pattern
varying vec3 vN,vW,vV,vC; varying vec4 vM; varying vec2 vUv;
void main(){
  vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vUv=uv; vM=aM;
  #ifdef USE_COLOR
    vC=color;
  #else
    vC=vec3(1.);
  #endif
  vN=normalize(mat3(modelMatrix)*normal);
  vec4 mv=viewMatrix*w; vV=-mv.xyz; gl_Position=projectionMatrix*mv;
}`;
const FS=(pre,body)=>`
uniform vec3 uColor,uKeyDir,uKey,uAmb,uHaze,uMoonDir,uMoonCol;
uniform vec4 uP[3]; uniform vec3 uPc[3]; uniform vec4 uWin,uHer;
uniform float uHazeK,uT,uMoonK,uGrain,uCh[6]; // channels: 1, lamp, fairy, city, screen, hall
varying vec3 vN,vW,vV,vC; varying vec4 vM; varying vec2 vUv;
${lib}
// A soft gradient with two painted steps in it.
float soft(float v){ v=clamp(v,0.,1.); return mix(v,smoothstep(.26,.34,v)*.55+smoothstep(.6,.68,v)*.45,.45); }
// Brush texture, laid on whichever plane the surface faces.
float wash(vec3 P,vec3 N){
  vec3 a=abs(N); vec2 q=a.y>.6?P.xz:a.x>.6?P.zy:P.xy;
  return fbm(q*1.1+3.)*.62+fbm(q*vec2(2.2,13.)+17.)*.38;
}
// Corners of the room go dark, the top most of all; things darken where they meet the floor.
float roomAO(vec3 P,vec3 N){
  vec3 w=1.-abs(N);
  float ax=exp(-min(P.x+2.,2.-P.x)/.5), az=exp(-min(P.z+2.5,2.5-P.z)/.5);
  float ac=exp(-max(2.7-P.y,0.)/.75), af=exp(-max(P.y,0.)/.14);
  return (1.-.34*w.x*ax)*(1.-.34*w.z*az)*(1.-w.y*(.5*ac+.3*af));
}
// Moonlight only lands where the window lets it: follow the ray back to the glass.
float moonGate(vec3 P){
  float t=(P.z+2.5)/(-uMoonDir.z);
  vec3 h=P+uMoonDir*t; float pen=.012+.026*t;
  vec2 q=h.xy-uWin.xy; q.x+=.014*sin(h.y*11.);
  float m=smoothstep(pen,-pen,sdBox(q,uWin.zw,0.));
  vec2 b=abs(h.xy-vec2(.45,1.6));
  m*=smoothstep(.024-pen,.024+pen,b.x)*smoothstep(.024-pen,.024+pen,b.y);
  return m*step(0.,t);
}
// The desk lamp: bright cones above and below the shade, a warm glow through it, nothing under the desk.
vec3 lampLight(vec3 P,vec3 N){
  vec3 d=uP[0].xyz-P; float dist=length(d); vec3 L=d/dist;
  float f=1.-smoothstep(0.,uP[0].w,dist); f*=1.35*f/(1.+.6*dist*dist);
  float a=-L.y;
  float cone=max(smoothstep(.56,.74,a),smoothstep(-.36,-.56,a));
  vec3 tint=mix(vec3(.4,.22,.17),vec3(1.),cone);
  float sh=1.;
  if(P.y<.72){ float s=(.752-P.y)/(uP[0].y-P.y); vec2 q=mix(P.xz,uP[0].xz,s);
    sh=smoothstep(-.03,.12,sdBox(q-vec2(-1.6,-1.7),vec2(.375,.6),0.)); }
  vec3 col=uPc[0]+uPc[0].r*vec3(0.,.02,.09);
  return col*tint*f*sh*soft(dot(N,L)*.75+.25);
}
#ifdef OCC
uniform vec3 uOc[16],uOh[16];
float occ(vec3 P){
  float a=1.;
  for(int i=0;i<16;i++){ vec3 q=abs(P-uOc[i])-uOh[i]; float d=length(max(q,0.)); a*=1.-.55*exp(-d/.12); }
  vec2 hd=P.xz-uHer.xy; a*=1.-.6*uHer.w*exp(-dot(hd,hd)/.045)*step(P.y,.02);
  return a;
}
#endif
// Posters and photographs: flat shapes, no words.
vec3 picture(vec2 q,float kind,float seed){
  vec3 c;
  if(kind<.5){ // a slotted sun over a striped sea
    c=mix(lin(vec3(1.,.55,.5)),lin(vec3(.1,.55,.8)),smoothstep(.4,1.,q.y));
    float sun=smoothstep(.235,.225,length(q-vec2(.5,.56)));
    sun*=1.-step(q.y,.52)*step(fract((q.y-.3)*16.),.38);
    c=mix(c,lin(vec3(1.,.9,.55)),sun);
    float w=q.y+.012*sin(q.x*22.+q.y*50.);
    if(q.y<.38) c=mix(lin(vec3(.13,.1,.5)),lin(vec3(.2,.8,.92)),step(.5,fract(w*10.)));
  } else if(kind<1.5){ // a ringed planet
    c=mix(lin(vec3(.95,.2,.55)),lin(vec3(.3,.1,.55)),smoothstep(.05,.75,length(q-vec2(.5,.55))));
    vec2 s=floor(q*vec2(9.,13.)); float st=step(.8,h21(s+3.))*smoothstep(.12,.06,length(fract(q*vec2(9.,13.))-.5));
    c=mix(c,vec3(1.),st);
    vec2 o=q-vec2(.5,.56); o=vec2(o.x*.9+o.y*.44,-o.x*.44+o.y*.9);
    float ring=smoothstep(.03,.02,abs(length(o*vec2(1.,3.4))-.33));
    float ball=smoothstep(.2,.19,length(o));
    c=mix(c,lin(vec3(1.,.95,.8)),ring*(1.-ball*step(0.,o.y)));
    vec3 pc=mix(lin(vec3(1.,.7,.25)),lin(vec3(1.,.4,.3)),step(.5,fract(o.y*9.+.2*sin(o.x*14.))));
    c=mix(c,pc,ball*(1.-ring*step(o.y,0.)));
  } else if(kind<2.5){ // mountains under a small moon
    c=mix(lin(vec3(1.,.5,.6)),lin(vec3(1.,.78,.35)),q.y);
    c=mix(c,lin(vec3(1.,.97,.85)),smoothstep(.095,.085,length(q-vec2(.68,.76))));
    for(int i=0;i<3;i++){ float k=float(i);
      float h=.56-.15*k+.17*abs(fract(q.x*(1.1+.5*k)+.3*k+.2)-.5)*2.*(1.-.25*k);
      c=mix(c,mix(lin(vec3(.62,.3,.75)),lin(vec3(.16,.08,.4)),k*.5),smoothstep(.006,-.006,q.y-h)); }
  } else { // a snapshot: sky, ground, one shape
    float a=h11(seed), b=h11(seed*1.7+2.), hz=.3+.3*b;
    c=mix(lin(hue(a+.45)*.55+.1),lin(mix(vec3(1.),hue(a),.55)),smoothstep(hz-.02,hz+.02,q.y+.05*sin(q.x*7.+seed)));
    c=mix(c,lin(mix(vec3(1.),hue(a+.12),.35)),smoothstep(.17,.15,length(q-vec2(.25+.5*h11(seed*3.1),.55+.2*b))));
  }
  return c;
}
${pre}
void main(){
  vec3 N=normalize(vN+1e-6)*(gl_FrontFacing?1.:-1.), P=vW, Vn=normalize(cameraPosition-vW);
  vec3 base=uColor*vC, emit=vec3(0.); float ao=1., cloth=0., grain=uGrain;
  ${body}
  float fold=dot(N,normalize(vec3(-.45,.55,.7)));
  base*=mix(1.,mix(.6,1.1,smoothstep(-.3,.5,fold)*.55+smoothstep(.04,.14,fold)*.45),cloth);
  float tex=wash(P,N);
  base*=1.+grain*(tex-.5);
  base*=mix(vec3(1.),vec3(1.2,.86,1.04),grain*2.*smoothstep(.46,.7,tex));
  vec3 lite=mix(base,vec3(max(base.r,max(base.g,base.b))),.3); // coloured light keeps some of its own hue
  ao*=roomAO(P,N);
  // Fill: the rig's ambient, plus warm bounce from the lamp corner and cool bounce from the window.
  vec3 dl=uP[0].xyz-P, dw=vec3(.45,1.5,-2.3)-P, db=vec3(.9,.05,.1)-P;
  vec3 fill=mix(uAmb,dot(uAmb,vec3(.333))*vec3(1.5,.6,1.9),.5)*.55*(.8+.26*N.y);
  fill+=uCh[1]*vec3(.4,.115,.27)/(1.+dot(dl,dl)*.2)*(.72+.28*dot(N,normalize(dl)));
  fill+=uMoonK*vec3(.1,.13,.4)/(1.+dot(dw,dw)*.11)*(.72+.28*dot(N,normalize(dw)));
  fill+=uMoonK*vec3(.05,.12,.3)*pow(1.-smoothstep(0.,2.6,length(db)),2.)*clamp(dot(N,normalize(db))*.6+.4,0.,1.);
  fill+=vec3(.2,.075,.27)*(.5*uCh[1]+.5*uMoonK)*(.85+.2*N.y);
  vec3 de=(P-vec3(1.4,.45,-1.2))*vec3(1.,1.,.55); fill+=uMoonK*vec3(.0,.1,.12)*exp(-dot(de,de)/.5); // the duvet's colour on the wall beside it
  vec3 c=base*fill*ao;
  c+=lite*uKey*.22*soft(dot(N,uKeyDir)*.5+.5)*ao;
  c+=mix(base,vec3(max(base.r,max(base.g,base.b))),.55)*uMoonCol*uMoonK*moonGate(P)*soft(max(dot(N,uMoonDir),0.)*1.7+cloth*.12);
  c+=lite*lampLight(P,N)*mix(ao,1.,.6);
  for(int i=1;i<3;i++){
    vec3 d=uP[i].xyz-P; float dist=length(d); float f=1.-smoothstep(0.,uP[i].w,dist);
    c+=lite*uPc[i]*f*f*(i==1?.5:1.)*soft(dot(N,d/dist)*.7+.3)*mix(ao,1.,.5);
  }
  c+=base*fill*.9*cloth*pow(1.-abs(dot(N,Vn)),2.5);
  c+=emit;
  gl_FragColor=vec4(mix(uHaze,c,exp(-uHazeK*length(vV))),1.);
}`;

// The view through the glass: sky, a low moon, a far tower and three rows of buildings, each
// sliding against the next as the camera moves.
const CITY=`
uniform float uT,uCh[6]; varying vec3 vW;
${lib}
vec3 lamp3(float h){ return h<.62?lin(vec3(1.,.72,.32)):h<.82?lin(vec3(.3,.88,1.)):lin(vec3(1.,.32,.62)); }
vec3 row(vec3 c,vec2 a,float sc,float y0,float hmax,float seed,vec3 tone,float winK){
  float u=a.x*sc+seed*17.3, id=floor(u), f=fract(u);
  float r=h11(id*1.31+seed*7.), w=.46-.12*h11(id*3.7+seed);
  float top=y0+hmax*(.22+.78*r*r);
  top+=step(.5,h11(id*5.1+seed))*step(abs(f-.5),w*.5)*hmax*.14;
  top=max(top,(y0+hmax*(.3+.9*r))*step(.7,h11(id*9.3+seed))*step(abs(f-.4),.014));
  float aa=.0012, ab=.0012*sc;
  float inside=smoothstep(aa,-aa,a.y-top)*smoothstep(ab,-ab,abs(f-.5)-w);
  inside=max(inside,smoothstep(aa,-aa,a.y-(y0+hmax*.1)));
  float nx=4.+floor(h11(id*2.3+seed)*5.);
  vec2 g=vec2((f-.5)/w*nx*.5,(top-a.y)*sc*nx/(2.7*w)), gi=floor(g), gf=fract(g);
  float on=step(.7,h21(gi*1.3+id*13.7+seed*31.));
  float shape=smoothstep(.46,.32,max(abs(gf.x-.5)*1.5,abs(gf.y-.5)*1.2))*(1.-.55*step(abs(gf.x-.5),.035))*(1.-.4*step(abs(gf.y-.56),.03));
  float ok=step(abs(f-.5),w*.94)*step(.35,g.y)*step(a.y,top);
  vec3 body=tone*(1.-.25*smoothstep(0.,hmax,top-a.y))*(.85+.3*h11(id+seed));
  body+=tone*2.2*smoothstep(.9/sc*.03,0.,top-a.y)+tone*.25*step(.5,fract(g.y*.5))*ok;
  return mix(c,body+lamp3(h21(gi*1.7+id+seed))*on*shape*ok*winK,inside);
}
void main(){
  vec3 d=normalize(vW-cameraPosition); vec2 a=d.xy/max(-d.z,.1), p=vW.xy-vec2(.45,1.55);
  vec3 c=mix(lin(vec3(1.,.4,.7)),lin(vec3(.4,.26,.9)),smoothstep(-.08,.2,a.y));
  c=mix(c,lin(vec3(.08,.1,.45)),smoothstep(.12,.8,a.y));
  float cl=fbm(a*vec2(5.,28.)+vec2(uT*.008,0.));
  c+=lin(vec3(1.,.45,.8))*.3*smoothstep(.5,.78,cl)*smoothstep(.55,.05,a.y)*smoothstep(-.06,.08,a.y);
  vec2 sg=a*44., si=floor(sg); float sr=h21(si+11.);
  float st=step(.9,sr)*smoothstep(.16,.03,length(fract(sg)-.5-(vec2(h21(si+3.),h21(si+7.))-.5)*.6));
  c+=vec3(.8,.9,1.)*st*smoothstep(.12,.4,a.y)*(.65+.35*sin(uT*1.3+sr*40.));
  vec2 m=a-vec2(-.09,.125); float md=length(m);
  c+=lin(vec3(.7,.9,1.))*(.22*exp(-md*md/.0025)+.1*exp(-md/.09));
  c=mix(c,vec3(.82,.9,1.02)*(1.-.2*smoothstep(.42,.6,fbm(m*55.+4.))),smoothstep(.027,.0245,md));
  c=row(c,a+p/300.,13.,-.035,.13,1.,lin(vec3(.5,.26,.78)),.9);
  // the far tower, with a slow red lamp on top
  vec2 q=a+p/300.-vec2(.12,0.); float tw=mix(.012,.0035,smoothstep(-.03,.3,q.y));
  float tower=smoothstep(.003,.0,abs(q.x)-tw)*step(q.y,.31);
  tower=max(tower,step(abs(q.y-.225),.007)*step(abs(q.x),.022));
  c=mix(c,lin(vec3(.42,.2,.7)),tower);
  c+=vec3(3.,.25,.4)*exp(-dot(q-vec2(0.,.315),q-vec2(0.,.315))/.00005)*(.55+.45*sin(uT*2.2));
  c=row(c,a+p/90.,7.,-.1,.25,2.,lin(vec3(.22,.12,.55)),1.5);
  c=row(c,a+p/40.,5.4,-.34,.37,3.,lin(vec3(.14,.08,.42)),1.5);
  // the glass itself: a slanting sheen, dimmer toward the frame
  c+=vec3(.03,.05,.09)*smoothstep(.2,.9,sin((p.x+p.y*.8)*3.2+.6));
  c*=.82+.18*smoothstep(.0,.25,min(.63-abs(p.x),.68-abs(p.y)));
  gl_FragColor=vec4(c*(.15+.85*uCh[3]),1.);
}`;

const C=h=>new T.Color(h).convertSRGBToLinear();
// A bent sheet of points: f(u,v) returns [x,y,z] (and optionally its own uv), normals smoothed.
const sheet=(nu,nv,f)=>{
  const pos=[],uv=[],idx=[];
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const p=f(i/nu,j/nv); pos.push(p[0],p[1],p[2]); uv.push(p[3]??i/nu,p[4]??j/nv); }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1; idx.push(a,c,b,b,c,d); }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
};
const rb=(w,h,d,r=.01,seg=2)=>new RoundedBoxGeometry(w,h,d,seg,Math.min(r,w/2,h/2,d/2)*.98);
const cyl=(rt,rbm,h,seg=16,open=false)=>new T.CylinderGeometry(rt,rbm,h,seg,1,open);
const sph=(r,ws=18,hs=12)=>new T.SphereGeometry(r,ws,hs);
const lathe=(pts,seg=24)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),seg);
const tube=(pts,r,seg=40,rs=6)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),seg,r,rs);
const TRS=(p=[0,0,0],r=[0,0,0],s=1)=>new T.Matrix4().compose(new T.Vector3(...p),
  new T.Quaternion().setFromEuler(new T.Euler(...r)),Array.isArray(s)?new T.Vector3(...s):new T.Vector3(s,s,s));
const smooth=x=>{x=Math.min(1,Math.max(0,x)); return x*x*(3-2*x);};

export function bedroom(rig) {
  const root=new T.Group(), surfaces={}, V=(x,y,z)=>new T.Vector3(x,y,z), rnd=rng(11);
  const at={lamp:V(-1.55,1.12,-1.75), window:V(.45,1.55,-2.5), door:V(-1.1,1.02,2.5), bed:V(1.35,.5,-1.2),
    desk:V(-1.6,.76,-1.7), stand:V(0,0,.4),
    chair:V(-.98,.45,-1.42), shelf:V(-1.9,1.5,-1.78), clock:V(-1.3,2.08,-2.46), switch:V(-.42,1.18,2.49),
    wardrobe:V(1.4,1.075,1.92), rug:V(-.1,0,.5), plush:V(1.7,.62,-1.96), pillow:V(1.38,.58,-2.08),
    ceilingLamp:V(0,2.58,0), laptop:V(-1.74,.885,-1.3), plant:V(1.72,.7,.72), handle:V(-.79,1,2.42)};
  const S=(name,origin,u,v)=>surfaces[name]={name,origin,u,v,normal:new T.Vector3().crossVectors(u,v).normalize()};
  const moonDir=V(-.2,.5,-.84).normalize();
  const occC=[], occH=[], occ=(c,h)=>{occC.push(V(...c)); occH.push(V(...h));};
  const own={uT:{value:0}, uCh:{value:[1,1,1,1,1,1]}, uMoonK:{value:1}, uMoonDir:{value:moonDir},
    uMoonCol:{value:C(0x6fb4ff).multiplyScalar(3.2)}, uWin:{value:new T.Vector4(.34,1.55,.46,.68)},
    uHer:{value:new T.Vector4(0,0,0,0)}, uOc:{value:occC}, uOh:{value:occH}};
  const mat=(body='',{color=0xffffff,pre='',uniforms={},defines={},side=T.FrontSide,vc=false,grain=.26}={})=>
    new T.ShaderMaterial({vertexShader:VS, fragmentShader:FS(pre,body), side, vertexColors:vc, defines,
      uniforms:{...rig.u,...own,uColor:{value:C(color)},uGrain:{value:grain},...uniforms}});

  // Everything modelled is gathered here and merged into a few meshes, coloured per vertex.
  const batches={solid:[],photo:[],glow:[]};
  let M=new T.Matrix4();
  const inM=(m,fn)=>{const old=M; M=old.clone().multiply(m); fn(); M=old;};
  const put=(g,hex,{p,r,s,emit=0,ch=0,cloth=0,pat=0,to='solid'}={})=>{
    if(g.index) g=g.toNonIndexed();
    g.applyMatrix4(M.clone().multiply(TRS(p,r,s)));
    const n=g.attributes.position.count, col=new Float32Array(n*3), am=new Float32Array(n*4), uv=g.attributes.uv;
    const one=typeof hex==='function'?null:C(hex);
    for(let i=0;i<n;i++){ const c=one||C(hex(uv.getX(i),uv.getY(i))); col.set([c.r,c.g,c.b],i*3); am.set([emit,ch,cloth,pat],i*4); }
    g.setAttribute('color',new T.BufferAttribute(col,3)); g.setAttribute('aM',new T.BufferAttribute(am,4));
    for(const k of Object.keys(g.attributes)) if(!['position','normal','uv','color','aM'].includes(k)) g.deleteAttribute(k);
    batches[to].push(g);
  };

  // ---- The shell: four walls, ceiling, floor. Plain, so the eyes have somewhere to open.
  const shell=(color,body='',extra={})=>mat(`ao*=occ(P); ${body}`,{color,defines:{OCC:1},grain:.5,...extra});
  const wallBody=`base*=mix(vec3(1.16,.9,1.),vec3(.9,.98,1.1),smoothstep(.1,2.5,P.y));`;
  const wallA=shell(0xa466d2,wallBody), wallB=shell(0xae68cc,wallBody);
  const flat=(name,origin,u,v,m,geo)=>{
    S(name,origin,u,v);
    const mesh=new T.Mesh(geo||new T.PlaneGeometry(2,2),m);
    if(!geo){ mesh.matrixAutoUpdate=false; mesh.matrix.makeBasis(u,v,surfaces[name].normal).setPosition(origin); }
    root.add(mesh); return mesh;
  };
  const hole=new T.Shape([[-2,0],[2,0],[2,2.7],[-2,2.7]].map(p=>new T.Vector2(...p)));
  hole.holes.push(new T.Path([[-.18,.87],[-.18,2.23],[1.08,2.23],[1.08,.87]].map(p=>new T.Vector2(...p))));
  flat('back',V(0,1.35,-2.5),V(2,0,0),V(0,1.35,0),wallA,new T.ShapeGeometry(hole).translate(0,0,-2.5));
  flat('front',V(0,1.35,2.5),V(-2,0,0),V(0,1.35,0),wallA);
  flat('left',V(-2,1.35,0),V(0,0,-2.5),V(0,1.35,0),wallB);
  flat('right',V(2,1.35,0),V(0,0,2.5),V(0,1.35,0),wallB);
  flat('ceiling',V(0,2.7,0),V(2,0,0),V(0,0,2.5),shell(0x8c5cc4,''));
  // Floorboards running away from the window, with a sheen of the window and the lamp in the varnish.
  flat('floor',V(0,0,0),V(2,0,0),V(0,0,-2.5),shell(0xd27f9c,`
    float px=P.x/.15, id=floor(px), fz=P.z/1.3+h11(id)*7., jd=floor(fz);
    base*=.88+.24*h21(vec2(id,jd)); base*=mix(vec3(1.),vec3(1.12,.88,.95),h11(id*3.+jd));
    base*=.94+.12*fbm(vec2(P.x*42.,P.z*1.6+id));
    float aa=fwidth(P.x)*1.2, dx=abs(fract(px+.5)-.5)*.15, dz=abs(fract(fz+.5)-.5)*1.3;
    base*=1.-.4*max(1.-smoothstep(.0012,.0035+aa,dx),1.-smoothstep(.0012,.0035+aa,dz));
    vec3 R=reflect(-Vn,N); float fr=pow(1.-abs(dot(N,Vn)),3.);
    vec3 hit=P+R*((-2.5-P.z)/min(R.z,-.01));
    emit+=lin(vec3(.3,.5,1.))*uCh[3]*fr*.8*smoothstep(.35,-.15,sdBox(hit.xy-uWin.xy,uWin.zw,0.))*step(R.z,0.);
    float ld=length(cross(uP[0].xyz-P,R)); emit+=uPc[0]*.12*fr*exp(-ld*ld/.04);
    // light from the corridor leaks under the door
    emit+=lin(vec3(.2,1.,.82))*uCh[5]*.5*exp(-(2.45-P.z)/.16)*smoothstep(.5,.3,abs(P.x+1.1))*base*4.;`));
  S('rug',V(-.1,.003,.5),V(.74,0,0),V(0,0,-.74));
  const rug=new T.Mesh(new T.CircleGeometry(1.09,72),shell(0xffffff,`
    vec2 q=P.xz-vec2(-.1,.5); float r=length(q), th=atan(q.y,q.x);
    if(r>1.052+.012*sin(th*72.)) discard;
    vec3 mag=lin(vec3(.8,.1,.4)), pk=lin(vec3(1.,.3,.6)), am=lin(vec3(1.,.72,.3)), vi=lin(vec3(.34,.13,.5)), cr=lin(vec3(1.,.88,.82));
    base=mix(mag,vi,smoothstep(.975,.985,r));
    base=mix(base,pk,smoothstep(.86,.87,r)*smoothstep(.93,.92,r));
    base=mix(base,am,smoothstep(.62,.63,r)*smoothstep(.72,.71,r));
    float da=(fract(th/6.2832*24.)-.5)*6.2832/24.*r; base=mix(base,cr,smoothstep(.03,.022,length(vec2(da,r-.79))));
    base=mix(base,pk,smoothstep(.008,.0,r-(.36+.12*abs(cos(th*4.)))));
    base=mix(base,vi,smoothstep(.008,.0,r-(.2+.07*abs(sin(th*4.)))));
    base=mix(base,am,smoothstep(.075,.065,r));
    base*=.9+.2*fbm(P.xz*36.); grain=.1;`));
  rug.rotation.x=-Math.PI/2; rug.position.set(-.1,.002,.5); root.add(rug);

  const K={trim:0xe6d8f8, wood:0xc06a50, woodDk:0x8a4660, frame:0x5a3a96, sheet:0xdcd0f6, duvet:0x18b6c2, lining:0xf9cfe0,
    pillow:0xfdeada, curtain:0xe0287a, brass:0xffb347, ink:0x2a1650, skirt:0x3a2070};
  // ---- Skirting.
  put(rb(4,.1,.026,.008),K.skirt,{p:[0,.05,-2.487]}); put(rb(.37,.1,.026,.008),K.skirt,{p:[-1.815,.05,2.487]});
  put(rb(2.57,.1,.026,.008),K.skirt,{p:[.715,.05,2.487]});
  put(rb(.026,.1,5,.008),K.skirt,{p:[-1.987,.05,0]}); put(rb(.026,.1,5,.008),K.skirt,{p:[1.987,.05,0]});

  // ---- The window: a real opening with a reveal, sash, sill and half-drawn curtains.
  const wx=.45, wy=1.55;
  [[-.21,wy,.06,1.48],[1.11,wy,.06,1.48],[wx,2.26,1.38,.06],[wx,.84,1.38,.06]].forEach(([x,y,w,h])=>put(rb(w,h,.158,.004),0xa98be6,{p:[x,y,-2.581]}));
  [[-.2175,wy,.075,1.51],[1.1175,wy,.075,1.51],[wx,2.2675,1.41,.075]].forEach(([x,y,w,h])=>put(rb(w,h,.03,.01),K.trim,{p:[x,y,-2.486]}));
  put(rb(1.5,.036,.24,.014),K.trim,{p:[wx,.851,-2.54]}); put(rb(1.32,.07,.02,.008),K.trim,{p:[wx,.795,-2.489]});
  [[-.155,wy,.05,1.36],[1.055,wy,.05,1.36],[wx,2.205,1.26,.05],[wx,.9,1.26,.06],[wx,wy,.04,1.36],[wx,1.6,1.26,.04]]
    .forEach(([x,y,w,h])=>put(rb(w,h,.04,.008),K.trim,{p:[x,y,-2.61]}));
  const glass=new T.Mesh(new T.PlaneGeometry(1.26,1.36),new T.ShaderMaterial({uniforms:own,vertexShader:VS,fragmentShader:CITY}));
  glass.position.set(wx,wy,-2.632); root.add(glass);
  S('glass',V(wx,wy,-2.625),V(.63,0,0),V(0,.68,0));
  put(cyl(.011,.011,2.36,10),K.brass,{p:[wx,2.43,-2.37],r:[0,0,Math.PI/2]});
  [-.74,1.64].forEach(x=>put(sph(.024),K.brass,{p:[x,2.43,-2.37]}));
  [-.66,1.56].forEach(x=>put(rb(.02,.02,.13,.006),K.brass,{p:[x,2.43,-2.435]}));
  const curtain=(x0,x1,folds,seed)=>sheet(folds*10,30,(u,v)=>{
    const ph=u*folds*2*Math.PI+seed, amp=.02+.022*v;
    const x=x0+(x1-x0)*u+.014*Math.sin(ph*.5+seed)*v+(u-.5)*.05*v*v;
    return [x,2.46-1.86*v-.012*Math.cos(ph+1)*v,-2.365+amp*Math.sin(ph)+.012*Math.sin(ph*2.3+v*3+seed)*v];
  });
  put(curtain(-.62,-.12,5,.6),K.curtain,{cloth:1,pat:4}); put(curtain(.8,1.52,7,2.1),K.curtain,{cloth:1,pat:4});
  S('curtainL',V(-.37,1.5,-2.31),V(.22,0,0),V(0,.85,0)); S('curtainR',V(1.16,1.5,-2.31),V(.33,0,0),V(0,.85,0));
  put(rb(1.0,.5,.05,.02),K.trim,{p:[wx,.42,-2.455]});
  for(let i=0;i<13;i++) put(rb(.045,.44,.03,.012),K.trim,{p:[wx-.45+i*.075,.42,-2.428]});
  put(cyl(.012,.012,.2,8),K.trim,{p:[wx-.53,.12,-2.455]}); put(cyl(.012,.012,.2,8),K.trim,{p:[wx+.53,.12,-2.455]});
  put(sph(.022,10,8),0xff6fa5,{p:[wx+.53,.24,-2.44]});
  // On the sill: a cactus in a pot, and a bottle.
  put(lathe([[0,0],[.034,0],[.045,.06],[.04,.062],[0,.062]],14),0xff8f9c,{p:[.12,.869,-2.47]});
  put(sph(.03,12,10),0x2fd0a0,{p:[.12,.965,-2.47],s:[1,1.5,1]}); put(sph(.016,8,6),0x2fd0a0,{p:[.148,.97,-2.47],s:[1,1.3,1]});
  put(lathe([[0,0],[.028,0],[.03,.07],[.012,.1],[.012,.14],[0,.14]],12),0x58d6ff,{p:[.63,.869,-2.47]});

  // ---- The bed along the right wall: frame, mattress, a duvet thrown over it, pillow, plush rabbit.
  put(rb(1.15,.22,2.12,.025),K.frame,{p:[1.4,.16,-1.33]});
  [[.87,-2.34],[1.93,-2.34],[.87,-.32],[1.93,-.32]].forEach(([x,z])=>put(cyl(.03,.024,.06,10),K.ink,{p:[x,.03,z]}));
  const head=new T.Shape(); head.moveTo(-.575,0); head.lineTo(.575,0); head.lineTo(.575,.62); head.quadraticCurveTo(0,.92,-.575,.62); head.closePath();
  put(new T.ExtrudeGeometry(head,{depth:.035,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:3,curveSegments:20}),K.frame,{p:[1.4,.1,-2.474]});
  put(rb(1.09,.19,2.06,.055,4),K.sheet,{p:[1.4,.36,-1.34],cloth:1});
  const bend=(s,edge,r=.045)=>{ // flat as far as `edge`, then over a rounded corner and straight down
    if(s<edge-r) return [s,0]; const q=s-(edge-r), arc=r*Math.PI/2;
    if(q<arc){const th=q/r; return [edge-r+r*Math.sin(th),r*(1-Math.cos(th))];}
    return [edge,r+q-arc];
  };
  put(sheet(64,84,(u,v)=>{
    const a=u*1.42, b=v*1.74, [ax,ay]=bend(a,1.1), [bz,by]=bend(b,1.5);
    const top=(1-smooth(ay/.07))*(1-smooth(by/.07)), hangA=smooth(ay/.1), hangB=smooth(by/.1);
    let h=.02+.017*Math.sin(5.2*b+2.1*a+1.3*Math.sin(3*a))+.011*Math.sin(9*a-4.2*b+2)+.007*Math.sin(15*b+6*a);
    h=h*top+.024*Math.exp(-(((b-.03)/.07)**2))*top;
    const dx=-(.034+.018*Math.sin(b*14+1.5*Math.sin(b*5.3)))*hangA, dz=(.03+.018*Math.sin(a*13+1.2*Math.sin(a*4.1)))*hangB;
    const drop=Math.max(ay,by)+.4*Math.min(ay,by)+.02*Math.sin(b*9+a*7)*Math.max(hangA,hangB);
    return [1.94-ax+dx,Math.max(.468+h-drop,.03),-1.76+bz+dz,a,b];
  }),(a,b)=>b<.2?K.lining:K.duvet,{cloth:1,pat:1});
  S('bedTop',V(1.4,.505,-1.1),V(.55,0,0),V(0,0,-.8));
  const cushion=(w,d,h)=>mergeGeometries([1,-1].map(s=>sheet(22,18,(u,v)=>{
    const x=u*2-1, z=v*2-1, k=Math.max(0,(1-Math.abs(x)**3)*(1-Math.abs(z)**3))**.45;
    return [x*w/2*(1-.05*(1-z*z)*(1-k)),s*h/2*k,z*d/2*(1-.05*(1-x*x)*(1-k))];
  }).toNonIndexed()));
  put(cushion(.7,.44,.17),K.pillow,{p:[1.38,.56,-2.1],r:[.32,0,.03],cloth:1});
  inM(TRS([1.7,.47,-1.94],[-.15,-.8,0]),()=>{
    const fur=0xffc4dc, o={cloth:1};
    put(sph(.08),fur,{p:[0,.085,0],s:[1,1.1,.86],...o}); put(sph(.068),fur,{p:[0,.205,.012],...o});
    put(new T.CapsuleGeometry(.019,.1,4,10),fur,{p:[-.036,.305,0],r:[0,0,.22],...o});
    put(new T.CapsuleGeometry(.019,.1,4,10),fur,{p:[.05,.26,.035],r:[1.25,0,-.5],...o});
    [-1,1].forEach(s=>{ put(sph(.03,10,8),fur,{p:[.078*s,.115,.03],s:[1,1.4,1],...o}); put(sph(.035,10,8),fur,{p:[.046*s,.022,.075],s:[1,.8,1.3],...o});
      put(sph(.009,8,6),K.ink,{p:[.027*s,.218,.071]}); });
    put(sph(.03,10,8),0xfff2ea,{p:[0,.188,.062],s:[1,.8,.8],...o}); put(sph(.008,8,6),0xff5c9a,{p:[0,.197,.087]});
  });
  put(rb(.075,.009,.155,.004),0x2a1650,{p:[1.22,.497,-.78],r:[0,.5,0]});
  put(rb(.066,.002,.145,.001),0x7fe8ff,{p:[1.22,.5025,-.78],r:[0,.5,0],emit:.9,ch:4});
  [[.22,.012,.29,0xff7a5c,.2],[.21,.01,.28,0x36e0ff,-.15],[.2,.012,.27,0xffd166,.4]].reduce((y,[w,h,d,c,ry])=>{
    put(rb(w,h,d,.003),c,{p:[.6,y+h/2,-1.5],r:[0,ry,0]}); return y+h;},0);
  put(lathe([[0,0],[.03,0],[.036,.085],[.032,.085],[.028,.01],[0,.01]],16),0xfff4e6,{p:[.58,.034,-1.52]});
  // Slippers kicked off by the bed.
  [[.66,-.96,.25],[.7,-.76,-.2]].forEach(([x,z,ry])=>inM(TRS([x,0,z],[0,ry,0]),()=>{
    put(sph(.05,12,8),0xff8fb8,{p:[0,.016,0],s:[1,.36,2.2],cloth:1}); put(sph(.05,12,8),0xffb0cc,{p:[0,.032,-.035],s:[1.05,.62,1.25],cloth:1});
  }));

  // ---- The desk in the back-left corner, with the lamp, a laptop asleep, and her things.
  put(rb(.75,.045,1.2,.012),K.wood,{p:[-1.6,.742,-1.7]});
  put(rb(.66,.68,.4,.012),K.wood,{p:[-1.62,.38,-2.08]});
  [.16,.375,.59].forEach(y=>{ put(rb(.02,.19,.36,.008),0xd27c5c,{p:[-1.285,y,-2.08]}); put(sph(.015,10,8),K.brass,{p:[-1.268,y,-2.08]}); });
  [[-1.925,-1.14],[-1.29,-1.14]].forEach(([x,z])=>put(rb(.045,.72,.045,.008),K.wood,{p:[x,.36,z]}));
  put(rb(.6,.03,.022,.006),K.wood,{p:[-1.61,.22,-1.14]}); put(rb(.022,.1,.72,.006),K.wood,{p:[-1.93,.67,-1.52]});
  S('deskTop',V(-1.6,.766,-1.7),V(.36,0,0),V(0,0,-.58));
  inM(TRS([at.lamp.x,.7645,at.lamp.z]),()=>{
    put(lathe([[0,0],[.058,0],[.064,.012],[.05,.032],[.064,.09],[.07,.14],[.052,.205],[.022,.25],[.013,.265],[.013,.3],[0,.3]]),0xf6c9d8);
    put(cyl(.006,.006,.08,8),K.brass,{p:[0,.32,0]});
    put(sph(.03,12,10),0xfff0c8,{p:[0,.35,0],emit:5,ch:1});
  });
  put(lathe([[.13,-.08],[.07,.08]],32),pal.amber,{p:[at.lamp.x,at.lamp.y,at.lamp.z],emit:1.5,ch:1});
  [[.13,-.08],[.07,.08]].forEach(([r,y])=>put(new T.TorusGeometry(r,.004,6,32),0xd98a2b,{p:[at.lamp.x,at.lamp.y+y,at.lamp.z],r:[Math.PI/2,0,0],emit:.5,ch:1}));
  put(rb(.23,.014,.33,.006),0xbdb6e0,{p:[-1.6,.772,-1.3]});
  put(rb(.012,.22,.33,.005),0xbdb6e0,{p:[-1.749,.8846,-1.3],r:[0,0,.314]});
  put(rb(.1,.002,.07,.001),0x9a92c8,{p:[-1.56,.7795,-1.3]});
  S('laptop',V(-1.7405,.8875,-1.3),V(0,0,-.15),V(-.0294,.0904,0));
  const screen=new T.Mesh(new T.PlaneGeometry(.3,.19),mat(`
    vec2 q=vUv; base=mix(lin(vec3(.1,.5,.9)),lin(vec3(.75,.15,.6)),smoothstep(.1,.9,q.y+.25*sin(q.x*3.)));
    base=mix(base,lin(vec3(1.,.8,.5)),smoothstep(.2,.19,length((q-vec2(.68,.6))*vec2(1.58,1.))));
    emit=base*uCh[4]*.9; base*=.1; grain=0.;`));
  screen.matrixAutoUpdate=false; screen.matrix.copy(TRS([-1.7425,.887,-1.3],[0,Math.PI/2,.314,'ZYX'])); root.add(screen);
  put(lathe([[0,0],[.034,0],[.038,.012],[.04,.09],[.036,.09],[.033,.014],[0,.014]],18),0xff6fa5,{p:[-1.42,.765,-1.18]});
  put(new T.TorusGeometry(.022,.006,6,14),0xff6fa5,{p:[-1.42,.81,-1.14],r:[0,Math.PI/2,0]});
  [[.15,.032,.21,0x36c8e0,.1],[.14,.026,.2,0xffb347,-.18],[.13,.022,.18,0xff5c9a,.3]].reduce((y,[w,h,d,c,ry])=>{
    put(rb(w,h,d,.004),c,{p:[-1.78,y+h/2,-2.1],r:[0,ry,0]}); put(rb(w-.012,h-.008,d-.006,.002),0xfff4e6,{p:[-1.774,y+h/2,-2.1],r:[0,ry,0]}); return y+h;},.765);
  put(rb(.15,.008,.2,.003),0xfff4e6,{p:[-1.4,.769,-1.62],r:[0,.25,0]}); put(cyl(.004,.004,.14,6),0xff3d8b,{p:[-1.39,.778,-1.6],r:[Math.PI/2,0,.9]});
  put(lathe([[0,0],[.036,0],[.038,.1],[.034,.1],[.032,.008],[0,.008]],16),0x36c8e0,{p:[-1.86,.765,-1.5]});
  [[0xff3d8b,.2,.3],[0xffb347,-.25,.1],[0xf3ead8,.1,-.3],[0x7a4fb0,-.1,-.15]].forEach(([c,rx,rz])=>
    put(cyl(.0045,.0045,.16,6),c,{p:[-1.86+rz*.05,.85,-1.5+rx*.05],r:[rx,0,rz]}));

  // ---- Her chair, pulled out and turned, a cardigan left over its back.
  inM(TRS([-.98,0,-1.42],[0,1.97,0]),()=>{
    put(rb(.4,.03,.38,.014),K.wood,{p:[0,.45,0]});
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sz])=>put(cyl(.019,.014,.44,10),K.wood,{p:[.165*sx,.22,sz<0?-.15:.16],r:[sz*.05,0,-sx*.05]}));
    [-1,1].forEach(s=>put(cyl(.015,.019,.46,10),K.wood,{p:[.165*s,.66,.19],r:[.13,0,0]}));
    put(tube([[-.175,0,0],[-.09,0,.026],[0,0,.036],[.09,0,.026],[.175,0,0]],.016,20,8),K.wood,{p:[0,.86,.213],s:[1,2.5,1]});
    put(tube([[-.17,0,0],[0,0,.03],[.17,0,0]],.013,16,8),K.wood,{p:[0,.67,.19],s:[1,1.6,1]});
    put(sph(.19,20,12),0x36c8e0,{p:[0,.478,0],s:[1,.17,.95],cloth:1});
    put(sheet(24,34,(u,v)=>{
      const s=v*.78, x=(u-.5)*.44*(1+.08*Math.sin(v*6)); let y,z,k;
      if(s<.24){y=.655+s; z=.2; k=1-s/.24;} else if(s<.33){const th=(s-.24)/.09*Math.PI; y=.895+.03*Math.sin(th); z=.2+.029*(1-Math.cos(th)); k=0;}
      else {y=.895-(s-.33); z=.258; k=(s-.33)/.45;}
      const wave=.016*Math.sin(u*15+v*2)*k;
      return [x,y-.012*Math.sin(u*9+1)*k,z+(s<.3?-1:1)*(Math.abs(wave)+.004)];
    }),0xff5c9a,{cloth:1});
    put(tube([[-.2,.87,.23],[-.235,.7,.25],[-.25,.5,.245],[-.24,.36,.26]],.036,16,8),0xff5c9a,{s:[1,1,.45],p:[0,0,.13],cloth:1});
  });
  // Her bag by the desk.
  inM(TRS([-.93,0,-2.3],[-.14,.25,0]),()=>{
    put(rb(.3,.42,.16,.07,4),0xff5a5f,{p:[0,.22,0],cloth:1}); put(rb(.22,.17,.06,.03,3),0xe8404f,{p:[0,.14,.09],cloth:1});
    put(new T.TorusGeometry(.04,.008,6,14,Math.PI),K.ink,{p:[0,.43,0]});
  });

  // ---- Two shelves over the desk: books, a cat, a plant that has grown down the wall, a globe.
  put(rb(.2,.025,1.05,.008),K.wood,{p:[-1.9,1.47,-1.78]}); put(rb(.2,.025,.7,.008),K.wood,{p:[-1.9,1.87,-1.45]});
  [[1.47,-2.2],[1.47,-1.36],[1.87,-1.72],[1.87,-1.18]].forEach(([y,z])=>put(rb(.14,.09,.02,.006),K.woodDk,{p:[-1.925,y-.055,z]}));
  const spines=[0xff3d8b,0x36e0ff,0xffb347,0xc2185b,0x0fa3b1,0xb89cff,0xf3ead8,0xff7a5c,0x4a6ad8,0xffd166];
  let bz=-2.28;
  for(let i=0;i<11;i++){ const w=.022+.028*rnd(), h=.16+.09*rnd(), d=.13+.03*rnd(), lean=i>8?-.28:0;
    put(rb(d,h,w,.004),spines[Math.floor(rnd()*spines.length)],{p:[-1.995+d/2+.02,1.4825+h/2-(lean?.004:0),bz+w/2+(lean?.035:0)],r:[lean,0,0]}); bz+=w+.002+(lean?.02:0); }
  inM(TRS([-1.9,1.4825,-1.68],[0,.9,0]),()=>{ // a small cat
    put(sph(.04,12,10),0xfff4e6,{p:[0,.04,0],s:[1,1.05,.9]}); put(sph(.034,12,10),0xfff4e6,{p:[0,.105,.008]});
    [-1,1].forEach(s=>put(new T.ConeGeometry(.013,.026,4),0xfff4e6,{p:[.02*s,.142,.004]})); put(sph(.012,8,6),0xff3d8b,{p:[0,.07,.034],s:[1.6,.5,.6]});
  });
  inM(TRS([-1.88,1.4825,-1.42]),()=>{ // the plant
    put(lathe([[0,0],[.045,0],[.058,.085],[.05,.088],[0,.08]],16),0xffd166);
    const green=[0x2fd0a0,0x1fb58c,0x58e0a8];
    for(let i=0;i<9;i++){ const a=i*2.4; put(sph(.03,8,6),green[i%3],{p:[.035*Math.cos(a),.1+.012*(i%3),.035*Math.sin(a)],s:[1,.45,.75],r:[.5*Math.sin(a),a,0],cloth:1}); }
    [[.07,.42,.06],[.085,.62,-.04],[.06,.26,-.1]].forEach(([out,len,dz],k)=>{
      const pts=[[0,.09,0],[out*.7,.1,dz*.5],[out+.03,.02,dz],[out+.035,-len*.5,dz*1.2],[out+.02,-len,dz*1.1]];
      put(tube(pts,.004,24,5),0x1fb58c);
      const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
      for(let i=2;i<10+k*3;i++){ const q=curve.getPoint(i/(10+k*3)), s=i%2?1:-1;
        put(sph(.026,8,6),green[(i+k)%3],{p:[q.x+.008,q.y,q.z+.022*s],s:[.5,1,.8],r:[.6*s,0,0],cloth:1}); }
    });
  });
  [[.14,.028,.2,0xb89cff,.2],[.13,.03,.19,0xff7a5c,-.1],[.12,.024,.17,0x36e0ff,.35]].reduce((y,[w,h,d,c,ry])=>{
    put(rb(w,h,d,.004),c,{p:[-1.91,y+h/2,-1.64],r:[0,ry,0]}); return y+h;},1.8825);
  inM(TRS([-1.9,1.8825,-1.38]),()=>{ // a globe
    put(cyl(.035,.045,.015,14),K.woodDk,{p:[0,.008,0]}); put(cyl(.005,.005,.05,6),K.brass,{p:[0,.035,0]});
    put(sph(.062,18,14),0x3aa8ff,{p:[0,.115,0]}); put(new T.TorusGeometry(.068,.004,6,24,Math.PI),K.brass,{p:[0,.115,0],r:[0,0,-1.2]});
  });
  put(rb(.012,.14,.11,.004),0xfff4e6,{p:[-1.95,1.955,-1.18],r:[0,0,-.18]});
  put(new T.PlaneGeometry(.085,.11),0xffffff,{p:[-1.942,1.956,-1.18],r:[0,Math.PI/2,-.18,'ZYX'],to:'photo',emit:7.3});

  // ---- Posters on the left wall, snapshots taped by the desk, a clock that has lost its numbers.
  const poster=(name,kind,y,z,w,h)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h),mat(`
      base=picture(vUv,uKind,0.); vec2 e=min(vUv,1.-vUv)*uSize;
      base=mix(lin(vec3(.97,.94,.9)),base,smoothstep(.022,.026,min(e.x,e.y))); grain=.1;`,
      {pre:'uniform float uKind; uniform vec2 uSize;',uniforms:{uKind:{value:kind},uSize:{value:new T.Vector2(w,h)}}}));
    m.rotation.y=Math.PI/2; m.position.set(-1.992,y,z); root.add(m);
    S(name,V(-1.988,y,z),V(0,0,-w/2),V(0,h/2,0));
    [[1,1],[-1,1],[1,-1],[-1,-1]].forEach(([a,b],i)=>put(rb(.004,.022,.06,.001),[0xffd166,0x36e0ff,0xff3d8b,0xb89cff][i],{p:[-1.99,y+b*(h/2-.004),z+a*(w/2-.004)],r:[a*b*.7,0,0]}));
  };
  poster('poster1',0,1.66,-.38,.52,.72); poster('poster2',1,1.5,.5,.44,.6); poster('poster3',2,1.76,1.24,.38,.5);
  const snap=(x,y,roll,seed,wall)=>put(new T.PlaneGeometry(.1,.12),0xffffff,{to:'photo',emit:seed,
    p:wall==='back'?[x,y,-2.494]:[1.968,y,x], r:wall==='back'?[0,0,roll]:[roll,-Math.PI/2,0,'YXZ']});
  [[-1.62,1.42,-.1],[-1.47,1.5,.14],[-1.34,1.36,-.06],[-1.2,1.47,.2],[-1.52,1.24,.08],[-1.05,1.33,-.16],[-1.28,1.2,.05]]
    .forEach(([x,y,roll],i)=>{ snap(x,y,roll,i+1,'back'); put(rb(.045,.016,.003,.001),[0xffd166,0xff3d8b,0x36e0ff][i%3],{p:[x-Math.sin(roll)*.058,y+Math.cos(roll)*.058,-2.492],r:[0,0,roll+.3]}); });
  put(cyl(.165,.165,.035,40),0xff6fa5,{p:[-1.3,2.08,-2.482],r:[Math.PI/2,0,0]});
  const clock=new T.Mesh(new T.CircleGeometry(.142,40),mat(`
    vec2 q=vUv*2.-1.; float r=length(q), an=atan(q.x,q.y);
    base=lin(vec3(.99,.95,.88));
    float tick=smoothstep(.03,.018,abs(fract(an/6.2832*12.+.5)-.5)*6.2832/12.*r)*step(.74,r)*step(r,.9);
    float hands=max(hand(q,1.483,.42,.035),hand(q,5.236,.66,.024));
    base=mix(base,lin(vec3(.16,.08,.3)),max(max(tick,hands),step(r,.06)));
    base=mix(base,lin(vec3(1.,.2,.5)),hand(q,floor(uT)*.10472,.76,.011)); grain=.06;`,
    {pre:`float hand(vec2 q,float a,float len,float w){ vec2 d=vec2(sin(a),cos(a)); return smoothstep(w+.012,w,sdSeg(q,-d*.1,d*len)); }`}));
  clock.position.set(-1.3,2.08,-2.464); root.add(clock);
  S('clock',V(-1.3,2.08,-2.462),V(.14,0,0),V(0,.14,0));

  // ---- Fairy lights swagged along the wall over the bed, snapshots pegged to the wire.
  const bulbs=[], pins=[-2.44,-1.86,-1.28,-.7,-.12,.46], wire=[];
  const wy2=(z)=>{ const k=Math.min(pins.length-2,Math.max(0,Math.floor((z-pins[0])/.58))), s=(z-pins[k])/.58; return 1.99-.17*4*s*(1-s)-.02*k; };
  for(let z=pins[0];z<=pins.at(-1)+1e-6;z+=.029) wire.push([1.975,wy2(z),z]);
  put(tube(wire,.0035,160,5),K.ink);
  pins.forEach(z=>put(sph(.009,8,6),0xff3d8b,{p:[1.985,wy2(z)+.004,z]}));
  const warm=[0xffc46b,0xffa24f,0xffd9a0,0xff7fb0,0xffc46b,0x7fe8ff];
  for(let z=pins[0]+.075,i=0;z<pins.at(-1)-.03;z+=.0885,i++){
    const p=V(1.966,wy2(z)-.018,z), c=warm[i%warm.length]; bulbs.push(p);
    put(sph(.013,10,8),c,{p:[p.x,p.y,p.z],s:[1,1.35,1],emit:3.2,ch:2,pat:5}); put(cyl(.006,.006,.012,6),K.ink,{p:[p.x,p.y+.02,p.z]});
    put(new T.PlaneGeometry(.34,.34),c,{p:[1.994,p.y,p.z],r:[0,-Math.PI/2,0],to:'glow'});
  }
  [[-2.15,.1],[-1.57,-.12],[-.99,.07],[-.41,-.09],[.17,.13]].forEach(([z,roll],i)=>{
    const y=wy2(z)-.07; snap(z,y,roll,i+11,'right'); put(rb(.006,.03,.012,.002),[0xffd166,0x36e0ff,0xff3d8b][i%3],{p:[1.972,y+.062,z-Math.sin(roll)*.06]}); });

  // ---- Ceiling lamp (off), light switch.
  put(cyl(.05,.06,.02,20),K.trim,{p:[0,2.69,0]}); put(cyl(.006,.006,.06,8),K.ink,{p:[0,2.66,0]});
  put(lathe([[.17,-.09],[.175,-.08],[.14,-.025],[.03,0]],36),0xc9b4ee,{p:[0,2.645,0],cloth:1});
  put(sph(.028,12,10),0xe6d8f8,{p:[0,2.58,0]});
  put(rb(.08,.12,.012,.005),K.trim,{p:[-.42,1.18,2.494]}); put(rb(.03,.05,.012,.004),0xffffff,{p:[-.42,1.18,2.487],r:[.2,0,0]});

  // ---- The door: frame, four sunk panels, a lever handle, corridor light along the floor.
  const doorC=0xc08ef0, doorD=0x9868d8;
  put(rb(.9,2.04,.01,.002),doorD,{p:[-1.1,1.03,2.495]});
  [[-1.495,1.03,.11,2.04],[-.705,1.03,.11,2.04],[-1.1,1.99,.68,.12],[-1.1,.11,.68,.2],[-1.1,.98,.68,.13],[-1.1,1.4875,.09,.885],[-1.1,.5625,.09,.705]]
    .forEach(([x,y,w,h])=>put(rb(w,h,.045,.006),doorC,{p:[x,y,2.4675]}));
  [[-1.59,1.06,.08,2.12],[-.61,1.06,.08,2.12],[-1.1,2.09,1.06,.08]].forEach(([x,y,w,h])=>put(rb(w,h,.07,.012),K.trim,{p:[x,y,2.465]}));
  S('door',V(-1.1,1.025,2.44),V(-.42,0,0),V(0,.98,0));
  put(cyl(.027,.027,.012,16),K.brass,{p:[-.745,1,2.439],r:[Math.PI/2,0,0],emit:.2});
  put(cyl(.008,.008,.03,8),K.brass,{p:[-.745,1,2.428],r:[Math.PI/2,0,0],emit:.2});
  put(rb(.12,.017,.02,.007),K.brass,{p:[-.795,1,2.414],emit:.2}); put(rb(.02,.045,.004,.002),K.brass,{p:[-.745,.9,2.443],emit:.2});
  put(rb(.86,.008,.004,.001),0x4dffd2,{p:[-1.1,.006,2.447],emit:3,ch:5});

  // ---- The wardrobe, with boxes kept on top of it.
  const wd=0xa4527c, wdL=0xd27c9e;
  put(rb(1.1,2.15,.5,.012),wd,{p:[1.4,1.075,2.225]});
  put(rb(1.12,.14,.05,.012),wdL,{p:[1.4,2.08,1.95]});
  [1.1275,1.6725].forEach((x,i)=>{
    put(rb(.535,1.86,.012,.003),wd,{p:[x,1.07,1.972]});
    [[x-.2325,1.07,.07,1.86],[x+.2325,1.07,.07,1.86],[x,1.955,.395,.09],[x,.185,.395,.09],[x,1.3,.395,.07]].forEach(([px,py,w,h])=>put(rb(w,h,.04,.006),wdL,{p:[px,py,1.945]}));
    const hx=i?x-.225:x+.225;
    put(cyl(.009,.009,.22,8),K.brass,{p:[hx,1.08,1.9],emit:.15}); [-.08,.08].forEach(dy=>put(cyl(.006,.006,.03,6),K.brass,{p:[hx,1.08+dy,1.912],r:[Math.PI/2,0,0]}));
  });
  S('wardrobe',V(1.4,1.075,1.92),V(-.52,0,0),V(0,1.03,0));
  S('wardrobeSide',V(.846,1.075,2.2),V(0,0,.24),V(0,1.03,0));
  put(rb(.5,.22,.36,.02),0xff8fb8,{p:[1.22,2.26,2.2]}); put(rb(.52,.06,.38,.015),0xffb0cc,{p:[1.22,2.385,2.2]});
  put(rb(.3,.17,.3,.02),0x36c8e0,{p:[1.7,2.235,2.22],r:[0,.25,0]}); put(cyl(.06,.06,.44,14),0xb89cff,{p:[1.68,2.38,2.2],r:[0,.25,Math.PI/2]});

  // ---- A plant by the wall, and what she dropped on the floor.
  inM(TRS([1.72,0,.72]),()=>{
    put(lathe([[0,0],[.1,0],[.135,.23],[.145,.25],[.12,.25],[0,.22]],20),0xff8f6a);
    const leaf=(L,W)=>sheet(6,12,(u,v)=>{ const x=(u-.5)*W*Math.sin(Math.PI*Math.min(1,v*.98+.02))**.75, z=v*L; return [x,.35*Math.abs(x)-.4*z*z/L,z]; });
    for(let i=0;i<8;i++){ const a=i*2.4+.4, R=.16+.2*rnd(), H=.5+.55*rnd()*(i%2?1:.6), tip=[Math.sin(a)*R,H,Math.cos(a)*R];
      put(tube([[0,.22,0],[Math.sin(a)*R*.3,H*.6,Math.cos(a)*R*.3],tip],.007,12,5),0x159a7c);
      put(leaf(.3+.14*rnd(),.15+.07*rnd()),i%2?0x1fbf8f:0x2fd9a4,{p:tip,r:[-.35+.5*rnd(),a,0,'YXZ'],cloth:1}); }
  });
  const mound=(rx,rz,h,seed)=>sheet(20,20,(u,v)=>{
    let x=u*2-1, z=v*2-1; [x,z]=[x*Math.sqrt(1-z*z/2),z*Math.sqrt(1-x*x/2)];
    const k=Math.max(0,1-x*x-z*z)**.6, n=.4+.2*Math.sin(x*5+seed)+.14*Math.sin(z*7+x*3+seed*2)+.3*Math.abs(Math.sin(x*8-z*5+seed))+.16*Math.abs(Math.sin(z*11+x*4));
    return [x*rx*(1+.14*Math.sin(z*4+seed)),.005+h*k*n,z*rz*(1+.12*Math.sin(x*5+seed*3))];
  });
  put(mound(.27,.2,.045,1),0xc9b4ee,{p:[1.02,0,.12],r:[0,.4,0],cloth:1});
  put(mound(.07,.04,.03,4),0xff3d8b,{p:[.55,0,.02],r:[0,1,0],cloth:1});

  // ---- Where furniture stands, the walls and floor go dark.
  occ([1.4,.25,-1.33],[.575,.25,1.07]); occ([-1.6,.742,-1.7],[.375,.03,.6]); occ([-1.62,.38,-2.08],[.33,.34,.2]);
  occ([1.4,1.075,2.2],[.55,1.075,.275]); occ([1.4,.5,-2.45],[.575,.42,.03]); occ([-1.9,1.47,-1.78],[.1,.02,.52]);
  occ([-1.9,1.87,-1.45],[.1,.02,.35]); occ([-.98,.45,-1.42],[.2,.02,.2]); occ([1.72,.12,.72],[.11,.12,.11]);
  occ([-.93,.2,-2.35],[.15,.2,.08]); occ([.45,.5,-2.45],[.5,.3,.05]); occ([-.37,1.5,-2.38],[.22,.9,.03]);
  occ([1.16,1.5,-2.38],[.33,.9,.03]); occ([1.4,2.3,2.2],[.45,.14,.2]); occ([0,2.64,0],[.14,.05,.14]);
  while(occC.length<16) occ([0,-50,0],[.1,.1,.1]);

  // ---- Merge and add.
  const solid=new T.Mesh(mergeGeometries(batches.solid),mat(`
    cloth=vM.z; int k=int(vM.w+.5);
    if(k==1){ vec2 g=vUv/.12; g.x+=.5*mod(floor(g.y),2.); base=mix(base,base*1.35+vec3(.03,.1,.1),smoothstep(.2,.16,length(fract(g)-.5))*step(.2,vUv.y)); }
    if(k==4){ base*=mix(.55,1.08,smoothstep(.2,.95,abs(N.z))); float gate=smoothstep(.2,-.1,sdBox(P.xy-vec2(.45,1.55),vec2(.63,.68),0.));
      emit+=base*uCh[3]*(.12+.55*gate)*(.3+.7*abs(N.z))*vec3(1.,.75,1.7); }
    emit+=base*vM.x*uCh[int(vM.y+.5)]*(k==5?.82+.18*sin(uT*2.1+P.z*23.):1.);`,{vc:true,side:T.DoubleSide,grain:.14}));
  root.add(solid);
  const photos=new T.Mesh(mergeGeometries(batches.photo),mat(`
    vec2 q=vUv; base=picture((q-vec2(.1,.22))/vec2(.8,.7),3.,vM.x);
    base=mix(lin(vec3(.98,.96,.92)),base,step(.1,q.x)*step(q.x,.9)*step(.22,q.y)*step(q.y,.92)); grain=.06;`,{vc:true,side:T.DoubleSide}));
  root.add(photos);
  const glow=new T.Mesh(mergeGeometries(batches.glow),new T.ShaderMaterial({vertexShader:VS,vertexColors:true,uniforms:own,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,fragmentShader:`
    uniform float uCh[6],uT; varying vec3 vC,vW; varying vec2 vUv;
    void main(){ float d=length(vUv-.5)*2.; float g=(exp(-d*d*7.)*.5+exp(-d*d*40.)*.5)*(1.-smoothstep(.75,1.,d));
      gl_FragColor=vec4(vC*g*.55*uCh[2]*(.85+.15*sin(uT*2.1+vW.z*23.)),1.); }`}));
  glow.renderOrder=2; root.add(glow);

  const win=[[-.3,1.1],[-.3,1.95],[.45,1.1],[.45,1.95],[1.2,1.1],[1.2,1.95]].map(([x,y])=>({at:V(x,y,-2.5),r:.52}));
  const way=[{at:V(-1.1,.55,2.5),r:.62},{at:V(-1.1,1.55,2.5),r:.62},{at:V(1.4,.6,2.5),r:.62},{at:V(1.4,1.6,2.5),r:.62}];
  const avoid=[...win,...way]; avoid.back=win; avoid.front=way;
  return {root,surfaces,at,avoid,bulbs,
    light(t,{lamp=1,moon=1,fairy=lamp,city=moon,screen=lamp,hall=1,her=null}={}) {
      rig.key(moonDir,0x9fc4ff,.75*moon+.1); rig.ambient(0x3d2f8f,1.05); rig.rim(pal.cyan,1); rig.haze(pal.night,.015);
      rig.point(0,at.lamp,pal.amber,3.6,2.6*lamp);
      rig.point(1,V(.45,1.4,-2.0),0x4f9dff,3.2,1.5*moon);
      own.uT.value=t; own.uMoonK.value=moon;
      const ch=own.uCh.value; ch[1]=lamp; ch[2]=fairy; ch[3]=city; ch[4]=screen; ch[5]=hall;
      if(her) own.uHer.value.set(her.x,her.z,0,1); else own.uHer.value.w=0;
    }};
}
