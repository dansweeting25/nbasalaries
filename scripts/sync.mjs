// Refreshes src/data from the live WordPress site, while it still exists (until go-live).
//   node scripts/sync.mjs [origin]          (npm run sync)
// 1. Crawls every URL in the Yoast sitemaps into scripts/port-snapshot/<name>.html (lightly cleaned, not in git).
// 2. Saves the salary directory pages and the REST page/post export.
// 3. Re-runs the extractors (scripts/extract/*), the search index and the image step.
// Players or teams that left the sitemap are removed from src/data. Review `git diff src/data` before committing.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as cheerio from 'cheerio';
import { get } from './sync/httpget.mjs';

const ORIGIN = (process.argv[2] || 'https://nbasalaries.com').replace(/\/$/, '');
const HOST = new URL(ORIGIN).host.replace(/^www\./, '');
const SNAP = 'scripts/port-snapshot';
const RAW = path.join('.cache/wp', new Date().toISOString().slice(0, 10));
const DIR = path.join(RAW, 'directory');
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const fetchText = (url) => { pause(900); const r = get(url); return { ...r, text: r.body.toString('utf8') }; };
const run = (...args) => { console.log('$ node', args.join(' ')); execFileSync('node', args, { stdio: 'inherit' }); };

// Root-relative links (except SEO tags, which stay absolute), decoded Cloudflare email links, no WordPress plumbing.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const HOST_RE = new RegExp(`https?:(?:\\\\?/){2}(?:www\\.)?${esc(HOST)}(?=\\\\?/)`, 'g');
const KEEP_ABSOLUTE = 'link[rel="canonical"], meta[property^="og:"], meta[name^="twitter:"]';
const cfDecode = (h) => { const k = parseInt(h.slice(0, 2), 16); let s = ''; for (let i = 2; i < h.length; i += 2) s += String.fromCharCode(parseInt(h.slice(i, i + 2), 16) ^ k); return s; };
function clean(html) {
  const $ = cheerio.load(html);
  $('link[rel="https://api.w.org/"], link[rel="EditURI"], link[rel="shortlink"], link[rel="alternate"][type^="application/json"], link[rel="alternate"][type="text/xml+oembed"], meta[name="generator"]').remove();
  $('a[href^="/cdn-cgi/l/email-protection"]').each((_, el) => { const h = ($(el).attr('href') || '').split('#')[1]; if (h) $(el).attr('href', 'mailto:' + cfDecode(h)); });
  $('[data-cfemail]').each((_, el) => { $(el).replaceWith(cfDecode($(el).attr('data-cfemail'))); });
  $('*').each((_, el) => {
    if ($(el).is(KEEP_ABSOLUTE)) return;
    for (const [k, v] of Object.entries(el.attribs || {})) if (HOST_RE.test(v)) { HOST_RE.lastIndex = 0; el.attribs[k] = v.replace(HOST_RE, ''); }
    HOST_RE.lastIndex = 0;
  });
  return $.html();
}

// 1. Pages from the sitemaps
const index = fetchText(ORIGIN + '/sitemap_index.xml').text;
const maps = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const urls = [];
const posts = [];
for (const m of maps) {
  const locs = [...fetchText(m).text.matchAll(/<url>\s*<loc>([^<]+)<\/loc>/g)].map((x) => new URL(x[1]).pathname);
  urls.push(...locs);
  if (/post-sitemap/.test(m)) posts.push(...locs.map((p) => p.replace(/^\/|\/$/g, '')));
}
const name = (p) => (p === '/' ? 'index' : p.replace(/^\/|\/$/g, '').replace(/\//g, '__'));
const pages = [...new Set(urls)].filter((p) => p !== '/players/');
console.log(`${pages.length} URLs in the sitemaps`);
const fresh = path.join(RAW, 'snapshot');
fs.mkdirSync(fresh, { recursive: true });
const save = (file, html) => fs.writeFileSync(path.join(fresh, file + '.html'), clean(html));
// SHARD=k/n fetches every n-th page only and stops (to crawl in parallel; then run without SHARD to finish).
const [k, n] = (process.env.SHARD || '0/1').split('/').map(Number);
for (const [i, p] of pages.entries()) {
  if (i % n !== k) continue;
  const file = path.join(fresh, name(p) + '.html');
  if (fs.existsSync(file)) continue; // resume an interrupted run on the same day
  const r = fetchText(ORIGIN + p);
  if (r.status !== 200) { console.warn(`! ${r.status} ${p}`); continue; }
  save(name(p), r.text);
  if (i % 25 === 0) console.log(`${i + 1}/${pages.length} ${p}`);
}
if (process.env.SHARD) process.exit(0);
save('404', fetchText(ORIGIN + '/zz-not-a-page-404/').text);
save('search', fetchText(ORIGIN + '/?s=zzqqxx').text);
fs.writeFileSync(path.join(fresh, '_posts.json'), JSON.stringify(posts));
fs.rmSync(SNAP, { recursive: true, force: true });
fs.cpSync(fresh, SNAP, { recursive: true });

// 2. Directory pages (30 rows each) and the REST export
fs.mkdirSync(DIR, { recursive: true });
for (let n = 1; n < 60; n++) {
  const html = fetchText(`${ORIGIN}/?directory_page=${n}`).text;
  fs.writeFileSync(path.join(DIR, `home-p${n}.html`), html);
  const rows = (html.match(/class="nlt-row/g) || []).length;
  if (rows < 30) break;
}
fs.writeFileSync(path.join(DIR, 'teams.html'), fetchText(ORIGIN + '/teams/').text);
for (const kind of ['pages', 'posts']) fs.writeFileSync(`scripts/wp-export/rest-${kind}.json`, fetchText(`${ORIGIN}/wp-json/wp/v2/${kind}?per_page=100`).text);

// 3. Extract
for (const d of ['src/data/players', 'src/data/teams', 'src/data/articles']) fs.rmSync(d, { recursive: true, force: true });
run('scripts/harvest-directory.mjs', DIR);
for (const s of ['directory', 'players', 'teams', 'pages', 'articles']) run(`scripts/extract/${s}.mjs`);
run('scripts/build-search-index.mjs');
fs.rmSync('src/data/directory.json', { force: true });
run('scripts/images.mjs');
console.log('Done. Review with: git status src/data && git diff --stat');
