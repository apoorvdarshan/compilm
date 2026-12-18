import * as THREE from 'three'
import {paint} from './paint.js'

const {sin, cos, sqrt, PI, abs, max, min, pow} = Math
const mix = (a,b,u) => a+(b-a)*u
const clamp = x => min(1,max(0,x))
const V = (x,y,z) => new THREE.Vector3(x,y,z)
const ginger = '#ff9638', milk = '#fff2cf', amber = '#da571e', ink = '#441e2a'
const line = {ink:true}, soft = {shade:.55}
const sphere = new THREE.SphereGeometry(1,32,22)
function group(parent,x=0,y=0,z=0) {
  const g = new THREE.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}
function mesh(parent,geo,c,opts) {
  const m = new THREE.Mesh(geo,paint(c,opts))
  parent.add(m)
  return m
}
function oval(parent,c,x,y,z,w,h,d,opts) {
  const m=mesh(parent,sphere,c,opts)
  m.position.set(x,y,z)
  m.scale.set(w,h,d)
  return m
}
function texture(w,h,draw) {
  const el=document.createElement('canvas')
  el.width=w
  el.height=h
  draw(el.getContext('2d'))
  const map=new THREE.CanvasTexture(el)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return map
}
function coat(ctx) {
  // Coordinates are longitude and latitude in thousandths of a radian.
  ctx.translate(1024,512)
  ctx.scale(1024/(1000*PI),1024/(1000*PI))
  function patch(color,d) {
    ctx.fillStyle=color
    ctx.fill(new Path2D(d))
  }
  ctx.fillStyle=ginger
  ctx.fillRect(-3150,-1580,6300,3160)
  for (let i=-3;i<=3;i++) {
    const x=i*820
    ctx.save()
    ctx.translate(x,0)
    patch(amber,'M-235 -1575 Q-180 -690 -40 -510 Q10 -435 55 -543 Q155 -827 235 -1575Z')
    ctx.restore()
  }
  for(const s of [-1,1]){
    ctx.save()
    ctx.scale(s,1)
    patch('#e46721','M250 -1380 Q220 -825 355 -638 Q416 -560 440 -660 L535 -1380Z')
    patch(amber,'M2180 -390 Q1500 -360 1000 -154 Q916 -110 1030 -100 Q1550 -55 2180 -130Z')
    patch(amber,'M2330 -5 Q1630 -12 1120 140 Q1010 196 1150 210 Q1730 248 2330 232Z')
    patch(milk,'M-5 -444 C105 -380 42 145 365 270 Q546 354 827 328 L761 387 Q957 370 1100 305 Q963 490 746 587 Q943 586 1010 550 Q684 864 575 1575 L-5 1575Z')
    const blush=ctx.createRadialGradient(715,615,55,715,615,243)
    blush.addColorStop(0,'#ff8770')
    blush.addColorStop(1,'rgba(255,110,74,0)')
    ctx.scale(1,.82)
    ctx.fillStyle=blush
    ctx.fillRect(450,350,540,540)
    ctx.restore()
  }
}
function iris(c) {
  c.translate(512,512)
  const disc=(x,y,r,color)=>{
    c.beginPath()
    c.arc(x,y,r,0,2*PI)
    c.fillStyle=color
    c.fill()
  }
  c.fillStyle='#fff9e4'
  c.fillRect(-512,-512,1024,1024)
  disc(0,0,290,'#192837')
  const g=c.createLinearGradient(0,-235,0,264)
  g.addColorStop(0,'#0c2832')
  g.addColorStop(.56,'#166049')
  g.addColorStop(.9,'#6db94d')
  g.addColorStop(1,'#d3ea69')
  disc(0,0,269,g)
  for(let j=0;j<72;j++){
    c.rotate(PI/36)
    c.fillStyle='rgba(227,255,174,.16)'
    c.beginPath()
    c.moveTo(-5,254)
    c.lineTo(0,207+24*sin(j*7.1))
    c.lineTo(5,254)
    c.fill()
  }
  disc(0,-13,209,'#130f21')
  disc(-89,-120,56,'#fffef5')
  disc(-154,-43,17,'#fff')
  disc(131,127,23,'#cafefe')
  c.fillStyle='#fff'
  c.fill(new Path2D('M101 -155 Q105 -108 140 -106 Q106 -101 101 -61 Q95 -101 60 -106 Q96 -109 101 -155'))
}
let furMap,eyeMap

// Reusable patch with fixed topology. The callbacks write into the same buffers every frame.
function patch(parent,c,n,m,opts) {
  const geo=new THREE.BufferGeometry(), indices=[]
  const pos=new THREE.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3)
  const uv=new THREE.BufferAttribute(new Float32Array((n+1)*(m+1)*2),2)
  geo.setAttribute('position',pos)
  geo.setAttribute('uv',uv)
  for(let j=0;j<m;j++) for(let i=0;i<n;i++) {
    const a=j*(n+1)+i,b=a+n+1
    indices.push(a,a+1,b,b,a+1,b+1)
  }
  geo.setIndex(indices)
  const obj=mesh(parent,geo,c,opts)
  obj.frustumCulled=false
  return function update(fn) {
    for(let j=0,k=0;j<=m;j++) for(let i=0;i<=n;i++,k++){
      const u=i/n,v=j/m
      const [x,y,z,s=u,t=v]=fn(u,v)
      pos.setXYZ(k,x,y,z)
      uv.setXY(k,s,t)
    }
    pos.needsUpdate=uv.needsUpdate=true
    geo.computeVertexNormals()
  }
}
function ribbon(parent,c,n=16,sides=10,opts=line) {
  const update=patch(parent,c,sides,n,opts)
  const tangent=V(),normal=V(),axis=V()
  const positions=Array.from({length:n+1},()=>V())
  return (curve,radius,up=[0,0,1])=>{
    for(let j=0;j<=n;j++) positions[j].set(...curve(j/n))
    axis.set(...up)
    update((u,v)=>{
      const j=Math.round(v*n),p=positions[j]
      if(!u) {
        tangent.subVectors(positions[min(n,j+1)],positions[max(0,j-1)]).normalize()
        normal.crossVectors(axis,tangent).normalize()
        axis.crossVectors(tangent,normal)
      }
      const r=radius(v),a=r*cos(2*PI*u),b=r*sin(2*PI*u)
      return [p.x+normal.x*a+axis.x*b,p.y+normal.y*a+axis.y*b,p.z+normal.z*a+axis.z*b]
    })
  }
}
const width=y=>.456*(1-.105*y)*sqrt(max(0,1-y*y))
const face=(x,y)=>.376*sqrt(max(0,1-(y/.356)**2-(x/(.456*(1-.105*y/.356)))**2))
function ear(head,s) {
  const g=group(head,s*.291,.194,-.033)
  // Nested, rounded triangular shells, rolled ginger rim and scooped concha.
  function shell(c,scale,depth,bulge) {
    patch(g,c,48,26,{side:THREE.DoubleSide})((u,v)=>{
      const h=sin((v-.5)*PI),r=sqrt(max(0,1-h*h))*(1-.69*h)
      const x=.072*h+.138*r*sin(2*PI*u)
      return [s*(.037+x*scale),.077+.181*h*scale,depth+bulge*r*cos(2*PI*u)]
    })
  }
  shell(ginger,1,0,.091)
  shell('#f77558',.74,.052,.055)
  shell('#ffac89',.54,.072,.042)
  for(let i=0;i<3;i++) ribbon(g,milk,12,10,soft)(
    u=>[s*(-.049+.031*i+u*(.081-.022*i)),.016+.016*i+u*(.047+.016*i)+.021*sin(PI*u),.106+.015*u],
    u=>.029*(1-u))
  ribbon(g,amber,12,10,soft)(u=>[s*(.1+.053*u),.213+.085*u,.013],u=>.025*(1-u))
  return g
}
function eye(head,s) {
  const update=patch(head,'#ffffff',44,24,{map:eyeMap,unlit:true})
  const lid=ribbon(head,ink,40),lower=ribbon(head,ink,40),brow=ribbon(head,'#80301e',24)
  return (blink,gx,gy,pupil,b)=>{
    const pt=(u,v)=>{
      const a=(u-.5)*PI,h=cos(a),dx=sin(a)
      const dy=h*mix(2*v-1,.19,blink)
      const x=.188*s+.145*dx,y=-.015+.162*dy+.006*s*dx
      const z=face(x,y)+.009+.066*(1-dx*dx-dy*dy)
      return [x,y,z,.5+(dx-.245*gx+.079*s)*.349/pupil,.5+(dy-.243*gy)*.349/pupil]
    }
    update(pt)
    lid(u=>pt(u,1),u=>.002+(.011+.003*s*(2*u-1))*pow(sin(PI*u),.48))
    lower(u=>pt(u,0),u=>.002+.003*sin(PI*u))
    brow(u=>{
      const x=s*(.083+.166*u),y=.189+.033*sin(PI*u)+b*.061*(2*u-1)-.013*u
      return [x,y,face(x,y)+.008]
    },u=>.0001+.018*pow(sin(PI*u),.48)*(1.22-.6*u))
  }
}
function muzzle(head) {
  for(const s of [-1,1]){
    oval(head,milk,s*.057,-.129,.35,.084,.059,.046,soft)
    for(let i=0;i<3;i++) oval(head,'#bd6641',s*(.084+i*.014),-.131+.011*(i%2),.393-.004*i,.004,.004,.003,line)
    for(let i=0;i<3;i++) ribbon(head,'#723631',20,8)(
      u=>[s*(.164+(.372-.029*i)*u),-.177-.016*i+(.061-.051*i)*u-.026*u*u+.009*sin(PI*u),.308-.014*i-.137*u],
      u=>.004*(1-u**2))
    for(let i=0;i<2;i++) ribbon(head,ginger,16,12,{})(
      u=>[s*(.345+.144*u),-.079-.064*i+(.043-.035*i)*u*u,-.045+.007*u],
      u=>.065*(1-u*u))
  }
  const nose=group(head,0,-.101,.396)
  for(const s of [-1,1]) oval(nose,'#aa3942',s*.012,0,0,.028,.019,.018,soft).rotation.z=s*.64
  oval(nose,'#ffb199',-.009,.008,.017,.012,.005,.002,line)
  const chin=oval(head,milk,0,-.166,.304,.116,.068,.081,soft)
  const mouth=patch(head,ink,32,10,line),lip=ribbon(head,ink,32)
  const tongue=patch(head,'#ff787b',26,8,soft)
  return (open,smile)=>{
    chin.position.y=-.166-.034*open
    chin.scale.y=.061+.026*open
    function point(u,v) {
      const f=sin((u-.5)*PI),q=1-f*f
      return [(.076+.011*open+.016*smile)*f,
        -.154+.026*smile*f*f+.014*q**6*(1-v*open)-.09*open*v*sqrt(max(0,q)),
        .399-.003*f*f-.023*open*v**2*q]
    }
    mouth((u,v)=>point(u,1-v))
    lip(u=>point(u,0),u=>.001+.006*pow(sin(PI*u),.3))
    tongue((u,v)=>{
      const [x,y,z]=point(.5+.213*(u*2-1),1)
      return [x,y+open*(.036*v-.004)*sin(PI*u),z+.003+.016*open*v*sin(PI*u)]
    })
  }
}
function paw(parent,back) {
  const g=group(parent)
  oval(g,milk,0,0,0,.093,.099,.085)
  for(let j=-1;j<=1;j++) {
    oval(g,milk,j*.048,.061-.01*abs(j),.009,.047,.057,.066)
    oval(g,'#ff9b86',j*.047,.075-.01*abs(j),.069,.021,.021,.01,soft)
  }
  oval(g,'#f38375',0,-.01,.081,.043,.031,.009,soft)
  if(back) g.scale.setScalar(1.12)
  return g
}
function striped(tail) {
  return texture(16,512,c=>{
    c.fillStyle=ginger
    c.fillRect(0,0,16,512)
    c.fillStyle=amber
    for(const y of tail?[90,169,248,327,406]:[264,335]) c.fillRect(0,y,16,tail?35:27)
    c.fillStyle=milk
    c.fillRect(0,0,16,tail?88:116)
  })
}
let limbMap,tailMap
export default class Kitten {
  constructor() {
    this.root=new THREE.Group()
    furMap??=texture(2048,1024,coat)
    eyeMap??=texture(1024,1024,iris)
    limbMap??=striped(false)
    tailMap??=striped(true)
    const head=this.head=group(this.root,0,.225,0)
    patch(head,'#ffffff',112,68,{map:furMap})((u,v)=>{
      const a=(u-.5)*2*PI,b=(v-.5)*PI
      return [width(sin(b))*sin(a),.356*sin(b),.376*cos(a)*cos(b)]
    })
    this.mouth=muzzle(head)
    const body=this.body=group(this.root,0,-.284,-.036)
    oval(body,ginger,0,0,0,.246,.326,.219)
    oval(body,milk,0,-.016,.087,.197,.285,.153)
    for(const s of [-1,1]) for(let i=0;i<2;i++)
      patch(body,amber,24,6,{side:THREE.DoubleSide})((u,v)=>{
        const y=.01-.094*i-.04*u+.032*(2*v-1)*sin(PI*u)
        const a=1.83*(u-.66),r=sqrt(1-(y/.326)**2)
        return [s*.248*r*cos(a),y,.221*r*sin(a)]
      })
    this.sides=[-1,1].map(s=>({
      s,ear:ear(head,s),eye:eye(head,s),
      arm:ribbon(this.root,'#ffffff',32,16,{map:limbMap}),
      leg:ribbon(this.root,'#ffffff',24,16,{map:limbMap}),
      hand:paw(this.root,false),foot:paw(this.root,true)
    }))
    this.tail=ribbon(this.root,'#ffffff',96,20,{map:tailMap})
    this.tip=oval(this.root,milk,0,0,0,.055,.055,.055)
    this.pose(0)
  }
  pose(t,p={}) {
    const {reach=0,letGo=0,blink=0,gazeX=0,gazeY=0,pupil=1,brow=0,open=0,smile=.65,
      headX=0,headY=0,headZ=0,feet=0,flail=0,ears=0,tail=0}=p
    this.head.rotation.set(headX,headY,headZ,'YXZ')
    this.mouth(open,smile)
    for(const {s,ear,eye,hand,arm,leg,foot} of this.sides) {
      eye(blink,gazeX,gazeY,max(.48,pupil),brow)
      ear.rotation.z=s*(ears*(ears<0?1.1:.25)+.033*sin(4*t+s))
      ear.rotation.y=s*(.19+.07*sin(3*t+s))
      const r=reach*(s>0?1-.83*letGo:1)
      const loose=flail*(1-r**8),swing=loose*sin(16*t+s),lift=clamp(2*r-1),hug=sin(PI*r)
      const x=s*(.222+.191*r+.248*sin(PI*lift)+.094*swing+.17*loose)
      const y=-.458+.248*min(1,2*r)+1.01*lift+.189*swing
      const z=.125+.272*hug+.115*r+.08*swing
      hand.position.set(x,y,z)
      hand.rotation.set(.47*r,s*(2.95*(1-clamp(r*2))-.46*r),s*(1-r)*2.92+swing)
      arm(u=>[mix(s*.124,x,u)+s*(.071+.165*lift)*sin(PI*u),
        mix(-.205,y,u)-.09*hug*sin(PI*u),mix(.025,z,u)-.055*sin(PI*u)],
        u=>.092-.023*u)
      const kick=flail*sin(17*t-s)
      const fx=s*(.139+.049*feet+.091*flail),fy=-.606+.172*feet+.079*kick,fz=.068+.196*feet
      foot.position.set(fx,fy,fz)
      foot.rotation.set(1.51-.93*feet+.48*kick,s*.17,-s*.19)
      leg(u=>[mix(s*.115,fx,u)+s*.038*sin(PI*u),mix(-.376,fy,u)-.086*feet*sin(PI*u),
        mix(-.054,fz,u)],u=>.119-.032*u,[1,0,0])
    }
    const swish=.22*sin(t*3.8)+tail
    const path=v=>{
      const u=1.44*v-.44*v*v
      return [-.76*sin(2.08*u)+.15*swish*u*u,-.404-.164*sin(PI*u)+
        (.735+.16*swish)*u**3+.047*sin(8*t-5*u)*u,
        -.162-.246*sin(PI*u)+.19*swish*u*u]
    }
    this.tail(path,u=>.086-.031*u)
    this.tip.position.set(...path(1))
  }
}
