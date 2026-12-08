// Player and team pages: scroll-spy sub navigation, chart drawing and tooltips, carousels, tabs, donuts,
// the salary calculator, payroll history bars and contract-grid popovers. Each part checks its element exists.
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const chip = (c: { text: string; dir: string } | null) => (c ? `<span class="chg ${c.dir}">${esc(c.text)}</span>` : '');

// ---------- When things come into view ----------
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    e.target.classList.add('in');
    e.target.classList.remove('pre');
    seen.unobserve(e.target);
  }
}, { rootMargin: '0px 0px -15% 0px' });
$$('[data-chart], [data-ring]').forEach((el) => seen.observe(el));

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

// ---------- Salary chart tooltip ----------
$$('[data-chart]').forEach((fig) => {
  const tip = fig.querySelector<HTMLElement>('.tip')!;
  const show = (pt: SVGCircleElement) => {
    const d = JSON.parse(pt.dataset.tip || '{}');
    $$('.pt.on', fig).forEach((x) => x.classList.toggle('on', x === pt));
    pt.classList.add('on');
    tip.innerHTML = `${d.f ? `<span class="fut">${esc(d.f)}</span>` : ''}<b>${esc(d.s)}</b>`
      + `<span class="tt">${d.l ? `<img src="/img/t/${d.l}.svg" alt="" width="22" height="22">` : ''}${esc(d.t)}</span>`
      + `<dl><dt>Salary</dt><dd>${esc(d.v)} ${chip(d.ds)}</dd><dt>% of cap</dt><dd>${esc(d.c)} ${chip(d.dc)}</dd><dt>% of payroll</dt><dd>${esc(d.p)}</dd></dl>`
      + (d.d ? `<small>Drafted ${esc(d.d)}</small>` : d.pv ? `<small>Change vs ${esc(d.pv)}</small>` : '');
    const fr = fig.getBoundingClientRect(), r = pt.getBoundingClientRect();
    tip.style.left = Math.max(125, Math.min(fr.width - 125, r.left + r.width / 2 - fr.left)) + 'px';
    tip.style.top = r.top - fr.top + 'px';
    tip.classList.add('on');
  };
  const hide = () => {
    tip.classList.remove('on');
    $$('.pt.on', fig).forEach((x) => x.classList.toggle('on', false));
  };
  $$<SVGCircleElement>('.pt', fig).forEach((pt) => {
    pt.addEventListener('pointerenter', () => show(pt));
    pt.addEventListener('focus', () => show(pt));
    pt.addEventListener('click', () => show(pt));
    pt.addEventListener('blur', hide);
  });
  fig.querySelector('svg')?.addEventListener('pointerleave', hide);
});

// ---------- Carousels ----------
$$('.carousel').forEach((c) => {
  const track = c.querySelector<HTMLElement>('.car-track')!;
  $$<HTMLButtonElement>('[data-car]', c).forEach((b) => b.addEventListener('click', () => {
    track.scrollBy({ left: Number(b.dataset.car) * track.clientWidth * 0.85, behavior: 'smooth' });
  }));
  const cur = track.querySelector<HTMLElement>('.is-current');
  if (cur) track.scrollLeft = Math.max(0, cur.offsetLeft - track.offsetLeft - 8);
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

// ---------- "How long would it take him to earn your salary?" ----------
$$<HTMLFormElement>('[data-calc]').forEach((f) => {
  const input = f.querySelector('input')!;
  const out = f.querySelector<HTMLElement>('.calc-out')!;
  const annual = Number(f.dataset.annual), name = f.dataset.name || 'He';
  const perSec = annual / (365 * 86400);
  const dur = (s: number) =>
    s < 60 ? `${s.toFixed(s < 10 ? 1 : 0)} seconds` : s < 3600 ? `${(s / 60).toFixed(1)} minutes` : s < 86400 ? `${(s / 3600).toFixed(1)} hours` : `${(s / 86400).toFixed(1)} days`;
  input.addEventListener('input', () => {
    const v = Number(input.value.replace(/[^\d.]/g, ''));
    if (!v) { out.textContent = ''; return; }
    input.value = Math.round(v).toLocaleString('en-US');
    const years = annual / v;
    out.innerHTML = `${esc(name)} earns your yearly pay in <b>${dur(v / perSec)}</b>. You would need <b>${years >= 10 ? Math.round(years).toLocaleString('en-US') : years.toFixed(1)} years</b> to earn his salary for one season.`;
  });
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
      if (tk) tk.style.setProperty('--t', (pct ? tk.dataset.tp : tk.dataset.td) + '%');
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
