// League rows shared by the Astro build and the Worker (plain JSON import, no Vite-only APIs).
import league from '../data/league.json';
import type { PlayerRow, TeamRow, Detail } from './rows';
import { short } from '../lib/format';
import { LEAGUE } from '../lib/league-figures';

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

// Extra comparisons for the expandable rows: each salary against the league, position and team averages, each
// payroll against the league and division averages and the salary cap.
const delta = (d: number): Detail['ch'] => ({ text: `${d >= 0 ? '+' : '−'}${short(Math.abs(d))}`, dir: Math.abs(d) < 5e3 ? 'none' : d > 0 ? 'up' : 'down' });
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
const POS_MANY: Record<string, string> = { G: 'guard', F: 'forward', C: 'center' };
const paid = playerRows.filter((r) => r.salary != null);
const avgAll = mean(paid.map((r) => r.salary!));
const avgBy = (key: (r: PlayerRow) => string) => {
  const m: Record<string, number[]> = {};
  paid.forEach((r) => (m[key(r)] ||= []).push(r.salary!));
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { avg: mean(v), list: v.sort((a, b) => b - a) }]));
};
const byPos = avgBy((r) => r.pos), byTeam = avgBy((r) => r.team);
const insertAfter = (list: Detail[], k: RegExp, add: Detail[]) => {
  const i = list.findIndex((d) => k.test(d.k));
  list.splice(i < 0 ? list.length : i + 1, 0, ...add);
};
for (const r of playerRows) {
  if (r.salary == null) continue;
  const add: Detail[] = [{ k: 'vs NBA average', v: `${short(avgAll)} average`, ch: delta(r.salary - avgAll) }];
  const pos = byPos[r.pos];
  if (pos && POS_MANY[r.pos]) add.push({ k: `vs ${POS_MANY[r.pos]} average`, v: `${short(pos.avg)} average`, ch: delta(r.salary - pos.avg) });
  const tm = byTeam[r.team];
  if (tm) add.push({ k: 'vs team average', v: `#${tm.list.indexOf(r.salary) + 1} of ${tm.list.length} on the team`, ch: delta(r.salary - tm.avg) });
  r.details = [...r.details];
  insertAfter(r.details, /^Share of Salary Cap/, add);
}
const avgPay = mean(teamRows.map((t) => t.payroll));
const divAvg: Record<string, number> = {};
for (const t of teamRows) divAvg[t.division] ??= mean(teamRows.filter((x) => x.division === t.division).map((x) => x.payroll));
for (const t of teamRows) {
  // The tax line is measured against tax salary, not cap payroll (as WordPress showed it).
  const taxSalary = Number(t.details.find((d) => d.k === 'Tax Salary')?.v.replace(/[^\d]/g, '')) || t.payroll;
  t.details = t.details.map((d) => (d.k === 'Versus Tax Line' ? { k: 'vs tax line', v: `${short(LEAGUE.tax)} line`, ch: delta(taxSalary - LEAGUE.tax) } : d));
  insertAfter(t.details, /^Share of Salary Cap/, [
    { k: 'vs NBA average', v: `${short(avgPay)} average`, ch: delta(t.payroll - avgPay) },
    { k: `vs ${t.division} average`, v: `${short(divAvg[t.division])} average`, ch: delta(t.payroll - divAvg[t.division]) },
  ]);
}
