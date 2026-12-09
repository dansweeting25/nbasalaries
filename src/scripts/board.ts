// Teams hero leaderboard (src/components/TeamBoard.astro). Rows are keyed by team, so a re-rank moves each row to its
// new place (transform only) instead of redrawing the list; hover or tap a row to put that team in the card.
import { vt } from '../render/tags';
type T = { s: string; n: string; i: string; a: string; p: number; d: number; x: number; cap: string; c: { text: string; dir: string } | null; r: number; top: { name: string; value: string } | null };
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const short = (n: number) => { const a = Math.abs(n); return a >= 1e9 ? `$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : `$${Math.round(a / 1e3)}k`; };
const SHOW = 6;

document.querySelectorAll<HTMLElement>('[data-board]').forEach((root) => {
  const all = JSON.parse(root.querySelector('[data-tb-data]')!.textContent || '[]') as T[];
  const ol = root.querySelector<HTMLOListElement>('.tb-list')!;
  const card = root.querySelector<HTMLAnchorElement>('[data-tb-card]')!;
  let by = 'p';
  const views: Record<string, { rows: () => T[]; m: (t: T) => number; v: (t: T) => string }> = {
    p: { rows: () => [...all].sort((a, b) => b.p - a.p), m: (t) => t.p, v: (t) => short(t.p) },
    up: { rows: () => all.filter((t) => t.d > 0).sort((a, b) => b.d - a.d), m: (t) => t.d, v: (t) => `+${short(t.d)}` },
    down: { rows: () => all.filter((t) => t.d < 0).sort((a, b) => a.d - b.d), m: (t) => -t.d, v: (t) => `−${short(t.d)}` },
    x: { rows: () => all.filter((t) => t.x > 0).sort((a, b) => b.x - a.x), m: (t) => t.x, v: (t) => short(t.x) },
  };
  const fill = (t: T) => {
    card.href = `/teams/${t.s}/`;
    card.style.setProperty('--team', t.a);
    root.style.setProperty('--team', t.a);
    card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap');
    const sub = by === 'x' ? `Tax bill ${short(t.x)}${vt('E')}` : `#${t.r}${vt('C')} payroll · ${esc(t.cap)}${vt('C')} of cap`;
    card.innerHTML = `<img src="/img/t/${t.i}.svg" alt="" width="64" height="64"><span class="tb-who"><small>${sub}</small><b>${esc(t.n)}</b><span class="tb-top">${t.top ? `Top salary: ${esc(t.top.name)}, ${esc(t.top.value)}${vt('R')}` : ''}</span></span>`
      + `<span class="tb-pay"><b>${short(t.p)}${vt('C')}</b>${t.c ? `<span class="chg ${t.c.dir}">${esc(t.c.text)}${vt('C')}</span>` : ''}</span>`;
    ol.querySelectorAll('li').forEach((li) => li.classList.toggle('on', li.dataset.s === t.s));
  };
  const show = (k: string) => {
    by = k;
    const V = views[k], rows = V.rows().slice(0, SHOW), max = Math.max(...rows.map(V.m), 1);
    root.querySelectorAll<HTMLButtonElement>('[data-tb]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tb === k)));
    const keep = new Set(rows.map((t) => t.s));
    ol.querySelectorAll<HTMLLIElement>('li').forEach((li) => { if (!keep.has(li.dataset.s!)) { li.classList.add('out'); setTimeout(() => li.remove(), 450); } });
    rows.forEach((t, r) => {
      let li = ol.querySelector<HTMLLIElement>(`li[data-s="${t.s}"]:not(.out)`);
      if (!li) {
        li = document.createElement('li');
        li.dataset.s = t.s;
        li.className = 'in';
        li.innerHTML = `<a href="/teams/${t.s}/"><span class="tb-rk"></span><img src="/img/t/${t.i}.svg" alt="" width="30" height="30"><span class="tb-nm">${esc(t.n)}</span><span class="tb-bar"><i></i></span><span class="tb-v"></span></a>`;
        li.style.setProperty('--team', t.a);
        li.style.setProperty('--r', String(r));
        li.style.setProperty('--w', '0%');
        ol.append(li);
        requestAnimationFrame(() => requestAnimationFrame(() => li!.classList.remove('in')));
      }
      li.style.setProperty('--r', String(r));
      li.querySelector('.tb-rk')!.textContent = String(r + 1);
      li.querySelector('.tb-v')!.innerHTML = V.v(t) + vt(k === 'x' ? 'E' : 'C');
      const w = `${((V.m(t) / max) * 100).toFixed(1)}%`;
      requestAnimationFrame(() => li!.style.setProperty('--w', w));
    });
    if (rows[0]) fill(rows[0]);
  };
  root.querySelectorAll<HTMLButtonElement>('[data-tb]').forEach((b) => b.addEventListener('click', () => show(b.dataset.tb!)));
  const pick = (e: Event) => {
    const li = (e.target as Element).closest?.('li[data-s]') as HTMLElement | null;
    const t = li && all.find((x) => x.s === li.dataset.s);
    if (t && !li!.classList.contains('on')) fill(t);
  };
  ol.addEventListener('pointerover', (e) => { if ((e as PointerEvent).pointerType === 'mouse') pick(e); });
  ol.addEventListener('focusin', pick);
  // Touch: the first tap puts the team in the card, the second opens it.
  ol.addEventListener('click', (e) => {
    const li = (e.target as Element).closest('li[data-s]') as HTMLElement | null;
    if (li && !li.classList.contains('on')) { e.preventDefault(); pick(e); }
  });
});
