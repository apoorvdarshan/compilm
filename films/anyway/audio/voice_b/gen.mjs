// voice_b — generate takes: node gen.mjs <jobs.json> [concurrency]
// Each job: { name, voice, voice_id, text, model_id?, stability?, similarity?, seed? }. Saves raw/<name>.wav + raw/<name>.json; skips existing.
import * as E from './lib.mjs';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const jobs = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const conc = +(process.argv[3] || 4);
let i = 0;
async function worker() {
  while (i < jobs.length) {
    const j = jobs[i++];
    const out = 'raw/' + j.name + '.wav';
    if (existsSync(out)) { console.log('skip', j.name); continue; }
    const body = { text: j.text, model_id: j.model_id || 'eleven_v4', voice_settings: { stability: j.stability ?? 0.5, similarity_boost: j.similarity ?? 0.8 }, seed: j.seed ?? 11 };
    if (j.previous_text) body.previous_text = j.previous_text;
    let fmt = 'wav_48000', h;
    try { h = await E.post('/v1/text-to-speech/' + j.voice_id + '?output_format=' + fmt, body, out); }
    catch (e) {
      if (e.status === 403 || e.status === 400 || e.status === 422) { fmt = 'mp3_44100_192'; try { h = await E.post('/v1/text-to-speech/' + j.voice_id + '?output_format=' + fmt, body, out.replace('.wav', '.mp3')); } catch (e2) { console.log('FAIL', j.name, e2.message); continue; } }
      else { console.log('FAIL', j.name, e.message); continue; }
    }
    writeFileSync('raw/' + j.name + '.json', JSON.stringify({ kind: 'speech', api: 'POST /v1/text-to-speech/{voice_id}', output_format: fmt, voice: j.voice, voice_id: j.voice_id, ...body, request_id: h['request-id'] || h['x-request-id'] || null }, null, 1));
    console.log('ok', j.name, fmt);
  }
}
await Promise.all(Array.from({ length: conc }, worker));
