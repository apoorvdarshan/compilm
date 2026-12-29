#!/bin/zsh
# second round of raw takes: single events; run from films/folded
g(){ tools/flow sfx --who ambience --out "sound/ambience/raw/$1.mp3" --dur $2 --influence $3 --prompt "$4" > "sound/ambience/raw/$1.json" 2>&1 & }
g hig_one_a 8 0.7 "ヒグラシの鳴き声、一匹、カナカナカナカナカナ、夏の夕暮れ、静かな山、フィールド録音"
g hig_one_b 8 0.8 "One single higurashi evening cicada calling alone: a glassy ringing kana-kana-kana-kana that begins fast and bright, then slows down, falls in pitch and fades away. Silence around it."
g hig_one_c 6 0.9 "A single insect call like a tiny glass bell shaken very fast, ten pulses per second, slowing and falling in pitch to nothing, outdoor evening, isolated"
g cross_c 12 0.8 "踏切の警報音、カンカンカンカンカン、遠くから聞こえる、夕方、海辺の町"
g cross_d 12 0.9 "Japanese railroad crossing alarm, fast steady identical metallic beeps, kan-kan-kan-kan, 130 beats per minute, never stopping, no train"
g gull_c 10 0.7 "Black-tailed gulls, umineko, mewing like cats, two or three distant calls over a harbour, natural, clean background"
g chime_c 7 0.9 "Four separate vibraphone notes played slowly one after another, ding, dong, ding, dong, through an old station loudspeaker, no chord, no voice"
g far_train 14 0.6 "A small two-car train passing far away along a coast at evening, soft rhythmic clack of rail joints, very distant, no horn"
wait
