---
title: "Encoding a launch film for YouTube upload"
description: "YouTube's recommended upload settings: MP4, H.264, AAC, the original frame rate and 8 Mbps at 1080p. An ffmpeg command for a launch film that follows them."
path: /guides/youtube-upload-encoding/
section: guides
summary: "YouTube's recommended upload encoding, and an ffmpeg command that follows it for a 1080p launch film."
published: 2026-12-13
updated: 2026-12-14
related: [/how/encoding-for-social/, /guides/youtube-launch-video/, /guides/youtube-shorts-specs/, /glossary/lufs/]
faq:
  - q: "What bitrate should a 1080p upload use?"
    a: "YouTube recommends 8 Mbps for 1080p at 24, 25 or 30 fps and 12 Mbps at 48, 50 or 60 fps for SDR video, and says no bitrate limit is required."
  - q: "Should I change the frame rate?"
    a: "No. YouTube asks for content to be uploaded at the frame rate it was recorded or made at."
sources:
  - title: "Recommended upload encoding settings, YouTube Help"
    url: https://support.google.com/youtube/answer/1722171
  - title: "FFmpeg H.264 encoding guide"
    url: https://trac.ffmpeg.org/wiki/Encode/H.264
---

YouTube re-encodes everything you upload, so the upload should give it the best starting point. Its help page lists the settings it recommends.

## YouTube's recommendations

- **Container:** MP4, with the moov atom at the front (fast start) and no edit lists.
- **Video:** H.264, progressive, High Profile, two consecutive B frames, closed GOP of half the frame rate, CABAC, variable bitrate, 4:2:0 chroma.
- **Frame rate:** the one it was made at. 24, 25, 30, 48, 50 and 60 are common.
- **Bitrate for SDR:** 8 Mbps at 1080p and standard frame rates, 12 Mbps at high frame rates. No limit is required.
- **Audio:** AAC-LC or Opus, stereo, 48 kHz; 384 kbps recommended for stereo AAC.

## An ffmpeg command

For a 1080p film made at 24 fps from PNG frames and a WAV mix:

```sh
ffmpeg -framerate 24 -i frames/f%05d.png -i mix.wav \
  -c:v libx264 -profile:v high -preset slow -crf 16 -bf 2 -g 12 \
  -pix_fmt yuv420p -c:a aac -b:a 384k -ar 48000 -movflags +faststart film.mp4
```

`-crf 16` keeps quality high and lets the bitrate rise above YouTube's recommendation where the picture needs it; `-g 12` gives a GOP of half the frame rate; `-movflags +faststart` moves the moov atom to the front.

## Wide films

A 2.35:1 film such as 1920 by 818 uploads as is. YouTube adds the bars. Do not pad it to 16:9 yourself for YouTube; pad only for platforms that need a fixed frame.

## Loudness

YouTube does not publish a loudness target on this page. The Compilm films so far are mastered by loudness, between -14 and -18 LUFS integrated: see [LUFS](/glossary/lufs/) and blink's [encoding notes](/how/encoding-for-social/).
