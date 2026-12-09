#!/usr/bin/env node
// After a deploy, tells IndexNow search engines (Bing and others) about pages whose sitemap lastmod is
// recent. The key file at the site root proves ownership; IndexNow keys are public by design.
import { readFile, readdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
const days = Number(process.argv.find((a) => a.startsWith('--days='))?.slice(7) ?? 2)
const keyFile = (await readdir(PUBLIC)).find((f) => /^[0-9a-f]{32}\.txt$/.test(f))
if (!keyFile) throw new Error('No IndexNow key file in public/')
const key = keyFile.slice(0, -4)
const sitemap = await readFile(join(PUBLIC, 'sitemap.xml'), 'utf8')
const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].filter((m) => m[2] >= since).map((m) => m[1])
if (!urls.length) {
  console.log('IndexNow: no recently changed pages')
  process.exit(0)
}
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: 'compilm.com', key, keyLocation: `https://compilm.com/${keyFile}`, urlList: urls }),
})
console.log(`IndexNow: sent ${urls.length} URLs, HTTP ${res.status}`)
