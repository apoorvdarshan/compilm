import * as T from 'three';
import {rig,pal} from '../kit/toon.js';
import {eye} from '../kit/eye.js';
import {girl} from '../kit/girl.js';
import {bedroom} from '../kit/bedroom.js';
import {place,rng} from '../kit/scatter.js';
import {lib} from '../kit/glsl.js';
import {beats,heartbeats} from '../story.js';

// first, 10–13 s. Low in front of her, looking up past her shoulder at the door
// wall. She is a dark shape with a cyan edge, hunched over the fist she holds
// to her chest; amber gets out between her fingers and up under her chin. Three
// eyes open in the room behind her, search in jumps, and at 12.5, as her head
// whips round, all snap onto her.
//   node render.mjs --shot=first --t=10.0,10.7,10.8,10.95,11.3,11.7,12.1,12.4,12.5,12.6,12.9 --scale=.5 --samples=2 --sheet --cols=6 --out=out/first/a
const V=(x,y,z)=>new T.Vector3(x,y,z);
const sat=x=>Math.min(1,Math.max(0,x));
const ss=(a,b,x)=>{x=sat((x-a)/(b-a)); return x*x*(3-2*x);};
const mix=(a,b,k)=>a+(b-a)*k;
const outCubic=x=>1-(1-sat(x))**3;
const step=(a,x)=>x>=a?1:0;
const bump=(x,w)=>Math.exp(-((x/w)**2));
// 0 → 1 with a wet overshoot: fast, past the mark, back.
const spring=(x,k=9,w=20)=>x<=0?0:1-Math.exp(-k*x)*Math.cos(w*x);
const HOLD=12.9;                 // the last three frames do not move at all
const TURN=beats.turn;
// Her head: held dead still, a short wind-up the wrong way, round in five frames, past the mark and back.
const turnAt=t=>{ const k=(t-TURN)/.17; return -.13*ss(TURN-.065,TURN-.005,t)*(1-sat(k*3))+2.*(k<=0?0:spring(k*.36,7.5,9.5)); };
// Each eye makes a small wet sound as it opens. A beat later she hears it.
const HEAR=[beats.wallEye+.17,beats.wallEye2+.15,beats.wallEye3+.13];
const snapTo=x=>outCubic(x/.07);                                         // her eyes: there in two frames
const up=(x,d=.17)=>ss(0,d,x);                                           // her body: five frames, eased both ends, and it stays
const flinch=(x,hold,fall)=>ss(0,.15,x)*(1+.1*bump(x-.2,.07))*(1-ss(hold,hold+fall,x));   // up, a touch past, held, let go slowly
const flick=(x)=>x<=0?0:-.5*bump(x-.045,.035)+.22*Math.sin(x*75)*Math.exp(-x*11);   // her fingers close on the light: it dips, flutters, comes back

// The three, each its own animal. room.js copies pos, size, roll, hue, kind, seed
// and pupil from here: keep the two in step.
//   keys   where it looks before it finds her: [time, x, y] in radians, held, with a jump between
//   jump   how long a jump takes · rest  how far it opens while it searches · blink  seconds after opening
//   wide   how far it opens once it has her
//   lock   where it ends up looking, set by eye so the iris sits toward her on screen (a flat eye on
//          the ceiling, seen from below, reads by where its iris is, not by true aim) · pin  the pupil then
const EYES=[
  // bloodshot and frantic, over her shoulder
  {t0:beats.wallEye, pos:V(.0,2.33,2.5), n:V(0,0,-1), size:.56, roll:.06, hue:.975, kind:0, seed:4.2, pupil:.44, veins:2.1,
    jump:.06, rest:1.04, blink:[.52], lock:[-.34,-.3], pin:.17, pool:1.5, reach:1, wide:1.3,
    keys:[[0,.0,-.05],[10.98,-.5,.12],[11.2,.42,.2],[11.46,.5,-.22],[11.74,-.1,-.3],[11.96,-.55,-.1],[12.2,.3,.24],[12.37,.55,.05]]},
  // small, quick and cold, a slit, by the door; it blinks twice
  {t0:beats.wallEye2, pos:V(-.1,1.86,2.5), n:V(0,0,-1), size:.36, roll:-.2, hue:.5, kind:1, seed:11.7, pupil:.4, veins:.6,
    jump:.04, rest:.92, blink:[.34,.5], lock:[-.56,.1], pin:.42, pool:1.2, reach:1.1, wide:1.12,
    keys:[[0,.1,.1],[11.82,.58,.25],[11.93,-.2,.32],[12.04,-.55,.05],[12.16,-.5,-.25],[12.27,.25,-.3],[12.36,.6,.0],[12.44,.3,.2]]},
  // huge, heavy-lidded and slow, three pupils, in the ceiling
  {t0:beats.wallEye3, pos:V(-.14,2.7,1.56), n:V(0,-1,0), size:.86, roll:Math.PI+.1, hue:.26, kind:7, seed:23.1, pupil:.46, veins:1.3,
    jump:.2, rest:.7, blink:[], lock:[-.3,-.2], pin:.36, pool:.62, reach:.66, wide:.86,
    keys:[[0,.1,.25],[12.26,.45,.05],[12.42,-.1,-.12]]},
];


// The wall around an eye is skin. Before the eye opens the plaster swells and throbs; its grain is
// pulled into streaks round the swelling, creased above and bagged below; and as the lids part it
// splits a little at both corners. Once the eye is open it carries a pool of that eye's colour that
// stops a little way out, so the wall keeps its own violet.
const socketFrag=`
uniform vec4 uS;   // swell, open, light, seed
uniform vec3 uC; uniform float uR; uniform vec2 uX;   // colour and reach of its light · split, throb
varying vec2 vQ;
${lib}
float crack(vec2 q,vec2 c,float an,float len,float k){
  vec2 d=vec2(cos(an),sin(an)), m=c+d*len*.55*k+vec2(-d.y,d.x)*.05*len, e=m+vec2(cos(an+.5),sin(an+.5))*len*.45*k;
  return smoothstep(.016,.004,min(sdSeg(q,c,m),sdSeg(q,m,e)))*step(.02,k);
}
void main(){
  vec2 q=vQ; float S=uS.x*(1.+uX.y), O=uS.y;
  float r=length(q*vec2(.78,1.45+.5*(1.-O)))*(1.-.04*uX.y);
  float up=q.y/(length(q)+.05), an=atan(q.y*1.6,q.x);
  float w=vn(q*vec2(1.6,3.)+uS.w)*.5;
  float band=abs(fract(r*2.6+w)-.5);
  float ring=smoothstep(1.02,1.2,r)*smoothstep(2.3,1.4,r);
  float crease=smoothstep(.09,.02,band)*smoothstep(1.02,1.2,r)*smoothstep(2.1,1.3,r)*smoothstep(.15,.5,abs(up));
  float under=smoothstep(1.5,1.05,r)*smoothstep(.6,1.,r)*smoothstep(.05,.7,-up);
  float streak=smoothstep(.6,.8,vn(vec2(an*2.4+uS.w,r*12.)))*ring;          // the grain, pulled round it
  float fine=smoothstep(.62,.85,vn(vec2(an*2.4+uS.w+5.,r*12.+3.)))*ring;
  float split=0.;
  for(int i=0;i<2;i++){ float sx=i==0?1.:-1.; vec2 c=vec2(1.05*sx,0.), p=vec2(q.x,q.y);
    float base=i==0?0.:3.14159, f=float(i);
    split=max(split,crack(p,c,base-.55*sx,.5+.2*h11(uS.w+f),uX.x));
    split=max(split,crack(p,c,base+.08*sx,.75+.3*h11(uS.w+f+3.),uX.x));
    split=max(split,crack(p,c,base+.6*sx,.42+.2*h11(uS.w+f+7.),uX.x)); }
  float a=(under*.3+crease*.38+streak*.2)*S+split*.55;
  vec3 rgb=lin(vec3(.09,.02,.2))*a;
  float hi=smoothstep(1.02,1.22,r)*smoothstep(1.75,1.3,r)*smoothstep(.15,.85,up);   // the top of the swelling catches what light there is
  rgb+=lin(vec3(.5,.36,.9))*(.07*hi+.04*fine)*S;
  float d=length(q*vec2(.8,1.))+.12*(fbm(q*1.3+uS.w)-.5), e=fwidth(d)*1.5+.02;
  d=(d-.85)/uR+.85;
  float fall=smoothstep(1.75,.85,d);
  float pool=.25*smoothstep(1.22+e,1.22-e,d)+.75*fall*fall;
  rgb+=uC*uS.z*pool*.2;
  float fade=smoothstep(2.95,2.1,length(q)); rgb*=fade; a*=fade;
  gl_FragColor=vec4(rgb,a);
}`;
// Wet light on the lid. As the lids part a bead of it runs along the upper one, corner to corner,
// and again, smaller, after a blink. The curve is the kit eye's own upper lid.
const wetFrag=`
uniform vec4 uW;   // openness, where the bead is (-1…1), strength, seed
uniform vec3 uC;
varying vec2 vQ;
${lib}
void main(){
  vec2 q=vQ; float O=uW.x, Oc=clamp(O,0.,1.), seal=1.-smoothstep(0.,.55,O);
  float x=clamp(q.x,-1.,1.), ax=max(1.-x*x,0.);
  float lid=O*.66*pow(ax+.004,.62+1.1*seal)-.07*(1.-Oc)*ax, d=q.y-lid-.04;
  float line=smoothstep(.035,.012,abs(d))*smoothstep(1.,.86,abs(q.x))*(.5+.5*smoothstep(.3,.7,vn(vec2(q.x*9.+uW.w,2.))));
  float run=exp(-pow((q.x-uW.y)/.3,2.));
  float bead=smoothstep(.075,.02,length(vec2(q.x-uW.y,d*1.5)));
  gl_FragColor=vec4(mix(vec3(1.,.95,.97),uC,.25)*(line*run*.8+bead)*uW.z,0.);
}`;
// The light in her fist. It sits inside the hand and is hidden by whatever is in
// front of it, so it shows as a hot edge round the fingers and a glow on her chest.
const glowFrag=`
uniform vec4 uL;   // strength, time, -, -
varying vec2 vQ;
${lib}
void main(){
  float r=length(vQ*vec2(1.,.9));
  float c=exp(-r*r*26.)*2.6+exp(-r*5.5)*.55+exp(-r*2.2)*.1;
  c*=smoothstep(1.,.5,r);
  gl_FragColor=vec4(mix(lin(vec3(1.,.45,.08)),lin(vec3(1.,.86,.5)),exp(-r*9.))*c*uL.x,0.);
}`;
// And the few thin rays of it that get out between her fingers.
const rayFrag=`
uniform vec4 uL;
varying vec2 vQ;
${lib}
void main(){
  vec2 q=vQ; float r=length(q), an=atan(q.y,q.x), rays=0.;
  for(int i=0;i<6;i++){
    float f=float(i), dir=-2.7+f*1.07+.45*h11(f*7.1)+.05*sin(uL.y*1.3+f*2.);
    float d=abs(mod(an-dir+3.14159,6.28318)-3.14159);
    float len=.3+.4*h11(f*5.3)+.08*sin(uL.y*2.1+f*4.);
    rays+=smoothstep(.035+.03*h11(f*3.3),.0,d)*smoothstep(len,.03,r)*smoothstep(.02,.1,r)*(.45+.55*h11(f*2.9));
  }
  gl_FragColor=vec4(lin(vec3(1.,.62,.2))*rays*.2*uL.x,0.);
}`;
// A street lamp below the window behind us throws the window up onto the wall she has her back to.
const streetFrag=`
uniform float uT,uK;
varying vec2 vQ;
${lib}
void main(){
  vec2 q=vQ; q.x+=.28*q.y-.05;
  float e=.035;
  float pane=smoothstep(.62+e,.62-e,abs(q.x))*smoothstep(.78+e,.78-e,abs(q.y));
  float bars=smoothstep(.03,.055,abs(q.x))*smoothstep(.03,.055,abs(q.y-.06));
  float sway=.5+.5*sin(q.y*5.+uT*.9+2.*vn(q*3.+uT*.2));           // the curtain, barely moving
  float curtain=smoothstep(-.66,-.4+.1*sway,q.x);
  float a=pane*bars*curtain;
  vec3 c=mix(lin(vec3(.2,.42,1.)),lin(vec3(.3,.85,1.)),.5+.5*q.y)*a*.26;
  c+=lin(vec3(.25,.5,1.))*.04*exp(-dot(q,q)*1.4);
  gl_FragColor=vec4(c*uK,0.);
}`;
// A car passes outside. Its headlights come in low through the window behind us and throw the
// window, tall, across the door wall and up over the ceiling, sliding; and her with it, a shadow
// that comes along the wall toward her. Worked out from where the car is, so wall and ceiling agree.
const sweepFrag=`
uniform vec3 uCar; uniform vec4 uHead, uBody; uniform float uK, uT;
varying vec3 vW;
${lib}
void main(){
  vec3 d=vW-uCar;
  vec2 g=uCar.xy+d.xy*((-2.5-uCar.z)/d.z)-vec2(.34,1.55);              // where this ray came through the glass
  float pen=.035;
  float pane=smoothstep(pen,-pen,sdBox(g,vec2(.46,.68),0.));
  float bars=smoothstep(.022,.05,abs(g.x-.11))*smoothstep(.022,.05,abs(g.y-.05));
  float cur=smoothstep(-.47,-.27+.05*sin(g.y*6.+uT*.8),g.x)*smoothstep(.47,.33+.04*sin(g.y*5.+1.+uT*.6),g.x);   // curtains each side
  vec2 h=uCar.xy+d.xy*((uHead.z-uCar.z)/d.z)-uHead.xy;                  // and where it passed her
  float bob=sdBox(h-vec2(0.,-.012),vec2(uHead.w,uHead.w*1.12),uHead.w*.82);
  bob=min(bob,sdSeg(h,vec2(.01,uHead.w),vec2(.03,uHead.w+.07))-.006);  // the one hair that stands up
  vec2 b=uCar.xy+d.xy*((uBody.z-uCar.z)/d.z)-uBody.xy;
  float body=min(sdBox(b-vec2(0.,-.42),vec2(uBody.w,.55),.1),sdBox(b-vec2(0.,.12),vec2(.04,.1),.02));
  float her=smoothstep(-.012,.014,min(bob,body));
  float lit=pane*bars*cur*her;
  vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));
  lit*=mix(.25,1.,smoothstep(.1,.8,abs(dot(normalize(d),n))));          // the ceiling takes it at a glancing angle
  vec3 c=mix(lin(vec3(.25,.45,1.)),lin(vec3(.45,.85,1.)),smoothstep(-.6,.7,g.y))*lit;
  gl_FragColor=vec4(c*uK,0.);
}`;
const worldVert=`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
// Dust, hanging in the room. A mote shows only where light finds it: in the street lamp's beam, in the
// car's as it passes, and close round her fist.
const dustVert=`
attribute vec4 aP, aQ;   // position and size · two phases, speed, weight
uniform vec3 uCar, uFist; uniform float uT, uLamp, uK, uLeak;
varying vec2 vQ; varying vec3 vC;
${lib}
void main(){
  float tt=uT-10.; vec3 c=aP.xyz;
  c+=vec3(sin(tt*aQ.z+aQ.x)*.035,-.014*tt*aQ.w+.02*sin(tt*.7*aQ.z+aQ.y),cos(tt*aQ.z*.8+aQ.y)*.035);
  float s=(c.z+2.5)/5.;
  float inL=smoothstep(0.,-.09,sdBox(c.xy-mix(vec2(.34,1.55),vec2(.14,2.),s),mix(vec2(.4,.62),vec2(.5,.6),s),0.));
  vec3 d=c-uCar; vec2 g=uCar.xy+d.xy*((-2.5-uCar.z)/d.z)-vec2(.34,1.55);
  float inC=smoothstep(0.,-.09,sdBox(g,vec2(.43,.66),0.))*smoothstep(.02,.07,abs(g.x-.11));
  float df=length(c-uFist);
  vec3 col=lin(vec3(.3,.55,1.))*inL*uLamp*.55+lin(vec3(.5,.85,1.))*inC*uK*4.+lin(vec3(1.,.6,.2))*uLeak*exp(-df*df*26.)*1.3;
  vC=col*(.5+.5*sin(tt*(2.+3.*aQ.w)+aQ.x*9.));
  vec4 mv=viewMatrix*modelMatrix*vec4(c,1.); mv.xy+=position.xy*aP.w; vQ=position.xy; gl_Position=projectionMatrix*mv;
}`;
const dustFrag=`varying vec2 vQ; varying vec3 vC; void main(){ float r=length(vQ); gl_FragColor=vec4(vC*smoothstep(1.,.15,r),0.); }`;
// Things near the lens, unlit: flat indigo shapes with a thin edge of whatever light is behind them.
const darkVert=`varying vec3 vN, vV; varying vec2 vUv; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`;
const darkFrag=`
uniform vec3 uEdge; uniform float uLeaf;
varying vec3 vN, vV; varying vec2 vUv;
${lib}
void main(){
  vec3 N=normalize(vN), Vd=normalize(vV); float f=1.-abs(dot(N,Vd));
  float edge=uLeaf>1.5?smoothstep(.45,.7,f)*2.2+smoothstep(.93,.97,dot(N,normalize(vec3(-.5,.55,.65))))*5.   // glass: an edge and one glint
    :mix(smoothstep(.5,.78,f),smoothstep(.72,.9,abs(vUv.x*2.-1.)),uLeaf);
  float vein=(uLeaf>.5&&uLeaf<1.5)?smoothstep(.06,.02,abs(vUv.x-.5))*.35:0.;
  gl_FragColor=vec4(lin(vec3(.05,.03,.16))*(1.-vein)+uEdge*edge,1.);
}`;
const quadVert=`uniform float uSpan; varying vec2 vQ; void main(){ vQ=position.xy*uSpan; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const decal=(frag,uniforms,span,order,vert=quadVert)=>{
  const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,
    uniforms:{uSpan:{value:span},...uniforms},transparent:true,depthWrite:false,premultipliedAlpha:true,
    blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}));
  m.renderOrder=order; m.frustumCulled=false; return m;
};

export async function build(ctx) {
  const root=new T.Group(), room=rig(), fig=rig(), b=bedroom(room), g=girl(fig);
  const stand=b.at.stand.clone(), probe=V(0,0,0);
  // Ask the kit which way it pitches and turns her head, so a change there cannot flip this shot.
  g.pose(0,{look:.5}); g.root.updateMatrixWorld(true); g.head.getWorldDirection(probe); const upSign=probe.y>.01?-1:1;
  g.pose(0,{turn:.5}); g.root.updateMatrixWorld(true); g.head.getWorldDirection(probe); const leftSign=probe.x<-.01?-1:1;
  root.add(b.root,g.root);
  // She is a silhouette here: take most of the kit's own glow out of this copy of her.
  const dim=(m,k)=>{ m?.uniforms?.uEmit?.value.multiplyScalar(k); };
  dim(g.materials?.skin,SIL.skin); dim(g.materials?.hair,SIL.hair); dim(g.materials?.hoodie,SIL.hoodie);
  g.materials?.hoodie?.uniforms?.uColor?.value.multiplyScalar(SIL.cloth);   // and let her hoodie take less of the fist's light than her skin does
  g.materials?.hair?.uniforms?.uColor?.value.setRGB(.25,.15,.115);            // teal hair cannot show amber: in this dark its colour is all rim and glow anyway
  if(g.materials?.skin?.uniforms?.uRimK) g.materials.skin.uniforms.uRimK.value*=SIL.skinRim;   // her skin takes less of the rim than her hair and hood do
  // The shine drawn on her hair belongs to daylight: here it is only a slightly lighter lock. (The hard
  // shadow of her fringe on her forehead is the kit's own, and dims with her skin.)
  { const h=g.materials?.hair?.uniforms, sh=g.materials?.shine?.uniforms;
    if(h?.uColor&&sh?.uColor) sh.uColor.value.copy(h.uColor.value).multiplyScalar(SIL.shine);
    if(h?.uEmit&&sh?.uEmit) sh.uEmit.value.copy(h.uEmit.value).multiplyScalar(SIL.shine); }
  // Her own eyes sit in that shadow too: dim whites with a little amber in them, not two lamps.
  g.root.traverse(o=>{ const u=o.material?.uniforms; if(u?.uM&&u?.uGain) u.uGain.value=SIL.eyes; });

  const lin=hh=>new T.Color().setHSL(hh%1,1,.5).convertSRGBToLinear();
  const eyes=EYES.map(e=>{
    const matrix=place(e.pos,e.n,e.size,e.roll), Z=e.n.clone().normalize();
    const mesh=eye('thing').set({seed:e.seed,hue:e.hue,kind:e.kind,veins:e.veins,open:0,exist:0});
    mesh.matrixAutoUpdate=false; mesh.matrix.copy(matrix);
    const socket=decal(socketFrag,{uS:{value:new T.Vector4(0,0,0,e.seed)},uC:{value:lin(e.hue)},uR:{value:e.reach},uX:{value:new T.Vector2(0,0)}},3,18);
    const wet=decal(wetFrag,{uW:{value:new T.Vector4(0,-2,0,e.seed)},uC:{value:lin(e.hue)}},3,22);
    wet.matrixAutoUpdate=false; wet.matrix.copy(place(e.pos,e.n,e.size*1.5,e.roll));
    wet.matrix.elements[12]+=Z.x*.003; wet.matrix.elements[13]+=Z.y*.003; wet.matrix.elements[14]+=Z.z*.003;
    socket.matrixAutoUpdate=false; socket.matrix.copy(place(e.pos,e.n,e.size*1.5,e.roll));
    socket.matrix.elements[12]-=Z.x*.002; socket.matrix.elements[13]-=Z.y*.002; socket.matrix.elements[14]-=Z.z*.002;
    root.add(socket,mesh,wet);
    return {...e,mesh,socket,wet,col:lin(e.hue),lamp:e.pos.clone().addScaledVector(Z,.34)};
  });
  const street=decal(streetFrag,{uT:{value:0},uK:{value:1}},1,10);
  street.position.set(.12,2.0,2.493); street.rotation.y=Math.PI; street.scale.set(.85,.8,1); root.add(street);
  const uCar={uCar:{value:V(0,0,-9)},uHead:{value:new T.Vector4(0,1.4,.3,.13)},uBody:{value:new T.Vector4(0,1.1,.3,.2)},uK:{value:0},uT:{value:0}};
  const sweepWall=decal(sweepFrag,uCar,1,11,worldVert), sweepCeil=decal(sweepFrag,uCar,1,11,worldVert);
  sweepWall.position.set(0,1.35,2.488); sweepWall.rotation.y=Math.PI; sweepWall.scale.set(2,1.35,1);
  sweepCeil.position.set(0,2.694,.9); sweepCeil.rotation.x=Math.PI/2; sweepCeil.scale.set(2,1.6,1); root.add(sweepWall,sweepCeil);
  // dust
  const rnd=rng(77), ND=260, aP=new Float32Array(ND*4), aQ=new Float32Array(ND*4);
  for(let i=0;i<ND;i++){
    aP.set([mix(-.75,1.25,rnd()),mix(.75,2.65,rnd()),mix(-.35,2.4,rnd()),mix(.0016,.0042,rnd()*rnd())],i*4);
    aQ.set([rnd()*6.28,rnd()*6.28,mix(.5,1.5,rnd()),mix(.3,1,rnd())],i*4);
  }
  const dg=new T.InstancedBufferGeometry(); dg.instanceCount=ND;
  dg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3)); dg.setIndex([0,1,2,0,2,3]);
  dg.setAttribute('aP',new T.InstancedBufferAttribute(aP,4)); dg.setAttribute('aQ',new T.InstancedBufferAttribute(aQ,4));
  const uDust={uCar:uCar.uCar,uK:uCar.uK,uT:uCar.uT,uFist:{value:V(0,0,0)},uLamp:{value:1},uLeak:{value:1}};
  const dust=decal(dustFrag,uDust,1,26,dustVert); dust.geometry=dg; root.add(dust);

  // near the lens: a strand of fairy lights that has come loose from the ceiling and hangs, unlit; and the
  // top leaves of a plant. Laid out against the opening frame, then left where they are as the camera moves.
  const C0=V(CAM.x,CAM.y,CAM.z), fw=V(AIM.x0,AIM.y0,2.5).sub(C0).normalize(), rt=V(-fw.z,0,fw.x).normalize(), upv=rt.clone().cross(fw);
  const at=(d,a,b)=>C0.clone().addScaledVector(fw,d).addScaledVector(rt,a).addScaledVector(upv,b);
  const uEdge={value:new T.Color(0,0,0)};
  const dark=leaf=>new T.ShaderMaterial({vertexShader:darkVert,fragmentShader:darkFrag,uniforms:{uEdge,uLeaf:{value:leaf}},side:T.DoubleSide});
  const strand=new T.Group(); { const A=at(FORE.sd,FORE.sa,0); strand.position.set(A.x,2.69,A.z);
    const L=2.69-FORE.sy, pts=[]; for(let i=0;i<=16;i++){ const k=i/16; pts.push(V(.03*Math.sin(k*5.)*k,-L*k,.025*Math.sin(k*3.4+1.)*k)); }
    const curve=new T.CatmullRomCurve3(pts);
    strand.add(new T.Mesh(new T.TubeGeometry(curve,48,.002,6),dark(0)));
    const bulb=new T.SphereGeometry(.0075,12,10).scale(1,1.9,1).translate(0,-.017,0), bm=dark(2);
    for(let i=0;i<9;i++){ const k=.3+.7*(i+.5)/9, m=new T.Mesh(bulb,bm); m.position.copy(curve.getPoint(k)); m.rotation.set(.4*Math.sin(i*2.1),0,(i%2?1:-1)*(.25+.3*rnd())); strand.add(m); }
    root.add(strand); }
  const leaves=[]; { const base=at(FORE.pd,FORE.pa,FORE.pb);
    for(let i=0;i<7;i++){
      const k=i/6, len=mix(.2,.36,rnd()), lean=mix(-.3,.6,k)+.12*(rnd()-.5), wd=mix(.022,.034,rnd()), bend=mix(.25,.6,rnd())*(lean<0?-1:1);
      const g2=new T.PlaneGeometry(1,1,1,12), pp=g2.attributes.position;
      for(let j=0;j<pp.count;j++){ const u=pp.getX(j), v=pp.getY(j)+.5, w=wd*Math.pow(Math.sin(Math.PI*Math.pow(v,.7)),.8), an=lean+bend*v*v;
        const cx=len*(Math.sin(lean)*v+.5*bend*v*v*Math.cos(lean)), cy=len*(Math.cos(lean)*v-.5*bend*v*v*Math.sin(lean));
        const lx=cx+u*w*Math.cos(an), ly=cy-u*w*Math.sin(an), lz=.04*v*v*(i%2?1:-1)+u*w*.5;
        pp.setXYZ(j,rt.x*lx+upv.x*ly+fw.x*lz,rt.y*lx+upv.y*ly+fw.y*lz,rt.z*lx+upv.z*ly+fw.z*lz); }
      g2.computeVertexNormals();
      const m=new T.Mesh(g2,dark(1)); m.position.copy(base).addScaledVector(rt,.05*(k-.5)+.02*(rnd()-.5)).addScaledVector(fw,.05*(rnd()-.5)); root.add(m); leaves.push(m);
    } }
  const uL={value:new T.Vector4(1,0,0,0)};
  const glow=decal(glowFrag,{uL},1,24), rays=decal(rayFrag,{uL},1,30);
  glow.scale.setScalar(.2); rays.scale.setScalar(.3); rays.material.depthTest=false; root.add(glow,rays);
  const rim=new T.Color(), head=V(0,0,0), palm=V(0,0,0), chest=V(0,0,0), cam=V(0,0,0), tgt=V(0,0,0), tmp=V(0,0,0);

  return {root, update(t,shot,camera) {
    t=Math.min(t,HOLD);
    const u=t-shot.t0, push=u/3;
    b.light(t,{lamp:.8,moon:1,her:stand}); room.ambient(0x4b34a0,1.15);

    // --- her ---------------------------------------------------------------
    // She does not see them. She hears each one, a beat late, and each time it costs her something:
    // 1 (behind her, high)  her breath stops on the in-breath, her shoulders come up, her eyes leave the fist
    // 2 (low, at her left)  her head tips and turns a few degrees that way, eyes hard left, the fist pulled in
    // 3 (right over her)    she stops moving altogether; only her eyes go up, under her fringe
    const r=HEAR.map(h=>t-h), a1=up(r[0]), a2=up(r[1]), a3=up(r[2],.12);
    const e1=snapTo(r[0]), e2=snapTo(r[1]), e3=snapTo(r[2]);                // her eyes get there first
    const f1=flinch(r[0],.3,.45), f2=flinch(r[1],.2,.3), f3=flinch(r[2],.4,.2);
    const frozen=a3, live=1-frozen;                        // after the third she is a held frame until she turns
    const after=ss(TURN+.08,TURN+.36,t);                   // and once she has seen them
    const beat=heartbeats.findLast(x=>x<=t)??t, pulse=Math.exp(-(t-beat)*6);
    const held=Math.max(up(r[0])*(1-ss(.36,.64,r[0])),up(r[1],.14)*(1-ss(.2,.36,r[1])));   // a gasp, caught at the top
    const amp=(1-.3*a1-.2*a2)*live;                        // and shallower every time
    const breath=mix(Math.sin(t*10.2)*amp,.9*live,held), breath2=mix(Math.sin(t*10.2-.9)*amp,.9*live,held);
    const turn=turnAt(t), w=(turnAt(t-.067)-turnAt(t-.107))/.04, since=t-TURN-.27;      // her hair hears about the turn two frames late
    const wob=since>0?Math.sin(since*31)*Math.exp(-since*8):0;
    const go=ss(TURN-.02,TURN+.1,t);
    // her eyes: down at the fist; up and aside at the first sound, drifting back; hard left at the second;
    // up under her fringe at the third; then, two frames before her head, all the way to her left
    const dart=ss(TURN-.17,TURN-.11,t), ef1=e1*(1-ss(.3,.75,r[0]));
    const gx=.05*Math.sin(t*3.1)*(1-e1)+.24*ef1-.5*e2*(1-.35*ss(.25,.4,r[1]))*(1-e3)-.12*e3-.5*dart;
    const gy=-.4+.34*ef1+.08*e1+.3*e2*(1-e3)+.62*e3-.3*dart;
    const rise=.6*f1+.75*f2+.5*f3+.25*a1+.25*a2;           // how far her shoulders are up round her ears
    g.root.position.copy(stand); g.root.position.y+=.006*breath+.008*rise;
    g.pose(t,{turn:(turn+.13*a2*(1-.3*ss(.2,.5,r[1])))*leftSign,
      look:(mix(-.5+.07*a1+.06*a2+.05*a3-.05*f1-.04*f2,.08,go)+.2*after+.025*breath2)*upSign,
      tilt:(.05+.07*f1+.03*a1-.17*a2+.06*a3)*(1-go)-.1*after,
      lean:-.3+.07*rise+.3*go+.5*after+.04*breath, crouch:.3-.03*breath-.05*rise, arms:.08*rise, clutch:.9+.035*a1+.035*a2+.03*a3,
      fist:[1,.8+.2*a2], tremble:(.3+.2*a1+.2*a2)*live+.5*(f1+f2)*live+.9*ss(TURN+.1,TURN+.22,t),
      sway:-.85*Math.tanh(w/11)*leftSign-.5*wob-.25*f2*live,
      lids:.8+.14*e1+.1*e2+.2*e3, gaze:[gx*(1-go),gy*(1-go)], pupil:.3-.04*e1-.04*e2-.06*e3, eyeGlow:.08});
    g.root.updateMatrixWorld(true);
    g.head.getWorldPosition(head); g.leftPalm.getWorldPosition(palm); g.chest.getWorldPosition(chest);
    // the light in her fist rises and falls with her breathing, kicks a little with her heart, and
    // gutters each time her fingers tighten on it
    const leak=(.82+.14*breath2+.22*pulse+.05*Math.sin(t*23))*(1+flick(r[0])+flick(r[1])+.6*flick(r[2]));
    uL.value.set(leak,t,0,0);

    // --- the camera: creeping in, tipping up to the ceiling; a short punch when they find her
    const snap=ss(TURN,TURN+.07,t), tilt=ss(11.75,12.3,t);
    cam.set(CAM.x+.04*push,CAM.y+.03*push,CAM.z+.15*push);
    tgt.set(mix(AIM.x0,AIM.x1,tilt)-.1*snap,mix(AIM.y0+.1*push,AIM.y1,tilt),2.5);
    const shake=Math.exp(-Math.max(t-TURN,0)*14)*step(TURN,t)*.012;
    cam.x+=Math.sin(t*90)*shake; cam.y+=Math.cos(t*77)*shake;
    camera.fov=mix(mix(44,41,push),38.5,snap)-2*outCubic((t-TURN-.07)/(HOLD-TURN-.07))*step(TURN+.07,t);
    camera.position.copy(cam); camera.lookAt(tgt); camera.rotateZ(-(.1+.07*push+.03*snap));
    glow.position.copy(palm); glow.quaternion.copy(camera.quaternion);
    rays.position.copy(palm); rays.quaternion.copy(camera.quaternion);
    street.material.uniforms.uT.value=t;
    // the street lamp stutters twice and all but dies as the first eye comes: from here the eyes are the light
    const e0=t-beats.wallEye;
    street.material.uniforms.uK.value=mix(.62,.24,ss(-.2,.25,e0))*(1-.6*bump(e0+.26,.03)-.75*bump(e0+.1,.035));
    // the car: quick at first, slowing as it goes away up the road
    const cs=sat((t-9.9)/2.2);
    uCar.uCar.value.set(mix(2.7,-2.1,1-Math.pow(1-cs,1.6)),.55,-9);
    uCar.uHead.value.set(head.x,head.y,head.z,.128); uCar.uBody.value.set(chest.x,chest.y,chest.z,.205);
    uCar.uK.value=CAR.k*ss(9.9,10.12,t)*(1-ss(10.6,10.98,t)); uCar.uT.value=t;   // gone as the first eye comes

    // --- the three ---------------------------------------------------------
    const lock=outCubic((t-TURN)/.05), stare=ss(TURN+.04,HOLD-.03,t);
    eyes.forEach((e,i)=>{
      const x=t-e.t0, opened=sat(x*4);
      const exist=ss(-.6,-.14,x);
      let open=e.rest*spring(x,8.5,19)+.1*bump(x+.2,.045);            // the seam flutters once before it gives
      for(const at of e.blink) open*=1-.92*bump(x-at,.045);            // a wet blink to clear it
      // searching: held looks with a jump between, the lids dipping a little on each
      const ks=e.keys; let j=0; while(j<ks.length-1&&ks[j+1][0]<=t) j++;
      const a=ks[Math.max(j-1,0)], c=ks[j], m=outCubic((t-c[0])/e.jump);
      let gx=mix(a[1],c[1],m), gy=mix(a[2],c[2],m);
      open*=1-(j>0?.16*bump(t-c[0]-e.jump*.5,e.jump*.6):0);
      // found her: there at once, then the lids go on widening and the pupil goes on closing
      gx=mix(gx,e.lock[0],lock)+.011*Math.sin(t*61+i*4); gy=mix(gy,e.lock[1],lock)+.011*Math.cos(t*53+i*7);
      open=mix(open,e.wide*(.86+.14*stare),lock*opened);
      const pupil=mix(e.pupil*mix(1.12,1,ss(.1,.7,x)),mix(e.pin+.11,e.pin,stare),outCubic((t-TURN)/.07));
      const lit=sat(open*1.4);
      e.mesh.set({open,gx,gy,pupil,exist,glow:(.45+.4*sat(open))*lit*(1-.2*lock)});
      e.mesh.material.uniforms.uGain.value=i===2?.76:.86;
      e.socket.material.uniforms.uS.value.set(ss(-.75,-.05,x)*mix(1,.7,ss(.1,.5,x)),sat(open),lit*e.pool*(1+.35*stare),e.seed);
      e.lit=lit*(1+.4*lock+.4*stare);
      // the plaster throbs before it gives, splits at the corners as it does
      e.socket.material.uniforms.uX.value.set(ss(-.02,.16,x),.16*Math.sin(x*38)*ss(-.42,-.2,x)*(1-ss(-.06,0,x)));
      // and a bead of wet light runs the length of the lid as it parts, and again after each blink
      let bc=-2, bs=0; const bead=(x0,dur,k)=>{ const q=(x-x0)/dur; if(q>0&&q<1.7){ bc=mix(-1.05,1.05,ss(0,1,q)); bs=Math.max(bs,k*ss(0,.18,q)*(1-ss(.85,1.7,q))); } };
      bead(.035,.26,1); for(const at of e.blink) bead(at+.045,.2,.6);
      e.wet.material.uniforms.uW.value.set(open,bc,bs*sat(open*2.)*(1-lock),e.seed);
    });
    uDust.uFist.value.copy(palm); uDust.uLeak.value=leak; uDust.uLamp.value=street.material.uniforms.uK.value;
    // the things near the lens: barely moving, edged by whatever is alight behind them
    strand.rotation.set(.006*Math.sin(t*1.3)+.004*Math.sin(t*2.9+1),0,.008*Math.sin(t*1.1+.6)+.003*Math.sin(t*3.7));
    leaves.forEach((m,i)=>m.quaternion.setFromAxisAngle(fw,.012*Math.sin(t*.9+i*1.3)+.005*Math.sin(t*2.3+i*.7)));
    uEdge.value.setRGB(.012,.03,.11).multiplyScalar(.4+street.material.uniforms.uK.value+3*uCar.uK.value);
    eyes.forEach(e=>{ uEdge.value.r+=e.col.r*.1*e.lit; uEdge.value.g+=e.col.g*.1*e.lit; uEdge.value.b+=e.col.b*.1*e.lit; });
    // The first eye is the one real light on the room; the others only paint their own pools.
    room.point(2,eyes[0].lamp,eyes[0].col,1.2,.35*eyes[0].lit);
    // Her: a dark shape. The fist under her chin, the red eye behind her shoulder, the green one over her head.
    fig.key(V(-.7,.5,.6),0x4a6fe0,FIG.key); fig.ambient(0x3f3184,FIG.amb); fig.rim(rim.set(pal.cyan).convertSRGBToLinear().lerp(eyes[0].col,.3*sat(eyes[0].lit)).lerp(eyes[2].col,.6*sat(eyes[2].lit)),FIG.rim); fig.haze(pal.night,0);
    // The fist: a hot little light for the hands themselves, and a dimmer one that gets up onto her chin,
    // fades out across her face and just catches the underside of her fringe. Its edge creeps up and
    // back with each breath.
    tmp.copy(palm); tmp.z-=.03; tmp.y+=.04;
    fig.point(0,tmp,0xffe0a8,FIG.fistR,FIG.fist*leak);
    tmp.lerp(chest,.7); tmp.y+=.04; tmp.z+=.015;          // from under her chin, not in front of her face: the jaw takes the bright step
    fig.point(1,tmp,0xffc070,FIG.chinR*(1+.08*breath2+.05*pulse),FIG.chin*leak*(1-.72*ss(TURN,TURN+.14,t)));   // less of it once she has turned: she is a shape against them
    fig.point(2,eyes[2].lamp,eyes[2].col,4.5,FIG.green*eyes[2].lit);

    const L=ctx.look;
    L.bg=[.012,.006,.05];
    L.warp=.035+.05*push+.06*snap;
    L.aberration=1+.6*push+.7*snap;
    L.vignette=1.25; L.bloom=1.15;
    L.zoomBlur=.5*bump(t-TURN-.035,.035);
    L.split=.5*bump(t-TURN-.04,.05);
  }};
}
// Numbers to tune by eye.
const CAR={k:.14};
const FORE={sd:1.0,sa:.228,sy:1.2, pd:.75,pa:.185,pb:-.37};   // the strand: how far off, how far right, how low it hangs · the plant: off, right, up
const CAM={x:-.45,y:.9,z:-1.25}, AIM={x0:.3,x1:.24,y0:1.77,y1:2.39};
const SIL={shine:1.3,eyes:.3,skin:.1,hair:.3,hoodie:.14,cloth:.05,skinRim:.12};
const FIG={key:.08,amb:.36,rim:.6,fist:2.,fistR:.15,chin:.2,chinR:.34,green:.17};
