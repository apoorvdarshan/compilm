// Test scene for chars/lizard_c.js with the film's own cameras (cam/shots.js) and a stand-in ape:
//   node render.mjs --test=lizard_c --t=1.0,11.0,12.1,12.45,12.6,17.2,19.0 --scale=0.5 --out=out/lizard_c --sheet
export const modules = ['sky', 'cam', 'post', 'lizard_c'];
export const placeholders = ['ape'];

export async function setup(film) {
  const T = film.ctx.THREE;
  const ground = new T.Mesh(new T.PlaneGeometry(8000, 8000), new T.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; film.scene.add(ground);
  const prom = new T.Mesh(new T.BoxGeometry(1400, 0.6, 40), new T.MeshStandardMaterial({ color: 0x8c8784, roughness: 0.8 }));
  prom.position.set(0, 0.3, 20); prom.receiveShadow = true; film.scene.add(prom);
  const sea = new T.Mesh(new T.PlaneGeometry(9000, 4000), new T.MeshStandardMaterial({ color: 0x31507a, roughness: 0.15, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.05, -2030); film.scene.add(sea);
  // a few houses for scale, kept out of the plazas
  const cols = [0xd9cfc0, 0xc9b8a3, 0xe8e0d2, 0xb8a58e, 0xd0c4b5];
  for (let i = 0; i < 70; i++) {
    const a = (i * 2.399) % (Math.PI * 2), r = 120 + (i * 37) % 260;
    const x = Math.cos(a) * r, z = 60 + Math.abs(Math.sin(a)) * r;
    if (Math.hypot(x - 62, z - 70) < 60 || Math.hypot(x, z - 30) < 75) continue;
    const w = 7 + (i % 4) * 2, h = 6 + (i % 5) * 2.2, d = 8 + (i % 3) * 2;
    const b = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.85 }));
    b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; film.scene.add(b);
  }
}
export function update(t, S, film) {
  const l = film.mods.lizard;
  if (!l || !l.tailTip) return;
  const tip = l.tailTip(), ape = film.mods.ape ?? film.placeholder('ape');
  const chest = ape.joint('chest');
  console.log('[test] lizard_c t=' + t.toFixed(3) + ' build ' + (l.buildMs / 1000).toFixed(1) + 's verts ' + l.body.geometry.attributes.position.count + ' thorns ' + l.spikeCount +
    ' | solve dpsi ' + (l.dpsi * 57.3).toFixed(1) + ' dphi ' + (l.dphi * 57.3).toFixed(1) + ' miss ' + l.contactMiss.toFixed(2) + ' reach ' + l.contactReach.toFixed(1) + ' preHitClear ' + l.preHitClear.toFixed(1) +
    ' | tip ' + tip.toArray().map((v) => v.toFixed(1)) + ' apeChest ' + chest.toArray().map((v) => v.toFixed(1)) + ' dist ' + tip.distanceTo(chest).toFixed(1));
}
