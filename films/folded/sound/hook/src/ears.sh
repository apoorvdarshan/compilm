#!/bin/bash
# what an offline classifier hears in each opening: windows of 1 s and 1.25 s. usage: ears.sh DIR
cd "$(dirname "$0")/../../.."; for f in $1/open?_*.wav; do case $f in *_fx.wav) continue;; esac; echo "== $(basename $f)"; for w in 0.8 1.25; do sound/hook/work/ear -w $w -n 4 $f | grep -v ==; done; done
