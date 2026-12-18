import Pip from '../src/pip.js'
export function setup(scene,camera){
  const pip=new Pip()
  scene.add(pip.root)
  const views=[
    [0,0,2.6,{smile:1}],
    [.86,0,2.8,{brow:-1,gazeX:-.65,open:.2}],
    [1.57,0,3.4,{}],
    [0,0,4.9,{spread:1,feet:1,open:1,wind:1,pupil:.76,brow:-1}],
    [.64,-.12,3.7,{spread:1,flap:.85,feet:1,wink:1,smile:1}],
    [2.81,.4,4.9,{spread:1,feet:1,wind:.12}],
    [0,1.5,4.9,{spread:1,feet:1}],
    [0,0,2,{brow:1,gazeY:-.68}],
    [-.24,.12,2.3,{blink:1,open:.5,smile:1}],
    [-2.44,-.19,2.6,{}],
    [.36,.2,3.9,{spread:1,flap:-.86,feet:1,wind:1}],
    [1.35,0,4,{open:1,brow:-1,wind:1,feet:1}],
    [0,0,2.6,{headX:.6,gazeY:-1,brow:-1,smile:-1}],
    [.7,0,3.2,{headX:-.5,gazeY:.8,open:.4,smile:1,headY:-.5,stride:.72}],
    [.16,-.16,3.4,{headX:.2,gazeX:.8,brow:1,spread:.5,asym:.47,flap:.4,smile:-1,feet:.5}],
    [-.33,0,3,{headZ:.22,gazeX:-.6,blink:.56,smile:-1,open:.24,wind:.58}]
  ]
  return t=>{
    const [y,x,w,p]=views[Math.round(t)%views.length]
    camera.position.z=w*3.1
    pip.root.rotation.set(x,y,0)
    pip.pose(t,p)
  }
}
