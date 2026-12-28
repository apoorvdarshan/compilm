#!/bin/zsh
cd "$(dirname $0)/../../.."
D=sound/voice_clerk_b/raw; M=hHE6ewiIvfn9j19uaImg
t(){ tools/flow tts --who voice_clerk_b --out $D/$1.mp3 --voice $M --stability $2 --prompt "$3" & }
s(){ tools/flow sfx --who voice_clerk_b --out $D/$1.mp3 --dur $2 --influence $3 --prompt "$4" & }
t e_long 0.3 '[very tired, low chest voice, almost no voice left] え…………？

[long pause]

[tired, low, slowly realising, trailing upward] え……？

[long pause]

[flat and exhausted, then frightened, low] え……？'
t e_breath 0.5 '[sharp inhale] [low, tired, frightened whisper] え……？

[long pause]

[holds breath] [low, quiet, unsure] ……え？'
t br_curious 0.3 '[slow quiet inhale through the nose] …… [holds breath] …… [soft exhale through the nose]

[slow quiet inhale through the nose] …… [holds breath] ……'
t br_sharp 0.3 '[sharp frightened inhale] …… [holds breath] ……

[quick gasp, mouth closed after] …… [silence] ……

[sudden sharp inhale]'
t br_shake 0.3 '[shaky inhale] …… [trembling slow exhale] ……

[shaky inhale] …… [trembling slow exhale] ……'
t br_cry 0.3 '[crying very quietly, trying not to be heard] …… [trembling inhale through the nose] …… [quiet tearful exhale] ……'
s x_curious 4 0.6 'Extremely close microphone: one tired adult woman breathes in slowly and softly through her nose, then holds her breath. No voice, no music, dry quiet room.'
s x_sharp 3 0.6 'Extremely close microphone: one adult woman takes a single sudden sharp frightened breath in through the mouth, then total silence. No voice, no scream, dry, no reverb.'
s x_shake 5 0.6 'Extremely close microphone: one tired adult woman breathes out very slowly, the breath trembling with fear, unvoiced air only. No voice, no music, dry quiet room.'
s x_frantic 5 0.6 'Extremely close microphone: one frightened adult woman breathing fast and shallow through her nose while working with her hands in a hurry, uneven, unvoiced air only. No voice, dry, no reverb.'
s x_cry 5 0.6 'Extremely close microphone: one adult woman crying almost silently: two stuttering breaths in through a wet nose, one long trembling breath out. No sobbing voice, no words, dry quiet room.'
wait
