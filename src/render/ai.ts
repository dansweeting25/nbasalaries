// Plain records of every player and team for data and AI consumers: the CSV downloads, llms.txt and llms-full.txt
// (built pages) and the MCP server at /mcp (Worker). Same league rows as the directory, so the figures always match.
import { playerRows, teamRows, teamBySlug } from './league';
import { LEAGUE } from '../lib/league-figures';
import { fold, mdPath } from '../lib/format';

export const SITE_URL = 'https://nbasalaries.com';
export const SEASON = '2026-27';
const POS: Record<string, string> = { G: 'Guard', F: 'Forward', C: 'Center' };
const num = (v: string | undefined) => {
  const n = Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return v && Number.isFinite(n) && /\d/.test(v) ? n : null;
};
const detail = (r: { details: { k: string; v: string }[] }, k: string) => r.details.find((d) => d.k === k)?.v;

export interface PlayerRecord {
  rank: number; name: string; slug: string; team: string; team_slug: string; position: string; age: number | null;
  salary: number | null; salary_prev: number | null; cap_share_pct: number | null; contract_type: string | null;
  contract_value: number | null; guaranteed: number | null; contract_through: string | null; option: string | null;
  free_agency: string | null; career_earnings: number | null; net_worth_estimate: number | null; height: string | null;
  nationality: string | null; url: string; markdown: string;
}
export interface TeamRecord {
  rank: number; name: string; slug: string; conference: string; division: string; payroll: number;
  payroll_prev: number | null; cap_share_pct: number | null; tax_salary: number | null; luxury_tax_estimate: number | null;
  dead_cap: number | null; cap_holds: number | null; top_salary: string | null; arena: string | null;
  founded: string | null; url: string; markdown: string;
}

const page = (path: string) => ({ url: SITE_URL + path, markdown: SITE_URL + mdPath(path) });

export const players: PlayerRecord[] = playerRows.map((r: any) => {
  const opt = detail(r, 'Option');
  return {
    rank: r.rank,
    name: r.name,
    slug: r.slug,
    team: teamBySlug[r.team]?.name || '',
    team_slug: r.team,
    position: POS[r.pos] || r.pos,
    age: num(r.age),
    salary: r.salary ?? null,
    salary_prev: num(detail(r, 'Salary 2025-26')),
    cap_share_pct: num(r.cap),
    contract_type: detail(r, 'Contract Type') || null,
    contract_value: num(detail(r, 'Contract Value')),
    guaranteed: num(detail(r, 'Guaranteed')),
    contract_through: r.through || null,
    option: opt && opt !== 'None' ? opt : null,
    free_agency: detail(r, 'Free Agency') || null,
    career_earnings: num(detail(r, 'Career Earnings')),
    net_worth_estimate: num(detail(r, 'Net Worth')),
    height: detail(r, 'Height') || null,
    nationality: detail(r, 'Nationality') || null,
    ...page(`/players/${r.slug}/`),
  };
});

export const teams: TeamRecord[] = teamRows.map((t: any) => ({
  rank: t.rank,
  name: t.name,
  slug: t.slug,
  conference: t.conference,
  division: t.division,
  payroll: t.payroll,
  payroll_prev: num(detail(t, 'Cap Payroll 2025-26')),
  cap_share_pct: num(t.cap),
  tax_salary: num(detail(t, 'Tax Salary')),
  // Teams under the tax line show no bill on the site; that is a zero.
  luxury_tax_estimate: num(detail(t, 'Est. Luxury-Tax Bill')) ?? ((num(detail(t, 'Tax Salary')) ?? t.payroll) <= LEAGUE.tax ? 0 : null),
  dead_cap: num(detail(t, 'Dead Cap')) ?? 0,
  cap_holds: num(detail(t, 'Cap Holds')),
  top_salary: detail(t, 'Top Salary') || null,
  arena: detail(t, 'Arena') || null,
  founded: detail(t, 'Founded') || null,
  ...page(`/teams/${t.slug}/`),
}));

export const league = {
  season: SEASON,
  salary_cap: LEAGUE.cap,
  luxury_tax_line: LEAGUE.tax,
  first_apron: LEAGUE.apron1,
  second_apron: LEAGUE.apron2,
  rookie_minimum: LEAGUE.rookieMin,
  players: players.length,
  total_salaries: players.reduce((s, p) => s + (p.salary || 0), 0),
  average_salary: Math.round(players.reduce((s, p) => s + (p.salary || 0), 0) / players.length),
  median_salary: (() => {
    const s = players.map((p) => p.salary || 0).sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
  })(),
  teams: teams.length,
  teams_over_tax: teams.filter((t) => (t.tax_salary ?? t.payroll) > LEAGUE.tax).length,
};

// CSV with a header row; quotes only where needed.
export function csv<T extends object>(rows: T[], cols: (keyof T)[]): string {
  const cell = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
}

// Loose name matching for players and teams ("Jokic", "steph curry", "GSW", "warriors").
export const norm = (s: string) => fold(String(s || '')).replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(jr|sr|ii|iii|iv)\b/g, ' ').replace(/\s+/g, ' ').trim();
const ABBR: Record<string, string> = {
  atl: 'atlanta-hawks', bos: 'boston-celtics', bkn: 'brooklyn-nets', bk: 'brooklyn-nets', cha: 'charlotte-hornets', chi: 'chicago-bulls',
  cle: 'cleveland-cavaliers', dal: 'dallas-mavericks', den: 'denver-nuggets', det: 'detroit-pistons', gsw: 'golden-state-warriors',
  gs: 'golden-state-warriors', hou: 'houston-rockets', ind: 'indiana-pacers', lac: 'los-angeles-clippers', lal: 'los-angeles-lakers',
  mem: 'memphis-grizzlies', mia: 'miami-heat', mil: 'milwaukee-bucks', min: 'minnesota-timberwolves', nop: 'new-orleans-pelicans',
  no: 'new-orleans-pelicans', nyk: 'new-york-knicks', ny: 'new-york-knicks', okc: 'oklahoma-city-thunder', orl: 'orlando-magic',
  phi: 'philadelphia-76ers', phx: 'phoenix-suns', por: 'portland-trail-blazers', sac: 'sacramento-kings', sas: 'san-antonio-spurs',
  sa: 'san-antonio-spurs', tor: 'toronto-raptors', uta: 'utah-jazz', was: 'washington-wizards', wsh: 'washington-wizards',
  sixers: 'philadelphia-76ers', cavs: 'cleveland-cavaliers', mavs: 'dallas-mavericks', wolves: 'minnesota-timberwolves', blazers: 'portland-trail-blazers',
};
const NICK: Record<string, string> = { 'steph curry': 'stephen-curry', 'shai': 'shai-gilgeous-alexander', 'sga': 'shai-gilgeous-alexander', 'giannis': 'giannis-antetokounmpo', 'lebron': 'lebron-james', 'kd': 'kevin-durant', 'ad': 'anthony-davis', 'kat': 'karl-anthony-towns', 'jokic': 'nikola-jokic', 'luka': 'luka-doncic', 'wemby': 'victor-wembanyama' };

export function findTeam(q: string): TeamRecord | null {
  const n = norm(q);
  if (!n) return null;
  const slug = ABBR[n.replace(/ /g, '')] || n.replace(/ /g, '-');
  return teams.find((t) => t.slug === slug)
    || teams.find((t) => norm(t.name) === n)
    || teams.find((t) => norm(t.name).endsWith(' ' + n) || norm(t.name).startsWith(n + ' '))
    || teams.find((t) => n.length > 2 && norm(t.name).includes(n))
    || null;
}

// Best player matches for a name, best first (exact slug or name, then every word present, then surname).
export function findPlayers(q: string, limit = 5): PlayerRecord[] {
  const n = norm(q);
  if (!n) return [];
  const nick = NICK[n];
  const exact = players.filter((p) => p.slug === (nick || n.replace(/ /g, '-')) || norm(p.name) === n);
  if (exact.length) return exact.slice(0, limit);
  const words = n.split(' ');
  const all = players.filter((p) => words.every((w) => norm(p.name).split(' ').some((x) => x.startsWith(w))));
  if (all.length) return all.slice(0, limit);
  const last = words.at(-1)!;
  return players.filter((p) => last.length > 2 && norm(p.name).includes(last)).slice(0, limit);
}

// Photos, logos and team colours for the MCP App cards, keyed by page URL. Kept out of the records so the data
// assistants read stays lean; the card gets them in the tool result's _meta.
export const looks: Record<string, { photo?: string; logo?: string; color?: string }> = {};
for (const r of playerRows as any[]) {
  looks[`${SITE_URL}/players/${r.slug}/`] = { photo: r.nba ? `/img/p/${r.nba}` : undefined, logo: r.teamLogo ? `/img/t/${r.teamLogo}.svg` : undefined, color: teamBySlug[r.team]?.accent };
}
for (const t of teamRows as any[]) looks[`${SITE_URL}/teams/${t.slug}/`] = { logo: `/img/t/${t.nbaTeamId}.svg`, color: t.accent };

// Players on a team, highest paid first.
export const roster = (slug: string) => players.filter((p) => p.team_slug === slug);
