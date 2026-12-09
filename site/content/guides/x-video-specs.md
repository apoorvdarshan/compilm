---
title: "X video specs for a launch: posts, ads and captions"
description: "X's own limits for video posts and ads: length, file size, resolution, aspect ratio, frame rate and captions, with notes where X's help pages disagree."
path: /guides/x-video-specs/
section: guides
h1: "X video specs for a launch film"
summary: "X's published limits for video posts, video ads and Media Studio uploads, where they disagree, and settings that satisfy all of them."
published: 2026-12-09
updated: 2026-12-09
related: [/guides/launch-video-sizes/, /guides/launch-video-length/, /work/teaser/, /how/encoding-for-social/]
faq:
  - q: "How long can a video on X be?"
    a: "Up to 140 seconds and 512 MB without a subscription. X Premium and the Plus, Premium, Super and Ultra plans of The X Subscription allow videos under 4 hours, up to 16 GB."
  - q: "What aspect ratio should a launch video use on X?"
    a: "Posts accept anything from 1:2.39 to 2.39:1. The ad specs list 16:9, 1:1, 9:16, 4:5, 2:3 and 1.91:1, and recommend 9:16 for full-screen immersive ads."
  - q: "Can I add my own captions on X?"
    a: "Yes, on the web. Choose Upload caption file (.srt) below the video and upload the file. X says this works on the web only."
  - q: "Will my video loop on X?"
    a: "X's help page says videos of 60 seconds or less loop automatically."
sources:
  - title: "How to share and watch videos on X"
    url: https://help.x.com/en/using-x/x-videos
  - title: "How to upload caption (.srt) file to Posts (X)"
    url: https://help.x.com/en/using-x/upload-caption-srt-file
  - title: "X Ads creative specs"
    url: https://help.x.com/en/business-and-advertising/creative-ad-specifications
  - title: "Media Studio Library (X)"
    url: https://help.x.com/en/using-x/media-studio-faqs
---

X publishes video numbers in three places: the help page for posting, the ads creative specs, and the help page for Media Studio, its media library. They don't all agree. This guide lists each set, notes the conflicts, and ends with settings that sit inside all three. Checked December 2026.

## Posting a video

Length and file size depend on whether the account pays for X:

| | Without a subscription | Paid plans |
|---|---|---|
| Length | Up to 140 seconds | Under 4 hours |
| File size | Up to 512 MB | Up to 16 GB |
| Resolution | See the list below | 1080p, or 720p for videos over 2 hours |

"Paid plans" means X Premium, or the Plus, Premium, Super or Ultra plan of The X Subscription.

For uploads on the web, X's help page lists:

- **Resolution:** 32 × 32 minimum; 1920 × 1200 maximum (and 1200 × 1900 for vertical video)
- **Aspect ratio:** 1:2.39 to 2.39:1, inclusive
- **Frame rate:** up to 40 fps
- **Bitrate:** up to 25 Mbps

The same page has a few details worth knowing before launch day:

- Videos of 60 seconds or less loop automatically.
- Videos autoplay in timelines unless the viewer has turned autoplay off.
- Paid subscribers can download videos from posts unless you turn off "Allow video to be downloaded" while composing. X says the setting can't be changed after posting.
- A timestamp such as 0:45 in the text of a post with one video becomes a link to that moment. For now X says these links work only on iOS, with up to 50 per post.

## Captions

X can caption videos automatically, using Microsoft Azure Cognitive Services for speech-to-text. Its own caption article warns that automatic captions can miss or mistranslate audio, and says the best way to get good captions is to make the file yourself. To add one, upload the video, choose **Upload caption file (.srt)** below it, then upload the file. X says this works on the web only. The ad specs also strongly recommend closed captions or text overlays.

## Running the film as an ad

| Spec | X's ad specs |
|---|---|
| File | MP4 or MOV, up to 1 GB; under 30 MB strongly recommended |
| Length | Up to 2 min 20 s; 15 s or less recommended; select advertisers can request up to 10 min |
| 16:9 | 1920 × 1080 |
| 1:1 | 1200 × 1200 recommended; 1080 × 1080 also listed |
| 9:16 | 1080 × 1920 |
| 4:5 | 1440 × 1800 |
| 2:3 | 1080 × 1620 |
| 1.91:1 | 2064 × 1080 |
| Frame rate | 29.97 or 30 fps; up to 60 fps supported; don't raise a lower frame rate |
| Bitrate | 6,000 to 10,000 kbps at 1080p (6,000 recommended); 5,000 to 8,000 kbps at 720p |
| Codecs | H.264 (Baseline, Main or High profile, 4:2:0) with AAC-LC audio |
| Thumbnail | PNG or JPEG up to 5 MB, matching the video's aspect ratio |

Full-screen immersive video ads have figures of their own: 9:16 recommended, 720 × 1280 to 1080 × 1920, up to 60 fps, a 25 Mbps maximum bitrate with 5 to 10 Mbps as the target, and under 15 seconds recommended.

## Media Studio has its own numbers

The Media Studio help page lists limits that it says apply only there: files up to 8 GB in MP4 or MOV, landscape video up to 1920 × 1080 for videos under 2 hours, up to 60 fps, 5 to 8 Mbps recommended, and captions as an .srt sidecar or embedded CEA-608/708. Media Studio also lets you pick a frame or upload an image as the thumbnail, as long as the image has the same aspect ratio as the video, and it can schedule posts. For paid accounts it gives about 3 hours and 8 GB, against 4 hours and 16 GB on the posting page.

## Where X disagrees with itself

- **Frame rate:** 40 fps for web uploads, but 60 fps in the ad specs and in Media Studio.
- **Vertical size:** 1200 × 1900 as the web maximum, but 1080 × 1920 in the ad specs.
- **Square size:** 1200 × 1200 and 1080 × 1080 both appear in the ad specs.
- **Paid plans:** the posting page says 1080p for videos under 4 hours, then 720p for videos over 2 hours.

## Settings that fit every X page

This is our advice, built from the strictest figure on each point.

- **24, 25 or 30 fps.** All are under the 40 fps web limit, and the ad specs say not to convert a lower frame rate upwards, so a 24 fps film can stay at 24.
- **1920 × 1080 for 16:9.** It is inside every page's limits.
- **Under 140 seconds** if the account posting it might not have a paid plan, and 60 seconds or less if you want the loop.
- **H.264 and AAC-LC in an MP4,** the codecs both the ad specs and Media Studio name.
- **A test upload of any vertical file** from the web, well before launch day, given the 1200 × 1900 figure.
- **An .srt file**, uploaded from the web.

blink, the first Compilm film, fits X's posting limits as delivered: 84 seconds, 1920 × 818 at 2.35:1, and 24 fps. To run as an ad it would need a version in one of the ratios the ad specs list, the widest of which is 1.91:1. Compilm's [teaser](/work/teaser/) and [title sting](/work/title-sting/) come in horizontal and vertical versions and run well under X's 60-second loop line; [the packages](/work/#packages) have the details.
