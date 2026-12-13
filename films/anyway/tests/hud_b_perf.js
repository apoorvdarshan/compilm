// hud_b cost check: sky + cameras + hud_b, logs draw+upload ms per frame
export const modules = ['sky', 'cam', 'hud_b'];
export const placeholders = ['ape', 'lizard'];
export async function setup(film) { if (film.mods.hud) film.mods.hud.timing = true; }
