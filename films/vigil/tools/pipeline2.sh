#!/bin/sh
# After the main pipeline: render the prologue and encode v5 (the prologue followed by v4). Resumable.
cd "$(dirname "$0")/.." || exit 1
W="$1"
while kill -0 "$W" 2>/dev/null; do sleep 60; done
echo "RENDER v5 prologue 1-336 $(date '+%H:%M')" >> out/pipeline.log
blender -b "$PWD/out/v5/prologue_v5.blend" -P "$PWD/render.py" -- --range=1-336 --samples=32 --out=out/v5/prologue --resume >> out/v5/render.log 2>&1
if python3 tools/assemble.py v5 >> out/v5/finish.log 2>&1 && ./encode.sh v5 >> out/v5/finish.log 2>&1; then
  echo "FINISHED v5 $(date '+%H:%M') -> out/vigil_v5.mp4" >> out/pipeline.log
else
  echo "INCOMPLETE v5 $(date '+%H:%M') (see out/v5/finish.log)" >> out/pipeline.log
fi
