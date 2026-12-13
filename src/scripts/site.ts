// Site-wide behaviour: theme switch, ⌘K search palette, card glow, count-up numbers, row toggles.
// Everything degrades: links still go somewhere and content is visible without this file.

const root = document.documentElement;

// ---------- Theme ----------
// The page follows the device's light or dark setting, live, until the visitor picks the other one with the switch.
// Picking the one the device already uses forgets the choice, so the page goes back to following the device.
const sys = matchMedia('(prefers-color-scheme: light)');
const stored = () => { try { return localStorage.getItem('theme'); } catch { return null; } };
sys.addEventListener('change', () => { if (!stored()) root.dataset.theme = sys.matches ? 'light' : 'dark'; });
document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  const apply = () => {
    root.dataset.theme = next;
    try { if (next === (sys.matches ? 'light' : 'dark')) localStorage.removeItem('theme'); else localStorage.setItem('theme', next); } catch {}
  };
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(apply);
  else apply();
});

// ---------- Team band ----------
// Slides away once the visitor scrolls down past the hero, comes back on any scroll up.
const band = document.querySelector<HTMLElement>('[data-band]');
if (band) {
  let last = scrollY, queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const y = scrollY;
      if (y < 140 || y < last) root.classList.remove('band-off');
      else if (y > last) root.classList.add('band-off');
      last = y;
    });
  }, { passive: true });

  const copy = band.querySelector<HTMLElement>('ul');
  if (copy) drift(band, () => copy.offsetWidth, 120000);
}

// ---------- Drifting strips (team band, figure strips) ----------
// A strip drifts on its own and can also be swiped or scrolled by hand: the drift stops while a finger, pointer or
// focus is on it and picks up from wherever it was left a moment later. Its contents are there twice, so the drift
// wraps from the end of the first copy back to its start without a jump. `lap` is the width of one copy and
// `ms` how long one lap takes.
function drift(el: HTMLElement, lap: () => number, ms: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let pos = el.scrollLeft, wrote = pos, t0 = 0, held = false, rest = 0;
  const pause = () => { rest = performance.now() + 2500; };
  const grab = () => { held = true; pause(); };
  const drop = () => { held = false; pause(); };
  el.addEventListener('pointerdown', grab);
  el.addEventListener('touchstart', grab, { passive: true });
  el.addEventListener('mouseenter', grab);
  el.addEventListener('focusin', grab);
  ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach((t) => addEventListener(t, () => held && drop(), { passive: true }));
  el.addEventListener('mouseleave', drop);
  el.addEventListener('focusout', drop);
  el.addEventListener('wheel', pause, { passive: true });
  const tick = (t: number) => {
    const dt = Math.min(64, t - (t0 || t));
    t0 = t;
    const w = lap(), now = el.scrollLeft;
    if (Math.abs(now - wrote) > 1.5) { pos = now; pause(); } // moved by hand (or still gliding after a swipe)
    if (!held && t > rest && w > el.clientWidth / 2) {
      pos += dt * (w / ms);
      if (pos >= w) pos -= w;
      el.scrollLeft = pos;
    }
    wrote = el.scrollLeft;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
document.querySelectorAll<HTMLElement>('.pulse-m').forEach((m) => {
  const track = m.querySelector<HTMLElement>('.pulse-track');
  if (track) drift(m, () => track.offsetWidth / 2, 48000);
});

// ---------- Search palette ----------
type Hit = [kind: 'p' | 't' | 'g', title: string, url: string, sub: string, value: string, img: string];
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const dlg = document.getElementById('palette') as HTMLDialogElement | null;
const input = dlg?.querySelector('input') as HTMLInputElement | null;
const list = dlg?.querySelector('.pal-res') as HTMLUListElement | null;
let index: (Hit & { f?: string })[] | null = null;
let loading: Promise<void> | null = null;
let sel = 0;

function loadIndex() {
  loading ||= fetch('/data/search-index.json').then((r) => r.json()).then((d: Hit[]) => {
    index = d.map((h) => Object.assign(h, { f: fold(h[1] + ' ' + h[3]) }));
  }).catch(() => { loading = null; });
  return loading;
}

function row(h: Hit, i: number) {
  const img = h[5] ? `<img src="${h[5]}" alt="" width="44" height="44" loading="lazy">` : '<span class="av"></span>';
  return `<li role="none"><a role="option" id="pal-${i}" href="${h[2]}" class="${h[0] === 't' ? 'is-team' : ''}" aria-selected="${i === sel}">${img}<span><b>${esc(h[1])}</b><small>${esc(h[3])}</small></span><span class="v">${esc(h[4])}</span></a></li>`;
}

function render() {
  if (!list || !input) return;
  const q = fold(input.value.trim());
  if (!index) { list.innerHTML = '<li class="pal-hint">Loading…</li>'; return; }
  let hits: Hit[];
  if (!q) {
    hits = index.filter((h) => h[0] === 'p').slice(0, 5).concat(index.filter((h) => h[0] === 't').slice(0, 3));
    list.innerHTML = `<li class="pal-sec" role="presentation">Top earners &amp; payrolls</li>` + hits.map(row).join('');
  } else {
    const words = q.split(/\s+/);
    const scored: [number, number, Hit][] = [];
    index.forEach((h, i) => {
      if (!words.every((w) => h.f!.includes(w))) return;
      const t = fold(h[1]);
      const s = t.startsWith(q) ? 0 : t.split(/[\s-]+/).some((w) => w.startsWith(words[0])) ? 1 : 2;
      scored.push([s, i, h]);
    });
    hits = scored.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 12).map((x) => x[2]);
    list.innerHTML = hits.length ? hits.map(row).join('') : `<li class="pal-empty">No player, team or page matches “${esc(input.value)}”. Press Enter to search the whole site.</li>`;
  }
  sel = Math.min(sel, Math.max(0, hits.length - 1));
  mark();
}

function mark() {
  const opts = list?.querySelectorAll<HTMLElement>('[role="option"]') || [];
  opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === sel)));
  const cur = opts[sel];
  input?.setAttribute('aria-activedescendant', cur ? cur.id : '');
  cur?.scrollIntoView({ block: 'nearest' });
}

function openPalette() {
  if (!dlg || dlg.open) return;
  dlg.showModal();
  sel = 0;
  input!.value = '';
  render();
  loadIndex()?.then(render);
}

if (dlg && input) {
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest('[data-palette]');
    if (t) { e.preventDefault(); openPalette(); }
  });
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as Element).tagName) || (e.target as HTMLElement).isContentEditable;
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); openPalette(); }
  });
  // Warm the index as soon as someone looks like they'll search.
  document.querySelectorAll('[data-palette]').forEach((b) => b.addEventListener('pointerenter', () => loadIndex(), { once: true }));
  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', (e) => {
    const n = list!.querySelectorAll('[role="option"]').length;
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(n, 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + n) % Math.max(n, 1); mark(); }
    else if (e.key === 'Enter') {
      const a = list!.querySelectorAll<HTMLAnchorElement>('[role="option"]')[sel];
      if (a && input.value.trim()) { e.preventDefault(); location.href = a.href; }
    }
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

// ---------- Pointer glow on cards ----------
document.addEventListener('pointermove', (e) => {
  const c = (e.target as Element).closest?.('.glow') as HTMLElement | null;
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.left}px`);
  c.style.setProperty('--my', `${e.clientY - r.top}px`);
}, { passive: true });

// ---------- Count-up numbers ----------
// <span data-count="62587158" data-fmt="usd|short|int|pct">final text</span>: the text is already right; this
// only animates towards it once it is on screen.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n: number, f: string, d: number) =>
  f === 'usd' ? '$' + Math.round(n).toLocaleString('en-US')
    : f === 'short' ? (n >= 1e9 ? '$' + (n / 1e9).toFixed(d) + 'B' : '$' + (n / 1e6).toFixed(d) + 'M')
    : f === 'pct' ? n.toFixed(d) + '%'
    : Math.round(n).toLocaleString('en-US');
if (!reduce && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      io.unobserve(en.target);
      const el = en.target as HTMLElement;
      const end = Number(el.dataset.count), f = el.dataset.fmt || 'int', d = Number(el.dataset.dec ?? 2), final = el.textContent;
      const t0 = performance.now(), dur = 1100;
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        el.textContent = k < 1 ? fmt(end * e, f, d) : final;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }, { rootMargin: '0px 0px -10% 0px' });
  // Only numbers below the fold: animating what is already visible would delay the real value (and LCP). A first
  // observer report says where each number starts (no forced layout); visible ones are left alone.
  const first = new IntersectionObserver((entries) => {
    for (const en of entries) {
      first.unobserve(en.target);
      if (en.boundingClientRect.top > innerHeight) io.observe(en.target);
    }
  });
  document.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => first.observe(el));
}

// ---------- Reveal on scroll ----------
// Blocks further down the page rise in as they reach the screen, neighbours one after another, and section headings
// wipe up. Only what starts below the fold is touched (nothing already on screen flashes), the classes come off once
// the move is done (so each block's own hover transitions work again), and without JS everything is simply there.
// It uses its own class (rv-in): charts, rings and skylines draw on their own `in` class, which must stay.
if (!reduce && 'IntersectionObserver' in window) {
  const SEL = '.sec-hd > *, .stats > *, .bars > li, .car-track > *, .tiles > *, .faq > *, .divs > *, .tbl, .ap, .chart, .sky, .tmap, .lu, .ticker, .deal, .calc, .hist, .worth-card, .rank > *, .prose > h2, .prose > h3, .prose > p, .prose > ul, .prose > ol, .prose > table, .prose > figure, .ed-card, .sec > .wrap > .h2';
  // Blocks marked .rv count too; a block whose children are themselves revealed steps aside so they can stagger.
  const ALL = SEL + ', .rv';
  const els = Array.from(document.querySelectorAll<HTMLElement>(ALL)).filter((el) =>
    !el.closest('.phero, .hero, .hdr, .band, .menu, .palette, dialog, [hidden]') && !el.querySelector(ALL));
  const set = new Set(els);
  const done = (el: HTMLElement) => { el.classList.remove('rvx', 'rv-h', 'rv-in'); el.style.removeProperty('--rv-i'); };
  const show = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      show.unobserve(en.target);
      const el = en.target as HTMLElement;
      el.classList.add('rv-in');
      setTimeout(() => done(el), 1400);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  const first = new IntersectionObserver((entries) => {
    for (const en of entries) {
      first.unobserve(en.target);
      if (en.isIntersecting) continue;
      const el = en.target as HTMLElement;
      // Stagger: position among the revealed siblings before it, capped so long lists do not drag.
      let i = 0, prev = el.previousElementSibling;
      while (prev && i < 6) { if (set.has(prev as HTMLElement)) i++; prev = prev.previousElementSibling; }
      el.style.setProperty('--rv-i', String(i));
      el.classList.add('rvx');
      if (/^H[1-3]$/.test(el.tagName)) el.classList.add('rv-h');
      show.observe(el);
    }
  });
  els.forEach((el) => first.observe(el));
}

// ---------- Expandable table rows (directory, team rosters) ----------
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest?.('.tgl') as HTMLButtonElement | null;
  if (!b) return;
  const det = document.getElementById(b.getAttribute('aria-controls') || '');
  if (!det) return;
  const open = b.getAttribute('aria-expanded') !== 'true';
  b.setAttribute('aria-expanded', String(open));
  det.hidden = !open;
});

// ---------- Figure tags ----------
// Sourced figures carry a V/R/E tag (src/render/tags.ts). Tap or hover one for a short note on what it means. The
// tags can sit inside links, buttons and summaries, so the click is caught first and goes no further.
{
  const TAGS: Record<string, [string, string]> = {
    V: ['Verified', 'An official league figure, such as the salary cap, the tax line or an apron.'],
    R: ['Reported', 'A contract figure from team and league announcements and established salary trackers.'],
    E: ['Estimated', 'Our own modelled figure, such as net worth, lifetime earnings or a tax bill, shown with its context.'],
  };
  let pop: HTMLDivElement | null = null, cur: HTMLElement | null = null, pinned = false, hideT = 0;
  const make = () => {
    pop = document.createElement('div');
    pop.className = 'vtp';
    pop.id = 'vtp';
    pop.setAttribute('role', 'tooltip');
    pop.addEventListener('pointerenter', () => clearTimeout(hideT));
    pop.addEventListener('pointerleave', () => { if (!pinned) hide(); });
    document.body.append(pop);
    return pop;
  };
  const hide = () => { if (!pop) return; pop.classList.remove('on'); cur = null; pinned = false; };
  const show = (el: HTMLElement, pin: boolean) => {
    const k = el.dataset.vt || '';
    const t = TAGS[k];
    if (!t) return;
    clearTimeout(hideT);
    const p = pop || make();
    if (cur !== el) {
      p.innerHTML = `<p class="vtp-h"><i class="vt" data-vt="${k}" aria-hidden="true"></i><b>${t[0]}</b></p><p>${t[1]}</p><a href="/methodology/">How we label figures</a>`;
      p.dataset.vt = k;
    }
    cur = el;
    pinned = pin;
    p.classList.add('on');
    const r = el.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, m = 10;
    const x = Math.max(m, Math.min(innerWidth - w - m, r.left + r.width / 2 - w / 2));
    const below = r.top < h + 16;
    p.classList.toggle('dn', below);
    p.style.left = `${x + scrollX}px`;
    p.style.top = `${(below ? r.bottom + 8 : r.top - h - 8) + scrollY}px`;
    p.style.setProperty('--ax', `${r.left + r.width / 2 - x}px`);
  };
  document.addEventListener('click', (e) => {
    const el = (e.target as Element).closest?.('.vt') as HTMLElement | null;
    if (el && !el.closest('.vtp')) {
      e.preventDefault();
      e.stopPropagation();
      if (cur === el && pinned) hide(); else show(el, true);
      return;
    }
    if (pop && !(e.target as Element).closest?.('.vtp')) hide();
  }, true);
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  document.addEventListener('pointerover', (e) => {
    if (!fine.matches || pinned) return;
    const el = (e.target as Element).closest?.('.vt') as HTMLElement | null;
    if (el && !el.closest('.vtp')) show(el, false);
  });
  document.addEventListener('pointerout', (e) => {
    if (!fine.matches || pinned) return;
    if ((e.target as Element).closest?.('.vt')) hideT = window.setTimeout(hide, 180);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  addEventListener('resize', hide);
}
