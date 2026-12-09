// Salary explorer: chips and "Show" re-pick the bars; bars are keyed by slug, so they glide to their new rank and
// height instead of being redrawn. Hover (mouse) shows a floating card; on touch a tap opens a readout under the
// chart and a second tap follows the link. Everything moves with transforms only (no layout shift).
import { pick, ticks, bar, summary, money, density, DEFAULT, type Pt, type State } from '../render/chart';
import { vt } from '../render/tags';

const sky = document.getElementById('skyline');
if (sky) {
  const teamMode = sky.dataset.mode === 'teams';
  const plot = sky.querySelector<HTMLElement>('.sky-plot')!;
  const area = sky.querySelector<HTMLElement>('.sky-area')!;
  const ol = sky.querySelector<HTMLOListElement>('.sky-bars')!;
  const grid = sky.querySelector<HTMLElement>('.sky-grid')!;
  const refsEl = sky.querySelector<HTMLElement>('.sky-refs')!;
  const sum = sky.querySelector<HTMLElement>('.sky-sum')!;
  const tip = sky.querySelector<HTMLElement>('.sky-tip')!;
  const read = sky.querySelector<HTMLElement>('.sky-read')!;
  const topSel = sky.querySelector<HTMLSelectElement>('.sky-top select')!;
  const meta = JSON.parse(document.getElementById('sky-data')?.textContent || '{"refs":[]}') as { refs: { v: number; l: string }[] };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const st: State = DEFAULT(teamMode);
  let all: Pt[] | null = null;
  let req: Promise<void> | null = null;
  let cur: Pt[] = [];
  let sel = '';
  const load = () => (req ||= fetch('/data/chart.json').then((r) => r.json()).then((d) => { all = teamMode ? d.teams : d.players; }));

  const tmpl = document.createElement('template');
  const make = (html: string) => { tmpl.innerHTML = html; return tmpl.content.firstElementChild as HTMLElement; };

  // Reference labels sit at the right edge; where two would overlap, push the upper one up.
  function placeRefs() {
    const h = area.clientHeight;
    const spans = [...refsEl.querySelectorAll<HTMLElement>('span:not([hidden])')];
    const ys = spans.map((s) => ({ s, y: (1 - Number(s.style.getPropertyValue('--k'))) * h })).sort((a, b) => b.y - a.y);
    let last = Infinity;
    for (const o of ys) { const y = Math.min(o.y, last - 16); o.s.style.setProperty('--dy', `${(y - o.y).toFixed(1)}px`); last = y; }
  }

  function draw(first = false) {
    if (!all) return;
    const { rows, m, total } = pick(all, st);
    cur = rows;
    sum.innerHTML = summary(rows, total, st, m, teamMode);
    const salaryView = st.by === 'v';
    const maxV = Math.max(rows.length ? m(rows[0]) : 1, teamMode && salaryView ? meta.refs[0].v : 0);
    const tk = ticks(maxV);
    const top = Math.ceil(maxV / tk[0]) * tk[0];
    const dens = density(rows.length, area.clientWidth);
    plot.dataset.d = dens;

    // Gridlines, keyed by value so the axis visibly rescales.
    const old = new Map([...grid.children].map((e) => [(e as HTMLElement).dataset.v!, e as HTMLElement]));
    for (const v of tk) {
      let e = old.get(String(v));
      if (e) old.delete(String(v));
      else { e = make(`<span data-v="${v}" class="new">${money(v, 0)}</span>`); e.style.setProperty('--k', '0'); grid.append(e); }
      const el = e;
      requestAnimationFrame(() => { el.classList.remove('new'); el.style.setProperty('--k', (v / top).toFixed(4)); });
    }
    old.forEach((e) => { e.classList.add('gone'); e.style.setProperty('--k', '1.2'); setTimeout(() => e.remove(), 500); });

    // Reference lines only make sense against salary itself.
    refsEl.querySelectorAll<HTMLElement>('span').forEach((s, i) => {
      const v = meta.refs[i]?.v || 0;
      s.hidden = !salaryView || v > top;
      s.style.setProperty('--k', (v / top).toFixed(4));
    });
    placeRefs();

    // Bars: update the ones that stay, grow the new ones, sink the ones that leave.
    const have = new Map([...ol.children].map((e) => [(e as HTMLElement).dataset.s!, e as HTMLElement]));
    const fresh: HTMLElement[] = [];
    rows.forEach((p, i) => {
      const next = make(bar(p, i, m(p) / top, st, teamMode, dens));
      const e = have.get(p.s);
      if (e && !e.classList.contains('out')) {
        have.delete(p.s);
        e.setAttribute('style', next.getAttribute('style')!);
        const a = e.firstElementChild!, na = next.firstElementChild!;
        if (a.innerHTML !== na.innerHTML) a.innerHTML = na.innerHTML;
        a.setAttribute('aria-label', na.getAttribute('aria-label')!);
      } else {
        next.style.setProperty('--k0', next.style.getPropertyValue('--k'));
        next.style.setProperty('--k', '0');
        next.classList.add('in');
        ol.append(next);
        fresh.push(next);
      }
    });
    have.forEach((e) => { e.classList.add('out'); e.style.setProperty('--k', '0'); setTimeout(() => e.remove(), 600); });
    ol.style.setProperty('--n', String(Math.max(rows.length, 1)));
    requestAnimationFrame(() => requestAnimationFrame(() => fresh.forEach((e) => { e.style.setProperty('--k', e.style.getPropertyValue('--k0')); e.classList.remove('in'); })));
    // Once things settle, put the DOM back in rank order so tabbing follows the chart.
    setTimeout(() => { if (cur === rows) rows.forEach((p) => { const e = ol.querySelector<HTMLElement>(`[data-s="${CSS.escape(p.s)}"]:not(.out)`); if (e) ol.append(e); }); }, first || reduce ? 0 : 750);
    hideTip();
    if (!fine) showRead(rows[0], 0);
  }

  // ---------- Readout ----------
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  const card = (p: Pt, i: number) => {
    const ch = p.d ? `<span class="chg ${p.d > 0 ? 'up' : 'down'}">${p.d > 0 ? '+' : ''}${money(p.d, 2)}<span class="sr"> vs 2025-26</span>${vt('C')}</span>` : '';
    const what = st.by === 'x' ? `Tax bill ${money(p.x || 0, 2)}${vt('E')}` : `$${p.v.toLocaleString('en-US')}${vt(teamMode ? 'C' : 'R')}`;
    const av = teamMode
      ? `<span class="sk-av logo"><img src="${esc(p.img)}" alt="" width="44" height="44"></span>`
      : `<span class="sk-av"><img src="${esc(p.img || '/img/player.svg')}" alt="" width="44" height="44">${p.tl ? `<img class="sk-tl" src="${esc(p.tl)}" alt="" width="20" height="20">` : ''}</span>`;
    return `${av}<span class="sk-t"><b>#${i + 1}${vt('C')} ${esc(p.n)}</b><small>${esc(p.tn)}</small></span><span class="sk-v"><b>${what}</b>${ch}</span>`;
  };
  function hideTip() { tip.classList.remove('on'); ol.querySelector('.bar.on')?.classList.remove('on'); }
  function showRead(p: Pt | undefined, i: number) {
    if (!p) { read.hidden = true; return; }
    read.hidden = false;
    read.innerHTML = `<a class="sk-card" href="/${teamMode ? 'teams' : 'players'}/${p.s}/" style="--team:${esc(p.a || '#ff6a1f')}">${card(p, i)}<span class="sk-go" aria-hidden="true">→</span></a>`;
    ol.querySelector('.bar.on')?.classList.remove('on');
    ol.querySelector(`[data-s="${CSS.escape(p.s)}"]`)?.classList.add('on');
    sel = p.s;
  }
  const at = (e: Event) => {
    const li = (e.target as Element).closest?.('.bar:not(.out)') as HTMLElement | null;
    if (!li) return null;
    const i = cur.findIndex((p) => p.s === li.dataset.s);
    return i < 0 ? null : { li, i, p: cur[i] };
  };
  if (fine) {
    ol.addEventListener('pointerover', (e) => {
      const h = at(e);
      if (!h) return;
      ol.querySelector('.bar.on')?.classList.remove('on');
      h.li.classList.add('on');
      tip.innerHTML = card(h.p, h.i);
      tip.style.setProperty('--team', h.p.a || '#ff6a1f');
      // Beside the bar, at its top: to the right in the left part of the chart, to the left otherwise.
      const r = sky.getBoundingClientRect(), a = area.getBoundingClientRect(), b = h.li.getBoundingClientRect();
      const k = Number(h.li.style.getPropertyValue('--k')) || 0;
      const left = b.left + b.width / 2 < a.left + a.width * .6;
      tip.classList.toggle('l', !left);
      tip.style.left = `${(left ? b.right + 10 : b.left - 10) - r.left}px`;
      tip.style.top = `${Math.min(a.bottom - r.top - 70, Math.max(a.top - r.top, a.top - r.top + (1 - k) * a.height - 20))}px`;
      tip.classList.add('on');
    });
    ol.addEventListener('pointerleave', hideTip);
  } else {
    // First tap reads, second tap (on the same bar) opens.
    ol.addEventListener('click', (e) => {
      const h = at(e);
      if (!h || sel === h.p.s) return;
      e.preventDefault();
      showRead(h.p, h.i);
    });
  }

  // ---------- Controls ----------
  sky.querySelector('.sky-ctl')!.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest('button.chip') as HTMLButtonElement | null;
    if (!b) return;
    const key = b.dataset.by !== undefined ? 'by' : b.dataset.pos !== undefined ? 'pos' : 'conf';
    (st as any)[key] = b.dataset[key];
    b.parentElement!.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    await load();
    draw();
  });
  topSel.addEventListener('change', async () => { st.top = Number(topSel.value); await load(); draw(); });
  ['pointerenter', 'focusin', 'touchstart'].forEach((ev) => sky.addEventListener(ev, () => load(), { once: true, passive: true }));

  // Grow in on first sight; rework density and labels when the width changes.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => {
      if (!en.some((x) => x.isIntersecting)) return;
      io.disconnect();
      plot.classList.add('seen');
      load().then(() => { if (!fine) showRead(cur[0] || (all ? pick(all, st).rows[0] : undefined), 0); });
    }, { rootMargin: '0px 0px -15% 0px' });
    io.observe(plot);
  } else plot.classList.add('seen');
  let w = area.clientWidth;
  new ResizeObserver(() => {
    if (Math.abs(area.clientWidth - w) < 2) return;
    w = area.clientWidth;
    if (all) draw(true); else { plot.dataset.d = density(ol.children.length, w); placeRefs(); }
  }).observe(area);
  plot.dataset.d = density(ol.children.length, area.clientWidth);
  placeRefs();
  cur = []; // filled once the data arrives
  load().then(() => { if (all) cur = pick(all, st).rows; });
}
