#!/bin/sh
# Final encode: rendered frames + mixed sound -> out/blink2.mp4 (1920x818, 24 fps, H.264 + AAC)
set -e
cd "$(dirname "$0")"
ffmpeg -y -loglevel error -framerate 24 -i out/frames/f%05d.png -i out/blink2_mix.wav \
  -vf "vignette=angle=0.42:mode=forward" \
  -c:v libx264 -preset slow -crf 17 -maxrate 20M -bufsize 40M -profile:v high -pix_fmt yuv420p -tune film \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart out/blink2.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of compact out/blink2.mp4
