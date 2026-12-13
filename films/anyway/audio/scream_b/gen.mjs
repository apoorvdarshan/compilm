// Raw candidates for the ape's power-up scream (4.6–12.6 s of the film, 8.0 s). Run: node gen.mjs [name ...]
// Every request and its settings are saved next to the audio in raw/<name>.json.
import { post, postJSON } from './el.mjs';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
mkdirSync('raw', { recursive: true });

const SFX = 'eleven_text_to_sound_v3';
const V = { harry: 'SOYHLrjzK2X1ezoPC6cr', caelan: '482uNsgswFPs3grclyBu', adam: 'pNInz6obpgDQGcFmaJgB' };
const SCREAM_TXT = '[growling] Hrrrrrrrrrrr... [screaming at the top of his lungs] RRRRAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHHHHHHHHHHHHHHHH!!!!!!!!';

export const JOBS = [
  { name: 'sfx_scream_rise_a', kind: 'sfx', dur: 8, inf: 0.6,
    text: "A gigantic ape monster's anime power-up scream: it begins as a deep guttural growl and rises into one enormous continuous roaring scream that keeps getting louder, higher and more unhinged, sustained without any pause to the very end, raw, ragged and distorted, huge chest, kaiju movie, no music" },
  { name: 'sfx_scream_rise_b', kind: 'sfx', dur: 8, inf: 0.4,
    text: 'a giant gorilla kaiju screaming at the top of its lungs like an anime hero transforming: one long sustained bellowing AAAAAAAAH roar that rises in pitch and intensity, endless, over the top, the voice straining and cracking, one single breath, no breaks, no music' },
  { name: 'sfx_roar_bed', kind: 'sfx', dur: 8, inf: 0.5,
    text: 'an enormous continuous monster roar: a very deep, thick, sustained bellowing roar of a gigantic beast, part gorilla part lion, one long unbroken breath with no pauses, close and huge, no music' },
  { name: 'sfx_roar_bed_2', kind: 'sfx', dur: 8, inf: 0.6,
    text: "a colossal beast's sustained furious roar: a deep gravelly bellow with a wet rattling throat, like a giant bear and gorilla combined, one continuous roar lasting the whole time and getting louder, cinematic monster sound design, no music" },
  { name: 'sfx_growl_rise', kind: 'sfx', dur: 2.5, inf: 0.55,
    text: "a gigantic gorilla's deep guttural growl rising fast in intensity, chest rumbling through clenched teeth, right before it roars, very close" },
  { name: 'sfx_warcry_human', kind: 'sfx', dur: 7, inf: 0.55,
    text: 'a huge muscular man screaming one long sustained battle cry AAAAAAAAAAH at the top of his lungs, anime power-up scream, raw strained throat, the voice getting higher and cracking, no words, no music' },
  { name: 'tts_harry_v3', kind: 'tts', voice: 'harry', model: 'eleven_v3', text: SCREAM_TXT, vs: { stability: 0.0, similarity_boost: 0.75, style: 0, use_speaker_boost: true } },
  { name: 'tts_caelan_v3', kind: 'tts', voice: 'caelan', model: 'eleven_v3', text: SCREAM_TXT, vs: { stability: 0.0, similarity_boost: 0.75, style: 0, use_speaker_boost: true } },
  { name: 'tts_harry_v4', kind: 'tts', voice: 'harry', model: 'eleven_v4', text: SCREAM_TXT, vs: { stability: 0.0, similarity_boost: 0.75, style: 0, use_speaker_boost: true } },
  { name: 'design_brute', kind: 'design',
    desc: 'A colossal primal ape-man brute with an enormous barrel chest and an extremely deep, booming, gravelly bass voice like a giant monster. He screams at the top of his lungs in a furious, unhinged anime power-up scream: raw, ragged, strained and distorted.',
    text: '[growling] Hrrrrrrrrrrr... [screaming at the top of his lungs] RRRRAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHHHHHHHHHHH!!!!!! AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH!!!!!!' },
];

async function run(j) {
  const out = `raw/${j.name}.wav`;
  if (existsSync(out) || existsSync(`raw/${j.name}_1.wav`)) return `${j.name}: exists`;
  if (j.kind === 'sfx') {
    const body = { text: j.text, duration_seconds: j.dur, prompt_influence: j.inf, model_id: SFX };
    const { headers } = await post('/v1/sound-generation', body, out, '?output_format=wav_48000');
    writeFileSync(`raw/${j.name}.json`, JSON.stringify({ kind: 'sound effect', api: 'POST /v1/sound-generation', ...body, output_format: 'wav_48000', request_id: headers['request-id'] ?? null }, null, 1));
  } else if (j.kind === 'tts') {
    const body = { text: j.text, model_id: j.model, voice_settings: j.vs, seed: 101 };
    const { headers } = await post(`/v1/text-to-speech/${V[j.voice]}`, body, out, '?output_format=wav_48000');
    writeFileSync(`raw/${j.name}.json`, JSON.stringify({ kind: 'speech', api: 'POST /v1/text-to-speech/{voice_id}', voice: j.voice, voice_id: V[j.voice], ...body, output_format: 'wav_48000', request_id: headers['request-id'] ?? null }, null, 1));
  } else if (j.kind === 'design') {
    const body = { voice_description: j.desc, model_id: 'eleven_ttv_v3', text: j.text, loudness: 0.6, guidance_scale: 5, seed: 7 };
    let res;
    try { res = await postJSON('/v1/text-to-voice/design?output_format=wav_48000', body); }
    catch (e) { res = await postJSON('/v1/text-to-voice/design', body); }
    const meta = { kind: 'voice design', api: 'POST /v1/text-to-voice/design', ...body, previews: [] };
    res.previews.forEach((p, i) => {
      const ext = /wav/.test(p.media_type ?? '') ? 'wav' : (/mpeg|mp3/.test(p.media_type ?? '') ? 'mp3' : 'bin');
      writeFileSync(`raw/${j.name}_${i + 1}.${ext}`, Buffer.from(p.audio_base_64, 'base64'));
      meta.previews.push({ file: `${j.name}_${i + 1}.${ext}`, generated_voice_id: p.generated_voice_id, media_type: p.media_type, duration_secs: p.duration_secs });
    });
    writeFileSync(`raw/${j.name}.json`, JSON.stringify(meta, null, 1));
  }
  return `${j.name}: ok`;
}

const want = process.argv.slice(2);
const jobs = JOBS.filter((j) => !want.length || want.includes(j.name));
let i = 0;
async function worker() { while (i < jobs.length) { const j = jobs[i++]; try { console.log(await run(j)); } catch (e) { console.log(`${j.name}: ERR ${String(e.message).slice(0, 300)}`); } } }
await Promise.all([worker(), worker(), worker(), worker()]);