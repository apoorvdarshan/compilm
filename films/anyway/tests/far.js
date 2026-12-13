// far's own test scene: the far layers from the film's key vantage points, with the sky, the sea and the post grade.
// t picks the view: 0 lane (A) looking north/up, 1 wide C3 (contract view), 2 shore/E, 3 inland, 4 film C3, 5 film E hold,
// 6 film G end card, 7 C2-ish orbit looking east, 8 close on the east headland + bridge, 9 the west headland + turbines
export const modules = ['sky', 'sea', 'far', 'post'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) {
  const T = film.ctx.THREE;
  // a plain town floor so the foreground isn't empty (the city module isn't loaded here)
  const g = new T.Mesh(new T.PlaneGeometry(1500, 1150), new T.MeshStandardMaterial({ color: 0x4d4846, roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.position.set(0, 0.02, 40 + 575); g.receiveShadow = true; film.scene.add(g);
}
const V = [
  { pos: [-10, 1.7, 290], look: [0, 40, 30], fov: 62 },
  { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },
  { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 },
  { pos: [0, 30, 120], look: [0, 120, 1400], fov: 55 },
  { pos: [-2, 46, 182], look: [13, 39, 40], fov: 95 },
  { pos: [-37, 16, 116], look: [50, 52, -784], fov: 63.7 },
  { pos: [-74, 30, 166], look: [-160, 70, -600], fov: 69.4 },
  { pos: [40, 30, 60], look: [600, 40, -1200], fov: 62 },
  { pos: [200, 40, 0], look: [1200, 80, -2900], fov: 40 },
  { pos: [-150, 30, 0], look: [-1300, 120, -2400], fov: 40 },
];
export function camera(t, S, film) { const v = V[Math.min(V.length - 1, Math.floor(t))]; return v; }