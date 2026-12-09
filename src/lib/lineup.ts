// Lineups for the court hero: who stands on the floor, and the compact player records the browser script needs.
import { playerList, teamBySlug } from '../render/league';
import { short } from './format';
import { playerRank } from './intro';

type Row = (typeof playerList)[number];
const POS: Record<string, string> = { G: 'Guard', F: 'Forward', C: 'Center' };

// Highest-paid two guards, two forwards and a center, in spot order (PG, SG, SF, PF, C). Gaps take the next best paid.
export function fiveOf(rows: Row[]): string[] {
  const paid = rows.filter((r) => r.salary != null);
  const take = (pos: string, n: number) => paid.filter((r) => r.pos === pos).slice(0, n);
  const picks: (Row | undefined)[] = [...take('G', 2), ...take('F', 2), ...take('C', 1)];
  const want = ['G', 'G', 'F', 'F', 'C'];
  const out: (Row | undefined)[] = want.map((p) => picks.find((r) => r && r.pos === p && (picks.splice(picks.indexOf(r), 1), true)));
  const rest = paid.filter((r) => !out.includes(r));
  return out.map((r) => (r || rest.shift())!).filter(Boolean).map((r) => r.slug);
}

export function luPlayer(slug: string) {
  const p = playerList.find((r) => r.slug === slug)!;
  const t = teamBySlug[p.team];
  const c = p.changeChip && !/^[—–-]$/.test(p.changeChip.text) ? p.changeChip : null;
  return {
    s: p.slug, n: p.name, l: p.name.split(' ').slice(1).join(' ') || p.name, p: p.pos, pn: POS[p.pos] || '', a: p.age || '',
    i: p.nba || '', t: t?.name || '', ti: t?.nbaTeamId || '', ac: p.accent || t?.accent || '#ff6a1f',
    v: p.salary ?? 0, vs: p.salary != null ? short(p.salary) : 'n/a', c, cap: p.cap || '', r: playerRank(slug),
  };
}
export type LuPlayer = ReturnType<typeof luPlayer>;
export { playerList };
