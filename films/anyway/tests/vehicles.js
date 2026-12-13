// Vehicles look-dev scene: every car kind in a row, boats on a water plane, a lit fleet, tumbling debris cars.
//   node render.mjs --test=vehicles --t=1,2,3,4,5,6 --scale=0.5 --out=out/vehicles --sheet
// t: 1 row left (front-lit) · 2 row right · 3 boats · 4 street at dusk (backlit, lights on) · 5 fleet from above · 6 kei close-up
export const modules = ['sky', 'post'];
const SRC = '../src/props/vehicles.js';
let V = null;
export async function setup(film) {
  const T = film.ctx.THREE;
  V = await import(SRC);
  const t0 = performance.now();
  const g = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.MeshStandardMaterial({ color: 0x45403c, roughness: 0.62, metalness: 0 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; film.scene.add(g);
  // road markings for scale
  for (let i = 0; i < 30; i++) { const m = new T.Mesh(new T.PlaneGeometry(0.15, 3), new T.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.set(-40 + i * 6, 0.01, 6); film.scene.add(m); }
  // row of cars facing -z (toward the sun), spaced along x
  const kinds = [['kei', { seed: 1, variant: 0 }], ['kei', { seed: 3, variant: 1 }], ['keitruck', { seed: 2, variant: 0 }], ['sedan', { seed: 5 }], ['taxi', { seed: 2 }], ['van', { seed: 4 }], ['truck', { seed: 1 }], ['bus', { seed: 2 }]];
  let x = 0;
  film._veh = [];
  for (const [kind, o] of kinds) {
    const c = V.makeCar({ kind, ...o, blob: true });
    const w = c.userData.size[0];
    x += w / 2 + 1.6;
    c.position.set(x, 0, 0); c.rotation.y = Math.PI; film.scene.add(c); film._veh.push(c);
    x += w / 2 + 1.6;
  }
  // a second row with other colours facing +z
  x = 0;
  for (let i = 0; i < 8; i++) {
    const kind = ['kei', 'kei', 'sedan', 'van', 'taxi', 'keitruck', 'kei', 'sedan'][i];
    const c = V.makeCar({ kind, seed: 10 + i * 7, blob: true });
    x += 2.6; c.position.set(x, 0, 9); c.rotation.y = 0.15; film.scene.add(c); x += 1.2;
  }
  // boats on water at x 200
  const water = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshStandardMaterial({ color: 0x1d3a52, roughness: 0.15, metalness: 0.2 }));
  water.rotation.x = -Math.PI / 2; water.position.set(300, 0.02, 0); film.scene.add(water);
  const b1 = V.makeBoat({ kind: 'fishing', seed: 1, lamps: true }); b1.position.set(160, 0, 0); b1.rotation.y = 2.4; film.scene.add(b1);
  const b2 = V.makeBoat({ kind: 'fishing', seed: 2, lamps: false, color2: 0xc23a3a }); b2.position.set(172, 0, 6); b2.rotation.y = 2.0; film.scene.add(b2);
  const b3 = V.makeBoat({ kind: 'yacht', seed: 1 }); b3.position.set(178, 0, -10); b3.rotation.y = 2.8; film.scene.add(b3);
  const b4 = V.makeBoat({ kind: 'ferry', seed: 1, lights: 0.6 }); b4.position.set(230, 0, -40); b4.rotation.y = 2.2; film.scene.add(b4);
  // street at dusk: backlit, a lane of cars with lights on, at x -200
  const lane = [];
  for (let i = 0; i < 14; i++) lane.push({ kind: ['kei', 'sedan', 'van', 'taxi', 'kei', 'truck', 'kei', 'bus', 'sedan', 'keitruck', 'kei', 'van', 'taxi', 'kei'][i], x: -200 + (i % 2 ? 2.0 : -2.0), z: 10 + i * 9 + (i % 2) * 4, rotY: i % 2 ? Math.PI : 0, seed: 30 + i, lights: 1, brake: i % 3 === 0 ? 1 : 0 });
  const f1 = V.makeFleet(lane); film.scene.add(f1.root);
  // parking lot fleet: 60 cars at x 400
  const lot = [];
  for (let i = 0; i < 60; i++) { const r = Math.floor(i / 12), c = i % 12; lot.push({ kind: ['kei', 'kei', 'sedan', 'van', 'kei', 'taxi', 'keitruck', 'sedan'][(i * 5 + r) % 8], x: 400 + c * 2.8, z: r * 7 + (r % 2) * 0.6, rotY: r % 2 ? Math.PI : 0, seed: i * 3 + 1 }); }
  const f2 = V.makeFleet(lot); film.scene.add(f2.root);
  film._fleet2 = f2;
  // tumbling debris cars (no blob) at x -100
  film._debris = [];
  for (let i = 0; i < 6; i++) { const c = V.makeCar({ kind: ['kei', 'sedan', 'taxi', 'van', 'keitruck', 'kei'][i], seed: 50 + i }); film.scene.add(c); film._debris.push(c); }
  console.log(`[test] vehicles built in ${((performance.now() - t0) / 1000).toFixed(2)} s`);
}
export function update(t, S, film) {
  film._debris?.forEach((c, i) => { c.position.set(-100 + (i % 3) * 7, 4 + i * 2.5 + Math.sin(t + i) * 0.5, (i > 2 ? 8 : 0)); c.rotation.set(t * 0.7 + i, t * 0.4 + i * 2, t * 0.3); });
}
export function camera(t, S, film) {
  const v = Math.round(t);
  // row A x positions: kei 2.34, hatch 5.81, keitruck 9.29, sedan 12.9, taxi 16.6, van 20.3, truck 24.3, bus 28.8 (all face -z)
  if (v === 1) return { pos: [-1.0, 1.5, -6.2], look: [4.6, 0.75, 0], fov: 42, shadow: { center: [5, 0, 0], radius: 14 } };
  if (v === 2) return { pos: [9.5, 1.6, -7.0], look: [15.2, 0.8, 0], fov: 42, shadow: { center: [15, 0, 0], radius: 14 } };
  if (v === 3) return { pos: [17.0, 2.0, -9.5], look: [23.5, 1.3, 0], fov: 45, shadow: { center: [23, 0, 0], radius: 16 } };
  if (v === 4) return { pos: [24.0, 2.0, -12.0], look: [31.0, 1.5, 0], fov: 45, shadow: { center: [31, 0, 0], radius: 18 } };
  if (v === 5) return { pos: [151, 3.2, 12], look: [164, 1.6, 1], fov: 45, shadow: { center: [165, 0, 0], radius: 30 } };
  if (v === 6) return { pos: [190, 9, 40], look: [214, 7, -22], fov: 50, shadow: { center: [215, 0, -25], radius: 70 } };
  if (v === 7) return { pos: [-200, 1.4, 150], look: [-200, 2.0, 0], fov: 50, shadow: { center: [-200, 0, 70], radius: 80 } };
  if (v === 8) return { pos: [395, 14, 40], look: [412, 0, 14], fov: 45, shadow: { center: [415, 0, 14], radius: 50 } };
  if (v === 9) return { pos: [-112, 6, 22], look: [-93, 9, 2], fov: 45, shadow: { center: [-93, 0, 2], radius: 30 } };
  return { pos: [5, 1.5, 14], look: [5, 1, 0], fov: 45 };
}
