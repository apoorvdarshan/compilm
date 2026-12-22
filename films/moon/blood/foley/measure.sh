#!/bin/zsh
# Peak and mean per cue window: full band, then above 300 Hz (what a phone speaker plays).
cd "$(dirname "$0")/../.."
m(){ ffmpeg -hide_banner -ss $1 -t $2 -i sound/stems/foley.wav -af "$3volumedetect" -f null - 2>&1 | grep -E "mean_vol|max_vol" | awk '{printf "%7s",$5}'; }
for w in "prod1 10.6 0.3" "prod3 11.8 0.5" "roll 13.3 1.3" "flop 14.7 0.4" "slurp 15.4 1" "knot 20.1 0.6" "twang 22.2 0.4" "strain 22.6 0.38" "PLOP 23 0.15" "rain 23.15 0.6" "boing1 24.8 0.6" "boing2 25.7 0.6" "boing3 26.6 0.6" "boing4 27.4 0.6" "whip 28.85 0.3" "flaps 29.3 0.6" "catland 30 0.22" "meow 30.27 0.55" "creaks 33.3 1.7" "tight 35.2 0.4" "strain2 35.6 1.2" "blink 37.4 0.1" "lift 39.5 0.9" "wave 40.6 1" "swish 46.1 0.9" "hinge 47.45 1.1" "steps 48.58 2.1" "honk-gap 50.75 0.7" "settle 51.46 0.6"; do set -- ${=w}; printf "%-9s full %s   >300Hz %s\n" $1 "$(m $2 $3 '')" "$(m $2 $3 'highpass=f=300,highpass=f=300,')"; done
