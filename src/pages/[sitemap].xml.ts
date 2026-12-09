// XML sitemaps at the same URLs Yoast used: /sitemap_index.xml (also /sitemap.xml) → page-, post-, player- and
// teams-sitemap.xml. lastmod comes from each page's preserved article:modified_time / dateModified.
import type { APIRoute } from 'astro';
import { pages, players, teams, articles, playerList } from '../lib/data';
import { INFO_PAGES, SITE } from '../lib/site';
import { POSITIONS } from '../lib/positions';

type Entry = { loc: string; lastmod?: string; image?: string };
const abs = (p: string) => new URL(p, SITE.url).href;
const modified = (meta: any): string | undefined =>
  meta?.og?.['article:modified_time'] || meta?.ld?.['@graph']?.find((n: any) => n.dateModified)?.dateModified;
const latest = (list: Entry[]) => list.map((e) => e.lastmod || '').sort().at(-1) || undefined;
const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const nba = Object.fromEntries(playerList.map((p) => [p.slug, p.nba]));
const MAPS: Record<string, () => Entry[]> = {
  'page-sitemap': () => [...['index', ...INFO_PAGES, 'articles'].filter((s) => pages[s]).map((s) => ({
    loc: abs(s === 'index' ? '/' : `/${s}/`), lastmod: modified(pages[s].meta),
  })), { loc: abs('/compare/'), lastmod: modified(pages.index?.meta) },
  ...POSITIONS.map((x) => ({ loc: abs(`/positions/${x.slug}/`), lastmod: modified(pages.index?.meta) }))],
  'post-sitemap': () => Object.values(articles).map((a: any) => ({
    loc: abs(`/${a.slug}/`), lastmod: a.modified || modified(a.meta), image: a.cover ? abs(`/img/a/${a.slug}-1600.avif`) : undefined,
  })),
  'player-sitemap': () => Object.values(players).sort((a: any, b: any) => (modified(a.meta) || '').localeCompare(modified(b.meta) || '')).map((p: any) => ({
    loc: abs(`/players/${p.slug}/`), lastmod: modified(p.meta), image: nba[p.slug] ? abs(`/img/p/${nba[p.slug]}-640.avif`) : undefined,
  })),
  'teams-sitemap': () => {
    const list = Object.values(teams).sort((a: any, b: any) => (modified(a.meta) || '').localeCompare(modified(b.meta) || '')).map((t: any) => ({
      loc: abs(`/teams/${t.slug}/`), lastmod: modified(t.meta), image: t.nbaTeamId ? abs(`/img/t/${t.nbaTeamId}.svg`) : undefined,
    }));
    return [{ loc: abs('/teams/'), lastmod: latest(list) }, ...list];
  },
};

const head = '<?xml version="1.0" encoding="UTF-8"?><?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>\n';
function urlset(list: Entry[]) {
  const urls = list.map((e) => `\t<url>\n\t\t<loc>${xml(e.loc)}</loc>\n${e.lastmod ? `\t\t<lastmod>${e.lastmod}</lastmod>\n` : ''}${e.image ? `\t\t<image:image>\n\t\t\t<image:loc>${xml(e.image)}</image:loc>\n\t\t</image:image>\n` : ''}\t</url>`);
  return `${head}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
}
function sitemapIndex() {
  const maps = Object.entries(MAPS).map(([name, list]) => `\t<sitemap>\n\t\t<loc>${abs(`/${name}.xml`)}</loc>\n${(() => { const m = latest(list()); return m ? `\t\t<lastmod>${m}</lastmod>\n` : ''; })()}\t</sitemap>`);
  return `${head}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${maps.join('\n')}\n</sitemapindex>\n`;
}

export function getStaticPaths() {
  return ['sitemap_index', 'sitemap', ...Object.keys(MAPS)].map((sitemap) => ({ params: { sitemap } }));
}
export const GET: APIRoute = ({ params }) => {
  const name = params.sitemap as string;
  const body = MAPS[name] ? urlset(MAPS[name]()) : sitemapIndex();
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
