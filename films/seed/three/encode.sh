#!/bin/sh
# Final encode: the rendered frames and the mixed sound -> out/seed.mp4 (1920x818, 24 fps, H.264 + AAC).
# The colour grade, vignette and grain are already in the frames.
set -e
cd "$(dirname "$0")"
ffmpeg -y -loglevel error -framerate 24 -i out/frames/f%05d.png -i ../out/seed_mix.wav \
  -c:v libx264 -preset slow -crf 16 -maxrate 24M -bufsize 48M -profile:v high -pix_fmt yuv420p -tune animation \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart out/seed.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of compact out/seed.mp4