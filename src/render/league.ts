// League rows shared by the Astro build and the Worker (plain JSON import, no Vite-only APIs).
import league from '../data/league.json';
import type { PlayerRow, TeamRow } from './rows';

type Json = Record<string, any>;
const L = league as { players: Json[]; teams: Json[] };
export const teamList = [...L.teams].sort((a, b) => b.payroll - a.payroll);
export const teamBySlug: Record<string, Json> = Object.fromEntries(teamList.map((t) => [t.slug, t]));
export const playerList = [...L.players].sort((a, b) => (b.salary ?? -1) - (a.salary ?? -1) || a.name.localeCompare(b.name));
export const leagueBySlug: Record<string, Json> = Object.fromEntries(playerList.map((p) => [p.slug, p]));

export const playerRows: PlayerRow[] = playerList.map((p, i) => ({
  ...(p as any),
  rank: i + 1,
  teamName: teamBySlug[p.team]?.name || '',
  teamLogo: teamBySlug[p.team]?.nbaTeamId || null,
}));
export const teamRows: TeamRow[] = teamList.map((t, i) => ({ ...(t as any), rank: i + 1 }));
