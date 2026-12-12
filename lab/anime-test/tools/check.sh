#!/bin/sh
# The checks of the clip that need no eyes: a contact sheet, a frame-to-frame change scan, loudness.
#   tools/check.sh           reads out/frames and preview/anime_test.mp4, writes preview/contact_sheet.jpg
set -e
cd "$(dirname "$0")/.."
mkdir -p preview out
# every 6th frame, 8 across: 40 pictures
ffmpeg -hide_banner -loglevel error -y -framerate 24 -start_number 1 -i out/frames/f%05d.png \
  -vf "select='not(mod(n\,6))',scale=480:-1,tile=8x5:padding=4:color=0x808080" -frames:v 1 -q:v 3 preview/contact_sheet.jpg
# how much each frame differs from the one before (mean of the absolute difference, 0-255)
ffmpeg -hide_banner -loglevel error -y -framerate 24 -start_number 1 -i out/frames/f%05d.png \
  -vf "format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=out/diff.txt" -f null -
awk -F= '/pts_time/ {split($0, a, "pts_time:"); t = a[2] + 0} /YAVG/ {printf "%d %.2f\n", int(t * 24 + 0.5) + 1, $2}' out/diff.txt > out/diff_by_frame.txt
echo "largest frame-to-frame changes (frame, change):"
sort -k2 -n -r out/diff_by_frame.txt | head -12 | tr '\n' ';'
echo
if [ -f preview/anime_test.mp4 ]; then
  ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames -show_entries format=duration,size -of default=nw=1 preview/anime_test.mp4 | tr '\n' ' '
  echo
  ffmpeg -hide_banner -nostats -i preview/anime_test.mp4 -af ebur128=peak=true -f null - 2>&1 | grep -E "I:|LRA:|Peak:" | tail -3 | tr '\n' ' '
  echo
fi
