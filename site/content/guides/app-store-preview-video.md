---
title: "App Store preview videos: rules and specs"
description: "Apple's rules for App Store app previews: captured from the app, 15 to 30 seconds, up to three per device size and language, 500 MB. And where a film fits."
path: /guides/app-store-preview-video/
section: guides
summary: "Apple's own rules and technical specs for App Store previews, and why a launch film belongs elsewhere."
published: 2026-12-13
updated: 2026-12-14
related: [/for/mobile-apps/, /for/mac-apps/, /compare/code-made-film-vs-screen-recorded-demo/, /work/title-sting/]
faq:
  - q: "Can a launch film be an App Store preview?"
    a: "No. Apple describes app previews as footage captured on device, demonstrating the app's features and interface. A launch film belongs in launch posts, the website and ads."
  - q: "How long can a preview be?"
    a: "Between 15 and 30 seconds, according to App Store Connect's specifications."
sources:
  - title: "App preview specifications, App Store Connect Help"
    url: https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications/
  - title: "Show more with app previews, Apple Developer"
    url: https://developer.apple.com/app-store/app-previews/
  - title: "App Review Guidelines, 2.3 Accurate Metadata"
    url: https://developer.apple.com/app-store/review/guidelines/#accurate-metadata
---

App previews autoplay on an App Store product page and in search results. Apple is strict about what they may contain, and that decides where a launch film can and cannot go.

## What Apple allows

Apple describes app previews as demonstrating the features, functionality and user interface of an app using footage captured on device. Its App Review Guidelines on accurate metadata expect previews to show the app itself. A launch film is not an app preview, however it is made, and every Compilm page says so.

## Apple's specs

From App Store Connect's app preview specifications:

| | |
|---|---|
| Number | Up to three per supported device size and language |
| Length | 15 to 30 seconds |
| File size | Up to 500 MB |
| Default poster frame | 5 seconds in (you can choose another) |
| Formats | .mov, .m4v, .mp4 in H.264; .mov in ProRes 422 (HQ) |
| H.264 target bit rate | 10 to 12 Mbps |
| Frame rate | Up to 30 fps |
| Audio | Stereo, 256 kbps AAC, 44.1 or 48 kHz |
| Orientation | iOS: portrait or landscape; macOS, tvOS, visionOS: landscape only |

Resolutions are device-specific; check the accepted resolution for each device in App Store Connect.

## Where the film goes instead

Launch posts, the website, Product Hunt and paid social ads have no such rule, and that is where a story earns attention. See [launch films for mobile apps](/for/mobile-apps/) and [Mac apps](/for/mac-apps/).

## A sting is still useful

Some developers open a screen-recorded demo elsewhere, on a website or in a social post, with a short title card. A [title sting](/work/title-sting/) can do that job; inside the App Store preview itself, follow Apple's rules and show the app.
