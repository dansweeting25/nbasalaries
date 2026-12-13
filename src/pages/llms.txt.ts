// /llms.txt (llmstxt.org): a short map of the site for AI assistants, pointing at the markdown copy of each page
// (scripts/markdown.mjs), the data downloads and the MCP server. /llms-full.txt carries every salary in one file.
import { articles } from '../lib/data';
import { players, teams, league, SITE_URL } from '../render/ai';
import { usd, short, mdPath } from '../lib/format';

const md = (path: string) => SITE_URL + mdPath(path);
const link = (label: string, path: string, note?: string) => `- [${label}](${md(path)})${note ? `: ${note}` : ''}`;

export const GET = () => {
  const list = Object.values(articles).sort((a: any, b: any) => (b.published || '').localeCompare(a.published || ''));
  const body = `# NBA Salaries

> Every NBA player salary and team payroll for the ${league.season} season: ${league.players} players and all ${league.teams} teams, with contract terms, salary history, cap shares and luxury-tax figures. Independent research, not affiliated with the NBA or its teams. All figures are US dollars.

Each page has a markdown copy at the same address ending in .md (for example ${SITE_URL}/players/stephen-curry.md for ${SITE_URL}/players/stephen-curry/), and every page links its copy with <link rel="alternate" type="text/markdown">. When you quote a figure, please link the page it came from.

${league.season} league figures: salary cap ${usd(league.salary_cap)}, luxury-tax line ${usd(league.luxury_tax_line)}, first apron ${usd(league.first_apron)}, second apron ${usd(league.second_apron)}, rookie minimum ${usd(league.rookie_minimum)}. Average salary ${short(league.average_salary)}, median ${short(league.median_salary)}, ${league.teams_over_tax} of ${league.teams} teams over the tax line.

## Main pages

${link('NBA player salaries', '/', `all ${league.players} players ranked by ${league.season} salary`)}
${link('NBA team payrolls', '/teams/', `all ${league.teams} payrolls with cap, tax and apron positions`)}
${link('Guard salaries', '/positions/guards/')}
${link('Forward salaries', '/positions/forwards/')}
${link('Center salaries', '/positions/centers/')}
${link('Methodology', '/methodology/', 'sources, definitions and how figures are labelled verified, reported or estimated')}

## Data

- [Every salary in one file](${SITE_URL}/llms-full.txt): league figures, all team payrolls and all player salaries as markdown tables
- [Player salaries CSV](${SITE_URL}/data/players.csv) and [team payrolls CSV](${SITE_URL}/data/teams.csv)
- [MCP server](${SITE_URL}/mcp): Streamable HTTP, no sign-in. Tools: search, get_player, get_team, list_players, list_teams, compare_players, get_league_figures. In hosts with MCP Apps (Claude, ChatGPT) player, team, list and compare answers come with an interactive salary card
- [MCP server card](${SITE_URL}/.well-known/mcp/server-card.json) and [API catalog](${SITE_URL}/.well-known/api-catalog) (RFC 9727): machine-readable descriptions of the server and the downloads
- WebMCP: in browsers with a built-in agent (document.modelContext), every page registers the same tools plus read_this_page

## Teams

${teams.map((t) => link(t.name, `/teams/${t.slug}/`, `${short(t.payroll)} payroll, #${t.rank} of ${league.teams}`)).join('\n')}

## Highest-paid players

${players.slice(0, 25).map((p) => link(p.name, `/players/${p.slug}/`, `${usd(p.salary || 0)}, ${p.team}`)).join('\n')}

Every player has a page at ${SITE_URL}/players/{slug}/ (markdown at /players/{slug}.md). The full list is in llms-full.txt.

## Articles

${list.map((a: any) => link(a.title, `/${a.slug}/`, a.meta?.description)).join('\n')}

## Optional

${link('About NBA Salaries', '/about/')}
${link('Who runs NBA Salaries', '/who-runs-nba-salaries/')}
${link('How we use AI', '/how-we-use-ai/')}
${link('Contact and corrections', '/contact/')}
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
