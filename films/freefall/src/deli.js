import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { paint } from './paint.js'
import { bites as gulps } from './cues.js'

export { gulps }
const {sin,cos,PI,sqrt,abs,max,min} = Math, tau=2*PI
const clamp=x=>min(1,max(0,x)), smooth=x=>clamp(x)**2*(3-2*clamp(x))
const V=(...p)=>new THREE.Vector3(...p)
const group=(parent,x=0,y=0,z=0)=>{
  const g=new THREE.Group()
  g.position.set(x,y,z); parent.add(g)
  return g
}
const ballGeo=new THREE.SphereGeometry(1,16,10)
const seedGeo=new THREE.SphereGeometry(1,9,6)
function mesh(g,geo,c,x=0,y=0,z=0){
  const m=new THREE.Mesh(geo,c)
  m.position.set(x,y,z);g.add(m)
  return m
}
function ball(g,c,x,y,z,a,b=a,d=a){
  const m=mesh(g,max(a,b,d)<.08?seedGeo:ballGeo,c,x,y,z)
  m.scale.set(a,b,d)
  return m
}
function line(g,c,r,...pts){
  const path=new THREE.CatmullRomCurve3(pts.map(p=>V(...p)))
  return mesh(g,new THREE.TubeGeometry(path,pts.length*3,r,7,false),c)
}
// Parametric ribbons, with a painted gradient across the profile.
function sheet(g,n,m,fn){
  const xyz=[],rgb=[],idx=[]
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const [x,y,z,c]=fn(i/n,j/m,i,j)
    xyz.push(x,y,z);rgb.push(...new THREE.Color(c).toArray())
    const a=j*(n+1)+i
    if(i<n&&j<m)idx.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  return mesh(g,geo,'#ffffff')
}
function spin(g,profile,warp,n=64){
  return sheet(g,n,profile.length-1,(u,v,i,j)=>{
    const [r,y,c]=profile[j],a=tau*u
    return warp?warp(a,r,y,c,j):[sin(a)*r,y,cos(a)*r,c]
  })
}
// Bake the many small brush details into a single draw per moving part.
function bake(g,unlit=false){
  const list=[]
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert()
  g.traverse(m=>{
    if(!m.isMesh)return
    const geo=m.geometry.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld))
    geo.deleteAttribute('uv')
    if(!geo.attributes.color){
      const color=new THREE.Color(m.material),arr=new Float32Array(geo.attributes.position.count*3)
      for(let k=0;k<arr.length;k+=3)color.toArray(arr,k)
      geo.setAttribute('color',new THREE.BufferAttribute(arr,3))
    }
    list.push(geo)
  })
  g.clear()
  return mesh(g,mergeGeometries(list),paint('#ffffff',{vertexColors:true,side:THREE.DoubleSide,shade:.8,rim:.15,unlit}))
}
const cream='#fff4bd',gold='#ffb32d',toast='#ad421e',ivory='#fffbe3'
function bread(g,top,rand){
  const profile=top?[
    [.001,-.18,cream],[.70,-.18,'#ffdb80'],[.8,-.15,'#ffd477'],[.835,-.105,'#ffbb46'],
    [.84,-.06,'#ed7420'],[.81,.008,'#e66013'],[.74,.077,'#f4811b'],[.62,.135,'#ffa52c'],
    [.47,.176,'#ffbb44'],[.26,.207,'#ffbf4b'],[.001,.216,'#ffcf62']
  ]:[
    [.001,-.126,toast],[.64,-.126,toast],[.74,-.106,'#c74a15'],[.8,-.056,'#ff861e'],
    [.823,.024,gold],[.82,.08,'#ffce64'],[.79,.112,cream],[.001,.112,'#fff0ad']
  ]
  spin(g,profile,(a,r,y,c)=>[sin(a)*r,y+r*(.011*sin(5*a)+.008*cos(8*a)),cos(a)*r,c],88)
  for(let k=0;k<(top?92:44);k++){
    const a=k*2.39996,r=top?.8*sqrt((k+.45)/92):.81
    const p=top?profile.findIndex(([radius],j)=>j>4&&radius<=r):0
    const height=top?THREE.MathUtils.mapLinear(r,profile[p-1][0],profile[p][0],profile[p-1][1],profile[p][1]):.025+rand()*.07
    const y=height+r*(.011*sin(5*a)+.008*cos(8*a))
    const s=group(g,r*sin(a),y,r*cos(a))
    s.rotation.set(top?Math.atan(.34*r+.98*r**3):PI/2,a,0,'YXZ')
    s.rotateY(rand()*PI)
    const l=.018+rand()*.02
    ball(s,top?'#db6616':'#ed8d31',0,0,0,l,.009,.017)
    if(top)ball(s,cream,0,.011,0,l,.014,.016)
  }
}
function greens(g,phase){
  for(let i=0;i<2;i++){
    sheet(g,156,8,(u,v)=>{
      const a=tau*u,f=phase+i*3,r=(.18+.68*v)+v**3*(.059*sin(9*a+f)+.035*cos(17*a+f))
      const w=.046*cos(7*a+f)+.034*sin(13*a+f)+.025*cos(24*a+f)
      return [r*sin(a),v**2*w+.026*i-.045*v**4,r*cos(a),v===1?'#ddf452':v>.75?'#a8e42b':i?'#69be15':'#20843e']
    })
  }
  ball(g,'#6fbc1b',0,0,0,.68,.063,.68)
  for(let i=0;i<9;i++){
    const s=group(g)
    s.rotation.y=i*tau/9+phase
    line(s,'#aed535',.008,[0,.064,.05],[.047,.059,.27],[.01,.044,.48],[.036,.035,.604])
    line(s,'#aed535',.006,[.043,.059,.28],[.11,.054,.35],[.155,.047,.43])
  }
}
function rounds(g,pickle,rand){
  const n=pickle?7:4,rad=pickle?.256:.424
  for(let i=0;i<n;i++){
    const a=tau*(i+.14)/n,d=pickle?.58:.42
    const s=group(g,d*sin(a),.035*(i%2)-.02,d*cos(a))
    s.rotation.set(.12+rand()*.12,a,.13,'YXZ')
    s.scale.set(rad,1,rad)
    const skin=pickle?'#42932a':'#ed2219',flesh=pickle?'#e0f344':'#ff7850'
    spin(s,[[.001,-.06,flesh],[.93,-.06,skin],[1,-.04,skin],[1,.037,skin],[.96,.064,pickle?'#81bf14':'#ff4225'],[.85,.067,flesh],[.001,.067,flesh]],
      (t,r,y,c)=>[sin(t)*r,y+(pickle?.009*sin(t*16):0),cos(t)*r,c],48)
    for(let j=0;j<4;j++){
      const q=group(s);q.rotation.y=j*PI/2
      ball(q,pickle?'#b6de38':'#ed3122',0,.065,.52,.31,.009,.229)
      for(const k of [-1,1])ball(q,cream,.13*k,.076,.52,.052,.006,.097).rotation.y=k*.5
    }
    ball(s,ivory,-.27,.025,.963,.163,.012,.022).rotation.y=-.27
    ball(s,ivory,-.48,.02,.88,.052,.012,.021)
  }
}
function cheese(g){
  // Swiss cutouts punched in the sheet before the corners slump.
  const N=5
  function point(x,z,h,c){
    const r=x*x+z*z
    return [x,h+.036*sin(6*x+2*z)-.199*r**4,z,c]
  }
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const x=.285*(i-2),z=.285*(j-2),hole=(i*2+j)%3===0?.081:.001
    sheet(g,24,6,(u,v,k,l)=>{
      const a=u*tau,dx=sin(a),dz=cos(a),r=hole+(.1425/max(abs(dx),abs(dz))-hole)*abs(l-3)/3
      return point(x+r*dx,z+r*dz,l<3?-.027:.025,l===3?'#ef8e12':l<3?'#ffb317':'#ffdf39')
    })
  }
  for(let i=0;i<4;i++)sheet(g,40,1,(u,v)=>{
    const a=i*PI/2,x=(u-.5)*1.425,z=.7125
    return point(x*cos(a)+z*sin(a),z*cos(a)-x*sin(a),v*.052-.027,v?'#fff476':gold)
  })
  g.rotation.y=.54
}
function salami(g){
  for(let j=0;j<6;j++){
    const s=group(g);s.rotation.y=j*tau/6+.26
    function fold(a,r){
      const x=r*.46*sin(a),z=r*.39*cos(a)
      return [x,.077*sin(11*x+.6)+.039*cos(z*12)+.035*(j%2),z+.44]
    }
    sheet(s,54,12,(u,v)=>[...fold(u*tau,v),v===1?'#ffd3ad':v>.88?'#e94851':'#fc8273'])
    line(s,'#b52139',.021,...Array.from({length:29},(_,k)=>fold(k*tau/28,1)))
    for(let k=0;k<12;k++)ball(s,'#ffe2c5',...fold(k*2.4,.8*sqrt((k+.5)/12)),.024,.019,.021)
  }
}
function mustard(g){
  const path=[]
  for(let i=0;i<=96;i++){
    const a=tau*i/96,r=.76+.044*cos(11*a),h=.07-.036*cos(8*a)
    path.push([sin(a)*r,h,cos(a)*r])
  }
  line(g,'#ffbd00',.037,...path)
  for(const a of [-.67,.24,1.23,2.48,4.04]){
    const s=group(g);s.rotation.y=a
    line(s,'#ffbd00',.037,[0,.07,.74],[0,.034,.839],[0,-.047,.863])
    ball(s,'#ffbd00',0,-.055,.862,.046,.061,.04)
    ball(s,cream,-.015,-.054,.898,.009,.023,.008)
  }
}

function terrace(g,rand){
  const table=group(g,0,-.845)
  table.rotation.x=.16
  const checks=['#fff5db','#ffafa0','#e64542']
  for(let i=-12;i<12;i++)for(let j=-10;j<16;j++){
    const color=checks[abs(i%2)+abs(j%2)]
    sheet(table,4,3,(u,v)=>{
      const x=(i+u)*.23,z=(j+1-v)*.23,drop=max(0,z-1.15)
      const t=min(drop/.19,PI/2),wave=sin(10*x+.9*sin(x*4))+.3*cos(x*21)
      return [x,-.085-.19*(1-cos(t))-max(0,drop-.19*PI/2),min(1.15,z)+.19*sin(t)+.095*wave*smooth(drop/1.5),color]
    })
  }
  spin(table,[[.001,-.08,'#88a4b6'],[.84,-.079,'#78a9ae'],[1.22,.009,'#bbdeda'],[1.28,.063,ivory],
    [1.27,.081,'#168995'],[1.23,.085,'#168995'],[1.22,.085,ivory],[1.16,.072,ivory],
    [1.15,.069,'#248ca3'],[1.13,.063,'#248ca3'],[.94,.003,ivory],[.001,.001,ivory]],null,88)
  for(let i=0;i<36;i++){
    const a=i*tau/36
    ball(table,'#e6a041',1.19*sin(a),.079,1.19*cos(a),.015,.006,.015)
  }
  ball(table,'#dc985c',.035,.003,-.086,.754,.004,.725)
  ball(table,'#c26150',.105,-.083,0,1.28,.006,1.22)
  ball(table,'#c26150',-1.43,-.081,-.99,.423,.005,.334)
  ball(table,'#df7260',1.51,-.081,-.91,.44,.005,.32)
  for(let i=0;i<22;i++){
    const a=i*2.4,r=.85+.17*rand()
    ball(table,i%2?gold:toast,r*sin(a),.022,r*cos(a),.009+rand()*.029,.015,.02)
  }
  const glass=group(table,1.47,-.076,-.91)
  const mint='#a2dade',sky='#dafaf0'
  spin(glass,[[.001,0,mint],[.31,.009,mint],[.32,.028,ivory],[.075,.062,sky],[.03,.129,mint],
    [.034,.48,sky],[.11,.54,mint],[.29,.64,'#ffc269'],[.39,.79,'#f85913'],[.41,.95,'#ff7b17'],
    [.385,1.16,'#ffb222'],[.381,1.19,'#ffdb60'],[.001,1.19,'#ff9c18']])
  for(const sign of [-1,1]){
    line(glass,sky,.014,[sign*.384,1.16,0],[sign*.37,1.28,0],[sign*.345,1.38,0])
  }
  spin(glass,[[.345,1.365,mint],[.35,1.39,ivory],[.334,1.39,sky]])
  line(glass,ivory,.019,[-.304,.77,.247],[-.337,.9,.244],[-.313,1.13,.235])
  for(let i=0;i<19;i++){
    const a=rand()*2-1
    ball(glass,'#ffe496',.408*sin(a),.86+rand()*.3,.408*cos(a),.009+.012*rand())
  }
  for(let i=0;i<3;i++)ball(glass,'#ffefb3',.16*cos(2*i),1.19,.16*sin(i*2),.114,.068,.095)
  line(glass,'#157a7e',.026,[.09,1.18,0],[.24,1.81,0],[.56,1.94,0])
  const orange=group(glass,-.244,1.385,.32)
  orange.rotation.x=PI/2;orange.rotation.z=.38
  spin(orange,[[.001,-.04,gold],[.238,-.04,gold],[.245,.04,'#ff8400'],[.225,.043,cream],[.001,.043,cream]])
  for(let k=0;k<9;k++)sheet(orange,6,1,(u,v)=>{
    const a=tau*(k+.06+.88*u)/9,r=.024+.174*v
    return [r*sin(a),.048,r*cos(a),v?'#ff9720':'#ffca26']
  })
  const pot=group(table,-1.51,-.07,-1.02)
  spin(pot,[[.001,0,toast],[.292,0,'#b43d27'],[.388,.432,'#ff8252'],[.429,.45,'#c44426'],[.43,.538,'#ff9461'],[.4,.568,'#ffb980'],[.001,.54,'#652b27']])
  for(let i=0;i<19;i++){
    const a=i*2.4,r=.13+.4*rand(),h=.74+.49*rand()
    line(pot,'#397333',.012,[0,.46,0],[.45*r*sin(a),.72*h,.45*r*cos(a)],[r*sin(a),h,r*cos(a)])
    for(let k=0;k<3;k++){
      const s=group(pot,r*sin(a)*(1-.17*k),h-.11*k,r*cos(a)*(1-.17*k))
      s.rotation.set(.5+rand(),a+PI*k,.1,'YXZ')
      sheet(s,4,7,(u,v)=>[(u-.5)*.184*sin(PI*v),.257*v,.06*sin(PI*v)-.04*abs(2*u-1),u===.5?'#b7d244':['#258051','#529631','#83ba32'][i%3]])
    }
  }
  // Canopy and piped scalloped valance
  const awning=group(g,0,2.44,-1.86)
  awning.rotation.z=.058
  for(let i=-6;i<6;i++){
    const base=i%2?'#d82d31':'#ffe9bd',light=i%2?'#fb5140':'#fffbdf'
    sheet(awning,16,9,(u,v,k,j)=>{
      const sag=.192*sin(PI*u),x=(i+u)*.66
      if(j>=4)return [x,.106+.57*(j-4)+.032*sin(PI*u),-.83*(j-4),j===4?light:base]
      return [x,[-.158-sag,-.124-sag,-.108-sag,0][j],[-.04,-.029,-.021,.05][j],j===1?'#ffcc7a':base]
    })
    line(awning,light,.023,[i*.66,.1,0],[(i+.5)*.66,.104,0],[(i+1)*.66,.1,0])
  }
}

function star(g){
  for(let i=0;i<4;i++){
    const s=group(g);s.rotation.z=i*PI/2
    sheet(s,2,8,(u,v)=>[(u-.5)*.119*(1-v)**3,v*.215,0,'#fffdd5'])
  }
  bake(g,true)
}

export default class Deli {
  constructor(){
    this.root=new THREE.Group()
    let seed=707
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    this.cafe=group(this.root)
    terrace(this.cafe,rand)
    bake(this.cafe)
    this.food=group(this.root)
    this.layers=[1.053,.56,.303,.172,.058,-.102,-.278,-.458,-.654].map((y,i)=>{
      const node=group(this.food,0,y)
      const art=group(node)
      if(i===0){
        line(art,'#e8953b',.014,[-.04,-.39,0],[.016,0,0],[.05,.228,0])
        const o=group(art,.012);o.rotation.z=-.41
        ball(o,'#749218',0,0,0,.154,.128,.127)
        ball(o,'#464d16',.097,.014,.084,.048,.053,.027)
        ball(o,'#ff3b1a',.107,.015,.097,.034,.038,.023)
        ball(o,ivory,-.068,.057,.093,.043,.016,.008)
      }
      if(i===1||i===8)bread(art,i===1,rand)
      if(i===2||i===7)greens(art,i)
      if(i===3||i===6)rounds(art,i===3,rand)
      if(i===4)cheese(art)
      if(i===5)salami(art)
      if(i===8)mustard(art)
      bake(art)
      return {node,y}
    })
    this.glint=group(this.root,-.475,.661,.65);star(this.glint)
    this.crumbs=Array.from({length:99},(_,k)=>{
      const i=k%9
      const m=mesh(this.root,seedGeo,paint([gold,cream,'#ed8124','#dbf347'][k%4]))
      return {m,i,a:rand()*tau,speed:1.6+rand()*3,size:.025+rand()*.046,delay:rand()*.09}
    })
    this.mouth=V()
  }
  pose(t,bite){
    this.root.visible=t>=22&&t<27.4
    if(!this.root.visible)return
    const dt=max(0,t-23.9),air=t>=24.25
    this.cafe.visible=!air
    this.cafe.position.set(18*dt,21*dt,-12*dt-1.6*smooth(dt/.055))
    this.cafe.rotation.z=.9*dt
    const flash=clamp(1-abs(t-22.7)/.24)
    this.glint.visible=flash>0
    this.glint.scale.setScalar(1.42*smooth(flash))
    this.glint.rotation.z=t*4
    this.food.rotation.set(.135+min(dt,.35)*1.4,0,air?0:-dt*2.2)
    this.food.position.set(air?0:.92*dt,air?0:-dt*3.4,0)
    if(air)this.food.rotation.x=0
    const b=this.mouth.copy(bite)
    this.layers.forEach(({node,y},i)=>{
      const until=gulps[i]-t
      node.visible=until>-.06
      if(!air){
        node.position.set(sin(i*5)*dt,y*(1+dt*2),0)
        node.rotation.set(dt*sin(i)*3,0,dt*cos(i)*2)
        node.scale.setScalar(1)
        return
      }
      const w=5*t+i*.82,go=smooth(1-until/.285)
      const dy=.425+2.21*until,dx=.32+.54*sin(w)
      const s=(.84+.08*cos(w))*(1-smooth(1-(until+.04)/.228))
      node.position.set(b.x+(1-go)*dx+.13*sin(go*PI),b.y-(1-go)*dy-.12*sin(go*PI),b.z+(1-go)*.26*cos(w))
      node.rotation.set(.33+.17*sin(w),t*1.78+i,.24*cos(w)+go*.87)
      node.scale.set(s*(1-.37*go),s*(1+.7*go),s)
    })
    for(const {m,i,a,speed,size,delay} of this.crumbs){
      const d=t-gulps[i]-delay+.068
      m.visible=d>=0&&d<.44
      if(!m.visible)continue
      const r=speed*d
      m.position.set(b.x+cos(a)*r,b.y+sin(a)*r*.73-4*d*d,b.z+.24*sin(a*4))
      const s=size*(1-smooth(d/.44))
      m.scale.set(s,s*.69,s*.86)
      m.rotation.z=a+15*d
    }
  }
}
