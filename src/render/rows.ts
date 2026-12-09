// Directory row markup, shared by the static pages (Astro), the browser (client-side filter/sort/load more)
// and the Worker (query-string views). One renderer, so the three can never drift apart.
import { esc } from '../lib/format';
import { vt, tagForPair, type VT } from './tags';

export type Chip = { text: string; dir: 'up' | 'down' | 'none'; title?: string } | null;
export type Detail = { k: string; v: string; ch?: Chip };

export interface PlayerRow {
  id: number; slug: string; name: string; pos: string; posShort: string; nba: string | null; accent: string | null;
  team: string; teamName: string; teamLogo: string | null; tid: number; conference: string; division: string;
  salary: number | null; change: number | null; changeChip: Chip; cap: string; capChip: Chip;
  age: string; through: string; option: string; career: string; details: Detail[]; rank: number;
}
export interface TeamRow {
  id: number; slug: string; name: string; nbaTeamId: string; accent: string | null; conference: string; division: string;
  payroll: number; change: number | null; changeChip: Chip; cap: string; capChip: Chip; tax: string; dead: string;
  top: { name: string; value: string } | null; details: Detail[]; rank: number;
}

export const headshot = (nba: string | null, size: 'thumb' | 360 | 640 = 'thumb') =>
  nba ? `/img/p/${nba}-${size === 'thumb' ? 't' : size}.avif` : '/img/player.svg';
export const teamLogo = (id: string | null | undefined) => (id ? `/img/t/${id}.svg` : '/img/player.svg');

export function chip(c: Chip | undefined, extraClass = '', tag: VT | '' = 'C'): string {
  // A dash means "no comparison": show nothing rather than an empty pill. Every change is worked out by us, so a
  // pill with a figure carries a C tag ("No Change" has no figure, so no tag).
  if (!c || !c.text || /^[—–-]$/.test(c.text.trim())) return '';
  const sr = c.title && c.title.startsWith('vs') ? `<span class="sr"> ${esc(c.title)}</span>` : '';
  const title = c.title ? ` title="${esc(c.title)}"` : '';
  return `<span class="chg ${c.dir}${extraClass ? ' ' + extraClass : ''}"${title}>${esc(c.text)}${sr}${tag && /\d/.test(c.text) ? vt(tag) : ''}</span>`;
}
// A value with its tag, when it holds a figure.
export const tagged = (v: string, k: VT | '') => {
  if (!k || !/\d/.test(v)) return esc(v);
  // The last word and the tag stay together, so a tag never wraps onto a line of its own.
  const cut = v.lastIndexOf(' ') + 1;
  return `${esc(v.slice(0, cut))}<span class="nobr">${esc(v.slice(cut))}${vt(k)}</span>`;
};

const PLUS = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1v12M1 7h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function details(id: string, list: Detail[], href: string, label: string, cols: number) {
  const dl = list.map((d) => `<div><dt>${esc(d.k)}</dt><dd>${tagged(d.v, tagForPair(d.k, d.v))}${d.ch ? ' ' + chip(d.ch) : ''}</dd></div>`).join('');
  return `<tr class="det" id="${id}" hidden><td colspan="${cols}"><div class="det-in"><dl>${dl}</dl><div><a class="btn btn-ghost" href="${href}">${label} <span class="arr" aria-hidden="true">→</span></a></div></div></td></tr>`;
}

const pct = (s: string) => Math.max(0, Math.min(100, parseFloat(s) || 0));

export function playerRow(r: PlayerRow, opts: { lazy?: boolean; uid?: string } = {}): string {
  const lazy = opts.lazy === false ? '' : ' loading="lazy"';
  const id = `d${opts.uid || ''}-${r.id}`;
  const href = `/players/${r.slug}/`;
  const opt = r.option ? ` <span class="badge${r.option === 'TO' ? ' to' : ''}" title="${r.option === 'PO' ? 'Player option' : r.option === 'TO' ? 'Team option' : 'Option'}">${esc(r.option)}</span>` : '';
  return `<tbody style="--team:${esc(r.accent || 'var(--accent)')}" data-slug="${esc(r.slug)}"><tr class="row">`
    + `<td class="rk">${r.rank}</td>`
    + `<th scope="row"><a class="who" href="${href}"><span class="av"><img src="${headshot(r.nba)}" width="44" height="44" alt=""${lazy} decoding="async"></span><span class="nm">${esc(r.name)}<small>${r.teamLogo ? `<span class="tm-m"><img src="${teamLogo(r.teamLogo)}" width="16" height="16" alt=""${lazy}><span class="sr">${esc(r.teamName)}, </span></span>` : ''}${esc(r.posShort)}${r.age ? ' · Age ' + esc(r.age) : ''}</small></span></a></th>`
    + `<td class="c-md"><a class="tm" href="/teams/${esc(r.team)}/" title="${esc(r.teamName)}"><img src="${teamLogo(r.teamLogo)}" width="24" height="24" alt=""${lazy}><span>${esc(r.teamName)}</span></a></td>`
    + `<td class="n"><div class="money"><b>${r.salary != null ? '$' + r.salary.toLocaleString('en-US') + vt('R') : '<span class="muted-cell">n/a</span>'}</b>${chip(r.changeChip)}</div></td>`
    + `<td class="c-md"><div class="pct"><div class="pct-top"><span>${tagged(r.cap, 'C')}</span>${chip(r.capChip)}</div><div class="meter"><i style="--w:${pct(r.cap)}%"></i></div></div></td>`
    + `<td class="c-lg n">${esc(r.age)}</td>`
    + `<td class="c-lg">${tagged(r.through, 'R')}${opt}</td>`
    + `<td class="c-xl n">${tagged(r.career, 'C')}</td>`
    + `<td class="tg"><button class="tgl" type="button" aria-expanded="false" aria-controls="${id}" aria-label="Show details for ${esc(r.name)}">${PLUS}</button></td>`
    + `</tr>${details(id, r.details, href, 'View Player Profile', 9)}</tbody>`;
}

export function teamRow(r: TeamRow, opts: { lazy?: boolean; uid?: string } = {}): string {
  const lazy = opts.lazy === false ? '' : ' loading="lazy"';
  const id = `d${opts.uid || ''}-${r.id}`;
  const href = `/teams/${r.slug}/`;
  const capW = Math.min(100, (parseFloat(r.cap) || 0) / 1.5);
  return `<tbody style="--team:${esc(r.accent || 'var(--accent)')}" data-slug="${esc(r.slug)}"><tr class="row">`
    + `<td class="rk">${r.rank}</td>`
    + `<th scope="row"><a class="who" href="${href}"><span class="av" style="background:transparent;border-radius:10px"><img class="logo-img" src="${teamLogo(r.nbaTeamId)}" width="44" height="44" alt=""${lazy}></span><span class="nm">${esc(r.name)}<small>${esc(r.conference)} · ${esc(r.division)}</small></span></a></th>`
    + `<td class="c-md">${esc(r.division)}</td>`
    + `<td class="n"><div class="money"><b>$${r.payroll.toLocaleString('en-US')}${vt('C')}</b>${chip(r.changeChip)}</div></td>`
    + `<td class="c-md"><div class="pct"><div class="pct-top"><span>${tagged(r.cap, 'C')}</span>${chip(r.capChip)}</div><div class="meter"><i style="--w:${capW}%"></i></div></div></td>`
    + `<td class="c-lg n">${r.tax && r.tax !== 'None' ? tagged(r.tax, 'E') : '<span class="muted-cell">None</span>'}</td>`
    + `<td class="c-xl n">${r.dead && r.dead !== 'None' ? tagged(r.dead, 'R') : '<span class="muted-cell">None</span>'}</td>`
    + `<td class="c-xl top">${r.top ? `${esc(r.top.name)}<small>${tagged(r.top.value, 'R')}</small>` : ''}</td>`
    + `<td class="tg"><button class="tgl" type="button" aria-expanded="false" aria-controls="${id}" aria-label="Show details for ${esc(r.name)}">${PLUS}</button></td>`
    + `</tr>${details(id, r.details, href, 'View Team Roster', 9)}</tbody>`;
}

export const PLAYER_HEAD: { key: string; label: string; cls?: string; sr?: string; sort?: string; tag?: VT }[] = [
  { key: 'rank', label: '#', cls: 'rk', sr: 'Rank' },
  { key: 'name', label: 'Player', sort: 'name' },
  { key: 'team', label: 'Team', cls: 'c-md' },
  { key: 'salary', label: 'Salary', cls: 'n', sort: 'salary' },
  { key: 'cap', label: '% of Cap', cls: 'c-md', sort: 'salary' },
  { key: 'age', label: 'Age', cls: 'c-lg n' },
  { key: 'through', label: 'Contract Through', cls: 'c-lg' },
  { key: 'career', label: 'Career Earnings', cls: 'c-xl n' },
  { key: 'tg', label: '', cls: 'tg', sr: 'Details' },
];
export const TEAM_HEAD: { key: string; label: string; cls?: string; sr?: string; sort?: string; tag?: VT }[] = [
  { key: 'rank', label: '#', cls: 'rk', sr: 'Rank' },
  { key: 'name', label: 'Team', sort: 'name' },
  { key: 'division', label: 'Division', cls: 'c-md' },
  { key: 'payroll', label: 'Cap Payroll', cls: 'n', sort: 'salary' },
  { key: 'cap', label: '% of Cap', cls: 'c-md', sort: 'salary' },
  { key: 'tax', label: 'Est. Tax Bill', cls: 'c-lg n' },
  { key: 'dead', label: 'Dead Cap', cls: 'c-xl n' },
  { key: 'top', label: 'Top Salary', cls: 'c-xl' },
  { key: 'tg', label: '', cls: 'tg', sr: 'Details' },
];

// Filtering and sorting, same rules as the WordPress directory (snippet 21): filter by team id, conference or
// division, position letter; sort by salary or change (nulls last) or name; ties by name.
export const PER_PAGE = 30;
export type Params = { salary_team: string; salary_group: string; salary_position: string; salary_sort: string; q?: string };
const enc = new TextEncoder();
function bytesCmp(a: string, b: string) {
  const x = enc.encode(a.replace(/[A-Z]/g, (c) => c.toLowerCase())), y = enc.encode(b.replace(/[A-Z]/g, (c) => c.toLowerCase()));
  const n = Math.min(x.length, y.length);
  for (let i = 0; i < n; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return x.length - y.length;
}
const foldName = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function view<T extends PlayerRow | TeamRow>(rows: T[], p: Params, teamMode: boolean): T[] {
  const q = foldName((p.q || '').trim());
  let out = rows.filter((r) => {
    if (!teamMode && p.salary_team && String((r as PlayerRow).tid) !== p.salary_team) return false;
    if (p.salary_group && r.conference !== p.salary_group && r.division !== p.salary_group) return false;
    if (!teamMode && p.salary_position && !((r as PlayerRow).pos || '').toLowerCase().includes(p.salary_position.toLowerCase())) return false;
    if (q && !foldName(r.name + ' ' + ((r as PlayerRow).teamName || '')).includes(q)) return false;
    return true;
  });
  const sort = p.salary_sort || 'salary-desc';
  const val = (r: T, f: 'value' | 'change') => (f === 'change' ? r.change : teamMode ? (r as TeamRow).payroll : (r as PlayerRow).salary);
  out = [...out].sort((a, b) => {
    if (sort === 'name') return bytesCmp(a.name, b.name);
    const f = sort.startsWith('change') ? 'change' : 'value';
    const dir = sort.endsWith('asc') ? 1 : -1;
    const x = val(a, f), y = val(b, f);
    if (x == null) return y == null ? bytesCmp(a.name, b.name) : 1;
    if (y == null) return -1;
    return dir * (x < y ? -1 : x > y ? 1 : 0) || bytesCmp(a.name, b.name);
  });
  return out;
}
