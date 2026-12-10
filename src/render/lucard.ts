// The lineup card (src/components/Lineup.astro): the player selected on the court and their pay. On a player page it
// also sets that pay against the page's player, as two bars and the difference. Shared by the static page and the
// browser (src/scripts/lineup.ts), so the two can never drift apart.
import { esc } from '../lib/format';
import { vt } from './tags';

export type LuCardP = {
  s: string; n: string; l: string; pn: string; a: string | number; i: string | number; t: string; ti: string | number;
  ac: string; v: number; vs: string; c: { text: string; dir: string } | null; cap: string; r: number | null;
};

const money = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}k`);
const pay = (vs: string) => `<b>${esc(vs)}</b>${/\$/.test(vs) ? vt('R') : ''}`;

function bars(x: LuCardP, me: LuCardP): string {
  const top = Math.max(x.v, me.v);
  const d = x.v - me.v;
  const row = (p: LuCardP, cls: string) =>
    `<span class="lu-c-bar${cls}" style="--team:${p.ac};--w:${((p.v / top) * 100).toFixed(1)}%"><span class="lu-c-bn">${esc(p.l)}</span><span class="lu-c-bt"><i></i></span><span class="lu-c-bv">${pay(p.vs)}</span></span>`;
  const diff = d === 0
    ? `The same pay as ${esc(me.l)}`
    : `<span class="chg ${d > 0 ? 'up' : 'down'}">${money(Math.abs(d))}</span> ${d > 0 ? 'more' : 'less'} than ${esc(me.l)}`;
  return `<span class="lu-c-cmp">${row(x, '')}${row(me, ' me')}<span class="lu-c-diff">${diff}</span></span>`;
}

export function luCard(x: LuCardP, me: LuCardP | null = null, lazy = false): string {
  const who = [x.t, x.pn, x.a && `Age ${x.a}`].filter(Boolean).map((m) => `<span>${esc(String(m))}</span>`).join('');
  const rank = [x.r ? `#${x.r} in the NBA` : '', x.cap ? `${esc(x.cap)} of cap` : ''].filter(Boolean).join(' · ');
  let out = `<span class="lu-c-av"><img src="${x.i ? `/img/p/${x.i}-360.avif` : '/img/player.svg'}" alt="" width="360" height="263"${lazy ? ' loading="lazy"' : ''} decoding="async"></span>`
    + `<span class="lu-c-who"><small>${x.ti ? `<img src="/img/t/${x.ti}.svg" alt="" width="18" height="18">` : ''}${who}</small><b>${esc(x.n)}</b></span>`
    + `<span class="lu-c-pay">${pay(x.vs)}${x.c ? `<span class="chg ${x.c.dir}">${esc(x.c.text)}</span>` : ''}</span>`
    + `<span class="lu-c-rk">${rank}</span>`;
  if (me) {
    out += x.s === me.s || !me.v || !x.v
      ? `<span class="lu-c-cmp lu-c-hint">Pick a player on the court to compare their pay with ${esc(me.l)}’s</span>`
      : bars(x, me);
  }
  return out;
}
