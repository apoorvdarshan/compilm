#!/bin/zsh
# refresh the copies of other jobs' sounds that the endings lean on (run from sound/end); the endings themselves never read outside this folder
cd "$(dirname $0)/.." && D=src/dep
for s in cicadas higurashi gulls sea railcar room crossing; do ffmpeg -v error -y -t 4 -i ../ambience/stems/$s.wav -c:a pcm_s24le $D/ev_$s.wav; done
ffmpeg -v error -y -ss 37 -t 8 -i ../ambience/stems/after.wav -c:a pcm_s24le $D/air_from_888.wav
cp ../foley_2/pick_pinch.wav $D/pinch_foley2.wav; cp ../folds/lines/line_fingernail_12f.wav ../folds/takes/4_sheet_c.wav ../folds/layers/6_set.wav ../folds/layers/2_set.wav $D/
shasum ../ambience/pick_evening.wav ../foley_2/pick_pinch.wav ../folds/takes/4_sheet_c.wav > $D/versions.txt
