// splash_b look-dev: the shore view out to sea (sky, sea, post for the real tone curve), the stand-in ape flying out.
// t 14.6 / 14.75: the twinkle; 15.4: the jet at full height; 15.8: the collapse.
export const modules = ['sky', 'sea', 'splash_b', 'post'];
export const placeholders = ['ape'];
export function camera(t, S, film) {
  return { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 };
}export function update(t, S, film) { if (S.splash >= 0 && film._ph?.ape) film._ph.ape.root.visible = false; }
