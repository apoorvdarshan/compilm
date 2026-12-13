// sky_c test views: t 0–1 lane, 1–2 looking up, 2–3 inland, 3–4 wide, 4–5 shore; 8–9, 10–12 the power-up vortex.
// setup() times the cloud passes at the film's full size (1080x1920 → 540x960 clouds) and logs '[test] bench ...'.
export const modules = ['sky_c', 'sea', 'post'];
export const placeholders = ['ape'];
const V = [
  { pos: [-10, 1.7, 290], look: [0, 40, 30], fov: 62 },        // 0 lane
  { pos: [0, 20, 200], look: [10, 400, 120], fov: 70 },        // 1 looking up
  { pos: [0, 30, 60], look: [40, 120, 900], fov: 52 },         // 2 inland +z
  { pos: [-150, 24, 330], look: [35, 38, 30], fov: 52 },       // 3 wide
  { pos: [-60, 14, 70], look: [120, 90, -380], fov: 52 },      // 4 shore
];
export function camera(t) {
  if (t < 5) return V[Math.floor(t)];
  if (t < 9.4) return { pos: [-120, 12, 260], look: [0, 420, 30], fov: 60 };    // looking up at the vortex
  if (t < 11) return V[3];
  return { pos: [-300, 40, 600], look: [0, 300, 30], fov: 55 };
}
export async function bench(film) {
  const sky = film.mods.sky;
  if (!sky?.quad) return;
  const r = film.renderer, gl = r.getContext(), cam = film.cam;
  const sync = () => { r.readRenderTargetPixels(sky.cloudRT, 0, 0, 1, 1, new Uint16Array(4)); r.readRenderTargetPixels(sky.panoRT, 0, 0, 1, 1, new Uint16Array(4)); };
  const ow = sky.cloudRT.width, oh = sky.cloudRT.height;
  sky.cloudRT.setSize(540, 960);
  const res = [];
  for (const [i, v] of V.entries()) {
    cam.aspect = 1080 / 1920; cam.fov = v.fov; cam.position.set(...v.pos); cam.lookAt(...v.look); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const S = film.ctx.ST.state(1.0);
    sky.update(1.0, S); sync();
    const t0 = performance.now();
    for (let k = 0; k < 6; k++) sky.update(1.0, S);
    sync();
    res.push(`v${i}=${((performance.now() - t0) / 6).toFixed(2)}ms`);
  }
  const t1 = performance.now();
  for (let k = 0; k < 4; k++) { sky.panoKey = null; sky.renderPano('x'); }
  sync();
  res.push(`pano=${((performance.now() - t1) / 4).toFixed(2)}ms`);
  sky.cloudRT.setSize(ow, oh); sky.panoKey = null;
  console.log('[test] bench cloud pass @540x960: ' + res.join(' '));
}