#!/bin/sh
# Render jobs one after another, so they never fight over the GPU.
#   tools/queue.sh <wait-for-pid|-> <blend> <range a-b> <out dir> [samples]
# Waits for the given process to exit, then renders the range from a frozen .blend (resumable).
cd "$(dirname "$0")/.." || exit 1
W="$1"; B="$2"; R="$3"; O="$4"; S="${5:-24}"
if [ "$W" != "-" ]; then
  while kill -0 "$W" 2>/dev/null; do sleep 30; done
fi
exec blender -b "$PWD/$B" -P "$PWD/render.py" -- --range="$R" --samples="$S" --out="$O" --resume
