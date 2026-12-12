#!/bin/sh
# Joins the rendered frames and the sound into the finished clip.
#   ./encode.sh [crf]        frames: out/frames/f00001.png ... f00240.png, sound: out/anime_test_mix.wav
# H.264 + AAC, 1920x818, 24 fps. No filters: the picture is exactly the rendered frames.
set -e
cd "$(dirname "$0")"
CRF="${1:-16}"
mkdir -p preview
ffmpeg -hide_banner -loglevel error -y \
  -framerate 24 -start_number 1 -i out/frames/f%05d.png \
  -i out/anime_test_mix.wav \
  -c:v libx264 -preset slow -crf "$CRF" -pix_fmt yuv420p \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 192k -movflags +faststart -shortest \
  preview/anime_test.mp4
ls -l preview/anime_test.mp4 | awk '{printf "preview/anime_test.mp4  %.1f MB\n", $5 / 1048576}'
