// Shared helpers for turning the WordPress snapshot (scripts/port-snapshot) into clean JSON (src/data).
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import path from 'node:path';

export const SNAP = path.resolve('scripts/port-snapshot');
export const OUT = path.resolve('src/data');

export function load(name) {
  const html = fs.readFileSync(path.join(SNAP, name + '.html'), 'utf8');
  return { $: cheerio.load(html), html };
}

// House style for visible text: number ranges such as 2026–27 use a plain hyphen (2026-27). The preserved SEO
// meta (titles, descriptions, schema) is left exactly as WordPress had it.
export function tidy(v, key) {
  if (key === 'meta') return v;
  if (typeof v === 'string') return v.replace(/(\d)[–—](\d)/g, '$1-$2');
  if (Array.isArray(v)) return v.map((x) => tidy(x));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x, k)]));
  return v;
}

export function write(rel, data) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(tidy(data), null, 1) + '\n');
}

const text = (s) => (s || '').replace(/\s+/g, ' ').trim();
export { text };

// Everything in <head> that search engines and social networks read, kept verbatim.
export function meta($) {
  const m = {};
  const get = (sel, attr = 'content') => $(sel).first().attr(attr);
  m.title = text($('title').first().text());
  m.description = get('meta[name="description"]');
  m.robots = get('meta[name="robots"]');
  m.canonical = get('link[rel="canonical"]', 'href');
  m.og = {};
  $('meta[property^="og:"], meta[property^="article:"]').each((_, e) => {
    const k = $(e).attr('property');
    if (!(k in m.og)) m.og[k] = $(e).attr('content');
  });
  m.twitter = {};
  $('meta[name^="twitter:"]').each((_, e) => { m.twitter[$(e).attr('name')] = $(e).attr('content'); });
  const ld = $('script[type="application/ld+json"]').first().html();
  m.ld = ld ? JSON.parse(ld) : null;
  for (const k of Object.keys(m)) if (m[k] === undefined) delete m[k];
  return m;
}

// Strip builder markup down to semantic HTML: no classes, styles, wrappers or icons.
const KEEP = new Set(['p', 'ul', 'ol', 'li', 'a', 'strong', 'em', 'br', 'h2', 'h3', 'h4', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'caption', 'details', 'summary', 'blockquote', 'small', 'abbr', 'code', 'dl', 'dt', 'dd', 'sup', 'sub', 'figure', 'figcaption', 'hr']);
const RENAME = { b: 'strong', i: 'em' };
export function clean($, el, { contentsOnly = false } = {}) {
  if (!el || !$(el).length) return '';
  const $c = cheerio.load('<div id="r"></div>');
  const out = $c('#r');
  if (contentsOnly) $(el).first().contents().each((_, n) => { out.append($(n).clone()); });
  else out.append($(el).clone());
  out.find('script,style,link,svg,noscript,img,button,form,input,select,label').remove();
  out.find('.nlt-sr,.nf-sr,.nlt-br').each((_, e) => {
    const t = $c(e).text();
    $c(e).replaceWith(t.trim() ? ' ' : '');
  });
  let changed = true;
  while (changed) {
    changed = false;
    out.find('*').each((_, e) => {
      const tag = e.tagName.toLowerCase();
      if (RENAME[tag]) { e.tagName = RENAME[tag]; changed = true; return; }
      if (!KEEP.has(tag)) { $c(e).replaceWith($c(e).contents()); changed = true; }
    });
  }
  out.find('*').each((_, e) => {
    const keep = {};
    if (e.tagName === 'a' && e.attribs.href) keep.href = e.attribs.href.replace(/^https:\/\/nbasalaries\.com(?=\/)/, '');
    if (e.tagName === 'abbr' && e.attribs.title) keep.title = e.attribs.title;
    if ((e.tagName === 'th' || e.tagName === 'td') && e.attribs.scope) keep.scope = e.attribs.scope;
    if (e.tagName === 'details' && 'open' in e.attribs) keep.open = '';
    e.attribs = keep;
  });
  out.find('p,li,h2,h3,h4,strong,em,small').each((_, e) => { if (!$c(e).text().trim() && !$c(e).find('br').length) $c(e).remove(); });
  out.find('p').each((_, e) => { if (!$c(e).text().trim()) $c(e).remove(); });
  return out.html().replace(/\s+/g, ' ').replace(/> </g, '><').replace(/^\s+|\s+$/g, '')
    .replace(/(<(?:p|li|h[2-4]|td|th|dd|dt|summary|caption|figcaption)(?: [^>]*)?>)\s+/g, '$1')
    .replace(/\s+(<\/(?:p|li|h[2-4]|td|th|dd|dt|summary|caption|figcaption)>)/g, '$1');
}

// Inner HTML of an element, cleaned (drops the element itself).
export function inner($, el) {
  return clean($, el, { contentsOnly: true });
}

// "▲ +$2.98M" style change chips → { text, dir }.
export function chip($, el) {
  const e = $(el);
  if (!e.length) return null;
  const cls = e.attr('class') || '';
  const dir = /is-up|nf-change-up/.test(cls) ? 'up' : /is-down|nf-change-down/.test(cls) ? 'down' : 'none';
  const c = e.clone();
  c.find('i,.nlt-sr').remove();
  const t = text(c.text()).replace(/^[▲▼]\s*/, '');
  const o = { text: t, dir };
  const title = e.attr('title');
  if (title) o.title = title;
  return o;
}

export const slugOf = (href) => (href || '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/(players|teams)\//, '').replace(/\/$/, '');
export const nbaId = (src) => (src || '').match(/\/(\d+)\.png/)?.[1] || null;
export const teamId = (src) => (src || '').match(/logos\/nba\/(\d+)\//)?.[1] || null;
export const num = (s) => {
  if (s === undefined || s === null || s === '') return null;
  const n = Number(String(s).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
};
