
export const modules = ['splash_b'];
export const placeholders = [];
export function camera(t, S, film) { return { pos: [-60, 14, 70], look: [262, 40, -820], fov: 15 }; }
export function update(t, S, film) {
  const m = film.mods.splash_b; const u = m.drops.material.uniforms;
  console.log('[test] ' + Object.keys(u).map(k => k + '=' + JSON.stringify(u[k].value)?.slice(0, 40)).join(' | '));
}
