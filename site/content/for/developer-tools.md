---
title: "Launch films for developer tools"
description: "Developers notice a wrong flag or an impossible terminal. A Compilm film can type your real commands, for Hacker News, docs, changelogs and talks."
path: /for/developer-tools/
section: for
summary: "AI-made films for CLIs, APIs, SDKs and other developer tools, with your real commands on screen."
published: 2026-12-09
updated: 2026-12-14
related: [/films/blink/, /how/the-laptop-in-code/, /work/title-sting/, /for/open-source/, /guides/youtube-launch-video/]
faq:
  - q: "Will the commands in the film be real?"
    a: "They should be. Send your real commands and output in the brief, and the film can show them exactly as written, the way blink types git status."
  - q: "Can we post the film as a Show HN?"
    a: "Not on its own. Hacker News says Show HN is for something people can try, and lists reading material and sign-up pages as off topic. Post the tool and link the film from its page."
  - q: "Is a launch film too much for a small CLI?"
    a: "Often a title sting is enough: five to ten seconds of the cursor typing your tool's name, for the README, the release post and the end of a demo."
sources:
  - title: "Show HN guidelines (Hacker News)"
    url: "https://news.ycombinator.com/showhn.html"
---

Developers watch a launch video the way they read a code review: looking for the line that is wrong. A made-up flag, a terminal that couldn't exist, stock footage of someone pointing at a screen, and they stop trusting the rest. [blink](/films/blink/) starts from this audience's world. Its hero is a terminal cursor, and its story turns on someone typing `git status`.

## Get the terminal right

In blink, the laptop screen holds an 80-column terminal grid. Each typed character is its own object that appears at its own moment, with an uneven rhythm, like a person typing. [The laptop in code](/how/the-laptop-in-code/) shows how it is built, and the code itself is on GitHub, MIT licensed, as every original Compilm film's code is. A film for your tool can show your real commands and real output, copied from your docs, so a developer who pauses on a frame sees something they could run. Send the exact commands in your brief.

The same care applies to everything around the terminal: file names, error messages, the shape of a stack trace. If it appears on screen, it should be something your tool could actually print.

## Where developer tools launch

- **Hacker News.** Show HN is for something people can try, ideally without sign-ups, and the guidelines ask you not to recruit upvotes or comments. Post the tool, and put the film on the page it links to.
- **X and YouTube.** Short cuts for posts, the full film on YouTube. See the [X video specs](/guides/x-video-specs/) and the [YouTube launch video guide](/guides/youtube-launch-video/).
- **Docs and changelog.** A short film at the top of a release's changelog entry gives the release a face without getting in the way of the reference pages.
- **Newsletters and DEV.** A still from the film, linked to the full video, gives a newsletter mention or a post on DEV a picture to lead with.
- **Talks and streams.** A film opens a conference talk or a launch stream before anyone touches a slide.

## Ideas

Illustrations, not past work:

- **The build that fails at night.** A CI pipeline as a row of lit windows turning red one by one at 3 a.m. Someone types your tool's real command, and they turn green from the bottom up. The office lights go off.
- **Latency as traffic.** Two identical cities at night. In one, requests jam at every junction; in the other, the same traffic flows. For databases, caches and runtimes. blink's city already has [lit windows, wet streets and cars](/how/building-a-city-in-code/).
- **The courier.** An API as a courier service: requests as letters carried across rooftops, each delivered to the right window, with a retry shown as a second, patient trip.

## Packages, including launch weeks

- [Title sting](/work/title-sting/), $149: the cursor types your tool's name. For a command-line tool, the cursor is already part of the product.
- [Teaser](/work/teaser/), $499: 15 to 30 seconds for a beta, a waitlist or the day before a launch week.
- [Launch film](/work/launch-film/), $1,499: 60 to 90 seconds for launch day, the docs home page and the opening of a talk.
- [Custom](/work/custom/): a launch week is a series, one short film per announcement, quoted after a brief.
