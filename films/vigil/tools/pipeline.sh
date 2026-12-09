#!/bin/sh
# Render every version in order and encode each one as soon as its frames are complete.
# Resumable: frames already rendered are skipped, so running it again just continues.
cd "$(dirname "$0")/.." || exit 1
run() {
  V="$1"; R="$2"; S="$3"
  echo "RENDER $V $R ($S samples) $(date '+%H:%M')" >> out/pipeline.log
  blender -b "$PWD/out/$V/vigil_$V.blend" -P "$PWD/render.py" -- --range="$R" --samples="$S" --out="out/$V/frames" --resume >> "out/$V/render.log" 2>&1
  if python3 tools/assemble.py "$V" >> "out/$V/finish.log" 2>&1 && ./encode.sh "$V" >> "out/$V/finish.log" 2>&1; then
    echo "FINISHED $V $(date '+%H:%M') -> out/vigil_$V.mp4" >> out/pipeline.log
  else
    echo "INCOMPLETE $V $(date '+%H:%M') (see out/$V/finish.log)" >> out/pipeline.log
  fi
}
echo "START $(date '+%H:%M')" >> out/pipeline.log
run v1 1-912 24
run v2 805-1644 16
run v3 1537-2580 16
run v4 2473-2940 16
echo "ALL DONE $(date '+%H:%M')" >> out/pipeline.log
