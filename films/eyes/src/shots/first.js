import * as T from 'three';
import {rig,pal} from '../kit/toon.js';
import {eye} from '../kit/eye.js';
import {girl} from '../kit/girl.js';
import {bedroom} from '../kit/bedroom.js';
import {place} from '../kit/scatter.js';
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
// Her head: a small wind-up the wrong way, round in five frames, past the mark and back.
const turnAt=t=>{ const k=(t-TURN)/.17; return -.12*ss(TURN-.09,TURN,t)*(1-sat(k*3))+2.*(k<=0?0:spring(k*.36,7.5,9.5)); };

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


// The wall around an eye: it creases like skin as the lid swells, and once the
// eye is open it carries a pool of that eye's colour, two flat steps of it,
// that stops a little way out so the wall keeps its own violet.
const socketFrag=`
uniform vec4 uS;   // swell, open, light, seed
uniform vec3 uC; uniform float uR;   // colour and reach of its light
varying vec2 vQ;
${lib}
void main(){
  vec2 q=vQ; float S=uS.x, O=uS.y;
  float r=length(q*vec2(.78,1.45+.5*(1.-O)));
  float up=q.y/(length(q)+.05);
  float w=vn(q*vec2(1.6,3.)+uS.w)*.5;
  float band=abs(fract(r*2.6+w)-.5);
  float crease=smoothstep(.09,.02,band)*smoothstep(1.02,1.2,r)*smoothstep(2.1,1.3,r)*smoothstep(.15,.5,abs(up));
  float under=smoothstep(1.5,1.05,r)*smoothstep(.6,1.,r)*smoothstep(.05,.7,-up);
  float a=(under*.3+crease*.38)*S;
  vec3 rgb=lin(vec3(.09,.02,.2))*a;
  float d=length(q*vec2(.8,1.))+.12*(fbm(q*1.3+uS.w)-.5), e=fwidth(d)*1.5+.02;
  d=(d-.85)/uR+.85;
  float fall=smoothstep(1.75,.85,d);
  float pool=.25*smoothstep(1.22+e,1.22-e,d)+.75*fall*fall;
  rgb+=uC*uS.z*pool*.2;
  float fade=smoothstep(2.95,2.1,length(q)); rgb*=fade; a*=fade;
  gl_FragColor=vec4(rgb,a);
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
// A car passes outside: two soft panes of light slide across the ceiling and are gone.
const carFrag=`
uniform float uP;
varying vec2 vQ;
${lib}
void main(){
  vec2 q=vQ; float s=q.x+.45*q.y-uP, c=q.y-.2*q.x;
  float bars=smoothstep(.2,.06,abs(s+.24))+smoothstep(.13,.04,abs(s-.2));
  float a=bars*smoothstep(.6,.3,abs(c))*smoothstep(1.,.6,abs(q.x))*smoothstep(1.,.7,abs(q.y));
  a*=.75+.25*vn(q*5.);
  gl_FragColor=vec4(mix(lin(vec3(.45,.55,1.)),lin(vec3(.75,.95,1.)),smoothstep(-.3,.4,s))*a*.15,0.);
}`;
const quadVert=`uniform float uSpan; varying vec2 vQ; void main(){ vQ=position.xy*uSpan; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const decal=(frag,uniforms,span,order)=>{
  const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:quadVert,fragmentShader:frag,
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
  g.materials?.hair?.uniforms?.uColor?.value.setRGB(.7,.5,.25);            // teal hair cannot show amber: in this dark its colour is all rim and glow anyway
  if(g.materials?.skin?.uniforms?.uRimK) g.materials.skin.uniforms.uRimK.value*=SIL.skinRim;   // her skin takes less of the rim than her hair and hood do
  // Her own eyes sit in that shadow too: dim whites with a little amber in them, not two lamps.
  g.root.traverse(o=>{ const u=o.material?.uniforms; if(u?.uM&&u?.uGain) u.uGain.value=SIL.eyes; });

  const lin=hh=>new T.Color().setHSL(hh%1,1,.5).convertSRGBToLinear();
  const eyes=EYES.map(e=>{
    const matrix=place(e.pos,e.n,e.size,e.roll), Z=e.n.clone().normalize();
    const mesh=eye('thing').set({seed:e.seed,hue:e.hue,kind:e.kind,veins:e.veins,open:0,exist:0});
    mesh.matrixAutoUpdate=false; mesh.matrix.copy(matrix);
    const socket=decal(socketFrag,{uS:{value:new T.Vector4(0,0,0,e.seed)},uC:{value:lin(e.hue)},uR:{value:e.reach}},3,18);
    socket.matrixAutoUpdate=false; socket.matrix.copy(place(e.pos,e.n,e.size*1.5,e.roll));
    socket.matrix.elements[12]-=Z.x*.002; socket.matrix.elements[13]-=Z.y*.002; socket.matrix.elements[14]-=Z.z*.002;
    root.add(socket,mesh);
    return {...e,mesh,socket,col:lin(e.hue),lamp:e.pos.clone().addScaledVector(Z,.34)};
  });
  const street=decal(streetFrag,{uT:{value:0},uK:{value:1}},1,10);
  street.position.set(.12,2.0,2.493); street.rotation.y=Math.PI; street.scale.set(.85,.8,1); root.add(street);
  const car=decal(carFrag,{uP:{value:-9}},1,10);
  car.position.set(.25,2.694,1.5); car.rotation.set(Math.PI/2,0,.5); car.scale.set(1.5,1.,1); root.add(car);
  const uL={value:new T.Vector4(1,0,0,0)};
  const glow=decal(glowFrag,{uL},1,24), rays=decal(rayFrag,{uL},1,30);
  glow.scale.setScalar(.2); rays.scale.setScalar(.3); rays.material.depthTest=false; root.add(glow,rays);
  const rim=new T.Color(), head=V(0,0,0), palm=V(0,0,0), chest=V(0,0,0), cam=V(0,0,0), tgt=V(0,0,0), tmp=V(0,0,0);

  return {root, update(t,shot,camera) {
    t=Math.min(t,HOLD);
    const u=t-shot.t0, push=u/3;
    b.light(t,{lamp:.8,moon:1,her:stand}); room.ambient(0x4b34a0,1.15);

    // --- her ---------------------------------------------------------------
    const sense=ss(TURN-.22,TURN-.1,t), live=1-sense;      // she goes still: something is behind her
    const after=ss(TURN+.08,TURN+.36,t);                   // and once she has seen them
    const beat=heartbeats.findLast(x=>x<=t)??t, pulse=Math.exp(-(t-beat)*6);
    const breath=Math.sin(t*10.2)*live, breath2=Math.sin(t*10.2-.9)*live;   // fast and shallow
    const turn=turnAt(t), w=(turn-turnAt(t-.04))/.04, since=t-TURN-.2;
    const wob=since>0?Math.sin(since*31)*Math.exp(-since*8):0;
    g.root.position.copy(stand); g.root.position.y+=.008*breath;
    g.pose(t,{turn:turn*leftSign, look:(mix(-.5,.08,ss(TURN-.2,TURN+.1,t))+.2*after+.03*breath2)*upSign,
      tilt:.07*live-.1*after, lean:-.3+.3*sense+.5*after+.05*breath, crouch:.3-.05*breath, arms:0, clutch:1,
      tremble:.55*live+.9*ss(TURN+.1,TURN+.22,t), sway:-.85*Math.tanh(w/11)*leftSign-.5*wob,
      lids:mix(.78,1.2,sense), gaze:[.05*Math.sin(t*3.1)*live,mix(-.4,.0,sense)], pupil:mix(.3,.16,sense), eyeGlow:.08});
    g.root.updateMatrixWorld(true);
    g.head.getWorldPosition(head); g.leftPalm.getWorldPosition(palm); g.chest.getWorldPosition(chest);
    // the light in her fist rises and falls with her breathing, and kicks a little with her heart
    const leak=.82+.14*breath2+.22*pulse+.05*Math.sin(t*23);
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
    street.material.uniforms.uK.value=mix(1,.24,ss(-.2,.25,e0))*(1-.6*bump(e0+.26,.03)-.75*bump(e0+.1,.035));
    car.material.uniforms.uP.value=mix(2.3,-2.3,ss(9.95,10.85,t));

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
    });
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
const CAM={x:-.45,y:.9,z:-1.25}, AIM={x0:.3,x1:.24,y0:1.77,y1:2.39};
const SIL={eyes:.3,skin:.1,hair:.3,hoodie:.14,cloth:.05,skinRim:.35};
const FIG={key:.08,amb:.36,rim:.6,fist:2.,fistR:.15,chin:.2,chinR:.34,green:.7};
