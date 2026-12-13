// The whole film (every base module) with the HUD's planning overlay on: the circles the scream keeps clear of
// (thin: sampled across the shot for the layout; thick: this frame's, from the real camera) and the block's box.
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'life', 'ape', 'lizard', 'meteor', 'aura', 'lightning', 'debris', 'dust', 'splash', 'cam', 'post', 'anime2d', 'hud'];
export async function setup(film) { film.hudDebug = true; }
