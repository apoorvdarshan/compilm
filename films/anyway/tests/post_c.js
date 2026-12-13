// post_c look-dev: the whole film (every base module that exists, film cameras) with look/post_c as the finish.
// setup() switches on the luminance probe, which logs the linear input's distribution for each rendered frame.
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'life', 'ape', 'lizard', 'meteor', 'aura', 'lightning', 'debris', 'dust', 'splash', 'cam', 'post_c', 'anime2d', 'hud'];
export async function setup(film) {
  const p = film.mods.post;
  if (p) p.probe = true;
  const q = new URLSearchParams(location.search);
  if (q.get('dbg') && p) p.params.debug = Number(q.get('dbg'));
}