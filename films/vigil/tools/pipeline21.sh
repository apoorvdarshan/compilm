#!/bin/sh
# After v23: render the lances (in the prologue's blend, frames 421-516) and encode v24. Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v24 the lances 421-516 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v24/prologue_v24.blend" -P "$PWD/render.py" -- --range=421-516 --out=out/v24/prologue --resume >> out/v24/render.log 2>&1
if python3 tools/assemble.py v24 >> out/v24/finish.log 2>&1 && ./encode.sh v24 >> out/v24/finish.log 2>&1; then
  echo "FINISHED v24 $(date '+%H:%M') -> out/vigil_v24.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v24 $(date '+%H:%M') (see out/v24/finish.log)" >> out/pipeline.log
fi
