#!/bin/sh
# A quick preview of the whole film: every second frame at a third of the size, then out/seed_preview.mp4 with the sound.
cd "$(dirname "$0")/.." || exit 1
echo "PREVIEW start $(date '+%H:%M')" >> out/render.log
blender -b "$PWD/seed.blend" -P "$PWD/render.py" -- --range=1-2160 --step=2 --percent=33 --samples=8 --out=out/preview --resume --noblur >> out/preview.log 2>&1
ffmpeg -y -loglevel error -framerate 12 -pattern_type glob -i 'out/preview/f*.png' -i out/seed_mix.wav \
  -vf "colorbalance=rs=-0.025:gs=-0.005:bs=0.03:rh=0.03:gh=0.008:bh=-0.035,eq=contrast=1.06:saturation=1.07,vignette=angle=0.4:mode=forward,scale=trunc(iw/2)*2:trunc(ih/2)*2" \
  -r 24 -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart out/seed_preview.mp4 >> out/render.log 2>&1 \
  && echo "PREVIEW done $(date '+%H:%M') -> out/seed_preview.mp4" >> out/render.log || echo "PREVIEW encode failed $(date '+%H:%M')" >> out/render.log
