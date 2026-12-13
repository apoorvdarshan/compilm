#!/bin/sh
# …anyway: the finishing pipeline. Frames -> films -> checks -> README preview and thumbnails.
#
#   ./build.sh render               the vertical film, 1080x1920, 4 sub-frames -> out/frames. Four render.mjs processes
#                                   at once (each takes one render slot), each drawing every 4th frame; resumable:
#                                   frames already there are skipped, and missing ones get another pass
#   ./build.sh render --wide        the 16:9 film, 1920x1080 -> out/frames_wide
#   ./build.sh encode               out/frames + out/mix.wav -> out/anyway_9x16.mp4; out/frames_wide -> out/anyway_16x9.mp4
#   ./build.sh check                both films: 630 frames, 21.000 s, loudness and true peak, black and frozen stretches,
#                                   flashes, faststart; first/last frame and a contact sheet -> out/check/ (exit 1 on FAIL)
#   ./build.sh preview --seg=8.1-9.4                 a looping 480-px GIF (and WebP) for the README -> out/readme/
#   ./build.sh thumbs 2.2 8.45 16.9                  stills at film times (the exact rendered PNGs) -> out/thumbs/
#   ./build.sh all                  render both, encode both, check both (render options are passed on)
#   ./build.sh status               frames done per folder, renders running, render slots taken, the last build log
#   ./build.sh test                 the whole chain on a tiny case (scale 0.25, frames 1-60, 1 sample) in out/pipe_test
#   --detach (render, all, test)    runs in the background, own session; log and pid in <dir>/logs/; then ./build.sh status
#
# Options
#   render   --jobs=4 --samples=4 --scale=1 --range=1-630 --split=stride|chunks --retries=2 --poll=20 --dry-run
#            --fresh (moves the old frames aside, e.g. after the film changed) --force (keep frames made with other settings)
#            anything else goes to render.mjs as it is: --with=far,haze --pick=ape:ape_b --workers=2
#   encode   [9x16|16x9|both] --crf=16 --preset=slow --tune=film|animation|none --maxrate=24M (0 = no cap)
#            --gain=0 (dB on the sound, if the true peak needs room) --master (also a ProRes 4444 + 24-bit PCM .mov)
#            --allow-partial (encode the frames there are from f00001 on: tests)
#   check    [9x16|16x9|both] --frames=630 --scale=1 --lufs=-14 --lufs-tol=1 --tp=-1
#   preview  --seg=a-b[,c-d…] (film seconds, joined in order, looping) --src=9x16|16x9|<mp4>|<frame folder>
#            --width=480 --fps=12 --aspect=480:204 (crop to the 480x204 of the other films' previews) --ypos=0.5
#            --colors=256 --out=out/readme/anyway.gif --no-webp --no-denoise
#   thumbs   t1 t2 … --src=9x16|16x9|<mp4>|<frame folder> --size=1280x720 (scale and crop to fill) --jpg
#   all      --dir=out (where frames, films, reports go) --mix=out/mix.wav (none = silence)
#
# Video: H.264 High, yuv420p (BT.709 matrix and tags), 30 fps, CRF 16, preset slow, tune film (the grade has grain),
# peaks capped at 24 Mbit/s, +faststart. Sound: out/mix.wav (node audio/build.mjs) as AAC 320 kbit/s 48 kHz; silence
# stands in (with a warning) while it does not exist. The earlier Compilm films kept no ProRes master; --master makes one.
# Frame n is film time (n-1)/30 s; render.mjs --t=x draws frame round(30x)+1, and so do thumbs.
set -e
cd "$(dirname "$0")"
DIR=out
MIX=out/mix.wav
for a in "$@"; do
  case "$a" in --dir=*) DIR=${a#*=} ;; --mix=*) MIX=${a#*=} ;; esac
done
die() { echo "build: $*" >&2; exit 1; }
trap 'rc=$?; [ "$rc" = 0 ] || echo "build: stopped (exit $rc)" >&2' EXIT
# the frames say what they are (ffmpeg takes the colour tags from them)
TAGS="setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709"
warn() { echo "WARN  $*" >&2; }
set -- "${@}"
STORY=$(node --input-type=module -e "const m = await import('./src/story.js'); console.log(m.FPS, m.FRAMES, m.DURATION)")
FPS=${STORY%% *}; FRAMES=$(echo "$STORY" | cut -d' ' -f2); DURATION=${STORY##* }

detach() {  # detach <command> <args…>: runs ./build.sh <command> <args without --detach> in the background
  cmd=$1; shift
  for a do shift; [ "$a" = --detach ] && continue; set -- "$@" "$a"; done
  mkdir -p "$DIR/logs"
  log="$DIR/logs/build_${cmd}_$(date +%Y%m%d-%H%M%S).log"
  pid=$(node tools/detach.mjs "$log" "$DIR/logs/build.pid" /bin/sh ./build.sh "$cmd" "$@")
  echo "started ./build.sh $cmd $* in the background: pid $pid"
  echo "  log: $log"
  echo "  follow: ./build.sh status   or   tail -f $log      stop: kill $pid"
}
has_detach() { for a do [ "$a" = --detach ] && return 0; done; return 1; }

src_of() {  # src_of 9x16|16x9|<mp4>|<frames folder> -> SRC_MP4, SRC_FRAMES, SRC_TAG
  case "$1" in
    9x16) SRC_MP4="$DIR/anyway_9x16.mp4"; SRC_FRAMES="$DIR/frames"; SRC_TAG=9x16 ;;
    16x9) SRC_MP4="$DIR/anyway_16x9.mp4"; SRC_FRAMES="$DIR/frames_wide"; SRC_TAG=16x9 ;;
    *) if [ -d "$1" ]; then SRC_MP4=""; SRC_FRAMES=$1; else SRC_MP4=$1; SRC_FRAMES=""; fi
       SRC_TAG=$(basename "$1" | sed -e 's/\.[^.]*$//' -e 's/^anyway_//') ;;
  esac
}

# ------------------------------------------------------------------ encode
encode_one() {  # encode_one 9x16|16x9
  fmt=$1
  if [ "$fmt" = 16x9 ]; then fr="$DIR/frames_wide"; else fr="$DIR/frames"; fi
  out="$DIR/anyway_$fmt.mp4"
  [ -d "$fr" ] || die "encode $fmt: no frames in $fr (./build.sh render, with --wide for 16x9)"
  if node tools/frames.mjs "$fr" --range=1-"$FRAMES" --quiet; then
    n=$FRAMES
  else
    [ "$PARTIAL" = 1 ] || die "encode $fmt: $fr is not complete (above); render the rest, or --allow-partial for a test"
    n=$(node tools/frames.mjs "$fr" --range=1-"$FRAMES" --leading)
    [ "$n" -gt 0 ] || die "encode $fmt: no frames from f00001.png on in $fr"
    warn "encode $fmt: only the first $n frames (--allow-partial)"
  fi
  dur=$(awk "BEGIN { printf \"%.6f\", $n / $FPS }")
  if [ "$MIX" != none ] && [ -f "$MIX" ]; then
    set -- -i "$MIX"; heard=$MIX
  else
    set -- -f lavfi -i "anullsrc=r=48000:cl=stereo"; heard="silence (placeholder)"
    [ "$MIX" = none ] || warn "encode $fmt: $MIX does not exist yet: the film gets a silent track (node audio/build.mjs makes it)"
  fi
  af="aresample=48000"; [ "$GAIN" = 0 ] || af="volume=${GAIN}dB,$af"
  cap=""; [ "$MAXRATE" = 0 ] || cap="-maxrate $MAXRATE -bufsize $(( ${MAXRATE%M} * 2 ))M"
  tune=""; [ "$TUNE" = none ] || tune="-tune $TUNE"
  echo "encode $fmt: $n frames of $fr + $heard -> $out (CRF $CRF, $PRESET, tune $TUNE, cap ${MAXRATE})"
  # shellcheck disable=SC2086
  ffmpeg -hide_banner -loglevel error -y -framerate "$FPS" -start_number 1 -i "$fr/f%05d.png" "$@" \
    -map 0:v:0 -map 1:a:0 -t "$dur" \
    -vf "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,$TAGS" \
    -c:v libx264 -preset "$PRESET" $tune -crf "$CRF" $cap -profile:v high -pix_fmt yuv420p -g 60 \
    -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
    -af "$af" -c:a aac -b:a 320k -ar 48000 -ac 2 \
    -metadata title="…anyway" -metadata artist="Compilm" -movflags +faststart "$out"
  if [ "$MASTER" = 1 ]; then
    m="$DIR/anyway_${fmt}_master.mov"
    ffmpeg -hide_banner -loglevel error -y -framerate "$FPS" -start_number 1 -i "$fr/f%05d.png" "$@" \
      -map 0:v:0 -map 1:a:0 -t "$dur" \
      -vf "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv444p10le,$TAGS" \
      -c:v prores_ks -profile:v 4444 -vendor apl0 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
      -af "$af" -c:a pcm_s24le -ar 48000 -ac 2 -metadata title="…anyway" "$m"
    ls -l "$m" | awk '{ printf "  master %s  %.0f MB\n", $NF, $5 / 1e6 }'
  fi
  ffprobe -v error -show_entries format=duration,size,bit_rate:stream=codec_name,profile,width,height,r_frame_rate,pix_fmt,sample_rate -of compact "$out" | sed 's/^/  /'
}
encode() {
  FMTS=both CRF=16 PRESET=slow TUNE=film MAXRATE=24M GAIN=0 MASTER=0 PARTIAL=0
  for a do case "$a" in
    9x16|16x9|both) FMTS=$a ;;
    --crf=*) CRF=${a#*=} ;; --preset=*) PRESET=${a#*=} ;; --tune=*) TUNE=${a#*=} ;; --maxrate=*) MAXRATE=${a#*=} ;;
    --gain=*) GAIN=${a#*=} ;; --master) MASTER=1 ;; --allow-partial) PARTIAL=1 ;;
    --dir=*|--mix=*) ;;
    *) die "encode: unknown option $a" ;;
  esac; done
  [ "$FMTS" = both ] && FMTS="9x16 16x9"
  for f in $FMTS; do encode_one "$f"; done
}

# ------------------------------------------------------------------ README preview
preview() {
  SRC=9x16 SEG="" WIDTH=480 GFPS=12 ASPECT="" YPOS=0.5 COLORS=256 POUT="" WEBP=1 DENOISE=1
  for a do case "$a" in
    --seg=*) SEG=${a#*=} ;; --src=*) SRC=${a#*=} ;; --width=*) WIDTH=${a#*=} ;; --fps=*) GFPS=${a#*=} ;;
    --aspect=*) ASPECT=${a#*=} ;; --ypos=*) YPOS=${a#*=} ;; --colors=*) COLORS=${a#*=} ;; --out=*) POUT=${a#*=} ;;
    --no-webp) WEBP=0 ;; --no-denoise) DENOISE=0 ;; --dir=*|--mix=*) ;;
    *) die "preview: unknown option $a" ;;
  esac; done
  [ -n "$SEG" ] || die "preview: say which seconds, e.g. --seg=8.1-9.4 or --seg=3.2-4.2,12.3-13.5"
  src_of "$SRC"
  if [ -n "$SRC_MP4" ] && [ -f "$SRC_MP4" ]; then set -- -i "$SRC_MP4"; from=$SRC_MP4
  elif [ -n "$SRC_FRAMES" ] && [ -f "$SRC_FRAMES/f00001.png" ]; then set -- -framerate "$FPS" -start_number 1 -i "$SRC_FRAMES/f%05d.png"; from=$SRC_FRAMES
  else die "preview: nothing to read for --src=$SRC (encode first, or point at a frame folder)"; fi
  asp=""; [ -z "$ASPECT" ] || asp="_$(echo "$ASPECT" | tr ':' 'x')"
  [ -n "$POUT" ] || POUT="$DIR/readme/anyway_$SRC_TAG$asp.gif"
  mkdir -p "$(dirname "$POUT")"
  k=0; chain=""; labels=""; ins=""
  for s in $(echo "$SEG" | tr ',' ' '); do
    chain="$chain;[i$k]trim=start=${s%-*}:end=${s#*-},setpts=PTS-STARTPTS[s$k]"; labels="$labels[s$k]"; ins="$ins[i$k]"; k=$((k + 1))
  done
  crop=""; [ -z "$ASPECT" ] || { aw=${ASPECT%:*}; ah=${ASPECT#*:}; crop="crop=w='min(iw,ih*$aw/$ah)':h='min(ih,iw*$ah/$aw)':x='(iw-ow)/2':y='(ih-oh)*$YPOS',"; }
  dn=""; [ "$DENOISE" = 0 ] || dn=",hqdn3d=1.5:1.5:2.5:2.5"
  look="[0:v]split=$k$ins$chain;${labels}concat=n=$k:v=1:a=0,fps=$GFPS,${crop}scale=$WIDTH:-2:flags=lanczos$dn"
  ffmpeg -hide_banner -loglevel error -y "$@" -filter_complex \
    "$look,split[g1][g2];[g1]palettegen=max_colors=$COLORS:stats_mode=full[p];[g2][p]paletteuse=dither=sierra2_4a[gif]" \
    -map "[gif]" -loop 0 "$POUT"
  echo "PREVIEW $POUT  ($(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "$POUT"), $(ls -l "$POUT" | awk '{ printf "%.2f MB", $5 / 1e6 }'), from $from, seconds $SEG at $GFPS fps)"
  [ "$(wc -c < "$POUT")" -le 3000000 ] || warn "$POUT is over 3 MB (the other films' previews are 0.6-2.1 MB): try --aspect=480:204, --fps=10, --colors=128 or fewer seconds"
  if [ "$WEBP" = 1 ] && command -v img2webp >/dev/null 2>&1; then
    tmp="$(dirname "$POUT")/.webp_frames"; rm -rf "$tmp"; mkdir -p "$tmp"
    ffmpeg -hide_banner -loglevel error -y "$@" -filter_complex "$look[w]" -map "[w]" "$tmp/p%04d.png"
    w="${POUT%.*}.webp"
    # shellcheck disable=SC2046
    img2webp -loop 0 -o "$w" -lossy -q 72 -m 6 -d $((1000 / GFPS)) $(ls "$tmp"/p*.png) >/dev/null 2>&1 || warn "img2webp failed"
    rm -rf "$tmp"
    [ -f "$w" ] && echo "PREVIEW $w  ($(ls -l "$w" | awk '{ printf "%.2f MB", $5 / 1e6 }'))"
  fi
}

# ------------------------------------------------------------------ thumbnails
thumbs() {
  SRC=9x16 SIZE="" JPG=0 TIMES=""
  for a do case "$a" in
    --src=*) SRC=${a#*=} ;; --size=*) SIZE=${a#*=} ;; --jpg) JPG=1 ;; --dir=*|--mix=*) ;;
    --*) die "thumbs: unknown option $a" ;;
    *) TIMES="$TIMES $a" ;;
  esac; done
  [ -n "$TIMES" ] || die "thumbs: give film times in seconds, e.g. ./build.sh thumbs 2.2 8.45 16.9"
  src_of "$SRC"
  mkdir -p "$DIR/thumbs"
  ext=png; q=""; [ "$JPG" = 1 ] && { ext=jpg; q="-q:v 2"; }
  vf=null; [ -z "$SIZE" ] || vf="scale=${SIZE%x*}:${SIZE#*x}:force_original_aspect_ratio=increase:flags=lanczos,crop=${SIZE%x*}:${SIZE#*x}"
  for t in $TIMES; do
    f=$(awk "BEGIN { printf \"%d\", int($t * $FPS + 0.5) + 1 }")
    o="$DIR/thumbs/anyway_${SRC_TAG}_${t}s${SIZE:+_$SIZE}.$ext"
    png=$(printf '%s/f%05d.png' "$SRC_FRAMES" "$f")
    # shellcheck disable=SC2086
    if [ -n "$SRC_FRAMES" ] && [ -f "$png" ]; then
      ffmpeg -hide_banner -loglevel error -y -i "$png" -vf "$vf" $q -frames:v 1 "$o"; from="frame $f, $png"
    elif [ -n "$SRC_MP4" ] && [ -f "$SRC_MP4" ]; then
      ffmpeg -hide_banner -loglevel error -y -i "$SRC_MP4" -vf "select='eq(n,$((f - 1)))',$vf" -fps_mode passthrough $q -frames:v 1 "$o"; from="frame $f of $SRC_MP4"
    else die "thumbs: neither $png nor ${SRC_MP4:-an mp4} exists"; fi
    [ -s "$o" ] || die "thumbs: nothing written for ${t} s (past the end?)"
    sz=$(wc -c < "$o" | tr -d ' ')
    echo "THUMB $o  ($(ffprobe -v error -show_entries stream=width,height -of csv=s=x:p=0 "$o"), $(awk "BEGIN { printf \"%.2f MB\", $sz / 1e6 }"), $from)"
    [ "$sz" -le 2097152 ] || warn "$o is over 2 MB, YouTube's limit for a custom thumbnail: add --jpg"
  done
}

# ------------------------------------------------------------------ status
status() {
  node tools/render.mjs --status --dir="$DIR"
  if [ -f "$DIR/logs/build.pid" ]; then
    p=$(cat "$DIR/logs/build.pid")
    if kill -0 "$p" 2>/dev/null; then echo "background build: pid $p running"; else echo "background build: pid $p finished"; fi
    last=$(ls -t "$DIR"/logs/build_*.log 2>/dev/null | head -1)
    [ -z "$last" ] || { echo "last lines of $last:"; tail -n 8 "$last" | sed 's/^/  /'; }
  fi
}

cmd=${1:-help}; [ $# -gt 0 ] && shift
case "$cmd" in
  render)
    if has_detach "$@"; then detach render "$@"; exit 0; fi
    exec node tools/render.mjs "$@" ;;
  encode) encode "$@" ;;
  check) exec node tools/check.mjs "$@" ;;
  preview) preview "$@" ;;
  thumbs) thumbs "$@" ;;
  status) status ;;
  all)
    if has_detach "$@"; then detach all "$@"; exit 0; fi
    R=""; E=""
    for a do case "$a" in
      --crf=*|--preset=*|--tune=*|--maxrate=*|--gain=*|--master) E="$E $a" ;;
      --mix=*) E="$E $a" ;;
      *) R="$R $a" ;;
    esac; done
    # shellcheck disable=SC2086
    node tools/render.mjs $R
    # shellcheck disable=SC2086
    node tools/render.mjs --wide $R
    # shellcheck disable=SC2086
    encode both $E
    node tools/check.mjs both --dir="$DIR" --mix="$MIX" ;;
  test)
    if has_detach "$@"; then detach test "$@"; exit 0; fi
    DIR=out/pipe_test
    echo "== pipeline test in $DIR: frames 1-60 at scale 0.25, 1 sample, 2 processes per format"
    node tools/render.mjs --dir=$DIR --scale=0.25 --range=1-60 --samples=1 --jobs=2 --poll=15
    node tools/render.mjs --dir=$DIR --scale=0.25 --range=1-60 --samples=1 --jobs=2 --poll=15 --wide
    MIX_SAVED=$MIX
    encode 9x16 --allow-partial
    MIX=none; encode 16x9 --allow-partial; MIX=$MIX_SAVED
    node tools/check.mjs both --dir=$DIR --frames=60 --scale=0.25 --mix="$MIX" || warn "check reported a FAIL (above)"
    preview --seg=0.3-1.1,1.5-2.0 --dir=$DIR
    preview --seg=0.3-1.1,1.5-2.0 --src=16x9 --aspect=480:204 --dir=$DIR
    thumbs 0.5 1.9 --dir=$DIR
    thumbs 1.0 --src=16x9 --size=1280x720 --jpg --dir=$DIR
    echo "== pipeline test done: $DIR" ;;
  help|-h|--help) sed -n '2,39p' "$0" | sed 's/^# \{0,1\}//' ;;
  *) die "unknown command $cmd (./build.sh help)" ;;
esac