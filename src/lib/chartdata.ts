// Lean rows for the salary explorer chart (the directory files carry every detail; this is ~10x smaller).
import { playerRows, teamRows } from './data';
import { parseMoney } from './format';
import type { Pt } from '../render/chart';

const players: Pt[] = playerRows.filter((p) => p.salary).map((p) => ({
  s: p.slug, n: p.name, tn: p.teamName, a: p.accent || '', img: p.nba ? `/img/p/${p.nba}-t.avif` : '', tl: p.teamLogo ? `/img/t/${p.teamLogo}.svg` : '', pos: p.posShort || p.pos || '', c: p.conference, v: p.salary!, d: p.change, x: null,
}));
const teams: Pt[] = teamRows.map((t) => ({
  s: t.slug, n: t.name, tn: `${t.division} Division`, a: t.accent || '', img: `/img/t/${t.nbaTeamId}.svg`, pos: '', c: t.conference, v: t.payroll, d: t.change, x: parseMoney(t.tax),
}));
export const chartData = { players, teams };
