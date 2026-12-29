#!/usr/bin/env node
// Builds compilm.com's content pages from site/content/**/*.md into site/public/<path>/index.html,
// plus section index pages, the blog's RSS feed and sitemap.xml. See site/content/README.md.
import { readFile, writeFile, mkdir, readdir, stat } from 'node:fs/promises'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import matter from 'gray-matter'
import { Marked } from 'marked'

const SITE = 'https://compilm.com'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CONTENT = join(ROOT, 'content')
const PUBLIC = join(ROOT, 'public')
const ORG_ID = `${SITE}/#organization`
const EMAIL = 'apoorvdarshan@gmail.com'
const UPWORK = 'https://www.upwork.com/freelancers/apoorvdarshan'
const CONTRA = 'https://contra.com/apoorvxi/services'
// A package's own checkout is a Contra payment link: embedded on the package page, sized by public/checkout.js.
const CONTRA_EMBED = 'https://contra.com/embed/payment-link/'
const CONTRA_PAY = 'https://contra.com/payment-link/'

// Section index pages, in the order they appear in the footer.
const HUBS = {
  films: { path: '/films/', title: 'Films', h1: 'Films', description: 'Every Compilm film, with the story, credits, stills and the source behind each one. Every film AI-made. Every original open source.', intro: 'Every Compilm film, with its story, credits and the source that made it.' },
  how: { path: '/how/', title: "How it's made", h1: "How it's made", description: 'How each Compilm film was made: Blender driven by Python, Three.js in a browser, toon shading, mirrors, lip-sync, rendering and sound.', intro: "How each Compilm film was made, one piece at a time, with real excerpts from its source." },
  for: { path: '/for/', title: 'Launch films for every kind of launch', h1: 'Launch films for…', description: 'How a short film made with AI fits different launches: apps, SaaS, Product Hunt, open source, AI startups, developer tools, games, hardware and more.', intro: 'What a short launch film can do for different kinds of launches, and which package fits.' },
  guides: { path: '/guides/', title: 'Launch video guides', h1: 'Launch video guides', description: 'Practical guides for launch videos: sizes and lengths for X, LinkedIn, Instagram, YouTube and Product Hunt, plus a launch checklist.', intro: 'Sizes, lengths and checklists for getting a launch video right on every channel.' },
  compare: { path: '/compare/', title: 'Compare', h1: 'Compare', description: 'How the ways we make films compare with motion graphics, AI video generators, live action and other ways of making a launch video, and when each one fits.', intro: 'How the ways we make films compare with other ways of making a launch video.' },
  glossary: { path: '/glossary/', title: 'Glossary', h1: 'Glossary', description: 'Plain explanations of the terms behind the Compilm films: frames as functions of time, toon shading, ink lines, lip-sync, loudness and more.', intro: 'Short, plain explanations of the words used across the site, each with an example from a Compilm film.' },
  blog: { path: '/blog/', title: 'Blog', h1: 'Blog', description: 'News and notes from Compilm, a film studio. Every film AI-made. Every original open source.', intro: 'News and notes from the studio.' },
}
const SECTION_LABEL = { films: 'Films', work: 'Commission', for: 'Launch films for', how: "How it's made", guides: 'Guides', compare: 'Compare', glossary: 'Glossary', faq: 'FAQ', blog: 'Blog' }
const SECTION_PATH = { films: '/films/', work: '/work/', for: '/for/', how: '/how/', guides: '/guides/', compare: '/compare/', glossary: '/glossary/', faq: '/faq/', blog: '/blog/' }
const ARTICLE_SECTIONS = new Set(['how', 'guides', 'compare', 'blog', 'for', 'glossary'])

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const isoDate = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? '').slice(0, 10))
const usd = (n) => `$${Number(n).toLocaleString('en-US', Number.isInteger(Number(n)) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const ld = (obj) => `  <script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n  </script>`

const marked = new Marked({ gfm: true })
marked.use({
  renderer: {
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens)
      const external = /^https?:\/\//.test(href) && !href.startsWith(SITE)
      return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''}${external ? ' rel="noopener"' : ''}>${text}</a>`
    },
    image({ href, title, text }) {
      return `<img src="${esc(href)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy" decoding="async">`
    },
  },
})

async function walk(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await walk(p)))
    else if (entry.name.endsWith('.md') && entry.name !== 'README.md') out.push(p)
  }
  return out
}

function head({ title, description, path, ogType = 'website', image = '/og.png', jsonld = [] }) {
  const url = SITE + path
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  <meta name="theme-color" content="#000000">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="alternate" type="application/rss+xml" title="Compilm blog" href="/blog/rss.xml">
  <link rel="preload" href="/fonts/JetBrainsMono-Bold.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/InstrumentSans-Regular.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css">
  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="Compilm">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${SITE}${image}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:site" content="@apoorvdarshan">
${jsonld.map(ld).join('\n')}
</head>`
}

const NAV_LINKS = [['/films/', 'Films'], ['/work/', 'Commission'], ['/how/', "How it's made"], ['/guides/', 'Guides'], ['https://github.com/apoorvdarshan/compilm', 'GitHub']]
const navFor = (active) => `  <header class="site-header wrap">
    <a class="brand" href="/" aria-label="Compilm home">compilm<span class="cursor" aria-hidden="true"></span></a>
    <nav class="site-nav" aria-label="Main">
${NAV_LINKS.map(([href, label]) => `      <a href="${href}"${href === active ? ' aria-current="page"' : ''}>${label}</a>`).join('\n')}
    </nav>
  </header>`
const FOOTER = `  <footer class="site-footer">
    <div class="wrap">
      <ul class="footer-links footer-pages">
        <li><a href="/films/">Films</a></li>
        <li><a href="/work/">Commission</a></li>
        <li><a href="/how/">How it's made</a></li>
        <li><a href="/for/">Launch films for</a></li>
        <li><a href="/guides/">Guides</a></li>
        <li><a href="/compare/">Compare</a></li>
        <li><a href="/glossary/">Glossary</a></li>
        <li><a href="/faq/">FAQ</a></li>
        <li><a href="/blog/">Blog</a></li>
      </ul>
      <ul class="footer-links">
        <li><a href="https://www.youtube.com/@apoorvdarshan">YouTube</a></li>
        <li><a href="https://www.instagram.com/compilmstudio/">Instagram</a></li>
        <li><a href="https://x.com/apoorvdarshan">Apoorv on X</a></li>
        <li><a href="https://github.com/apoorvdarshan/compilm">GitHub</a></li>
        <li><a href="https://www.producthunt.com/products/compilm">Product Hunt</a></li>
        <li><a href="https://ko-fi.com/apoorvdarshan">Ko-fi</a></li>
      </ul>
      <p>© 2026 Compilm. Directed by <a href="https://apoorvdarshan.com">Apoorv Darshan</a>.</p>
      <p class="footer-visits" data-visits hidden></p>
      <script src="/visits.js" defer></script>
    </div>
  </footer>`

const CTA = `    <section class="section wrap cta" aria-labelledby="cta-title">
      <h2 class="section-title" id="cta-title">Commission a film</h2>
      <div class="prose">
        <p>We make short films for launches with AI. Packages start at $149, from a five-second title sting to a 90-second launch film.</p>
      </div>
      <div class="actions">
        <a class="button" href="mailto:${EMAIL}?subject=Commission%20a%20Compilm%20film">Email us</a>
        <a class="button button-outline" href="${UPWORK}">Hire us on Upwork</a>
        <a class="button button-outline" href="${CONTRA}">Hire us on Contra</a>
        <a href="/work/#packages">See the packages</a>
      </div>
    </section>`

function breadcrumbs(trail) {
  const items = trail.map(([href, label], i) => (i === trail.length - 1 ? `<li aria-current="page">${esc(label)}</li>` : `<li><a href="${href}">${esc(label)}</a></li>`)).join('')
  return `    <nav class="breadcrumbs wrap" aria-label="Breadcrumb"><ol>${items}</ol></nav>`
}

const breadcrumbLd = (trail) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(([href, label], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: SITE + href })),
})

const youtubeUrl = (p) => `https://www.youtube.com/${p.short ? 'shorts/' : 'watch?v='}${p.video}`

function pageLd(p) {
  const out = []
  const base = { '@context': 'https://schema.org', url: SITE + p.path, name: p.h1, description: p.description }
  if (p.section === 'films' && p.video) {
    out.push({
      ...base, '@type': 'VideoObject', thumbnailUrl: [`${SITE}${p.image}`], datePublished: p.published, uploadDate: p.uploaded,
      duration: p.duration, embedUrl: `https://www.youtube.com/embed/${p.video}`, contentUrl: youtubeUrl(p),
      publisher: { '@type': 'Organization', '@id': ORG_ID, name: 'Compilm', url: `${SITE}/` },
    })
  } else if (p.section === 'work') {
    const svc = { ...base, '@type': 'Service', serviceType: 'Short film production', areaServed: 'Worldwide', provider: { '@type': 'Organization', '@id': ORG_ID, name: 'Compilm', url: `${SITE}/` } }
    if (p.offer?.price) svc.offers = { '@type': 'Offer', name: p.offer.name, price: String(p.offer.price), priceCurrency: 'USD', url: SITE + p.path }
    out.push(svc)
  } else if (p.section === 'faq') {
    out.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: (p.faq ?? []).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })
  } else if (ARTICLE_SECTIONS.has(p.section)) {
    out.push({
      ...base, '@type': p.section === 'blog' ? 'BlogPosting' : 'Article', headline: p.h1, datePublished: p.published, dateModified: p.updated,
      image: `${SITE}${p.image ?? '/og.png'}`, mainEntityOfPage: SITE + p.path,
      author: { '@type': 'Organization', '@id': ORG_ID, name: 'Compilm', url: `${SITE}/` },
      publisher: { '@type': 'Organization', '@id': ORG_ID, name: 'Compilm', url: `${SITE}/`, logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` } },
    })
  }
  return out
}

// The checkout on a package page. The script comes before the frame so it hears the frame's first message.
function bookSection(p) {
  const c = p.checkout
  return `      <section class="book" id="book" aria-labelledby="book-title">
        <h2 id="book-title">${esc(c.title)}</h2>
        <p>${marked.parseInline(String(c.text))}</p>
        <script src="/checkout.js"></script>
        <div class="checkout">
          <iframe id="contra-checkout-${esc(c.link)}" src="${CONTRA_EMBED}${esc(c.link)}" allow="payment" title="Checkout: ${esc(p.offer.name.toLowerCase())}, ${usd(c.pay)}" loading="lazy" data-checkout></iframe>
        </div>
        <p class="checkout-status" role="status" data-checkout-status></p>
        <p class="muted">The checkout is run by Contra: your card details go to its payment processor and never pass through this site. If it doesn't load, <a href="${CONTRA_PAY}${esc(c.link)}" rel="noopener">pay on Contra's own page</a>. You can also hire us for this package <a href="${esc(c.service)}" rel="noopener">as a project on Contra</a>, or write to <a href="mailto:${EMAIL}">${EMAIL}</a> first.</p>
      </section>
`
}

function renderPage(p, byPath) {
  const trail = [['/', 'Home']]
  if (p.section !== 'faq') trail.push([SECTION_PATH[p.section], SECTION_LABEL[p.section]])
  trail.push([p.path, p.h1])
  const video = p.video
    ? `    <section class="wrap video-embed${p.vertical ? ' video-embed-vertical' : ''}" aria-label="Watch ${esc(p.h1)}">
      <iframe src="https://www.youtube-nocookie.com/embed/${esc(p.video)}" title="${esc(p.h1)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
    </section>`
    : ''
  const faq = p.faq?.length
    ? `      <section class="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Questions</h2>
${p.faq.map((f) => `        <details>\n          <summary>${esc(f.q)}</summary>\n          <p>${marked.parseInline(String(f.a))}</p>\n        </details>`).join('\n')}
      </section>`
    : ''
  const sources = p.sources?.length
    ? `      <section class="sources" aria-labelledby="sources-title">
        <h2 id="sources-title">Sources</h2>
        <ul>
${p.sources.map((s) => `          <li><a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a></li>`).join('\n')}
        </ul>
      </section>`
    : ''
  const related = (p.related ?? []).map((r) => byPath.get(r) ?? HUB_BY_PATH.get(r)).filter(Boolean)
  const relatedHtml = related.length
    ? `    <section class="section wrap" aria-labelledby="related-title">
      <h2 class="section-title" id="related-title">Related</h2>
      <ul class="cards">
${related.map((r) => `        <li><a href="${r.path}"><strong>${esc(r.h1)}</strong><span>${esc(r.summary ?? r.description)}</span></a></li>`).join('\n')}
      </ul>
    </section>`
    : ''
  const dated = ARTICLE_SECTIONS.has(p.section) && p.section !== 'for'
    ? `      <p class="meta">${p.published === p.updated ? `Published ${fmtDate(p.published)}` : `Updated ${fmtDate(p.updated)}`}</p>\n`
    : ''
  // `game` in a film's front matter links to the game made from it.
  const gameButton = p.game
    ? `      <div class="actions">
        <a class="button" href="${esc(p.game)}">Play the game</a>
      </div>
`
    : ''
  const bookButton = p.checkout
    ? `      <div class="actions">
        <a class="button" href="#book">Book</a>
        <span class="muted">${usd(p.checkout.pay)}${p.checkout.pay === p.offer.price ? ', paid in full when you book' : ` to start, ${usd(p.offer.price - p.checkout.pay)} on delivery`}</span>
      </div>
`
    : ''
  return `${head({ title: `${p.title} | Compilm`, description: p.description, path: p.path, ogType: ARTICLE_SECTIONS.has(p.section) ? 'article' : 'website', image: p.image, jsonld: [breadcrumbLd(trail), ...pageLd(p)] })}
<body>
  <a class="skip" href="#main">Skip to the content</a>

${navFor(SECTION_PATH[p.section])}

  <main id="main">
${breadcrumbs(trail)}
    <section class="hero hero-article wrap">
      <h1 class="page-title page-title-article">${esc(p.h1)}</h1>
${p.summary ? `      <p class="lede lede-article">${esc(p.summary)}</p>\n` : ''}${dated}${bookButton}${gameButton}    </section>
${video}
    <article class="section wrap${p.vertical ? ' page-vertical' : ''}">
      <div class="prose article">
${p.html}
      </div>
${p.checkout ? bookSection(p) : ''}${faq}
${sources}
    </article>
${relatedHtml}
${CTA}
  </main>

${FOOTER}
</body>
</html>
`
}

const fmtDate = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const HUB_BY_PATH = new Map(Object.entries(HUBS).map(([k, h]) => [h.path, { ...h, section: k, summary: h.intro }]))

// Re-uploading a film must not move it ahead of newer releases.
const releaseTime = (p) => new Date(p.released ?? p.uploaded).getTime()
const filmsOf = (pages) => pages.filter((p) => p.section === 'films').sort((a, b) => releaseTime(b) - releaseTime(a))
const slugOf = (p) => p.path.split('/').filter(Boolean).at(-1)

// Who made each film, in what language and with what: the same facts on the films page and the home page.
const filmFactsTable = (films) => `      <div class="film-table">
        <table>
          <thead><tr><th scope="col">Film</th><th scope="col">Length</th><th scope="col">Made by</th><th scope="col">Language</th><th scope="col">Tech stack</th></tr></thead>
          <tbody>
${films.map((p) => `            <tr><th scope="row"><a href="${p.path}">${esc(p.h1)}</a></th><td data-label="Length">${esc(p.length)}</td><td data-label="Made by">${esc(p.model)}</td><td data-label="Language">${esc(p.language)}</td><td data-label="Tech stack">${esc(p.stack)}</td></tr>`).join('\n')}
          </tbody>
        </table>
        <p class="muted">Every film is made by AI. Apoorv Darshan directed all of them except Folded, which Claude Opus 5.6 wrote and directed from his brief.</p>
      </div>`

function renderHub(key, hub, pages) {
  const list = key === 'films' ? filmsOf(pages) : pages.filter((p) => p.section === key).sort((a, b) => (key === 'blog' ? String(b.published).localeCompare(String(a.published)) : 0) || a.order - b.order)
  const facts = key === 'films' ? `    <section class="section wrap" aria-labelledby="made-title">
      <h2 class="section-title" id="made-title">Who made each film, and with what</h2>
${filmFactsTable(list)}
    </section>
` : ''
  const trail = [['/', 'Home'], [hub.path, hub.h1]]
  const jsonld = [breadcrumbLd(trail), {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: hub.h1, url: SITE + hub.path, description: hub.description,
    mainEntity: { '@type': 'ItemList', itemListElement: list.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + p.path, name: p.h1 })) },
  }]
  const html = `${head({ title: `${hub.title} | Compilm`, description: hub.description, path: hub.path, jsonld })}
<body>
  <a class="skip" href="#main">Skip to the content</a>

${navFor(hub.path)}

  <main id="main">
${breadcrumbs(trail)}
    <section class="hero hero-article wrap">
      <h1 class="page-title page-title-article">${esc(hub.h1)}</h1>
      <p class="lede lede-article">${esc(hub.intro)}</p>
    </section>
    <section class="section wrap" aria-label="${esc(hub.h1)}">
      <ul class="cards">
${list.map((p) => `        <li><a href="${p.path}"><strong>${esc(p.h1)}</strong><span>${esc(p.summary ?? p.description)}</span></a></li>`).join('\n')}
      </ul>
    </section>
${facts}${CTA}
  </main>

${FOOTER}
</body>
</html>
`
  return { html, lastmod: list.map((p) => p.updated).sort().at(-1) ?? '2026-12-09', count: list.length }
}

function rss(pages) {
  const posts = pages.filter((p) => p.section === 'blog').sort((a, b) => String(b.published).localeCompare(String(a.published)))
  const items = posts.map((p) => `    <item>
      <title>${esc(p.h1)}</title>
      <link>${SITE}${p.path}</link>
      <guid isPermaLink="true">${SITE}${p.path}</guid>
      <pubDate>${new Date(`${p.published}T12:00:00Z`).toUTCString()}</pubDate>
      <description>${esc(p.description)}</description>
    </item>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Compilm blog</title>
    <link>${SITE}/blog/</link>
    <atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml"/>
    <description>News and notes from Compilm, a film studio. Every film AI-made. Every original open source.</description>
    <language>en</language>
${items}
  </channel>
</rss>
`
}

function gitDate(file) {
  try {
    return execFileSync('git', ['log', '-1', '--format=%cs', '--', file], { cwd: ROOT, encoding: 'utf8' }).trim() || null
  } catch {
    return null
  }
}

async function write(path, html) {
  const file = join(PUBLIC, path, path.endsWith('.xml') ? '' : 'index.html')
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, html)
}

const files = (await walk(CONTENT)).sort()
const pages = []
const problems = []
const drafts = []
// Placeholders a draft may hold but a published page never may (see Drafts in content/README.md).
const PLACEHOLDER = /\bTODO\b|\{(?:MODEL|YOUTUBE|YOUTUBE_ID)\}/
for (const [order, file] of files.entries()) {
  const raw = await readFile(file, 'utf8')
  const { data, content } = matter(raw)
  const rel = relative(ROOT, file)
  // A draft is left out of the site entirely: no page, no hub or home page card, no sitemap entry.
  if (data.draft) { drafts.push(rel); continue }
  if (PLACEHOLDER.test(raw)) problems.push(`${rel}: still has a TODO or a placeholder such as {MODEL}; finish it, or mark it draft: true`)
  for (const k of ['title', 'description', 'path', 'section']) if (!data[k]) problems.push(`${rel}: missing ${k}`)
  if (data.path && !/^\/[a-z0-9/-]+\/$/.test(data.path)) problems.push(`${rel}: path must look like /section/slug/`)
  if (data.section && !SECTION_PATH[data.section]) problems.push(`${rel}: unknown section ${data.section}`)
  if (data.title?.length > 60) problems.push(`${rel}: title is ${data.title.length} characters (max 60)`)
  if (data.description && (data.description.length < 70 || data.description.length > 165)) problems.push(`${rel}: description is ${data.description.length} characters`)
  if (/—/.test(content + JSON.stringify(data))) problems.push(`${rel}: contains an em dash`)
  if (data.checkout) {
    for (const k of ['link', 'pay', 'title', 'text', 'service']) if (!data.checkout[k]) problems.push(`${rel}: checkout needs ${k}`)
    if (data.section !== 'work' || !data.offer?.price) problems.push(`${rel}: only a package page with an offer can have a checkout`)
    else if (!(data.checkout.pay > 0 && data.checkout.pay <= data.offer.price)) problems.push(`${rel}: checkout.pay must be between 0 and the package's price`)
    if (!/^[A-Za-z0-9-]+$/.test(String(data.checkout.link ?? ''))) problems.push(`${rel}: checkout.link is the payment link's slug, letters, digits and hyphens only`)
  }
  if (data.section === 'films') for (const k of ['video', 'uploaded', 'duration', 'image', 'alt', 'length', 'model', 'language', 'stack', 'code', 'synopsis', 'credit']) if (!data[k]) problems.push(`${rel}: a film page needs ${k}`)
  pages.push({
    ...data, file: rel, order, h1: data.h1 ?? data.title, html: marked.parse(content).trim().replace(/<table>/g, '<div class="table-wrap"><table>').replace(/<\/table>/g, '</table></div>'),
    image: data.image, uploaded: data.uploaded instanceof Date ? data.uploaded.toISOString().replace('.000Z', 'Z') : data.uploaded,
    published: isoDate(data.published ?? data.updated ?? '2026-12-09'), updated: isoDate(data.updated ?? data.published ?? '2026-12-09'),
  })
}
const byPath = new Map()
for (const p of pages) {
  if (byPath.has(p.path)) problems.push(`${p.file}: duplicate path ${p.path} (also ${byPath.get(p.path).file})`)
  byPath.set(p.path, p)
}
const seen = new Map()
for (const p of pages) for (const k of ['title', 'description']) {
  const key = `${k}:${p[k]}`
  if (seen.has(key)) problems.push(`${p.file}: same ${k} as ${seen.get(key)}`)
  seen.set(key, p.file)
}
const known = new Set([...byPath.keys(), ...HUB_BY_PATH.keys(), '/', '/work/'])
for (const p of pages) {
  for (const r of p.related ?? []) if (!known.has(r)) problems.push(`${p.file}: related path ${r} does not exist`)
  if (p.section === 'films' && p.path) {
    if (!/^[\w-]{11}$/.test(p.video)) problems.push(`${p.file}: invalid YouTube video ID`)
    if (!Number.isFinite(releaseTime(p)) || !Number.isFinite(Date.parse(p.uploaded))) problems.push(`${p.file}: invalid release or upload date`)
    if (!p.html.includes(`href="${youtubeUrl(p)}"`) && !p.html.includes(`href="https://youtu.be/${p.video}"`)) {
      problems.push(`${p.file}: missing YouTube link for the embedded film`)
    }
    const images = new Set([...p.html.matchAll(/<img src="(\/images\/[^"]+)"/g)].map((m) => m[1]))
    if (p.image) images.add(p.image)
    for (const size of [960, 1920]) for (const ext of ['jpg', 'webp']) images.add(`/images/${slugOf(p)}-${size}.${ext}`)
    for (const image of images) {
      const file = await stat(join(PUBLIC, image)).catch((err) => {
        if (err.code !== 'ENOENT') throw err
      })
      if (!file?.isFile() || !file.size) problems.push(`${p.file}: missing or empty film image ${image}`)
    }
  }
  for (const m of p.html.matchAll(/href="(\/[^"#?]*)/g)) {
    const target = m[1].endsWith('/') || m[1].includes('.') ? m[1] : `${m[1]}/`
    if (!known.has(target) && !target.includes('.')) problems.push(`${p.file}: link to ${m[1]} has no page`)
  }
}
if (problems.length) {
  console.error(`Content problems:\n- ${problems.join('\n- ')}`)
  if (!process.argv.includes('--allow-problems')) process.exit(1)
}

for (const p of pages) await write(p.path, renderPage(p, byPath))
// The home page lists every film (the newest first, large; the rest as cards) from the film pages' own facts.
const films = filmsOf(pages)
const homeFilm = (p, i) => {
  const s = slugOf(p), sizes = '(min-width: 1308px) 1180px, 100vw'
  return `      <article class="film" id="${s}">
        <figure class="film-frame">
          <picture>
            <source type="image/webp" srcset="/images/${s}-960.webp 960w, /images/${s}-1920.webp 1920w" sizes="${sizes}">
            <img src="/images/${s}-1920.jpg" srcset="/images/${s}-960.jpg 960w, /images/${s}-1920.jpg 1920w" sizes="${sizes}"
                 width="1920" height="818" alt="${esc(p.alt)}"${i ? ' loading="lazy" decoding="async"' : ''}>
          </picture>
        </figure>
        <div class="film-head">
          <h3 class="film-title">${esc(p.h1)}</h3>
          <p class="film-status">Out now</p>
        </div>
        <div class="prose">
          <p>${esc(p.synopsis)}</p>
          <p class="credits">${esc(p.length)}. ${esc(p.credit)}</p>
        </div>
        <dl class="film-facts">
          <div><dt>Made by</dt><dd>${esc(p.model)}</dd></div>
          <div><dt>Language</dt><dd>${esc(p.language)}</dd></div>
          <div><dt>Tech stack</dt><dd>${esc(p.stack)}</dd></div>
        </dl>
        <div class="actions">
          <a class="button" href="${esc(youtubeUrl(p))}">Watch on YouTube</a>
          <a href="${p.path}">About the film</a>
          <a href="${esc(p.code)}">Read the code</a>
        </div>
      </article>`
}
// Older films sit in a grid of small cards under the newest one, so the page stays short as the list grows.
const homeFilmCard = (p) => {
  const s = slugOf(p)
  return `        <article class="film-card" id="${s}">
          <a class="film-card-frame" href="${p.path}" aria-label="About ${esc(p.h1)}">
            <picture>
              <source type="image/webp" srcset="/images/${s}-960.webp 960w" sizes="(min-width: 900px) 380px, 100vw">
              <img src="/images/${s}-960.jpg" width="960" height="409" alt="${esc(p.alt)}" loading="lazy" decoding="async">
            </picture>
          </a>
          <h3 class="film-card-title"><a href="${p.path}">${esc(p.h1)}</a></h3>
          <p class="film-card-text">${esc(p.synopsis)}</p>
          <p class="film-card-meta">${esc(p.length)} · ${esc(p.model)} · ${esc(p.language)}</p>
          <div class="film-card-links">
            <a href="${esc(youtubeUrl(p))}">Watch</a>
            <a href="${esc(p.code)}">Code</a>
          </div>
        </article>`
}
const homeFilms = (list) => [homeFilm(list[0], 0), ...(list.length > 1 ? [`      <div class="film-grid">\n${list.slice(1).map(homeFilmCard).join('\n')}\n      </div>`] : [])].join('\n\n')
const homeFilmLd = (p) => ld({
  '@context': 'https://schema.org', '@type': 'VideoObject', name: p.h1, description: p.summary, thumbnailUrl: [`${SITE}${p.image}`], datePublished: p.published, uploadDate: p.uploaded, duration: p.duration,
  url: youtubeUrl(p), embedUrl: `https://www.youtube.com/embed/${p.video}`, publisher: { '@type': 'Organization', name: 'Compilm', url: `${SITE}/` },
})
// The hand-written pages share the generated header and footer.
for (const [file, active] of [['index.html', null], ['work/index.html', '/work/'], ['404.html', null]]) {
  const path = join(PUBLIC, file)
  let html = await readFile(path, 'utf8')
  if (file === 'index.html') {
    for (const mark of ['films', 'films-ld', 'films-table']) if (!html.includes(`<!-- ${mark}:start -->`) || !html.includes(`<!-- ${mark}:end -->`)) throw new Error(`public/index.html has lost its ${mark} markers`)
    html = html.replace(/<!-- films:start -->[\s\S]*?<!-- films:end -->/, () => `<!-- films:start -->\n${homeFilms(films)}\n      <!-- films:end -->`)
    html = html.replace(/<!-- films-ld:start -->[\s\S]*?<!-- films-ld:end -->/, () => `<!-- films-ld:start -->\n${films.map(homeFilmLd).join('\n')}\n  <!-- films-ld:end -->`)
    html = html.replace(/<!-- films-table:start -->[\s\S]*?<!-- films-table:end -->/, () => `<!-- films-table:start -->\n${filmFactsTable(films)}\n      <!-- films-table:end -->`)
  }
  html = html.replace(/  <header class="site-header wrap">[\s\S]*?<\/header>/, navFor(active))
  if (html.includes('<footer class="site-footer">')) html = html.replace(/  <footer class="site-footer">[\s\S]*?<\/footer>/, FOOTER)
  await writeFile(path, html)
}
const sitemapEntries = [
  { loc: '/', lastmod: gitDate('public/index.html') ?? '2026-12-09' },
  { loc: '/work/', lastmod: gitDate('public/work/index.html') ?? '2026-12-09' },
]
for (const [key, hub] of Object.entries(HUBS)) {
  const { html, lastmod, count } = renderHub(key, hub, pages)
  if (!count) continue
  await write(hub.path, html)
  sitemapEntries.push({ loc: hub.path, lastmod })
}
for (const p of pages) sitemapEntries.push({ loc: p.path, lastmod: p.updated })
if (pages.some((p) => p.section === 'blog')) await write('/blog/rss.xml', rss(pages))
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries.map((e) => `  <url><loc>${SITE}${e.loc}</loc><lastmod>${e.lastmod}</lastmod></url>`).join('\n')}
</urlset>
`
await writeFile(join(PUBLIC, 'sitemap.xml'), sitemap)
console.log(`Built ${pages.length} pages, ${sitemapEntries.length} sitemap URLs${problems.length ? `, ${problems.length} problems` : ''}${drafts.length ? `; skipped ${drafts.length} draft${drafts.length > 1 ? 's' : ''}: ${drafts.join(', ')}` : ''}.`)
