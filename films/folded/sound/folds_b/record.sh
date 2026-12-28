#!/bin/zsh
# records the raw bones; each line: name|seconds|influence|prompt
cd "$(dirname $0)/../.."
N="Isolated foley recording, very close microphone, dead dry studio booth, no reverb, no music, no voice, no background noise."
while IFS='|' read -r n d i p; do
  [ -z "$n" ] && continue
  [ -e sound/folds_b/raw/$n.mp3 ] && continue
  tools/flow sfx --who folds_b --out sound/folds_b/raw/$n.mp3 --dur $d --influence $i --prompt "$p $N" >> sound/folds_b/raw/_log.txt 2>&1 &
done < ${1:-/dev/stdin}
wait
