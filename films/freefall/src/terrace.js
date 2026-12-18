import * as T from 'three'
import { paint } from './paint.js'

const V = (x,y,z) => new T.Vector3(x,y,z)
const { sin, cos, PI } = Math, tau = 2*PI
const iron = '#342c41', gold = '#efab46', milk = '#ffebb3', teal = '#22868a'
const cube = new T.BoxGeometry(), sphere = new T.SphereGeometry(1,10,7)
const pebble = new T.SphereGeometry(1,7,4)
const colors = new Map()
function color(hex) {
  if (!colors.has(hex)) colors.set(hex,new T.Color(hex))
  return colors.get(hex)
}

// Bake the static detail into a single indexed mesh per moving part.
class Batch {
  p=[]; n=[]; c=[]; i=[]
  add(g,h,pos,scale,rot) {
    const {position:p,normal:n}=g.attributes, base=this.p.length/3
    const v=V(), col=color(h)
    for(let j=0;j<p.count;j++) {
      v.fromBufferAttribute(p,j)
      if(scale) v.multiply(scale)
      if(rot) v.applyQuaternion(rot)
      if(pos) v.add(pos)
      this.p.push(v.x,v.y,v.z)
      v.fromBufferAttribute(n,j)
      if(scale) v.divide(scale)
      if(rot) v.applyQuaternion(rot)
      v.normalize()
      this.n.push(v.x,v.y,v.z)
      this.c.push(col.r,col.g,col.b)
    }
    if(g.index) for(const j of g.index.array) this.i.push(base+j)
    else for(let j=0;j<p.count;j++) this.i.push(base+j)
  }
  face(h,a,b,c,d) {
    const normal=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const base=this.p.length/3, col=color(h)
    for(const v of d?[a,b,c,d]:[a,b,c]) {
      this.p.push(v.x,v.y,v.z)
      this.n.push(normal.x,normal.y,normal.z)
      this.c.push(col.r,col.g,col.b)
    }
    this.i.push(base,base+1,base+2)
    if(d) this.i.push(base,base+2,base+3)
  }
  box(h,x,y,z,w,u,d) {this.add(cube,h,V(x,y,z),V(w,u,d))}
  oval(h,v,w,u=w,d=w,roll=0) {
    this.add(w<.045?pebble:sphere,h,v,V(w,u,d),roll?new T.Quaternion().setFromAxisAngle(V(0,0,1),roll):null)
  }
  line(h,r,points,smooth=true) {
    const path=new T.CatmullRomCurve3(points.map(v=>v.isVector3?v:V(...v)))
    this.add(new T.TubeGeometry(path,smooth?points.length*3:points.length-1,r,r<.02?5:8),h)
  }
  finish(parent,name) {
    const g=new T.BufferGeometry()
    for(const [key,data] of [['position',this.p],['normal',this.n],['color',this.c]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,3))
    g.setIndex(this.i)
    const mesh=new T.Mesh(g,paint('#ffffff',{vertexColors:true,side:T.DoubleSide}))
    mesh.name=name
    parent.add(mesh)
    return mesh
  }
}

function stage(name) {
  const root=new T.Group(), motions=[]
  root.name=name
  let seed=5021
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  root.userData.update=t=>{for(const move of motions) move(t)}
  return {root,motions,rand}
}

// Folded blade, with a raised spine and an irregular, scalloped margin.
function leaf(b,p,dir,size,rand,light) {
  const axis=dir.clone().normalize()
  const across=axis.clone().cross(V(.18,1,-.38)).normalize()
  const up=across.clone().cross(axis)
  const h=(light?['#77b83d','#9acb43','#48a55a']:['#10715a','#137f60','#2b9651'])[Math.floor(rand()*3)]
  let last
  for(let j=0;j<=6;j++) {
    const t=j/6, w=[.03,.37,.44,.5,.39,.29,.005][j]*size
    const m=p.clone().addScaledVector(axis,t*size).addScaledVector(up,size*(.26*sin(PI*t)-.14*t*t))
    const rim=m.clone().addScaledVector(up,-w*.32)
    const row=[rim.clone().addScaledVector(across,-w),m,rim.addScaledVector(across,w)]
    if(last) {
      b.face(h,last[0],row[0],row[1],last[1])
      b.face(h,last[1],row[1],row[2],last[2])
      if(j<5) b.face(light?'#bcda61':'#57ad61',last[1].clone().addScaledVector(up,.002),
        row[1].clone().addScaledVector(up,.002),last[1].clone().addScaledVector(across,.04*size))
    }
    last=row
  }
}

const blooms=[
  ['#af184e','#f22d50','#ff584c','#ff8665'],
  ['#9d1859','#df176b','#ff4390','#ff80a1'],
  ['#ce382a','#ff5836','#ff8356','#ffad73']
]
function flower(b,p,r,normal,palette,rand) {
  const a=normal.clone().cross(V(0,1,0)).normalize(), d=normal.clone().cross(a)
  const phase=rand()*tau
  for(let j=0;j<5;j++) {
    const angle=phase+tau*j/5, len=r*(.85+rand()*.23)
    const at=(u,v,w)=>p.clone().addScaledVector(a,len*(u*cos(angle)-v*sin(angle)))
      .addScaledVector(d,len*(u*sin(angle)+v*cos(angle))).addScaledVector(normal,len*w)
    const l=at(.56,-.43,.14), m=at(.68,0,.09), right=at(.56,.43,.14)
    const h=palette[rand()<.5?1:2]
    b.face(palette[0],p,l,m,right)
    b.face(h,l,at(.91,-.32,.35),at(1,.02,.38),m)
    b.face(palette[2],m,at(1,.02,.38),at(.88,.34,.31),right)
    b.face(palette[3],at(.91,-.32,.35),at(1,.02,.38),at(.84,-.16,.31))
  }
  b.oval('#ffcc42',p.clone().addScaledVector(normal,.12*r),.17*r)
}

function garden(s,x,y,z,r,kind) {
  const b=new Batch(), {rand}=s
  b.oval('#195542',V(0,.08*r,0),r,.45*r,r*.78)
  for(let i=0;i<47;i++) {
    const angle=i*2.4, lift=rand(), v=V(cos(angle),lift*1.45-.39,sin(angle))
    leaf(b,v.clone().multiplyScalar(.46*r),v,r*(.48+.52*rand()),rand,lift>.42||rand()<.27)
  }
  for(let i=0;i<7;i++) {
    const a=i*2.4, radius=i===0?0:.75*r
    const p=V(radius*cos(a),r*(i===0?1.6:.55+.81*rand()),radius*sin(a))
    b.line('#428638',.026*r,[V(),V(p.x*.6,p.y*.65,p.z*.45),p])
    const palette=blooms[i%3===1?(kind+1)%3:kind]
    b.oval(palette[0],p,.233*r,.19*r,.23*r)
    for(let j=0;j<10;j++) {
      const h=1-1.34*j/10, w=Math.sqrt(1-h*h), a=j*2.4
      const n=V(w*cos(a),h,w*sin(a))
      flower(b,p.clone().addScaledVector(n,.23*r),r*(.15+.094*rand()),n,palette,rand)
    }
    for(let j=0;j<3;j++)
      b.oval(palette[2],p.clone().add(V((rand()-.5)*r*.55,.3*r,(rand()-.5)*r*.46)),r*.065,r*.12,r*.065,rand()-.5)
  }
  for(let j=0;j<6;j++) {
    const e=j%2?1:-1
    const tip=V(e*r*(1.03+rand()*.36),r*(.55+rand()*.91),r*(rand()-.5))
    const start=V(.46*r*e,.14*r,0)
    b.line('#59943c',.009,[start,tip],false)
    for(let k=0;k<6;k++) {
      const p=start.clone().lerp(tip,.28+.14*k)
      leaf(b,p,V(k%2?-.9:.9,.7,.24),r*(.38-k*.029),rand,true)
    }
  }
  const m=b.finish(s.root,'Geraniums')
  m.position.set(x,y,z)
  const phase=rand()*tau
  s.motions.push(t=>{m.rotation.z=.035*sin(3*t+phase)+.016*sin(4.7*t+phase); m.rotation.x=.018*cos(2*t+phase)})
}

function vine(s,x,y,z,len,sign,depth,overEdge=false) {
  const b=new Batch(),{rand}=s,phase=rand()*tau
  const path=t=>V(sign*(.11*sin(t*6)+.09*t),-len*t,depth*Math.min(1,t*5)+.045*sin(PI*t))
  const stem=Array.from({length:13},(_,i)=>path(i/12))
  if(overEdge) {
    stem.unshift(V(sign*.1,.06,-.74),V(-sign*.1,.005,-.48),V(.025,.018,-.24))
    for(let j=0;j<9;j++) {
      const p=V(.065*sin(j),.015,-.08*j)
      b.line('#39653b',.009,[p,V(.015,.004,p.z)],false)
      leaf(b,p,V(j%2?1:-1,.34,.38),.21+rand()*.1,rand,j%3!==1)
    }
  }
  b.line('#39653b',.012,stem)
  for(let i=0;i<len*13;i++) {
    const t=i/(len*13), p=path(t)
    leaf(b,p,V(i%2?1:-1,-rand(),.38+rand()),(.13+.14*rand())*(1-.55*t),rand,i%3!==1)
    if(i%5===2) flower(b,p.clone().add(V(0,0,.054)),.073,V(.1,.3,.95).normalize(),blooms[1],rand)
  }
  const m=b.finish(s.root,'Trailing leaves')
  m.position.set(x,y,z)
  s.motions.push(t=>{m.rotation.z=(overEdge?.019:.04)*sin(2.9*t+phase)})
}

// Circular wheel-thrown pots and the elongated balcony box share a stepped profile.
function vessel(b,x,y,z,r,h,stretch) {
  const profile=[
    [0,0,'#783a35'],[.68,0,'#b14931'],[.75,.035,'#ec7442'],[.75,.115,'#99402e'],
    [.71,.13,'#ce5132'],[.75,.18,'#ed7040'],[.81,.42,'#f7844c'],[.88,.69,'#bf492d'],
    [.9,.73,'#903738'],[.91,.77,'#dd6034'],[1,.80,'#ff9960'],[1,.95,'#ffbd7a'],
    [.97,1,'#ffab6b'],[.86,1,'#a94431'],[.85,.9,'#5a302c'],[0,.9]
  ]
  for(let i=0;i<profile.length-1;i++) {
    const [a,u,c]=profile[i],[d,v]=profile[i+1]
    const at=(angle,rad,lift)=>V(x+(stretch+rad*r)*cos(angle),y+h*lift,z+rad*r*sin(angle))
    for(let j=0;j<64;j++) {
      const f=j*tau/64,g=(j+1)*tau/64
      b.face(c,at(f,a,u),at(f,d,v),at(g,d,v),at(g,a,u))
    }
  }
  // Painted garland and slip dots.
  for(let j=0;j<(stretch?13:9);j++) {
    const count=stretch?13:9, angle=(j+.5)*PI/count
    const mark=(q,t,offset=.009)=>V(x+(stretch+r*(.69+.275*t)+offset)*cos(q),y+t*h,z+(r*(.69+.275*t)+offset)*sin(q))
    b.line(milk,.009,[mark(angle-PI/count/2,.65),mark(angle,.54),mark(angle+PI/count/2,.65)])
    b.oval(milk,mark(angle,.405),.04,.052,.025)
    b.oval(teal,mark(angle,.405,.024),.026,.037,.018)
  }
}

function pot(s,b,x,z,r,kind) {
  const h=r*1.75
  for(const [k,c] of [[1.39,'#e9c392'],[1.15,'#d9a678'],[.94,'#ab7059']])
    b.oval(c,V(x+.11*r,.001,z+.05*r),r*k,.004/k,r*k*.79)
  vessel(b,x,.006,z,r,h,0)
  garden(s,x,h*.97,z,r*.92,kind)
  vine(s,x-.44*r,h,z+r,h*.85,-1,.04)
}

function curl(b,x,y,z,r,sign) {
  const points=[]
  for(let j=0;j<=24;j++) {
    const a=j*.285, w=r*(1-.032*j)
    points.push(V(x+sign*w*cos(a),y+w*sin(a),z))
  }
  b.line(iron,.022,points,false)
  b.oval(gold,points.at(-1),.04)
}

export function planter() {
  const s=stage('Suspended garden'), b=new Batch()
  // Cropped balcony above the alley. Two wrought-iron slings pass behind the
  // foliage and curl up under the box; the hooked paws sit on its front lip.
  b.box('#bb684e',0,1.57,-1.77,7.8,.22,1.82)
  b.box('#ffe1a0',0,1.71,-.84,7.8,.16,.28)
  b.box('#ffb56e',0,1.56,-.84,7.8,.13,.18)
  b.box(milk,0,1.49,-.81,7.8,.046,.23)
  b.box('#d38f64',0,1.44,-.89,7.8,.064,.11)
  for(let j=-8;j<=8;j++){
    const x=j*.43
    b.box(iron,x,2.68,-.97,.047,1.85,.047)
    b.box(gold,x,1.9,-.97,.091,.075,.085)
    b.line(iron,.018,[[x,2.07,-.97],[x+.14,2.22,-.97],[x+.215,2.48,-.97],[x+.29,2.22,-.97],[x+.43,2.07,-.97]])
  }
  for(const y of [1.96,2.037,2.87]) b.box(iron,0,y,-.97,7.8,.046,.056)
  vessel(b,0,0,-.42,.42,.65,.98)
  // Rounded lower grip projects to the contact plane.
  b.line('#b94c32',.044,[[-1.27,.045,-.38],[-1.09,.045,-.18],[-.64,.045,-.076],[0,.045,-.044],[.64,.045,-.076],[1.09,.045,-.18],[1.27,.045,-.38]])
  b.box('#b94c32',0,.025,-.067,.83,.05,.134)
  for(const e of [-1,1]) {
    const x=e*1.12
    b.box(iron,x,1.312,-.949,.095,.4,.085)
    b.box(gold,x,1.398,-.94,.146,.076,.12)
    b.line(iron,.034,[[x,.78,-.87],[x+.38*e,1.24,-.88],[x+.52*e,1.46,-.88]])
    curl(b,x+.171*e,1.244,-.88,.166,-e)
    b.oval(gold,V(x,1.14,-.946),.061)
    b.line(iron,.042,[[x,1.18,-.96],[x,.94,-.8],[x,.03,-.73],[x,-.036,-.48],[x,.012,-.19],[x,.39,-.155],[x,.53,-.125]])
    b.oval(gold,V(x,.53,-.125),.06)
    curl(b,e*1.255,.39,-.16,.135,-e)
    vine(s,e*1.08,.67,-.15,e===1?.85:1.12,e,.052)
    vine(s,e*1.24,.66,-.24,.57,-e,.065)
  }
  for(let i=-2;i<=2;i++) garden(s,i*.509,.62,-.42,(i%2?.387:.318),Math.abs(i)%2)
  // Tuck overhanging leaves behind the paw plane while keeping a curved silhouette.
  for(const m of s.root.children) {
    const pos=m.geometry.attributes.position
    for(let i=0;i<pos.count;i++) {
      const z=pos.getZ(i)+m.position.z
      if(z>-.125) pos.setZ(i,-.125+.082*Math.tanh((z+.125)/.082)-m.position.z)
      const x=pos.getX(i)+m.position.x
      if(Math.abs(x)>1.27) pos.setX(i,Math.sign(x)*(1.27+.08*Math.tanh((Math.abs(x)-1.27)/.08))-m.position.x)
    }
  }
  b.finish(s.root,'Terracotta and forged brackets')
  for(let i=0;i<12;i++) {
    const petal=new Batch()
    petal.oval(blooms[i%2][2],V(),.031,.05,.013)
    const m=petal.finish(s.root,'Petal'), side=i%2?1:-1, offset=s.rand(), speed=.215+.12*s.rand()
    s.motions.push(t=>{
      const f=(offset+t*speed)%1
      m.position.set(side*(.84+f*.36+.14*sin(f*11+i)),.82-f*3.9,-.21+.13*sin(8*f+i))
      m.rotation.set(13*f+i,7*f,18*f+i)
      m.scale.setScalar(Math.min(1,f*14,(1-f)*8))
    })
  }
  s.root.userData.update(0)
  return s.root
}

function feather(b,x,z,a,r) {
  const at=(u,w,y)=>V(x+r*(u*cos(a)-w*sin(a)),y+.009+r*.09*u*u,z+r*(u*sin(a)+w*cos(a)))
  b.oval('#d9b98b',V(x+.3*r,.001,z),.48*r,.002,.123*r)
  for(let j=0;j<10;j++) {
    const f=j/10,g=f+.1
    for(const e of [-1,1]) {
      const edge=t=>at(t+.083*sin(t*PI),(.026*t*t+e*.155*sin(t*PI)**.72),.003)
      b.face(e===1?'#fff9ed':'#c8cada',at(f,.026*f*f,0),edge(f),edge(g-(j===6?.052:0)),at(g,.026*g*g,0))
    }
  }
  b.line('#fff8d9',.005,[at(-.19,0,0),at(.42,.005,.004),at(.94,.022,.006)])
}

function rail(b) {
  for(const y of [.18,1.14,1.24]) b.box(iron,6.73,y,-1.13,10.54,y===1.24?.09:.041,.095)
  b.box('#905b43',6.73,1.294,-1.13,10.54,.027,.118)
  curl(b,1.5,1.57,-1.13,.27,1)
  b.line(iron,.036,[[1.5,1.2,-1.13],[1.87,1.7,-1.13],[2.19,1.88,-1.13],[2.55,1.71,-1.13],[2.9,1.26,-1.13]])
  b.oval(gold,V(2.19,1.94,-1.13),.071,.113,.071)
  for(let i=0;i<14;i++) {
    const x=1.5+i*.78
    b.box(iron,x,.68,-1.13,.061,1.36,.061)
    for(const y of [.095,.23,1.07,1.34]) b.box(gold,x,y,-1.13,.093,.053,.093)
    b.oval(iron,V(x,1.43,-1.13),.082,.103,.082)
    if(i===13) break
    for(const e of [-1,1]) {
      const mid=x+.39
      b.line(iron,.022,[[mid,.19,-1.13],[mid+.21*e,.46,-1.13],[mid+.29*e,.73,-1.13],[mid+.16*e,.92,-1.13],[mid+.055*e,.82,-1.13],[mid+.13*e,.749,-1.13]])
      b.oval(gold,V(mid+.13*e,.749,-1.13),.038)
    }
    b.oval(teal,V(x+.39,1.031,-1.13),.061,.096,.061)
  }
}

function stonework(s,b,side) {
  const {rand}=s, center=side*5.575, edge=-side*.85
  // Continuous mitred mouldings wrap around the exposed end of the tower.
  const layers=[
    [.017,0,'#fff6dd'],[0,.026,'#ffdda4'],[0,.175,'#efbe83'],[.069,.208,'#cd855b'],
    [.11,.22,'#ae6547'],[.11,.254,'#ffe6b3'],[.043,.281,'#ffd89f'],[.043,.324,'#e6ad7d'],
    [.112,.363,'#ffcf95'],[.17,.435,'#bd7354'],[.18,.485,'#a45c45'],[.199,.67,'#ffdfa4'],
    [.137,.699,'#efb471'],[.137,.766,'#c77443'],[.239,.82,'#a15541'],[.24,.87,'#d57935'],
    [.24,.96,'#f3a335'],[.24,1.34,'#ffbc4b'],[.24,5.3]
  ]
  const corners=([r,y])=>[V(-6.425+r+center,-y,.75-r),V(6.425-r+center,-y,.75-r),
    V(6.425-r+center,-y,-3+r),V(-6.425+r+center,-y,-3+r)]
  b.face('#ffebc4',...corners(layers[0]))
  for(let i=1;i<layers.length;i++) {
    const p=corners(layers[i-1]), q=corners(layers[i])
    for(let j=0;j<4;j++) {
      const k=(j+1)%4
      b.face(layers[i-1][2],p[j],q[j],q[k],p[k])
    }
  }
  for(let i=0;i<37;i++) b.box('#ffdda6',edge+side*(.315+i*.339),-.551,.605,.192,.213,.124)
  for(let i=0;i<10;i++) b.box('#ffdda6',edge+side*.145,-.551,.096-i*.307,.124,.213,.174)
  // Local glazed tile stencil: a sun with four olive leaves.
  for(let i=0;i<25;i++) {
    const x=edge+side*(.51+i*.49)
    b.oval('#ba6231',V(x,-1.18,.514),.073,.073,.013)
    b.oval(milk,V(x,-1.18,.521),.054,.054,.012)
    for(const e of [-1,1]) for(const d of [-1,1])
      b.oval(i%2?'#db6331':teal,V(x+.098*e,-1.18+.071*d,.513),.079,.031,.009,.61*d*e)
  }
  for(let i=0;i<13;i++) {
    const x=edge+side*(.58+i*.98)
    b.box('#d3b493',x,0,-1.125,.011,.002,3.716)
    b.box('#ce9b77',x,-.105,.75,.009,.146,.002)
    b.box('#fffae2',x+.012,0,-1.125,.011,.002,3.716)
  }
  for(let i=0;i<4;i++) b.box('#d6b598',center,0,.16-i*.91,12.816,.0017,.01)
  for(let i=0;i<490;i++) {
    const x=edge+side*(.045+rand()*6), z=.704-rand()*3.64, w=.004+.036*rand()**3
    b.face(rand()<.52?'#eace9f':'#fff6da',V(x,.001,z),V(x+w,.001,z+.008),V(x+w*1.5,.001,z-.008))
    if(i%3===0) b.oval(i%2?'#efbd85':'#ffedbb',V(x,-.046-.11*rand(),.75),w,.003+.007*rand(),.002)
  }
  for(const start of [.34,1.93,4.37]) {
    const x=edge+side*start
    b.line('#cc976d',.005,[[x,-.12,.75],[x-.014,-.084,.75],[x+.02,-.064,.75],[x+.011,-.026,.75],[x+.028,0,.733],[x+.04,.001,.67],[x+.013,.001,.656],[x+.07,.001,.579]],false)
    b.face('#e5bc8e',V(x+.04,.002,.67),V(x+.092,.002,.662),V(x+.031,.002,.662))
  }
  // Sun-bleached corner quoins and deep, louvred windows a floor below the rim.
  // The same tower motif on the opposite side of the frame bookends the flight.
  for(let j=0;j<10;j++){
    const width=j%2?.32:.49
    const x=edge+side*(.24+width*.5)
    b.box('#ea963a',x,-1.58-.39*j,.511,width,.387,.024)
    b.box('#ffd37b',x,-1.56-.39*j,.52,width,.353,.039)
    b.box('#ffe29c',x,-1.4-.39*j,.541,width,.027,.015)
  }
  for(let j=0;j<2;j++) {
    const x=edge+side*(2.06+j*3.41)
    b.box('#d87438',x+.07,-3.36,.52,2.15,2.84,.027)
    b.box('#ffe3a4',x,-3.25,.556,2.14,2.81,.082)
    b.box('#ac5940',x,-3.34,.613,1.86,2.6,.049)
    b.box('#ffedc5',x,-1.81,.66,2.36,.124,.316)
    b.box('#f4b468',x,-1.93,.635,2.26,.092,.195)
    b.box('#e29c5f',x,-2.01,.608,2.13,.077,.119)
    b.box('#533347',x,-3.37,.65,1.78,2.47,.046)
    for(const e of [-1,1]){
      const u=x+e*.442
      b.box('#18515f',u,-3.37,.68,.846,2.39,.072)
      for(let k=0;k<16;k++) {
        const y=-2.346-k*.133
        b.box('#237880',u,y,.725,.663,.111,.034)
        b.box('#449e96',u,y-.046,.746,.663,.022,.041)
      }
      for(const a of [-1,1])b.box('#318987',u+a*.377,-3.37,.743,.081,2.39,.087)
      for(const v of [-2.23,-3.35,-4.5])b.box('#389a91',u,v,.739,.83,.117,.1)
      for(const v of [-2.5,-4.28]){
        b.box(iron,u+.32*e,v,.795,.26,.045,.036)
        b.oval(gold,V(u+.26*e,v,.82),.021)
      }
    }
  }
}

function terrace(side) {
  const s=stage(side<0?'Launch cornice':'Home balcony'), b=new Batch()
  stonework(s,b,side)
  if(side>0) rail(b)
  pot(s,b,side*2.25,-.28,side>0?.43:.55,0)
  pot(s,b,side*3.33,-.66,.42,1)
  pot(s,b,side*1.54,side>0?-.1:-.79,side>0?.235:.32,1)
  for(let i=0;i<7;i++) vine(s,side*(1.41+i*.227),.048,.792,.52+s.rand()*1.14,i%2?1:-1,.014,true)
  for(let i=0;i<26;i++) {
    const x=side*(.69+2.39*s.rand()), z=.63-s.rand()*.92
    b.oval('#cf885e',V(x+.012,.003,z),.042,.004,.027)
    b.oval(blooms[i%2][2],V(x,.012,z),.043,.012,.027,s.rand()*.39)
  }
  if(side<0) {
    feather(b,-.71,.45,-.27,.38)
    feather(b,.28,-.46,-.93,.245)
    feather(b,-1.2,.17,2.62,.27)
  }
  b.finish(s.root,'Travertine, stucco and faience')
  s.root.userData.update(0)
  return s.root
}

export function ledge() { return terrace(-1) }
export function balcony() { return terrace(1) }
