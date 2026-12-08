// Every other page (home, /teams/, articles, the article, editorial pages, legal pages, 404, search):
// scripts/port-snapshot/<name>.html → src/data/pages/<name>.json as meta + an ordered list of content blocks.
import fs from 'node:fs';
import { load, write, meta, clean, text, slugOf } from './lib.mjs';

// Walk a container and emit content blocks in document order.
function blocks($, root) {
  const out = [];
  const push = (b) => {
    const last = out[out.length - 1];
    if (b.type === 'html' && last?.type === 'html') { last.html += b.html; return; }
    if (b.type === 'card' && last?.type === 'cards') { last.items.push(b); return; }
    if (b.type === 'card') { out.push({ type: 'cards', items: [b] }); return; }
    if (b.type === 'button' && last?.type === 'buttons') { last.items.push(b); return; }
    if (b.type === 'button') { out.push({ type: 'buttons', items: [b] }); return; }
    if (b.type === 'faq' && last?.type === 'faqs') { last.items.push(b); return; }
    if (b.type === 'faq') { out.push({ type: 'faqs', items: [b] }); return; }
    out.push(b);
  };
  const walk = (el) => $(el).children().each((_, c) => {
    const e = $(c);
    const tag = c.tagName;
    if (['script', 'style', 'link', 'svg', 'noscript', 'img'].includes(tag)) return;
    if (e.is('.nlt-hero-stats')) { push({ type: 'stats', items: e.children('div').map((_, d) => [[text($(d).find('span').text()), text($(d).find('b').text())]]).get() }); return; }
    if (e.is('.nlt-updated')) { push({ type: 'updated', label: text(e.find('span').text()), date: text(e.find('time').text()), datetime: e.find('time').attr('datetime') || null }); return; }
    if (e.is('.nlh-chart-box')) {
      push({
        type: 'bars', title: text(e.find('.nlh-chart-title').text()),
        items: e.find('ol.nlh-bars > li').map((_, li) => ({ href: $(li).find('a').attr('href'), name: text($(li).find('a').text()), value: text($(li).find('b').first().text()), bar: Number(($(li).find('.nlh-track i').attr('style') || '').match(/width:([\d.]+)/)?.[1] ?? 0), sub: text($(li).find('small').text()), color: ($(li).attr('style') || '').match(/--c:([^;]+)/)?.[1] || null })).get(),
        note: e.children('p').not('.nlh-chart-title').map((_, p) => text($(p).text())).get().join(' '),
      });
      return;
    }
    if (e.is('.nsd-team-groups')) { push({ type: 'teamgroups', groups: e.children('section').map((_, s) => ({ title: text($(s).find('h3').text()), teams: $(s).find('a').map((_, a) => slugOf($(a).attr('href'))).get() })).get() }); return; }
    if (e.is('.nlt')) { push({ type: 'directory' }); return; }
    if (tag === 'form') { push({ type: 'form', id: e.attr('id') || null }); return; }
    if (e.is('a.button-atom, a.bde-button__button') || (tag === 'a' && e.find('.button-atom__text').length)) { push({ type: 'button', href: e.attr('href'), text: text(e.text()) }); return; }
    // Breakdance FAQ: <h3><button><span>Question</span></button></h3><div role=region>answer</div>
    if (e.children('h3').children('button').length) {
      push({ type: 'faq', q: text(e.find('h3 button span').first().text()), a: e.find('[role="region"]').find('p,ul,ol').map((_, x) => clean($, x)).get().join('') });
      return;
    }
    if (tag === 'details') { push({ type: 'faq', q: text(e.children('summary').text()), a: e.children().not('summary').map((_, x) => clean($, x)).get().join('') }); return; }
    // Card: a box with an h3 title (optionally an eyebrow label before it) and copy after it.
    if (tag === 'div' && e.children('h3').length === 1 && !e.find('h2').length && !e.children('h3').find('button').length) {
      const h3 = e.children('h3');
      const eyebrow = text(h3.prevAll().text());
      const card = { type: 'card', title: text(h3.text()), html: h3.nextAll().map((_, x) => clean($, x)).get().join('') };
      if (eyebrow) card.eyebrow = eyebrow;
      const link = h3.nextAll('a, div').find('a').addBack('a').first();
      if (link.length && !card.html.includes('href')) card.href = link.attr('href');
      push(card);
      return;
    }
    if (['p', 'ul', 'ol', 'table', 'h3', 'h4', 'blockquote', 'dl'].includes(tag)) {
      const h = clean($, c);
      if (h) push({ type: 'html', html: h });
      return;
    }
    if (tag === 'h2') { push({ type: 'h2', text: text(e.text()), id: e.attr('id') || e.closest('[id]').attr('id') || null }); return; }
    if (tag === 'h1') { push({ type: 'h1', text: text(e.text()) }); return; }
    if (['div', 'section', 'main', 'aside', 'article', 'nav', 'header', 'footer', 'span', 'figure'].includes(tag)) {
      const id = e.attr('id');
      const t = text(e.clone().children().remove().end().text());
      if (t && tag === 'div') push({ type: 'html', html: `<p>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>` });
      if (id && /^[a-z][a-z0-9-]*$/.test(id) && !/^(bde|nba-|nlt-|wp-)/.test(id) && tag !== 'span') push({ type: 'anchor', id });
      walk(c);
    }
  });
  walk(root);
  return out;
}

const SKIP = '#nba-site-header, header, footer, .nbasalarie-rail, #nba-editorial-rail, #nba-reading-progress, .bde-post-loop, .ee-posts';

function page(name) {
  const { $ } = load(name);
  $('script,style,link,svg,noscript').remove();
  const p = { name, meta: meta(load(name).$) };
  const body = $('body').clone();
  body.find(SKIP).remove();
  p.blocks = blocks($, body);
  return p;
}

const names = ['index', 'teams', 'articles', 'about', 'methodology', 'who-runs-nba-salaries', 'how-we-use-ai', 'privacy-policy', 'cookie-notice', 'contact', '404', 'search', 'highest-paid-nba-players-2026-27'];
fs.rmSync('src/data/pages', { recursive: true, force: true });
for (const n of names) write(`pages/${n}.json`, page(n));
console.log('pages', names.length);
