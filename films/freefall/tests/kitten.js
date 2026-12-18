import Kitten from '../src/kitten.js'

export function setup(scene,camera) {
  const kitten=new Kitten()
  scene.add(kitten.root)
  const poses=[
    {}, {reach:1,brow:-1,open:.74,smile:-.5,gazeY:.8},
    {reach:1,letGo:1,ears:-.7,brow:-.9,open:1,headZ:-.14},
    {feet:1,reach:.5,open:.68,headY:.26,smile:1,ears:1},
    {feet:.4,flail:1,reach:.74,brow:-1,open:1,smile:-1},
    {feet:1,reach:.5,blink:1,smile:1,open:.3},
    {gazeX:.9,gazeY:.6,brow:1,pupil:.82},
    {headX:.2,headY:-.28,open:.5},
  ]
  return t=>{
    const i=Math.floor(t)%poses.length
    camera.position.z=(i>=5?1.17:i===4?2.22:1.87)*3.1
    camera.position.y=i>=5?.21:0
    kitten.root.rotation.y=i===3?.44:i===7?1.43:0
    kitten.pose(t,poses[i])
  }
}
