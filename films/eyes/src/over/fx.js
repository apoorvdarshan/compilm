import * as T from 'three';
import {beats,heartbeats,impacts,fps} from '../story.js';
import {lib} from '../kit/glsl.js';
import {rng} from '../kit/scatter.js';

// The anime punctuation drawn over the whole film:
//   an impact on each time in `impacts`, each with its own character
//     6.2  the palm's eye finds her: a camera shutter, amber and white, three frames
//     16.9 the room locks on: a radial speed-line panel in violet and magenta, the negative, a huge eye drawn round her
//     25.2 the street locks on: sideways, like a train passing, magenta and cyan panels with an eye-shaped slot
//     35.0 the moon pins: black and red, a ring closing like a pupil, an echo, then a red rim that holds to the cut
//   dark wedges creeping in for the half second before the last three; her heartbeat; dust indoors, rain outside.
// One full-frame ink quad does the ruled work; motes and rain are two instanced
// draws moved in their vertex shaders. Everything is a function of the frame
// number or of t, so any worker draws the same frame.
// A hit aims at `look.centre` when the shot has moved it off [.5,.5], else at its own guess.
// No run of frames is brighter than the picture for more than three frames.
// Nothing is drawn in the black (38.6–40.4), after 45.8, or within half a second of the slam of her lids at 37.1.
//   node render.mjs --shot=sky --over=fx --range=1047-1062 --scale=.5 --samples=2 --sheet --cols=8 --out=out/fx/sky2

// The board again, so a test render (shot.name 'test') still gets the right dressing.
const BOARD=[[0,'palm'],[7.4,'her'],[10,'first'],[13,'room'],[19,'door'],[20.8,'street'],[26.8,'inserts'],[29.2,'sky'],[36.2,'shut'],[39.6,'inside']];
const nameAt=t=>BOARD.findLast(b=>t>=b[0])[1], KNOWN=new Set(BOARD.map(b=>b[1]));
const F=s=>Math.round(s*fps);
const NEGATIVE=[1,1.5,.3];            // a tint under the negative, so a magenta room turns cyan and violet, not green
// sRGB hex to linear, by hand, so the screen shows exactly the hex; neg() is the colour that reads as h on a negative.
const lin=h=>[h>>16&255,h>>8&255,h&255].map(v=>(v/=255)<.04045?v/12.92:((v+.055)/1.055)**2.4);
const neg=h=>lin(0xffffff^h).map((v,j)=>v/NEGATIVE[j]);
const INK=0x0a0420, WHITE=0xfff6f2, CREAM=0xffe6b8, AMBER=0xff9d12, GOLD=0xffc23a, LILAC=0xf7e8ff, VIO=0x6a22e0, MAG=0xff1493;
const CYAN=0x00c4f5, HOT=0xff2fa8, RED=0xf0122e, BLOOD=0x2c0519, PLUM=0x1d0740;
const PINK=0xff33cc, AQUA=0x00ccff;   // these sit on the poster steps, so they stay clean on a negative

// ---- The four hits. Each row is one frame at 30 fps. ----
// inv/post/expo/bloom/vig/split/zoom/ab/warp/smear steer the finishing pass. On a drawn row (a negative, a panel, or
// `crisp`) the shot's own streaking is held down to the row's, so the line art stays sharp.
// field [colour, opacity]: a flat panel over the picture.
// win [kind, size, second size]: the window cut in it. 1 a spiky burst (size, spikiness), 2 a seven-blade
//   shutter (size, turn), 3 an eye (half width, half height), 4 a round pupil (radius).
// out [width, colour, twin, iris]: the window's brushed outline and its off-register twin (for the shutter:
//   the blade edges and the tone of every other blade); iris adds the circle inside an eye.
// A (fat) and B (fine): [colour, how many slots are filled, how close the points come, thickness, slots] radial
//   wedges; in a `sweep` hit they are sideways streaks instead: [colour, how many rows, how far along, thickness, rows].
// lash [colour, how many, length, thickness, how many are drawn]: strokes rooted on the window's edge.
// After the rows, `tail` rings the fringes out; `hold` keeps a rim and a fringe to the end of the shot.
const HITS=[
  { at:impacts[0], centre:[.5,.56], shot:'palm',
    frames:[
      {bloom:.2,vig:.3,warp:.12, field:[AMBER,.97], win:[2,.14,-.25], out:[.006,WHITE,GOLD], B:[WHITE,.5,.34,.7,101]},
      {bloom:.12,vig:.2, field:[WHITE,.97], win:[2,.33,.35], out:[.0055,AMBER,CREAM], B:[AMBER,.5,.62,.75,101]},
      {bloom:.5, field:[WHITE,.94], win:[2,.86,.8], out:[.0045,AMBER,CREAM]},
      {win:[4,.42], out:[.006,AMBER,INK]},
      {win:[4,.34], out:[.0035,AMBER,INK]},
    ],
    tail:{n:4,split:.25,ab:1.4,zoom:.04},
  },
  { at:impacts[1], centre:[.49,.52], shot:'room',
    frames:[
      {bloom:.12,vig:.2,zoom:.1,warp:.2, field:[LILAC,.96], win:[1,.34,.8], out:[.011,INK,MAG], A:[VIO,.72,.5,.85,31], B:[MAG,.62,.5,1.,97]},
      {inv:1,post:1,bloom:.3,vig:0,zoom:.12,warp:.3, A:[INK,.5,.38,.7,37], B:[PINK,.6,.34,1.,109]},
      {bloom:.5,vig:.4, field:[PLUM,.94], win:[3,.5,.29], out:[.011,LILAC,MAG,1], lash:[LILAC,44,.24,.013,1]},
      {split:.3,ab:1.3,bloom:.7, win:[3,.53,.33], out:[.005,LILAC,MAG], lash:[LILAC,44,.3,.008,.8]},
      {win:[3,.55,.36], lash:[LILAC,44,.34,.0045,.5]},
    ],
    tail:{n:5,split:.3,ab:1.5,zoom:.05},
  },
  { at:impacts[2], centre:[.5,.44], shot:'street', sweep:1,
    frames:[
      {inv:1,post:1,bloom:.3,vig:0,smear:.04, win:[3,.62,.21], A:[INK,.9,0,1.7,11], B:[AQUA,.8,0,1.4,37]},
      {bloom:.15,vig:.2, field:[HOT,.95], win:[3,.58,.2], out:[.01,WHITE,CYAN], A:[WHITE,.9,.9,1.5,11], B:[CYAN,.85,1.4,1.5,37]},
      {bloom:.15,vig:.3, field:[CYAN,.93], win:[3,.62,.11], out:[.009,INK,HOT], A:[INK,.85,-1.,1.3,13], B:[WHITE,.85,-1.7,1.5,41]},
      {split:-.4,ab:1.3,smear:.03,expo:.8,bloom:.7, win:[3,.66,.2], out:[.007,WHITE,HOT], A:[HOT,.5,1.9,.9,11]},   // held under the picture's own level: two bright frames are enough
      {smear:.015,expo:.9, win:[3,.74,.3], out:[.004,WHITE,HOT], A:[CYAN,.3,3.1,.7,11]},
    ],
    tail:{n:5,split:.35,ab:1.5,zoom:.05},
  },
  { at:impacts[3], centre:[.48,.57], shot:'sky',
    frames:[
      {bloom:.15,vig:.2,zoom:.1,warp:.4, field:[RED,.96], win:[4,.62], out:[.03,WHITE,INK], A:[INK,.92,.6,1.45,23], B:[INK,.8,.56,1.3,89]},
      {inv:1,post:1,bloom:.25,vig:0,zoom:.2,warp:.5, win:[4,.43], out:[.026,INK,RED], A:[INK,.9,.46,1.3,27], B:[RED,.7,.44,1.2,97]},
      {bloom:.3,vig:.5,warp:-.3, field:[BLOOD,.95], win:[4,.28], out:[.02,RED,WHITE], A:[RED,.7,.3,1.,29], B:[WHITE,.35,.3,.6,101]},
      {inv:1,post:1,bloom:.25,vig:0,zoom:.15,warp:.4, win:[4,.18], out:[.017,INK,RED], A:[RED,.7,.2,1.,29], B:[INK,.7,.19,1.2,107]},
      {crisp:1,split:-.3,zoom:.1,warp:.3,bloom:.7, win:[4,.115], out:[.013,INK,RED], lash:[INK,36,.5,.012,1]},
      {crisp:1,zoom:.08,warp:.2, win:[4,.095], out:[.009,INK,RED], lash:[INK,36,.4,.008,.8]},
      {win:[4,.088], out:[.006,INK,RED], lash:[INK,36,.3,.005,.6]},
      {win:[4,.084], out:[.0035,INK,RED], lash:[INK,36,.2,.003,.4]},
    ],
    tail:{n:6,split:.4,ab:2,zoom:.1},
    hold:{rim:[0xc00a24,.2],ab:3.2,fall:.6},
  },
];
// The wedges that creep in before a lock: seconds of lead, and the colour that rims the ink (none for the palm).
const CREEP=[null,MAG,CYAN,RED], LEAD=.5;

// Where each kind of weather plays: [dust, spray, rain]
// (none over the inserts: they are flat pictures that draw their own; none in the corridor, to keep the peephole clean)
const AIR={first:[.45,0,0],room:[.8,0,0],street:[0,.6,1],sky:[0,.25,.6]};
// How hard her heart shows in each shot. It is nearly all that moves in `shut`, so it is strongest there.
const PULSE={her:.45,first:.7,room:.85,door:.85,street:1,inserts:.6,sky:1.35,shut:1.7};
// face.js slams her lids with its own negative at 37.1: nothing of ours for half a second either side.
const QUIET=[36.6,37.68];

const vs=`varying vec2 vP; void main(){vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const ink=`
varying vec2 vP;
uniform vec2 uC; uniform float uPx, uSweep, uBoil, uOval;
uniform vec4 uField, uWin, uOut;    // panel rgb + opacity · window kind, size, second size, seed · outline width, iris
uniform vec3 uOut1, uOut2;
uniform vec4 uA, uB, uWA, uWB;      // wedge colour + opacity · slots, seed, reach, thickness (uOval: how wide the oval their points keep to)
uniform vec2 uDens;
uniform vec4 uLash, uLashC;         // lashes: how many, seed, length, thickness · colour + how many are drawn
uniform vec4 uCc, uCw;              // creeping wedges: rim colour + opacity · slots, seed, reach, density
uniform vec4 uEdge;                 // a shadow closing in from the frame edge (the heartbeat, the moon's red rim)
${lib}
const float TAU=6.2831853;
const vec3 INK=vec3(.004,.001,.012);
// Ruled wedges aimed at the centre. The clock is cut into n slots; a slot may
// hold one wedge, off-centre in its slot, whose point stops at its own distance.
float wedges(vec2 p,float n,float seed,float reach,float thick,float dens){
  float a=atan(p.y,p.x)/TAU+.5, m=0.;
  for(int k=-1;k<=1;k++){
    float id=mod(floor(a*n)+float(k),n);
    vec2 key=vec2(id*1.37+3.1,seed);
    if(h21(key)>dens) continue;
    float h2=h21(key+17.3), h3=h21(key+41.7), h4=h21(key+73.1);
    float ac=((id+.5+(h2-.5)*.9)/n-.5)*TAU;
    vec2 dir=vec2(cos(ac),sin(ac));
    float creep=step(.5,uBoil);         // the creeping wedges are evener, and their points tremble
    float tip=reach*mix(.55+1.25*h3*h3,(.75+.5*h3)*(1.+.07*(h21(key+uBoil)-.5)),creep)/length(dir/vec2(uOval,1.));
    float len=dot(p,dir)-tip, lat=abs(p.x*dir.y-p.y*dir.x);
    float w=thick*3.14159/n*mix(.1+.95*h4*h4,.3+.5*h4,creep);
    lat+=(vn(vec2(len*13.,id+seed))-.5)*w*.1*min(len*4.,1.);        // a slightly unsteady hand
    float body=smoothstep(uPx,-uPx,lat-w*len)*step(0.,len);
    if(h2>.72) body*=smoothstep(-uPx,uPx,lat-w*max(len-.25-.3*h4,0.)*.28); // some are split down the middle by the nib
    m=max(m,body);
  }
  return m;
}
// Sideways streaks, like lit windows going by: each row may hold one, blunt at
// the head and drawn out to a point behind it. shift slides them along.
float streaks(vec2 p,float rows,float seed,float shift,float thick,float dens){
  float m=0., way=shift<0.?-1.:1.;
  for(int k=-1;k<=1;k++){
    float id=floor(p.y*rows)+float(k);
    vec2 key=vec2(id*.73+1.9,seed);
    if(h21(key)>dens) continue;
    float h2=h21(key+9.1), h3=h21(key+23.7), h4=h21(key+51.3);
    float L=.5+1.2*h3, x=mod(p.x*way+h4*2.+abs(shift)*(.5+h2),2.)-1.;
    float along=(x+L*.5)/L, w=thick*.5/rows*(.12+.88*h2*h2);
    float body=smoothstep(uPx,-uPx,abs(p.y-(id+.5+(h3-.5)*.7)/rows)-w*min(along*1.15,1.)*smoothstep(1.,.985,along));
    m=max(m,body*step(0.,along)*step(along,1.));
  }
  return m;
}
// How far the window's edge is from the centre, looking along the unit vector d.
float edge(vec2 d){
  float th=atan(d.y,d.x);
  if(uWin.x<1.5){                    // a spiky burst
    float s=(th/TAU+.5)*17., id=mod(floor(s),17.), f=fract(s);
    float pk=.5+(h21(vec2(id,uWin.w))-.5)*.5, tri=f<pk?f/pk:(1.-f)/(1.-pk);
    return uWin.y*(1.+uWin.z*(.15+.85*h21(vec2(id+5.,uWin.w+2.)))*tri*tri)/length(d/vec2(.72,1.));
  }
  if(uWin.x<2.5){ float seg=TAU/7.; return uWin.y*cos(seg*.5)/cos(mod(th-uWin.z,seg)-seg*.5); }   // a shutter
  if(uWin.x<3.5){                    // an eye: two lids that meet in a point at each side
    float k=uWin.z*d.x*d.x/(uWin.y*uWin.y), s=abs(d.y);
    return k<1e-4?uWin.z:(-s+sqrt(s*s+4.*uWin.z*k))/(2.*k);
  }
  return uWin.y;                     // a round pupil
}
// The shutter's seven blades: each edge runs on past its corner. tone marks every other blade.
float blades(vec2 p,out float tone){
  float seg=TAU/7., ap=uWin.y*cos(seg*.5), m=0.; tone=0.;
  for(int k=0;k<7;k++){
    float th=uWin.z+seg*(float(k)+.5); vec2 n=vec2(cos(th),sin(th));
    float dn=dot(p,n)-ap, dt=dot(p,vec2(-n.y,n.x))+ap*tan(seg*.5);
    m=max(m,smoothstep(uPx,-uPx,abs(dn)-uOut.x*(1.+2.*clamp(dt,0.,.5)))*step(0.,dt));
    if(dn>0.&&dt>0.) tone=mod(float(k),2.);
  }
  return m;
}
// Lashes: strokes rooted on the window's edge, thick at the root, flicking outward and to the side.
float lashes(vec2 p){
  float n=uLash.x, a=atan(p.y,p.x)/TAU+.5, m=0.;
  for(int k=-1;k<=1;k++){
    float id=mod(floor(a*n)+float(k),n);
    vec2 key=vec2(id*1.37+3.1,uLash.y);
    float h2=h21(key+17.3), h3=h21(key+41.7), h4=h21(key+73.1);
    if(h21(key)>uLashC.a) continue;
    float ac=((id+.5+(h2-.5)*.7)/n-.5)*TAU;
    vec2 dir=vec2(cos(ac),sin(ac));
    float L=uLash.z*(.35+.9*h3), along=dot(p,dir)-edge(dir);
    float lat=p.x*dir.y-p.y*dir.x-(dir.x<0.?-1.:1.)*(.3+h4)*along*along/(L+.2);
    float w=uLash.w*(.45+.8*h4)*pow(max(1.-along/L,0.),.75);
    m=max(m,smoothstep(uPx,-uPx,abs(lat)-w)*step(0.,along)*step(along,L));
  }
  return m;
}
void over(inout vec4 d,vec3 c,float a){ d=vec4(d.rgb*(1.-a)+c*a,d.a*(1.-a)+a); }
void main(){
  vec2 p=vP-uC; vec4 o=vec4(0.);
  float d=1., out1=0., out2=0., r=length(p);
  if(uWin.x>.5){
    d=r-edge(p/max(r,1e-5));
    if(uOut.x>0.&&(uWin.x<1.5||uWin.x>2.5)){
      float rw=uOut.x*(.45+1.1*vn(vec2(atan(p.y,p.x)*5.,uWin.w)));    // the outline swells and thins like a brush
      vec2 q=p+vec2(.014,-.01); float rq=length(q), d2=rq-edge(q/max(rq,1e-5))*1.04;
      out1=smoothstep(uPx,-uPx,abs(d-rw*.5)-rw);
      out2=smoothstep(uPx,-uPx,abs(d2-rw*.4)-rw*.7);
      if(uOut.y>0.) out1=max(out1,smoothstep(uPx,-uPx,abs(r-uWin.z*.8)-rw*.6));  // the iris inside an eye
    }
  }
  float open=smoothstep(-uPx,uPx,d);
  if(uField.a>0.){
    vec3 c=uField.rgb;
    if(uWin.x>1.5&&uWin.x<2.5){ float tone; out1=blades(p,tone)*open; c=mix(c,uOut2,tone); }
    over(o,c,uField.a*open);
  }
  if(uSweep>0.){
    if(uB.a>0.) over(o,uB.rgb,uB.a*open*streaks(vP,uWB.x,uWB.y,uWB.z,uWB.w,uDens.y));
    if(uA.a>0.) over(o,uA.rgb,uA.a*open*streaks(vP,uWA.x,uWA.y,uWA.z,uWA.w,uDens.x));
  } else {
    if(uB.a>0.) over(o,uB.rgb,uB.a*wedges(p,uWB.x,uWB.y,uWB.z,uWB.w,uDens.y));
    if(uA.a>0.) over(o,uA.rgb,uA.a*wedges(p,uWA.x,uWA.y,uWA.z,uWA.w,uDens.x));
  }
  if(uWin.x<1.5||uWin.x>2.5) over(o,uOut2,out2);
  over(o,uOut1,out1);
  if(uLash.x>0.) over(o,uLashC.rgb,lashes(p));
  if(uCc.a>0.){   // each wedge is ruled twice: a coloured rim, then the ink
    over(o,uCc.rgb,uCc.a*wedges(p,uCw.x,uCw.y,uCw.z*.965,2.1,uCw.w));
    over(o,INK,uCc.a*wedges(p,uCw.x,uCw.y,uCw.z,1.7,uCw.w));
  }
  float e=smoothstep(.62,1.25,length(vP/vec2(.5625,1.)));
  over(o,uEdge.rgb,uEdge.a*e*e);
  gl_FragColor=o;
}`;

// Dust indoors, spray outside: small round flecks drifting on their own paths, wrapped round the frame.
const moteVs=`
attribute vec4 aS;
uniform float uT, uOut, uAmt;
varying vec2 vQ; varying vec3 vK;
void main(){
  float near=aS.z*aS.z, sp=.012+.05*near;
  vec2 p=aS.xy;
  p.x+=uT*sp*mix((aS.w-.5)*.9,-1.2-aS.w,uOut)+.04*sin(uT*(.5+aS.w)+aS.x*40.);
  p.y+=uT*sp*mix(.35+.5*aS.w,-.7-aS.z,uOut)+.03*sin(uT*(.6+aS.z*.7)+aS.y*31.);
  p=(fract(p)*2.-1.)*vec2(.6,1.06);
  float size=mix(.003,.012,near*near);
  vQ=position.xy*2.;
  float blink=.55+.45*sin(uT*(.8+2.6*aS.w)+aS.x*90.);
  vK=vec3(uAmt*blink*step(fract(aS.x*7.31+aS.y*3.7),uAmt), aS.w, near);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vQ*size*vec2(1.,1.+.5*uOut),0.,1.);
}`;
const moteFs=`
varying vec2 vQ; varying vec3 vK;
uniform vec3 uCol1, uCol2;
void main(){
  float a=smoothstep(1.,.7,length(vQ))*vK.x*mix(.6,.25,vK.z);      // the near ones are bigger and fainter
  gl_FragColor=vec4(mix(uCol1,uCol2,step(.5,vK.y))*a,a*.5);       // half paint, half light
}`;

// Rain: drops in a box in front of the lens, falling along uV (view space: x right, y up, z away), each drawn as a tapered streak.
const rainVs=`
attribute vec4 aS;
uniform float uT, uLen, uAmt, uPx; uniform vec3 uV;
varying vec2 vQ; varying float vA;
const vec3 B0=vec3(-3.6,-6.,1.), B1=vec3(3.6,6.,9.);
void main(){
  float sp=.8+.4*aS.w;
  vec3 head=B0+(B1-B0)*fract(aS.xyz+uV*uT*sp/(B1-B0));
  vec3 tail=head-uV*sp*uLen*(.6+.8*fract(aS.w*7.3)); tail.z=max(tail.z,.5);
  vec2 a=1.7*tail.xy/tail.z, b=1.7*head.xy/head.z, dir=normalize(b-a+1e-6);
  float w=max(.009/head.z,2.4*uPx);
  vQ=position.xy+.5;
  vA=(.35+.65*aS.w)*smoothstep(9.,6.5,head.z)*smoothstep(1.5,3.,head.z)*step(fract(aS.x*5.17+aS.z*3.3),uAmt);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(a,b,vQ.y)+vec2(-dir.y,dir.x)*position.x*w,0.,1.);
}`;
const rainFs=`
varying vec2 vQ; varying float vA; uniform vec3 uCol;
void main(){
  float a=vA*smoothstep(.5,.15,abs(vQ.x-.5))*vQ.y*smoothstep(1.,.9,vQ.y);
  gl_FragColor=vec4(uCol*a,a*.6);
}`;

export async function build(ctx) {
  const root=new T.Group(), rnd=rng(41), px=2/ctx.h;
  const U=o=>Object.fromEntries(Object.entries(o).map(([k,value])=>[k,{value}]));
  const mat=(vertexShader,fragmentShader,uniforms)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    depthTest:false,depthWrite:false,transparent:true,premultipliedAlpha:true,side:T.DoubleSide});
  const V4=()=>new T.Vector4(), V3=()=>new T.Vector3();

  const u=U({uC:new T.Vector2(),uPx:px*.8,uSweep:0,uBoil:0,uOval:.72,uField:V4(),uWin:V4(),uOut:V4(),uOut1:V3(),uOut2:V3(),
    uA:V4(),uB:V4(),uWA:V4(),uWB:V4(),uDens:new T.Vector2(),uLash:V4(),uLashC:V4(),uCc:V4(),uCw:V4(),uEdge:V4()});
  const page=new T.Mesh(new T.PlaneGeometry(2*ctx.aspect,2),mat(vs,ink,u));
  page.frustumCulled=false; page.renderOrder=3;

  const flecks=(count,vsrc,fsrc,uniforms,order)=>{
    const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
    g.instanceCount=count;
    g.setAttribute('aS',new T.InstancedBufferAttribute(Float32Array.from({length:count*4},()=>rnd()),4));
    const m=new T.Mesh(g,mat(vsrc,fsrc,uniforms)); m.frustumCulled=false; m.renderOrder=order; m.u=uniforms;
    return m;
  };
  const motes=flecks(170,moteVs,moteFs,U({uT:0,uOut:0,uAmt:0,uCol1:V3(),uCol2:V3()}),1);
  const rain=flecks(520,rainVs,rainFs,U({uT:0,uLen:.07,uAmt:0,uPx:px,uV:V3(),uCol:new T.Vector3(...lin(0xbfe6ff))}),2);
  root.add(motes,rain,page);

  const DUST=[lin(0xffc56a),lin(0xd9b8ff)], SPRAY=[lin(0xa8ecff),lin(0xffa6dc)], EDGE=lin(0x8a0a5c);
  const set4=(v,c,a)=>v.set(c[0],c[1],c[2],a);
  const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};

  return {root, update(t,shot,look) {
    const f=Math.floor(t*fps+1e-3);
    // Nothing at all in the scripted black, after the last cut, or round the slam of her lids.
    if((f>=F(beats.black)&&f<F(beats.herEyeOpens))||f>=F(beats.end)||(t>=QUIET[0]&&t<QUIET[1])){ root.visible=false; return; }
    root.visible=true;
    const name=KNOWN.has(shot.name)?shot.name:nameAt(t);
    for(const k of ['uField','uWin','uOut','uA','uB','uLash','uLashC','uCc','uEdge']) u[k].value.set(0,0,0,0);
    u.uSweep.value=0; u.uBoil.value=0; u.uOval.value=.72;

    // ---- Impact frames ----
    let cu=look.centre[0], cv=look.centre[1], hit=false, rim=null;
    const mine=cu===.5&&cv===.5;       // a shot that has set `centre` is telling us where to aim
    for(let i=0;i<HITS.length;i++){
      const H=HITS[i], k=f-F(H.at), n=H.frames.length, before=F(H.at)/fps-t;
      if(name!==H.shot) continue;
      if(CREEP[i]&&before>0&&before<LEAD){
        // The eyes are about to find her: dark wedges creep in from the edges, their points trembling on twos.
        if(mine){cu=H.centre[0];cv=H.centre[1];}
        const x=1-before/LEAD;
        set4(u.uCc.value,lin(CREEP[i]),ease(x*5));
        u.uCw.value.set(29,i*50+3.7,1.45-.68*Math.pow(x,.6)-.1*x*x*x,.5+.32*x);
        u.uBoil.value=1+Math.floor(f/2)%7; u.uOval.value=ctx.aspect;
      }
      if(k<0) continue;
      const tau=t-F(H.at)/fps;
      if(H.hold){
        // The moon has her: a red rim that stays, and a colour fringe that takes two seconds to settle.
        rim=[lin(H.hold.rim[0]),H.hold.rim[1]*ease((k-2)/5)];
        look.aberration=Math.max(look.aberration,1+H.hold.ab*Math.exp(-tau/H.hold.fall));
      }
      if(k>=n+H.tail.n) continue;
      if(mine){cu=H.centre[0];cv=H.centre[1]; look.centre=[cu,cv];}
      const seed=f*7.13+i*31;
      if(k<n){
        const R=H.frames[k], col=R.inv?neg:lin, drawn=R.inv||R.field||R.crisp; hit=true;
        look.invert=R.inv||0; look.posterize=R.post||0;
        if(R.inv) look.tint=look.tint.map((v,j)=>v*NEGATIVE[j]);
        look.exposure*=R.expo??1; look.bloom*=R.bloom??1; look.vignette*=R.vig??1;
        // On the drawn frames the line art must stay crisp, so the shot's own streaking and glitch are held down to ours.
        look.split=drawn?R.split||0:look.split+(R.split||0);
        look.zoomBlur=drawn?R.zoom||0:Math.max(look.zoomBlur,R.zoom||0);
        look.smear=drawn&&!R.smear?[0,0]:[(look.smear?.[0]||0)+(R.smear||0),look.smear?.[1]||0];
        look.aberration=Math.max(look.aberration,R.ab||0); look.warp+=R.warp||0;
        if(R.field) set4(u.uField.value,lin(R.field[0]),R.field[1]);
        if(R.win) u.uWin.value.set(R.win[0],R.win[1],R.win[2]||0,R.win[0]===1?seed:f%2*.5+3.1);
        if(R.out){ u.uOut.value.set(R.out[0],R.out[3]||0,0,0); u.uOut1.value.set(...col(R.out[1])); u.uOut2.value.set(...col(R.out[2])); }
        u.uSweep.value=H.sweep||0;
        if(R.A){ set4(u.uA.value,col(R.A[0]),1); u.uWA.value.set(R.A[4],H.sweep?i*31+1.7:seed+1.7,R.A[2],R.A[3]); u.uDens.value.x=R.A[1]; }
        if(R.B){ set4(u.uB.value,col(R.B[0]),1); u.uWB.value.set(R.B[4],H.sweep?i*31+5.3:seed+5.3,R.B[2],R.B[3]); u.uDens.value.y=R.B[1]; }
        if(R.lash){ u.uLash.value.set(R.lash[1],i*31+9.1,R.lash[2],R.lash[3]); set4(u.uLashC.value,col(R.lash[0]),R.lash[4]); }
      } else {
        // The ring-out: the fringes die away.
        const j=k-n, e=Math.pow(1-j/H.tail.n,1.8);
        look.split+=H.tail.split*e*(j%2?1:-1);
        look.aberration=Math.max(look.aberration,1+H.tail.ab*e);
        look.zoomBlur=Math.max(look.zoomBlur,H.tail.zoom*e);
      }
    }
    u.uC.value.set((cu-.5)*2*ctx.aspect,(cv-.5)*2);

    // ---- Her heart ----
    let w=PULSE[name]||0, edge=rim?[...rim[0],rim[1]]:null;
    if(name==='shut') w*=t<QUIET[0]?1-ease((t-QUIET[0]+.2)/.2):ease((t-QUIET[1])/.2);   // eased out before the quiet stretch and back in after it
    if(w&&!hit&&t>=heartbeats[0]){
      let b=0; while(b+1<heartbeats.length&&heartbeats[b+1]<=t) b++;
      const d=t-heartbeats[b], lub=x=>x<0?0:x<.034?x/.034:Math.exp(-(x-.034)/.085);
      const p=lub(d)+.45*lub(d-.13);
      const k=Math.min(1,(t-beats.gasp)/(beats.moonPin-beats.gasp)), s=w*(.3+.7*k)*p;
      look.vignette+=.3*s; look.warp+=.04*s;
      const a=Math.min(.5,.3*s);
      edge=edge?[...edge.slice(0,3),Math.min(.6,edge[3]+a*.7)]:[...EDGE,a];
    }
    if(edge&&!hit) u.uEdge.value.set(...edge);

    // ---- Air: dust indoors, spray and rain outside ----
    const [dust,spray,wet]=AIR[name]||[0,0,0];
    motes.visible=dust+spray>0; rain.visible=wet>0;
    if(motes.visible){
      const m=motes.u, cols=spray?SPRAY:DUST;
      m.uT.value=t; m.uOut.value=spray?1:0; m.uAmt.value=spray||dust;
      m.uCol1.value.set(...cols[0]); m.uCol2.value.set(...cols[1]);
    }
    if(rain.visible){
      // In the sky shot the lens is tipped up, so the rain comes down the lens at us.
      // The fall is constant within a shot: drops sit at velocity × t, so it must not drift.
      const tilt=name==='sky'?.7:0;
      rain.u.uT.value=t; rain.u.uAmt.value=wet; rain.u.uLen.value=.07-.03*tilt;
      rain.u.uV.value.set(-1.2,-9.5*Math.cos(tilt),-9.5*Math.sin(tilt));
    }
  }};
}
