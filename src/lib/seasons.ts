// Season-by-season series for the compare chart: a player's salary and cap share by season (upcoming seasons
// flagged), or a team's payroll and cap share. Built here for the static page and served as /data/graph/*.json.
import { players, teams, teamBySlug } from './data';
import { parseMoney } from './format';
import type { GP } from '../render/compare';

export function playerSeries(slug: string): GP[] {
  return ((players[slug]?.graph || []) as any[]).map((g) => ({
    s: g.season, t: g.team, l: teamBySlug[g.teamSlug]?.nbaTeamId || '', v: parseMoney(g.salary) ?? 0, c: g.cap ? parseFloat(g.cap) : null, f: g.status || '',
  }));
}

export function teamSeries(slug: string): GP[] {
  const t = teams[slug];
  if (!t) return [];
  const past = ((t.history?.seasons || []) as any[]).map((h) => ({ s: h.season, t: t.name, l: t.nbaTeamId || '', v: h.payroll, c: h.cap ? (h.payroll / h.cap) * 100 : null, f: '' }));
  const fut = ((t.future?.seasons || []) as any[]).map((f) => ({ s: f.season, t: t.name, l: t.nbaTeamId || '', v: parseMoney(f.value) ?? 0, c: null, f: 'Committed so far' }));
  return [...past, ...fut.filter((f) => !past.some((p) => p.s === f.s))];
}
