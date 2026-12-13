// CPU cost of lightning.update per (sub)frame, with the film cameras.
export { placeholders } from './lightning.js';
export const modules = ['lightning', 'cam'];
export async function setup(film) {
  const L = film.mods.lightning, orig = L.update.bind(L);
  let n = 0, sum = 0, mx = 0;
  L.update = (t, S) => { const a = performance.now(); orig(t, S); const d = performance.now() - a; n++; sum += d; mx = Math.max(mx, d);
    if (n % 8 === 0) console.log('[test] lightning.update avg ' + (sum / n).toFixed(2) + ' ms, max ' + mx.toFixed(2) + ' ms over ' + n + ' calls, verts ' + L.stats.verts); };
}
