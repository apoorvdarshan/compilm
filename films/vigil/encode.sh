#!/bin/sh
# Encode a version: rendered frames + mixed sound -> out/vigil_<version>.mp4 (1920x818, 24 fps, H.264 + AAC)
#   ./encode.sh v1
set -e
cd "$(dirname "$0")"
V="${1:-v1}"
SRC="out/$V/all"; [ -d "$SRC" ] || SRC="out/$V/frames"
ffmpeg -y -loglevel error -framerate 24 -i "$SRC/f%05d.png" -i "out/$V/vigil_mix.wav" \
  -vf "vignette=angle=0.45:mode=forward,noise=c0s=3:c0f=t+u" \
  -c:v libx264 -preset slow -crf 17 -maxrate 20M -bufsize 40M -profile:v high -pix_fmt yuv420p -tune film \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart "out/vigil_$V.mp4"
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of compact "out/vigil_$V.mp4"
