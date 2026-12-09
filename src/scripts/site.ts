// Site-wide behaviour: theme switch, ⌘K search palette, card glow, count-up numbers, row toggles.
// Everything degrades: links still go somewhere and content is visible without this file.

const root = document.documentElement;

// ---------- Theme ----------
document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  const apply = () => { root.dataset.theme = next; try { localStorage.setItem('theme', next); } catch {} };
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) d.startViewTransition(apply);
  else apply();
});

// ---------- Team band ----------
// Slides away once the visitor scrolls down past the hero, comes back on any scroll up.
if (document.querySelector('[data-band]')) {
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
}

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
