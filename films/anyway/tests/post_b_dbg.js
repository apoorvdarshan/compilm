// post_b look-dev: false-colour map of the exposed linear HDR input (calibrates the bloom threshold and the shoulder).
//  <0.03 violet, <0.09 dark blue, <0.18 blue, <0.35 green, <0.7 lime, <1 yellow, <2 orange, <4 red, <8 magenta, >=8 white
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'life', 'ape', 'lizard', 'meteor', 'aura', 'lightning', 'debris', 'dust', 'splash', 'cam', 'post_b'];
export const placeholders = ['ape', 'lizard'];
export function update(t, S, film) { const p = film.mods.post_b?.pass; if (p) p.debug = 1; }