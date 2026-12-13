import * as E from './lib.mjs';
const sub = await E.get('/v1/user/subscription');
const pick = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
console.log(JSON.stringify(pick(sub, ['tier','character_count','character_limit','voice_slots_used','voice_limit','professional_voice_slots_used','can_use_instant_voice_cloning','status','next_character_count_reset_unix']), null, 1));
const models = await E.get('/v1/models');
console.log(models.filter(m => m.can_do_text_to_speech).map(m => m.model_id).join(' '));
const mine = await E.get('/v2/voices?page_size=100');
console.log('MY VOICES', mine.total_count, mine.voices.map(v => [v.name, v.category, v.voice_id, (v.labels && Object.values(v.labels).join('/')) || ''].join(' | ')).join('\n'));
