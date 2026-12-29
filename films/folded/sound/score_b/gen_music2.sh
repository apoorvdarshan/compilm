#!/bin/zsh
# Ask for the written palindrome tune (E | A B C E | F E C B | A). transcribe.py says which take obeys.
cd "$(dirname "$0")/../.."
R=sound/score_b/raw
m(){ tools/flow music --who score_b --out $R/$1.mp3 --dur $2 --prompt "$3" & }
T="80 BPM, 4/4, A minor. The melody is exactly this, played slowly and clearly, one phrase repeated: pickup eighth note E4, bar one A4 (dotted quarter) B4 (eighth) C5 (quarter) E5 (quarter), bar two F5 (dotted quarter) E5 (eighth) C5 (quarter) B4 (quarter), bar three long A4. Chords: A minor, then D minor to E7, then A minor."
m tune_a 21 "Instrumental late-1960s Japanese popular ballad in mono vintage sound, no vocals. $T Lead melody on tremolo mandolin with a small violin section in unison, nylon-string guitar arpeggios, upright bass, soft brushes. Melody starts at once."
m tune_b 21 "Instrumental nostalgic 1960s Japanese mood ballad in mono vintage sound, no vocals. $T Lead melody on solo violin section, warm and simple, nylon-string guitar arpeggios, upright bass, vibraphone. Melody starts at once."
m tune_c 21 "Old mono recording, one woman with a warm mature alto voice sings wordlessly on 'la', no lyrics, 1960s Japanese popular ballad. $T Nylon-string guitar arpeggios, upright bass, small strings. Singing starts at once."
wait
