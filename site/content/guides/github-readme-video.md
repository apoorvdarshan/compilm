---
title: "Video in a GitHub README: limits and tips"
description: "GitHub's limits for videos in READMEs, issues and comments: MP4, MOV or WebM, 10 MB on free plans and 100 MB on paid. How to fit a launch film's clip."
path: /guides/github-readme-video/
section: guides
summary: "GitHub's limits for uploaded video, and how to put a short clip of a launch film at the top of a README."
published: 2026-12-13
updated: 2026-12-13
related: [/for/open-source/, /for/developer-tools/, /guides/youtube-upload-encoding/, /how/encoding-for-social/]
faq:
  - q: "How big can a video on GitHub be?"
    a: "10 MB for repositories owned by a user or organisation on a free plan and 100 MB on a paid plan. Images and GIFs are limited to 10 MB."
  - q: "GIF or video?"
    a: "A short MP4 is usually far smaller than a GIF of the same clip and keeps its colour. Use a GIF only where video is not supported."
sources:
  - title: "Attaching files, GitHub Docs"
    url: https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files
---

For an open-source project, the README is the homepage. A few seconds of film at the top can make it stand out. GitHub's documentation sets the limits.

## GitHub's limits

From GitHub Docs on attaching files:

- Supported video formats: .mp4, .mov and .webm.
- 10 MB for videos in repositories owned by a user or organisation on a free plan.
- 100 MB for videos in repositories on a paid plan; to upload more than 10 MB to a paid organisation's repository you must be a member, an outside collaborator, or on a paid plan yourself.
- 10 MB for images and GIFs.

GitHub also notes that video codec support is browser-specific, so a video that plays in one browser may not play in another. H.264 in MP4 is the safest choice.

## How to add it

Drag the file into an issue, pull request or comment box. GitHub uploads it and puts a URL in the text. Paste that URL on its own line in the README, and GitHub shows a player.

## Fitting a launch film into 10 MB

A full film rarely fits a free plan's limit. Cut a clip of 10 to 20 seconds, the strongest moment, scale it to 1280 pixels wide and encode with H.264 at a modest quality. Link the clip to the full film on YouTube.

```sh
ffmpeg -ss 52 -t 12 -i film.mp4 -vf scale=1280:-2 -c:v libx264 -crf 26 \
  -preset slow -pix_fmt yuv420p -an -movflags +faststart readme-clip.mp4
```

## GIF only as a fallback

A GIF of the same clip is usually several times larger, with banding from its 256-colour palette. Use one only where video does not play.
