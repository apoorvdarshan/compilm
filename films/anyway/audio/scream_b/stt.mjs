// Ear check by ElevenLabs speech to text (scribe_v2, audio events on): what does it hear in each finished take?
import { postForm } from './el.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const files = process.argv.slice(2), out = {};
await Promise.all(files.map(async (f) => {
  const form = new FormData();
  form.append('model_id', 'scribe_v2'); form.append('tag_audio_events', 'true');
  form.append('file', new Blob([readFileSync(f)], { type: 'audio/wav' }), f);
  try { const r = await postForm('/v1/speech-to-text', form); out[f] = r.text; } catch (e) { out[f] = 'ERR ' + String(e.message).slice(0, 200); }
}));
writeFileSync('analysis/stt.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));