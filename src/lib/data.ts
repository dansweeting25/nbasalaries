// Build-time data access. Everything comes from the JSON in src/data (made by scripts/extract/*.mjs).
import { teamList, teamBySlug, playerList, leagueBySlug, playerRows, teamRows } from '../render/league';
export { teamList, teamBySlug, playerList, leagueBySlug, playerRows, teamRows };

type Json = Record<string, any>;
const glob = (m: Record<string, { default: Json }>) =>
  Object.fromEntries(Object.entries(m).map(([path, mod]) => [path.split('/').pop()!.replace(/\.json$/, ''), mod.default]));

export const players: Record<string, Json> = glob(import.meta.glob('../data/players/*.json', { eager: true }));
export const teams: Record<string, Json> = glob(import.meta.glob('../data/teams/*.json', { eager: true }));
export const pages: Record<string, Json> = glob(import.meta.glob('../data/pages/*.json', { eager: true }));
export const articles: Record<string, Json> = glob(import.meta.glob('../data/articles/*.json', { eager: true }));

export const teamByWp: Record<number, Json> = Object.fromEntries(teamList.map((t) => [t.id, t]));

export const totals = {
  players: playerList.length,
  salary: playerList.reduce((s, p) => s + (p.salary || 0), 0),
  payroll: teamList.reduce((s, t) => s + t.payroll, 0),
};

export const DIVISIONS = ['Atlantic', 'Central', 'Southeast', 'Northwest', 'Pacific', 'Southwest'];
export const CONFERENCES = ['Eastern', 'Western'];

// Team colours: some primaries are near-black and vanish on the dark theme; keep them, the CSS mixes them with ink.
export const accentOf = (slug: string) => teamBySlug[slug]?.accent || '#ff6a1f';
export const teamLogoOf = (slug: string) => {
  const id = teamBySlug[slug]?.nbaTeamId;
  return id ? `/img/t/${id}.svg` : '/img/player.svg';
};
export const head = (nba: string | null | undefined, size: 't' | 360 | 640 = 640) => (nba ? `/img/p/${nba}-${size}.avif` : '/img/player.svg');

export const shortTeam = (name: string) => name.split(' ').slice(-1)[0] === 'Blazers' ? 'Trail Blazers' : name.split(' ').slice(-1)[0];

// Plain text from extracted HTML (for meta, aria labels, JSON-LD answers).
export const strip = (html: string) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;|&rsquo;/g, '’').replace(/\s+/g, ' ').trim();
