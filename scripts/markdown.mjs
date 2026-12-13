// Markdown copies of every built page, for AI assistants and agents: /players/stephen-curry/ is also served as
// /players/stephen-curry.md (and / as /index.md). Runs at the end of `astro build` (see astro.config.mjs) on the
// finished HTML, so the copy always says what the page says. Interactive pieces (court, calculator, live ticker,
// filters) are left out; tables, lists, stats and FAQs are kept.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import * as cheerio from 'cheerio';

const SITE = 'https://nbasalaries.com';
// Not worth a copy: error and search pages.
const SKIP = new Set(['404', 'search']);

// Path of the markdown copy of a page path ("/" → "/index.md", "/teams/x/" → "/teams/x.md"). Same rule as mdPath()
// in src/lib/format.ts.
export const mdPath = (path) => (path === '/' ? '/index.md' : path.replace(/\/$/, '') + '.md');

const DROP = [
  'script', 'style', 'noscript', 'template', 'input', 'select', 'textarea', 'img', 'picture', 'video', 'audio',
  'iframe', 'canvas', 'label', '.pulse-c', '.lsec-n', '.jump-n', '[hidden]', '[aria-hidden="true"]', '.m-only', 'nav', 'form', '.lu', '#compare', '.ticker',
  '.vkey', '.pl-shot', '.why-n', '.ap-pic', '.ap-fix', '.toc', '.toc-m', '.rail-top', '.meter', '.legend',
  '.pcard-cap-bar', '.gauge-track', '.gauge-0', '.note-box > summary .n', '.share',
].join(',');
const BLOCK = new Set([
  'address', 'article', 'aside', 'blockquote', 'details', 'dd', 'div', 'dl', 'dt', 'figcaption', 'figure', 'footer',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'ol', 'p', 'pre', 'section', 'summary', 'table',
  'ul', 'svg',
]);

const ws = (s) => s.replace(/\s+/g, ' ');
const abs = (href) => {
  if (!href || href.startsWith('#') || href.startsWith('javascript:')) return null;
  try { return new URL(href, SITE + '/').href; } catch { return null; }
};
const clean = (s) => s.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
// Words in neighbouring elements with no space between them in the source ("<b>#1</b><span>in the NBA</span>").
const glued = (a, b) => /[\p{L}\p{N}%).]$/u.test(a) && /^[\p{L}\p{N}$#(]/u.test(b);

function convert($, root) {
  let level = 1; // last heading level seen, for FAQ questions inside <details>
  const isBlock = (n) => n.type === 'tag' && BLOCK.has(n.name);
  const domText = (n) => (n.type === 'text' ? n.data : $(n).text());

  // Joins inline children into one markdown string. `stop` ends the run at a block child (for mixed containers).
  function run(nodes) {
    let out = '';
    let prev = null;
    for (const n of nodes) {
      const piece = n.type === 'text' ? ws(n.data) : n.type === 'tag' ? inlineTag(n) : '';
      if (!piece) continue;
      if (prev && (prev.type === 'tag' || n.type === 'tag') && !/\s$/.test(out) && !/^\s/.test(piece) && glued(domText(prev), domText(n).trimStart())) out += ' ';
      out += piece;
      prev = n;
    }
    return out;
  }
  const inline = (el) => run(el.children || []);

  function inlineTag(n) {
    const tag = n.name;
    const $n = $(n);
    if ($n.hasClass('vt')) return $n.attr('data-vt') === 'E' ? ' (estimated)' : '';
    if ($n.hasClass('sr')) return $n.closest('thead').length ? inline(n) : '';
    if ($n.hasClass('chg')) {
      const t = clean(inline(n));
      const title = $n.attr('title');
      return t ? ` (${t}${title && !t.includes(title) ? ' ' + title : ''})` : '';
    }
    if (tag === 'br') return '\n';
    if (tag === 'svg') return '';
    if ($n.attr('role') === 'img' && $n.attr('aria-label')) return ws($n.attr('aria-label'));
    if (isBlock(n)) return ' ' + clean(join(block(n)).replace(/^(#{1,6}|[-*]|\d+\.) /gm, '').replace(/\n+/g, ' ')) + ' ';
    const own = inline(n);
    const t = own.trim() ? own : tag === 'a' ? $n.attr('aria-label') || '' : '';
    if (!t.trim()) return '';
    if (tag === 'a') {
      const href = abs($n.attr('href'));
      return href ? `[${clean(t).replace(/[[\]]/g, '')}](${href})` : t;
    }
    if (tag === 'strong' || tag === 'b') return wrap(t, '**');
    if (tag === 'em' || (tag === 'i' && !$n.attr('class'))) return wrap(t, '*');
    if (tag === 'code') return '`' + t.trim() + '`';
    return t;
  }
  const wrap = (t, m) => {
    const lead = t.match(/^\s*/)[0], trail = t.match(/\s*$/)[0];
    const core = t.trim().replace(/\*\*/g, '');
    return core ? lead + m + core + m + trail : t;
  };

  // Block-level markdown for an element's children. Returns [{ md, li }]; consecutive list items stay together.
  function blocks(el) {
    const out = [];
    let pending = [];
    const flush = () => {
      const t = clean(run(pending));
      if (t) out.push({ md: t });
      pending = [];
    };
    const kids = el.children || [];
    // A row of cards that are each one link (two-way contracts, related links): one list line per link.
    const tags = kids.filter((k) => k.type === 'tag');
    if (tags.length > 1 && tags.every((k) => k.name === 'a') && tags.some((k) => $(k).children().length || $(k).attr('aria-label'))) {
      return [{ md: tags.map((a) => '- ' + clean(inlineTag(a))).join('\n'), li: true }];
    }
    for (const n of kids) {
      if (isBlock(n)) {
        flush();
        out.push(...block(n));
      } else pending.push(n);
    }
    flush();
    return out;
  }

  const text = (n) => clean(inline(n));
  const join = (bs) => bs.map((b) => b.md).join('\n\n');
  const unbold = (s) => s.replace(/\*\*/g, '').trim();

  // "- **Label**: value" for stat tiles, fact chips and donuts.
  const pair = (label, rest) => {
    const l = unbold(label), r = clean(rest);
    return { md: r ? `- **${l}**: ${r}` : `- ${l}`, li: true };
  };
  const rest = (nodes) => clean(run(nodes).replace(/\n+/g, ' '));

  function block(n) {
    const tag = n.name;
    const $n = $(n);
    if (/^h[1-6]$/.test(tag)) {
      level = Number(tag[1]);
      const t = unbold(text(n));
      return t ? [{ md: '#'.repeat(level) + ' ' + t }] : [];
    }
    if (tag === 'svg') {
      const label = $n.attr('aria-label');
      return label ? [{ md: ws(label).trim() }] : [];
    }
    if ($n.attr('role') === 'img' && $n.attr('aria-label')) return [{ md: ws($n.attr('aria-label')).trim() }];
    if (tag === 'hr') return [{ md: '---' }];
    if ($n.hasClass('sr')) return [];

    // Site components.
    if ($n.hasClass('pcard')) return [card(n)];
    if ($n.hasClass('pmeta')) return [{ md: $n.children().toArray().map((c) => text(c)).filter(Boolean).join(' · ') }];
    if ($n.hasClass('pay')) return [pair(text($n.find('.pay-tag')[0] || n), text($n.find('.pay-v')[0] || n))];
    if ($n.hasClass('facts')) return [{ md: $n.children('.fact').toArray().map((f) => pair($(f).children('b').first().text(), rest(f.children.filter((c) => !(c.type === 'tag' && c.name === 'b')))).md).join('\n'), li: true }];
    if ($n.hasClass('deal-part')) {
      const t = $n.children('.deal-t').first(), v = $n.children('.stat-v').first();
      const others = $n.children().not(t).not(v).toArray();
      return [{ md: `**${unbold(text(t[0] || n))}**${v.length ? ': ' + text(v[0]) : ''}` }, ...others.flatMap((c) => block(c))];
    }
    const label = $n.children('.stat-l');
    if (label.length && ($n.hasClass('stat') || $n.hasClass('card'))) return [pair(text(label[0]), rest($n.contents().not(label).toArray()))];
    if (tag === 'figure' && $n.hasClass('donut')) return [pair($n.find('figcaption').text(), rest($n.find('.ring-v').toArray()))];

    if (tag === 'p' || tag === 'figcaption' || tag === 'summary' || tag === 'dt' || tag === 'dd') {
      if ($n.children().toArray().some(isBlock)) return blocks(n);
      const t = text(n);
      return t ? [{ md: t }] : [];
    }
    if (tag === 'pre') return [{ md: '```\n' + $n.text().trim() + '\n```' }];
    if (tag === 'blockquote') return [{ md: join(blocks(n)).split('\n').map((l) => '> ' + l).join('\n') }];
    if (tag === 'ul' || tag === 'ol') return list(n, tag === 'ol');
    if (tag === 'dl') return dl(n);
    if (tag === 'table') return table(n);
    if (tag === 'details') return details(n);
    return blocks(n);
  }

  // A player card in a carousel, as one list line.
  function card(n) {
    const $n = $(n);
    const a = $n.find('.pcard-n a').first();
    const name = (a.text() || $n.find('.pcard-n').text()).trim();
    const href = abs(a.attr('href'));
    const bits = $n.find('.pcard-b').children().not('.pcard-n').toArray().map((c) => clean(inline(c))).filter(Boolean);
    return { md: `- ${href ? `[${name}](${href})` : name}${bits.length ? ': ' + bits.join(', ') : ''}`, li: true };
  }

  function list(n, ordered) {
    const lines = $(n).children('li').toArray().map((li, i) => {
      const bs = blocks(li);
      // Short pieces of one item (rank, name, value, note) read better on one line.
      const simple = bs.every((b) => !b.li && !/\n/.test(b.md) && !/^[#|>]/.test(b.md));
      let body = simple ? bs.map((b) => b.md).join(' ') : join(bs);
      if (!body) return '';
      // A visible rank that repeats the list number ("1. 1 Stephen Curry").
      if (ordered) body = body.replace(new RegExp(`^(\\[?)${i + 1}\\s+`), '$1');
      const mark = ordered ? `${i + 1}. ` : '- ';
      const pad = ' '.repeat(mark.length);
      return mark + body.split('\n').map((l, j) => (j && l ? pad + l : l)).join('\n');
    }).filter(Boolean);
    return lines.length ? [{ md: lines.join('\n'), li: true }] : [];
  }

  function dl(n) {
    const out = [];
    let term = '';
    $(n).find('dt, dd').each((_, x) => {
      if (x.name === 'dt') term = unbold(text(x));
      else out.push(term ? `- **${term}**: ${text(x)}` : `- ${text(x)}`);
    });
    return out.length ? [{ md: out.join('\n'), li: true }] : [];
  }

  function details(n) {
    const $n = $(n);
    const sum = $n.children('summary').first();
    const q = sum.length ? unbold(text(sum[0])) : '';
    const body = blocks({ children: $n.contents().not(sum).toArray() });
    const head = !q ? [] : /\?$/.test(q) ? [{ md: '#'.repeat(Math.min(level + 1, 6)) + ' ' + q }] : [{ md: `**${q}**` }];
    return [...head, ...body];
  }

  function table(n) {
    const $t = $(n);
    const out = [];
    const cap = $t.children('caption').not('.sr').first();
    if (cap.length) out.push({ md: text(cap[0]) });
    const rows = $t.find('tr').toArray().filter((r) => $(r).closest('table')[0] === n);
    let cells = rows.map((r) => $(r).children('th, td').toArray().map((c) => clean(run(c.children).replace(/\n+/g, ' ')).replace(/\|/g, '\\|')));
    cells = cells.filter((r) => r.some((c) => c));
    if (cells.length < 2) return out;
    const width = Math.max(...cells.map((r) => r.length));
    cells = cells.map((r) => [...r, ...Array(width - r.length).fill('')]);
    // Drop columns that are empty in every body row (toggle buttons).
    const keep = [...Array(width).keys()].filter((i) => cells.slice(1).some((r) => r[i]));
    cells = cells.map((r) => keep.map((i) => r[i]));
    const [head, ...body] = cells;
    out.push({ md: ['| ' + head.join(' | ') + ' |', '|' + ' --- |'.repeat(keep.length), ...body.map((r) => '| ' + r.join(' | ') + ' |')].join('\n') });
    return out;
  }

  const bs = blocks(root);
  let md = '';
  for (let i = 0; i < bs.length; i++) md += (i ? (bs[i].li && bs[i - 1].li ? '\n' : '\n\n') : '') + bs[i].md;
  return md.replace(/\(([^()]*?) (vs \d{4}-\d{2})\) \2/g, '($1 $2)').replace(/ +([.,;:!?])/g, '$1').replace(/\( /g, '(').replace(/\n{3,}/g, '\n\n').trim();
}

export function pageToMarkdown(html, path) {
  const $ = cheerio.load(html);
  const title = $('title').first().text().trim();
  const description = $('meta[name="description"]').attr('content') || '';
  const canonical = $('link[rel="canonical"]').attr('href') || SITE + path;
  const updated = $('.ap-grid time').last().attr('datetime') || $('meta[property="article:modified_time"]').attr('content') || '';
  const main = $('main').first();
  if (!main.length) return null;
  main.find(DROP).remove();
  // Buttons hold values in table cells (contract grid) and labels in headers; anywhere else they are controls.
  main.find('button').filter((_, b) => !$(b).closest('td, th').length).remove();
  // Eyebrow labels above headings ("Net worth", "The case for the salary") repeat the heading.
  main.find('.eyebrow').filter((_, e) => $(e).next().is('h1, h2, h3')).remove();
  const body = convert($, main[0]);
  const lines = [
    '---',
    `title: ${JSON.stringify(title)}`,
    description && `description: ${JSON.stringify(description)}`,
    `url: ${canonical}`,
    updated && `updated: ${updated.slice(0, 10)}`,
    'publisher: NBA Salaries (https://nbasalaries.com)',
    '---',
    '',
    body,
    '',
    '---',
    '',
    `Source: [${title}](${canonical}). Figures are US dollars for the 2026-27 NBA season unless stated. Please link this page when you use them.`,
    '',
  ];
  return lines.filter((l) => typeof l === 'string').join('\n');
}

async function* htmlFiles(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (!['_astro', 'img', 'og', 'fonts', 'wp-content', 'data'].includes(e.name)) yield* htmlFiles(p);
    } else if (e.name === 'index.html') yield p;
  }
}

// Writes dist/<path>.md for every page. Returns the number written.
export async function writeMarkdown(dist) {
  let n = 0;
  for await (const file of htmlFiles(dist)) {
    const rel = relative(dist, file).replace(/index\.html$/, '');
    if (SKIP.has(rel.replace(/\/$/, ''))) continue;
    const path = '/' + rel;
    const md = pageToMarkdown(await readFile(file, 'utf8'), path);
    if (!md) continue;
    await writeFile(join(dist, mdPath(path)), md);
    n++;
  }
  return n;
}

// Run directly: node scripts/markdown.mjs [dist]
if (import.meta.url === `file://${process.argv[1]}`) {
  const dist = process.argv[2] || 'dist';
  console.log(`markdown: ${await writeMarkdown(dist)} pages`);
}
