#!/bin/zsh
cd "$(dirname $0)/../../.."
D=sound/voice_clerk_b/raw; M=hHE6ewiIvfn9j19uaImg
t(){ tools/flow tts --who voice_clerk_b --out $D/$1.mp3 --voice $M --stability $2 --prompt "$3" & }
s(){ tools/flow sfx --who voice_clerk_b --out $D/$1.mp3 --dur $2 --influence $3 --prompt "$4" & }
t e_slow 0.2 '[worn out, low, half asleep, then slowly understanding] ……え……え……？

[long pause]

[low, drawn out, almost to herself] えっ……え……？'
t br_shake2 0.15 '[very shaky trembling exhale, cold with fear] …… [very shaky trembling exhale] …… [stuttering inhale] …… [trembling exhale]'
t br_cry2 0.15 '[stuttering inhale through a wet nose] …… [trembling exhale, holding back tears] …… [sniffs quietly] …… [stuttering inhale] …… [trembling exhale]'
t br_hurry 0.2 '[breathing fast and shallow, panicking, hurrying] …… [quick inhale] [quick exhale] [quick inhale] [quick exhale] [quick inhale] …… [sharp inhale, freezes]'
t br_nose 0.3 '[breathes in through the nose, tired] …… [breathes out through the nose, tired] …… [breathes in through the nose, tired] …… [breathes out through the nose, tired]'
t br_choke 0.2 '[inhales, breath catches in the throat] …… [holds breath] …… [tiny exhale] …… [inhales, breath catches in the throat]'
s x_nose 4 0.45 'Close-up foley of a tired woman breathing slowly in through her nose, then a pause. Soft airflow only, no humming, no voice.'
s x_shiver 5 0.45 'Close-up foley: a frightened woman breathing out slowly, the airflow shivering and stuttering as if she is freezing cold. Air only, no voice.'
s x_sniff 5 0.45 'Close-up foley: a woman crying silently, one stuttering sniff in through a wet nose, a pause, then one long shaky breath out through the mouth. Air only, no voice.'
wait
