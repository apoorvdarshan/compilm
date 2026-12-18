import * as THREE from 'three'
import { paint } from './paint.js'

const {sin,cos,PI,sqrt,max,min,abs}=Math
const clamp=x=>min(1,max(0,x))
const ink={ink:true}, lit={shade:.45}, flat={unlit:true}
const plum='#251936', navy='#293165'
const cache=new Map()
function group(parent,x=0,y=0,z=0){
  const g=new THREE.Group()
  parent.add(g); g.position.set(x,y,z); return g
}
function mesh(parent,geo,color,opt){
  const m=new THREE.Mesh(geo,paint(color,opt))
  parent.add(m); return m
}
// Parametric surfaces, oriented by du x dv.
function grid(n,m,fn){
  const g=new THREE.BufferGeometry(),idx=[]
  const pos=new THREE.BufferAttribute(new Float32Array(3*(n+1)*(m+1)),3)
  g.setAttribute('position',pos)
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const a=i+j*(n+1),b=a+n+1
    idx.push(a,a+1,b,b,a+1,b+1)
  }
  g.setIndex(idx)
  g.drawSurface=f=>{
    let k=0
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)pos.setXYZ(k++,...f(i/n,j/m))
    pos.needsUpdate=true
    g.computeVertexNormals()
  }
  if(fn)g.drawSurface(fn)
  return g
}
function shared(key,make){
  if(!cache.has(key))cache.set(key,make())
  return cache.get(key)
}
function oval(parent,color,x,y,z,w,h,d,rz=0,rx=0,ry=0,opt){
  const o=mesh(parent,shared('oval',()=>new THREE.SphereGeometry(1,28,18)),color,opt)
  o.scale.set(w,h,d); o.position.set(x,y,z); o.rotation.set(rx,ry,rz)
  return o
}
function colored(key,n,m,fn){
  return shared(key,()=>{
    const cols=[]
    const geo=grid(n,m,(u,v)=>{
      const [x,y,z,c]=fn(2*PI*u,(v-.5)*PI)
      cols.push(c.r,c.g,c.b)
      return [x,y,z]
    })
    geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3))
    const normals=geo.attributes.normal
    for(let j=0;j<=m;j++){
      const a=j*(n+1),b=a+n
      const mid=new THREE.Vector3().fromBufferAttribute(normals,a)
        .add(new THREE.Vector3().fromBufferAttribute(normals,b)).normalize()
      for(const i of [a,b])normals.setXYZ(i,mid.x,mid.y,mid.z)
    }
    return geo
  })
}
const C=x=>new THREE.Color(x)
function skull(u,v,h=0){
  const f=cos(v)*(1-.085*sin(v))
  return [(.636+h)*sin(u)*f,(.57+h)*sin(v),(.58+h)*cos(u)*f]
}
function stroke(parent,color,r,fn,opt=ink){
  const g=grid(28,8)
  const obj=mesh(parent,g,color,opt)
  obj.frustumCulled=false
  const draw=f=>g.drawSurface((u,v)=>{
    const [x,y,z]=f(u),[a,b]=f(u+.001)
    const t=Math.atan2(b-y,a-x),w=r*(.04+.96*sin(u*PI)**.46)
    return [x-w*sin(t)*cos(2*PI*v),y+w*cos(t)*cos(2*PI*v),z-w*sin(2*PI*v)]
  })
  if(fn)draw(fn)
  return draw
}
function eye(head,s){
  const map=(x,y,z=0)=>{
    const bulge=.108*max(0,1-x*x-y*y)**.72
    return skull(s*.448+x*.405,.068+y*.475,.009+bulge+z)
  }
  function disc(c,r,d,opt){
    const g=grid(52,12),o=mesh(head,g,c,opt)
    o.frustumCulled=false
    return (x=0,y=0,k=1)=>g.drawSurface((u,v)=>{
      const a=2*PI*u,b=r*v*k
      return map(x+sin(a)*b,y+cos(a)*b,d)
    })
  }
  disc('#47416f',1.045,-.003)()
  disc('#fff9e8',1,0,{shade:.22})()
  const ring=disc('#341e40',.655,.003,flat),iris=disc('#814568',.596,.005,lit)
  const pupil=disc('#20152c',.527,.007,flat),glint=disc('#ffffff',.164,.009,flat)
  const dot=disc('#ffdfce',.07,.01,flat)
  const lid=grid(56,24),lower=grid(56,18)
  for(const g of [lid,lower])mesh(head,g,'#6179ca').frustumCulled=false
  const lash=stroke(head,plum,.014),brow=stroke(head,navy,.029)
  return (blink,gx,gy,k,act,smile)=>{
    k=min(1.26,max(.32,k))
    let x=gx*.27-s*.15,y=gy*.28-.024
    const pull=min(1,(.995-.655*k)/Math.hypot(x,y))
    x*=pull; y*=pull
    ring(x,y,k); iris(x,y,k); pupil(x,y+.042*k,k)
    glint(x-.21*k,y+.237*k,k);dot(x+.238*k,y-.16*k,k)
    const arc=a=>-.155+.23*a*a+.42*smile*(1-a*a)
    const edge=a=>sqrt(max(0,1-a*a))*((.995-(1-s*a)*.165*max(0,act))*(1-blink)+arc(a)*blink)
    lid.drawSurface((u,v)=>{
      const a=u*2-1,b=edge(a)
      return map(a,b+(sqrt(max(0,1-a*a))-b)*v,.014)
    })
    lower.drawSurface((u,v)=>{
      const a=u*2-1,h=sqrt(max(0,1-a*a))
      return map(a,-h+h*(1+arc(a))*blink*v,.014)
    })
    lash(u=>map(u*2-1,edge(u*2-1),.016))
    brow(u=>{
      const a=s*(2*u-1)
      return skull(s*(.535+.33*a),.672+.069*sin(PI*u)+.213*act*a-.086*act,.026)
    })
  }
}
// Both mandibles hinge at the commissure. A curved ridge hooks the upper tip down.
function bill(head,anchors){
  const hinge=group(head,0,-.189,.508)
  const top=group(hinge),low=group(hinge)
  anchors.beak=group(top,0,-.065,.355)
  anchors.lowerBeak=group(low,0,-.065,.303)
  const shells=[]
  for(const s of [1,-1]){
    const g=colored('bill'+s,48,36,(a,v)=>{
      const t=(sin(v)+1)/2,r=cos(v),b=cos(a)
      // Colour the inside of the shell itself, so a smile bends the lining too.
      const col=C(s>0?'#ffcf48':'#ff9e36').lerp(C('#f07022'),t*t*.76)
      col.lerp(C(s>0?'#54172d':'#732039'),clamp((-b-.12)*7)*clamp((.961-t)*23))
      return [.182*r*(1.19-.62*t)*sin(a),
        s*r*(b>0?b*(s>0?.143:.085):.006*b)-.065*t*t+.014*r*sin(a)**2,
        (s>0?.355:.303)*t,col]
    })
    // Positive Z is the longitudinal axis.
    if(s===1&&!g.userData.flipped){
      const idx=g.index.array
      for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]]
      g.computeVertexNormals();g.userData.flipped=true
    }
    const shell=g.clone()
    mesh(s>0?top:low,shell,'#ffffff',{vertexColors:true})
    shells.push([shell,g.attributes.position])
    oval(top,'#ffe6b1',s*.049,.115,.088,.068,.052,.084,-s*.22)
    oval(top,'#9b4828',s*.112,.097,.147,.021,.009,.027,-s*.68)
  }
  const tongue=oval(low,'#ff7975',0,.008,.174,.091,.033,.078,0,.28)
  const lip=stroke(top,'#873734',.009)
  const gape=grid(40,14)
  mesh(hinge,gape,'#58132c',{side:THREE.DoubleSide}).frustumCulled=false
  return (open,smile)=>{
    top.rotation.x=-open*.59
    low.rotation.x=.056+open*1.03
    tongue.scale.y=.005+.031*clamp(open*2.6)
    tongue.position.y=-.014+.022*clamp(open*2.6)
    const curve=x=>(.047*smile-.018)*(1-open)*(x/.165)**2
    gape.drawSurface((u,v)=>{
      const a=PI*(u-.5),b=THREE.MathUtils.lerp(low.rotation.x,top.rotation.x,v)
      const x=.149*sin(a)*(1-.115*sin(v*PI))
      const z=.122+.064*cos(a)-.043*sin(v*PI),t=z/(.303+.052*v)
      const y=-.065*t*t+.014*(x/.165)**2+curve(x)+.022*(v-.5)
      return [x,y*cos(b)-z*sin(b),z*cos(b)+y*sin(b)]
    })
    for(const [shell,base] of shells){
      const pos=shell.attributes.position
      for(let i=0;i<pos.count;i++)pos.setY(i,base.getY(i)+curve(base.getX(i)))
      pos.needsUpdate=true
      shell.computeVertexNormals()
    }
    lip(u=>{
      const v=2.02*(u-.5),t=(cos(v)+1)*.5
      const x=.182*sin(v)*(1.19-.62*t)
      return [x,-.065*t*t+.014*abs(sin(v))+curve(x),.355*t+.003]
    })
  }
}
// Span along +X, chord along Z. Taper and sweep are built into each feather.
function feather(parent,c,x,y,z,l,w,h,sweep=0,curl=0){
  const g=shared(`f${sweep},${curl}`,()=>grid(32,20,(u,v)=>{
    const t=(1-cos(PI*u))/2,r=sin(PI*u)*(1.19-.42*t),a=-v*2*PI
    return [t,r*cos(a)+curl*t*t,r*sin(a)+sweep*t*t]
  }))
  const o=mesh(parent,g,c)
  o.scale.set(l,h,w);o.position.set(x,y,z);return o
}
function wing(root,s){
  const mirror=group(root); mirror.scale.x=s
  const g=group(mirror),fan=group(g,.4,0,.03)
  const prim=[]
  for(let i=0;i<8;i++){
    const f=feather(fan,['#262957','#30366e','#394681','#424e90'][i>>1],
      -.06,-.021*i,.086-.046*i,1.28-.052*i-.006*i*i,.146,.066,-.36,.73)
    prim.push(f)
  }
  for(let j=0;j<2;j++){
    const side=group(g);side.scale.y=j===0?1:-1
    for(let i=0;i<6;i++){
      const f=feather(side,i<2?'#5565ad':'#617bc1',.135,.062,.118-i*.064,
        1.02-.088*i,.156,.082,-.3,.46)
      f.rotation.y=i*.095
    }
    for(let i=0;i<5;i++){
      const f=feather(side,'#829be0',-.06,.097,.156-i*.087,
        .935-.102*i,.156,.095,-.24,.38)
      f.rotation.y=i*.115
    }
  }
  feather(g,'#829be0',-.218,0,.014,1.065,.351,.189)
  return (spread,flap)=>{
    const fold=1-spread
    g.position.set(.49+.077*fold,-.036,.137)
    g.rotation.set(-1.57*fold-.46*spread,1.528*fold+.065,flap*(1.18*spread+.1)-.302*fold,'YZX')
    g.scale.set(.727+.273*spread,1,.78+.22*spread)
    fan.rotation.z=-flap*.31*spread
    prim.forEach((f,i)=>{f.rotation.y=i*(.028+.085*spread)-.098; f.position.y=-.013*i*spread})
  }
}
function foot(root,s,anchors){
  const leg=group(root,s*.246,-.686,0)
  oval(leg,'#e86c62',0,-.15,0,.054,.158,.059)
  const cuff=oval(leg,'#6a83c7',0,-.018,-.012,.148,.129,.168)
  const pad=group(leg,0,-.245,0)
  anchors[s<0?'footL':'footR']=group(pad,0,-.069,.05+.179*.84)
  anchors[s<0?'toeL':'toeR']=group(pad,0,-.036,.399)
  oval(pad,'#f3836a',0,0,.025,.112,.065,.129)
  for(let i=-1;i<=1;i++){
    const toe=group(pad,i*.046,0,.05)
    toe.rotation.y=.43*i
    const d=i===0?.179:.145
    oval(toe,'#ff8870',0,-.014,d*.84,.05,.055,d)
    oval(toe,'#ffb592',0,-.023,d*1.706,.03,.028,.046,0,.29)
  }
  oval(pad,'#e86c62',0,.005,-.084,.047,.048,.113)
  return (feet,stride)=>{
    leg.rotation.x=1.36*feet-.72*stride*s
    const tuck=clamp((feet-.81)/.18)
    leg.position.y=-.686+.085*max(0,stride*s)+.169*feet*feet+.093*tuck
    leg.position.z=-.178*feet*feet
    leg.scale.setScalar(1-.28*tuck)
    cuff.scale.z=.168-.06*feet
    pad.rotation.x=-leg.rotation.x*(1-feet)+feet*1.47
  }
}
function scarf(root){
  const knot=group(root,-.391,.014,-.585)
  const neck=mesh(root,shared('band',()=>grid(72,20,(u,v)=>{
    const a=2*PI*u,b=2*PI*v,r=.067*cos(b)-.011*cos(2*b+.4*sin(a*3))
    return [(.65+r)*sin(a),-.083+.082*sin(b)-.054*cos(a)+.033*sin(a),(.714+r)*cos(a)-.033]
  })),'#f43b2e')
  neck.geometry.computeBoundingSphere()
  oval(knot,'#d52628',0,0,0,.153,.135,.14,.46)
  oval(knot,'#ff4931',-.045,0,.037,.112,.139,.107,-.51)
  const tails=[0,1].map(i=>{
    const g=grid(48,12),o=mesh(knot,g,'#ffffff',{side:THREE.DoubleSide,vertexColors:true})
    const cols=[]
    for(let j=0;j<=12;j++)for(let n=0;n<=48;n++){
      const color=C(n===42||n===41?'#ffb24a':i?'#fc422a':'#d72328')
      cols.push(color.r,color.g,color.b)
    }
    g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3))
    o.frustumCulled=false
    return g
  })
  return (t,w)=>tails.forEach((g,i)=>g.drawSurface((u,v)=>{
    const b=(v-.5)*(.168+i*.063)*(.69+.58*sin(PI*u))
    const a=u*(.81+i*.369)-.077*(1-abs(v*2-1))*u**5
    const wave=sin(8*u-10*t+2*i)*(.046+.061*w)*u
    return [-a*(.29+.4*i)+b*w+wave,-(.56-.23*i)*a+a*w*(1.33+i*.24)+b*(1-.56*w)+wave,
      -a*(.86+.12*i-.59*w)+wave*.67+b*.57+.038*cos(v*2*PI)*sin(PI*u)]
  }))
}
export default class Pip{
  constructor(){
    const root=this.root=new THREE.Group()
    // Anchors follow the rig; screen left and right as seen in the rest pose.
    this.anchors={}
    const body=colored('belly',96,72,(a,v)=>{
      const y=sin(v),r=cos(v)*(1-.088*y)
      const c=C('#8099de').lerp(C('#4861ac'),clamp(y*2+.43))
        .lerp(C('#40d7cc'),clamp(y*2.7+.18))
      const bib=cos(a)*cos(v)*.86-y*.51
      c.lerp(C('#c6dcf4').lerp(C('#ffefcf'),clamp((bib-.66)*2.6)),clamp((bib-.549)*6.2)*clamp((.2-y)*9))
      return [.683*sin(a)*r,-.167+.661*y,.712*cos(a)*r*(1-.26*max(0,y)**2)-.052+.122*y,c]
    })
    mesh(root,body,'#ffffff',{vertexColors:true})
    const head=this.head=group(root,0,.43,.115)
    mesh(head,colored('head',96,64,(a,v)=>[...skull(a,v),
      C('#819ef0').lerp(C('#596ec4'),clamp(.43-sin(v)))
        .lerp(C('#32cbca'),clamp((-sin(v)-.419)*3.7))]),'#ffffff',{vertexColors:true})
    this.eyes=[-1,1].map(s=>eye(head,s))
    this.beak=bill(head,this.anchors)
    this.crest=group(head,0,.507,-.052)
    for(const i of [-1,1,0]){
      const f=feather(this.crest,i?'#7993e3':'#92acfc',i*.079,0,i?-.03:.052,
        i?.31:.408,.102,.081,-.27,-.97)
      f.rotation.set(0,1.03+i*.81,i?.632:.82,'YZX')
    }
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const a=.72+i*.127
        const [x,y,z]=skull(s*a,-.326+(i%2)*.072,.004)
        oval(head,'#adc2ff',x,y,z,.021,.038,.008,-s*.52,.31,s*a,lit)
      }
      for(let j=0;j<2;j++)stroke(root,j?'#34538b':'#207994',.021,u=>{
        const a=s*(.093+1.49*u),v=.26-.094*j+.173*u-.07*sin(u*PI),r=cos(v)*(1-.088*sin(v))
        return [(.69*r)*sin(a),-.167+.661*sin(v),.72*r*cos(a)*(1-.26*sin(v)**2)-.052+.122*sin(v)]
      },lit)
    }
    this.wings=[-1,1].map(s=>wing(root,s))
    this.feet=[-1,1].map(s=>foot(root,s,this.anchors))
    this.scarf=scarf(root)
    this.tail=group(root,0,-.318,-.395)
    for(let i=-3;i<=3;i++){
      const f=feather(this.tail,abs(i)===3?'#647ac3':'#394581',i*.046,-.017*abs(i),0,
        .89-.016*i*i,.136,.056,0,.23)
      f.rotation.y=PI/2-i*.154
    }
    this.pose(0)
  }
  pose(t,p={}){
    const {flap=0,spread=0,asym=0,blink=0,wink=0,gazeX=0,gazeY=0,pupil=1,
      brow=0,open=0,smile=0,headX=0,headY=0,headZ=0,feet=0,stride=0,wind=0,tuft=0}=p
    this.head.rotation.set(headX,headY,headZ,'YXZ')
    // Pigeons crane forward when they look down. Keep the bill clear of the bib.
    const nod=clamp(headX/.65)
    this.head.position.set(.075*sin(headY)*nod,.43+.066*nod,.115+.35*nod**1.48)
    const fold=p.crestFold||0
    this.crest.rotation.x=tuft+.11*sin(8*t)+wind*.22*sin(18*t)-.39*fold
    this.crest.scale.set(1-.23*fold,1-.80*fold,1-.45*fold)
    for(let i=0;i<2;i++){
      this.eyes[i](clamp(blink+i*wink),gazeX,gazeY,pupil,brow,smile)
      this.wings[i](spread,flap+(i*2-1)*asym)
      this.feet[i](feet,stride)
    }
    this.beak(open,smile)
    this.scarf(t,wind)
    this.tail.rotation.x=-.516+feet*.61+.07*flap
    this.tail.scale.x=.81+.32*spread
  }
}
