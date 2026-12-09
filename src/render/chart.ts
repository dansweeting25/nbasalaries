// The salary explorer chart: one bar per player (or team), filtered and sorted by chips. Shared by the static
// page (first view, so it works and paints without JS) and the browser (every later view, animated).
import { esc } from '../lib/format';
import { vt } from './tags';

export interface Pt { s: string; n: string; tn: string; a: string; img: string; tl?: string; pos: string; c: string; v: number; d: number | null; x: number | null }
export interface State { by: 'v' | 'up' | 'down' | 'x'; pos: string; conf: string; top: number }
export const DEFAULT = (teamMode: boolean): State => ({ by: 'v', pos: '', conf: '', top: teamMode ? 30 : 50 });

export const money = (n: number, d = 1) => {
  const a = Math.abs(n), sign = n < 0 ? '−' : '';
  return a >= 1e9 ? `${sign}$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${sign}$${(a / 1e6).toFixed(d)}M` : `${sign}$${Math.round(a / 1e3)}k`;
};

// What a bar measures under each sort, and the rows that qualify.
export function pick(all: Pt[], st: State): { rows: Pt[]; m: (p: Pt) => number; total: number } {
  const m = st.by === 'up' || st.by === 'down' ? (p: Pt) => Math.abs(p.d || 0) : st.by === 'x' ? (p: Pt) => p.x || 0 : (p: Pt) => p.v;
  let rows = all.filter((p) => (!st.pos || p.pos.includes(st.pos)) && (!st.conf || p.c === st.conf));
  if (st.by === 'up') rows = rows.filter((p) => (p.d || 0) > 0);
  if (st.by === 'down') rows = rows.filter((p) => (p.d || 0) < 0);
  if (st.by === 'x') rows = rows.filter((p) => (p.x || 0) > 0);
  rows = [...rows].sort((a, b) => m(b) - m(a) || a.n.localeCompare(b.n));
  const total = rows.length;
  return { rows: st.top ? rows.slice(0, st.top) : rows, m, total };
}

// A round axis: about four gridlines.
export function ticks(max: number): number[] {
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw)), f = raw / mag;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
  const out = [];
  for (let v = step; v <= max * 1.001; v += step) out.push(v);
  return out;
}

export const surname = (n: string) => { const w = n.replace(/ (Jr\.|Sr\.|II|III|IV)$/, '').split(' '); return w.length > 1 ? w.slice(1).join(' ') : n; };

// Bar markup. Density decides what fits: "xl" headshot + value + name, "l" headshot, "s" bar only.
export const density = (n: number, width: number) => (width / Math.max(n, 1) >= 54 ? 'xl' : width / Math.max(n, 1) >= 16 ? 'l' : 's');

export function bar(p: Pt, i: number, k: number, st: State, teamMode: boolean, dens: string): string {
  const val = st.by === 'up' ? '+' + money(p.d || 0) : st.by === 'down' ? money(p.d || 0) : st.by === 'x' ? money(p.x || 0) : money(p.v);
  const what = st.by === 'up' ? 'raise' : st.by === 'down' ? 'pay cut' : st.by === 'x' ? 'tax bill' : teamMode ? 'payroll' : 'salary';
  const href = `/${teamMode ? 'teams' : 'players'}/${p.s}/`;
  const img = dens !== 's' && p.img ? `<img src="${esc(p.img)}" alt="" width="40" height="40" loading="lazy" decoding="async"${teamMode ? ' class="logo-img"' : ''}>` : '';
  return `<li class="bar" data-s="${esc(p.s)}" style="--i:${i};--k:${k.toFixed(4)};--team:${esc(p.a)}"><a href="${href}" aria-label="#${i + 1} ${esc(p.n)}, ${esc(val)} ${what}"><span class="bt">${img}<span class="bv">${esc(val)}</span></span><span class="bn">${esc(teamMode ? p.n.split(' ').pop()! : surname(p.n))}</span></a></li>`;
}

export function summary(rows: Pt[], total: number, st: State, m: (p: Pt) => number, teamMode: boolean): string {
  if (!rows.length) return 'Nothing matches these filters.';
  const sum = rows.reduce((s, p) => s + m(p), 0);
  const noun = teamMode ? 'teams' : 'players';
  const what = st.by === 'up' ? 'in raises' : st.by === 'down' ? 'in pay cuts' : st.by === 'x' ? 'in tax bills' : 'combined';
  const shown = rows.length < total ? `Top ${rows.length} of ${total} ${noun}` : `All ${total} ${noun}`;
  return `${shown} · <b>${money(sum, 2)}${vt('C')}</b> ${what} · <b>${money(sum / rows.length)}${vt('C')}</b> average`;
}
