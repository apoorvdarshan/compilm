# Compilm

**Short films made entirely in code. Every film is open source.**

Every Compilm film is written as code, rendered frame by frame and released with its source, so anyone can read it, learn from it or render the film themselves.

Website: https://compilm.com · YouTube: [@compilm](https://www.youtube.com/@compilm) · Instagram: [@compilmstudio](https://www.instagram.com/compilmstudio/) · [LinkedIn](https://www.linkedin.com/company/compilm) · X: [@compilmstudio](https://x.com/compilmstudio)

## Films

| Film | Length | Made by | Code |
| --- | --- | --- | --- |
| **blink** (premieres soon) | 84 s | Claude Opus 5.5, directed by [Apoorv Darshan](https://apoorvdarshan.com) | [apoorvdarshan/blink](https://github.com/apoorvdarshan/blink) |

![blink: a glowing cursor on top of a laptop lid at night](public/images/blink-1920.jpg)

## Commission a film

We make short films for launches, entirely in code. Email apoorvdarshan@gmail.com with what you're launching and when it ships. More at https://compilm.com/work/

## Support

If you'd like to see more films, you can [buy us a coffee on Ko-fi](https://ko-fi.com/apoorvdarshan).

## This repository

The website at https://compilm.com. It is plain HTML and CSS in `public/`, served as static assets by a Cloudflare Worker.

```sh
npm install
npm run dev       # local preview
npm run deploy    # deploy to compilm.com
```

Short links, set in `public/_redirects`:

| Link | Goes to |
| --- | --- |
| `/youtube` | the films on YouTube |
| `/github` | this repository |
| `/instagram` | @compilmstudio |
| `/linkedin` | the Compilm LinkedIn page |
| `/x` | @compilmstudio on X |
| `/kofi` | Ko-fi |

The fonts are JetBrains Mono and Instrument Sans, used under the SIL Open Font License (`public/fonts/`).
