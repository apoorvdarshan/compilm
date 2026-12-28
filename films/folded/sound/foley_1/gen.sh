#!/bin/zsh
# Draws raw sounds from prompts.tsv (name, seconds, influence, prompt) through the shared queue. Skips what exists.
cd "$(dirname $0)/../.."
mkdir -p sound/foley_1/work; f=${1:-sound/foley_1/prompts.tsv}
while IFS=$'\t' read -r n d i p; do
  [[ -z $n || -e sound/foley_1/raw/$n.mp3 ]] && continue
  tools/flow sfx --who foley_1 --out sound/foley_1/raw/$n.mp3 --dur $d --influence $i --prompt "$p" > sound/foley_1/work/$n.log 2>&1 &
done < $f
wait
for l in sound/foley_1/work/*.log; do grep -q '"ok": true' $l || { echo "FAIL $l"; tail -c 300 $l; }; done
ls sound/foley_1/raw | wc -l
