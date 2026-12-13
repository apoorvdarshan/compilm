---
title: "A launch film as a homepage hero video"
description: "How to put a launch film at the top of a website: Chrome always allows muted autoplay, sound needs a click, and a poster image and small files keep it fast."
path: /guides/homepage-hero-video/
section: guides
summary: "How to use a launch film as a homepage hero video: muted autoplay, a sound button, a poster image and file sizes."
published: 2026-12-13
updated: 2026-12-13
related: [/for/saas/, /guides/captions-and-subtitles/, /guides/youtube-upload-encoding/, /work/teaser/]
faq:
  - q: "Will the film autoplay on our homepage?"
    a: "Muted, yes: Chrome's policy is that muted autoplay is always allowed. Autoplay with sound depends on how the visitor has interacted with your site, so give them a sound button."
  - q: "Should the hero load the full film?"
    a: "No. Load a short muted loop with a poster image, and open the full film with sound when the visitor asks."
sources:
  - title: "Autoplay policy in Chrome, Chrome for Developers"
    url: https://developer.chrome.com/blog/autoplay
  - title: "The Video Embed element, MDN Web Docs"
    url: https://developer.mozilla.org/en-US/docs/Web/HTML/Element/video
---

The top of a homepage is the most valuable space on a website. A few seconds of a launch film there can say what a product feels like before anyone reads a word.

## What browsers allow

Chrome's autoplay policy is simple: muted autoplay is always allowed. Autoplay with sound is allowed only in some cases, such as when the user has interacted with the site. Plan for silence: the hero loop must work without sound, and the full film with sound should start when the visitor presses play.

## The markup

```html
<video autoplay muted loop playsinline poster="/hero.jpg" preload="metadata">
  <source src="/hero.webm" type="video/webm">
  <source src="/hero.mp4" type="video/mp4">
</video>
```

`muted` and `playsinline` let it autoplay on phones; `poster` shows a still until the video plays; `preload="metadata"` avoids downloading the whole file before it is needed.

## Keep it light

Use a short loop, 6 to 15 seconds, not the full film. Scale it to the size it is shown, encode without audio, and offer a WebM and an MP4. Respect visitors who prefer reduced motion with the `prefers-reduced-motion` media query, showing the poster instead.

## Then the full film

A "Watch with sound" button can open the full film from YouTube or your own file. Burned-in subtitles help if the film has dialogue: see [captions and subtitles](/guides/captions-and-subtitles/).

## Which package

A [teaser](/work/teaser/) of 15 to 30 seconds is a natural hero loop, and the packages deliver horizontal and vertical versions for desktop and mobile layouts.
