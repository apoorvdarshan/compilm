import * as THREE from 'three';
import { paint } from './paint.js';

const { sin, cos, PI, exp, max, min, abs } = Math;
const tau = PI * 2, cream = '#fff6d9', red = '#fa5148', navy = '#344d86',
  aqua = '#21baba', lemon = '#ffcb40', mint = '#83e3be', peach = '#ff9472';
const clamp = x => min(1, max(0, x));
const ease = x => (x = clamp(x), x*x*(3-2*x));
const mix = (a,b,k) => a+(b-a)*k;
const maps = new Map();

// Print in garment coordinates so the designs travel with the folds.
function print(kind, base, accent) {
  const key = [kind,base,accent].join();
  if (maps.has(key)) return maps.get(key);
  if (typeof document === 'undefined') return paint(base, {side:THREE.DoubleSide});
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const c = canvas.getContext('2d');
  c.scale(7.68,7.68);
  function box(x,y,w,h,col) {
    c.fillStyle=col; c.fillRect(x,y,w,h);
  }
  function oval(x,y,rx,ry,col,rot=0) {
    c.fillStyle=col; c.beginPath(); c.ellipse(x,y,rx,ry,rot,0,tau); c.fill();
  }
  function stitches(y,col) {
    box(0,y,100,.35,'#59233855');
    for(let i=0;i<100;i+=2) box(i,y+.65,1.25,.36,col);
  }
  box(0,0,100,100,base);
  if (kind==='dots') {
    for(let j=0;j<7;j++) for(let i=-1;i<12;i++)
      oval(5+i*9.6+(j%2)*4.8,8+j*14,2.45,4.25,accent);
    for (const y of [0,94]) {
      box(0,y,100,6,base); box(0,y+2,100,1.2,peach);
      stitches(y+3.6,cream);
    }
  } else if(kind==='tee') {
    for(let y=18;y<93;y+=9) box(0,y,100,3.55,accent);
    // Contrast binding around the scooped neck, and turned sleeve ends.
    oval(50,0,14,15,accent); oval(50,-1,11.5,12,'#55244466');
    oval(50,-2,11,12,base);
    for(let x of [0,94]) {
      box(x,0,6,41,base); box(x+2,0,2,41,accent);
    }
    for(let x of [20,79.5]) box(x,0,.5,41,'#3f315544');
    stitches(96,cream);
    box(60,28,13,14,base); box(60,28,13,2,accent);
    oval(66.5,35,2.4,2.8,lemon);
    oval(68,32.3,1.7,.72,'#177a76',-.55);
  } else if(kind==='sock') {
    for(let y=18;y<83;y+=13) box(0,y,100,6.6,accent);
    box(0,0,100,18,accent);
    for(let i=0;i<100;i+=2) box(i,0,.78,18,'#7d2a5238');
    box(0,4,100,2,lemon); box(0,8,100,1.5,cream);
    oval(50,61,10,9,lemon);
    for(let k=0;k<20;k++) {
      const a=tau*k/20;
      oval(50+8.6*cos(a),61+7.55*sin(a),.8,.28,cream,a+PI/2);
    }
    box(0,81,100,19,aqua); box(0,81,100,1.5,navy);
    stitches(83,mint);
  } else {
    if(kind==='floral') {
      for(let j=0;j<5;j++) for(let i=-1;i<4;i++) {
        const x=16+35*i+17*(j%2), y=12+19*j;
        c.save(); c.translate(x,y); c.scale(1.55,1); c.rotate(sin(i*3+j));
        oval(7,-5,4,1.65,'#168486',-.75); oval(8,-1,3.6,1.25,mint,.27);
        for(let a=0;a<tau-.01;a+=tau/7) oval(4*cos(a),4*sin(a),3.2,1.9,(i+j)%2?cream:accent,a);
        oval(0,0,2.6,2.6,lemon); oval(-.7,-.7,.95,.9,cream);
        c.restore();
      }
    } else {
      for(let x=0;x<100;x+=12.5) {
        box(x,0,5.5,100,accent); box(x+7,0,.8,100,accent);
      }
    }
    for(let y of [0,90]) {
      box(0,y,100,10,base); box(0,y+2,100,3,cream); box(0,y+6,100,1,accent);
      stitches(y+8,cream);
    }
    for(let x of [1,98]) box(x,0,.65,100,'#54244a44');
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=4;
  const material=paint('#ffffff',{map,side:THREE.DoubleSide,shade:.78,rim:.16});
  maps.set(key,material);
  return material;
}

// Parametric surfaces: row zero is the pinned edge. Sleeve underarms have
// two rows at the same height to form a sharp return into the side seam.
function surface(parent,n,m,material,closed=false) {
  const geo=new THREE.BufferGeometry(), pos=new THREE.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3);
  const uv=[], ix=[];
  for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) {
    uv.push(i/n,1-j/m);
    const a=j*(n+1)+i,b=a+n+1;
    if(i<n && j<m) ix.push(a,b,a+1,b,b+1,a+1);
  }
  geo.setIndex(ix); geo.setAttribute('position',pos.setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const mesh=new THREE.Mesh(geo,material);
  mesh.frustumCulled=false; parent.add(mesh);
  return fn=>{
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) fn(pos,j*(n+1)+i,i/n,j/m,j);
    pos.needsUpdate=true; geo.computeVertexNormals();
    if(closed) {
      const nor=geo.attributes.normal;
      for(let j=0;j<=m;j++) {
        const a=j*(n+1),b=a+n;
        nor.setXYZ(b,nor.getX(a),nor.getY(a),nor.getZ(a));
      }
    }
  };
}

const wood = new THREE.BoxGeometry(), hinge = new THREE.CylinderGeometry(1,1,1,10);
function peg(parent) {
  const g=new THREE.Group(); parent.add(g);
  for (let i of [-1,1]) {
    const jaw=new THREE.Mesh(wood,paint(i===1?'#ffbc63':'#e58b4b'));
    jaw.scale.set(.067,.215,.035); jaw.position.set(0,.035,.044*i);
    jaw.rotation.x=i*.19; g.add(jaw);
  }
  const pin=new THREE.Mesh(hinge,paint('#633e51'));
  pin.scale.set(.032,.123,.032); pin.rotation.z=PI/2; pin.position.y=.036; g.add(pin);
  return g;
}

// Sweep a soft, tapered stocking around a bent centreline. The cuff expands
// to fit Pip; the last third curls back down and trails behind his motion.
function stocking(parent,color,tilt) {
  const draw=surface(parent,40,48,print('sock',cream,color),true);
  return (t,fit=0,flop=0)=>{
    const bend=tilt+.11*sin(t*10+tilt)+flop;
    let x=0,y=0,distance=0;
    draw((p,k,u,v,j)=>{
      const a=bend*(.025+ease((v-.145)/.79))+.11*sin(v*PI);
      const tip=max(0,(v-.83)/.17);
      if(!u && j) {
        const next=1.65*(min(v,.83)+.17*sin(PI/2*tip));
        x+=sin(a)*(next-distance); y+=cos(a)*(next-distance); distance=next;
      }
      const radius=(.188+.043*(1-ease((v-.14)*20))+.023*sin(PI*v*3)
        +fit*(.375*(1-ease(v/.6))+.042*sin(v*PI))
        +.012*cos(36*v)+.025*ease((v-.7)/.13)) * cos(PI/2*tip);
      const alpha=(u-.5)*tau, dx=radius*sin(alpha), z=radius*cos(alpha);
      p.setXYZ(k,x+cos(a)*dx,y-sin(a)*dx-.08*fit*cos(alpha)*(1-ease(v/.45)),z);
    });
  };
}

export default class Laundry {
  constructor() {
    this.root=new THREE.Group();
    this.hat=new THREE.Group();
    this.root.visible=this.hat.visible=false;
    this.cap=new THREE.Group(); this.hat.add(this.cap);
    this.bend=stocking(this.cap,red,2.49);
    this.loose=new THREE.Group(); this.root.add(this.loose);
    this.swing=stocking(this.loose,red,1.7);
    this.lines=[];
    // A quick pair of foreground socks frames the approach to the big sheet.
    this.line(1.65,.17,t=>12*(t-11.87),[
      [-2.23,1.05,1.84,'floral',aqua,peach],[-1.37,.83,1,'sock',navy],
      [1.37,.95,1,'sock',red],[2.32,1.2,1.8,'towel',lemon,cream]
    ]);
    this.line(-2.1,-.21,t=>10*(t-12.33),[
      [-2.45,1.22,1.96,'towel',mint,cream],[-1.16,1.34,1.33,'tee',cream,aqua],
      [.04,.84,1.31,'floral',navy,red],[1.61,1.96,1.72,'tee',cream,red]
    ]);
    this.line(1.04,-.045,t=>t<12.7 ? -.9+11*(t-12.7) :
      -.9+2.44*(1-exp(-5*(t-12.7)))+16*max(0,t-13.35),[
      [-2.21,1.66,1.57,'tee',cream,navy],[0,2.67,1.48,'dots',red,cream],
      [2.03,1.23,2.1,'floral',mint,red]
    ],true);
    this.line(-.84,.115,t=>.89+11*(t-14.15),[
      [-2.31,1.21,1.92,'floral',navy,peach],[-1.2,.83,1.52,'towel',lemon,cream],
      [1.59,1.65,1.53,'tee',cream,aqua],[2.88,.84,1.78,'towel',red,peach]
    ],false,true);
  }

  line(z,slope,height,items,catching=false,final=false) {
    const group=new THREE.Group(); this.root.add(group); group.position.z=z;
    const rope=surface(group,128,8,paint('#bf875b',{side:THREE.DoubleSide}));
    let stretch=0, time=0;
    function level(x) {
      const d=min(1,abs(x)/1.46);
      return slope*x+.038*x*x+.026*sin(4*x+6*time)-stretch*(1-d*d*(2-d))*.95;
    }
    const updates=items.map(([cx,w,h,kind,base,accent],index)=>{
      const phase=1.6*index+cx;
      const sock=kind==='sock', tee=kind==='tee', dots=kind==='dots';
      const left=peg(group), right=sock?null:peg(group);
      const item=new THREE.Group(); group.add(item);
      const draw=sock?stocking(item,base,cx<0?1.6:-1.7):surface(item,dots?56:32,32,print(kind,base,accent));
      return t=>{
        const wind=sin(8*t+phase), gust=cos(12*t-phase);
        const spread=sock ? 0 : w*(tee ? .218 : dots ? .483 : .45);
        for(const pin of [left,right]) if(pin) {
          const x=cx+(pin===left?-spread:spread);
          pin.position.set(x,level(x),.025); pin.rotation.z=.21*wind+.13*x;
          if(dots && t>13.35) {
            const dir=pin===left?-1:1, age=t-13.35;
            pin.position.x+=dir*age*2.3;
            pin.position.y+=age*(4-12*age);
            pin.rotation.z+=dir*age*15;
          }
        }
        if(sock) {
          item.position.set(cx,level(cx),0); item.rotation.z=PI+.23*wind;
          item.scale.setScalar(w); draw(t); return;
        }
        const load=stretch/2.4;
        draw((p,k,u,v,j)=>{
          const s=u*2-1, side=abs(s);
          let x=cx+s*w*.5, drop=v*h;
          if(tee) {
            const sleeve=j<=12;
            x=cx+s*w*(sleeve ? .42+.08*ease(v/.31) : .296);
            drop=h*((sleeve?v:v-1/32)+.14*ease((side-.52)/.48)*(sleeve?1:0)
              +.089*(1-ease(side/.31))*(1-ease(v/.27)));
          }
          const fold=sin(17*u+v*2.4+t*4+phase), wave=sin(8*u-6*v+t*8+phase);
          const dy=(.04*gust*s+.041*fold+.055*wave)*v;
          const dx=v*(.14*wind+.065*wave+.035*fold);
          const billow=(.092*fold+.13*wave+.065*sin(32*u+v*4+t*3))*ease(v*5)+.13*sin(PI*v);
          const y=level(x)-drop+dy-.036*(1-ease(side/.49))*(1-v);
          if(dots) {
            // Wide sling: the middle follows Pip, the sides ride up with the
            // rope. A little extra fabric gathers below him under tension.
            const tuck=ease(v)*load;
            p.setXYZ(k,x+dx*(1-load)+s*.13*tuck,y+tuck*(.45-.25*side),
              billow*(1-.53*load)+.12*load*(1-side));
          } else p.setXYZ(k,x+dx,y,billow);
        });
      };
    });
    const single=final?peg(group):null;
    this.lines.push(t=>{
      const y=height(t); group.position.y=y;
      group.visible=y>-6.4 && y<7.2;
      if(!group.visible) return;
      time=t;
      stretch=catching?2.44*(1-exp(-5*max(0,t-12.7)))*(1-ease((t-13.35)/.14)):0;
      rope((p,k,u,v)=>{
        const x=9*u-4.5;
        p.setXYZ(k,x,level(x)+.022*cos(tau*v),.022*sin(tau*v));
      });
      for(const update of updates) update(t);
      if(single) {
        single.position.set(.6,level(.6),.025);
        single.rotation.z=.25*sin(11*t)+.74*ease((t-14.15)/.12);
      }
    });
  }

  pose(t) {
    this.root.visible=t>=11.5 && t<15;
    if(this.root.visible) for(const update of this.lines) update(t);
    const dt=t-14.15, fit=ease((dt+.137)/.137), fly=max(0,t-16);
    this.loose.visible=t>=13.48 && dt<0;
    this.hat.visible=dt>=0 && t<16.5;
    if(!this.hat.visible && !this.loose.visible) return;
    const bounce=sin(23*max(0,dt))*exp(-4*max(0,dt));
    const size=mix(.8,1,fit);
    const prop=dt<0?this.loose:this.cap;
    prop.position.set(mix(.6,-.026+.027*sin(9*t),fit)-1.5*fly,
      .902+min(0,11*dt)-.035*bounce+5.2*fly+8*fly*fly,mix(-.84,.07,fit)+fly);
    prop.scale.set(size,size*(1-.18*bounce+.07*sin(t*8)+fly),size);
    prop.rotation.set(.045,.15*sin(t*8),mix(-PI+.23*sin(10*t),-.084+.07*sin(7*t),fit)-.14*bounce+fly*4);
    const wobble=.47*bounce+.29*sin(t*8)-fly*3.5;
    if(dt<0) this.swing(t,fit,wobble+.79*fit);
    else this.bend(t,fit,wobble);
  }
}
