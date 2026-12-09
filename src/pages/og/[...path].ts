// Social share cards: /og/home.jpg, /og/teams.jpg, /og/players/<slug>.jpg, /og/teams/<slug>.jpg, /og/pages/<slug>.jpg,
// /og/articles/<slug>.jpg. Every page has one (search and the 404 page included).
import type { APIRoute } from 'astro';
import { pages, articles, playerList, teamList, teamBySlug, strip } from '../../lib/data';
import { INFO_PAGES, SITE } from '../../lib/site';
import { usd } from '../../lib/format';
import { renderCard, type Card } from '../../lib/og';
import { POSITIONS, positionData } from '../../lib/positions';
import { short } from '../../lib/format';

const season = SITE.season;
const clip = (s: string, n = 150) => (s.length > n ? s.slice(0, s.lastIndexOf(' ', n)).replace(/[,;:]$/, '') + '…' : s);
function pageCard(slug: string, extra: Partial<Card> = {}): Card {
  const blocks: any[] = pages[slug].blocks;
  const i = blocks.findIndex((b) => b.type === 'h1');
  const kicker = strip(blocks.slice(0, i).find((b) => b.type === 'html')?.html || '') || 'NBA Salaries';
  const lede = blocks[i + 1]?.type === 'html' ? strip(blocks[i + 1].html) : pages[slug].meta.description || '';
  return { kind: 'page', kicker: clip(kicker, 40), title: blocks[i]?.text || pages[slug].meta.title, text: clip(lede), season, ...extra } as Card;
}

export function getStaticPaths() {
  const out: { params: { path: string }; props: { card: Card } }[] = [];
  const top = playerList.slice(0, 3);
  out.push({ params: { path: 'home.jpg' }, props: { card: pageCard('index', { kicker: `${season} season`, images: top.map((p) => `/img/p/${p.nba}-640.avif`) }) } });
  out.push({ params: { path: 'teams.jpg' }, props: { card: pageCard('teams', { kicker: `${season} season`, logos: teamList.map((t) => `/img/t/${t.nbaTeamId}.svg`) }) } });
  out.push({ params: { path: 'pages/compare.jpg' }, props: { card: { kind: 'page', kicker: 'Head to head', title: 'Compare NBA Salaries', text: 'Put any two players or teams side by side: salary, cap share, contract and career earnings.', season, images: top.slice(0, 2).map((p) => `/img/p/${p.nba}-640.avif`) } as Card } });
  for (const pos of POSITIONS) {
    const d = positionData(pos);
    out.push({ params: { path: `pages/positions-${pos.slug}.jpg` }, props: { card: { kind: 'page', kicker: `${season} season`, title: `NBA ${pos.one[0].toUpperCase() + pos.one.slice(1)} Salaries`,
      text: `${d.paid.length} ${pos.many.toLowerCase()} ranked by salary: ${short(d.total)} combined, led by ${d.paid[0]?.name} on ${short(d.paid[0]?.salary || 0)}.`, season,
      images: d.paid.slice(0, 3).filter((p) => p.nba).map((p) => `/img/p/${p.nba}-640.avif`) } as Card } });
  }
  out.push({ params: { path: 'pages/search.jpg' }, props: { card: { kind: 'page', kicker: 'Search', title: 'Search NBA Salaries', text: 'Find any player or team: salary, contract length, cap share and payroll for the season.', season, images: top.slice(0, 2).map((p) => `/img/p/${p.nba}-640.avif`) } as Card } });
  out.push({ params: { path: 'pages/404.jpg' }, props: { card: { kind: 'page', kicker: 'Page not found', title: 'This Page Has Moved', text: 'Every player salary and team payroll is a search away.', season } as Card } });
  for (const a of Object.values(articles) as any[]) {
    const date = new Date(a.published).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
    out.push({ params: { path: `articles/${a.slug}.jpg` }, props: { card: { kind: 'article', kicker: a.readTime ? `Article · ${String(a.readTime).toLowerCase()}` : 'Article', title: a.title, byline: `By ${a.author === 'Dan' ? 'Dan Sweeting' : a.author} · ${date}`, cover: a.cover?.src || null, avatar: '/img/dan-sweeting-160.avif' } as Card } });
  }
  for (const slug of [...INFO_PAGES, 'articles']) if (pages[slug]) out.push({ params: { path: `pages/${slug}.jpg` }, props: { card: pageCard(slug) } });
  for (const p of playerList) {
    const t = teamBySlug[p.team];
    const pos = p.details?.find((d: any) => d.k === 'Position')?.v || p.pos;
    out.push({ params: { path: `players/${p.slug}.jpg` }, props: { card: {
      kind: 'player', name: p.name, team: t?.name || 'Free agent', pos, accent: p.accent || t?.accent || '#ff6a1f',
      salary: p.salary ? usd(p.salary) : 'Not set', season,
      stats: [['Through', p.through || 'n/a'], ['Cap share', p.cap || 'n/a'], ['Career', p.career || 'n/a']],
      headshot: p.nba ? `/img/p/${p.nba}-640.avif` : null, logo: t ? `/img/t/${t.nbaTeamId}.svg` : null,
    } } });
  }
  teamList.forEach((t, i) => {
    out.push({ params: { path: `teams/${t.slug}.jpg` }, props: { card: {
      kind: 'team', name: t.name, group: `${t.conference} · ${t.division}`, accent: t.accent, payroll: usd(t.payroll), season,
      stats: [['Payroll rank', `#${i + 1} of 30`], ['Cap share', t.cap], ['Tax bill', t.tax === 'None' ? 'None' : t.tax]],
      logo: `/img/t/${t.nbaTeamId}.svg`,
    } } });
  });
  return out;
}

export const GET: APIRoute = async ({ props }) =>
  new Response(new Uint8Array(await renderCard((props as { card: Card }).card)), { headers: { 'Content-Type': 'image/jpeg' } });
