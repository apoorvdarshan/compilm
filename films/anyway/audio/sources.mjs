// …anyway — every generated sound: what was asked of ElevenLabs, and the cache that keeps it.
//
//   node audio/build.mjs --gen        generates whatever is missing in audio/clips/ (needs the key, see eleven.mjs)
//
// Each clip is saved as audio/clips/<name>[_<take>].mp3 with a .json beside it (the request, model and response ids),
// so the mix (build.mjs) re-runs offline and for free. Delete a clip (or pass --force=<name>) to make it again.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as E from './eleven.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const CLIPS = path.join(HERE, 'clips');
export const SFX_MODEL = 'eleven_text_to_sound_v3';
export const TTS_MODEL = 'eleven_v4';
export const MUSIC_MODEL = 'music_v2_5';

// name: [prompt, seconds, prompt influence, takes, loop]
export const SFX = {
  amb_evening: ['a calm summer evening in a small Japanese seaside town: higurashi evening cicadas singing in the trees nearby, soft waves washing on a sandy beach in the distance, a gentle breeze, peaceful, no music, no voices', 10, 0.45, 1, true],
  crow: ['one crow cawing three times in the distance at dusk, outdoors, a little echo from the houses, nothing else', 2.5, 0.5, 1],
  meteor: ['a fiery meteor streaking low across the sky straight toward the listener: a rising roaring whoosh with crackling fire and a high shriek, building louder and louder until it hits', 2.6, 0.55, 2],
  impact: ['a huge meteor slamming into a giant creature: a massive deep explosive boom with a sharp crack on top, a sub-bass thump, debris, and a long rumbling tail', 4.0, 0.5, 1],
  crystal_ring: ['a magical crystal ringing out after being struck: a pure shimmering glassy bell tone with eerie high harmonics and a long ringing sustain, sci-fi', 3.5, 0.55, 1],
  growl: ['a gigantic gorilla monster growling low and menacing: a deep guttural rumbling growl through clenched teeth, huge creature, very close, slowly intensifying', 2.5, 0.5, 2],
  crystal_hum: ['an eerie alien crystal hum: a low pulsing dissonant drone with shimmering glassy overtones, unsettling sci-fi energy, no voices', 4.0, 0.5, 1, true],
  zoom_hit: ['anime dramatic zoom-in sound effect: a very fast swoosh that ends in a sharp punchy whip-crack hit, manga style shock zoom', 0.9, 0.6, 2],
  inhale: ['a giant monster taking one huge sharp deep breath in, right before it roars', 0.9, 0.5, 1],
  scream: ['a gigantic enraged ape monster screaming with all its might: one enormous sustained roaring scream that keeps getting louder and more intense, raw, ragged, primal, kaiju movie', 8.0, 0.55, 3],
  roar_power: ['a giant beast powering up: a long furious sustained battle roar that rises in pitch and intensity like an anime hero transforming, huge, raw, distorted', 6.0, 0.5, 2],
  rumble: ['a deep continuous earthquake rumble: the ground shaking violently, rocks grinding, a low frequency roar, no voices', 10, 0.5, 1, true],
  wind: ['a powerful howling energy wind vortex swirling around: strong gusts rising, dust and debris blowing, no voices', 10, 0.5, 1, true],
  electric: ['crackling electricity: arcs of lightning snapping and sparking around a glowing power aura, high-voltage buzzing and zapping, anime power-up, no voices', 8, 0.5, 1, true],
  creaks: ['heavy metal and concrete creaking and groaning as cars and rocks slowly lift off the ground: asphalt cracking, debris rattling, steel straining', 8, 0.5, 1],
  aura_ignite: ['anime golden power aura erupting: a fiery roaring whoosh burst of energy flaring up around a fighter, intense', 2.5, 0.55, 1],
  gold_bwoom: ['a massive deep cinematic BWOOM impact: a huge low brass braam boom with an explosive bright energy shockwave and a shimmering whoosh tail, anime super transformation', 3.5, 0.55, 2],
  tail_swish: ['a giant tail swinging very fast through the air: one short heavy whoosh', 0.7, 0.6, 1],
  thwack: ['a comedic cartoon slap: a huge tail smacking someone hard in the face, one crisp loud THWACK with a funny comic punch, short, dry', 1.0, 0.6, 3],
  whistle: ['a cartoon slide whistle: a comedic falling whistle gliding slowly from high to low as a character flies far away into the distance, classic cartoon sound effect', 2.8, 0.6, 2],
  twinkle: ['a tiny bright twinkle ding: a single sparkling star glint chime, anime style, high and clean', 1.2, 0.6, 1],
  splash: ['a huge splash into the ocean heard from very far away: a distant muffled whoomp and water spray, faint', 2.5, 0.5, 1],
  crickets: ['crickets chirping on a quiet summer evening, an awkward silence, only a few crickets, no other sounds', 10, 0.5, 1, true],
  debris_thuds: ['heavy debris falling back to the ground: several cars, boulders and concrete slabs crashing down one after another, heavy thuds and metal crunches, outdoors', 2.5, 0.5, 1],
  house_crunch: ['a small wooden house crashing down upside down onto the ground: wood crunching and splintering, roof tiles shattering, glass breaking', 1.8, 0.55, 1],
  footsteps: ['a gigantic monster walking slowly away: four heavy deep earth-shaking footstep thuds, the ground trembling, debris rattling with each step', 3.0, 0.5, 2],
  end_sting: ['a soft gentle comedic end sting: a light marimba and glockenspiel two-note button, warm, short, quiet', 1.6, 0.55, 2],
};

// the line: "…anyway." — deep, bored, deadpan, dry
export const LINE = '[bored, deadpan, flat] …anyway.';
export const VOICES = {
  brian: 'nPczCjzI2devNBz1zQrb',   // Brian: deep, resonant
  callum: 'N2lVS1w4EtoT3dr4eOWO',  // Callum: husky, gravelly
  bill: 'pqHfZKP75CvOlQylNhV4',    // Bill: old, wise
  roger: 'CwhRBWXzGAHq8TQ4Fs17',   // Roger: laid-back, resonant
  george: 'JBFqnCBsd6RMkjVDRZzb',  // George: warm, British
};

// the score: an over-the-top anime power-up from the scream (4.6 s) to the cut (12.6 s); the third chunk is cut off
const NEG = ['lyrics', 'sung words', 'rap', 'EDM', 'electronic dance beat', 'trap', 'lo-fi', 'quiet intro', 'fade in'];
export const MUSIC = [
  { name: 'score', seed: 4242, chunks: [
    ['[Power-up]', 3800, ['epic anime power-up battle score', 'huge orchestra', 'thunderous taiko and war drums', 'powerful wordless choir', 'driving string ostinato', 'starts at once at full intensity', 'rising tension', 'great production quality']],
    ['[Transformation]', 4200, ['over-the-top heroic transformation climax', 'massive choir fortissimo', 'key change up', 'blazing brass fanfare', 'pounding drums', 'relentless rising', 'cymbal swells']],
    ['[Beyond]', 3000, ['even bigger', 'maximum intensity', 'choir and brass at full power', 'still rising']],
  ] },
  { name: 'score', seed: 777, take: 2, chunks: null },   // same plan, another seed
];

const has = (f) => existsSync(f);
const meta = (f, o) => writeFileSync(f.replace(/\.mp3$/, '.json'), JSON.stringify(o, null, 1) + '\n');

export function clipPath(name, take = 1) { return path.join(CLIPS, take > 1 ? `${name}_${take}.mp3` : `${name}.mp3`); }

async function pool(jobs, n = 4) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const j = jobs[i++]; try { out.push(await j()); } catch (e) { out.push(String(e.message)); console.log('  FAILED', String(e.message).slice(0, 300)); } } }));
  return out;
}

export async function generate(force = []) {
  mkdirSync(CLIPS, { recursive: true });
  const jobs = [];
  for (const [name, [text, dur, infl, takes, loop]] of Object.entries(SFX)) {
    for (let k = 1; k <= takes; k++) {
      const f = clipPath(name, k);
      if (has(f) && !force.includes(name)) continue;
      jobs.push(async () => {
        const body = { text, model_id: SFX_MODEL, duration_seconds: dur, prompt_influence: infl };
        if (loop) body.loop = true;
        let h;
        try { h = await E.post('/v1/sound-generation', body, f, '?output_format=mp3_44100_192'); }
        catch (e) { if (!loop || !/4\d\d/.test(e.message)) throw e; delete body.loop; h = await E.post('/v1/sound-generation', body, f, '?output_format=mp3_44100_192'); }
        meta(f, { kind: 'sound effect', api: 'POST /v1/sound-generation', ...body, take: k, request_id: h['request-id'] ?? null });
        console.log('  sfx', path.basename(f));
      });
    }
  }
  for (const [who, id] of Object.entries(VOICES)) {
    const f = path.join(CLIPS, `voice_${who}.mp3`);
    if (has(f) && !force.includes('voice') && !force.includes(`voice_${who}`)) continue;
    jobs.push(async () => {
      const body = { text: LINE, model_id: TTS_MODEL, voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 0.92 }, seed: 17 };
      const h = await E.post(`/v1/text-to-speech/${id}`, body, f, '?output_format=mp3_44100_192');
      meta(f, { kind: 'speech', api: 'POST /v1/text-to-speech/{voice_id}', voice: who, voice_id: id, ...body, request_id: h['request-id'] ?? null });
      console.log('  voice', who);
    });
  }
  for (const m of MUSIC) {
    const take = m.take ?? 1, f = clipPath(m.name, take);
    if (has(f) && !force.includes(m.name)) continue;
    const plan = m.chunks ?? MUSIC[0].chunks;
    jobs.push(async () => {
      const body = { model_id: MUSIC_MODEL, seed: m.seed, composition_plan: { chunks: plan.map(([text, ms, styles]) => ({ text, duration_ms: ms, positive_styles: styles, negative_styles: NEG, context_adherence: 'high' })) } };
      const h = await E.post('/v1/music', body, f, '?output_format=mp3_48000_192');
      meta(f, { kind: 'music', api: 'POST /v1/music', ...body, take, song_id: h['song-id'] ?? null, request_id: h['request-id'] ?? null });
      console.log('  music', path.basename(f));
    });
  }
  console.log(`generating ${jobs.length} clips`);
  await pool(jobs, 5);
}