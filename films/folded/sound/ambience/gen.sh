#!/bin/zsh
# raw takes for the ambience job; run from films/folded
g(){ tools/flow sfx --who ambience --out "sound/ambience/raw/$1.mp3" --dur $2 --influence $3 --prompt "$4" > "sound/ambience/raw/$1.json" 2>&1 & }
g higurashi_a 30 0.6 "Japanese evening cicadas, higurashi, a chorus of tanna japonensis singing kana-kana-kana from a wooded hillside at sunset, clear descending metallic trills overlapping from several trees, field recording, no music, no voices"
g higurashi_b 30 0.45 "Field recording, late summer dusk in rural Japan: one higurashi cicada close by calls kanakanakana, slowing and falling, others answer from far across the valley, still air"
g higurashi_c 30 0.8 "Higurashi evening cicada call, bright bell-like pulsing trill, kana kana kana kana, several insects, steady, dense, natural ambience, stereo"
g cicadas_far 30 0.5 "Distant constant shimmering drone of many summer cicadas in trees, heard through an open window from inside a quiet wooden room, warm evening, no birds, no music"
g gulls_a 30 0.5 "A few distant seagulls calling over a small harbour at sunset, sparse single cries with long gaps, far away, open air, no waves close, no music"
g gulls_b 30 0.7 "Sparse lonely seagull cries far off over the sea, long pauses between calls, natural outdoor reverb"
g sea_a 30 0.5 "Very calm sea at a small fishing harbour heard from a hillside, soft slow distant wash of tiny waves, gentle, no gulls, no wind"
g crossing_a 30 0.6 "Distant Japanese railway level crossing warning bell, steady kan kan kan kan electronic bell, heard from far away across a seaside town, no train, no traffic"
g crossing_b 30 0.8 "Old Japanese railroad crossing bell ringing far away, regular metallic ding ding ding ding, faint, evening, reverberant open air"
g room_a 30 0.5 "Quiet room tone of an old small wooden station office with an open window, warm still air, faint creak of old timber, faint hum of an incandescent lamp, no voices"
g room_b 30 0.4 "Near-silent interior room tone, old wooden room, soft warm air, very low hum, no events"
g railcar_a 30 0.5 "Old diesel railcar idling at a small country station platform, heard from inside a building, soft low steady engine rumble, distant, no horn"
g chime_a 8 0.7 "Old Japanese station platform chime, four slow warm bell-like notes from an old loudspeaker, gentle, echoing across an empty platform, no voice"
g chime_b 8 0.5 "Vintage Showa era public address chime, soft vibraphone notes through a worn tinny horn speaker outdoors, slightly out of tune, melancholy, no speech"
g still_a 30 0.5 "Wrong silence: a completely dead anechoic stillness, no insects, no wind, just a faint low pressure in the ears, unsettling, no music, no events"
g still_b 30 0.6 "Inside a large sheet of paper held perfectly still, faint dry papery air, extremely quiet, close, eerie stillness, no music, no melody"
g still_c 20 0.6 "Air slowly being drawn out of a wooden room, a very soft low inward suction that never ends, quiet, no whoosh, no music"
wait
