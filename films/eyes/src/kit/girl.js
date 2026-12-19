import * as T from 'three';
import {pal} from './toon.js';
import {eye} from './eye.js';

// Her, as the sets see her: a figure from behind, the side or three-quarter,
// up to about half the frame tall. A little over seven heads, 1.6 units, feet at y=0 on root,
// facing -z (into the scene) when root is not turned. Her left is -x.
//   const g=girl(rig); scene.add(g.root);
//   g.pose(t,{turn, look, lean, arms, hand, crouch, tremble, run, lids, gaze, pupil, eyeGlow})
//     turn   head yaw in radians (+ = her left). Past about 0.8 the chest, then the hips, follow;
//            the feet stay put, so 2.6 is her looking back over her shoulder.
//     look   head pitch (+ = up)                       lean   backwards lean
//     arms   0 at her sides … 1 held away              crouch 0–1 knees give
//     hand   0–1 raises her LEFT hand in front of her chest, palm up and open
//     tremble 0–1
//     run    leave out to stand; a number = where she is in her sprint (1 = one full cycle of two
//            steps). One cycle covers 1.73 units of ground: move root by that along her facing
//            and her feet do not slide. About 2.2–2.6 cycles a second is running for her life.
//     lids 0–1.2 her eyelids · gaze [x,y] radians (x + = toward her right) · pupil .15–.5 · eyeGlow
//   Optional extras (leave out for the defaults):
//     tilt    head roll in radians
//     sway    hair swing sideways, about -1…1 (+ = toward her left); turn and run add their own
//     wind    0–1 hair, hood and cords streaming behind her (run adds its own)
//     fist    0 open … 1 closed, both hands, or [left,right]. Standing is .25, running .85
//     clutch  0–1 her left fist held to her chest, her right hand gripping the left wrist
//     stop    0–1 from whatever she was doing to a braced, stopped-dead stance (ease it over ~.2 s)
//     stumble 0–1 a stumble backwards: 0 standing, .3 recoil with a foot off the floor, .6 the foot
//             lands behind, 1 caught low. It carries her .36 back (+z of root) by itself.
//     brow    -1 hard … 1 worried (inner ends up). Left out, it follows tremble and wide lids.
//     mouth   0 shut … 1 open. Left out, it parts a little with tremble and wide lids.
//   Everything is worked out from these numbers and t alone; nothing is remembered between calls.
//   g.head      Object3D at the middle of her head, for eyes to aim at: getWorldPosition
//   g.leftPalm  Object3D on her left palm (its +x points out of the palm) · g.rightHand · g.chest
//               Each hand mark's parents are hand → forearm → upper arm → chest, bones pointing down -y.
//   g.materials skin, hair, hoodie, shorts, shoe (and the small ones: shine, sock, sole, cord, line…).
//               Change their uniforms (uColor, uEmit, uRimK) and every part made of them follows.
// How she is drawn. Each material is two flat tones, lit and shadow, cut by ONE hard terminator:
// the key and the three point lights are added into a single light direction per point, so there
// is never a third patch. The shadow tone is the colour times uShade (a violet-leaning tint, so it
// follows uColor), the rim light is a hard band on the side away from the key, and a few shadows
// are simply drawn (under her fringe, chin, hood and shorts) with a copy of the material whose
// uLit is 0. Besides the toon uniforms her materials have uShade, uLit (1), uTerm (where the
// terminator falls, .08), uRimS (rim strength, 1) and uRimE (how near the edge the rim starts, .71).
// Her ink comes from the finishing pass wherever there is a real step in depth; the lines depth
// cannot find (pocket, folds, seams, soles, fingers, hair, face) are strokes: thin tubes that keep
// about the pen's width on screen (uLineW, a share of the frame height) and never grow fatter than
// their own size, so they thin out when she is far away.
const {sin,cos,abs,PI,min,max,sqrt,pow,acos,sign,floor,tanh,hypot,exp,round}=Math, TAU=2*PI;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const cl=(x,a=0,b=1)=>min(b,max(a,x)), mx=(a,b,k)=>a+(b-a)*k, fract=x=>x-floor(x);
const ss=(a,b,x)=>{const t=cl((x-a)/(b-a)); return t*t*(3-2*t);};
const tent=x=>max(0,1-abs(x)), bell=x=>exp(-x*x);
const hash=n=>fract(sin(n*127.1+3.7)*43758.5453);
// A rounded-square outline: n=2 is an ellipse, higher is boxier.
const se=(an,n)=>{const c=cos(an),s=sin(an),e=2/n; return [sign(c)*pow(abs(c),e),sign(s)*pow(abs(s),e)];};
// A smooth line through rows [t, a, b, …]; returns t => [a, b, …].
function curve(k) {
  const n=k.length, m=k.map((r,i)=>r.map((_,c)=>{const a=k[max(i-1,0)], b=k[min(i+1,n-1)]; return c?(b[c]-a[c])/((b[0]-a[0])||1):0;}));
  return t=>{
    let i=0; while(i<n-2&&t>k[i+1][0]) i++;
    const a=k[i], b=k[i+1], h=b[0]-a[0], x=cl((t-a[0])/h), x2=x*x, x3=x2*x, out=[];
    for(let c=1;c<a.length;c++) out.push((2*x3-3*x2+1)*a[c]+(x3-2*x2+x)*h*m[i][c]+(3*x2-2*x3)*b[c]+(x3-x2)*h*m[i+1][c]);
    return out;
  };
}
// A smooth surface from a function f(u,v) => [x,y,z]: u goes round (or across with wrap:false),
// v goes along. Normals are shared, so the cel tones cut clean. w(p,u,v) gives each vertex its
// bend weight (see bendy). Ends that close to a point get one normal.
function surf(nu,nv,f,{wrap=true,loop=false,w}={}) {
  const cols=wrap?nu:nu+1, n=cols*(nv+1), pos=new Float32Array(n*3), wt=new Float32Array(n), idx=[];
  for(let j=0,k=0;j<=nv;j++) for(let i=0;i<cols;i++,k++){ const u=i/nu, v=j/nv, p=f(u,v); pos[k*3]=p[0]; pos[k*3+1]=p[1]; pos[k*3+2]=p[2]; wt[k]=w?w(p,u,v):0; }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*cols+i, b=j*cols+(wrap?(i+1)%nu:i+1), c=a+cols, d=b+cols; idx.push(a,c,b,b,c,d); }
  let cx=0,cy=0,cz=0,out=0; for(let k=0;k<n;k++){cx+=pos[k*3];cy+=pos[k*3+1];cz+=pos[k*3+2];} cx/=n;cy/=n;cz/=n;
  const P=i=>[pos[i*3]-cx,pos[i*3+1]-cy,pos[i*3+2]-cz];
  for(let k=0;k<idx.length;k+=3){ // which way do the triangles face?
    const a=P(idx[k]),b=P(idx[k+1]),c=P(idx[k+2]), ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    out+=(a[0]+b[0]+c[0])*(uy*vz-uz*vy)+(a[1]+b[1]+c[1])*(uz*vx-ux*vz)+(a[2]+b[2]+c[2])*(ux*vy-uy*vx);
  }
  if(out<0) for(let k=0;k<idx.length;k+=3){ const s=idx[k+1]; idx[k+1]=idx[k+2]; idx[k+2]=s; }
  const g=new T.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setAttribute('aW',new T.BufferAttribute(wt,1));
  g.computeVertexNormals();
  const N=g.attributes.normal.array, same=(a,b)=>abs(pos[a*3]-pos[b*3])+abs(pos[a*3+1]-pos[b*3+1])+abs(pos[a*3+2]-pos[b*3+2])<1e-6;
  const weld=ks=>{ let x=0,y=0,z=0; for(const k of ks){x+=N[k*3];y+=N[k*3+1];z+=N[k*3+2];} const l=hypot(x,y,z)||1; for(const k of ks){N[k*3]=x/l;N[k*3+1]=y/l;N[k*3+2]=z/l;} };
  for(const j of [0,nv]){ const r=Array.from({length:cols},(_,i)=>j*cols+i); if(r.every(k=>same(k,r[0]))) weld(r); }
  if(loop) for(let i=0;i<cols;i++) weld([i,nv*cols+i]);
  return g;
}
// A tube along c(v), r(v) => [half-width, half-thickness]; `ref` is the way its thin side faces.
function tube(c,r,ref,nu,nv,opt) {
  const P=v=>V(...c(v)), R=ref.isVector3?()=>ref:ref, side=V(), up=V();
  return surf(nu,nv,(u,v)=>{
    const p=P(v), tan=P(min(1,v+.004)).sub(P(max(0,v-.004))).normalize(), [a,b]=r(v), an=u*TAU;
    side.crossVectors(tan,R(v)).normalize(); up.crossVectors(side,tan);
    return [p.x+side.x*a*cos(an)+up.x*b*sin(an), p.y+side.y*a*cos(an)+up.y*b*sin(an), p.z+side.z*a*cos(an)+up.z*b*sin(an)];
  },opt);
}
// A drawn line along c(v), for the line material: every vertex sits ON the line and carries, as its
// "normal", the way out to its place on a thin tube, `cap` at the fattest and tapering to the ends.
// The material pushes it out by the pen's width on screen, or by that length if that is less.
function stroke(c,cap=.003,n=16,{w,loop=false,taper=.5}={}) {
  const m=5, rows=n+1, pos=new Float32Array(rows*m*3), nor=new Float32Array(rows*m*3), wt=new Float32Array(rows*m), idx=[];
  const P=v=>V(...c(v)), ref=V(.37,.53,.76), ref2=V(.81,-.2,.55), side=V(), up=V();
  for(let j=0,k=0;j<rows;j++){
    const v=j/n, p=P(v), tan=(loop?P(v+.004).sub(P(v-.004)):P(min(1,v+.004)).sub(P(max(0,v-.004)))).normalize();
    side.crossVectors(tan,abs(tan.dot(ref))>.94?ref2:ref).normalize(); up.crossVectors(side,tan);
    const r=cap*(loop?1:pow(sin(PI*cl(v,.02,.98)),taper)), wv=w?w([p.x,p.y,p.z],0,v):0;
    for(let i=0;i<m;i++,k++){ const an=i/m*TAU, ca=cos(an)*r, sa=sin(an)*r;
      pos[k*3]=p.x; pos[k*3+1]=p.y; pos[k*3+2]=p.z; wt[k]=wv;
      nor[k*3]=side.x*ca+up.x*sa; nor[k*3+1]=side.y*ca+up.y*sa; nor[k*3+2]=side.z*ca+up.z*sa; }
  }
  for(let j=0;j<n;j++) for(let i=0;i<m;i++){ const a=j*m+i, b=j*m+(i+1)%m, c2=a+m, d=b+m; idx.push(a,c2,b,b,c2,d); }
  const g=new T.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position',new T.BufferAttribute(pos,3)); g.setAttribute('normal',new T.BufferAttribute(nor,3)); g.setAttribute('aW',new T.BufferAttribute(wt,1));
  return g;
}
const ring=(c,cap,n,opt)=>stroke(c,cap,n,{...opt,loop:true});
function merge(gs) {
  let n=0; const idx=[]; for(const g of gs){ const ix=g.index.array; for(let k=0;k<ix.length;k++) idx.push(ix[k]+n); n+=g.attributes.position.count; }
  const out=new T.BufferGeometry(); out.setIndex(idx);
  for(const [name,size] of [['position',3],['normal',3],['aW',1]]){
    const a=new Float32Array(n*size); let o=0; for(const g of gs){ a.set(g.attributes[name].array,o); o+=g.attributes[name].array.length; }
    out.setAttribute(name,new T.BufferAttribute(a,size));
  }
  return out;
}
// A copy of a material whose mesh can bend: each vertex turns about a pivot by the angle
// times its aW weight, so a knee, an elbow, a lock of hair or a hem curves instead of hinging.
// It shares every uniform with the material it came from (and its bend with `share`).
function bendy(base,share) {
  const parts=(base.vertexShader||'').split(/void\s+main\s*\(\s*\)\s*\{/);
  if(parts.length!==2) return base;
  const vs=parts[0]+`attribute float aW; uniform vec4 uBA; uniform vec3 uBP, uBT;
vec3 bRot(vec3 v,float a){float c=cos(a),s=sin(a);return v*c+cross(uBA.xyz,v)*s+uBA.xyz*dot(uBA.xyz,v)*(1.-c);}
void main(){ float bA=uBA.w*aW; vec3 bP=uBP+bRot(position-uBP,bA)+uBT*aW, bN=bRot(normal,bA);`
    +parts[1].replace(/\bposition\b/g,'bP').replace(/\bnormal\b/g,'bN');
  const b=share?share.uniforms:{uBA:{value:new T.Vector4(1,0,0,0)},uBP:{value:V()},uBT:{value:V()}};
  const m=new T.ShaderMaterial({vertexShader:vs,fragmentShader:base.fragmentShader,side:base.side,transparent:base.transparent,
    defines:{...base.defines},uniforms:{...base.uniforms,uBA:b.uBA,uBP:b.uBP,uBT:b.uBT}});
  m.polygonOffset=base.polygonOffset; m.polygonOffsetFactor=base.polygonOffsetFactor; m.polygonOffsetUnits=base.polygonOffsetUnits;
  return m;
}
const setBend=(mat,q,shift)=>{
  const u=mat.uniforms; if(!u.uBA) return;
  const w=cl(q.w,-1,1), s=sqrt(1-w*w); let an=2*acos(w); if(an>PI) an-=TAU;
  if(s<1e-5) u.uBA.value.set(1,0,0,0); else u.uBA.value.set(q.x/s,q.y/s,q.z/s,an);
  if(shift) u.uBT.value.copy(shift);
};
// Two bones reaching for a point: turns q so the first bone leans toward `pole`, returns how far
// the second folds. d runs from the joint to the target, in the parent's space.
const r1=V(), r2=V(), r3=V(), r4=V(), r5=V(), rm=new T.Matrix4();
const reach=(d,pole,l1,l2,sgn,q)=>{
  const len=cl(d.length(),abs(l1-l2)+.02,(l1+l2)*.9995), dir=r1.copy(d).normalize();
  const fold=PI-acos(cl((l1*l1+l2*l2-len*len)/(2*l1*l2),-1,1)), A=acos(cl((l1*l1+len*len-l2*l2)/(2*l1*len),-1,1));
  const f=r2.copy(pole).addScaledVector(dir,-pole.dot(dir)).normalize();
  const Y=r3.copy(dir).multiplyScalar(-cos(A)).addScaledVector(f,-sin(A));
  const Z=r4.copy(f).multiplyScalar(cos(A)).addScaledVector(dir,-sin(A)).multiplyScalar(-sgn);
  q.setFromRotationMatrix(rm.makeBasis(r5.crossVectors(Y,Z),Y,Z)); return fold;
};
const lerp=(a,b,k)=>typeof a==='number'?a+(b-a)*k:Array.isArray(a)?a.map((x,i)=>lerp(x,b[i],k)):Object.fromEntries(Object.keys(a).map(key=>[key,lerp(a[key],b[key],k)]));

// Two flat tones and a hard rim. Takes the uniforms of a toon material, plus uShade, uLit, uTerm.
const CEL=`
uniform vec3 uColor, uEmit, uKeyDir, uKey, uAmb, uRim, uHaze, uShade;
uniform vec4 uP[3]; uniform vec3 uPc[3];
uniform float uHazeK, uRimK, uRimS, uRimE, uOpacity, uLit, uTerm;
varying vec3 vN, vW, vV;
float hard(float e,float v){ float w=fwidth(v)*.75+1e-4; return smoothstep(e-w,e+w,v); }
void main(){
  vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.);
  const vec3 Y=vec3(.3,.55,.15);
  vec3 L=uKeyDir*dot(uKey,Y), pc=vec3(0.);
  for(int i=0;i<3;i++){                       // every lamp pulls the one terminator its way and adds a flat step of light
    vec3 d=uP[i].xyz-vW; float dist=length(d), f=1.-smoothstep(0.,uP[i].w,dist); f*=f*1.25;
    L+=d/max(dist,1e-4)*dot(uPc[i],Y)*f;
    pc+=uPc[i]*(hard(.04,f)*.55+hard(.48,f)*.45);
  }
  float lit=hard(uTerm,dot(N,normalize(L+vec3(1e-5,3e-5,0.))))*uLit;
  vec3 c=uColor*mix(uShade*(uAmb+.6*uKey+.15*pc),uAmb+uKey+pc,lit);
  vec3 Nv=normalize(mat3(viewMatrix)*N);
  vec2 rd=normalize(vec2(0.,.8)-(mat3(viewMatrix)*uKeyDir).xy);
  c+=uRim*uRimK*uRimS*hard(uRimE,1.-abs(dot(Nv,normalize(vV))))*hard(-.45,dot(normalize(Nv.xy+1e-5),rd));
  c+=uEmit;
  c=mix(uHaze,c,exp(-uHazeK*length(vV)));
  gl_FragColor=vec4(c,uOpacity);
}`;
const LINE_VS=`
uniform float uLineW; varying vec3 vV;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  vec3 o=mat3(modelMatrix)*normal;
  float l=length(o), pen=uLineW*length(cameraPosition-w.xyz)*2./projectionMatrix[1][1];
  w.xyz+=o/max(l,1e-7)*min(l,pen);
  vec4 mv=viewMatrix*w; vV=-mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;
const LINE_FS=`
uniform vec3 uColor, uEmit, uHaze; uniform float uHazeK, uOpacity; varying vec3 vV;
void main(){ gl_FragColor=vec4(mix(uHaze,uColor+uEmit,exp(-uHazeK*length(vV))),uOpacity); }`;

// ---- Her measurements (root space, standing) ----
const HIP=.905, HIPX=.072, KNEE=.485, ANK=.075, L1=.42, L2=.41, WAIST=[0,1.02,.008];
const SHX=.146, SHY=1.245, UP=.25, FORE=.215, ARM=UP+FORE;           // shoulder, upper arm and forearm lengths
const HEAD=1.476;                                                    // the middle of her head
// Poses are plain numbers so they can be mixed. p pelvis offset · pr pelvis turn (x back, y, z) ·
// fL fR ankle x,y,z, foot pitch (+ toes up), yaw · sp spine · hd head pitch,yaw,roll ·
// aL aR arm: swing forward, twist inward, lift sideways, elbow, forearm turn, fist, wrist ·
// hair sideways, streaming, twist · hood lift, sideways · hem swing x,y,z.
const stand=t=>{ const w=sin(t*.7); return { // weight on her right leg, the left knee easy, shoulders tipped the other way
  p:[.022+.01*w,-.006,0], pr:[0,.05,.034+.012*w], fL:[-.082,ANK,-.03,0,.3], fR:[.054,ANK,.012,0,-.1],
  sp:[.015,-.05,-.044-.01*w], hd:[0,0,.03+.004*w], aL:[.1,.1,.12,.3,.2,.25,.1], aR:[0,.1,.09,.16,.15,.25,.1],
  hair:[.02*sin(t*1.3)+.012*sin(t*2.9+1),0,0], hood:[0,0], hem:[0,0,.01*w],
};};
// One leg's ankle through a sprint stride: phase, forward of the hip, height, foot pitch.
// 0 strike · .3 toe-off · .5 heel up behind · .72 knee drive · .84 reach.
const stride=(()=>{
  const k=[[0,.18,.08,.2],[.05,.094,.075,0],[.15,-.08,.075,0],[.24,-.236,.095,-.4],[.30,-.34,.16,-1.0],[.38,-.44,.36,-1.4],
    [.5,-.30,.55,-1.25],[.61,-.02,.49,-.75],[.72,.22,.35,-.3],[.84,.36,.23,.1],[.94,.29,.125,.25]];
  const c=curve([...k.slice(-2).map(r=>[r[0]-1,...r.slice(1)]),...k,...k.slice(0,2).map(r=>[r[0]+1,...r.slice(1)])]);
  return p=>c(fract(p));
})();
const sprint=p=>{
  const c=x=>cos(TAU*(p-x)), R=stride(p), L=stride(p+.5), yaw=.16*c(.92), H=.868+.038*cos(2*TAU*(p-.40));
  const arm=x=>[-.12+.95*c(x),.28+.16*c(x),.2-.14*c(x),1.62+.32*c(x),.5,.85,0];
  return {
    p:[.02*c(.15),H-HIP,0], pr:[-.09,yaw,.06*c(.15)], fL:[-.046,L[1],-L[0],L[2],.05], fR:[.046,R[1],-R[0],R[2],-.05],
    sp:[-.27,-2.1*yaw,-.07*c(.15)], hd:[.25,.95*yaw,.03*c(.15)], aL:arm(.84), aR:arm(.34),
    hair:[.16*c(.3),.62+.2*cos(2*TAU*(p-.5)),0], hood:[.55+.3*cos(2*TAU*(p-.56)),.18*c(.4)], hem:[.1+.07*cos(2*TAU*(p-.5)),-.9*yaw,.05*c(.3)],
  };
};
const braced={ // stopped dead: wide stance, weight back, arms thrown out a little
  p:[.0,-.075,-.02], pr:[.07,-.12,0], fL:[-.1,ANK,-.25,0,.2], fR:[.11,ANK,.21,0,-.55],
  sp:[.11,.1,0], hd:[-.06,0,0], aL:[.1,0,.5,.55,.3,.2,-.2], aR:[-.25,0,.55,.65,.3,.2,-.2],
  hair:[0,0,0], hood:[0,0], hem:[0,0,0],
};
const stumbling=(k,t)=>{
  const K=[stand(t),
    {p:[.0,-.01,.1], pr:[.2,.05,-.03], fL:[-.07,ANK,.006,.3,.16], fR:[.085,.19,.2,-.5,-.3], sp:[.3,.1,.04], hd:[-.3,0,.05],
      aL:[-.35,0,1.25,.95,.3,.0,-.3], aR:[.35,.1,1.35,.6,.3,.0,-.3], hair:[0,-.6,0], hood:[-.1,0], hem:[-.12,0,0]},
    {p:[.02,-.07,.26], pr:[.1,.12,.02], fL:[-.07,.085,.03,.4,.16], fR:[.11,ANK,.43,0,-.4], sp:[.14,.12,-.03], hd:[-.12,0,0],
      aL:[.45,.1,1.3,.5,.2,.05,-.2], aR:[-.25,0,1.1,.95,.2,.05,-.3], hair:[0,-.35,0], hood:[-.05,0], hem:[-.08,0,0]},
    {p:[.0,-.105,.36], pr:[-.04,.06,0], fL:[-.09,ANK,.21,0,.25], fR:[.11,ANK,.43,0,-.4], sp:[-.12,.05,0], hd:[.1,0,0],
      aL:[.1,0,.6,.6,.3,.2,-.2], aR:[-.1,0,.65,.6,.3,.2,-.2], hair:[0,.15,0], hood:[.1,0], hem:[.05,0,0]}];
  const x=cl(k)*3.3333; return x<1?lerp(K[0],K[1],ss(0,1,x)):x<2?lerp(K[1],K[2],ss(0,1,x-1)):lerp(K[2],K[3],ss(0,1,min(1,(x-2)/1.3333)));
};

export function girl(rig) {
  const decal=mat=>{mat.polygonOffset=true; mat.polygonOffsetFactor=-2; mat.polygonOffsetUnits=-2; return mat;};
  const lin=h=>new T.Color(h).convertSRGBToLinear();
  // A cel material: its colour, the colour of its shadow (kept as a tint of the first), and the usual toon options.
  const cel=(hex,shade,o={})=>{
    const mat=rig.toon(hex,o), b=lin(hex), s=lin(shade??hex);
    mat.fragmentShader=CEL;
    Object.assign(mat.uniforms,{uShade:{value:new T.Color(s.r/max(b.r,1e-3),s.g/max(b.g,1e-3),s.b/max(b.b,1e-3))},uLit:{value:1},uTerm:{value:o.term??.08},uRimS:{value:1},uRimE:{value:o.rimEdge??.71}});
    return mat;
  };
  // The same material, always in its shadow tone: for the shadows that are drawn on.
  const shaded=mat=>new T.ShaderMaterial({vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader,side:mat.side,uniforms:{...mat.uniforms,uLit:{value:0}}});
  const pen=(hex,k=1)=>{ const mat=rig.toon(hex); mat.vertexShader=LINE_VS; mat.fragmentShader=LINE_FS; mat.side=T.DoubleSide; mat.uniforms.uLineW={value:.00085*k}; return mat; };
  const m={
    skin:cel(pal.skin,0xeaa6b2,{rim:.2,emit:pal.skinShade,emitK:.22}), hair:cel(0x257c90,0x16326e,{rim:.3,rimEdge:.84,side:T.DoubleSide,emit:pal.hair,emitK:.5}),
    hoodie:cel(pal.hoodie,0xe6924a,{rim:.22,emit:pal.hoodieShade,emitK:.16}),
    shorts:cel(0x2d2858,0x15102e,{rim:.3}), shoe:cel(pal.paper,0xcbbcee,{rim:.15}),
    shine:decal(cel(0x4fc3d0,0x2f86b8,{side:T.DoubleSide,emit:pal.hairLight,emitK:.12})), sock:cel(0xfaf6ff,0xcfc4f2,{rim:.15}),
    sole:cel(0x2fb6c6,0x2468b0), midsole:cel(0xe4dcf6,0xb2a4e2), cord:cel(0xe9d9b4,0xb88a9c), mouth:decal(cel(0x6e2440,0x6e2440)),
    blush:decal(cel(0xff6f8a,0xff6f8a,{opacity:.4})),
    line:pen(0x1c0c2c), skinLine:pen(0x7a3050,.85), brow:pen(0x1c0c2c,1.5),
  };
  m.seam=m.lace=m.line; m.nose=m.skinLine;       // the names these went by before
  m.blush.depthWrite=false;
  const sh={skin:shaded(m.skin), skinOn:decal(shaded(m.skin))};
  // Her face takes the light more readily than the rest of her, so it stays one clean tone until the light is well round the side.
  const faceM=new T.ShaderMaterial({vertexShader:m.skin.vertexShader,fragmentShader:CEL,uniforms:{...m.skin.uniforms,uTerm:{value:-.28},uRimS:{value:.3}}});
  const root=new T.Group();
  // A joint at a place given in standing root space; meshes are modelled in that same space.
  const node=(parent,x,y,z)=>{ const g=new T.Group(); g.abs=V(x,y,z); g.position.copy(g.abs).sub(parent.abs||V()); g.rest=g.position.clone(); parent.add(g); return g; };
  const put=(parent,geo,mat)=>{ const a=parent.abs||V(); geo.translate(-a.x,-a.y,-a.z); const me=new T.Mesh(geo,mat); parent.add(me); return me; };
  const pivot=(mat,x,y,z,parent)=>{ mat.uniforms.uBP?.value.set(x,y,z).sub(parent.abs||V()); return mat; };
  const body=node(root,0,HIP,0), torso=node(body,...WAIST), coat=node(body,...WAIST);

  // ---- Legs: one skin from hip to ankle, slim, bending at the knee ----
  const legK=curve([[.04,.023,.0265,.004],[.085,.0228,.026,.004],[.15,.0265,.03,.007],[.25,.039,.044,.014],[.33,.045,.05,.015],[.41,.0405,.0445,.004],
    [KNEE,.0395,.043,-.004],[.53,.0415,.045,-.003],[.61,.05,.054,.001],[.73,.0605,.0665,.004],[.84,.0675,.0745,.004],[.95,.0675,.0735,0]]);
  const shoeW=curve([[0,.002],[.025,.029],[.12,.036],[.45,.042],[.72,.045],[.88,.039],[.96,.025],[1,.002]]);
  const shoeH=curve([[0,.004],[.03,.066],[.12,.084],[.26,.087],[.36,.074],[.52,.052],[.76,.039],[.92,.031],[1,.004]]);
  const legs=[-1,1].map(s=>{
    const hip=node(body,s*HIPX,HIP,0), shin=node(hip,s*.067,KNEE,0), foot=node(shin,s*.062,ANK,.006);
    const lx=y=>s*mx(.062,HIPX,cl((y-ANK)/(HIP-ANK))), skin=pivot(bendy(m.skin),s*.067,KNEE,0,hip), kneeW=p=>ss(KNEE+.05,KNEE-.05,p[1]);
    const onLeg=(a,y,e=0)=>{const [rx,rz,zc]=legK(y); return [lx(y)+(rx+e)*cos(a),y,zc+(rz+e)*sin(a)];};
    const edge=a=>.738+.013*cos(a+s*.8);                  // where the shadow her shorts throw ends on the thigh
    put(hip,surf(20,6,(u,v)=>onLeg(u*TAU,mx(.95,edge(u*TAU),v)),{w:kneeW}),bendy(sh.skin,skin));
    put(hip,surf(20,44,(u,v)=>onLeg(u*TAU,mx(edge(u*TAU),.05,v)),{w:kneeW}),skin);
    // Drawn on the knee: the two cords behind it, the curve under the cap in front.
    put(hip,merge([...[-1,1].map(k=>stroke(v=>onLeg(PI/2+k*.55,mx(KNEE+.036,KNEE-.034,v)),.0015,8,{w:kneeW})),
      stroke(v=>onLeg(-PI/2+mx(-.6,.6,v),KNEE-.016-.012*(1-pow(2*v-1,2))),.0015,10,{w:kneeW}),
      stroke(v=>onLeg(-PI/2-s*.75,mx(KNEE+.04,KNEE+.012,v)),.0013,6,{w:kneeW})]),bendy(m.skinLine,skin));
    // The leg of her shorts rides on the thigh, loose at the hem.
    const cuff=[[.93,.002],[.89,.008],[.84,.013],[.80,.018],[.766,.023],[.755,.022],[.753,.012],[.758,.004]];
    put(hip,surf(24,cuff.length-1,(u,v)=>{const [y,e]=cuff[round(v*(cuff.length-1))]; return onLeg(u*TAU,y,e);}),m.shorts);
    put(hip,merge([ring(v=>onLeg(v*TAU,.755,.0228),.0022,24),stroke(v=>onLeg(s>0?.15:PI-.15,mx(.9,.757,v),.019+.004*v),.0018,8)]),m.line);
    const sock=[[.158,-.002],[.159,.006],[.154,.0085],[.147,.008],[.14,.0055],[.09,.005],[.05,.005]];
    put(shin,surf(18,sock.length-1,(u,v)=>{const [y,e]=sock[round(v*(sock.length-1))]; return onLeg(u*TAU,y,e);}),m.sock);
    put(shin,ring(v=>onLeg(v*TAU,.1395,.0062),.0015,18),m.line);
    // Trainer: a boxy heel, a low rounded toe that turns up a little, a thick sole in two colours, a tab on the heel.
    const fx=s*.062, lift=z=>.012*ss(-.085,-.165,z), shoeY=v=>.02+lift(shoeZ(v)), shoeZ=v=>mx(.08,-.156,v);
    const upper=(u,v,e=0)=>{const w=max(.001,shoeW(v)[0])+e,h=max(.002,shoeH(v)[0])+e,[c,sn]=se(u*TAU,mx(3.1,2.3,ss(.1,.5,v))); return [fx+w*c,shoeY(v)+h*(sn*.5+.5),shoeZ(v)];};
    put(foot,surf(24,30,(u,v)=>upper(u,v)),m.shoe);
    put(foot,tube(v=>[fx,mx(.088,.131,v),mx(-.02,-.004,v)],v=>[.019*(1-.25*v),.0055],V(0,0,1),8,4),m.shoe);   // the tongue
    const outline=(u,k)=>{const [c,sn]=se(u*TAU,2.8), z=-.039+.124*c*k; return [fx+.05*sn*k*mx(.84,1,ss(.07,-.05,z)),z];};
    const slab=(rows,mat)=>put(foot,surf(28,rows.length-1,(u,v)=>{const [k,y]=rows[round(v*(rows.length-1))],[x,z]=outline(u,k); return [x,y+lift(z),z];}),mat);
    slab([[0,0],[.95,0],[1,.004],[1,.0105],[0,.0105]],m.sole);
    slab([[0,.009],[1.0,.009],[1.02,.017],[1.012,.027],[.965,.0325],[0,.0325]],m.midsole);
    put(foot,tube(v=>[fx,mx(.036,.112,v),.0815-.004*v],v=>{const k=.0075*pow(sin(PI*cl(v,.04,.96)),.4); return [k,k*.6];},V(0,0,1),6,6),m.sole);
    put(foot,merge([ring(v=>{const [x,z]=outline(v,.99); return [x,.0325+lift(z),z];},.0022,28),                    // where the upper meets the sole
      stroke(v=>upper(mx(.03,.47,v),.8-.035*sin(PI*v),.0008),.002,12),                                             // the toe cap
      ring(v=>[fx+.031*cos(v*TAU),.109+.004*sin(v*TAU),.016+.039*sin(v*TAU)],.0018,18),                            // the collar
      stroke(v=>upper(.25+.19*(v-.5)*(v<.5?1.25:1),mx(.36,.66,abs(2*v-1)),.0008),.0015,12),                        // the edge the laces run along
      ...[.43,.5,.57].map(k=>stroke(v=>upper(mx(.19,.31,v),k,.0012),.0013,5))]),m.line);
    return {hip,shin,foot,skin,s};
  });
  const pelvisK=curve([[.81,.001,.001],[.823,.094,.066],[.858,.128,.086],[.908,.132,.09],[.968,.122,.086],[1.013,.1,.078],[1.028,.001,.001]]);
  put(body,surf(28,16,(u,v)=>{const y=mx(.81,1.028,v),[rx,rz]=pelvisK(y),[c,sn]=se(u*TAU,2.3); return [max(rx,.001)*c,y,.004+max(rz,.001)*sn];}),m.shorts);

  // ---- Hoodie: one loose skin from the ribbed hem to the collar, bending at the waist ----
  const coatK=curve([[.800,.146,.098,.004,2.3],[.806,.157,.105,.004,2.3],[.846,.159,.106,.004,2.3],[.857,.176,.119,.004,2.4],[.888,.186,.127,.004,2.5],
    [.95,.181,.122,.006,2.5],[1.06,.171,.112,.008,2.5],[1.15,.172,.107,.008,2.4],[1.215,.176,.101,.008,2.3],
    [1.25,.168,.094,.008,2.15],[1.275,.146,.084,.008,2.05],[1.295,.115,.073,.009,2],[1.315,.084,.062,.01,2],[1.335,.06,.053,.012,2]]);
  // Folds: creases pressed into the cloth, sharp at the bottom so the terminator breaks on them.
  // [angle, y] to [angle, y] round the body (angle 0 = her right, π/2 = her back), width, depth.
  const CR=[[PI/2-.95,1.195,PI/2-1.32,1.10,.03,-.0045],[PI/2+.9,1.205,PI/2+1.24,1.125,.03,-.0045],
    [PI/2-1.0,.868,PI/2-.5,.955,.026,-.006],[PI/2+1.05,.872,PI/2+.6,.945,.026,-.006],[PI/2-.22,.864,PI/2+.2,.93,.022,-.005],
    [PI/2+.12,1.002,PI/2+.85,.975,.02,-.005],
    [-PI/2+1.2,1.2,-PI/2+.62,1.08,.03,-.007],[-PI/2-1.2,1.2,-PI/2-.62,1.08,.03,-.007],
    [-PI/2+1.1,.868,-PI/2+.66,.945,.024,-.006],[-PI/2-1.05,.872,-PI/2-.6,.95,.024,-.006],
    [-.3,1.035,.22,.985,.024,-.009],[PI+.28,1.05,PI-.22,.995,.024,-.009]];          // the last two cross her sides and notch her outline
  const foldAt=(an,y)=>{ let d=0;
    for(const [a0,y0,a1,y1,wd,dp] of CR){ const da=an-a0, px=(da-TAU*round(da/TAU))*.15, py=y-y0, sx=(a1-a0)*.15, sy=y1-y0, t=cl((px*sx+py*sy)/(sx*sx+sy*sy)), dist=hypot(px-sx*t,py-sy*t);
      if(dist<wd) d+=dp*(1-dist/wd)*pow(sin(PI*t),.5); }
    return d; };
  const coatP=(an,y,inf=0)=>{
    const [rx,rz,zc,n]=coatK(y),[c,sn]=se(an,n), f=foldAt(an,y)+inf;
    const bust=sn<0?.013*bell((y-1.158)/.07)*sn*sn:0;
    return [(rx+f)*c,y,zc+(rz+f+bust)*sn];
  };
  const coatFront=(x,y,off=.0008)=>{const [rx,rz,zc,n]=coatK(y); return zc-rz*pow(max(0,1-pow(abs(x/rx),n)),1/n)-off;};
  const coatBack=y=>{const [,rz,zc]=coatK(y); return zc+rz;};
  const waistW=p=>ss(.9,1.14,p[1]);
  const coatM=bendy(m.hoodie), coatLine=bendy(m.line,coatM);
  put(coat,surf(128,64,(u,v)=>coatP(u*TAU,mx(.8,1.335,v)),{w:waistW}),coatM);
  // The pouch pocket, drawn on: top edge, the two slanted openings, the sides.
  const onFront=pts=>{const c=curve(pts.map((p,i)=>[i/(pts.length-1),...p])); return v=>{const [x,y]=c(v); return [x,y,coatFront(x,y)];};};
  put(coat,merge([
    ...CR.map(([a0,y0,a1,y1],i)=>stroke(v=>coatP(mx(a0,a1,v),mx(y0,y1,v),.0006),i<2||i==6||i==7?.0026:.0021,12,{w:waistW,taper:.8})),      // a line in every fold
    ring(v=>coatP(v*TAU,.849,.0012),.0024,64), ring(v=>coatP(v*TAU,.8015,.001),.002,48),                                               // the ribbed band
    stroke(onFront([[-.07,1.022],[0,1.027],[.07,1.022]]),.0024,14,{w:waistW}),
    ...[-1,1].flatMap(s=>[stroke(onFront([[s*.07,1.022],[s*.087,.985],[s*.113,.93],[s*.127,.9]]),.003,14,{w:waistW}),
      stroke(onFront([[s*.127,.905],[s*.13,.885],[s*.128,.866]]),.0022,8,{w:waistW})])]),coatLine);

  // ---- Arms: sleeve from the dropped shoulder to the ribbed cuff, bunched above it, bending at the elbow ----
  const sleeveK=curve([[-ARM+.004,.001],[-ARM+.0065,.0225],[-ARM+.012,.0262],[-ARM+.042,.0268],[-ARM+.048,.039],[-ARM+.062,.0475],[-ARM+.09,.0505],
    [-ARM+.125,.047],[-UP-.03,.0455],[-UP,.046],[-.19,.0485],[-.12,.0525],[-.05,.0565],[0,.0575],[.03,.05],[.046,.031],[.054,.001]]);
  const arms=[-1,1].map(s=>{
    const arm=node(torso,s*SHX,SHY,.005), fore=node(arm,s*SHX,SHY-UP,.005), hand=node(fore,s*SHX,SHY-UP-FORE,.005);
    const mat=pivot(bendy(m.hoodie),s*SHX,SHY-UP,.005,arm), back=PI/2-s*PI/4, elbowW=p=>ss(SHY-UP+.045,SHY-UP-.045,p[1]);
    // Round the arm a is 0 toward her right and π/2 behind her; the cloth bags on the outside and back.
    const sleeveR=(a,y)=>{
      const up=y+ARM, bias=.6+.4*cos(a-back); let r=sleeveK(y)[0];
      if(up>.047){ r+=bias*(.0055*bell((up-.08)/.013)+.0045*bell((up-.122)/.013))-.0032*bell((up-.1)/.007);
        r+=.005*bell((y+UP)/.035)*max(0,cos(a-back+s*.5))-.0035*(tent((y+UP-.014)/.011)+tent((y+UP+.012)/.011))*pow(max(0,cos(a+PI/2)),2); }
      return max(.001,r);
    };
    const onSleeve=(a,y,e=0)=>{const r=sleeveR(a,y)+e; return [s*SHX+r*cos(a),SHY+y,.005+r*.96*sin(a)];};
    put(arm,surf(48,64,(u,v)=>onSleeve(u*TAU,mx(.054,-ARM+.004,v)),{w:elbowW}),mat);
    put(arm,merge([ring(v=>onSleeve(v*TAU,-ARM+.0445,.0006),.0022,24,{w:elbowW}),                                   // the cuff
      stroke(v=>onSleeve(back+mx(-1.9,1.7,v),-ARM+.1+.004*sin(v*7),.0004),.0022,16,{w:elbowW,taper:.8}),            // the folds of the bunched cloth
      stroke(v=>onSleeve(back+PI+mx(-1.2,.9,v),-ARM+.14-.012*v,.0004),.002,12,{w:elbowW,taper:.8}),
      stroke(v=>onSleeve(-PI/2+mx(-.9,.9,v),-UP+.014-.006*(1-pow(2*v-1,2)),.0004),.0022,12,{w:elbowW,taper:.8}),    // the crook of the elbow
      stroke(v=>onSleeve(-PI/2+s*.2+mx(-.6,.7,v),-UP-.012+.005*(1-pow(2*v-1,2)),.0004),.0018,10,{w:elbowW,taper:.8}),
      stroke(v=>onSleeve(back+.3*s+.15*v,mx(-.06,-.2,v),.0004),.002,10,{w:elbowW,taper:.9})]),bendy(m.line,mat));
    // The dropped shoulder seam, a ring round the top of the sleeve.
    put(arm,ring(v=>onSleeve(v*TAU,-.078+.014*cos(v*TAU)*s,.0006),.0022,28),m.line);
    // Hand, modelled hanging: fingers down, palm toward her thigh, thumb forward. A slim wrist shows below the cuff.
    const add=(geo,mat)=>{const me=new T.Mesh(geo,mat); hand.add(me); return me;};
    const palmK=curve([[-.094,.001,.001],[-.089,.0085,.027],[-.072,.0112,.0318],[-.046,.012,.031],[-.024,.0105,.0235],[-.008,.0092,.017],[.03,.0092,.0165]]);
    add(surf(16,14,(u,v)=>{const y=mx(.03,-.094,v),[tx,wz]=palmK(y),[c,sn]=se(u*TAU,2.6); return [max(tx,.0008)*c,y,-.002+max(wz,.0008)*sn];}),m.skin);
    const fz=[-.0232,-.0078,.0076,.0226], fl=[.057,.066,.061,.047], fr=[.0076,.0079,.0076,.0068], KN=-.084;
    const tip=(v,r)=>{const k=max(.0003,r*(1-.26*v)*sqrt(max(0,1-pow(max(0,(v-.84)/.16),2)))); return [k,k*.9];};
    const fingers=pivot(bendy(m.skin),0,KN,0,{}), thumb=pivot(bendy(m.skin),-s*.003,-.03,-.027,{});
    add(merge(fz.map((z,i)=>tube(v=>[0,KN-fl[i]*v,z],v=>tip(v,fr[i]),V(1,0,0),8,12,{w:(p,u,v)=>pow(v,.85)}))),fingers);
    add(tube(v=>[-s*(.003+.014*v),-.03-.05*v,-.027-.03*v],v=>tip(v,.0095),V(1,0,0),8,10,{w:(p,u,v)=>v}),thumb);
    // The lines between her fingers, on both faces of the hand, and the wrist.
    add(merge([0,1,2].flatMap(i=>{const z=(fz[i]+fz[i+1])/2, len=min(fl[i],fl[i+1])*.86;
      return [-1,1].map(k=>stroke(v=>[k*.0062,KN+.014-(len+.014)*v,z],.0011,8,{w:p=>pow(cl((KN-p[1])/len),.85),taper:.35}));})),bendy(m.skinLine,fingers));
    return {arm,fore,hand,mat,fingers,thumb,s};
  });

  // ---- Hood, collar and cords ----
  const hoodM=pivot(bendy(m.hoodie),0,1.33,.1,torso), hoodLine=bendy(m.line,hoodM);
  const hoodY=v=>1.338-.285*v, hoodW=v=>.15*pow(max(0,1-pow(v,2.3)),.55)*mx(.76,1,ss(0,.32,v));
  const hoodD=v=>(.012+.034*ss(0,.3,v)*(1-.45*ss(.45,1,v)))*pow(max(0,1-pow(v,4)),.5);
  const hoodZ=v=>coatBack(hoodY(v))-.004+hoodD(v)*.72, hoodWt=(p,u,v)=>pow(v,1.2);
  put(torso,surf(40,28,(u,v)=>{const [c,sn]=se(u*TAU,2.4); return [hoodW(v)*c,hoodY(v),hoodZ(v)+hoodD(v)*sn];},{w:hoodWt}),hoodM);
  const hoodAt=(x,k,e=.0008)=>[x,hoodY(k),hoodZ(k)+hoodD(k)*pow(max(0,1-pow(abs(x/max(hoodW(k),1e-4)),2.4)),1/2.4)+e];
  put(torso,merge([stroke(v=>hoodAt(0,mx(.05,.985,v)),.0024,20,{w:(p,u,v)=>pow(mx(.05,.985,v),1.2),taper:.7}),                        // the seam down its middle
    stroke(v=>{const k=1-abs(2*v-1)*.93, x=sign(v-.5)*hoodW(k)*.985; return [x,hoodY(k),hoodZ(k)+.3*hoodD(k)];},.003,40,{w:(p,u,v)=>pow(1-abs(2*v-1)*.93,1.2),taper:.25}),   // its edge on her back
    ...[-1,1].map(s=>stroke(v=>{const k=mx(.1,s>0?.8:.7,v); return hoodAt(s*hoodW(k)*mx(.62,.3,v),k);},.002,16,{w:(p,u,v)=>pow(mx(.1,.75,v),1.2),taper:.8}))]),hoodLine);          // the roll of its rim
  // The shadow the hood throws on her back: a wider, lower copy of its outline, lying on the cloth.
  put(coat,surf(24,12,(u,v)=>{const k=mx(.12,1,v), y=hoodY(k)-.03*ss(.2,1,k), x=mx(-1,1,u)*(hoodW(k)+.014*sqrt(1-k*k*.6)), [rx,rz,zc,n]=coatK(y);
    return [x,y,zc+(rz+.002)*pow(max(0,1-pow(abs(x/rx),n)),1/n)];},{wrap:false,w:waistW}),bendy(shaded(m.hoodie),coatM));
  const collar=(a,e=0)=>{const r=.0235+.005*cos(a)+e; return [[.078*sin(a),1.311+.02*cos(a)-.016*pow(max(0,-cos(a)),3),.014+.072*cos(a)],r];};
  put(torso,tube(v=>collar(v*TAU)[0],v=>{const r=collar(v*TAU)[1]; return [r,r*.85];},V(0,1,0),14,48,{loop:true}),m.hoodie);
  put(torso,ring(v=>{const a=v*TAU,[p,r]=collar(a); return [p[0]+r*sin(a)*.98,p[1]-.012,p[2]+r*cos(a)*.98];},.002,40),m.line);
  const cords=[-1,1].map(s=>{
    const mat=pivot(bendy(m.cord),s*.02,1.264,-.07,torso);
    put(torso,tube(v=>{const y=mx(1.264,1.118+.012*s,v); return [s*(.02+.012*v),y,mx(-.07,coatFront(s*.032,y,.006),ss(0,.35,v))];},
      v=>{const r=v>.88?.0052:.0032, k=r*sqrt(max(0,1-pow(max(0,(v-.95)/.05),2))); return [max(k,.0003),max(k,.0003)];},V(0,0,1),6,18,{w:(p,u,v)=>v}),mat);
    return mat;
  });

  // ---- Neck and head ----
  const neck=node(torso,0,1.33,.012), skullBase=node(neck,0,1.41,.007), hc=node(skullBase,0,HEAD,-.002), head=new T.Object3D(); hc.add(head);
  const neckP=(a,y)=>{const v=cl((y-1.285)/.16), r=.0265+.014*pow(1-v,2.2); return [r*cos(a),y,mx(.014,.006,v)+r*sin(a)];}, chinShadow=a=>1.368+.02*sin(a);
  put(neck,surf(16,6,(u,v)=>neckP(u*TAU,mx(1.285,chinShadow(u*TAU),v))),m.skin);
  put(neck,surf(16,5,(u,v)=>neckP(u*TAU,mx(chinShadow(u*TAU),1.445,v))),sh.skin);         // the shadow of her head on her neck
  const hadd=(geo,mat)=>{const me=new T.Mesh(geo,mat); hc.add(me); return me;};
  // Her head, from its middle: round above, the cheeks running in to a small chin, a little nose; the face looks down -z.
  const FX=.079, FY=.1, FZ=.086, FB=.095;
  const jaw=y=>{const low=ss(0,-FY,y); return [1-.37*pow(low,1.25),low];}, noseAt=(x,y)=>.0115*bell(x/.0105)*bell((y+.034)/(y>-.034?.03:.011));
  const skull=(dx,dy,dz)=>{
    const y=FY*dy,[k,low]=jaw(y), x=FX*dx*k;
    return [x,y,dz>0?FB*dz*(1-.48*low*low):FZ*dz*(1-.1*low)-noseAt(x,y)*min(1,-dz*4)];
  };
  const faceZ=(x,y,off=.0012)=>{const [k,low]=jaw(y), dx=x/(FX*k), dy=y/FY; return -FZ*sqrt(max(0,1-dx*dx-dy*dy))*(1-.1*low)-noseAt(x,y)-off;};
  const skullG=surf(48,32,(u,v)=>{const th=v*PI, a=u*TAU; return skull(sin(th)*sin(a),cos(th),sin(th)*cos(a));});
  { const P=skullG.attributes.position.array, N=skullG.attributes.normal.array;       // the normals of a plain egg: the terminator stays one clean curve
    for(let k=0;k<P.length;k+=3){ const x=P[k]/(FX*FX), y=P[k+1]/(FY*FY), z=P[k+2]/(P[k+2]>0?FB*FB:FZ*FZ), l=hypot(x,y,z)||1; N[k]=x/l; N[k+1]=y/l; N[k+2]=z/l; } }
  hadd(skullG,faceM);
  // Her face: two large eyes, thin brows, the shadow beside her nose, a small mouth.
  const EY=-.027, EX=.0345;
  const eyes=[-1,1].map(s=>{
    const e=eye('girl').set({hue:.09,pupil:.34,glow:.3,seed:3+s});
    e.position.set(s*EX,EY,faceZ(EX,EY,.0055)); e.rotation.y=PI-s*.34; e.scale.set(s>0?-.044:.044,.044,.044); hc.add(e); return e;
  });
  const onFace=(pts,off)=>{const c=curve(pts.map((p,i)=>[i/(pts.length-1),...p])); return v=>{const [x,y]=c(v); return [x,y,faceZ(x,y,off)];};};
  const tri3=(A,B,C,off)=>surf(6,3,(u,v)=>{const x=A[0]+(mx(B[0],C[0],u)-A[0])*v, y=A[1]+(mx(B[1],C[1],u)-A[1])*v; return [x,y,faceZ(x,y,off)];},{wrap:false});
  const BY=-.001, brows=[-1,1].map(s=>{
    const gp=new T.Group(), z=faceZ(s*.036,BY); gp.position.set(s*.036,BY,z); hc.add(gp);
    const geo=stroke(onFace([[s*.0135,BY-.0025],[s*.035,BY+.0035],[s*.0585,BY-.003]],.0006),.0024,10,{taper:.6}); geo.translate(-s*.036,-BY,-z);
    gp.add(new T.Mesh(geo,m.brow)); return gp;
  });
  hadd(tri3([.001,-.037],[-.0085,-.0535],[.001,-.0575],.0012),sh.skinOn);                           // the shadow beside her nose
  hadd(stroke(onFace([[.0035,-.05],[.0048,-.0565],[.0005,-.0595]],.0008),.0012,6),m.skinLine);
  // The shadow her fringe throws: a hard band across her forehead with a notched lower edge.
  hadd(surf(28,3,(u,v)=>{const x=mx(-.074,.074,u), y=mx(.07,.0015+.009*abs(sin(x*88+.6))-.3*abs(x)+.011,v); return [x,y,faceZ(x,y,.0009)];},{wrap:false}),sh.skinOn);
  const mouth=new T.Group(); mouth.position.set(0,-.0715,faceZ(0,-.0715,.0016)); hc.add(mouth);
  mouth.add(new T.Mesh(surf(14,3,(u,v)=>{const a=u*TAU; return [.0082*v*cos(a),.0072*v*sin(a),.0006*v*v*cos(a)*cos(a)*8];}),m.mouth));

  // ---- Hair: a chin-length bob drawn as clumps. a is the direction round her head (0 at the back, ±π at the face), y the height. ----
  const HT=.119, hairR=a=>{const sx=sin(a)/.097, cz=cos(a)/(cos(a)>0?.112:.1); return 1/sqrt(sx*sx+cz*cz);};
  const hairProf=y=>{ if(y>0) return pow(max(0,1-pow(y/HT,2)),.45); const k=-y/.12; return 1+.05*sin(PI*min(1,k)*.85)-.2*pow(k,2.4); };
  const hairP=(a,y,inf=0)=>{const r=hairR(a)*hairProf(y)+inf; return [r*sin(a),y,.006+r*cos(a)];};
  // A cap under the clumps, so no scalp shows between them.
  const capHem=a=>mx(-.066,.046,ss(2.05,2.6,abs(a)));
  hadd(surf(48,12,(u,v)=>{const a=(u-.5)*TAU; return hairP(a,mx(HT,capHem(a),pow(v,.8)),-.0045);}),m.hair);
  // One clump: a flat blade from the whorl on top, over the dome in direction a0 (drifting to a1), down to a point at
  // height y1. Its bend weight grows toward the tip, times `gain`, so loose ones swing further.
  const clump=({a0,a1=a0,y1,wd,th=.006,inf=0,curl=0,gain=1})=>{
    const th1=y1>0?acos(cl(y1/HT,-1,1)):PI/2-y1/.105, aAt=v=>mx(a0,a1,v*v);
    const yAt=v=>{const th=v*th1; return th<PI/2?HT*cos(th):-(th-PI/2)*.105;};
    const wide=v=>pow(min(1,v/.3),.7)*(1-pow(max(0,(v-.5)/.5),1.5));
    const at=(v,e=0,da=0)=>hairP(aAt(v)+da,yAt(v),inf+curl*pow(max(0,(v-.65)/.35),2)+e);
    const ref=v=>{const a=aAt(v), th=min(v*th1,PI/2)+.05; return V(sin(a)*sin(th),cos(th),cos(a)*sin(th));};
    const wt=v=>gain*pow(ss(.3,1,v),1.3), skin=v=>th*pow(wide(v),.6);
    return {
      geo:tube(v=>at(v),v=>[max(.0004,wd*wide(v)),max(.0004,skin(v))],ref,8,18,{w:(p,u,v)=>wt(v)}),
      // the bright dash across it: a spindle lying on its top, between two angles down from the crown
      shine:(t0,t1,k=.3,sd=0)=>{const v0=t0/th1, v1=min(.85,t1/th1), da=v=>sd*wd*wide(v)/max(.03,hairR(aAt(v))*hairProf(yAt(v)));
        return tube(u=>{const v=mx(v0,v1,u); return at(v,skin(v)*(1-.5*abs(sd))+.0006,da(v));},
          u=>[max(.0003,wd*wide(mx(v0,v1,u))*k*pow(sin(PI*u),.8)),.0012],u=>ref(mx(v0,v1,u)),6,8,{w:(p,u,v)=>wt(mx(v0,v1,v))});},
      // a line down one edge of it
      edge:(sd,v0=.3,cap=.0017)=>stroke(u=>{const v=mx(v0,.985,u), r=max(.03,hairR(aAt(v))*hairProf(yAt(v))); return at(v,skin(v)*.5,sd*wd*wide(v)*.93/r);},cap,14,{w:(p,u,v)=>wt(mx(v0,.985,v)),taper:.6}),
    };
  };
  const hemY=a=>mx(-.08,-.118,ss(.3,2.,abs(a)));             // short at the nape, longer toward the jaw
  const NB=13, outer=Array.from({length:NB},(_,i)=>{ const a=mx(-2.1,2.1,i/(NB-1))+.07*(hash(i)-.5);
    return clump({a0:a,a1:a+.12*(hash(i+9)-.5),y1:hemY(a)-.022*hash(i+20)+.006,wd:.031+.006*hash(i+30),th:.0062,inf:.002+(i%2)*.0045,curl:i%3?-.012:.013,gain:1+.7*hash(i+40)}); });
  const under=Array.from({length:NB-1},(_,i)=>{ const a=mx(-2.1,2.1,(i+.5)/(NB-1));
    return clump({a0:a,y1:hemY(a)+.024-.016*hash(i+60),wd:.03,th:.005,inf:-.003,curl:-.01,gain:.9}); });
  const fringe=[[-.66,.012,.027,.1],[-.36,.022,.026,.08],[-.06,-.004,.03,.12],[.24,.02,.024,-.04],[.5,.004,.028,-.1],[.78,.02,.02,-.06],[-.92,.016,.02,.06]]
    .map(([d,y1,wd,sw],i)=>clump({a0:PI-d,a1:PI-d-sw,y1,wd,th:.0055,inf:.0015+(i%2)*.004,curl:.004}));
  const sides=[-1,1].map(s=>clump({a0:s*2.3,a1:s*2.44,y1:-.13,wd:.019,th:.0058,inf:.0065,curl:.01,gain:1}));
  const backM=pivot(bendy(m.hair),0,.04,0,{}), fringeM=pivot(bendy(m.hair),0,.07,-.04,{}), sideM=[-1,1].map(s=>pivot(bendy(m.hair),s*.07,.05,-.03,{}));
  hadd(merge([...outer,...under].map(c=>c.geo)),backM);
  hadd(merge(outer.flatMap((c,i)=>[-.5,.05,.55].map((sd,j)=>{const h=hash(i*3+j+70), t0=.8+.2*h; return c.shine(t0,t0+.14+.3*hash(i*3+j+80),.11+.07*h,sd);}))),bendy(m.shine,backM));
  hadd(merge(outer.map((c,i)=>c.edge(i%2?1:-1,.26+.1*hash(i+90)))),bendy(m.line,backM));
  hadd(merge(fringe.map(c=>c.geo)),fringeM);
  hadd(merge(fringe.slice(0,5).flatMap((c,i)=>[-.4,.35].map((sd,j)=>{const h=hash(i*2+j+71), t0=.74+.1*h; return c.shine(t0,t0+.16+.22*hash(i*2+j+81),.2+.08*h,sd);}))),bendy(m.shine,fringeM));
  hadd(merge(fringe.slice(0,5).map((c,i)=>c.edge(i%2?1:-1,.45,.0014))),bendy(m.line,fringeM));
  sides.forEach((c,i)=>{ hadd(c.geo,sideM[i]); hadd(c.edge(i?1:-1,.4,.0015),bendy(m.line,sideM[i])); });
  const ahoge=pivot(bendy(m.hair),0,HT-.004,.012,{});
  hadd(tube(v=>[.004+.03*v*v,HT-.006+.036*sin(PI*min(1,v*1.2))-.012*v,.012+.014*v],v=>[.0038*(1-v*v)+.0004,.0028*(1-v*v)+.0004],V(0,0,1),6,12,{w:(p,u,v)=>v}),ahoge);
  const locks=[{mat:backM,gain:1,i:0,flutter:.35},{mat:fringeM,gain:.6,i:3,flutter:.5},{mat:sideM[0],gain:1.9,i:5,flutter:1},{mat:sideM[1],gain:1.9,i:8,flutter:1},{mat:ahoge,gain:2.6,i:11,flutter:1}];

  // Handy places for the shots.
  const mark=(parent,x,y,z)=>{const o=new T.Object3D(); o.position.set(x,y,z); parent.add(o); return o;};
  const leftPalm=mark(arms[0].hand,.015,-.052,0), rightHand=mark(arms[1].hand,0,-.066,0), chest=mark(torso,0,.17,-.12);

  const qb=new T.Quaternion(), qi=new T.Quaternion(), qa=new T.Quaternion(), qc=new T.Quaternion(), e=new T.Euler(), a=V(), b=V(), c=V(), YUP=V(0,1,0);
  const sat=(x,m)=>m*tanh(x/m);
  return {
    root, head, leftPalm, rightHand, chest, materials:m,
    pose(t,{turn=0,look=0,lean=0,arms:spread=0,hand=0,crouch=0,tremble=0,run,lids=1,gaze=[0,0],pupil=.34,eyeGlow=.3,
      tilt=0,sway=0,wind=0,fist,clutch=0,stumble=0,stop=0,brow,mouth:gape}={}) {
      let S=run===undefined?stand(t):sprint(run);
      if(stop>0) S=lerp(S,braced,ss(0,1,stop));
      if(stumble>0) S=lerp(S,stumbling(stumble,t),min(1,stumble*6));
      const br=.006*sin(t*5.2), q=tremble, jit=(f,ph)=>q*sin(t*f+ph);
      // The simple controls, laid over whatever she is doing.
      S.p[1]-=.13*crouch; S.p[2]+=.03*crouch+.05*lean; S.pr[0]+=.1*lean-.05*crouch; S.sp[0]+=.12*lean-.14*crouch; S.hd[0]+=.1*crouch-.1*lean;
      for(const A of [S.aL,S.aR]){ A[2]+=.5*spread; A[3]+=.3*spread; A[0]+=.012*jit(43,A===S.aL?0:2); }
      if(fist!==undefined){ S.aL[5]=Array.isArray(fist)?fist[0]:fist; S.aR[5]=Array.isArray(fist)?fist[1]:fist; }
      if(hand>0) S.aL=lerp(S.aL,[.45,.5,.03,1.9,1.45,.08,-.15],hand);
      if(clutch>0) S.aL=lerp(S.aL,[.42,.62,.02,2.2,1.1,1,.1],clutch);
      // Head turn: the head goes first, then the chest, then the hips.
      const h=sat(.85*turn,1.5), cT=sat(turn-h,.75), bT=turn-h-cT;
      S.hd[1]+=h; S.sp[1]+=cT; S.pr[1]+=bT; S.sp[2]-=.05*cT; S.hd[0]+=.8*look; S.sp[0]+=.2*look; S.hd[2]+=tilt;
      S.hair[0]+=-sway+.02*jit(31,1); S.hair[1]+=wind; S.hair[2]-=.22*h; S.hood[0]+=.6*wind; S.hem[1]-=.3*cT;

      // Pelvis, then each leg reaches for where its foot should be.
      body.position.set(S.p[0]+.006*jit(47,0),HIP+S.p[1]+.003*jit(39,1),S.p[2]); body.rotation.set(S.pr[0],S.pr[1],S.pr[2],'YXZ');
      qb.copy(body.quaternion); qi.copy(qb).invert();
      legs.forEach(L=>{
        const F=L.s<0?S.fL:S.fR;
        a.set(L.s*HIPX,0,0).applyQuaternion(qb).add(body.position);
        b.set(F[0],F[1],F[2]).sub(a).applyQuaternion(qi);
        c.set(L.s*.06,0,-1).applyAxisAngle(YUP,.5*(F[4]+S.pr[1])).applyQuaternion(qi);
        L.shin.rotation.x=-reach(b,c,L1,L2,1,L.hip.quaternion);
        qa.copy(qb).multiply(L.hip.quaternion).multiply(L.shin.quaternion).invert();
        L.foot.quaternion.copy(qa).multiply(qc.setFromEuler(e.set(F[3],F[4],0,'YXZ')));
        setBend(L.skin,L.shin.quaternion);
      });
      // Chest over the hips; the hoodie's hem swings a little behind it.
      torso.position.set(torso.rest.x,torso.rest.y+br,torso.rest.z); torso.rotation.set(S.sp[0],S.sp[1],S.sp[2],'YXZ');
      coat.rotation.set(S.hem[0],S.hem[1],S.hem[2],'YXZ');
      setBend(coatM,qa.copy(coat.quaternion).invert().multiply(torso.quaternion),a.set(0,br,0));
      setBend(hoodM,qa.setFromEuler(e.set(-S.hood[0]+.02*jit(29,2),0,S.hood[1],'XYZ')));
      cords.forEach((mat,i)=>setBend(mat,qa.setFromEuler(e.set(-.5*S.hair[1]+.06*sin(t*2.1+i),0,.6*S.hair[0],'XYZ'))));
      // Arms.
      arms.forEach(A=>{
        const P=A.s<0?S.aL:S.aR, s=A.s;
        A.arm.rotation.set(P[0],s*P[1],s*P[2],'ZXY'); A.fore.rotation.set(P[3],-s*P[4],0,'XYZ'); A.hand.rotation.set(P[6]+.03*jit(53,s),0,0);
        if(s>0&&clutch>0){ // her right hand finds her left wrist
          const L=arms[0];
          a.copy(L.hand.rest).add(b.set(.02,.03,-.02)).applyQuaternion(L.fore.quaternion).add(L.fore.rest).applyQuaternion(L.arm.quaternion).add(L.arm.rest).sub(A.arm.rest);
          const fold=reach(a,b.set(.6,-1,.35),UP,FORE+.05,-1,qa);
          A.arm.quaternion.slerp(qa,clutch); A.fore.rotation.set(mx(P[3],fold,clutch),-s*mx(P[4],.9,clutch),0,'XYZ');
          P[5]=mx(P[5],.72,clutch);
        }
        setBend(A.mat,A.fore.quaternion);
        setBend(A.fingers,qa.setFromAxisAngle(a.set(0,0,1),-s*(.3+2.6*P[5]*P[5])));
        setBend(A.thumb,qa.setFromAxisAngle(a.set(0,1,0),s*(.15+P[5])));
      });
      // Neck and head share the turn.
      neck.rotation.set(.3*S.hd[0],.3*S.hd[1],.3*S.hd[2],'YXZ');
      skullBase.rotation.set(.7*S.hd[0]+.01*jit(37,3),.7*S.hd[1]+.012*jit(41,4),.7*S.hd[2],'YXZ');
      // Hair: the bob swings as one (its loose clumps further), the fringe less, the side locks and the stray hair most, each a beat apart.
      const hx=S.hair[0], hz=S.hair[1], hy=S.hair[2];
      locks.forEach(({mat,gain,i,flutter})=>setBend(mat,qa.setFromEuler(e.set(-.5*hz*gain+.03*flutter*sin(t*2.3+i*1.7)*(1+3*abs(hz)+3*q),hy*gain,hx*gain+.03*flutter*sin(t*1.7+i*2.3)*(1+2*q),'YXZ'))));
      // Her face: worried brows and a parted mouth when she is frightened.
      const worry=brow??cl(.2+.55*q+2*max(0,lids-1)), open=gape??cl(.12*q+1.6*max(0,lids-1.05)+.5*cl(stumble*3)*(1-cl(stumble*1.2-.2)));
      brows.forEach((gp,i)=>{ const s=i?1:-1; gp.rotation.z=-s*(.5*worry-.12); gp.position.y=BY+.0035*worry+.004*max(0,lids-1); });
      mouth.scale.set(mx(1,.72,open),mx(.14,1,open),1);
      eyes.forEach((ey,i)=>ey.set({open:lids,gx:(i?1:-1)*gaze[0],gy:gaze[1],pupil,glow:eyeGlow}));
    },
  };
}
