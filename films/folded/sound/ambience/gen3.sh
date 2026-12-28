#!/bin/zsh
# third round: a sea that does not gurgle; run from films/folded
g(){ tools/flow sfx --who ambience --out "sound/ambience/raw/$1.mp3" --dur $2 --influence $3 --prompt "$4" > "sound/ambience/raw/$1.json" 2>&1 & }
g sea_b 30 0.6 "Distant ocean surf heard from high on a hillside, a soft continuous airy wash that slowly swells and falls, far away, no splashes, no bubbles, no birds"
g sea_c 30 0.4 "Far-off calm sea at evening, gentle hush of long slow waves on a beach a kilometre away, smooth, airy, quiet"
g air_a 30 0.5 "Open window on a still summer evening by the sea, very soft warm outdoor air, faint leaves, no insects, no birds, no waves, no traffic"
wait
