// RSS feed of the articles. WordPress served it at /feed/; the Worker answers /feed/ with this file.
import type { APIRoute } from 'astro';
import { articles, strip } from '../lib/data';
import { SITE } from '../lib/site';

const xml = (s: string) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const abs = (p: string) => new URL(p, SITE.url).href;
const rfc = (d: string) => new Date(d).toUTCString().replace('GMT', '+0000');

export const GET: APIRoute = () => {
  const list = Object.values(articles).sort((a: any, b: any) => (b.published || '').localeCompare(a.published || ''));
  const built = list.map((a: any) => a.modified || a.published).sort().at(-1) || new Date().toISOString();
  const items = list.map((a: any) => `
  <item>
    <title>${xml(a.title)}</title>
    <link>${abs(`/${a.slug}/`)}</link>
    <dc:creator><![CDATA[${a.author || SITE.name}]]></dc:creator>
    <pubDate>${rfc(a.published)}</pubDate>
    <guid isPermaLink="true">${abs(`/${a.slug}/`)}</guid>
    <description><![CDATA[${strip(a.excerpt || a.meta?.description || '')}]]></description>
  </item>`).join('');
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
  <title>${xml(SITE.name)}</title>
  <atom:link href="${abs('/feed/')}" rel="self" type="application/rss+xml" />
  <link>${abs('/')}</link>
  <description>${xml(SITE.tagline)}</description>
  <lastBuildDate>${rfc(built)}</lastBuildDate>
  <language>en-US</language>${items}
</channel>
</rss>
`;
  return new Response(body, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
};
