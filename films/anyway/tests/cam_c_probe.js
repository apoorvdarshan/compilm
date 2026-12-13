// cam_c helper: overhead map of the layout + a log of character joints over time (not part of the film)
export const modules = ['sky', 'sea', 'shore', 'city', 'street', 'ape', 'lizard', 'debris', 'post'];
export async function setup(film) {
  const ST = film.ctx.ST;
  const ape = film.ctx.get('ape'), liz = film.ctx.get('lizard');
  const f = (v) => '[' + v.toArray().map((x) => x.toFixed(1)).join(',') + ']';
  for (const t of [0.3, 2.2, 3.0, 3.4, 4.0, 5, 6.5, 8.0, 8.6, 10, 11.5, 12.05, 12.3, 12.5, 12.6, 12.7, 13.5, 16.5, 17.3, 18.4, 19.0, 19.8, 20.8]) {
    const S = ST.state(t); film.S = S;
    ape.update(t, S); liz.update(t, S);
    const out = [];
    for (const n of ['head', 'eyeL', 'mouth', 'crystal', 'hairTop', 'chest']) out.push('ape.' + n + f(ape.joint(n)));
    for (const n of ['head', 'eyeL', 'eyeR', 'mouth', 'chest', 'tailTip', 'tailMid']) out.push('liz.' + n + f(liz.joint(n)));
    console.log('[test] t=' + t + ' ' + out.join(' '));
  }
}
export function camera(t, S) { return { pos: [0, 1100, 121], look: [0, 0, 120], fov: 26, shadow: { center: [0, 0, 120], radius: 300 } }; }
