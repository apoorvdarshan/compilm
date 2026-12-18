import Facades from '../src/facades.js'

export function setup(scene, camera) {
  const street = new Facades()
  scene.add(street.root)
  return t => {
    const width = t >= 6 ? 3 : 5
    camera.position.z = width * 3.1
    street.pose(t, width, t * 4, t >= 6 && t < 8 ? 1.3 : 1)
  }
}
