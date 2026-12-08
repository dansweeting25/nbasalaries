// The ⌘K palette's index: [kind, title, url, subtitle, value, image]. Players by salary, then teams, then pages.
import { playerRows, teamRows, pages, articles } from '../../lib/data';
import { short } from '../../lib/format';
export const GET = () => {
  const out: [string, string, string, string, string, string][] = [];
  for (const p of playerRows) out.push(['p', p.name, `/players/${p.slug}/`, `${p.teamName} · ${p.pos}`, p.salary ? short(p.salary) : '', p.nba ? `/img/p/${p.nba}-t.avif` : '']);
  for (const t of teamRows) out.push(['t', t.name, `/teams/${t.slug}/`, `${t.division} Division · payroll`, short(t.payroll), `/img/t/${t.nbaTeamId}.svg`]);
  for (const [slug, a] of Object.entries(articles)) out.push(['g', a.title, `/${slug}/`, 'Article', '', '']);
  const info: [string, string][] = [['about', 'About'], ['methodology', 'Methodology'], ['contact', 'Contact'], ['articles', 'Articles'], ['who-runs-nba-salaries', 'Who runs NBA Salaries'], ['how-we-use-ai', 'How we use AI'], ['privacy-policy', 'Privacy policy'], ['cookie-notice', 'Cookie notice']];
  for (const [slug, title] of info) if (pages[slug]) out.push(['g', title, `/${slug}/`, 'Page', '', '']);
  return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } });
};
