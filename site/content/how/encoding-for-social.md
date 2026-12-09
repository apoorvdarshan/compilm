---
title: "Encoding blink: PNG frames to an MP4 for sharing"
description: "What blink's encode.sh does: 2,016 PNG frames and the mix become one H.264 and AAC MP4 at 1920×818, with fast start, a vignette and a final check."
path: /how/encoding-for-social/
section: how
summary: "A nine-line shell script turns the rendered frames and the mix into the MP4 that gets uploaded."
published: 2026-12-09
updated: 2026-12-09
related: [/how/rendering-in-cycles/, /how/sound-cue-sheet/, /films/blink/]
faq:
  - q: "Does encode.sh make vertical versions?"
    a: "No. It makes one file, the 1920×818 master in its 2.35:1 frame. Commissioned films come in the formats each launch needs; see [the packages](/work/#packages)."
  - q: "Can I re-encode without rendering again?"
    a: "Yes. encode.sh only reads `out/frames` and `out/blink_mix.wav`, so you can change its settings and run it again without opening Blender."
  - q: "What does +faststart do?"
    a: "It runs a second pass that moves the MP4's index, the moov atom, to the beginning of the file. ffmpeg's documentation says this gives better playback, and YouTube's recommended upload settings ask for it."
sources:
  - title: "YouTube recommended upload encoding settings"
    url: https://support.google.com/youtube/answer/1722171
  - title: "FFmpeg Filters Documentation: vignette"
    url: https://ffmpeg.org/ffmpeg-filters.html#vignette
  - title: "FFmpeg Formats Documentation: MOV/MPEG-4/ISOMBFF muxers"
    url: https://ffmpeg.org/ffmpeg-formats.html#MOV_002fMPEG_002d4_002fISOMBFF-muxers
  - title: "FFmpeg Codecs Documentation: libx264"
    url: https://ffmpeg.org/ffmpeg-codecs.html#libx264_002c-libx264rgb
  - title: "FFmpeg Codecs Documentation: AAC"
    url: https://ffmpeg.org/ffmpeg-codecs.html#aac
  - title: "ffmpeg Documentation"
    url: https://ffmpeg.org/ffmpeg.html
---

After rendering and mixing, [blink](/films/blink/) is 2,016 numbered PNG files and one WAV file. `encode.sh`, nine lines of shell, turns them into the MP4 that gets uploaded and shared: 1920 by 818 pixels at 24 frames a second, with H.264 video and AAC audio. This is the whole script:

```sh
#!/bin/sh
# Final encode: rendered frames + mixed sound -> out/blink.mp4 (1920x818, 24 fps, H.264 + AAC)
set -e
cd "$(dirname "$0")"
ffmpeg -y -loglevel error -framerate 24 -i out/frames/f%05d.png -i out/blink_mix.wav \
  -vf "vignette=angle=0.42:mode=forward" \
  -c:v libx264 -preset slow -crf 17 -maxrate 20M -bufsize 40M -profile:v high -pix_fmt yuv420p -tune film \
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart out/blink.mp4
ffprobe -v error -show_entries format=duration,size:stream=codec_name,width,height,r_frame_rate -of compact out/blink.mp4
```

## Inputs

`set -e` stops the script at the first error, and `cd "$(dirname "$0")"` moves into the film's folder, so the script works from wherever it is called. `-framerate 24 -i out/frames/f%05d.png` reads the numbered frames that [render.py](/how/rendering-in-cycles/) wrote, `f00001.png` to `f02016.png`, as a 24 fps video: 2,016 frames make exactly 84 seconds. `-i out/blink_mix.wav` adds the 48 kHz stereo mix built from [the cue sheet](/how/sound-cue-sheet/).

## A vignette, added last

```sh
  -vf "vignette=angle=0.42:mode=forward" \
```

ffmpeg's vignette filter darkens the picture towards its edges. In forward mode, as its documentation puts it, the larger the distance from the central point, the darker the image becomes. The angle is the filter's lens angle, 0.42 radians here against a default of π/5. This is the only adjustment to the look made after rendering: exposure per shot, the AgX colour transform and the bloom all happen in Blender, described in [rendering in Cycles](/how/rendering-in-cycles/) and [cameras in code](/how/cameras-in-code/).

## Video

```sh
  -c:v libx264 -preset slow -crf 17 -maxrate 20M -bufsize 40M -profile:v high -pix_fmt yuv420p -tune film \
```

- `libx264` encodes H.264, and `-preset slow` picks one of x264's slower encoding presets.
- `-crf 17` puts the encoder in constant quality mode: it varies the bitrate to hold a level of quality rather than aiming at a file size.
- `-maxrate 20M -bufsize 40M` puts a ceiling on that. ffmpeg defines `maxrate` as a maximum bitrate tolerance, which needs `bufsize`, the size of the rate-control buffer, set alongside it.
- `-profile:v high -pix_fmt yuv420p` asks for the H.264 High profile with 4:2:0 chroma, where colour is stored at half the resolution of brightness. The rendered PNGs are full RGB, so this is where they are converted.
- `-tune film` sets x264's tuning for film content.

## Audio and length

```sh
  -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart out/blink.mp4
```

The audio is AAC at 256 kbit/s and 48 kHz. ffmpeg's built-in AAC encoder uses the Low Complexity profile unless told otherwise, which its documentation calls the most compatible. `-shortest` finishes the file when the shortest stream ends; the picture and the mix are both 84 seconds long.

## Fast start

`-movflags +faststart` runs a second pass that moves the MP4's index, the moov atom, to the beginning of the file. The index is usually written at the end, and the ffmpeg documentation notes that moving it to the start gives better playback. YouTube's recommended upload settings ask for the same thing under the MP4 container.

## A final check

The last line runs `ffprobe` on the result and prints its duration, size, codecs, width, height and frame rate, so a wrong length, frame size or frame rate shows up straight away.

## How it compares with YouTube's recommendations

blink is on YouTube, and YouTube publishes recommended encoding settings for uploads. This is how `encode.sh` lines up with them:

| | YouTube recommends | encode.sh |
|---|---|---|
| Container | MP4, with the moov atom at the front | MP4 with `+faststart` |
| Video | H.264, High Profile, progressive scan, 4:2:0 chroma | libx264, `-profile:v high`, `yuv420p`, progressive frames |
| Frame rate | The same rate the content was recorded at | 24 fps, the rate the film is animated and rendered at |
| Video bitrate | Variable, with no limit required | Constant quality (CRF 17), capped at 20 Mbit/s |
| Audio | AAC-LC, Opus or Eclipsa Audio; stereo; 48 kHz | AAC-LC, stereo, 48 kHz |
| Audio bitrate | 384 kbps for stereo | 256 kbit/s |
| GOP and B-frames | Two consecutive B-frames, closed GOP of half the frame rate | Not set, so x264's defaults apply |

The encode follows most of the list. Its audio bitrate is lower than YouTube suggests, and it leaves the GOP structure to x264. YouTube's help page also says its player adapts to videos that are not 16:9, so `encode.sh` keeps the 2.35:1 frame as it is, with no black bars added to the file.

## Other platforms

Other platforms publish their own limits on size, length and aspect ratio; [launch video sizes](/guides/launch-video-sizes/) collects them. `encode.sh` makes a single master file. Because the frames and the mix stay on disk, other versions can be encoded from them without rendering anything again. The script is [encode.sh on GitHub](https://github.com/apoorvdarshan/compilm/blob/main/films/blink/encode.sh).
