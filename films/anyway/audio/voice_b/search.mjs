import * as E from './lib.mjs';
const qs = ['deep gravelly','gravelly','monster','ogre','troll','giant','dragon','bored','deadpan','sleepy','lazy','tired','unimpressed','grumpy','deep bass','beast','creature','golem','rumbling','low raspy','dry','gruff'];
const seen = new Map();
for (const q of qs) {
  const p = new URLSearchParams({ page_size: '40', gender: 'male', language: 'en', search: q, include_custom_rates: 'false', sort: 'usage_character_count_1y' });
  let res;
  try { res = await E.get('/v1/shared-voices?' + p.toString()); } catch (e) { console.log('ERR', q, e.message); continue; }
  for (const v of res.voices) {
    if (!seen.has(v.voice_id)) seen.set(v.voice_id, { ...v, q: [q] }); else seen.get(v.voice_id).q.push(q);
  }
}
const arr = [...seen.values()].map(v => ({ id: v.voice_id, owner: v.public_owner_id, name: v.name, acc: v.accent, age: v.age, desc: v.descriptive, use: v.use_case, cat: v.category, u1y: v.usage_character_count_1y, clones: v.cloned_by_count, free: v.free_users_allowed, live: v.live_moderation_enabled, rate: v.rate, fiat: v.fiat_rate, q: v.q.join(','), d: (v.description || '').slice(0, 160), prev: v.preview_url, added: v.is_added_by_user, vl: (v.verified_languages||[]).map(x=>x.model_id).filter((x,i,a)=>a.indexOf(x)===i).join('/') }));
arr.sort((a, b) => b.u1y - a.u1y);
const fs = await import('node:fs');
fs.writeFileSync('library_search.json', JSON.stringify(arr, null, 1));
console.log(arr.length);
for (const v of arr.slice(0, 140)) console.log([v.id, v.name.slice(0,48), v.acc, v.age, v.desc, v.use, v.cat, Math.round(v.u1y/1000)+'k', 'rate=' + v.rate, v.fiat ?? '', v.live ? 'LIVE' : '', v.q, '::', v.d.replace(/\n/g,' ')].join(' | '));
