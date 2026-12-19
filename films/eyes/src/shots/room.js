import * as T from 'three';
import {rig,pal} from '../kit/toon.js';
import {crowd} from '../kit/eye.js';
import {girl} from '../kit/girl.js';
import {bedroom} from '../kit/bedroom.js';
import {rng,place,onRect,wave} from '../kit/scatter.js';
import {lib} from '../kit/glsl.js';
import {beats,heartbeats} from '../story.js';

// room, 13–19 s. Her whole bedroom fills with eyes. It starts in the night the last shot left: the window, her
// fist, the three. Then the eyes are the light, and every surface the wave reaches takes their colours.
//   13.0  from over the door, where the first three are, looking back at her in the dark room. The wave comes in
//         over our heads and the camera sinks toward her as it passes.
//   14.57 from the floor behind her, close, up past her as it crosses the ceiling and comes down the window wall.
//   15.57 from the floor in front of her, close, rising as the floor closes round her feet. At 16.9 every one finds
//         her and the camera is thrown up over the room; at 17.8 they blink together and the room goes dark with
//         them, because by then they are the light. She falls back a step and runs for the door.
//   node render.mjs --shot=room --t=13.0,13.4,14.0,14.4,14.8,15.3,15.7,16.2,16.8,17.0,17.8,17.9,18.3,18.9 --scale=.5 --samples=2 --sheet --cols=7 --out=out/room/a
const V=(x,y,z)=>new T.Vector3(x,y,z);
const sat=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ss=(a,b,x)=>{x=sat((x-a)/(b-a)); return x*x*(3-2*x);};
const mix=(a,b,k)=>a+(b-a)*k;
const bump=(t,at,w)=>Math.exp(-(((t-at)/w)**2));
// Keyed values: [time, value, ease into it]. s smooth, o fast then settle, b past the mark and back, i slow then fast, l straight.
// A value repeated is a hold; the short gaps between holds are the snaps.
const E={s:x=>x*x*(3-2*x), o:x=>1-(1-x)**3, b:x=>1+2.7*(x-1)**3+1.7*(x-1)**2, i:x=>x*x*x, l:x=>x};
function key(t,ks){
  if(t<=ks[0][0]) return ks[0][1];
  for(let i=1;i<ks.length;i++) if(t<ks[i][0]){ const [t0,v0]=ks[i-1],[t1,v1,e='s']=ks[i]; return v0+(v1-v0)*E[e]((t-t0)/(t1-t0)); }
  return ks.at(-1)[1];
}

const T0=beats.waveStart, T1=beats.waveEnd-.26, LOCK=beats.roomLock, BLINK=beats.roomBlink, BACK=beats.stepBack;
const LOW0=437/30, LOW1=467/30;        // one second on the floor by the door, looking up past her (frame-aligned)
export const cuts=[LOW0,LOW1];

// How far the wave has to travel to reach a point. Straight-line distance from
// the first eye, later for anything low, a little later again out in the
// middle of the floor. It stays under DMAX everywhere, so nothing arrives all
// at once; the patch round her has its own, slower clock (closing, below).
// The same sum is in the light shader below.
const O=V(-.12,2.05,2.5), DMAX=8.8, CURVE=.846;
function reach(p,stand){
  const e=Math.max(Math.min(2-Math.abs(p.x),2.5-Math.abs(p.z)),0), low=1-ss(0,1.1,p.y);
  return p.distanceTo(O)+.55*Math.max(O.y-p.y,0)+low*(1.1+.5*e);
}
const arrive=d=>T0+(T1-T0)*Math.pow(sat(d/DMAX),CURVE);
// The floor does not let her go that easily: the free patch round her shrinks slowly, a ring creeping in to the
// eyes at her feet by 16.6, then snaps shut under her. r is the distance from where she ends up standing.
const closing=r=>r>.7?16.6-1.25*Math.pow((r-.7)/.9,1.2):mix(16.8,16.6,r/.7);
const openAt=(p,stand)=>Math.max(arrive(reach(p,stand)),p.y<.05?closing(Math.hypot(p.x-stand.x,p.z-stand.z)):0);

// The three that opened in the shot before, already staring at her. Copied from EYES in first.js: keep the two in step.
const FIRST=[
  {pos:V(.0,2.33,2.5), n:V(0,0,-1), size:.56, roll:.06, hue:.975, kind:0, seed:4.2, pupil:.44, open:beats.wallEye, lock:beats.turn, glow:.8},
  {pos:V(-.1,1.86,2.5), n:V(0,0,-1), size:.36, roll:-.2, hue:.5, kind:1, seed:11.7, pupil:.4, open:beats.wallEye2, lock:beats.turn, glow:.8},
  {pos:V(-.14,2.7,1.56), n:V(0,-1,0), size:.86, roll:Math.PI+.1, hue:.26, kind:7, seed:23.1, pupil:.46, open:beats.wallEye3, lock:beats.turn, glow:.6},
];
// The enormous ones, placed by hand, and one each for her things: the posters, the clock, the laptop.
const HEROES=[
  {pos:V(.2,2.7,-.62), n:V(0,-1,0), size:1.02, roll:.25, hue:.53, kind:6, glow:.5, pupil:.46, open:14.78},   // a metre across, over her; it opens late, on its own
  {pos:V(-1.988,1.66,-.38), n:V(1,0,0), size:.68, roll:Math.PI/2, hue:.09, kind:1, glow:.9},            // the tall poster, on its side
  {pos:V(-1.988,1.5,.5), n:V(1,0,0), size:.43, roll:.05, hue:.56, kind:0, glow:.9},                     // the second poster
  {pos:V(-1.988,1.76,1.24), n:V(1,0,0), size:.37, roll:-.1, hue:.8, kind:2, glow:.9},                   // the third
  {pos:V(-1.3,2.08,-2.462), n:V(0,0,1), size:.3, roll:0, hue:.11, kind:0, glow:1.1, pupil:.3},          // the clock face
  {pos:V(-1.74,.887,-1.3), n:V(.951,.309,0), size:.27, roll:0, hue:.5, kind:1, glow:1.2},               // the laptop screen
  {pos:V(2,1.24,-1.2), n:V(-1,0,0), size:.84, roll:-.08, hue:.93, kind:0, glow:.55},                    // over the bed
  {pos:V(2,1.5,1.3), n:V(-1,0,0), size:.5, roll:Math.PI/2+.1, hue:.6, kind:3, glow:.7},
  {pos:V(-1.1,1.42,2.44), n:V(0,0,-1), size:.66, roll:.04, hue:.08, kind:1, glow:.7},                   // the door
  {pos:V(1.4,1.48,1.92), n:V(0,0,-1), size:.78, roll:-.05, hue:.83, kind:7, glow:.6},                   // the wardrobe
  {pos:V(-1.42,1.6,-2.5), n:V(0,0,1), size:.5, roll:.12, hue:.0, kind:0, glow:.6},                      // between the lamp and the clock
  {pos:V(-2,.92,1.55), n:V(1,0,0), size:.52, roll:Math.PI, hue:.33, kind:2, glow:.7},                   // upside down by the door
  {pos:V(-2,.7,-.45), n:V(1,0,0), size:.6, roll:.1, hue:.75, kind:5, glow:.7},                          // under the tall poster
  {pos:V(-1.15,2.7,-1.5), n:V(0,-1,0), size:.7, roll:2.2, hue:.9, kind:1, glow:.6},
  {pos:V(1.25,2.7,.95), n:V(0,-1,0), size:.62, roll:-1.2, hue:.1, kind:4, glow:.6},
  {pos:V(-1.0,0,-.4), n:V(0,1,0), size:.62, roll:.5, hue:.52, kind:5, glow:.6},                         // on the boards
  {pos:V(.62,0,-.78), n:V(0,1,0), size:.74, roll:-2.4, hue:.86, kind:3, glow:.55},
  {pos:V(.8,0,1.42), n:V(0,1,0), size:.46, roll:1.9, hue:.07, kind:1, glow:.7},
];
// Where furniture stands in front of a surface: [x0,x1,y0,y1,z0,z1]. Eyes are not laid there.
// (The window, door and wardrobe on the two end walls come from the room's own b.avoid.)
const KEEP={
  back:[[-.07,.97,.18,.82,-2.6,-2.3],[.8,2,0,1.06,-2.6,-2.3],[-2,-1.2,0,1.3,-2.6,-2.3],[-1.12,-.74,0,.44,-2.6,-2.3],[-1.48,-1.12,1.9,2.26,-2.6,-2.3]],
  front:[[.9,1.9,2.1,2.48,2.3,2.6],[-.5,-.34,1.1,1.26,2.3,2.6]],
  left:[[-2.1,-1.9,0,2.16,-2.42,-1.05],[-2.1,-1.9,1.28,2.04,-.66,-.1],[-2.1,-1.9,1.18,1.82,.26,.74],[-2.1,-1.9,1.49,2.03,1.03,1.45]],
  right:[[1.9,2.1,0,.86,-2.5,-.22],[1.9,2.1,1.68,1.99,-2.5,.44],[1.9,2.1,0,1.08,.48,.96],[1.9,2.1,0,2.48,1.88,2.5]],
  floor:[[.8,2,-.1,.1,-2.42,-.22],[.82,2,-.1,.1,1.88,2.5],[-2,-1.2,-.1,.1,-2.34,-1.06],[-1.24,-.72,-.1,.1,-1.68,-1.16],
    [.72,1.32,-.1,.1,-.14,.38],[.45,.65,-.1,.1,-.07,.11],[1.56,1.88,-.1,.1,.56,.88],[-1.12,-.74,-.1,.1,-2.5,-2.24]],
  ceiling:[[-.21,.21,2.6,2.8,-.21,.21]],
  door:[[-.86,-.68,.9,1.1,2.3,2.5]],
};
// How many and how big on each surface: [count, smallest, largest]. Surfaces not listed get a few small ones.
const BASE={back:[330,.07,.46],front:[250,.07,.42],left:[380,.07,.5],right:[380,.07,.5],ceiling:[480,.08,.56],floor:[460,.07,.5],
  wardrobe:[100,.05,.3],door:[70,.05,.24],curtainL:[14,.05,.16],curtainR:[20,.05,.18]};
// Left alone: the window stays a window, the bed and the desk keep their clutter, and the rug shares the floor's eyes.
// The posters, clock and laptop get the single eyes above.
const BARE=new Set(['glass','rug','bedTop','deskTop','laptop','poster1','poster2','poster3','clock']);
const HUES=[.0,.96,.08,.52,.83,.33,.58];

// Lay the eyes: the hand-placed giants, one tiny eye for every fairy light, a ring of big
// ones round her feet, a loose scatter on every surface, then frogspawn, tight clutches of
// tiny ones packed into the corners and along the edges, each clutch one colour.
function layout(b,rnd){
  const S=Object.values(b.surfaces).filter(s=>!BARE.has(s.name)), stand=b.at.stand, out=[], big=[], grid=new Map(), CELL=.12;
  const cellOf=(p,dx=0,dy=0,dz=0)=>`${Math.floor(p.x/CELL)+dx},${Math.floor(p.y/CELL)+dy},${Math.floor(p.z/CELL)+dz}`;
  const free=(pos,s,gap)=>{
    for(const o of big) if(o.pos.distanceTo(pos)<(o.size+s)*.5*gap) return false;
    for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) for(let dz=-1;dz<=1;dz++)
      for(const o of grid.get(cellOf(pos,dx,dy,dz))||[]) if(o.pos.distanceTo(pos)<(o.size+s)*.5*gap) return false;
    return true;
  };
  const blocked=(name,p,s)=>{
    const m=Math.max(s*.5,.05);
    if(p.y<.05){                                                              // near her the floor keeps only big eyes, and none under her feet
      const d=Math.hypot(p.x-stand.x,p.z-stand.z);
      if(d<.3+s*.5||(d<1.5&&s<mix(.3,.13,sat((d-.4)/1.1)))) return true;
    }
    if((b.avoid[name]||[]).some(o=>o.at.distanceTo(p)<o.r+s*.5)) return true;
    return (KEEP[name]||[]).some(k=>p.x>k[0]-m&&p.x<k[1]+m&&p.y>k[2]-m&&p.y<k[3]+m&&p.z>k[4]-m&&p.z<k[5]+m);
  };
  const add=(pos,n,size,o={})=>{
    const e={pos,n,size,roll:0,...o}; out.push(e);
    if(size>.11) big.push(e); else { const k=cellOf(pos); grid.has(k)?grid.get(k).push(e):grid.set(k,[e]); }
    return e;
  };
  // Mostly level, some on their sides, some upside down; on the floor and ceiling any way round.
  const anyRoll=n=>Math.abs(n.y)>.9?(rnd()<.45?rnd()*6.283:(rnd()-.5)*.9+(rnd()<.5?Math.PI:0)):
    (rnd()-.5)*.9+(rnd()<.12?Math.PI/2*(rnd()<.5?1:-1):rnd()<.09?Math.PI:0);
  // A slow drift of colour through the room, so neighbours agree and the walls have regions.
  const region=p=>.8+.2*Math.sin(p.x*1.15+p.z*.85+1.2)+.13*Math.sin(p.y*2.1-p.z*1.4)+.06*Math.sin(p.x*3.1+p.y*2.7);
  FIRST.forEach(e=>add(e.pos,e.n,e.size,e)); HEROES.forEach(e=>add(e.pos,e.n,e.size,e));
  b.bulbs.forEach((p,i)=>add(V(1.94,p.y,p.z),V(-1,0,0),.085,{bulb:1,hue:[.08,.96,.52,.12,.83][i%5],kind:0,roll:(rnd()-.5)*.8}));
  // Round her feet: five big ones on the rug, set like petals, then a looser ring further out.
  for(let i=0;i<5;i++){
    const a=1.35+i*1.2566+(rnd()-.5)*.3, r=.66+.06*rnd();
    add(V(stand.x+r*Math.cos(a),0,stand.z+r*Math.sin(a)),V(0,1,0),[.5,.38,.46,.4,.44][i],
      {roll:Math.atan2(-Math.cos(a),-Math.sin(a))+(rnd()-.5)*.3,hue:[.93,.52,.08,.8,.33][i],kind:[0,3,1,0,2][i],glow:.7,open:16.56+.035*[0,3,1,4,2][i]});   // the very last to open, one after another
  }
  for(let i=0;i<9;i++){
    const a=i*.698+.2+(rnd()-.5)*.3, r=1.2+.2*rnd(), size=.26+.12*rnd(), pos=V(stand.x+r*Math.cos(a),0,stand.z+r*Math.sin(a));
    if(!blocked('floor',pos,size)&&free(pos,size,1.1)) add(pos,V(0,1,0),size,{roll:rnd()*6.283,hue:region(pos)+(rnd()-.5)*.1,glow:.7});
  }
  for(const s of S){
    const hu=s.u.length(), hv=s.v.length();
    const [n,a,z]=BASE[s.name]||[Math.round(60*hu*hv)+5,.045,Math.min(.4,Math.min(hu,hv)*.9)];
    for(const p of onRect(s,{count:n,size:[a,z],rnd,power:2.7,gap:1.12}))
      if(!blocked(s.name,p.pos,p.size)&&free(p.pos,p.size,1.08))
        add(p.pos,p.normal,p.size,{roll:anyRoll(p.normal),hue:rnd()<.68?region(p.pos)+(rnd()-.5)*.07:HUES[Math.floor(rnd()*HUES.length)]});
  }
  // Seeds of frogspawn: the eight corners, points along the edges, and a few loose clutches anywhere.
  const seeds=[], W=S.filter(s=>BASE[s.name]&&!s.name.startsWith('curtain'));
  for(const x of [-2,2]) for(const z of [-2.5,2.5]){ seeds.push({at:V(x,2.7,z),R:.85},{at:V(x,0,z),R:.55},{at:V(x,.8+1.1*rnd(),z),R:.34}); }
  for(let i=0;i<40;i++){
    const k=Math.floor(rnd()*3), a=rnd()*2-1, sx=rnd()<.5?-1:1, sz=rnd()<.5?-1:1, sy=rnd()<.62?1:0;
    seeds.push({at:k===0?V(2*a,2.7*sy,2.5*sz):k===1?V(2*sx,2.7*sy,2.5*a):V(2*sx,1.35+1.35*a,2.5*sz),R:.2+.26*rnd()});
  }
  for(let i=0;i<90;i++){
    const s=W[Math.floor(rnd()*W.length)];
    seeds.push({at:s.origin.clone().addScaledVector(s.u,rnd()*2-1).addScaledVector(s.v,rnd()*2-1),R:.14+.2*rnd()});
  }
  for(const sd of seeds){
    sd.hue=rnd()<.6?region(sd.at)+(rnd()-.5)*.1:HUES[Math.floor(rnd()*HUES.length)];
    for(const s of W){
      const h=sd.at.clone().sub(s.origin).dot(s.normal); if(Math.abs(h)>sd.R*.5) continue;
      const c=sd.at.clone().addScaledVector(s.normal,-h), hu=s.u.length(), hv=s.v.length();
      const U=s.u.clone().normalize(), Wv=s.v.clone().normalize(), n=Math.round(3400*sd.R*sd.R);
      for(let i=0;i<n;i++){
        const r=sd.R*Math.pow(rnd(),.75), a=rnd()*6.283, size=mix(.11,.034,Math.pow(r/sd.R,.7))*(.7+.6*rnd());
        const pos=c.clone().addScaledVector(U,r*Math.cos(a)).addScaledVector(Wv,r*Math.sin(a));
        const rel=pos.clone().sub(s.origin);
        if(Math.abs(rel.dot(U))>hu-size*.5-.012||Math.abs(rel.dot(Wv))>hv-size*.32-.012) continue;
        if(blocked(s.name,pos,size)||!free(pos,size,.86)) continue;
        add(pos,s.normal,size,{spawn:1,hue:rnd()<.85?sd.hue+(rnd()-.5)*.07:HUES[Math.floor(rnd()*HUES.length)],
          roll:rnd()<.4?rnd()*6.283:(rnd()-.5)*1.3});
      }
    }
  }
  // Last, a dust of small ones wherever there is still bare wall.
  for(const s of W){
    const hu=s.u.length(), hv=s.v.length(), n=Math.round(150*hu*hv);
    for(let i=0;i<n;i++){
      const size=.04+.06*rnd()**2, pos=s.origin.clone().addScaledVector(s.u,(rnd()*2-1)*(1-(size*.5+.015)/hu)).addScaledVector(s.v,(rnd()*2-1)*(1-(size*.32+.015)/hv));
      if(blocked(s.name,pos,size)||!free(pos,size,1.25)) continue;
      add(pos,s.normal,size,{dust:1,roll:anyRoll(s.normal),hue:rnd()<.7?region(pos)+(rnd()-.5)*.07:HUES[Math.floor(rnd()*HUES.length)]});
    }
  }
  return out;
}

// The eyes' light on the room: one additive sheet over every big surface. A hot
// ragged edge runs where the wave front is; behind it the surface keeps a
// slow, moving wash of the eyes' colours. The window is cut out of it, and it
// thins to nothing round her feet, so she stands in a pool of dark.
const sheetVert=`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const sheetFrag=`
uniform float uT, uK, uHot, uWash; uniform vec3 uO, uHer; uniform vec2 uStand; uniform vec4 uW;   // uW: t0, t1, dmax, curve
varying vec3 vW;
${lib}
float reach(vec3 p){
  float e=max(min(2.-abs(p.x),2.5-abs(p.z)),0.), low=1.-smoothstep(0.,1.1,p.y);
  return distance(p,uO)+.55*max(uO.y-p.y,0.)+low*(1.1+.5*e);
}
void main(){
  if(vW.z<-2.45&&abs(vW.x-.45)<.64&&abs(vW.y-1.55)<.69) discard;   // the window
  vec2 q=vec2(vW.x+vW.z*.71,vW.y+vW.z*.63);
  float D=reach(vW)+.55*(fbm(q*2.1)-.5)+.1*(vn(q*11.)-.5);
  float r=distance(vW.xz,uStand)+.22*(fbm(q*2.6+9.)-.5);
  float ring=vW.y<.05?(r>.7?16.6-1.25*pow((r-.7)/.9,1.2):mix(16.8,16.6,max(r,0.)/.7)):0.;   // the patch round her closes last (closing(), above)
  float x=uT-max(uW.x+(uW.y-uW.x)*pow(clamp(D/uW.z,0.,1.),uW.w),ring);   // seconds since the front came through here
  float edge=smoothstep(-.014,.0,x)*exp(-max(x,0.)*20.);
  float tail=smoothstep(0.,.02,x)*exp(-max(x,0.)*5.);
  float lit=smoothstep(.05,.7,x);
  float n=fbm(q*.55+vec2(uT*.05,-uT*.035));
  vec3 a=lin(hue(fract(.48+.7*n+.05*sin(uT*.7))));
  vec3 hot=lin(hue(fract(.93+.06*sin(uT*1.3+n*5.))));
  a=mix(a,hot,uHot*.7);
  vec3 f=lin(hue(fract(.8+.3*fbm(q*.9+7.))));                     // the front itself: magenta into violet and blue
  float mottle=smoothstep(.36,.72,fbm(q*1.7+3.+vec2(-uT*.04,uT*.06)));
  float breathe=.8+.2*sin(uT*2.3+n*17.);
  float pool=mix(1.,smoothstep(.2,1.25,distance(vW.xz,uHer.xy)),uHer.z*(1.-smoothstep(.0,.3,vW.y)));
  float shut=vW.y<.05?mix(.4,1.,smoothstep(.25,.85,r))*mix(.6,1.,smoothstep(.9,1.8,r)):1.;   // the ring round her is seen close: not a glare, and the last snap under her feet not a flash
  vec3 c=(mix(f,vec3(1.,.9,.95),.4)*edge*3.2+f*tail*.3)*shut+a*lit*mix(.4,1.,mottle)*breathe*(uWash+.06*uHot)*pool;
  vec3 N=normalize(cross(dFdx(vW),dFdy(vW)));                     // seen edge-on the front would pile up into a glare
  c*=mix(.25,1.,smoothstep(.05,.45,abs(dot(N,normalize(cameraPosition-vW)))))*mix(.4,1.,smoothstep(.5,2.2,distance(cameraPosition,vW)));
  gl_FragColor=vec4(c*uK,1.);
}`;
const LIT=['back','front','left','right','ceiling','floor','door','wardrobe','wardrobeSide'];

export async function build(ctx) {
  const root=new T.Group(), room=rig(), fig=rig(), b=bedroom(room), g=girl(fig), rnd=rng(41);
  const stand=b.at.stand.clone(), door=b.at.door.clone();
  root.add(b.root,g.root);

  // --- the eyes --------------------------------------------------------------
  const spots=layout(b,rnd).sort((p,q)=>q.size-p.size);
  for(const e of spots) e.matrix=place(e.pos.y<.05&&e.n.y>.9?e.pos.clone().setY(e.pos.y+.007):e.pos,e.n,e.size,e.roll);
  const list=wave(spots,{lock:()=>LOCK+rnd()*.03,rnd,glow:[.45,1.2]});
  list.forEach((e,i)=>{
    const s=spots[i];
    e.open=s.open??openAt(s.pos,stand)+(rnd()-.5)*.07;
    if(s.lock!==undefined) e.lock=s.lock;
    for(const k of ['hue','kind','seed','pupil','glow']) if(s[k]!==undefined) e[k]=s[k];
    if(s.spawn||s.dust) e.glow=.7+.9*rnd();
    if(s.bulb){ e.glow=1.5; e.rest=1.1; e.pupil=.3; }
    if(s.size>.5) e.rest=1.02;
    if(s.kind===undefined&&s.size>.22&&rnd()<.16) e.kind=4+Math.floor(rnd()*4);   // a few stranger pupils, where they are big enough to read
  });
  const eyes=crowd(list); root.add(eyes);
  if(eyes.u.uLook) eyes.u.uLook.value.x=.6;      // bigger irises: more colour, less white

  // --- their light on the surfaces --------------------------------------------
  const her=new T.Vector3(stand.x,stand.z,0);
  const sheetMat=new T.ShaderMaterial({vertexShader:sheetVert,fragmentShader:sheetFrag,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uT:{value:0},uK:{value:1},uHot:{value:0},uWash:{value:.2},uO:{value:O},uHer:{value:her},uStand:{value:new T.Vector2(stand.x,stand.z)},uW:{value:new T.Vector4(T0,T1,DMAX,CURVE)}}});
  for(const name of LIT){
    const s=b.surfaces[name], m=new T.Mesh(new T.PlaneGeometry(2,2),sheetMat), lift=s.normal.y>.9&&s.origin.y<.05?.0085:.002;
    m.matrixAutoUpdate=false; m.matrix.makeBasis(s.u,s.v,s.normal).setPosition(s.origin.clone().addScaledVector(s.normal,lift));
    m.renderOrder=10; m.frustumCulled=false; root.add(m);
  }
  // A soft dark pool under her so she stands on the floor.
  const poolU={uA:{value:.5}};
  const pool=new T.Mesh(new T.CircleGeometry(.6,32),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:poolU,
    vertexShader:`varying vec2 vQ; void main(){ vQ=position.xy/.6; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform float uA; varying vec2 vQ; void main(){ float a=smoothstep(1.,.2,length(vQ))*uA; gl_FragColor=vec4(.012,.004,.05,a); }`}));
  pool.rotation.x=-Math.PI/2; pool.renderOrder=12; root.add(pool);

  // The light that leaks from her fist while she holds it shut, as in the shot before, and the pool of colour round each of the first three.
  const disc=(r,col)=>{ const m=new T.Mesh(new T.PlaneGeometry(2*r,2*r),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uC:{value:col},uK:{value:1}},vertexShader:`varying vec2 vQ; void main(){ vQ=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform vec3 uC; uniform float uK; varying vec2 vQ; void main(){ float r=length(vQ);
      gl_FragColor=vec4(uC*uK*(exp(-r*r*26.)*2.6+exp(-r*5.5)*.55+exp(-r*2.2)*.1)*smoothstep(1.,.5,r),1.); }`})); m.frustumCulled=false; root.add(m); return m; };
  const leak=disc(.2,new T.Color(1,.56,.16)); leak.renderOrder=24;
  const pools=FIRST.map((e,i)=>{ const m=disc(e.size*1.7,new T.Color().setHSL(e.hue,1,.5).convertSRGBToLinear().multiplyScalar([.42,.36,.26][i]));
    m.matrixAutoUpdate=false; m.matrix.copy(place(e.pos,e.n,1,e.roll)); m.matrix.elements[12]-=e.n.x*.002; m.matrix.elements[13]-=e.n.y*.002; m.matrix.elements[14]-=e.n.z*.002; m.renderOrder=9; return m; });

  // Check which way this figure's head pitch and yaw run, so 'look up' and 'turn left' mean that here.
  g.pose(0,{look:.5}); g.root.updateMatrixWorld(true);
  const up=V(0,0,-1).applyQuaternion(g.head.getWorldQuaternion(new T.Quaternion())).y<-.1?-1:1;
  g.pose(0,{turn:.5}); g.root.updateMatrixWorld(true);
  const left=V(0,0,-1).applyQuaternion(g.head.getWorldQuaternion(new T.Quaternion())).x>.1?-1:1;
  // The kit has no pose for arms thrown up across the face, so the shot reaches her arm joints through the hand
  // anchors and aims them itself: each wrist at a point in front of her face on the far side, elbows down and forward.
  const DOWN=V(0,-1,0), qA=new T.Quaternion(), qF=new T.Quaternion(), vD=V(0,0,0), vE=V(0,0,0), vP=V(0,0,0);
  const limbs=[g.leftPalm,g.rightHand].map((m,i)=>{ const hand=m.parent, fore=hand.parent, arm=fore.parent;
    return {s:i?1:-1,arm,fore,torso:arm.parent,a:fore.position.length(),b:hand.position.length(),bend:arm.children.find(c=>c.material?.uniforms?.uBA)?.material.uniforms.uBA.value}; });
  function shield(kL,kR,peek,at){                                    // kL kR 0–1 how far up each is · peek 0–1 lowers them to look over · at: her head, world
    for(const L of limbs){ const k=L.s<0?kL:kR; if(k<=0) continue;
      vD.copy(at); L.torso.worldToLocal(vD);
      vD.x-=L.s*SH.x; vD.y+=(L.s<0?SH.yl:SH.yr)-SH.peek*peek; vD.z+=L.s<0?SH.zl:SH.zr; vD.sub(L.arm.position);          // shoulder to wrist
      const len=Math.min(vD.length(),(L.a+L.b)*.995), x=(L.a*L.a-L.b*L.b+len*len)/(2*len), h=Math.sqrt(Math.max(L.a*L.a-x*x,0));
      vD.normalize(); vP.set(L.s*SH.out,-1,SH.fwd); vP.addScaledVector(vD,-vP.dot(vD)).normalize();
      vE.copy(vD).multiplyScalar(x).addScaledVector(vP,h);            // the elbow
      qA.setFromUnitVectors(DOWN,vP.copy(vE).normalize());
      vE.multiplyScalar(-1).addScaledVector(vD,len).applyQuaternion(qF.copy(qA).invert()).normalize();   // elbow to wrist, seen from the upper arm
      qF.setFromUnitVectors(DOWN,vE);
      L.arm.quaternion.slerp(qA,k); L.fore.quaternion.slerp(qF,k);
      if(L.bend){ const q=L.fore.quaternion, w=sat(q.w,-1,1), sn=Math.sqrt(1-w*w); let an=2*Math.acos(w); if(an>Math.PI) an-=2*Math.PI;   // the sleeve bends with the elbow
        sn<1e-5?L.bend.set(1,0,0,0):L.bend.set(q.x/sn,q.y/sn,q.z/sn,an); }
    }
  }
  const head=V(0,0,0), chest=V(0,0,0), cam=V(0,0,0), tgt=V(0,0,0), lampPos=V(0,0,0), tmp=V(0,0,0), col=new T.Color(), col2=new T.Color(), amb0=new T.Color(0x3d2f8f).convertSRGBToLinear(),
    deep=new T.Color(0x2c1c8c).convertSRGBToLinear(), warm=new T.Color(0x4b34a0).convertSRGBToLinear(), white=new T.Color(1,1,1), pale=new T.Color(), air=new T.Color(), green=new T.Color().setHSL(FIRST[2].hue,1,.5), first=new T.Color(0xff5a78).convertSRGBToLinear();
  // The way she faces when they find her (three-quarters to the lens, so her braced legs read), the way she falls
  // back from it, and from where that leaves her, the line to the door and the heading that runs along it.
  const YL=5.25, back=V(Math.sin(YL),0,Math.cos(YL)), way=V(door.x-stand.x-.36*back.x,0,door.z-stand.z-.36*back.z).normalize(), YR=Math.atan2(-way.x,-way.z);
  const C=V(stand.x-.05,.95,stand.z+.05);
  const P2=stand.clone().addScaledVector(back,-.36);                  // where the closing floor finds her: off the middle of the rug, two steps from it
  // when the wave reaches her things: each light in the room goes out as it is taken
  const tLamp=arrive(reach(b.at.lamp,stand)), tScreen=arrive(reach(b.at.laptop,stand)), tWin=arrive(reach(b.at.window,stand)),
    tF0=arrive(reach(b.bulbs.at(-1),stand)), tF1=arrive(reach(b.bulbs[0],stand));
  const yawAt=t=>key(t,[[13.0,0],[13.08,-.07],[13.4,3.2,'b'],[13.9,3.2],[14.2,4.4,'o'],[14.3,4.45],[14.56,YL,'o'],[18.5,YL],[18.68,YR]]);   // after 14.56 her feet stay where they are until she runs: only her head and chest turn

  return {root, update(t,shot,camera) {
    const fr=sat((t-T0)/(T1-T0)), Df=DMAX*Math.pow(fr,1/CURVE);      // how far the front has got
    const full=ss(T0,T1+.2,t), locked=ss(LOCK,LOCK+.06,t);
    // the blink: shut in two frames, a held dark, open again
    const blink=ss(BLINK,BLINK+.07,t)*(1-ss(BLINK+.13,BLINK+.27,t)), dim=1-blink, after=ss(BLINK+.1,BLINK+.16,t);

    // --- her -----------------------------------------------------------------
    // Her back is to them with her head over her shoulder, as the last shot left her. She whirls to face them, the
    // wave goes over her head and she turns under it, and she ducks from the one that opens above her. The floor
    // closes in: she backs to the middle of the rug in three small steps, head snapping from side to side. When they
    // find her she throws her arms up over her face and stays behind them; in the dark of the blink she looks over
    // them, and hides again as they open. Then she falls back a step, looks for the door, drops her weight and goes.
    const still=1-locked, yaw=yawAt(t), spin=(yaw-yawAt(t-.05))/.05;
    const up2=key(t,[[LOCK-.02,0],[LOCK+.06,1,'o'],[BACK,1],[BACK+.08,0,'o']]);                    // her forearms across her face
    const upL=t<BACK?up2:key(t,[[BACK,1],[BACK+.1,.6,'o'],[18.34,.6],[18.42,0,'o']]);              // the left one stays up as she falls back, until she sees the door
    const peek=key(t,[[BLINK+.02,0],[BLINK+.08,1,'o'],[BLINK+.2,1],[BLINK+.26,0,'o']]);           // and lowered, in the dark
    const turn=key(t,[[13.0,2.0],[13.08,2.05],[13.4,.15,'o'],[13.9,.15],[14.0,1.25,'o'],[14.12,1.2],[14.22,.25,'s'],[14.3,.3],[14.38,1.1,'o'],[14.46,1.0],[14.56,.1,'s'],
      [14.78,.0],[14.86,.35,'o'],[15.2,.3],[15.3,-.9,'o'],[15.48,-.9],[15.56,0,'o'],[15.62,-1.1,'o'],[15.78,-1.1],[15.84,1.1,'o'],[15.98,1.1],[16.04,-1.0,'o'],[16.16,-1.0],[16.22,1.15,'o'],
      [16.34,1.15],[16.4,-1.1,'o'],[16.5,-1.1],[16.56,1.0,'o'],[16.6,1.0],[16.67,.2,'o'],[16.78,.2],[16.85,-.35,'o'],
      [LOCK-.02,-.35],[LOCK+.06,.25,'o'],[BACK,.25],[BACK+.12,-.6,'o'],[18.34,-.6],[18.41,-2.3,'o'],[18.5,-2.3],[18.68,0]]);   // her head finds the door and stays on it while her body comes round under it
    const look=key(t,[[13.0,.28],[13.4,.35,'o'],[13.88,.8,'l'],[14.04,1.05,'o'],[14.2,.7],[14.56,.75],[14.78,.8],[14.88,1.05,'o'],[15.25,.85],[15.5,.2,'s'],[15.56,-.3],[15.68,-.62,'o'],[16.24,-.55],
      [16.5,-.4],[16.6,-.4],[16.67,-1.0,'o'],[16.78,-1.0],[16.85,.45,'o'],[LOCK-.02,.45],[LOCK+.07,-.55,'o'],[BLINK+.02,-.55],[BLINK+.08,-.1,'o'],[BLINK+.2,-.1],[BLINK+.26,-.6,'o'],[BACK,-.6],[BACK+.1,-.2,'o'],[18.34,-.2],[18.41,.05,'o'],[18.8,0]]);
    const crouch=key(t,[[13.0,.3],[13.4,.12,'o'],[13.9,.1],[14.08,.42,'o'],[14.56,.25],[14.78,.2],[14.9,.62,'o'],[15.3,.4],[15.44,.7,'o'],[15.6,.6],[16.0,.6],[16.5,.72],[LOCK-.02,.72],[LOCK+.06,.82,'o'],[17.35,.82],[17.43,.95,'o'],
      [BACK,.95],[BACK+.1,.3],[18.34,.3],[18.42,.85,'o'],[18.52,.85],[18.62,.1,'o'],[18.7,0]]);
    const arms=key(t,[[13.0,0],[13.1,0],[13.5,.35],[13.9,.35],[14.08,1,'o'],[14.56,.8],[14.78,.7],[14.9,1,'o'],[15.28,.85],[15.44,.1,'o'],[BACK,.1],[BACK+.12,.2],[18.56,.2],[18.68,.35]]);
    const lean=key(t,[[13.0,.5],[13.5,.35],[13.7,.35],[14.04,1,'s'],[14.3,.5],[14.56,.3],[14.78,.3],[14.9,.9,'o'],[15.5,.5],[15.6,.3],[16.0,-.3],[LOCK,-.3],[LOCK+.07,-.5,'o'],[BACK,-.5],[BACK+.1,.4,'o'],[18.56,0]]);
    const clutch=key(t,[[13.0,1],[13.1,1],[13.5,0],[15.3,0],[15.46,1,'o'],[BACK,1],[BACK+.08,0,'o']]);
    const stop=key(t,[[13.3,0],[13.44,.45,'o'],[13.92,.45],[14.02,0],[LOCK-.03,0],[LOCK+.07,1,'o'],[BACK,1],[BACK+.1,0]]);
    // The kit's stumble plants her feet itself and carries her .36 back. Before they find her it is her two steps
    // back to the middle of the rug; on the hit she is set down there braced, and it is used again for the step at 18.2.
    const stumble=t<LOCK?key(t,[[14.78,0],[14.9,.3,'o'],[15.0,.3],[15.2,0],[15.96,0],[16.04,.3,'o'],[16.14,.6],[16.32,.6],[16.4,.8,'o'],[16.5,1]])
      :key(t,[[BACK,0],[BACK+.07,.3,'o'],[BACK+.14,.6],[BACK+.2,.95,'o'],[18.52,1],[18.6,.17,'l'],[18.66,0,'l']]);
    const fist=t<13.5?undefined:key(t,[[13.5,.25],[LOCK-.03,.25],[LOCK+.07,.7,'o'],[BACK,.7],[BACK+.1,0,'o'],[18.52,.1],[18.62,.85]]);
    const wind=key(t,[[13.2,0],[13.36,.35,'o'],[13.86,.2],[14.02,.95,'o'],[14.3,.5],[14.7,.15],[LOCK-.02,.05],[LOCK+.06,-.5,'o'],[BACK,-.5],[BACK+.1,.6,'o'],[18.56,.2]]);   // below zero her hair falls forward
    const gone=key(t,[[18.56,0],[18.68,.2,'i'],[19.0,1.76,'l']]);     // how far she has run, to the door; her stride is phased from it, 1.73 to the cycle, so her feet hold
    const off=.36*ss(18.52,18.62,t);                                  // the step the stumble took, handed over to the run
    const hop=.03*(bump(t,13.24,.07)+bump(t,14.1,.06)+bump(t,14.44,.06)+bump(t,18.59,.045));   // her feet leave the floor as she whirls, and as she turns to run
    const frozen=locked*(1-ss(LOCK+.12,LOCK+.4,t)), eased=ss(13.0,13.5,t);   // the first half second eases out of the pose first.js leaves her in
    g.root.position.copy(t>=LOW0&&t<LOCK?P2:stand).addScaledVector(back,off).addScaledVector(way,gone); g.root.position.y+=hop;   // the move off the middle is under the cut
    g.root.rotation.y=yaw;
    g.pose(t,{turn:turn*left,look:look*up,lean,arms,crouch,clutch,stop,stumble,fist,wind,tilt:mix(-.1,.1*Math.sin(t*1.9)*still+.16*up2,eased),
      sway:-Math.tanh(spin/7)*left,tremble:mix(.9,.35+.3*ss(16.4,16.6,t)+.35*locked,eased)*(1-frozen),lids:1.2,
      gaze:[.25*Math.sin(t*9.)*still*eased+.3*peek*Math.sign(Math.sin(t*31.)),.1*still*eased+.2*peek],
      pupil:.16,eyeGlow:mix(.45,.1,eased)+.2*peek,run:t>18.555?.2+gone/1.73:undefined});   // her own eyes stay low: they are not lamps
    g.root.updateMatrixWorld(true); g.head.getWorldPosition(head);
    if(up2>0||upL>0){ shield(upL,up2,peek,head); g.root.updateMatrixWorld(true); }
    g.head.getWorldPosition(head); g.chest.getWorldPosition(chest);
    pool.position.set(chest.x,.012,chest.z); poolU.uA.value=mix(.45,.8,full);
    her.set(chest.x,chest.z,full);
    g.leftPalm.getWorldPosition(leak.position);
    leak.material.uniforms.uK.value=clutch*clutch*(1-.75*up2)*mix(1,.6,ss(LOW1-.01,LOW1,t))*(.82+.2*Math.exp(-(t-(heartbeats.findLast(x=>x<=t)??t))*6)+.05*Math.sin(t*23));
    for(const m of pools) m.material.uniforms.uK.value=mix(1,.45,full)*mix(.3,1,dim);

    // --- the eyes ---------------------------------------------------------------
    const u=eyes.u;
    u.uT.value=t; u.uTarget.value.copy(head);
    u.uConstrict.value=ss(LOCK,LOCK+.1,t)*(1-.25*bump(t,LOCK+.2,.07))*mix(1,.1,after);   // when they open again the pupils have gone wide
    u.uSync.value=blink; u.uWide.value=locked*mix(.35+.3*ss(LOCK+.2,BLINK,t),.85,after);
    u.uGain.value=mix(1,.82,full)*(1+.12*locked+.04*after);
    if(u.uVeins) u.uVeins.value=1+1.5*ss(LOCK+.05,LOCK+.8,t)+.5*after;                    // once they have her the blood creeps in
    if(u.uTear) u.uTear.value=.55*after;                                                  // and they open again wet
    sheetMat.uniforms.uT.value=t; sheetMat.uniforms.uK.value=mix(.3,1,dim)*mix(1,1.25,locked); sheetMat.uniforms.uHot.value=locked;

    // --- light: night, as the last shot left it: the window, her fist, the three. Then the eyes are the light: the
    // sheets brighten each surface as the wave reaches it, and the air of the room fills with their colour behind it.
    const out=(at,w=.5)=>1-ss(at-.05,at+w,t), blaze=ss(T0+.2,T1+.15,t);
    const lamp=.07*out(tLamp)*mix(.3,1,dim), moon=mix(.4,1,out(tWin,.8))*mix(.3,1,dim);
    b.light(t,{lamp,moon,fairy:.1*(1-ss(tF0,tF1+.2,t)),city:mix(.55,1.1,out(tWin,.8))*mix(.4,1,dim),screen:.12*out(tScreen,.3),hall:mix(.5,1,dim),her:chest});
    // one coloured light rides the front: out of the first eye, over the ceiling, down the far wall, then it hangs over her
    lampPos.set(-.05,2.3,2.4-Math.min(Df,5)*.96).lerp(tmp.set(-.2,1.9,2.15),1-ss(0,1.2,Df)).lerp(tmp.set(stand.x,1.75,stand.z-.1),ss(5,DMAX,Df));
    const hA=.72+.2*Math.sin(t*1.7)+.05*Math.sin(t*4.3), hB=.55+.07*Math.sin(t*1.1+2.);
    col.setHSL(mix(hA,.94,locked)%1,1,.5); col2.setHSL(hB%1,1,.5);
    const wk=mix(.25,1,ss(T0-.05,T0+.5,t))*dim;
    room.point(2,lampPos,pale.copy(first).lerp(col,ss(T0,T0+.5,t)),mix(2.4,3.6,full),wk*mix(.7,1.25,blaze)*(1+.5*locked));
    room.ambient(pale.copy(warm).lerp(air.setHSL(mix(.8,.92,locked),1,.5),.4*blaze),mix(.95,AIR*mix(.3,1,dim),blaze));
    room.rim(col,1);
    sheetMat.uniforms.uWash.value=WASH;
    // her own lights: a dark shape at first, the green one over her head, the red one at her back, her fist under her
    // chin. Then the travelling colour and the floor glaring up at her. After they find her she is nearly a cut-out.
    fig.key(V(-.2,.5,-.84),pale.set(0x4a6fe0).lerp(white,.5*blaze),mix(.08,.5*moon+.2,blaze)*(1-.8*locked)+.03);
    fig.ambient(pale.copy(amb0).lerp(warm,.5*blaze),mix(.42,1,blaze)*mix(1,.42,locked)*mix(.4,1,dim)); fig.haze(pal.night,.01);
    fig.rim(col2.lerp(col,locked).lerp(white,.15*locked),(.6+.6*blaze+1.3*locked)*dim+.15);
    fig.point(0,tmp.set(FIRST[2].pos.x,2.55,FIRST[2].pos.z),green,3.2,.1*mix(1,.5,blaze)*mix(.3,1,dim));
    fig.point(1,lampPos,pale.copy(first).lerp(col,.35*blaze).lerp(white,.25),mix(3.4,5,full),mix(.4,.5,blaze)*mix(.4,1,dim)*(1-.6*locked));
    if(t<14.5){ g.leftPalm.getWorldPosition(tmp); tmp.lerp(chest,.5); tmp.y+=.04; fig.point(2,tmp,0xffc070,.34,.9*clutch); }   // her fist's light on her chin
    else fig.point(2,tmp.set(chest.x,.05,chest.z),pale.copy(col).lerp(white,.25),2.2,ss(15.6,16.4,t)*dim*(.55+.2*locked));

    // --- camera -------------------------------------------------------------------
    let fov, roll;
    if(t<LOW0){
      // over the door, looking back across her room: the lamp, the window, the fairy lights. The wave comes in from behind us.
      const q=(t-13)/(LOW0-13), qe=E.s(q), qo=E.o(sat(q*1.5)), sink=ss(13.8,LOW0+.15,t);
      cam.set(mix(.6,.42,qe),mix(2.2,2.0,qe)-.6*sink,mix(2.38,2.05,qe)-.5*sink); tgt.set(mix(.42,.25,qe),mix(1.12,1.5,qo)+.45*sink,-1.2);
      fov=mix(84,100,qo); roll=mix(.07,-.08,qe);
    } else if(t<LOW1){
      // from the floor behind her, close, up past her at the ceiling as the wave goes over
      const q=(t-LOW0)/(LOW1-LOW0), qo=1-(1-q)**2;                 // a push that is already slowing when the cut lands on it
      cam.set(-.84+.16*qo,.09+.05*qo,1.36-.14*qo); tgt.set(.5,2.5-.2*qo,-.9);
      fov=mix(102,94,E.o(q)); roll=-.14+.06*q;
    } else {
      // From the floor in front of her, close, rising as the floor closes round her feet until it looks down at them.
      // When they find her it is thrown up and back in two frames and holds there, high over the room, while they stare.
      const q=sat((t-LOW1)/(LOCK-LOW1)), qe=q*q*(2-q), qr=sat((q-.2)/.8)**2*(2-sat((q-.2)/.8)), mid=ss(16.0,16.5,t);   // eased in, still moving when the snap comes
      const breath=ss(LOCK-.2,LOCK,t)*(1-locked);                   // a breath out before the snap
      const snap=t<LOCK?0:E.o(sat((t-LOCK)/.07)), ring=t<LOCK+.07?0:Math.exp(-(t-LOCK-.07)*12)*Math.sin((t-LOCK-.07)*22);
      const whip=key(t,[[BACK,0],[18.44,0],[18.64,.55,'s'],[18.94,1,'o']]);
      const hold=Math.max(Math.min(t,18.5)-LOCK,0)/(BACK-LOCK);   // creeping in on her while they stare, and still creeping as she falls back
      const d=1.8+.6*whip, az=.2+.18*hold-.32*whip, el=.5-.14*whip;
      cam.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el)).multiplyScalar(d).add(C);
      tgt.set(stand.x-.06,1.08,stand.z+.08);
      tgt.lerp(tmp.copy(g.root.position).setY(1.05).lerp(door,.45*whip),ss(BACK,BACK+.25,t));
      cam.addScaledVector(way,.7*gone); cam.y-=.3*whip;             // and goes after her when she runs
      fov=mix(mix(84,74,hold)-1.6*ring,88,whip); roll=.15+.1*hold-.36*whip;
      if(snap<1){
        cam.lerp(tmp.set(mix(LOWCAM[0],LOWCAM[3],qe),mix(LOWCAM[1],LOWCAM[4],qr),mix(LOWCAM[2],LOWCAM[5],qe)),1-snap);
        tgt.lerp(tmp.set(mix(P2.x,stand.x,mid),mix(.96,.7,qr),mix(P2.z,stand.z,mid)),1-snap);
        fov=mix(mix(94,84,qe)+4*breath,fov,snap); roll=mix(mix(-.14,.07,qe),roll,snap);
      }
    }
    // her heart in the camera after they find her, and a kick on the snap
    const kick=t<LOCK?0:.03*Math.exp(-(t-LOCK)*22), shake=.0022*locked+kick;
    cam.x+=shake*Math.sin(t*47); cam.y+=shake*Math.cos(t*41); tgt.x+=shake*1.5*Math.sin(t*37+1.); tgt.y+=shake*1.5*Math.cos(t*31+2.);
    camera.fov=fov; camera.position.copy(cam); camera.lookAt(tgt); camera.rotateZ(roll);
    leak.quaternion.copy(camera.quaternion); leak.position.addScaledVector(tmp.copy(cam).sub(leak.position).normalize(),.07);   // a little toward us, clear of her knuckles

    // --- finish ---------------------------------------------------------------------
    const beat=heartbeats.findLast(x=>x<=t)??t, pulse=Math.exp(-(t-beat)*9)*locked;   // her heart, once they have her
    const L=ctx.look, whipB=bump(t,18.66,.1);
    if(t>=LOW1&&t<BACK){                                              // the snap, the streaks and the overlay's hit all aim at her
      camera.updateMatrixWorld(); camera.updateProjectionMatrix(); tmp.copy(chest).lerp(head,.5).project(camera);
      L.centre=[sat(.5+.5*tmp.x,.25,.75),sat(.5+.5*tmp.y,.25,.75)];
    }
    L.bg=[.012,.006,.05];
    L.bloom=(1.15+.1*full-.3*locked)*mix(.5,1,dim);
    L.aberration=.9+.35*full+1.6*bump(t,LOCK+.04,.07)+.5*pulse+.9*whipB;
    L.warp=.04+.1*full-.22*bump(t,LOCK+.03,.05)+.05*locked+.035*pulse;
    L.zoomBlur=.85*bump(t,LOCK+.03,.04)+.4*whipB;
    L.split=.45*bump(t,LOCK+.05,.06);
    L.exposure=mix(1,EXPO,blaze)*mix(.82,1,dim)*(1-.07*locked-.05*after);
    L.vignette=mix(1.25,1.1,blaze)+.3*locked;
  }};
}
// Numbers to tune by eye. The shield: how far across, up (left, right), forward (left, right) of the middle of her head each wrist goes;
// how far a peek lowers them; and which way the elbows point (out, forward).
const SH={x:.05,yl:.05,yr:.0,zl:-.17,zr:-.2,peek:.085,out:.45,fwd:-.5};
// How bright the eyes make the room once it is theirs: the wash on the walls, the air, the exposure. And the low camera before the lock: from x,y,z to x,y,z.
const WASH=.28, AIR=1.7, EXPO=1.08, LOWCAM=[.5,.26,-.95,.3,1.22,-1.1];
