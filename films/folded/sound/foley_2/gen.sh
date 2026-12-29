#!/bin/zsh
# usage: sound/foley_2/gen.sh prompts.tsv   (run from films/folded) : three at a time through the shared queue
one() { IFS=$'\t' read -r n d i p <<< "$1"; tools/flow sfx --who foley_2 --out sound/foley_2/raw/$n.mp3 --dur $d --influence $i --prompt "$p"; }
c=0
while IFS= read -r l; do one "$l" & c=$((c+1)); (( c % 4 == 0 )) && wait; done < $1
wait
