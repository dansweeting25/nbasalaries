// Short opening paragraphs for player and team pages. Facts come from the league data; the wording varies by a
// stable hash of the slug and by where the player or team sits in the league, so pages don't read as one template.
import { playerList, teamList, teamBySlug } from '../render/league';
import { short } from './format';
import { teams } from './data';
import { LEAGUE, SITE } from './site';

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = <T,>(slug: string, list: T[], salt = 0) => list[(hash(slug) + salt) % list.length];
const ord = (n: number) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
const POS: Record<string, string> = { G: 'guard', F: 'forward', C: 'center' };
const b = (s: string) => `<strong>${s}</strong>`;

export const playerRank = (slug: string) => {
  const i = playerList.filter((p) => p.salary != null).findIndex((p) => p.slug === slug);
  return i < 0 ? null : i + 1;
};
export const posRank = (slug: string) => {
  const me = playerList.find((p) => p.slug === slug);
  if (!me) return null;
  const i = playerList.filter((p) => p.salary != null && p.pos === me.pos).findIndex((p) => p.slug === slug);
  return i < 0 ? null : i + 1;
};

export function playerIntro(slug: string): string {
  const p = playerList.find((x) => x.slug === slug);
  if (!p || p.salary == null) return '';
  const t = teamBySlug[p.team];
  const first = p.name.split(' ')[0];
  const team = t ? `the ${t.name}` : 'his team';
  const rank = playerRank(slug)!;
  const pr = posRank(slug);
  const pos = POS[p.pos] || 'player';
  const pay = b(short(p.salary));
  const ch = p.change ? (p.change > 0 ? `up ${short(p.change)} on last season` : `down ${short(-p.change)} on last season`) : '';
  const through = p.through ? `signed through ${p.through}${p.option === 'PO' ? ' with a player option' : p.option === 'TO' ? ' with a team option' : ''}` : '';
  const capPct = p.cap ? `${p.cap} of the salary cap` : '';
  const s: string[] = [];
  if (rank <= 10) {
    s.push(pick(slug, [
      `${p.name} is one of the ten best-paid players in the NBA this season, earning ${pay} from ${team}.`,
      `At ${pay} for ${SITE.season}, ${p.name} ranks ${b('#' + rank)} in the league on salary.`,
      rank === 1 ? `Nobody in the NBA earns more than ${p.name}, whose ${SITE.season} salary with ${team} is ${pay}.`
        : `Only ${rank - 1 === 1 ? 'one player earns' : `${rank - 1} players earn`} more than ${p.name}, whose ${SITE.season} salary with ${team} is ${pay}.`,
    ]));
    if (capPct) s.push(pick(slug, [`That single contract is ${capPct}.`, `It works out to ${capPct} on its own.`], 1));
  } else if (p.salary >= 20e6) {
    s.push(pick(slug, [
      `${p.name} earns ${pay} with ${team} in ${SITE.season}${ch ? `, ${ch}` : ''}.`,
      `${first} is paid ${pay} this season, the ${ord(rank)} biggest salary in the league.`,
      `${team.replace(/^the/, 'The')} pay ${p.name} ${pay} for ${SITE.season}, ${capPct || 'a big slice of their cap'}.`,
    ]));
    if (pr) s.push(pick(slug, [`Among ${pos}s, only ${pr - 1} earn more.`, `That makes him the ${ord(pr)}-highest-paid ${pos} in the NBA.`], 2).replace('only 0 earn more', 'nobody earns more'));
  } else if (p.salary >= 5e6) {
    s.push(pick(slug, [
      `${p.name} is on ${pay} with ${team} this season${ch ? `, ${ch}` : ''}.`,
      `${first}'s ${SITE.season} salary is ${pay}, ${ord(rank)} in the league.`,
      `${team.replace(/^the/, 'The')} have ${p.name} on the books at ${pay} for ${SITE.season}.`,
    ]));
  } else {
    const min = p.salary <= LEAGUE.rookieMin * 1.6;
    s.push(pick(slug, [
      `${p.name} earns ${pay} with ${team} in ${SITE.season}${min ? ', close to the league minimum' : ''}.`,
      `${first} is on a ${pay} salary this season${ch ? `, ${ch}` : ''}.`,
      `${team.replace(/^the/, 'The')} pay ${p.name} ${pay} for ${SITE.season}${min ? ', near the bottom of the NBA pay scale' : ''}.`,
    ]));
  }
  if (through) s.push(pick(slug, [`He is ${through}.`, `His deal runs through ${p.through}.`], 3));
  return s.slice(0, 3).join(' ');
}

export function teamIntro(slug: string): string {
  const t = teamBySlug[slug];
  if (!t) return '';
  const rank = teamList.findIndex((x) => x.slug === slug) + 1;
  const roster = playerList.filter((p) => p.team === slug && p.salary != null);
  const top = roster[0];
  const pay = b(short(t.payroll));
  const s: string[] = [];
  // The tax line and aprons are measured with tax and apron salary; the team data records which side it falls.
  const th = teams[slug]?.cap?.thresholds as { label: string; status: string }[] | undefined;
  const over = (label: string, v: number) => {
    const st = th?.find((x) => x.label === label)?.status;
    return st ? /above/i.test(st) : t.payroll > v;
  };
  const line =
    over('Second Apron', LEAGUE.apron2) ? 'above the second apron, the most restrictive spot in the cap system'
    : over('First Apron', LEAGUE.apron1) ? 'above the first apron'
    : over('Luxury-Tax Line', LEAGUE.tax) ? 'over the luxury tax line'
    : t.payroll > LEAGUE.cap ? 'over the cap but under the tax'
    : 'under the salary cap';
  s.push(pick(slug, [
    `The ${t.name} have a ${SITE.season} payroll of ${pay}, ${ord(rank)} of 30 teams.`,
    `At ${pay}, the ${t.name} run the ${ord(rank)}-biggest payroll in the NBA this season.`,
    `${t.name} salaries add up to ${pay} for ${SITE.season}, ranking ${ord(rank)} in the league.`,
  ]));
  s.push(pick(slug, [`That puts them ${line}.`, `They sit ${line}.`], 1));
  if (top) s.push(pick(slug, [
    `${top.name} is the top earner at ${b(short(top.salary))}.`,
    `${top.name} leads the roster on ${b(short(top.salary))}.`,
  ], 2));
  return s.join(' ');
}
