// Head-to-head comparison, shared by the static /compare/ page (its first pairing) and the browser (any pairing
// from the URL or the pickers). Rows come from the directory data (/data/players.json, /data/teams.json); the
// season chart from /data/graph/p|t/<slug>.json (see src/lib/seasons.ts).
import { esc, parseMoney, short } from '../lib/format';
import { chip, headshot, teamLogo, type PlayerRow, type TeamRow } from './rows';
import { vt, type VT } from './tags';

type Row = PlayerRow | TeamRow;
const det = (r: Row, k: string) => r.details?.find((d) => d.k === k)?.v || '';
const num = (s: string) => parseMoney(s.replace(/%$/, ''));
const pctNum = (s: string) => (s ? parseFloat(s) : null);
const nick = (name: string) => name.split(' ').slice(-1)[0] === 'Blazers' ? 'Trail Blazers' : name.split(' ').slice(-1)[0];

interface Line { k: string; tag?: VT; a: string; b: string; na?: number | null; nb?: number | null; higher?: boolean; ca?: string; cb?: string }

function lines(a: Row, b: Row, teamMode: boolean): Line[] {
  if (teamMode) {
    const A = a as TeamRow, B = b as TeamRow;
    return [
      { k: 'Cap payroll 2026-27', tag: 'C', a: '$' + A.payroll.toLocaleString('en-US'), b: '$' + B.payroll.toLocaleString('en-US'), na: A.payroll, nb: B.payroll, higher: true, ca: chip(A.changeChip), cb: chip(B.changeChip) },
      { k: 'Share of salary cap', tag: 'C', a: A.cap, b: B.cap, na: pctNum(A.cap), nb: pctNum(B.cap), higher: true, ca: chip(A.capChip), cb: chip(B.capChip) },
      { k: 'Est. luxury-tax bill', tag: 'E', a: A.tax || 'None', b: B.tax || 'None', na: num(A.tax || '') || 0, nb: num(B.tax || '') || 0, higher: true },
      { k: 'Dead cap', tag: 'R', a: A.dead || 'None', b: B.dead || 'None', na: num(A.dead || '') || 0, nb: num(B.dead || '') || 0, higher: true },
      { k: 'Versus tax line', tag: 'C', a: det(A, 'Versus Tax Line'), b: det(B, 'Versus Tax Line') },
      { k: 'Top salary', tag: 'R', a: A.top ? `${A.top.name} · ${A.top.value}` : '', b: B.top ? `${B.top.name} · ${B.top.value}` : '' },
      { k: 'Division', a: `${A.conference} · ${A.division}`, b: `${B.conference} · ${B.division}` },
      { k: 'Arena', a: det(A, 'Arena'), b: det(B, 'Arena') },
    ];
  }
  const A = a as PlayerRow, B = b as PlayerRow;
  const money = (r: PlayerRow) => (r.salary != null ? '$' + r.salary.toLocaleString('en-US') : 'Not set');
  return [
    { k: 'Salary 2026-27', tag: 'R', a: money(A), b: money(B), na: A.salary, nb: B.salary, higher: true, ca: chip(A.changeChip), cb: chip(B.changeChip) },
    { k: 'Share of salary cap', tag: 'C', a: A.cap, b: B.cap, na: pctNum(A.cap), nb: pctNum(B.cap), higher: true, ca: chip(A.capChip), cb: chip(B.capChip) },
    { k: 'Career earnings', tag: 'E', a: A.career, b: B.career, na: num(A.career || ''), nb: num(B.career || ''), higher: true },
    { k: 'Contract value', tag: 'R', a: det(A, 'Contract Value'), b: det(B, 'Contract Value'), na: num(det(A, 'Contract Value')), nb: num(det(B, 'Contract Value')), higher: true },
    { k: 'Guaranteed', tag: 'R', a: det(A, 'Guaranteed'), b: det(B, 'Guaranteed'), na: num(det(A, 'Guaranteed')), nb: num(det(B, 'Guaranteed')), higher: true },
    { k: 'Contract through', tag: 'R', a: A.through + (A.option ? ` (${A.option})` : ''), b: B.through + (B.option ? ` (${B.option})` : '') },
    { k: 'Contract type', a: det(A, 'Contract Type'), b: det(B, 'Contract Type') },
    { k: 'Net worth', tag: 'E', a: det(A, 'Net Worth'), b: det(B, 'Net Worth'), na: num(det(A, 'Net Worth')), nb: num(det(B, 'Net Worth')), higher: true },
    { k: 'Age', a: A.age, b: B.age },
    { k: 'Position', a: det(A, 'Position') || A.pos, b: det(B, 'Position') || B.pos },
    { k: 'Height', a: det(A, 'Height'), b: det(B, 'Height') },
  ];
}

const SWAP = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// One side: a photo panel in the team's colours (a big logo for teams), then the name and this season's figure.
function side(r: Row, teamMode: boolean, which: 'a' | 'b'): string {
  const T = r as TeamRow, P = r as PlayerRow;
  const logo = teamMode ? teamLogo(T.nbaTeamId) : P.teamLogo ? teamLogo(P.teamLogo) : '';
  const sub = teamMode ? `${esc(T.conference)} · ${esc(T.division)}` : `${esc(P.posShort)} · ${esc(nick(P.teamName || ''))}`;
  const value = teamMode ? short(T.payroll) : P.salary != null ? short(P.salary) : 'Not set';
  const stage = teamMode
    ? `<img class="cmp-logo" src="${logo}" alt="" width="200" height="200">`
    : `${logo ? `<img class="cmp-wm" src="${logo}" alt="" width="200" height="200">` : ''}<img class="cmp-shot" src="${headshot(P.nba, 640)}" alt="" width="640" height="468">`;
  return `<div class="cmp-who cmp-${which}${teamMode ? ' is-team' : ''}" style="--team:${esc(r.accent || '#ff6a1f')}">`
    + `<div class="cmp-stage">${stage}<button type="button" class="cmp-pick" data-pick="${which}" aria-label="Change ${esc(r.name)}">${SWAP}<span>Change</span></button></div>`
    + `<div class="cmp-id"><p class="cmp-sub">${!teamMode && logo ? `<img src="${logo}" alt="" width="20" height="20">` : ''}${sub}</p>`
    + `<a class="cmp-n" href="/${teamMode ? 'teams' : 'players'}/${esc(r.slug)}/">${esc(r.name)}</a>`
    + `<p class="cmp-val"><span>2026-27 ${teamMode ? 'payroll' : 'salary'}${vt(teamMode ? 'C' : 'R')}</span><b>${value}</b></p></div></div>`;
}

export function compareHtml(a: Row, b: Row, teamMode: boolean): string {
  const rows = lines(a, b, teamMode).filter((l) => l.a || l.b).map((l) => {
    let wa = 0, wb = 0, win = '';
    if (l.na != null && l.nb != null && (l.na > 0 || l.nb > 0)) {
      const m = Math.max(Math.abs(l.na), Math.abs(l.nb));
      wa = (Math.abs(l.na) / m) * 100; wb = (Math.abs(l.nb) / m) * 100;
      if (l.higher && l.na !== l.nb) win = l.na > l.nb ? 'a' : 'b';
    }
    const bars = wa || wb ? `<span class="cmp-bar a" style="--w:${wa.toFixed(1)}%"></span><span class="cmp-bar b" style="--w:${wb.toFixed(1)}%"></span>` : '';
    return `<div class="cmp-row${win ? ' w-' + win : ''}"><span class="cmp-v a">${esc(l.a || '·')}${l.tag && /\d/.test(l.a || '') ? vt(l.tag) : ''}${l.ca || ''}</span><span class="cmp-k">${esc(l.k)}</span><span class="cmp-v b">${esc(l.b || '·')}${l.tag && /\d/.test(l.b || '') ? vt(l.tag) : ''}${l.cb || ''}</span>${bars}</div>`;
  }).join('');
  const va = teamMode ? (a as TeamRow).payroll : (a as PlayerRow).salary || 0;
  const vb = teamMode ? (b as TeamRow).payroll : (b as PlayerRow).salary || 0;
  const diff = va - vb, more = diff >= 0 ? a : b, less = diff >= 0 ? b : a;
  const pct = Math.min(va, vb) ? (Math.abs(diff) / Math.min(va, vb)) * 100 : 0;
  const what = teamMode ? 'payroll' : 'salary';
  const line = diff === 0 ? `${esc(a.name)} and ${esc(b.name)} have the same 2026-27 ${what}.`
    : `${esc(more.name)}’s 2026-27 ${what} is <b>${short(Math.abs(diff))}${vt('C')}</b> higher than ${esc(less.name)}’s${pct ? ` (${pct.toFixed(1)}%${vt('C')} more)` : ''}.`;
  return `<div class="cmp-head">${side(a, teamMode, 'a')}<span class="cmp-vs" aria-hidden="true">VS</span>${side(b, teamMode, 'b')}</div>`
    + `<p class="cmp-line">${line}</p><div class="cmp-rows">${rows}</div>`;
}

// ---------- Season chart: both lines on one set of axes, with a choice of measure ----------
export interface GP { s: string; t: string; l: string; v: number; c: number | null; f: string }
export type Metric = 'pay' | 'cap' | 'career';
export interface Side { name: string; slug: string; accent: string; series: GP[] }

export const metricsFor = (teamMode: boolean): [Metric, string][] => teamMode
  ? [['pay', 'Payroll'], ['cap', 'Share of cap']]
  : [['pay', 'Salary'], ['cap', 'Share of cap'], ['career', 'Career earnings']];
const TITLE: Record<Metric, [string, string]> = {
  pay: ['Salary by season', 'Payroll by season'],
  cap: ['Share of the salary cap by season', 'Share of the salary cap by season'],
  career: ['Career earnings, season by season', 'Career earnings, season by season'],
};

const yr = (s: string) => parseInt(s, 10);
// Hue and saturation of a hex colour, to keep the two lines apart: when the second team's colour sits too close
// to the first (two navy teams, the same team twice, two greys), the second line switches to a contrasting colour.
function hs(hex: string): [number, number] {
  const m = hex.replace('#', '').match(/.{2}/g)?.map((x) => parseInt(x, 16) / 255) || [0, 0, 0];
  const [r, g, b] = m, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const l = (mx + mn) / 2, sat = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, sat];
}
function contrast(a: string, b: string): string {
  const [ha, sa] = hs(a), [hb, sb] = hs(b);
  const gap = Math.min(Math.abs(ha - hb), 360 - Math.abs(ha - hb));
  const clash = a.toLowerCase() === b.toLowerCase() || (sa < .15 && sb < .15) || (sa >= .15 && sb >= .15 && gap < 50);
  if (!clash) return b;
  const orangeA = sa >= .15 && Math.min(Math.abs(ha - 22), 360 - Math.abs(ha - 22)) < 50;
  return orangeA ? '#22d3ee' : '#ff6a1f';
}
const W = 1000, H = 380, ML = 78, MR = 36, MT = 24, MB = 48;

function values(series: GP[], metric: Metric): { s: string; y: number; g: GP }[] {
  const out: { s: string; y: number; g: GP }[] = [];
  let run = 0;
  for (const g of [...series].sort((x, y) => yr(x.s) - yr(y.s))) {
    run += g.v || 0;
    const y = metric === 'pay' ? g.v : metric === 'career' ? run : g.c;
    if (y != null && Number.isFinite(y)) out.push({ s: g.s, y, g });
  }
  return out;
}

export function chartHtml(A: Side, B: Side, metric: Metric, teamMode: boolean): string {
  const ms = metricsFor(teamMode);
  if (!ms.some(([m]) => m === metric)) metric = 'pay';
  const va = values(A.series, metric), vb = values(B.series, metric);
  const seasons = [...new Set([...va, ...vb].map((p) => p.s))].sort((x, y) => yr(x) - yr(y));
  const n = seasons.length;
  const money = metric !== 'cap';
  const top = Math.max(1, ...va.map((p) => p.y), ...vb.map((p) => p.y));
  const step = money ? (top > 200e6 ? 50e6 : top > 40e6 ? 10e6 : top > 10e6 ? 5e6 : top > 2e6 ? 1e6 : 250e3) : top > 60 ? 20 : top > 20 ? 10 : 5;
  const max = Math.ceil((top * 1.08) / step) * step;
  const x = (i: number) => ML + (n <= 1 ? (W - ML - MR) / 2 : (i * (W - ML - MR)) / (n - 1));
  const y = (v: number) => MT + (1 - v / max) * (H - MT - MB);
  const xi = (s: string) => x(seasons.indexOf(s));
  const fmt = (v: number) => money ? short(v) : `${v.toFixed(2)}%`;
  const tick = (t: number) => money ? (t === 0 ? '$0' : short(t, t % 1e6 || (t >= 1e9 && t % 1e8) ? 1 : 0)) : `${Math.round(t)}%`;
  const colour = { a: A.accent, b: contrast(A.accent, B.accent) };
  let dashed = false;

  const series = (pts: { s: string; y: number; g: GP }[], k: 'a' | 'b') => {
    if (!pts.length) return '';
    const P = pts.map((p) => [xi(p.s), y(p.y)] as const);
    const firstFut = pts.findIndex((p) => p.g.f);
    const past = firstFut === -1 ? pts.length : firstFut;
    const seg = (from: number, to: number) => P.slice(from, to).map(([px, py], j) => `${j ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');
    const solid = past > 0 ? seg(0, past) : '';
    const fut = firstFut > 0 ? seg(past - 1, pts.length) : firstFut === 0 ? seg(0, pts.length) : '';
    if (fut) dashed = true;
    const len = Math.round(P.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0)) + 10;
    const area = past > 1 ? `${solid}L${P[past - 1][0].toFixed(1)} ${H - MB}L${P[0][0].toFixed(1)} ${H - MB}Z` : '';
    return `<g class="ser ${k}" style="--team:${esc(colour[k])}">`
      + (area ? `<path class="area" d="${area}" fill="url(#cg-${k})"/>` : '')
      + (solid ? `<path class="line" d="${solid}" style="--len:${len}"/>` : '')
      + (fut ? `<path class="line future" d="${fut}" style="--len:${len}"/>` : '')
      + pts.map((p, j) => `<circle class="pt${p.g.f ? ' future' : ''}" data-s="${esc(p.s)}" cx="${P[j][0].toFixed(1)}" cy="${P[j][1].toFixed(1)}" r="4.5" style="--i:${seasons.indexOf(p.s)}"/>`).join('')
      + `</g>`;
  };

  const byA = new Map(va.map((p) => [p.s, p])), byB = new Map(vb.map((p) => [p.s, p]));
  const side = (p: { y: number; g: GP } | undefined) => p ? { v: fmt(p.y), t: p.g.t, l: p.g.l, f: p.g.f } : null;
  const nameA = teamMode ? nick(A.name) : A.name.split(' ').slice(-1)[0], nameB = teamMode ? nick(B.name) : B.name.split(' ').slice(-1)[0];
  const hits = seasons.map((s, i) => {
    const pa = byA.get(s), pb = byB.get(s);
    let d = '';
    if (pa && pb && pa.y !== pb.y) {
      const lead = pa.y > pb.y ? nameA : nameB, gap = Math.abs(pa.y - pb.y);
      d = `${lead} ${money ? '+' + short(gap) : '+' + gap.toFixed(2) + ' pp'}`;
    } else if (pa && pb) d = 'Level';
    const tip = JSON.stringify({ s, a: side(pa), b: side(pb), d, ya: pa ? y(pa.y) : null, yb: pb ? y(pb.y) : null });
    const x0 = i === 0 ? ML - 20 : (x(i - 1) + x(i)) / 2, x1 = i === n - 1 ? W - MR + 10 : (x(i) + x(i + 1)) / 2;
    const label = `${s}: ${A.name} ${pa ? fmt(pa.y) : 'no figure'}, ${B.name} ${pb ? fmt(pb.y) : 'no figure'}`;
    // The hover zone hugs the season's points (a band around them), not the full height of the plot.
    const ys = [pa, pb].filter(Boolean).map((p) => y(p!.y));
    const y0 = Math.max(MT - 8, Math.min(...ys) - 30), y1 = Math.min(H - MB, Math.max(...ys) + 30);
    return `<rect class="hit" x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${(y1 - y0).toFixed(1)}" data-i="${i}" data-x="${x(i).toFixed(1)}" data-tip="${esc(tip)}" tabindex="0" role="button" aria-label="${esc(label)}"/>`;
  }).join('');
  const every = n > 20 ? 2 : 1;
  const cur = seasons.indexOf('2026-27');
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(`${TITLE[metric][teamMode ? 1 : 0]}: ${A.name} and ${B.name}`)}">`
    + `<defs>${(['a', 'b'] as const).map((k) => `<linearGradient id="cg-${k}" x1="0" x2="0" y1="0" y2="1" style="--team:${esc(colour[k])}"><stop offset="0" stop-color="var(--team-ink)" stop-opacity=".22"/><stop offset="1" stop-color="var(--team-ink)" stop-opacity="0"/></linearGradient>`).join('')}</defs>`
    + [0, .25, .5, .75, 1].map((k) => `<line class="grid-l" x1="${ML}" x2="${W - MR}" y1="${y(k * max).toFixed(1)}" y2="${y(k * max).toFixed(1)}"/><text class="axis" x="${ML - 12}" y="${(y(k * max) + 6).toFixed(1)}" text-anchor="end">${tick(k * max)}</text>`).join('')
    + seasons.map((s, i) => ((cur >= 0 ? cur : n - 1) - i) % every ? '' : `<text class="axis${i === cur ? ' cur' : ''}" x="${x(i).toFixed(1)}" y="${H - 14}" text-anchor="middle">’${s.slice(2, 4)}-${s.slice(-2)}</text>`).join('')
    + `<line class="guide" x1="0" x2="0" y1="${MT}" y2="${H - MB}"/>`
    + series(va, 'a') + series(vb, 'b') + hits + `</svg>`;
  const legend = `<ul class="legend cmpc-legend"><li style="--team:${esc(colour.a)}"><i></i>${esc(A.name)}</li><li style="--team:${esc(colour.b)}"><i></i>${esc(B.name)}</li>${dashed ? `<li><i class="dot"></i>${teamMode ? 'Committed so far' : 'Upcoming'}</li>` : ''}</ul>`;
  const tabs = `<div class="cmpc-m" role="group" aria-label="Measure">${ms.map(([m, label]) => `<button type="button" data-metric="${m}" aria-pressed="${m === metric}">${label}</button>`).join('')}</div>`;
  const tag = metric === 'career' ? vt('C') : metric === 'cap' ? vt('C') : vt(teamMode ? 'C' : 'R');
  const last = [...seasons].reverse().find((s) => byA.has(s) && byB.has(s)) || seasons[n - 1];
  return `<div class="chart-box"><div class="chart-top"><p class="chart-title" style="margin:0">${TITLE[metric][teamMode ? 1 : 0]}${tag}</p>${tabs}</div>${legend}`
    + `<div class="chart-scroll">${svg}</div></div>`
    + `<p class="chart-hint" aria-hidden="true">Swipe the chart and tap a season to compare</p><div class="tip cmpc-tip" role="status" aria-live="polite"></div>`
    + `<span hidden data-last="${seasons.indexOf(last)}" data-dense="${n > 14 ? 1 : 0}" data-na="${esc(A.name)}" data-nb="${esc(B.name)}" data-ca="${esc(colour.a)}" data-cb="${esc(colour.b)}"></span>`;
}
