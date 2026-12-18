import Wedding from '../src/wedding.js'
import Pip from '../src/pip.js'

export function setup(scene,camera){
  const wedding=new Wedding()
  const pip=new Pip()
  scene.add(wedding.root,pip.root)
  camera.position.set(0,0,6.2*3.1)
  return t=>{
    wedding.pose(t)
    pip.pose(t,{open:.4,spread:.12})
    const y=t<18.65?1.45+(18.65-t)*24:Math.max(-.45,1.45-(t-18.65)*7)-Math.max(0,t-20.45)*6.5
    pip.root.position.set(0,y,.38)
  }
}
