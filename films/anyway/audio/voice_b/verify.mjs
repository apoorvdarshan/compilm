import * as E from './lib.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const files = readdirSync('.').filter(f => /^(anyway|extra)_.*\.wav$/.test(f)).sort();
const res = await Promise.all(files.map(async f => {
  const v = spawnSync('ffmpeg', ['-v', 'info', '-i', f, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const mx = /max_volume: ([-\d.]+) dB/.exec(v)?.[1], mean = /mean_volume: ([-\d.]+) dB/.exec(v)?.[1];
  const form = new FormData();
  form.append('model_id', 'scribe_v2'); form.append('tag_audio_events', 'true'); form.append('language_code', 'en');
  form.append('file', new Blob([readFileSync(f)]), f);
  let heard = '';
  try { heard = (await E.postForm('/v1/speech-to-text', form)).text; } catch (e) { heard = 'ERR ' + e.message.slice(0, 80); }
  return f.padEnd(34) + ' max ' + mx + ' dB  mean ' + mean + ' dB  heard: ' + heard;
}));
console.log(res.join('\n'));
