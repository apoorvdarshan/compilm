#!/bin/sh
# four: joins the finished frames, the sound and the subtitles into the film.
#   ./encode.sh [crf]      needs out/frames (compose.py), out/four_mix.wav (audio/mix.py), out/subs (subs.py)
# H.264 + AAC, 1920x818, 24 fps.  The subtitle times come from scene/story.py through tools/subtimes.py;
# the end title fades in.
set -e
cd "$(dirname "$0")"
CRF="${1:-18}"
mkdir -p preview
INPUTS=""
FILTER="[0:v]null[v0]"
i=0
while read -r name a b; do
  i=$((i + 1))
  INPUTS="$INPUTS -loop 1 -framerate 24 -t 61 -i out/subs/$name.png"
  if [ "$name" = "title" ]; then
    FILTER="$FILTER;[$i:v]fade=t=in:st=$a:d=0.45:alpha=1[t$i];[v$((i - 1))][t$i]overlay=format=auto:shortest=0:enable='between(t,$a,$b)'[v$i]"
  else
    FILTER="$FILTER;[v$((i - 1))][$i:v]overlay=format=auto:shortest=0:enable='between(t,$a,$b)'[v$i]"
  fi
done <<EOF
$(python3 tools/subtimes.py)
EOF
A=$((i + 1))
# shellcheck disable=SC2086
ffmpeg -hide_banner -loglevel error -y -framerate 24 -start_number 1 -i out/frames/f%05d.png $INPUTS -i out/four_mix.wav \
  -filter_complex "$FILTER" -map "[v$i]" -map "$A:a" -t 60 \
  -c:v libx264 -preset slow -crf "$CRF" -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 192k -movflags +faststart preview/four.mp4
ls -l preview/four.mp4 | awk '{printf "preview/four.mp4  %.1f MB\n", $5 / 1048576}'
