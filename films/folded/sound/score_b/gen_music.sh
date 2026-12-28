#!/bin/zsh
cd "$(dirname "$0")/../.."
R=sound/score_b/raw
m(){ tools/flow music --who score_b --out $R/$1.mp3 --dur $2 --prompt "$3" & }
m song_a 40 "Original nostalgic late-1960s Japanese popular ballad (kayokyoku), instrumental only, no vocals. 80 BPM, 4/4, A minor, sentimental pentatonic minor melody. Lead melody on tremolo mandolin doubled by a small warm violin section, nylon-string guitar arpeggios, upright bass, soft brushed drums, a little vibraphone. The melody starts immediately in the first second. Wistful seaside evening, mono vintage recording, simple memorable tune, steady tempo."
m song_b 40 "Original melancholic 1960s Japanese mood ballad, instrumental only, no vocals. 80 BPM, 4/4, A minor. Lead melody on a breathy alto saxophone with slow vibrato, answered by Hawaiian steel guitar, over nylon guitar, upright bass and brushes. The melody starts immediately. Old mono radio broadcast sound, tender, lonely station at dusk, simple singable phrases, steady tempo."
m song_c 40 "Original tender 1960s Japanese popular song sung by one woman with a warm mature alto voice, wordless, only soft 'la la' and humming, no lyrics, no words. 80 BPM, 4/4, A minor, pentatonic minor melody, nylon guitar arpeggios, upright bass, brushes, small string section. The singing starts immediately. Mono vintage recording, seaside dusk, wistful, steady tempo."
wait
