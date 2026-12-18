import * as THREE from 'three'
import Deli, {gulps} from '../src/deli.js'
import Pip from '../src/pip.js'

export function setup(scene,camera){
  const deli=new Deli(),bite=new THREE.Vector3()
  const pip=new Pip()
  scene.add(deli.root,pip.root)
  pip.root.position.set(-.32,1,0)
  pip.root.rotation.set(.63,.95,-.21,'YXZ')
  return t=>{
    camera.position.z=(t<24.25?3.5:4.4)*3.1
    pip.root.visible=t>=24.25
    pip.pose(t,{headX:.125,spread:.63,wind:1,gazeY:-.6,open:Math.max(0,...gulps.map(g=>1-Math.abs(t-g+.045)*7))})
    pip.head.localToWorld(bite.set(0,-.24,.81))
    deli.pose(t,bite)
  }
}
