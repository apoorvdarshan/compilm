// anime2d in the real film: every module that exists (missing ones are skipped), the film's own cameras.
//   node render.mjs --test=anime2d --t=2.2,3.33,3.9,8.0,8.43,12.6,12.633,12.667,12.7,12.8 --scale=0.5 --out=out/anime2d --sheet
// The times: meteor flash, zoom punch 1 and 2, C2 roar (mild lines), the gold burst, the four impact frames, after the hit.
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'life', 'ape', 'lizard', 'meteor', 'aura', 'lightning', 'debris', 'dust', 'splash', 'cam', 'post', 'anime2d', 'hud'];
export const placeholders = ['ape', 'lizard'];
export const times = [2.2, 3.33, 3.9, 8.0, 8.43, 12.6, 12.633, 12.667, 12.7, 12.8];
// film.renderFrame accumulates sub-frames with a FullScreenQuad while renderer.autoClear is true, so each sub-frame
// clears the accumulator (frames come out 1/N bright with --samples=N). Until film.js fixes that, the test turns
// autoClear off (RenderPass and the passes clear or overwrite their own targets).
export async function setup(film) { film.renderer.autoClear = false; }
