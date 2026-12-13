// splash_b close look-dev: the same shore position, a long lens on the splash (shape, line work, cel tones).
export const modules = ['sky', 'sea', 'splash_b', 'post'];
export const placeholders = ['ape'];
export function camera(t, S, film) {
  if (t < 15.25) return { pos: [-60, 14, 70], look: [250, 140, -790], fov: 12 };
  return { pos: [-60, 14, 70], look: [262, 66, -820], fov: 15 };
}export function update(t, S, film) { if (S.splash >= 0 && film._ph?.ape) film._ph.ape.root.visible = false; }
