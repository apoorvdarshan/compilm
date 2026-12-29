#!/bin/zsh
# usage: src/gen.sh prompts.tsv   (from films/folded) draws every line that has no file yet, three at a time
f=${1:-sound/end/src/prompts.tsv}
one(){ [[ -s "sound/end/raw/$1.mp3" ]] && return
  for k in 1 2 3 4; do tools/flow sfx --who end_sound --out "sound/end/raw/$1.mp3" --dur $2 --influence $3 --prompt "$4" > "sound/end/raw/$1.json" 2>&1 && return; sleep $((k*7)); done; echo "FAILED $1"; tail -2 "sound/end/raw/$1.json" }
while IFS=$'\t' read -r n d i p; do
  while (( $(jobs -r | wc -l) >= 3 )); do sleep 0.3; done
  one "$n" "$d" "$i" "$p" &
done < "$f"; wait
