// Court hero (src/components/Lineup.astro). Selecting a player passes the ball along an arc on the floor and fills
// the card; tabs or the pager swap the whole five; bench players sub in for the matching position.
import { vt } from '../render/tags';
type P = { s: string; n: string; l: string; p: string; pn: string; a: string; i: string; t: string; ti: string; ac: string; v: number; vs: string; c: { text: string; dir: string } | null; cap: string; r: number | null };
type L = { label: string; slugs: string[]; tags?: string[]; focus?: number; more?: { href: string; text: string } };
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const short = (n: number) => (n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}k`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll<HTMLElement>('[data-lineup]').forEach((root) => {
  const D = JSON.parse(root.querySelector('[data-lu]')!.textContent || '{}') as { p: Record<string, P>; l: L[]; payroll: number; vs: string };
  const me = D.vs ? D.p[D.vs] : null;
  const svg = root.querySelector<SVGSVGElement>('.lu-floor')!;
  const pass = svg.querySelector<SVGPathElement>('.lu-pass')!;
  const ball = svg.querySelector<SVGCircleElement>('.lu-ball')!;
  const vb = svg.viewBox.baseVal;
  const toks = [...root.querySelectorAll<HTMLButtonElement>('.lu-p')];
  const card = root.querySelector<HTMLAnchorElement>('[data-lu-card]');
  const total = root.querySelector('[data-lu-total]');
  const share = root.querySelector('[data-lu-share]');
  let li = 0;
  let floor = [...D.l[0].slugs];
  let sel = D.l[0].focus || 0;
  const vsChip = (x: P) => {
    if (!me || x.s === me.s || !me.v || !x.v) return '';
    const d = x.v - me.v;
    return `<span class="lu-c-vs"><span class="chg ${d > 0 ? 'up' : d < 0 ? 'down' : 'none'}">${d >= 0 ? '+' : '−'}${short(Math.abs(d))}</span> vs ${esc(me.l)}</span>`;
  };
  const xy = (i: number) => {
    const s = toks[i].style;
    return { x: (parseFloat(s.getPropertyValue('--x')) / 100) * vb.width, y: (parseFloat(s.getPropertyValue('--y')) / 100) * vb.height };
  };
  const avatar = (x: P) => (x.i ? `/img/p/${x.i}-t.avif` : '/img/player.svg');
  const replay = (el: Element, cls: string) => { el.classList.toggle(cls, false); void (el as HTMLElement).offsetWidth; el.classList.toggle(cls, true); };

  const fillCard = (x: P) => {
    if (!card) return;
    // On a player page the hero already shows the player, so the card only appears for the others.
    card.hidden = !!me && x.s === me.s;
    card.href = `/players/${x.s}/`;
    card.style.setProperty('--team', x.ac);
    replay(card, 'swap');
    card.innerHTML = `<span class="lu-c-av"><img src="${x.i ? `/img/p/${x.i}-360.avif` : '/img/player.svg'}" alt="" width="360" height="263"></span>`
      + `<span class="lu-c-who"><small>${x.ti ? `<img src="/img/t/${x.ti}.svg" alt="" width="18" height="18">` : ''}${[x.t, x.pn, x.a && `Age ${x.a}`].filter(Boolean).map((m) => `<span>${esc(String(m))}</span>`).join('')}</small><b>${esc(x.n)}</b></span>`
      + `<span class="lu-c-pay"><b>${esc(x.vs)}</b>${/\$/.test(x.vs) ? vt('R') : ''}${x.c ? `<span class="chg ${x.c.dir}">${esc(x.c.text)}</span>` : ''}</span>`
      + `<span class="lu-c-rk">${x.r ? `#${x.r} in the NBA` : ''}${x.cap ? ` · ${esc(x.cap)} of cap` : ''}${vsChip(x)}</span>`;
  };
  const sum = () => {
    if (!total) return;
    const v = floor.reduce((s, k) => s + (D.p[k]?.v || 0), 0);
    total.textContent = short(v);
    if (share && D.payroll) share.textContent = `${((v / D.payroll) * 100).toFixed(1)}% of payroll`;
  };
  // The pass: a lob from the current ball carrier to the new one, drawn over the floor.
  let raf = 0;
  const throwTo = (from: number, to: number) => {
    const a = xy(from), b = xy(to);
    const lift = Math.max(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.45);
    pass.setAttribute('d', `M${a.x} ${a.y - 34}Q${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 34 - lift} ${b.x} ${b.y - 34}`);
    const len = pass.getTotalLength();
    pass.style.strokeDasharray = `${len}`;
    cancelAnimationFrame(raf);
    if (calm || from === to) {
      const p = pass.getPointAtLength(len);
      ball.setAttribute('cx', String(p.x));
      ball.setAttribute('cy', String(p.y));
      pass.style.strokeDashoffset = String(len);
      return;
    }
    const t0 = performance.now(), dur = 650;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const p = pass.getPointAtLength(len * e);
      ball.setAttribute('cx', p.x.toFixed(1));
      ball.setAttribute('cy', p.y.toFixed(1));
      pass.style.strokeDashoffset = String(len * (1 - e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const select = (i: number) => {
    const prev = sel;
    sel = i;
    toks.forEach((t, k) => { t.classList.toggle('on', k === i); t.setAttribute('aria-pressed', String(k === i)); });
    const x = D.p[floor[i]];
    if (!x) return;
    root.style.setProperty('--team', x.ac);
    fillCard(x);
    throwTo(prev, i);
  };
  const paint = (i: number, slug: string, tag?: string) => {
    const x = D.p[slug], t = toks[i];
    if (!x || !t) return;
    t.style.setProperty('--team', x.ac);
    t.classList.toggle('me', !!me && x.s === me.s);
    t.setAttribute('aria-label', `${x.n}, ${x.vs}`);
    (t.querySelector('.lu-av img') as HTMLImageElement).src = avatar(x);
    t.querySelector('.lu-nm')!.innerHTML = `<b>${esc(x.l)}</b><small>${esc(x.vs)}${/\$/.test(x.vs) ? vt('R') : ''}</small>`;
    t.querySelector('.lu-k')!.textContent = tag || x.p;
  };
  // Swap the whole five: everyone jogs off, the new five jog on.
  const show = (k: number) => {
    li = Math.max(0, Math.min(D.l.length - 1, k));
    const l = D.l[li];
    floor = [...l.slugs];
    toks.forEach((t, i) => { t.style.setProperty('--d', `${i * 55}ms`); t.classList.add('off'); });
    setTimeout(() => {
      toks.forEach((_, i) => paint(i, floor[i], l.tags?.[i]));
      toks.forEach((t) => t.classList.toggle('off', false));
      const f = l.focus || 0;
      sel = f;
      select(f);
      sum();
    }, calm ? 0 : 360);
    root.querySelectorAll<HTMLButtonElement>('[data-lu-tab]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.luTab) === li)));
    const lab = root.querySelector('[data-lu-label]');
    if (lab) lab.textContent = l.label;
    const more = root.querySelector<HTMLAnchorElement>('[data-lu-more]');
    if (more) {
      more.hidden = !l.more;
      if (l.more) { more.href = l.more.href; more.querySelector('[data-t]')!.textContent = l.more.text; }
    }
    const [prev, next] = root.querySelectorAll<HTMLButtonElement>('[data-lu-step]');
    if (prev) prev.disabled = li === 0;
    if (next) next.disabled = li === D.l.length - 1;
  };

  toks.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && sel !== i) select(i); });
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const n = (i + d + toks.length) % toks.length;
      toks[n].focus();
      select(n);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-lu-tab]').forEach((b) => b.addEventListener('click', () => show(Number(b.dataset.luTab))));
  root.querySelectorAll<HTMLButtonElement>('[data-lu-step]').forEach((b) => b.addEventListener('click', () => show(li + Number(b.dataset.luStep))));
  // Bench: sub in for the selected player if they share a position, otherwise for the lowest-paid at that position.
  root.querySelectorAll<HTMLButtonElement>('.lu-b').forEach((b) => b.addEventListener('click', () => {
    const inc = D.p[b.dataset.slug!];
    if (!inc) return;
    let i = D.p[floor[sel]]?.p === inc.p ? sel : -1;
    if (i < 0) {
      const same = floor.map((s, k) => [k, D.p[s]] as const).filter(([, x]) => x?.p === inc.p).sort((a, z) => a[1].v - z[1].v);
      i = same.length ? same[0][0] : floor.map((s, k) => [k, D.p[s]?.v || 0] as const).sort((a, z) => a[1] - z[1])[0][0];
    }
    const out = floor[i];
    floor[i] = inc.s;
    // The player coming off takes the bench seat.
    const ox = D.p[out];
    b.dataset.slug = out;
    b.style.setProperty('--team', ox.ac);
    b.setAttribute('aria-label', `Sub in ${ox.n}, ${ox.vs}`);
    (b.querySelector('img') as HTMLImageElement).src = avatar(ox);
    b.querySelector('span')!.innerHTML = `<b>${esc(ox.l)}</b><small>${esc(ox.p)} · ${esc(ox.vs)}${/\$/.test(ox.vs) ? vt('R') : ''}</small>`;
    replay(b, 'swap');
    const t = toks[i];
    t.classList.add('off');
    setTimeout(() => { paint(i, inc.s); t.classList.toggle('off', false); select(i); sum(); }, calm ? 0 : 280);
  }));

  // Bench arrows: page the bench row; each arrow switches off at its end.
  const row = root.querySelector<HTMLElement>('.lu-bench-row');
  if (row) {
    const [back, fwd] = root.querySelectorAll<HTMLButtonElement>('[data-bench]');
    const ends = () => {
      const max = row.scrollWidth - row.clientWidth - 2;
      back.disabled = row.scrollLeft <= 2;
      fwd.disabled = row.scrollLeft >= max;
      root.querySelector('.lu-bench-nav')?.toggleAttribute('hidden', max <= 0);
      row.classList.toggle('more-l', row.scrollLeft > 2);
      row.classList.toggle('more-r', row.scrollLeft < max);
    };
    [back, fwd].forEach((b) => b.addEventListener('click', () => row.scrollBy({ left: Number(b.dataset.bench) * row.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' })));
    row.addEventListener('scroll', ends, { passive: true });
    addEventListener('resize', ends);
    ends();
  }

  // First view: the five jog on, then the ball drops to the top earner.
  root.classList.add('ready');
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    root.classList.add('in');
    setTimeout(() => throwTo(sel, sel), calm ? 0 : 300);
  });
  io.observe(root);
});
