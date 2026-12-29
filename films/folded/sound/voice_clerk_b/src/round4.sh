#!/bin/zsh
cd "$(dirname $0)/../../.."
D=sound/voice_clerk_b/raw; M=hHE6ewiIvfn9j19uaImg
t(){ tools/flow tts --who voice_clerk_b --out $D/$1.mp3 --voice $M --stability $2 --prompt "$3" & }
s(){ tools/flow sfx --who voice_clerk_b --out $D/$1.mp3 --dur $2 --influence $3 --prompt "$4" & }
s x_sob_in 3 0.4 'Silent crying, close-up: a woman takes one broken breath in, in three little hitching steps, hh-hh-hhh, unvoiced, then holds it.'
s x_tremble 4 0.4 'One single long exhale through barely open lips, fluttering unevenly because she is trembling. Unvoiced air, close-up, quiet, dry.'
s x_muffled 4 0.4 'A person breathing very quietly inside a small folded cloth bag: soft muffled inhale, long pause, soft muffled exhale. No voice.'
t br_cry3 0.1 '[silent sob] …… [stuttering breath in] …… [silent sob] …… [long trembling breath out]'
wait
