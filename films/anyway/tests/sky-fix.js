// sky fix look-dev: close-ups of lit cloud faces (the dimples), the horizon toward the sun over the real sea,
// and the film's own cameras for the vortex (C1 6.5, C2 8.6, C3 10.5, D 12.1).
export const modules = ['sky', 'sea', 'cam'];
export const placeholders = ['ape', 'lizard'];
const V = {
  lit: { pos: [0, 20, 100], look: [7500, 3600, 13140], fov: 16 },         // an inland tower lit full-on by the low sun
  side: { pos: [0, 30, 100], look: [7080, 3600, -8912], fov: 22 },        // the side-lit tower toward the sea
  sun: { pos: [-74, 30, 166], look: [-289, 50, -811], fov: 24 },          // the horizon under the sun, over the sea
  up: { pos: [-20, 40, 160], look: [0, 900, -300], fov: 70 },             // up into the eye
};
export function camera(t, S, film) {
  if (t < 0.4) return V.lit;
  if (t < 0.8) return V.side;
  if (t < 1.2) return V.sun;
  if (t < 2.6) return null;
  return film.mods.cam ? film.mods.cam.camera(t, S) : null;
}
