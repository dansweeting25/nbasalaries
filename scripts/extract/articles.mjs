// Articles: scripts/port-snapshot/<slug>.html → src/data/articles/<slug>.json
import fs from 'node:fs';
import { load, write, meta, clean, inner, text } from './lib.mjs';

// Post slugs from the last sync (scripts/sync.mjs), else the known list.
const listed = 'scripts/port-snapshot/_posts.json';
const SLUGS = fs.existsSync(listed) ? JSON.parse(fs.readFileSync(listed, 'utf8')) : ['highest-paid-nba-players-2026-27'];

function article(slug) {
  const { $ } = load(slug);
  const m = meta($);
  $('script,style,link,svg').remove();
  const main = $('.nlp-main');
  const cover = main.find('figure.nla-cover img');
  const a = {
    slug, meta: m,
    title: text(main.find('h1').text()),
    author: text(main.find('.ee-postmeta-author').text()),
    dateText: text(main.find('.ee-postmeta-date').text()),
    published: m.og['article:published_time'] || m.ld?.['@graph']?.find((g) => g['@type'] === 'Article')?.datePublished || null,
    modified: m.og['article:modified_time'] || m.ld?.['@graph']?.find((g) => g['@type'] === 'Article')?.dateModified || null,
    readTime: text(main.find('.nlp-read').text()),
    cover: cover.length ? { src: cover.attr('src').replace(/-\d+x\d+(\.\w+)$/, '$1'), alt: cover.attr('alt'), width: 1600, height: 800 } : null,
    excerpt: m.description,
    takeaways: { heading: text(main.find('.nlp-take h2').text()), items: main.find('.nlp-take li').map((_, li) => inner($, li)).get() },
    toc: { heading: text(main.find('.nlp-toc h2').text()), items: main.find('.nlp-toc a').map((_, x) => ({ href: $(x).attr('href'), text: text($(x).text()) })).get() },
    body: '',
    ai: { heading: text(main.find('.nlp-ai h2').text()), intro: text(main.find('.nlp-ai p').text()), links: main.find('.nlp-ai a').map((_, x) => ({ name: text($(x).text()), href: $(x).attr('href') })).get() },
    authorBox: { kicker: text(main.find('.nlp-author-kicker').text()), name: text(main.find('.nlp-author strong').text()), avatar: main.find('.nlp-author img').attr('src'), bio: inner($, main.find('.nlp-author p')), link: { href: main.find('.nlp-author a').attr('href'), text: text(main.find('.nlp-author a').text()) } },
    cta: { heading: text(main.find('.nlp-cta h2').text()), text: text(main.find('.nlp-cta p').text()), href: main.find('.nlp-cta a').attr('href'), label: text(main.find('.nlp-cta a').text()) },
    railNote: text($('.nlp-rail-note').text()),
  };
  // Body: keep the h2 ids (the contents list links to them).
  const body = main.children('.bde-rich-text').first();
  const ids = body.find('h2[id]').map((_, h) => $(h).attr('id')).get();
  let html = inner($, body);
  let i = 0;
  html = html.replace(/<h2>/g, () => `<h2 id="${ids[i++]}">`);
  a.body = html;
  return a;
}

fs.rmSync('src/data/articles', { recursive: true, force: true });
for (const s of SLUGS) write(`articles/${s}.json`, article(s));
console.log('articles', SLUGS.length);
