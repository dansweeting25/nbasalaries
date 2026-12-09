// Head-to-head comparison, shared by the static /compare/ page (its first pairing) and the browser (any pairing
// from the URL or the pickers). Rows come from the directory data (/data/players.json, /data/teams.json).
import { esc, parseMoney, short } from '../lib/format';
import { chip, headshot, teamLogo, type PlayerRow, type TeamRow } from './rows';

type Row = PlayerRow | TeamRow;
const det = (r: Row, k: string) => r.details?.find((d) => d.k === k)?.v || '';
const num = (s: string) => parseMoney(s.replace(/%$/, ''));
const pctNum = (s: string) => (s ? parseFloat(s) : null);

interface Line { k: string; a: string; b: string; na?: number | null; nb?: number | null; higher?: boolean; ca?: string; cb?: string }

function lines(a: Row, b: Row, teamMode: boolean): Line[] {
  if (teamMode) {
    const A = a as TeamRow, B = b as TeamRow;
    return [
      { k: 'Cap payroll 2026-27', a: '$' + A.payroll.toLocaleString('en-US'), b: '$' + B.payroll.toLocaleString('en-US'), na: A.payroll, nb: B.payroll, higher: true, ca: chip(A.changeChip), cb: chip(B.changeChip) },
      { k: 'Share of salary cap', a: A.cap, b: B.cap, na: pctNum(A.cap), nb: pctNum(B.cap), higher: true, ca: chip(A.capChip), cb: chip(B.capChip) },
      { k: 'Est. luxury-tax bill', a: A.tax || 'None', b: B.tax || 'None', na: num(A.tax || '') || 0, nb: num(B.tax || '') || 0, higher: true },
      { k: 'Dead cap', a: A.dead || 'None', b: B.dead || 'None', na: num(A.dead || '') || 0, nb: num(B.dead || '') || 0, higher: true },
      { k: 'Versus tax line', a: det(A, 'Versus Tax Line'), b: det(B, 'Versus Tax Line') },
      { k: 'Top salary', a: A.top ? `${A.top.name} · ${A.top.value}` : '', b: B.top ? `${B.top.name} · ${B.top.value}` : '' },
      { k: 'Division', a: `${A.conference} · ${A.division}`, b: `${B.conference} · ${B.division}` },
      { k: 'Arena', a: det(A, 'Arena'), b: det(B, 'Arena') },
    ];
  }
  const A = a as PlayerRow, B = b as PlayerRow;
  const money = (r: PlayerRow) => (r.salary != null ? '$' + r.salary.toLocaleString('en-US') : 'Not set');
  return [
    { k: 'Salary 2026-27', a: money(A), b: money(B), na: A.salary, nb: B.salary, higher: true, ca: chip(A.changeChip), cb: chip(B.changeChip) },
    { k: 'Share of salary cap', a: A.cap, b: B.cap, na: pctNum(A.cap), nb: pctNum(B.cap), higher: true, ca: chip(A.capChip), cb: chip(B.capChip) },
    { k: 'Career earnings', a: A.career, b: B.career, na: num(A.career || ''), nb: num(B.career || ''), higher: true },
    { k: 'Contract value', a: det(A, 'Contract Value'), b: det(B, 'Contract Value'), na: num(det(A, 'Contract Value')), nb: num(det(B, 'Contract Value')), higher: true },
    { k: 'Guaranteed', a: det(A, 'Guaranteed'), b: det(B, 'Guaranteed'), na: num(det(A, 'Guaranteed')), nb: num(det(B, 'Guaranteed')), higher: true },
    { k: 'Contract through', a: A.through + (A.option ? ` (${A.option})` : ''), b: B.through + (B.option ? ` (${B.option})` : '') },
    { k: 'Contract type', a: det(A, 'Contract Type'), b: det(B, 'Contract Type') },
    { k: 'Net worth', a: det(A, 'Net Worth'), b: det(B, 'Net Worth'), na: num(det(A, 'Net Worth')), nb: num(det(B, 'Net Worth')), higher: true },
    { k: 'Age', a: A.age, b: B.age },
    { k: 'Position', a: det(A, 'Position') || A.pos, b: det(B, 'Position') || B.pos },
    { k: 'Height', a: det(A, 'Height'), b: det(B, 'Height') },
  ];
}

function side(r: Row, teamMode: boolean, which: 'a' | 'b'): string {
  const img = teamMode ? teamLogo((r as TeamRow).nbaTeamId) : headshot((r as PlayerRow).nba);
  const sub = teamMode ? `${(r as TeamRow).conference} Conference` : `${esc((r as PlayerRow).posShort)} · ${esc((r as PlayerRow).teamName)}`;
  const logo = !teamMode && (r as PlayerRow).teamLogo ? `<img class="cmp-tm" src="${teamLogo((r as PlayerRow).teamLogo)}" alt="" width="28" height="28">` : '';
  return `<div class="cmp-who cmp-${which}" style="--team:${esc(r.accent || '#ff6a1f')}">`
    + `<span class="cmp-av${teamMode ? ' logo' : ''}"><img src="${img}" alt="" width="160" height="160">${logo}</span>`
    + `<a class="cmp-n" href="/${teamMode ? 'teams' : 'players'}/${esc(r.slug)}/">${esc(r.name)}</a><small>${sub}</small>`
    + `<button type="button" class="btn btn-ghost cmp-pick" data-pick="${which}">Change</button></div>`;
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
    return `<div class="cmp-row${win ? ' w-' + win : ''}"><span class="cmp-v a">${esc(l.a || '·')}${l.ca || ''}</span><span class="cmp-k">${esc(l.k)}</span><span class="cmp-v b">${esc(l.b || '·')}${l.cb || ''}</span>${bars}</div>`;
  }).join('');
  const va = teamMode ? (a as TeamRow).payroll : (a as PlayerRow).salary || 0;
  const vb = teamMode ? (b as TeamRow).payroll : (b as PlayerRow).salary || 0;
  const diff = va - vb, more = diff >= 0 ? a : b, less = diff >= 0 ? b : a;
  const pct = Math.min(va, vb) ? (Math.abs(diff) / Math.min(va, vb)) * 100 : 0;
  const what = teamMode ? 'payroll' : 'salary';
  const line = diff === 0 ? `${esc(a.name)} and ${esc(b.name)} have the same 2026-27 ${what}.`
    : `${esc(more.name)}’s 2026-27 ${what} is <b>${short(Math.abs(diff))}</b> higher than ${esc(less.name)}’s${pct ? ` (${pct.toFixed(1)}% more)` : ''}.`;
  return `<div class="cmp-head">${side(a, teamMode, 'a')}<span class="cmp-vs" aria-hidden="true">VS</span>${side(b, teamMode, 'b')}</div>`
    + `<p class="cmp-line">${line}</p><div class="cmp-rows">${rows}</div>`;
}
