// hud_b test: the real cameras (cam module) over the sky, with stand-in characters, so the text can be judged in its
// framing quickly. Face circles the scream dodges are drawn in magenta.
export const modules = ['sky', 'cam', 'hud_b'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) { if (film.mods.hud) film.mods.hud.debug = true; }