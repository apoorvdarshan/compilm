// post_b look-dev: the tone map alone (bloom, diffusion, adaptation, no grade / print) to see what the grade adds.
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'life', 'ape', 'lizard', 'meteor', 'aura', 'lightning', 'debris', 'dust', 'splash', 'cam', 'post_b'];
export const placeholders = ['ape', 'lizard'];
export function update(t, S, film) { const p = film.mods.post_b?.pass; if (p) p.debug = 3; }
