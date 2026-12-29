#!/bin/zsh
# deliver.sh FRAMES_DIR CLIP_NAME : encode once from the rendered frames, then make key, end and sheet
set -e
cd "$(dirname "$0")/.."
ffmpeg -v error -y -framerate 24 -i "$1/f_%03d.png" -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset medium -crf 9 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -threads 2 -movflags +faststart "$2"
cp "$1/f_000.png" key.png
cp "$1/f_065.png" end.png
ffmpeg -v error -y -i "$2" -vf "select='not(mod(n,3))',scale=270:-2,tile=8x3" -frames:v 1 -q:v 3 pick_sheet.jpg
ffprobe -v error -count_frames -select_streams v -show_entries stream=width,height,r_frame_rate,nb_read_frames -of csv=p=0 "$2"
