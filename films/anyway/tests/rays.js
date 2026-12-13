// Test scene for look/rays.js: the sky, sea and shore with the film's own cameras (cam), the meteor and the aura,
// so the sun shots (A, C3, E, G) and the hot transient sources (meteor impact, gold flash) can be checked with rays on.
// The real check is the whole film: node render.mjs --with=rays --t=0.5,1.8,2.2,8.5,10.5,14.6,20 --scale=0.4 --out=out/rays-film --sheet
export const modules = ['sky', 'sea', 'shore', 'cam', 'meteor', 'aura', 'rays', 'post'];
export const placeholders = ['ape', 'lizard'];
