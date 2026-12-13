// post_b look-dev: the whole film (every module that exists) finished with look/post_b.
// Variants: tests/post_b_dbg.js (false-colour exposure map), tests/post_b_raw.js (tone map only, no grade).
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'life', 'ape', 'lizard', 'meteor', 'aura', 'lightning', 'debris', 'dust', 'splash', 'cam', 'post_b', 'anime2d', 'hud'];
export const placeholders = ['ape', 'lizard'];
export function update(t, S, film) { const p = film.mods.post_b?.pass; if (p) p.debug = 0; }