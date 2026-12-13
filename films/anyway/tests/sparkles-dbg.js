// debug view of fx/sparkles.js: every glint drawn 3x larger and red, to see where they land
export const modules = ['sky', 'sea', 'shore', 'lizard', 'cam', 'post', 'sparkles'];
export async function setup(film) { film.mods.sparkles.debugScale = 3; }
