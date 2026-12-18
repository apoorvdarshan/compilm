import * as THREE from 'three'
import { paint } from './paint.js'

// The facing houses use their own little coordinate system: along the street
// (towards the lens), up, and out from the plaster. Bake one mesh per storey.
const TAU = Math.PI * 2
const colour = hex => new THREE.Color(hex)
const mix = (a,b,f) => colour(a).lerp(colour(b),f)
const ink = '#372642', ivory = '#ffefbf'
const plaster = ['#ffbd75','#ff8870','#ffe098','#f8ae99','#ffc055','#ff9e71','#ffeaaf','#ef8071']
const shutters = ['#218686','#277885','#3d9381','#577a9d','#40786c','#41617d','#58a587','#286e79']
const canvas = ['#ef5040','#16a69f','#e44a58','#ff9727','#2aa0ad']
const rand = seed => () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296)

class Storey {
  constructor(house, index) {
    Object.assign(this,house)
    this.r = rand(364273 * (index+11) + 811073*this.id)
    // Stagger the striped canopies, especially on the nearest two houses.
    this.canopy = (index*4 + this.id*5) % 9 < 4
    this.xyz = []
    this.rgb = []
    this.indices = []
    this.tones = new Map()
  }
  tone(c) {
    if (!this.tones.has(c)) {
      const col = colour(c)
      // Blue skylight on the shaded row, warm bounce underneath.
      if (this.sign < 0) col.multiply(new THREE.Color(.70,.78,.98)).lerp(colour('#7263a9'),.14)
      if (this.id%4 > 1) col.lerp(colour('#ffd7c1'),this.id%4 === 2 ? .08 : .18)
      this.tones.set(c,col)
    }
    return this.tones.get(c)
  }
  face(points,c,top=c) {
    const k=this.xyz.length/3
    for(let i=0;i<points.length;i++) {
      const [u,y,h]=points[i], col=this.tone(i<2 ? c : top)
      this.xyz.push(this.sign*(this.x-h),y,u)
      this.rgb.push(col.r,col.g,col.b)
      if(i>=2) this.indices.push(k,k+i-1,k+i)
    }
  }
  panel(a,b,y,Y,z,c,top=c) {
    this.face([[a,y,z],[b,y,z],[b,Y,z],[a,Y,z]],c,top)
  }
  block(a,b,y,Y,z,Z,c,shade=mix(c,ink,.48),light=mix(c,ivory,.42)) {
    this.panel(a,b,y,Y,Z,c)
    for(const u of [a,b]) this.face([[u,y,z],[u,y,Z],[u,Y,Z],[u,Y,z]],shade,c)
    this.face([[a,Y,z],[b,Y,z],[b,Y,Z],[a,Y,Z]],light)
    this.face([[a,y,z],[b,y,z],[b,y,Z],[a,y,Z]],shade)
  }
  rod(A,B,r,c,n=5) {
    const p=new THREE.Vector3(...A), q=new THREE.Vector3(...B)
    const d=q.clone().sub(p).normalize()
    const e=new THREE.Vector3(0,1,0)
    if(Math.abs(d.y)>.95) e.set(1,0,0)
    const x=e.cross(d).normalize().multiplyScalar(r), y=d.clone().cross(x)
    let last
    for(let i=0;i<=n;i++){
      const a=i*TAU/n, v=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
      const pair=[v.clone().add(p).toArray(),v.clone().add(q).toArray()]
      if(last) this.face([...last,pair[1],pair[0]],v.y>r*.3 ? mix(c,ivory,.16) : c)
      last=pair
    }
  }
  path(pts,r,c) {
    for(let j=1;j<pts.length;j++) this.rod(pts[j-1],pts[j],r,c,4)
  }
  // Lathed pots, buds, and tufts. The rings are hand-selected colour stops.
  lathe(u,y,h,rings,n=9,ratio=1) {
    let prev
    for(const [dy,r,c] of rings){
      const points=Array.from({length:n},(_,j)=>[u+r*Math.cos(j*TAU/n),y+dy,h+ratio*r*Math.sin(j*TAU/n)])
      if(prev) for(let j=0;j<n;j++){
        const k=(j+1)%n
        this.face([prev[j],prev[k],points[k],points[j]],Math.sin((j+.5)*TAU/n)<0 ? mix(c,ink,.38) : c,c)
      }
      prev=points
    }
  }
  spot(u,y,h,r,c,ratio=1) {
    this.lathe(u,y,h,[[-r*.86,0],[0,r,mix(c,ink,.34)],[r*.82,.56*r,c],[r,.01,mix(c,ivory,.32)]],5,ratio)
  }
  garden(u,y,h,s,trail) {
    const pot=this.r()>.32?'#dc6241':'#349596'
    const rim=mix(pot,ivory,.35)
    this.lathe(u,y,h,[[0,.13*s],[.27*s,.192*s,pot],[.28*s,.22*s,rim],[.34*s,.22*s,pot],[.35*s,.18*s,ivory],[.33*s,0,ink]])
    const flower=this.r()>.4?'#ff3246':'#e32877'
    if(!trail && this.r()<.38){
      // A spiky agave breaks up the round geranium silhouettes.
      for(let i=0;i<18;i++){
        const a=i*2.4,r=s*(.13+.29*this.r()),x=Math.sin(a),z=Math.cos(a)
        const P=[u,y+.31*s,h],Q=[u+r*x,y+1.16*s-r*1.34,h+r*z]
        const mid=k=>[u+r*x*.47+k*z*s,y+.56*s,h+r*z*.47-k*x*s]
        this.face([P,mid(.085),Q,mid(0)],'#236256','#55a46c')
        this.face([P,mid(0),Q,mid(-.085)],'#318269',i%2?'#afd55e':'#8cc56e')
      }
      return
    }
    for(let i=0;i<11;i++){
      const a=i*2.4, r=.19*s, H=.4+this.r()*.23
      const p=[u+r*Math.cos(a),y+H*s,h+r*Math.sin(a)]
      this.spot(...p,(.09+this.r()*.06)*s,i%3===0?'#96bd48':'#33935e')
      if(i%3===0){
        this.rod([u,y+.32*s,h],p,.014*s,'#2c6450')
        for(let j=0;j<4;j++) this.spot(p[0]+s*.066*Math.cos(j*2),p[1]+s*(.115+.04*(j%2)),p[2]+s*.06*Math.sin(j*2),s*.074,j===1?'#ff7866':flower)
      }
    }
    if(trail) for(let k=-1;k<=1;k++) {
      const count=7+Math.floor(this.r()*10)
      let last=[u,y+.44*s,h]
      for(let j=0;j<count;j++){
        const p=[u+s*(k*(.17+.007*j)+.07*Math.sin(j*.65+k)), y+s*(.42-j*.078), h+s*(.29+.06*Math.sin(j*.58+k))]
        this.rod(last,p,.013,'#267354',3)
        const direction=j%2?1:-1, len=s*(.18-.1*j/count)
        const tip=[p[0]+direction*len,p[1]-len*.89,p[2]+len*.48]
        const fold=[p[0]+direction*len*.6,p[1]-len*.28,p[2]+len*.36]
        this.face([p,fold,tip,[p[0]+direction*.12*len,p[1]-len*.8,p[2]]],'#165947','#408f42')
        this.face([p,fold,tip,[tip[0],p[1]+len*.13,p[2]]],'#3b945a',j%3?'#60ad43':'#bacf4c')
        last=p
      }
    }
  }
  blind(a,b,y,Y,h,H) {
    const c=this.green, edge=mix(c,ink,.54), gleam=mix(c,ivory,.21)
    const plane=(l,r,B,T,d,C,D=C)=>this.face([[a+(b-a)*l,B,h+(H-h)*l+d],[a+(b-a)*r,B,h+(H-h)*r+d],
      [a+(b-a)*r,T,h+(H-h)*r+d],[a+(b-a)*l,T,h+(H-h)*l+d]],C,D)
    plane(0,1,y,Y,0,edge)
    for(let j=0;j<18;j++) {
      const v=y+.06+j*(Y-y-.12)/18
      plane(.08,.92,v,v+(Y-y-.12)/20,.018,c,gleam)
      plane(.08,.92,v,v+(Y-y-.12)/20,-.012,mix(edge,c,.28),c)
    }
    for(const l of [0,.9]) plane(l,l+.1,y,Y,.025,edge,c)
    for(const v of [y,(y+Y)*.5,Y-.09]) plane(0,1,v,v+.09,.026,c,gleam)
    this.face([[b,y,H-.05],[b,y,H+.026],[b,Y,H+.026],[b,Y,H-.05]],edge)
  }
  window(u,w,base,top,closed) {
    const a=u-w/2,b=u+w/2
    const trim=mix(this.wall,ivory,.68)
    this.panel(a-.15,b+.11,base-.12,top+.08,.013,this.shadow)
    this.block(a-.1,b+.1,base,top+.12,.018,.072,trim)
    this.panel(a,b,base,top,.074,'#31405c','#272442')
    const glass=this.r()>.24?'#398799':'#ffb462'
    for(const x of [a,u]) {
      const l=x+.042,r=x+w/2-.038
      this.panel(l,r,base+.05,top-.07,.08,glass,'#182b49')
      this.face([[l,top-.7,.081],[r,top-1,.081],[r,top-.75,.081],[l,top-.45,.081]],mix(glass,ivory,.16))
      this.block(l,r,top-.74,top-.69,.082,.097,trim)
    }
    this.block(u-.023,u+.023,base,top,.08,.1,trim)
    this.block(a-.18,b+.18,top+.08,top+.16,.02,.16,ivory)
    this.block(a-.16,b+.16,base-.1,base,.01,.22,trim)
    for(const k of [-1,1]){
      const l=u+k*w*.5, angle=closed?Math.PI:.13+this.r()*.68
      const r=l+k*w*.5*Math.cos(angle), H=.147+w*.5*Math.sin(angle)
      if(!closed) this.face([[l,base,.021],[r-H*.36,base-H*.63,.021],[r-H*.36,top-H*.63,.021],[l,top,.021]],this.shadow)
      this.blind(l,r,base+.025,top,.147,H)
    }
  }
  rail(a,b,y,d) {
    const iron='#38304a'
    for(const [u,h,U,H] of [[a,d,b,d],[a,.02,a,d],[b,d,b,.02]]) {
      const n=Math.ceil(Math.hypot(U-u,H-h)/.23)
      const p=(i,v)=>[u+(U-u)*i/n,y+v,h+(H-h)*i/n+.045*Math.sin(v*4.6)]
      for(const v of [.09,.65,.76]) this.rod(p(0,v),p(n,v),v===.76?.032:.017,iron)
      for(let i=0;i<=n;i++) {
        this.path([p(i,0),p(i,.28),p(i,.64),p(i,.77)],.017,iron)
        if(i<n && this.id%4<3) {
          const curl=[]
          for(let j=0;j<=9;j++){
            const t=j*.78
            curl.push(p(i+.5-.49*Math.cos(t)*(1-j*.048),.38+.205*Math.sin(t)*(1-j*.06)))
          }
          this.path(curl,.013,iron)
        }
      }
    }
  }
  terrace(u,w,d) {
    const a=u-w/2,b=u+w/2,c=mix(this.wall,ivory,.63)
    this.face([[a-.51*d,-d*1.35,.006],[b-.51*d,-d*1.35,.006],[b,0,.006],[a,0,.006]],this.shadow)
    for(const x of [a+.23,b-.23]) {
      this.rod([x,-.6,.04],[x,-.11,d*.84],.054,this.shadow)
      this.block(x-.072,x+.072,-.66,-.1,0,.14,c)
    }
    this.block(a,b,-.17,-.04,0,d,c,this.shadow)
    this.block(a-.06,b+.06,-.06,.015,0,d+.052,ivory,mix(c,ink,.39))
    this.rail(a+.035,b-.035,.01,d-.03)
    const k=this.r()>.5?1:-1
    this.garden(u+k*(w*.5-.36),.02,d-.245,.95+this.r()*.41,false)
    if(this.r()>.37) {
      const pos=u-k*(w*.5-.42)
      this.block(pos-.2,pos+.2,.58,.62,d-.08,d+.23,ink)
      this.garden(pos,.62,d+.05,.92,true)
    }
  }
  lantern(u,y) {
    const dark='#47364d'
    this.block(u-.075,u+.075,y-.26,y+.11,0,.085,dark)
    this.path([[u,y-.2,.08],[u,y+.035,.14],[u,y+.12,.28],[u,y+.1,.42],[u,y,.47]],.029,dark)
    this.lathe(u,y,.47,[[-.54,.001],[-.46,.115,dark],[-.42,.091,'#ae6756'],
      [-.18,.148,'#ffdc8b'],[-.16,.184,dark],[-.055,.065,'#386062'],[0,.03,dark]],6)
    for(let j=0;j<6;j++){
      const x=Math.cos(j*TAU/6),z=Math.sin(j*TAU/6)
      this.rod([u+x*.095,y-.44,.47+z*.095],[u+x*.15,y-.17,.47+z*.15],.012,dark,3)
    }
  }
  awning(u,w,y,d) {
    const c=canvas[Math.floor(this.r()*canvas.length)],a=u-w/2,b=u+w/2
    const shade=mix(c,ink,.29)
    this.face([[a-d*.46,y-1.43*d,.032],[b-d*.46,y-1.43*d,.032],[b,y,.032],[a,y,.032]],this.shadow)
    for(const x of [a,b]) this.rod([x,y-1.1,.06],[x,y-.54,d],.022,ink)
    const n=9
    for(let i=0;i<n;i++){
      const l=a+w*i/n,r=a+w*(i+1)/n, stripe=i%2?ivory:c
      const p=(x,t)=>[x,y-.56*t-.088*Math.sin(t*Math.PI),.07+t*d]
      for(let j=0;j<5;j++){
        const t=j/5,T=(j+1)/5
        this.face([p(l,t),p(r,t),p(r,T),p(l,T)],stripe,mix(stripe,ivory,.15))
      }
      const hem=[p(l,1),p(r,1)]
      for(let j=0;j<=7;j++) hem.push([r-j*(r-l)/7,y-.69-.085*Math.sin(j*Math.PI/7),d+.07+.025*Math.sin(j*.9)])
      this.face(hem,i%2?'#ffd59c':shade,stripe)
    }
  }
  build(material) {
    const {a,b,r,wall,pitch}=this
    const u=(a+b)/2+.22*(r()-.5),w=1.29+r()*.38
    const balcony=r()<.64, awning=this.canopy
    if(r()<.27) this.green=mix(this.green,'#2c475c',.5)
    const base=balcony?.06:.68+r()*.18, top=pitch-.83
    // Underpaint, flecks of worn lime, odd exposed courses of brick.
    const bounce=mix(wall,ivory,.16)
    this.panel(a,b,-.22,.34,0,wall,bounce)
    this.panel(a,b,.34,top-.1,0,bounce,mix(wall,this.shadow,.23))
    this.panel(a,b,top-.1,pitch-.22,0,mix(wall,this.shadow,.23),wall)
    for(let j=0;j<24;j++){
      const l=a+.14+(b-a-.55)*r(),v=r()*(pitch-.2),len=.04+.28*r()
      this.face([[l,v,.002],[l+len,v+.005,.002],[l+len*.85,v+.015+.064*r(),.002],[l+.016,v+.052,.002]],mix(wall,r()>.58?ivory:this.shadow,.24))
    }
    if(this.id%3!==1){
      this.block(a,b,-.24,-.19,0,.056,mix(wall,ivory,.28))
      this.panel(a,b,-.31,-.24,.004,this.shadow)
    }
    const drain=b-.13
    this.panel(drain-.12,drain+.04,-.22,pitch-.22,.007,this.shadow)
    this.rod([drain,-.22,.085],[drain,pitch-.22,.085],.061,mix(wall,ink,.37),8)
    for(const y of [.3,top]) this.rod([drain,y,.085],[drain,y+.064,.085],.079,mix(wall,ink,.6),8)
    this.window(u,w,base,top,!balcony && r()<.36)
    if(balcony) this.terrace(u,w+.84+r()*.48,.74+.22*r())
    else if(r()>.25) {
      this.block(u-w*.57,u+w*.57,base-.09,base,0,.41,ivory)
      this.garden(u-.33,base,.26,.86,true)
      this.garden(u+.26,base,.24,.65,false)
    }
    if(awning) this.awning(u,w+.9,top+.23,.79+r()*.35)
    if(r()<.42) this.lantern(a+.32,top-.53)
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3))
    g.setIndex(this.indices)
    return new THREE.Mesh(g,material)
  }
}

export default class Facades {
  constructor() {
    this.root=new THREE.Group()
    this.rows=[]
    const material=paint('#ffffff',{vertexColors:true,unlit:true,side:THREE.DoubleSide})
    for(let id=0;id<8;id++) {
      const k=id%4, sign=id<4?-1:1
      const cuts=sign<0?[1.38,-3.42,-7.6,-12.2,-16.7]:[.84,-3.68,-8.36,-12.56,-16.84]
      const x=[2.73,2.77,3.12,3.34,2.69,2.99,3.01,3.38][id]
      const pitch=[3.82,3.54,4.1,3.71,4.07,3.7,3.85,3.58][id]
      const wall=plaster[id], shadow=mix(wall,'#62365e',.52)
      const house={id,x,pitch,sign,wall,shadow,green:shutters[id],a:cuts[k+1],b:cuts[k]}
      const group=new THREE.Group()
      const count=9
      for(let j=0;j<count;j++){
        const floor=new Storey(house,j)
        if(k>0) floor.face([[house.b,-.22,0],[house.b,-.22,x-this.rows[id-1].x],
          [house.b,pitch-.22,x-this.rows[id-1].x],[house.b,pitch-.22,0]],mix(wall,ivory,.28))
        group.add(floor.build(material))
      }
      this.root.add(group)
      this.rows.push({group,x,sign,pitch,offset:id*2.34,span:count*pitch})
    }
    this.pose(0)
  }
  pose(t,width=5,travel=0,gap=1) {
    this.root.scale.setScalar(width/5)
    for(const {group,sign,pitch,offset,span} of this.rows) {
      group.position.x=sign*2.6*(gap-1)
      for(let j=0;j<group.children.length;j++){
        const mesh=group.children[j]
        const v=travel+offset+j*pitch
        mesh.position.y=v-span*Math.floor((v+span*.5+pitch*.5)/span)
      }
    }
  }
}
