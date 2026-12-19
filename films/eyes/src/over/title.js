import * as T from 'three';
import {beats} from '../story.js';
import {lib} from '../kit/glsl.js';
import {eye} from '../kit/eye.js';
import {pal} from '../kit/toon.js';

// The title card, 44.4 to 45.8, over the last picture. EYES in tall bone-white
// capitals cut with a blade: every stroke is a tapered cut that ends in a
// point, thick stems against hairlines, a thin blood-pink light on the edges.
// Three small wet eyes are lodged in the lettering (the counter of the first
// E, the fork of the Y, the tail of the S). Beside the word a thin line of
// アイズ and a small red seal of 目; under it the credit. Behind it only a soft
// violet dusk rising from the bottom of the frame. Nothing is drawn, and no
// work is done, at any other time.
//   44.40 a blade crosses left to right in three frames; the letters appear
//         in its wake, each still parted along the cut, and close up
//   44.50 the kana are set one by one, then the hairline, then the seal (44.77)
//   44.56–44.85 the eyes open in turn, wet, and look about in jumps
//   44.86 they all find the viewer; pupils shrink; a slow push, a tear wells in the Y's
//   45.40 one frame where the cut slips open again · 45.80 gone with the cut
//   node render.mjs --shot=inside --over=title --t=44.4,44.43,44.47,44.5,44.6,44.7,44.8,44.9,45.0,45.4,45.77,45.8 --scale=.5 --samples=2 --sheet --cols=6 --out=out/title/a
const T0=beats.title, T1=beats.end;
const CY=-.577, CAP=.31;                     // the middle of the capitals, and their height
const BONE=pal.paper, BLOOD=0xff2a66, GHOST=0x35e6ff;
const lin=h=>new T.Color(h).convertSRGBToLinear();
const hash=(a,b)=>{const s=Math.sin(a*127.1+b*311.7+.37)*43758.5453; return s-Math.floor(s);};
const blend={transparent:true,depthTest:false,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,
  blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor};
const vs=`varying vec2 vP, vUv, vW; void main(){vP=position.xy; vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xy; gl_Position=projectionMatrix*viewMatrix*w;}`;

// The letters. Each is a handful of cuts, in units of the capital height from
// the foot of the letter: a path (two points, or a chain of cubic curves) and
// the width of the cut along it, [how far along, width]. Width 0 is a point.
const L=(a,b,...w)=>({p:[a,b],w}), C=(p,...w)=>({p,w,curve:true});
const LETTERS=[
  {adv:.5, turn:.012, dy:0, k:1, cuts:[
    L([.09,1.02],[.1,-.02],[0,.172],[.55,.138],[1,.158]),                    // stem, cut with a waist
    L([.1,.975],[.475,.99],[0,.06],[.55,.03],[1,.026]),                     // top arm, and the fang hanging from it
    L([.458,1.005],[.474,.775],[0,.085],[.35,.05],[1,0]),
    L([.1,.53],[.415,.548],[0,.05],[.5,.028],[1,0]),                        // middle arm: a thorn
    L([.1,.028],[.495,.012],[0,.06],[.55,.03],[1,.026]),                    // foot, and the fang standing on it
    L([.478,-.005],[.5,.235],[0,.09],[.35,.052],[1,0]),
    L([.1,1],[-.035,1.05],[0,.05],[1,0]), L([.1,0],[-.03,-.045],[0,.05],[1,0]),  // spurs
  ], eye:{x:.33,y:.295,a:1.28,s:.3,hue:.09,kind:0,at:.16}},
  {adv:.72, turn:-.01, dy:-.012, k:1.035, cuts:[
    L([.015,1.01],[.335,.43],[0,.185],[1,.145]),                            // the heavy arm
    L([.715,1.01],[.385,.47],[0,.05],[1,.032]),                             // the hairline arm
    L([.352,.52],[.36,-.045],[0,.155],[.7,.135],[1,0]),                     // stem, down to a point
    L([-.07,.995],[.19,.995],[0,0],[.3,.03],[.7,.03],[1,0]), L([.6,.995],[.8,.995],[0,0],[.3,.028],[.7,.028],[1,0]),
  ], eye:{x:.39,y:.795,a:-.06,s:.36,hue:.09,kind:3,at:.26}},
  {adv:.49, turn:.008, dy:.008, k:.985, cuts:[
    L([.085,1.01],[.1,-.015],[0,.155],[.45,.135],[1,.168]),
    L([.1,.98],[.45,.97],[0,.055],[.55,.03],[1,.026]),
    L([.44,.99],[.452,.79],[0,.08],[.35,.048],[1,0]),
    L([.1,.56],[.39,.55],[0,.05],[.5,.028],[1,0]),
    L([.1,.02],[.485,.03],[0,.06],[.55,.03],[1,.026]),
    L([.47,.012],[.488,.25],[0,.09],[.35,.052],[1,0]),
    L([.095,1],[-.03,1.045],[0,.05],[1,0]), L([.1,0],[-.04,-.04],[0,.05],[1,0]),
  ]},
  {adv:.52, turn:-.014, dy:-.004, k:1.02, cuts:[
    C([[.462,.8],[.45,.945],[.365,1.012],[.268,1.012],[.14,1.012],[.04,.925],[.04,.79],
       [.04,.6],[.49,.555],[.49,.265],[.49,.1],[.39,-.012],[.258,-.012],[.14,-.012],[.05,.05],[.03,.205]],
      [0,.026],[.14,.036],[.3,.085],[.5,.178],[.7,.085],[.86,.036],[1,.026]),   // the spine: thin, swelling, thin
    L([.474,.9],[.456,.69],[0,.075],[.35,.045],[1,0]), L([.018,.105],[.036,.315],[0,.075],[.35,.045],[1,0]),
  ], eye:{x:.2,y:.27,a:.5,s:.17,hue:.09,kind:0,at:.35}},
];
const KERN=[.08,.115,.09];                   // E·Y, Y·E, E·S, set by eye
const CELL=[680,1000], PX=660;               // one letter's patch on the sheet, and the capital height, in sheet pixels

// A cut from its path: the two edges are offset from the path by half the width.
function cut(path,c,ox,oy) {
  let pts=[];
  if(c.curve) for(let i=0;i+3<c.p.length;i+=3) for(let j=i?1:0;j<=22;j++){
    const t=j/22, s=1-t, [a,b,d,e]=c.p.slice(i,i+4);
    pts.push([s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*d[0]+t*t*t*e[0],s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*d[1]+t*t*t*e[1]]);
  } else for(let j=0;j<=20;j++) pts.push([c.p[0][0]+(c.p[1][0]-c.p[0][0])*j/20,c.p[0][1]+(c.p[1][1]-c.p[0][1])*j/20]);
  const n=pts.length, len=[0]; for(let i=1;i<n;i++) len[i]=len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  const wide=t=>{ let i=1; while(i<c.w.length-1&&c.w[i][0]<t) i++; const [t0,w0]=c.w[i-1],[t1,w1]=c.w[i];
    let f=Math.min(Math.max((t-t0)/(t1-t0),0),1); if(c.curve) f=f*f*(3-2*f); return w0+(w1-w0)*f; };
  const a=[], b=[];
  for(let i=0;i<n;i++){
    const p=pts[Math.max(i-1,0)], q=pts[Math.min(i+1,n-1)], d=Math.hypot(q[0]-p[0],q[1]-p[1]), h=wide(len[i]/len[n-1])/2;
    const nx=-(q[1]-p[1])/d*h, ny=(q[0]-p[0])/d*h;
    a.push([pts[i][0]+nx,pts[i][1]+ny]); b.push([pts[i][0]-nx,pts[i][1]-ny]);
  }
  [...a,...b.reverse()].forEach((p,i)=>path[i?'lineTo':'moveTo'](ox+p[0]*PX,oy-p[1]*PX));
  path.closePath();
}
// The sheet of letters: red is the letter, green a tight light on its edge, blue a wide soft one.
function sheet() {
  const c=document.createElement('canvas'); c.width=CELL[0]*LETTERS.length; c.height=CELL[1];
  const g=c.getContext('2d');
  g.fillStyle='#000'; g.fillRect(0,0,c.width,c.height);
  g.globalCompositeOperation='lighter'; g.lineJoin='round';
  LETTERS.forEach((l,i)=>{
    const path=new Path2D();
    l.cuts.forEach(k=>cut(path,k,CELL[0]*(i+.5)-l.adv/2*PX,CELL[1]/2+PX/2));
    g.save(); g.beginPath(); g.rect(CELL[0]*i,0,CELL[0],CELL[1]); g.clip();
    for(const [hex,n,w] of [['#0000ff',12,66],['#00ff00',6,13]]){
      g.strokeStyle=hex; g.globalAlpha=1/n;
      for(let j=1;j<=n;j++){ g.lineWidth=w*j/n; g.stroke(path); }
    }
    g.globalAlpha=1; g.fillStyle='#ff0000'; g.fill(path,'nonzero');
    g.restore();
  });
  const tex=new T.CanvasTexture(c); tex.colorSpace=T.NoColorSpace; tex.anisotropy=8;
  return tex;
}

const letterFS=`
uniform sampler2D uMap;
uniform vec4 uCell;   // this letter's patch on the sheet: u0, u1, and its size in capital heights
uniform vec4 uLine;   // the cut across the word, in screen units: a point on it and its direction
uniform vec3 uCut;    // how far the two halves have slid apart, the width of the gap, and where the blade has reached
uniform float uUnit, uGhost;
uniform vec3 uBone, uBlood, uCyan, uDark;
varying vec2 vP, vW;
vec3 at(vec2 p){
  vec2 q=p/uCell.zw+.5;
  return texture2D(uMap,vec2(mix(uCell.x,uCell.y,q.x),q.y)).rgb*step(abs(q.x-.5),.5)*step(abs(q.y-.5),.5);
}
void main(){
  vec2 dir=uLine.zw, nor=vec2(-dir.y,dir.x);
  float side=dot(vW-uLine.xy,nor), along=dot(vW-uLine.xy,dir);
  // The half above the cut has slid one way along it and the half below the other.
  vec2 p=vP-dir*uCut.x*sign(side)/uUnit;
  vec3 m=at(p);
  float ghost=at(p+vec2(uGhost,uGhost*.4)/uUnit).r;
  float aa=fwidth(side)+1e-5;
  float open=(uCut.y>0.?smoothstep(uCut.y-aa,uCut.y+aa,abs(side)):1.)*step(along+side*.5,uCut.z);
  float edge=smoothstep(.3,.8,m.g), halo=m.b*m.b;
  vec3 bone=mix(uBone,mix(uBone,uBlood,.3),smoothstep(.05,-.55,vP.y));     // a little blood rising from the foot
  float glow=min(edge*.9+halo*.32,1.);
  float dark=smoothstep(0.,.55,m.b)*.62;
  vec3 rgb=uDark*dark; float a=dark;
  rgb=rgb*(1.-glow*.75)+uBlood*glow; a=a*(1.-glow*.75)+glow*.75;
  rgb=mix(rgb,uCyan,ghost*.7); a=mix(a,1.,ghost*.7);
  rgb=mix(rgb,bone,m.r); a=mix(a,1.,m.r);
  rgb*=open; a*=open;
  if(a<.003) discard;
  gl_FragColor=vec4(rgb,a);
}`;

// The dusk behind the word, and the blade.
const backFS=`
uniform float uKind, uA, uT, uReach;
uniform vec3 uCol, uCol2;
varying vec2 vP, vW;
${lib}
void main(){
  vec3 c; float a;
  if(uKind<.5){
    // Dark violet rising from the bottom, its top edge drifting like smoke. Nothing above the heel of the palm.
    float y=vW.y+.035*(vn(vec2(vW.x*2.6+uT*.2,uT*.13))-.5)+.012*(vn(vec2(vW.x*9.-uT*.3,3.))-.5);
    a=smoothstep(-.31,-.45,y)*.945+smoothstep(-.45,-.7,y)*.03;   // light adds up: it takes this much to quiet a bright cuff
    c=mix(uCol,uCol2,smoothstep(-.3,-.85,y));
    a*=smoothstep(uReach+.3,uReach-.02,vW.x);         // the dark opens behind the blade
  } else {
    // The blade: a hairline that swells to its tip.
    float w=.28+.72*pow(vP.x+.5,4.);
    a=smoothstep(1.,.25,abs(vP.y)*2./w)*smoothstep(0.,.04,vP.x+.5);
    c=mix(uCol2,uCol,a);
  }
  a*=uA;
  if(a<.003) discard;
  gl_FragColor=vec4(c*a,a);
}`;

// Type set once on a canvas: red is bone-white type, green the red of the seal.
const typeFS=`
uniform sampler2D uMap; uniform vec3 uCol, uCol2; uniform float uA, uShow, uSeal;
varying vec2 vUv;
void main(){
  vec2 m=texture2D(uMap,vUv).rg;
  float r=m.r*uA*step(1.-vUv.y,uShow), g=m.g*uSeal, a=max(r,g);
  if(a<.003) discard;
  gl_FragColor=vec4(uCol*r+uCol2*g*(1.-r),a);
}`;
function type(w,h,paint) {
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d');
  g.fillStyle='#000'; g.fillRect(0,0,w,h);
  g.globalCompositeOperation='lighter'; g.textAlign='center'; g.textBaseline='middle'; g.lineJoin='round';
  paint(g);
  const tex=new T.CanvasTexture(c); tex.colorSpace=T.NoColorSpace; tex.anisotropy=8;
  return tex;
}

// Everything is made the first time the title is on screen, so a render that
// never reaches 44.4 pays nothing for it. Returns the function that poses it.
function make(root) {
  const mat=(fs,uniforms)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms,...blend});

  const dusk=new T.Mesh(new T.PlaneGeometry(1.14,.84),mat(backFS,{uKind:{value:0},uA:{value:1},uT:{value:0},uReach:{value:9},
    uCol:{value:lin(0x34126e)},uCol2:{value:lin(0x1a083e)}}));
  dusk.position.set(0,-.58,0); dusk.renderOrder=1;
  const blade=new T.Mesh(new T.PlaneGeometry(1,1),mat(backFS,{uKind:{value:1},uA:{value:1},uT:{value:0},uReach:{value:9},
    uCol:{value:lin(0xfff0ea).multiplyScalar(1.5)},uCol2:{value:lin(BLOOD).multiplyScalar(1.3)}}));
  blade.renderOrder=11;
  root.add(dusk,blade);

  // The word. Each letter is a patch of the sheet; its eye rides with it.
  const word=new T.Group(); root.add(word);
  const map=sheet(), size=[CELL[0]/PX,CELL[1]/PX];
  const total=LETTERS.reduce((s,l)=>s+l.adv,0)+KERN.reduce((a,b)=>a+b,0);
  const WX=-.03;                              // the word sits a little left; the kana line balances it
  let x=-total/2;
  const letters=LETTERS.map((l,i)=>{
    const m=new T.Mesh(new T.PlaneGeometry(size[0],size[1]),mat(letterFS,{uMap:{value:map},
      uCell:{value:new T.Vector4(i/LETTERS.length,(i+1)/LETTERS.length,size[0],size[1])},
      uLine:{value:new T.Vector4()}, uCut:{value:new T.Vector3()}, uUnit:{value:CAP}, uGhost:{value:0},
      uBone:{value:lin(BONE)}, uBlood:{value:lin(BLOOD)}, uCyan:{value:lin(GHOST)}, uDark:{value:lin(0x14062e)}}));
    m.renderOrder=10;
    const g=new T.Group(); g.add(m); word.add(g);
    g.position.set(x+l.adv/2,l.dy,0); g.rotation.z=l.turn; g.scale.setScalar(l.k); x+=l.adv+(KERN[i]||0);
    let ball=null;
    if(l.eye){ const e=l.eye;
      ball=eye('thing').set({seed:5+i*7.3,hue:e.hue,kind:e.kind,glow:.06,exist:0,veins:3,wet:1,open:0});
      // Narrower than the kit's 'thing': a heavy-lidded slit with raw edges, peering out, not a round stare.
      ball.material.uniforms.uShape.value.set(.5,.27,0,0); ball.material.uniforms.uLook.value.set(.5,1,1.4,1);
      ball.position.set(e.x-l.adv/2,e.y-.5,0); ball.rotation.z=e.a; ball.scale.setScalar(e.s); g.add(ball);
    }
    return {l,ball,u:m.material.uniforms};
  });

  // アイズ down a hairline, and the seal of 目 at its foot.
  const kana=new T.Mesh(new T.PlaneGeometry(.29*128/680,.29),mat(typeFS,{uMap:{value:type(128,680,g=>{
    g.fillStyle='#ff0000'; g.font='600 76px "Hiragino Mincho ProN","Hiragino Mincho Pro",serif';
    ['ア','イ','ズ'].forEach((s,i)=>g.fillText(s,64,52+i*112));
    g.fillRect(62.5,352,3,176);
    g.strokeStyle=g.fillStyle='#00ff00'; g.lineWidth=5;
    g.beginPath(); g.moveTo(18,566); g.lineTo(108,563); g.lineTo(111,655); g.lineTo(16,658); g.closePath(); g.stroke();   // cut by hand, not square
    g.font='600 70px "Hiragino Mincho ProN","Hiragino Mincho Pro",serif'; g.fillText('目',63.5,612);
  })},uCol:{value:lin(BONE)},uCol2:{value:lin(0xff2448)},uA:{value:.9},uShow:{value:1},uSeal:{value:1}}));
  kana.renderOrder=12; root.add(kana);

  // The credit: thin capitals, widely spaced.
  const credit=new T.Mesh(new T.PlaneGeometry(.46,.46*72/1120),mat(typeFS,{uMap:{value:type(1120,72,g=>{
    const s='A COMPILM ORIGINAL', track=27;
    g.fillStyle='#ff0000'; g.font='500 46px "Avenir Next","Helvetica Neue",sans-serif';
    const ws=[...s].map(ch=>ch===' '?26:g.measureText(ch).width+track);
    let px=560-(ws.reduce((a,b)=>a+b,0)-track)/2;
    [...s].forEach((ch,i)=>{ if(ch!==' ') g.fillText(ch,px+(ws[i]-track)/2,38); px+=ws[i]; });
  })},uCol:{value:lin(BONE)},uCol2:{value:lin(0)},uA:{value:.7},uShow:{value:1},uSeal:{value:0}}));
  credit.renderOrder=12; root.add(credit);

  const half=total/2*CAP, ANG=.05, DIR=[Math.cos(ANG),Math.sin(ANG)];
  const SLAM=[1.055,1.022,.988,1.004];        // the first four frames, on ones
  const SLID=[.016,.011,.005,-.002], GAPE=[.004,.0035,.0025,.001], REACH=[-.16,.13];
  return (u,look)=>{
    const k=Math.floor(u*30+1e-3), hold=Math.max(u-.14,0), glitch=k===30;
    const s=k<4?SLAM[k]:1+.02*hold+.006*hold*hold;       // then a slow push that gathers a little
    word.position.set(WX,CY,0); word.scale.setScalar(s*CAP);
    const slid=k<4?SLID[k]:glitch?.0026:0, gape=k<4?GAPE[k]:glitch?.0011:0, reach=k<2?REACH[k]:9;
    const lock=.46;
    letters.forEach(({l,ball,u:un},i)=>{
      un.uLine.value.set(WX,CY-.012,DIR[0],DIR[1]); un.uCut.value.set(slid,gape,reach);
      un.uUnit.value=CAP*s*l.k; un.uGhost.value=glitch?.0065:k<3?.004:.0019;
      if(!ball) return;
      // Shut until its turn; then it parts, wet, looks about in jumps, and finds us.
      const e=l.eye, x=(u-e.at)/.11, found=u>=lock, settle=found?Math.min((u-lock)/.045,1):0;
      let o=x<0?0:1-Math.pow(1-Math.min(x,1),3); if(x>1) o*=1+.2*Math.exp(-6*(x-1));
      const dart=Math.floor((u-e.at)*11);
      ball.visible=u>=e.at-.04;
      ball.set({exist:Math.min(Math.max((u-e.at+.04)/.04,0),1), open:o*(.72+.34*settle),
        gx:(1-settle)*(hash(i+11,dart)-.5)*1.3+.012*Math.sin(u*61+i*40)*settle,
        gy:(1-settle)*(hash(i+13,dart)-.5)*.6+.01*Math.cos(u*53+i*31)*settle,
        pupil:.42-.2*Math.min(Math.max((u-lock-.05)/.06,0),1)+(glitch?.1:0),
        tear:i===1?Math.min(Math.max((u-.75)/.5,0),1)*.85:0});
    });
    // The blade, for the three frames of the cut, and a trace of it on the fourth.
    blade.visible=k<4;
    if(k<4){
      const x0=-half-.05, x1=k<2?reach+.03:half+.06, len=x1-x0, mx=WX+(x0+x1)/2;
      blade.position.set(mx,CY-.012+(mx-WX)*Math.tan(ANG),0); blade.rotation.z=ANG;
      blade.scale.set(len,k<3?.017:.005,1); blade.material.uniforms.uA.value=k<3?1:.5;
    }
    dusk.material.uniforms.uT.value=u; dusk.material.uniforms.uReach.value=WX+reach;
    // Kana set one at a time, then the hairline, then the seal pressed on.
    const show=k<3?0:k<5?.165:k<7?.33:k<9?.5:.8, sk=k-11;
    kana.position.set(WX+half*s+.048,CY+.004,0); kana.scale.setScalar(s);
    kana.material.uniforms.uShow.value=show; kana.material.uniforms.uSeal.value=sk>=0?1:0;
    // The credit settles in from a wider setting.
    const cu=Math.min(Math.max((u-.3)/.3,0),1), ce=1-Math.pow(1-cu,3);
    credit.visible=u>=.3; credit.position.set(WX+.018,-.797,0); credit.scale.set(1+.07*(1-ce),1,1);
    look.split+=k===0?.5:k===1?.3:glitch?.35:0;
  };
}

export async function build(ctx) {
  const root=new T.Group(); root.visible=false;
  let pose=null, dead=false;
  return {root, update(t,shot,look){
    const u=t-T0;
    root.visible=!dead&&u>=-1e-6&&t<T1-1e-6;
    if(!root.visible) return;
    if(!pose) try { pose=make(root); } catch(e) { dead=true; root.visible=false; return; }  // a broken title must not take the ending with it
    pose(u,look);
  }};
}
