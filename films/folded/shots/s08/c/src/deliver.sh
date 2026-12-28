#!/bin/sh
# deliver.sh FRAMES_DIR NAME : lossless-ish master from the frames, and the sheet of the window that plays
set -e
D=$1; N=$2
ffmpeg -v error -n -framerate 24 -start_number 0 -i $D/%04d.png -c:v libx264 -preset slow -crf 10 -pix_fmt yuv420p -vf "scale=out_color_matrix=bt709:out_range=tv" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart $N.mp4
ffmpeg -v error -n -ss 1.0 -t 3.75 -i $N.mp4 -vf "fps=8,scale=270:-2,tile=10x3" -frames:v 1 -q:v 3 ${N}_sheet.jpg
ffprobe -v error -show_entries stream=width,height,r_frame_rate,nb_frames,duration -of csv=p=0 $N.mp4
