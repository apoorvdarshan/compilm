import * as T from 'three';
import {pal} from './toon.js';
import {eye} from './eye.js';

// Her, as the sets see her: a figure from behind, the side or three-quarter,
// up to about half the frame tall. Seven heads, 1.6 units, feet at y=0 on root,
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
//   Everything is worked out from these numbers and t alone; nothing is remembered between calls.
//   g.head      Object3D at the middle of her head, for eyes to aim at: getWorldPosition
//   g.leftPalm  Object3D on her left palm (its +x points out of the palm) · g.rightHand · g.chest
//   g.materials skin, hair, hoodie, shorts, shoe (and the small ones: shine, seam, sock, sole…).
//               Change their uniforms (uColor, uEmit, uRimK) and every part made of them follows.
//               Her cel bands are drawn with a hard edge and the key light gives her two tones.
const {sin,cos,abs,PI,min,max,sqrt,pow,acos,sign,floor,tanh,hypot}=Math, TAU=2*PI;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const cl=(x,a=0,b=1)=>min(b,max(a,x)), mx=(a,b,k)=>a+(b-a)*k, fract=x=>x-floor(x);
const ss=(a,b,x)=>{const t=cl((x-a)/(b-a)); return t*t*(3-2*t);};
const tri=x=>abs(fract(x)*2-1);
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
// v goes along. Normals are shared, so the cel bands run clean. w(p,u,v) gives each vertex its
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
// A drawn line lying on a surface: a hair-thin tube that tapers at both ends.
const stroke=(c,r=.0032,n=20,opt)=>tube(c,v=>{const k=r*pow(sin(PI*cl(v,.03,.97)),.4); return [k,k];},V(.37,.53,.76),5,n,opt);
function merge(gs) {
  let n=0; const idx=[]; for(const g of gs){ const ix=g.index.array; for(let k=0;k<ix.length;k++) idx.push(ix[k]+n); n+=g.attributes.position.count; }
  const out=new T.BufferGeometry(); out.setIndex(idx);
  for(const [name,size] of [['position',3],['normal',3],['aW',1]]){
    const a=new Float32Array(n*size); let o=0; for(const g of gs){ a.set(g.attributes[name].array,o); o+=g.attributes[name].array.length; }
    out.setAttribute(name,new T.BufferAttribute(a,size));
  }
  return out;
}
// A copy of a toon material whose mesh can bend: each vertex turns about a pivot by the angle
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
const r1=V(), r2=V(), r3=V(), r4=V(), r5=V(), r6=V(), rm=new T.Matrix4();
const reach=(d,pole,l1,l2,sgn,q)=>{
  const len=cl(d.length(),abs(l1-l2)+.02,(l1+l2)*.9995), dir=r1.copy(d).normalize();
  const fold=PI-acos(cl((l1*l1+l2*l2-len*len)/(2*l1*l2),-1,1)), A=acos(cl((l1*l1+len*len-l2*l2)/(2*l1*len),-1,1));
  const f=r2.copy(pole).addScaledVector(dir,-pole.dot(dir)).normalize();
  const Y=r3.copy(dir).multiplyScalar(-cos(A)).addScaledVector(f,-sin(A));
  const Z=r4.copy(f).multiplyScalar(cos(A)).addScaledVector(dir,-sin(A)).multiplyScalar(-sgn);
  q.setFromRotationMatrix(rm.makeBasis(r5.crossVectors(Y,Z),Y,Z)); return fold;
};
const lerp=(a,b,k)=>typeof a==='number'?a+(b-a)*k:Array.isArray(a)?a.map((x,i)=>lerp(x,b[i],k)):Object.fromEntries(Object.keys(a).map(key=>[key,lerp(a[key],b[key],k)]));

// ---- Her measurements (root space, standing) ----
const HIP=.86, HIPX=.078, KNEE=.465, ANK=.075, L1=.395, L2=.39, WAIST=[0,.98,.008];
const SHX=.15, SHY=1.205, UP=.25, FORE=.215, ARM=UP+FORE;           // shoulder, upper arm and forearm lengths
// Poses are plain numbers so they can be mixed. p pelvis offset · pr pelvis turn (x back, y, z) ·
// fL fR ankle x,y,z, foot pitch (+ toes up), yaw · sp spine · hd head pitch,yaw,roll ·
// aL aR arm: swing forward, twist inward, lift sideways, elbow, forearm turn, fist, wrist ·
// hair sideways, streaming, twist · hood lift, sideways · hem swing x,y,z.
const stand=t=>{ const w=sin(t*.7); return { // weight on her right leg, the left knee easy, shoulders tipped the other way
  p:[.022+.01*w,-.006,0], pr:[0,.05,.034+.012*w], fL:[-.086,ANK,-.028,0,.3], fR:[.058,ANK,.012,0,-.1],
  sp:[.015,-.05,-.044-.01*w], hd:[0,0,.03+.004*w], aL:[.1,.1,.14,.3,.2,.25,.1], aR:[0,.1,.1,.16,.15,.25,.1],
  hair:[.02*sin(t*1.3)+.012*sin(t*2.9+1),0,0], hood:[0,0], hem:[0,0,.01*w],
};};
// One leg's ankle through a sprint stride: phase, forward of the hip, height, foot pitch.
// 0 strike · .3 toe-off · .5 heel up behind · .72 knee drive · .84 reach.
const stride=(()=>{
  const k=[[0,.18,.08,.2],[.05,.094,.075,0],[.15,-.08,.075,0],[.24,-.236,.095,-.4],[.30,-.34,.16,-1.0],[.38,-.44,.36,-1.4],
    [.5,-.30,.53,-1.25],[.61,-.02,.47,-.75],[.72,.22,.33,-.3],[.84,.36,.22,.1],[.94,.29,.125,.25]];
  const c=curve([...k.slice(-2).map(r=>[r[0]-1,...r.slice(1)]),...k,...k.slice(0,2).map(r=>[r[0]+1,...r.slice(1)])]);
  return p=>c(fract(p));
})();
const sprint=p=>{
  const c=x=>cos(TAU*(p-x)), R=stride(p), L=stride(p+.5), yaw=.16*c(.92), H=.826+.038*cos(2*TAU*(p-.40));
  const arm=x=>[-.12+.95*c(x),.28+.16*c(x),.22-.14*c(x),1.62+.32*c(x),.5,.85,0];
  return {
    p:[.02*c(.15),H-HIP,0], pr:[-.09,yaw,.06*c(.15)], fL:[-.05,L[1],-L[0],L[2],.05], fR:[.05,R[1],-R[0],R[2],-.05],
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
  const m={
    skin:rig.toon(pal.skin,{rim:.2,emit:pal.skinShade,emitK:.22}), hair:rig.toon(pal.hair,{rim:.3,side:T.DoubleSide,emit:pal.hair,emitK:.5}), hoodie:rig.toon(pal.hoodie,{rim:.22,emit:pal.hoodieShade,emitK:.16}),
    shorts:rig.toon(pal.shorts,{rim:.3}), shoe:rig.toon(pal.paper,{rim:.15}),
    shine:decal(rig.toon(pal.hairLight,{side:T.DoubleSide,emit:pal.hairLight,emitK:.3})), seam:decal(rig.toon(0x9a5a10)), sock:rig.toon(0xfaf6ff,{rim:.15}),
    sole:rig.toon(0x2fb6c6), lace:decal(rig.toon(0xb9aede)), skinLine:decal(rig.toon(0xc9848a)), midsole:rig.toon(0xd9d0f2), cord:rig.toon(0xe9d9b4), mouth:decal(rig.toon(0x8f3d52)), nose:decal(rig.toon(0xd98e86)),
    blush:decal(rig.toon(0xff6f8a,{opacity:.4})),
  };
  m.blush.depthWrite=false;
  // On her the cel bands get a drawn edge, a pixel wide whatever the surface, so shadows read as shapes and not as smudges.
  // The key light gives her two tones, lit side and shadow side, with no third patch facing away from it.
  for(const k in m) m[k].fragmentShader=m[k].fragmentShader.replace(/float steps\(float v\)\{[^}]*\}/,
    `float steps(float v){ float w=fwidth(v)*.9+1e-4; return smoothstep(.04-w,.04+w,v)*.55+smoothstep(.48-w,.48+w,v)*.45; }
float kstep(float v){ float w=fwidth(v)*.9+1e-4; return .55+.45*smoothstep(.48-w,.48+w,v); }`).replace('uKey*steps(','uKey*kstep(');
  const root=new T.Group();
  // A joint at a place given in standing root space; meshes are modelled in that same space.
  const node=(parent,x,y,z)=>{ const g=new T.Group(); g.abs=V(x,y,z); g.position.copy(g.abs).sub(parent.abs||V()); g.rest=g.position.clone(); parent.add(g); return g; };
  const put=(parent,geo,mat)=>{ const a=parent.abs||V(); geo.translate(-a.x,-a.y,-a.z); const me=new T.Mesh(geo,mat); parent.add(me); return me; };
  const pivot=(mat,x,y,z,parent)=>{ mat.uniforms.uBP?.value.set(x,y,z).sub(parent.abs||V()); return mat; };
  const body=node(root,0,HIP,0), torso=node(body,...WAIST), coat=node(body,...WAIST);

  // ---- Legs: one skin from hip to ankle, bending at the knee ----
  const legK=curve([[.04,.027,.031,.004],[.09,.027,.030,.004],[.16,.032,.035,.007],[.26,.043,.047,.009],[.34,.048,.052,.009],[.42,.045,.049,.002],
    [KNEE,.0445,.048,-.003],[.51,.047,.05,-.002],[.58,.056,.06,.002],[.70,.067,.073,.004],[.80,.074,.082,.004],[.90,.074,.08,0]]);
  const shoeW=curve([[0,.002],[.025,.031],[.12,.038],[.45,.044],[.72,.047],[.88,.041],[.96,.027],[1,.002]]);
  const shoeH=curve([[0,.004],[.03,.074],[.12,.09],[.27,.092],[.38,.074],[.54,.052],[.78,.038],[.93,.03],[1,.004]]);
  const legs=[-1,1].map(s=>{
    const hip=node(body,s*HIPX,HIP,0), shin=node(hip,s*.0715,KNEE,0), foot=node(shin,s*.066,ANK,.006);
    const lx=y=>s*mx(.066,HIPX,cl((y-ANK)/(HIP-ANK))), skin=pivot(bendy(m.skin),s*.0715,KNEE,0,hip);
    put(hip,surf(20,44,(u,v)=>{const y=mx(.9,.05,v),[rx,rz,zc]=legK(y),a=u*TAU; return [lx(y)+rx*cos(a),y,zc+rz*sin(a)];},{w:p=>ss(KNEE+.05,KNEE-.05,p[1])}),skin);
    const onLeg=(a,y)=>{const [rx,rz,zc]=legK(y); return [lx(y)+(rx+.001)*cos(a),y,zc+(rz+.001)*sin(a)];}, kneeW=p=>ss(KNEE+.05,KNEE-.05,p[1]);
    put(hip,merge([...[-1,1].map(k=>stroke(v=>onLeg(PI/2+k*.5,mx(.498,.432,v)),.002,8,{w:kneeW})),
      stroke(v=>onLeg(-PI/2+mx(-.55,.55,v),.45-.012*(1-pow(2*v-1,2))),.002,10,{w:kneeW})]),bendy(m.skinLine,skin));
    // The leg of her shorts rides on the thigh, loose at the hem.
    const cuff=[[.89,.002],[.85,.008],[.80,.013],[.76,.017],[.725,.02],[.716,.019],[.714,.01],[.718,.004]];
    put(hip,surf(24,cuff.length-1,(u,v)=>{const [y,e]=cuff[Math.round(v*(cuff.length-1))],[rx,rz,zc]=legK(y),a=u*TAU; return [lx(y)+(rx+e)*cos(a),y,zc+(rz+e)*sin(a)];}),m.shorts);
    const sock=[[.146,-.002],[.147,.006],[.142,.0085],[.135,.008],[.128,.0055],[.09,.005],[.05,.005]];
    put(shin,surf(18,sock.length-1,(u,v)=>{const [y,e]=sock[Math.round(v*(sock.length-1))],[rx,rz,zc]=legK(y),a=u*TAU; return [lx(y)+(rx+e)*cos(a),y,zc+(rz+e)*sin(a)];}),m.sock);
    // Trainer: a boxy heel, a low rounded toe that turns up a little, a thick sole in two colours, a tab on the heel.
    const fx=s*.068, shoeY=v=>.02+.011*ss(.72,1,v), shoeZ=v=>mx(.082,-.168,v);
    put(foot,surf(24,30,(u,v)=>{const w=max(.001,shoeW(v)[0]),h=max(.002,shoeH(v)[0]),[c,sn]=se(u*TAU,mx(3.1,2.3,ss(.1,.5,v))); return [fx+w*c,shoeY(v)+h*(sn*.5+.5),shoeZ(v)];}),m.shoe);
    const outline=(u,k)=>{const [c,sn]=se(u*TAU,2.8), z=-.043+.129*c*k; return [fx+.053*sn*k*mx(.82,1,ss(.07,-.06,z)),z];};
    const slab=(rows,mat)=>put(foot,surf(28,rows.length-1,(u,v)=>{const [k,y]=rows[Math.round(v*(rows.length-1))],[x,z]=outline(u,k); return [x,y+.011*ss(-.1,-.172,z),z];}),mat);
    slab([[0,0],[.95,0],[1,.004],[1,.0105],[0,.0105]],m.sole);
    slab([[0,.009],[1.0,.009],[1.015,.016],[1.0,.026],[.95,.031],[0,.031]],m.midsole);
    put(foot,stroke(v=>[fx,mx(.04,.112,v),.0835-.004*v],.0062,6),m.sole);
    put(foot,merge([.38,.46,.54].map(k=>stroke(v=>{const x=mx(-.02,.02,v), w=shoeW(k)[0], h=shoeH(k)[0]; return [fx+x,shoeY(k)+.0015+h*(.5+.5*sqrt(max(0,1-pow(abs(x/w),2.4)))),shoeZ(k)];},.0026,8))),m.lace);
    return {hip,shin,foot,skin,s};
  });
  const pelvisK=curve([[.772,.001,.001],[.785,.10,.068],[.82,.138,.088],[.87,.142,.092],[.93,.13,.088],[.975,.105,.08],[.99,.001,.001]]);
  put(body,surf(28,16,(u,v)=>{const y=mx(.772,.99,v),[rx,rz]=pelvisK(y),[c,sn]=se(u*TAU,2.3); return [max(rx,.001)*c,y,.004+max(rz,.001)*sn];}),m.shorts);

  // ---- Hoodie: one loose skin from the ribbed hem to the collar, bending at the waist ----
  const coatK=curve([[.770,.14,.092,.004,2.3],[.780,.166,.109,.004,2.3],[.80,.172,.114,.004,2.3],[.828,.172,.114,.004,2.3],[.848,.179,.119,.004,2.4],
    [.89,.184,.123,.004,2.5],[.96,.182,.119,.006,2.5],[1.06,.179,.114,.008,2.5],[1.14,.180,.108,.008,2.4],[1.18,.181,.102,.008,2.3],
    [1.21,.172,.095,.008,2.15],[1.235,.15,.085,.008,2.05],[1.255,.118,.074,.009,2],[1.275,.086,.063,.01,2],[1.29,.062,.054,.012,2]]);
  const coatP=(an,y,inf=0)=>{
    const [rx,rz,zc,n]=coatK(y),[c,sn]=se(an,n), rib=y<.834?1+.004*cos(an*32)*ss(.774,.788,y):1;
    const bust=sn<0?.014*Math.exp(-pow((y-1.12)/.07,2))*sn*sn:0;
    return [(rx*rib+inf)*c,y,zc+(rz*rib+inf+bust)*sn];
  };
  const coatFront=(x,y,off=.0028)=>{const [rx,rz,zc,n]=coatK(y); return zc-rz*pow(max(0,1-pow(abs(x/rx),n)),1/n)-off;};
  const waistW=p=>ss(.87,1.1,p[1]);
  const coatM=bendy(m.hoodie), coatLine=bendy(m.seam,coatM);
  put(coat,surf(128,64,(u,v)=>coatP(u*TAU,mx(.77,1.29,v)),{w:waistW}),coatM);
  // A few drawn folds: from under the arms toward the hem at the back, toward the pocket in front.
  put(coat,merge([-1,1].flatMap(s=>[stroke(v=>coatP(PI/2+s*mx(.82,.5,v),mx(1.05,.875,v)-.02*sin(PI*v),.0015),.0026,14,{w:waistW}),
    stroke(v=>coatP(PI/2+s*mx(1.05,.85,v),mx(.97,.86,v),.0015),.0022,10,{w:waistW}),
    stroke(v=>coatP(-PI/2+s*mx(1.0,.78,v),mx(1.12,1.0,v)-.012*sin(PI*v),.0015),.0024,12,{w:waistW})])),coatLine);
  // Ribbing, drawn as ticks round the hem.
  put(coat,merge(Array.from({length:32},(_,i)=>{const an=(i+.5)/32*TAU; return stroke(v=>coatP(an,mx(.787,.827,v),.0012),.0021,4);})),coatLine);
  // The pouch pocket, drawn on: top edge, the two slanted openings, the sides.
  const onFront=pts=>{const c=curve(pts.map((p,i)=>[i/(pts.length-1),...p])); return v=>{const [x,y]=c(v); return [x,y,coatFront(x,y)];};};
  put(coat,merge([stroke(onFront([[-.072,.985],[0,.99],[.072,.985]]),.003,16,{w:waistW}),
    ...[-1,1].flatMap(s=>[stroke(onFront([[s*.072,.985],[s*.088,.95],[s*.112,.905],[s*.124,.88]]),.0042,14,{w:waistW}),
      stroke(onFront([[s*.124,.885],[s*.127,.86],[s*.125,.838]]),.003,8,{w:waistW})])]),coatLine);

  // ---- Arms: sleeve from the dropped shoulder to the ribbed cuff, bending at the elbow ----
  const sleeveK=curve([[-ARM-.0125,.001],[-ARM-.009,.03],[-ARM-.003,.0365],[-ARM+.029,.037],[-ARM+.037,.046],[-ARM+.05,.057],[-ARM+.085,.0625],[-UP-.05,.059],[-UP,.056],
    [-.19,.058],[-.12,.061],[-.05,.064],[0,.064],[.03,.054],[.046,.033],[.054,.001]]);
  const arms=[-1,1].map(s=>{
    const arm=node(torso,s*SHX,SHY,.005), fore=node(arm,s*SHX,SHY-UP,.005), hand=node(fore,s*SHX,SHY-UP-FORE,.005);
    const mat=pivot(bendy(m.hoodie),s*SHX,SHY-UP,.005,arm);
    put(arm,surf(48,60,(u,v)=>{
      const y=mx(.054,-ARM-.0125,v), a=u*TAU;
      let r=max(.001,sleeveK(y)[0]); if(y<-ARM+.032) r*=1+.008*cos(a*12)*ss(-ARM-.0125,-ARM-.005,y);
      return [s*SHX+r*cos(a),SHY+y,.005+r*.96*sin(a)];
    },{w:p=>ss(SHY-UP+.045,SHY-UP-.045,p[1])}),mat);
    const onSleeve=(a,y)=>{const r=sleeveK(y)[0]+.0012; return [s*SHX+r*cos(a),SHY+y,.005+r*.96*sin(a)];}, elbowW=p=>ss(SHY-UP+.045,SHY-UP-.045,p[1]);
    put(arm,merge([...[[.016,.95],[-.012,.75],[-.04,.5]].map(([y,span])=>stroke(v=>onSleeve(-PI/2+s*.25+mx(-span,span,v),-UP+y-.012*(1-pow(2*v-1,2))),.0024,12,{w:elbowW})),
      ...[.4,1.9,3.5,5.0].map((a,i)=>stroke(v=>onSleeve(a+.12*v,-ARM+mx(.042,.085+.02*(i%2),v)),.0022,6,{w:elbowW}))]),bendy(m.seam,mat));
    // The dropped shoulder seam, a ring round the top of the sleeve.
    put(arm,tube(v=>[s*SHX+.063*cos(v*TAU),SHY-.085+.014*cos(v*TAU)*s,.005+.0605*sin(v*TAU)],()=>[.0024,.0024],V(0,1,0),5,36,{loop:true}),m.seam);
    put(fore,merge(Array.from({length:12},(_,i)=>{const a=(i+.5)/12*TAU; return stroke(v=>[s*SHX+.0382*cos(a),SHY-ARM+mx(-.002,.027,v),.005+.0368*sin(a)],.002,4);})),m.seam);
    // Hand, modelled hanging: fingers down, palm toward her thigh, thumb forward.
    const add=(geo,mat)=>{const me=new T.Mesh(geo,mat); hand.add(me); return me;};
    const palmK=curve([[-.083,.001,.001],[-.077,.0105,.033],[-.06,.013,.037],[-.03,.0135,.034],[0,.0125,.026],[.016,.012,.022]]);
    add(surf(16,12,(u,v)=>{const y=mx(.016,-.083,v),[tx,wz]=palmK(y),[c,sn]=se(u*TAU,2.6); return [max(tx,.0008)*c,y,-.002+max(wz,.0008)*sn];}),m.skin);
    const fz=[-.0262,-.0088,.0086,.0256], fl=[.062,.07,.065,.051], fr=[.0087,.009,.0087,.0078];
    const tip=(v,r)=>{const k=max(.0003,r*(1-.2*v)*sqrt(max(0,1-pow(max(0,(v-.84)/.16),2)))); return [k,k*.92];};
    const fingers=pivot(bendy(m.skin),0,-.072,0,{}), thumb=pivot(bendy(m.skin),-s*.004,-.026,-.03,{});
    add(merge(fz.map((z,i)=>tube(v=>[0,-.072-fl[i]*v,z],v=>tip(v,fr[i]),V(1,0,0),8,12,{w:(p,u,v)=>pow(v,.85)}))),fingers);
    add(tube(v=>[-s*(.004+.014*v),-.026-.05*v,-.03-.03*v],v=>tip(v,.0105),V(1,0,0),8,10,{w:(p,u,v)=>v}),thumb);
    return {arm,fore,hand,mat,fingers,thumb,s};
  });

  // ---- Hood, collar and cords ----
  const hoodM=pivot(bendy(m.hoodie),0,1.29,.1,torso), hoodLine=bendy(m.seam,hoodM);
  const hoodY=v=>1.295-.235*v, hoodW=v=>.15*pow(sin(PI*mx(.22,1,v)),.6), hoodD=v=>(.008+.044*ss(0,.25,v))*pow(max(0,1-pow(v,3.5)),.5);
  const hoodZ=v=>.092+hoodD(v)*.7, hoodWt=(p,u,v)=>pow(v,1.2);
  put(torso,surf(40,26,(u,v)=>{const [c,sn]=se(u*TAU,2.3); return [hoodW(v)*c,hoodY(v),hoodZ(v)+hoodD(v)*sn];},{w:hoodWt}),hoodM);
  put(torso,stroke(v=>{const k=mx(.06,.97,v); return [0,hoodY(k),hoodZ(k)+hoodD(k)+.0015];},.003,20,{w:(p,u,v)=>pow(mx(.06,.97,v),1.2)}),hoodLine);
  put(torso,merge([-1,1].map(s=>stroke(v=>{const k=mx(.1,.78,v), x=s*(.1*pow(1-v,1.4)+.012); return [x,hoodY(k),hoodZ(k)+hoodD(k)*pow(max(0,1-pow(abs(x/hoodW(k)),2.3)),1/2.3)+.0015];},.0026,18,{w:(p,u,v)=>pow(mx(.1,.78,v),1.2)}))),hoodLine);
  put(torso,tube(v=>{const a=v*TAU; return [.088*sin(a),1.268+.02*cos(a)-.014*pow(max(0,-cos(a)),3),.012+.08*cos(a)];},
    v=>{const r=.025+.006*cos(v*TAU); return [r,r*.85];},V(0,1,0),14,48,{loop:true}),m.hoodie);
  const cords=[-1,1].map(s=>{
    const mat=pivot(bendy(m.cord),s*.03,1.234,-.09,torso);
    put(torso,tube(v=>{const y=mx(1.234,1.11,v); return [s*(.03+.006*v),y,mx(-.092,coatFront(s*.036,y,.007),ss(0,.5,v))];},
      v=>{const r=v>.86?.0062:.0042, k=r*sqrt(max(0,1-pow(max(0,(v-.94)/.06),2))); return [max(k,.0003),max(k,.0003)];},V(0,0,1),6,18,{w:(p,u,v)=>v}),mat);
    return mat;
  });

  // ---- Neck and head ----
  const neck=node(torso,0,1.29,.012), skullBase=node(neck,0,1.375,.006), hc=node(skullBase,0,1.45,-.002), head=new T.Object3D(); hc.add(head);
  put(neck,surf(16,8,(u,v)=>{const y=mx(1.245,1.40,v), r=.032+.016*pow(1-v,2.2), a=u*TAU; return [r*cos(a),y,mx(.014,.004,v)+r*sin(a)];}),m.skin);
  const hadd=(geo,mat)=>{const me=new T.Mesh(geo,mat); hc.add(me); return me;};
  // Her head, from its middle: wide at the cheeks, narrowing to a small chin; the face looks down -z.
  const skull=(dx,dy,dz)=>{
    const y=(dy>0?.113:.118)*dy, low=ss(0,-.118,y);
    return [.094*dx*(1-.26*low), y, dz>0?.104*dz*(1-.5*low*low):.09*dz*(1-.12*low)];
  };
  const faceZ=(x,y,off=.0018)=>{const low=ss(0,-.118,y), dx=x/(.094*(1-.26*low)), dy=y/(y>0?.113:.118); return -.09*sqrt(max(0,1-dx*dx-dy*dy))*(1-.12*low)-off;};
  hadd(surf(36,24,(u,v)=>{const th=v*PI, a=u*TAU; return skull(sin(th)*sin(a),cos(th),sin(th)*cos(a));}),m.skin);
  // The face is two eyes and almost nothing else.
  const eyes=[-1,1].map(s=>{
    const e=eye('girl').set({hue:.09,pupil:.34,glow:.3,seed:3+s});
    e.position.set(s*.041,-.014,faceZ(.041,-.014,.006)); e.rotation.y=PI-s*.36; e.scale.set(s>0?-.056:.056,.056,.056); hc.add(e); return e;
  });
  const onFace=pts=>{const c=curve(pts.map((p,i)=>[i/(pts.length-1),...p])); return v=>{const [x,y]=c(v); return [x,y,faceZ(x,y)];};};
  hadd(merge([-1,1].map(s=>stroke(onFace([[s*.017,.026],[s*.04,.034],[s*.066,.029]]),.0022,12))),decal(rig.toon(pal.hair)));
  hadd(stroke(onFace([[.003,-.05],[.0045,-.056],[.001,-.059]]),.0019,6),m.nose);
  hadd(stroke(onFace([[-.009,-.0835],[0,-.0828],[.009,-.0835]]),.0019,10),m.mouth);
  hadd(merge([-1,1].map(s=>surf(14,3,(u,v)=>{const a=u*TAU, x=s*.058+.017*v*cos(a), y=-.046+.008*v*sin(a); return [x,y,faceZ(x,y,.0012)];}))),m.blush);

  // Hair: a bob. a is the direction round her head (0 at the back, ±π at the face), y the height.
  const HT=.142, hairR=a=>{const sx=sin(a)/.131, cz=cos(a)/(cos(a)>0?.143:.116); return 1/sqrt(sx*sx+cz*cz);};
  const hairProf=y=>{ if(y>0) return pow(max(0,1-pow(y/HT,2)),.45); const k=-y/.13; return 1+.035*sin(PI*min(1,k)*.85)-.14*pow(k,2.4); };
  const hairP=(a,y,inf=0)=>{const r=hairR(a)*hairProf(y)+inf; return [r*sin(a),y,.008+r*cos(a)];};
  const tufts=[[-.72,.034],[-.45,.012],[-.2,.024],[.0,-.004],[.2,.016],[.46,.008],[.72,.032]];
  const hem=a=>{ // where it ends: a short nape, longer toward the jaw, a lock before each ear, tufts over the forehead
    const b=abs(a), d=PI-b;
    const back=-.09-.03*ss(.2,1.8,b)-.006*tri(a*3.5/PI+.5), lock=-.14+(b<2.16?.07*(2.16-b):.42*(b-2.16)), ds=a>0?d:-d;
    let fringe=.058; for(const [at,tip] of tufts) fringe=min(fringe,tip+(ds>at?.2:.34)*abs(ds-at));
    return mx(mx(back,lock,ss(1.8,1.95,b)),fringe,ss(2.38,2.46,b));
  };
  const hairW=p=>pow(ss(.01,-.15,p[1]),1.4);
  const bobM=pivot(bendy(m.hair),0,.04,0,{}), shineM=bendy(m.shine,bobM);
  hadd(surf(128,30,(u,v)=>{const a=(u-.5)*TAU; return hairP(a,mx(HT,hem(a),pow(v,.8)));},{w:hairW}),bobM);
  // The shine: a broken ring of lighter teal spikes round the crown.
  const hash=n=>fract(sin(n*127.1+3.7)*43758.5453);
  hadd(surf(224,2,(u,v)=>{
    const a=(u-.5)*TAU, x=u*22+.45*sin(a*5+1), c=floor(x), h=hash(c), sp=pow(1-abs(2*fract(x)-1),1.4), on=h>.3?1:0, mid=.09+.006*sin(a*3);
    return hairP(a,mx(mid+on*(.003+.014*hash(c+50)*sp),mid-on*(.005+.04*h*sp),v),.003);
  }),shineM);
  // Loose strands over the bob, each bending from its root: a lock before each ear, nine round the back, one stray on top.
  const lockGeo=(a0,a1,y0,y1,wd,th,inf=.001)=>tube(v=>hairP(mx(a0,a1,v),mx(y0,y1,v),inf),
    v=>{const k=pow(sin(PI*pow(v,.75)),.7); return [max(.0004,wd*k),max(.0004,th*k)];},v=>{const a=mx(a0,a1,v); return V(sin(a),0,cos(a));},10,16,{w:(p,u,v)=>pow(v,1.3)});
  const locks=[[-2.2,-2.27,.06,-.155,.022,.007,2.2],[2.2,2.27,.06,-.155,.022,.007,2.2],
    ...[-1.82,-1.3,-.84,-.36,.1,.52,.98,1.42,1.86].map((a,i)=>[a,a+.05*(i%2?1:-1),.075-.02*(i%3),hem(a)-.004-.012*((i*2)%3),.015+.004*(i%2),.0045,1.4+.3*(i%3)])]
    .map(([a0,a1,y0,y1,wd,th,gain],i)=>{const p=hairP(a0,y0), mat=pivot(bendy(m.hair),p[0],p[1],p[2],{}); hadd(lockGeo(a0,a1,y0,y1,wd,th),mat); return {mat,gain,i};});
  const ahoge=pivot(bendy(m.hair),0,HT-.004,.012,{});
  hadd(tube(v=>[.004+.034*v*v,HT-.006+.042*sin(PI*min(1,v*1.2))-.012*v,.012+.014*v],v=>[.0042*(1-v*v)+.0004,.003*(1-v*v)+.0004],V(0,0,1),6,12,{w:(p,u,v)=>v}),ahoge);
  locks.push({mat:ahoge,gain:2.6,i:11});

  // Handy places for the shots.
  const mark=(parent,x,y,z)=>{const o=new T.Object3D(); o.position.set(x,y,z); parent.add(o); return o;};
  const leftPalm=mark(arms[0].hand,.015,-.045,0), rightHand=mark(arms[1].hand,0,-.06,0), chest=mark(torso,0,.17,-.12);

  const qb=new T.Quaternion(), qi=new T.Quaternion(), qa=new T.Quaternion(), qc=new T.Quaternion(), e=new T.Euler(), a=V(), b=V(), c=V(), YUP=V(0,1,0);
  const sat=(x,m)=>m*tanh(x/m);
  return {
    root, head, leftPalm, rightHand, chest, materials:m,
    pose(t,{turn=0,look=0,lean=0,arms:spread=0,hand=0,crouch=0,tremble=0,run,lids=1,gaze=[0,0],pupil=.34,eyeGlow=.3,
      tilt=0,sway=0,wind=0,fist,clutch=0,stumble=0,stop=0}={}) {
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
      // Hair: the bob swings as one, the loose locks go further and a beat behind.
      const hx=S.hair[0], hz=S.hair[1], hy=S.hair[2];
      setBend(bobM,qa.setFromEuler(e.set(-.5*hz,hy,hx,'YXZ')));
      locks.forEach(({mat,gain,i})=>setBend(mat,qa.setFromEuler(e.set(-.5*hz*gain+.03*sin(t*2.3+i*1.7)*(1+3*abs(hz)+3*q),hy*gain,hx*gain+.03*sin(t*1.7+i*2.3)*(1+2*q),'YXZ'))));
      eyes.forEach((ey,i)=>ey.set({open:lids,gx:(i?1:-1)*gaze[0],gy:gaze[1],pupil,glow:eyeGlow}));
    },
  };
}
