#!/bin/zsh
# say.sh ROUND STABILITY SEED "TEXT" id:name ...   -> raw/ROUND_name.mp3 (skips a line already made)
cd ${0:a:h}/../..
r=$1; s=$2; seed=$3; t=$4; shift 4
for v in "$@"; do
  o=sound/voice_man/raw/${r}_${v#*:}; [ -e $o.mp3 ] && continue
  ( tools/flow tts --who voice_man --out $o.mp3 --voice ${v%%:*} --stability $s --seed $seed --prompt "$t" > $o.log 2>&1 || echo "FAIL ${v#*:} $(tail -c 300 $o.log)" ) &
done; wait
