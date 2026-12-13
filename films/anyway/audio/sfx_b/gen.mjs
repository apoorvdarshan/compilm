#!/usr/bin/env node
// sfx_b — alternative takes of the key comedic sound effects for "…anyway", generated with the ElevenLabs
// sound-effects API (POST /v1/sound-generation).
//
//   node audio/sfx_b/gen.mjs [--only=thwack,whistle] [--force]
//
// The API key is read inside this script from the Bitwarden secure note (bw, unlocked with the session kept in the
// macOS Keychain as `bw-session`). It is never printed, never written to disk and sent only in the xi-api-key header.
// Raw answers land in audio/sfx_b/raw/<cue>_<take>.<ext> with a .json beside each (request, model, request id).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const RAW = path.join(HERE, 'raw');
export const MODEL = 'eleven_text_to_sound_v3';
const API = 'https://api.elevenlabs.io';

// cue: { at: film time (s), sync: what lines up with `at`, takes: [[prompt, seconds, prompt influence], ...] }
export const CUES = {
  thwack: { at: 12.6, sync: 'onset', takes: [
    ['a crisp cartoon slap: a giant tail smacks a huge ape across the face, one sharp loud skin-slap crack layered with a deep heavy bass thump, comedic anime impact, short, dry', 1.2, 0.65],
    ['one enormous comedic THWACK: a sharp leathery whip-crack slap with a big boomy low punch underneath, like a heavyweight cartoon punch, punchy and clean', 1.2, 0.6],
    ['a huge meaty slap on skin with a deep sub-bass doom thump at the same instant, cartoon impact sound effect, very short and punchy, dry', 1.0, 0.7],
    ['anime impact frame: a crisp high slap crack and a heavy low kick-drum thud hitting together, then a quick whoosh as the victim is sent flying, comedic', 1.4, 0.55],
    ['a single loud cartoon face slap: a sharp crisp SMACK of a big hand on a cheek, exaggerated and comedic, with a deep boomy thump underneath, one hit only, dry', 1.0, 0.7],
    ['a big cartoon whack: a crisp flat slap transient and a punchy deep bass drum boom at the same instant, short and tight, one single hit', 0.9, 0.7],
  ] },
  whistle: { at: 12.7, until: 15.3, sync: 'start', takes: [
    ['a classic cartoon slide whistle gliding smoothly down from a very high note to a low note, slowly fading away into the distance, comedic, solo', 3.0, 0.7],
    ['a long descending cartoon whistle as a character is launched far away over the horizon: a high wheee falling steadily in pitch and getting quieter and quieter until it vanishes', 3.0, 0.6],
    ['a thin pure whistle tone sliding downward for three seconds like something falling far away, fading softly into the distance, cartoon comedy sound effect', 3.0, 0.6],
    ['a person whistling one long comedic descending glissando: a clean pure whistle falling from very high to low and fading out at the end', 2.8, 0.65],
  ] },
  twinkle: { at: 14.6, sync: 'onset', takes: [
    ['a single bright anime star twinkle: one high clean glockenspiel ping with a shimmering sparkle tail, cute and tiny', 1.3, 0.7],
    ['a quick magical sparkle glint: a tiny glittery chime sweep up into one high crystal bell ding, cartoon star twinkle sound effect', 1.2, 0.65],
    ['one small high triangle ding with a soft sparkling shimmer, a star twinkling in the evening sky, clean and short', 1.2, 0.7],
    ['a classic cartoon twinkle: a crisp high metallic ting and a short glistening sparkle as a character becomes a tiny star in the distant sky', 1.5, 0.6],
  ] },
  splash: { at: 15.3, sync: 'onset', takes: [
    ['a small splash far away out at sea: a faint distant plop and soft water spray heard from very far across the water, quiet, outdoors', 2.0, 0.65],
    ['a giant body splashing into the ocean miles away: a soft muffled distant whump and a faint hiss of falling water, very far, small and quiet', 2.5, 0.6],
    ['a tiny comedic cartoon splash in the far distance: a little bloop plop and a few drops, quiet, open air', 1.5, 0.65],
    ['something heavy hits the sea far off near the horizon: a dull low thud followed by a gentle rushing spray, faint and airy, distant', 2.5, 0.55],
  ] },
  house_crunch: { at: 14.4, sync: 'onset', takes: [
    ['a small wooden house dropped from the sky lands upside down on the street: one heavy wooden crash, timber crunching and splintering, roof tiles shattering, a little glass breaking', 2.0, 0.6],
    ['a heavy crunching wooden impact: a little house slams down onto concrete, beams cracking, tiles and debris clattering and settling for a moment afterwards', 2.5, 0.55],
    ['comedic crash: a tiny house falls and lands with a big wooden CRUNCH, then a couple of loose roof tiles clatter down a second later', 2.5, 0.6],
    ['a wooden house hitting the ground hard: a deep thud, the splintering crunch of wood and plaster, rattling debris and dust, outdoors', 2.0, 0.65],
  ] },
  zoom: { at: [3.3, 3.85], sync: 'hit', takes: [
    ['anime dramatic zoom-in: a very fast rising swoosh that slams into a sharp punchy hit with a metallic ring, shock reveal, manga style', 0.9, 0.65],
    ['a quick whip-pan whoosh ending in a deep cinematic boom hit, dramatic camera zoom punch, short and tight', 0.8, 0.65],
    ['anime shock zoom sound effect: a short sharp shing sweep and a hard impact thud, intense, very short', 0.7, 0.7],
    ['a dramatic reveal stinger: a fast reverse whoosh sucking in, then a heavy hit with a bright crack, anime close-up zoom, punchy', 1.0, 0.6],
    ['a short anime zoom whoosh-hit: a quick rising swish lasting a fraction of a second, then one hard punchy boom with a bright crack, tight and dramatic', 0.8, 0.7],
    ['a fast whoosh that ends in a heavy cinematic slam, very short, dramatic zoom in on a face', 0.7, 0.7],
    ['a sharp whip whoosh straight into a deep thud with a metallic shing ring, anime shock moment', 0.8, 0.65],
    ['manga impact: a quick air swish followed instantly by a powerful low hit and a short ring, dramatic close-up', 0.8, 0.65],
  ] },
  gold_bwoom: { at: 8.4, sync: 'onset', takes: [
    ['a massive deep cinematic BWOOM: a huge low brass braam with a sub-bass drop, an explosive bright energy burst and a long shimmering tail', 3.0, 0.6],
    ['anime super power-up transformation flash: an explosive golden energy blast, a thunderous deep boom with a roaring aura whoosh and crackling sparkles ringing out', 3.0, 0.55],
    ['a huge sub-bass boom drop with a bright metallic shockwave whoosh and a glittering shimmer tail, epic trailer hit', 3.0, 0.65],
    ['an enormous orchestral impact hit: timpani, low brass and crash cymbals all at once with a deep boom, then a shimmering ringing tail, epic and heroic', 3.0, 0.6],
  ] },
  meteor_whoosh: { at: 0.5, until: 2.15, sync: 'end', takes: [
    ['a fiery meteor streaking in fast toward the listener: a rising roaring whoosh with crackling flames and a screaming high hiss, getting louder and louder, building to the very last moment', 2.2, 0.6],
    ['an incoming fireball: a deep rumbling roar that grows into a piercing jet-like shriek as it rushes closer and closer, a swelling crescendo', 2.2, 0.6],
    ['a glowing space rock tearing through the air: a crackling burning whoosh with a doppler rise in pitch, intensifying, approaching fast', 2.0, 0.65],
    ['a magical comet streaking across the sky toward us: a shimmering sparkling whoosh with a rising airy roar, building to a peak', 2.0, 0.55],
    ['a burning meteor approaching from far away: it starts faint and distant and grows steadily louder and louder for the whole duration, a roaring fiery whoosh with crackles and a rising shriek, loudest at the very end, ends abruptly', 2.0, 0.7],
    ['one continuous crescendo: a fireball rushing in from the sky, a whooshing roar rising in pitch and volume until the final instant, then cut off', 1.8, 0.7],
    ['the incoming whistle and roar of a falling meteor, rising in pitch and getting closer and louder until the very end', 1.8, 0.65],
    ['a reverse whoosh swell: rumbling fire and rushing air building up from silence to a huge peak at the very end, sucked in, ending abruptly', 1.8, 0.65],
  ] },
  meteor_impact: { at: 2.15, sync: 'onset', takes: [
    ['a glowing meteor slams into a giant creature\'s shoulder: a huge deep explosive boom with a sharp crack, a sub-bass thump and a short rumble', 3.0, 0.6],
    ['a heavy meteor strike: a massive concussive thud with a sharp glassy crystal crack and a burst of crackling energy sparks, then a fading rumble', 3.0, 0.6],
    ['a sci-fi energy impact: a crystal projectile hits with a punchy boom and a bright ringing shimmer of glass shards', 2.5, 0.65],
    ['a cinematic impact explosion: a hard crunching hit with a deep boom, a flash of crackling fire and debris falling, powerful and punchy', 3.0, 0.55],
  ] },
};

let KEY = null;
function key() {
  if (KEY) return KEY;
  const env = { ...process.env };
  if (!env.BW_SESSION) {
    const s = spawnSync('security', ['find-generic-password', '-a', env.USER, '-s', 'bw-session', '-w'], { encoding: 'utf8' });
    if (s.status === 0) env.BW_SESSION = s.stdout.trim();
  }
  const r = spawnSync('bw', ['list', 'items', '--search', 'elevenlabs'], { encoding: 'utf8', env, maxBuffer: 1 << 24 });
  if (r.status !== 0) throw new Error('bw could not list items (locked?)');
  for (const it of JSON.parse(r.stdout)) {
    const m = /\b(sk_[A-Za-z0-9]{20,})\b/.exec(it.notes ?? '');
    if (it.type === 2 && m) return (KEY = m[1]);
  }
  throw new Error('no ElevenLabs key found in the Bitwarden secure note');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function api(pathname, { json, form, query = '' } = {}) {
  for (let attempt = 0; ; attempt++) {
    const headers = { 'xi-api-key': key(), Accept: '*/*' };
    if (json) headers['Content-Type'] = 'application/json';
    const r = await fetch(API + pathname + query, { method: 'POST', headers, body: json ? JSON.stringify(json) : form });
    if (r.ok) return r;
    const msg = (await r.text()).slice(0, 400);
    if ([429, 500, 502, 503, 504].includes(r.status) && attempt < 6) { await sleep(2500 * (attempt + 1)); continue; }
    const e = new Error(`HTTP ${r.status} for ${pathname}: ${msg}`); e.status = r.status; throw e;
  }
}

let FORMAT = 'wav_48000';   // falls back to mp3_44100_192 if the API refuses it
const extOf = (f) => (f.startsWith('wav') ? 'wav' : f.startsWith('pcm') ? 'pcm' : 'mp3');

async function one(cue, k, [text, dur, infl]) {
  const base = path.join(RAW, `${cue}_${k}`);
  for (const e of ['wav', 'mp3']) if (existsSync(`${base}.${e}`) && !FORCE) return `${cue}_${k} cached`;
  const body = { text, model_id: MODEL, duration_seconds: dur, prompt_influence: infl };
  let r, fmt = FORMAT;
  try { r = await api('/v1/sound-generation', { json: body, query: `?output_format=${fmt}` }); }
  catch (e) {
    if (fmt === 'mp3_44100_192' || !(e.status >= 400 && e.status < 500) || e.status === 401) throw e;
    FORMAT = fmt = 'mp3_44100_192';
    r = await api('/v1/sound-generation', { json: body, query: `?output_format=${fmt}` });
  }
  const buf = Buffer.from(await r.arrayBuffer());
  const f = `${base}.${extOf(fmt)}`;
  writeFileSync(f + '.part', buf); renameSync(f + '.part', f);
  writeFileSync(`${base}.json`, JSON.stringify({ cue, take: k, api: 'POST /v1/sound-generation', output_format: fmt, ...body,
    request_id: r.headers.get('request-id') ?? null, character_cost: r.headers.get('character-cost') ?? r.headers.get('x-character-count') ?? null,
    content_type: r.headers.get('content-type'), bytes: buf.length }, null, 1) + '\n');
  return `${cue}_${k} ${fmt} ${buf.length} B`;
}

const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean);
const FORCE = args.includes('--force');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(RAW, { recursive: true });
  const jobs = [];
  for (const [cue, c] of Object.entries(CUES)) if (!only.length || only.includes(cue)) c.takes.forEach((t, i) => jobs.push(() => one(cue, i + 1, t)));
  // the first request probes the output format; the rest run three at a time (other agents share the account)
  const first = jobs.shift();
  console.log(await first().catch((e) => 'FAILED ' + e.message));
  let i = 0;
  await Promise.all(Array.from({ length: 3 }, async () => { while (i < jobs.length) { const j = jobs[i++]; console.log(await j().catch((e) => 'FAILED ' + e.message)); } }));
  console.log('done, format', FORMAT);
}