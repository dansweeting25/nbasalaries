// Player and team pages: scroll-spy sub navigation, chart drawing and tooltips, carousels, tabs, donuts,
// the salary calculator, payroll history bars and contract-grid popovers. Each part checks its element exists.
import { vt } from '../render/tags';
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const chip = (c: { text: string; dir: string } | null) => (c ? `<span class="chg ${c.dir}">${esc(c.text)}</span>` : '');
// A figure and its tag stay together on one line.
const tagged = (v: string, k: 'V' | 'R' | 'E') => (/\d/.test(v) ? `<span class="nobr">${esc(v)}${vt(k)}</span>` : esc(v));

// ---------- When things come into view ----------
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    e.target.classList.add('in');
    e.target.classList.remove('pre');
    seen.unobserve(e.target);
  }
}, { rootMargin: '0px 0px -15% 0px' });
$$('[data-chart], [data-ring], [data-in], [data-worth]').forEach((el) => seen.observe(el));

// ---------- Sub navigation scroll spy ----------
const links = $$<HTMLAnchorElement>('.subnav a');
if (links.length) {
  const map = new Map(links.map((a) => [a.hash.slice(1), a]));
  const bar = document.querySelector<HTMLElement>('.subnav-in');
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => a.classList.toggle('on', a.hash === '#' + e.target.id));
      const a = map.get(e.target.id);
      if (a && bar) bar.scrollTo({ left: a.offsetLeft - bar.clientWidth / 2 + a.clientWidth / 2, behavior: 'smooth' });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  map.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
}

// ---------- Salary chart: tooltip (a readout under the chart on phones), then a guided pan on first view ----------
const phone = matchMedia('(max-width: 700px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
$$('[data-chart]').forEach((fig) => {
  const tip = fig.querySelector<HTMLElement>('.tip')!;
  const scroller = fig.querySelector<HTMLElement>('.chart-scroll');
  const pts = $$<SVGCircleElement>('.pt', fig);
  let pinned: SVGCircleElement | null = null;
  const show = (pt: SVGCircleElement) => {
    const d = JSON.parse(pt.dataset.tip || '{}');
    pts.forEach((x) => x.classList.toggle('on', x === pt));
    tip.innerHTML = `${d.f ? `<span class="fut">${esc(d.f)}</span>` : ''}<b>${esc(d.s)}</b>`
      + `<span class="tt">${d.l ? `<img src="/img/t/${d.l}.svg" alt="" width="22" height="22">` : ''}${esc(d.t)}</span>`
      + `<dl><dt>Salary</dt><dd>${tagged(d.v, 'R')} ${chip(d.ds)}</dd><dt>% of cap</dt><dd>${esc(d.c)} ${chip(d.dc)}</dd>${/\d/.test(d.p || '') ? `<dt>% of payroll</dt><dd>${esc(d.p)}</dd>` : ''}</dl>`
      + (d.d ? `<small>Drafted ${esc(d.d)}</small>` : d.pv ? `<small>Change vs ${esc(d.pv)}</small>` : '');
    if (!phone.matches) {
      const fr = fig.getBoundingClientRect(), r = pt.getBoundingClientRect();
      const cx = r.left + r.width / 2 - fr.left;
      tip.style.left = Math.max(125, Math.min(fr.width - 125, cx)) + 'px';
      tip.style.top = r.top - fr.top + 'px';
    }
    tip.classList.add('on');
  };
  // Hovering a point shows its season; moving off shows nothing again, unless a point was tapped (pinned).
  const hide = () => {
    if (phone.matches) return;
    if (pinned) { show(pinned); return; }
    tip.classList.remove('on');
    pts.forEach((x) => x.classList.remove('on'));
  };
  // Each point has a wider invisible ring for the pointer (.pt-hit), so it is easy to land on without a column.
  $$<SVGCircleElement>('.pt-hit', fig).forEach((h) => {
    const pt = pts[Number(h.dataset.i)];
    if (!pt) return;
    h.addEventListener('pointerenter', () => show(pt));
    h.addEventListener('pointerleave', hide);
    h.addEventListener('click', () => { pinned = pinned === pt ? null : pt; show(pt); });
  });
  pts.forEach((pt) => {
    pt.addEventListener('pointerenter', () => show(pt));
    pt.addEventListener('pointerleave', hide);
    pt.addEventListener('focus', () => show(pt));
    pt.addEventListener('click', () => { pinned = pinned === pt ? null : pt; show(pt); });
    pt.addEventListener('blur', hide);
  });
  fig.querySelector('svg')?.addEventListener('pointerleave', hide);
  // Empty chart space shows nothing: moving over it closes the opening hint.
  fig.querySelector('svg')?.addEventListener('pointermove', (e) => { if (!(e.target as Element).closest?.('.pt, .pt-hit')) hide(); });
  document.addEventListener('click', (e) => { const t = e.target as Element; if (pinned && !t.closest?.('.pt, .pt-hit')) { pinned = null; hide(); } });
  // After the line draws: pan across to the latest season (so it is clear the chart scrolls), then open its details.
  const cur = pts[Number(fig.dataset.cur)] || pts.at(-1);
  const intro = () => {
    if (!cur) return;
    // Open the latest season once, as a hint; on phones the readout under the chart stays.
    const end = () => { if (phone.matches) pinned = cur; show(cur); };
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 4 || calm) {
      if (scroller) scroller.scrollLeft = scroller.scrollWidth;
      return end();
    }
    const to = scroller.scrollWidth - scroller.clientWidth, t0 = performance.now(), dur = 1000;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      scroller.scrollLeft = to * e;
      if (k < 1) requestAnimationFrame(step); else end();
    };
    requestAnimationFrame(step);
  };
  const once = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    once.disconnect();
    setTimeout(intro, calm ? 0 : 950);
  }, { rootMargin: '0px 0px -25% 0px' });
  once.observe(fig);
});

// ---------- Carousels: arrows at the ends, page dots that follow the scroll ----------
$$('.carousel').forEach((c) => {
  const track = c.querySelector<HTMLElement>('.car-track')!;
  const dots = c.querySelector<HTMLElement>('.car-dots');
  const [back, fwd] = $$<HTMLButtonElement>('[data-car]', c);
  // Stops: where the rail can rest, a whole screen of cards apart (one card on a phone), the last one being the
  // end of the rail. Each stop has a dot, and the arrows and dots move between the same stops.
  const cards = () => Array.from(track.children) as HTMLElement[];
  const end = () => Math.max(0, track.scrollWidth - track.clientWidth);
  const stops = () => {
    const cs = cards(), m = end();
    if (cs.length < 2 || m < 4) return [0];
    const step = cs[1].offsetLeft - cs[0].offsetLeft;
    const gap = step - cs[0].offsetWidth;
    const view = track.clientWidth - parseFloat(getComputedStyle(track).paddingLeft) - parseFloat(getComputedStyle(track).paddingRight);
    const per = Math.max(1, Math.floor((view + gap) / step));
    const out: number[] = [];
    for (let i = 0; i < cs.length; i += per) {
      const x = Math.min(m, cs[i].offsetLeft - cs[0].offsetLeft);
      if (!out.length || x - out[out.length - 1] > 4) out.push(x);
      if (x >= m) break;
    }
    if (m - out[out.length - 1] > 4) out.push(m);
    return out;
  };
  const near = (s: number[]) => s.reduce((k, x, i) => (Math.abs(x - track.scrollLeft) < Math.abs(s[k] - track.scrollLeft) ? i : k), 0);
  const draw = () => {
    if (!dots) return;
    const s = stops(), n = s.length;
    if (dots.childElementCount !== n + 1) {
      dots.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" tabindex="-1" data-p="${i}"></button>`).join('') + '<span></span>';
    }
    const k = near(s);
    $$<HTMLButtonElement>('button', dots).forEach((b, i) => b.setAttribute('aria-current', String(i === k)));
    dots.querySelector('span')!.textContent = `${k + 1} / ${n}`;
    dots.hidden = n < 2;
  };
  const edges = () => {
    if (back) back.disabled = track.scrollLeft < 4;
    if (fwd) fwd.disabled = track.scrollLeft > end() - 4;
    draw();
  };
  const go = (k: number) => {
    const s = stops();
    track.scrollTo({ left: s[Math.max(0, Math.min(s.length - 1, k))], behavior: 'smooth' });
  };
  [back, fwd].forEach((b) => b?.addEventListener('click', () => go(near(stops()) + Number(b.dataset.car))));
  dots?.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-p]');
    if (b) go(Number(b.dataset.p));
  });
  let raf = 0;
  track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(edges); }, { passive: true });
  addEventListener('resize', edges);
  const cur = track.querySelector<HTMLElement>('.is-current');
  const first = cards()[0];
  if (cur && first) track.scrollLeft = Math.max(0, cur.offsetLeft - first.offsetLeft);
  edges();
});

// ---------- Tabs ----------
$$('[data-tabs]').forEach((box) => {
  const tabs = $$<HTMLButtonElement>('[role="tab"]', box);
  const select = (t: HTMLButtonElement) => {
    tabs.forEach((x) => {
      const on = x === t;
      x.setAttribute('aria-selected', String(on));
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls') || '')?.classList.toggle('on', on);
    });
    box.dispatchEvent(new CustomEvent('tab', { detail: tabs.indexOf(t) }));
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!k) return;
      const n = tabs[(i + k + tabs.length) % tabs.length];
      n.focus();
      select(n);
    });
  });
});

// ---------- "How long would it take him to earn your salary?" with presets and a race bar ----------
$$<HTMLFormElement>('[data-calc]').forEach((f) => {
  const input = f.querySelector('input')!;
  const r1 = f.querySelector<HTMLElement>('[data-r1]'), r2 = f.querySelector<HTMLElement>('[data-r2]');
  const ra = f.querySelector<HTMLElement>('[data-race-a]'), rb = f.querySelector<HTMLElement>('[data-race-b]');
  const presets = $$<HTMLButtonElement>('[data-v]', f);
  const annual = Number(f.dataset.annual);
  const perSec = annual / (365 * 86400);
  const dur = (s: number) =>
    s < 60 ? `${s.toFixed(s < 10 ? 1 : 0)} seconds` : s < 3600 ? `${(s / 60).toFixed(1)} minutes` : s < 86400 ? `${(s / 3600).toFixed(1)} hours` : `${(s / 86400).toFixed(1)} days`;
  const yrs = (y: number) => `${y >= 10 ? Math.round(y).toLocaleString('en-US') : y.toFixed(1)} ${y === 1 ? 'year' : 'years'}`;
  const run = (v: number) => {
    if (!v) return;
    if (r1) r1.textContent = dur(v / perSec);
    if (r2) r2.textContent = yrs(annual / v);
    // The race: his time to earn your year, as a share of your year (log scale so it stays visible).
    const share = Math.min(1, v / annual);
    if (ra) ra.style.setProperty('--f', String(Math.max(0.015, 1 + Math.log10(share) / 6)));
    if (rb) rb.style.setProperty('--f', '1');
    presets.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === v)));
  };
  input.addEventListener('input', () => {
    const v = Number(input.value.replace(/[^\d.]/g, ''));
    if (!v) return;
    input.value = Math.round(v).toLocaleString('en-US');
    run(v);
  });
  presets.forEach((b) => b.addEventListener('click', () => { input.value = Number(b.dataset.v).toLocaleString('en-US'); run(Number(b.dataset.v)); }));
  run(Number(input.value.replace(/[^\d.]/g, '')));
});

// ---------- Team payroll history: bars, details and the "% of cap" tab ----------
$$('[data-hist]').forEach((h) => {
  const bars = $$<HTMLButtonElement>('.hbar', h);
  const tip = h.querySelector<HTMLElement>('.hist-tip')!;
  const box = h.closest('[data-tabs]');
  const pick = (b: HTMLButtonElement) => {
    bars.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    tip.innerHTML = b.dataset.tip || '';
  };
  box?.addEventListener('tab', (e) => {
    const pct = (e as CustomEvent).detail === 1;
    bars.forEach((b) => {
      b.style.setProperty('--h', (pct ? b.dataset.hp : b.dataset.hd) + '%');
      b.querySelector('.hbar-col span')!.textContent = (pct ? b.dataset.pct : b.dataset.usd) || '';
      const tk = b.querySelector<HTMLElement>('.tick');
      if (tk) { const v = (pct ? tk.dataset.tp : tk.dataset.td) + '%'; tk.style.setProperty('--t', v); b.style.setProperty('--t', v); }
    });
  });
  bars.forEach((b) => ['click', 'pointerenter', 'focus'].forEach((ev) => b.addEventListener(ev, () => pick(b))));
});

// ---------- Contract grid popovers ----------
let openCell: HTMLElement | null = null;
const closeCell = () => {
  if (!openCell) return;
  openCell.querySelector('.pop')?.setAttribute('hidden', '');
  openCell.querySelector('button')?.setAttribute('aria-expanded', 'false');
  openCell = null;
};
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('.cell > button');
  const cell = b?.parentElement as HTMLElement | undefined;
  if (openCell && openCell !== cell) closeCell();
  if (!b || !cell) return;
  const pop = cell.querySelector<HTMLElement>('.pop');
  if (!pop) return;
  if (openCell === cell) { closeCell(); return; }
  pop.hidden = false;
  b.setAttribute('aria-expanded', 'true');
  openCell = cell;
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCell(); });

// ---------- Division: the list and the map point at each other ----------
const divMap = document.getElementById('div-map');
if (divMap) {
  const rows = $$<HTMLLIElement>('.div-list li');
  const pin = (slug: string) => divMap.querySelector<HTMLElement>(`.tm-pin[data-s="${slug}"]`);
  const slugOf = (li: HTMLLIElement) => li.querySelector('a')?.getAttribute('href')?.split('/')[2] || '';
  const mark = (slug: string, on: boolean) => {
    pin(slug)?.classList.toggle('hl', on);
    rows.forEach((li) => li.classList.toggle('hl', on && slugOf(li) === slug));
  };
  rows.forEach((li) => {
    const s = slugOf(li);
    li.addEventListener('pointerenter', () => mark(s, true));
    li.addEventListener('pointerleave', () => mark(s, false));
    li.addEventListener('focusin', () => mark(s, true));
    li.addEventListener('focusout', () => mark(s, false));
    const p = pin(s);
    p?.addEventListener('pointerenter', () => mark(s, true));
    p?.addEventListener('pointerleave', () => mark(s, false));
  });
}
