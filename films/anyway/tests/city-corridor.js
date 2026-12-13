// City: the viaduct corridor, the road under it and the lane stand-in, seen from above and along the rail (C3 time, so
// the life module shows the viaduct and the train). Views: 1 aerial over the ape end of the viaduct, 2 low along the
// viaduct road, 3 aerial over the lane stand-in, 4 shot E's view over the house landing spot, 5 far aerial of the corridor.
export const modules = ['sky', 'shore', 'city', 'life'];
export const placeholders = ['ape', 'lizard'];
const V = [
  { pos: [-30, 70, 185], look: [-5, 0, 132], fov: 55 },
  { pos: [-60, 3.5, 136.5], look: [40, 6, 133], fov: 60 },
  { pos: [40, 60, 230], look: [-10, 0, 180], fov: 55 },
  { pos: [-36.8, 15.6, 114], look: [50, 52, -784], fov: 70 },
  { pos: [-250, 160, 330], look: [60, 0, 132], fov: 50 },
];
export function camera(t) {
  const k = Math.max(0, Math.min(V.length - 1, Math.round((t - 10) * 2)));
  const c = V[k];
  return { ...c, shadow: { center: c.look, radius: 160 } };
}
