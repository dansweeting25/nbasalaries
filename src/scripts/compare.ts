// Compare page: reads ?type=&a=&b= from the URL, renders any pairing, opens a searchable picker for each side,
// and draws both seasons-lines on one chart with a choice of measure and a two-sided tooltip.
import { compareHtml, chartHtml, type GP, type Metric } from '../render/compare';
import { headshot, teamLogo } from '../render/rows';
import { vt } from '../render/tags';
import { fold, short } from '../lib/format';

const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const box = document.getElementById('cmp');
const fig = document.getElementById('cmp-chart');
if (box) {
  const url = new URL(location.href);
  const teamMode = url.searchParams.get('type') === 'teams';
  const dlg = document.getElementById('cmp-dlg') as HTMLDialogElement;
  const input = dlg.querySelector('input')!;
  const list = dlg.querySelector('.cmp-res')!;
  let rows: any[] = [];
  let a = url.searchParams.get('a') || '', b = url.searchParams.get('b') || '';
  let side: 'a' | 'b' = 'a';
  let metric: Metric = 'pay';
  let pair: [any, any] | null = null;
  const cache = new Map<string, Promise<GP[]>>();
  const series = (slug: string) => {
    if (!cache.has(slug)) cache.set(slug, fetch(`/data/graph/${teamMode ? 't' : 'p'}/${slug}.json`).then((r) => r.json()).catch(() => []));
    return cache.get(slug)!;
  };

  document.querySelectorAll<HTMLAnchorElement>('.cmp-tabs a').forEach((t) => t.setAttribute('aria-selected', String((t.dataset.type === 'teams') === teamMode)));
  const what = document.querySelector('.cmp-what');
  if (what && teamMode) what.textContent = 'teams';
  if (teamMode) document.title = document.title.replace('Player Salaries & Team Payrolls', 'Team Payrolls');

  function draw(animate = true) {
    const ra = rows.find((r) => r.slug === a) || rows[0];
    const rb = rows.find((r) => r.slug === b && r.slug !== ra.slug) || rows.find((r) => r !== ra);
    a = ra.slug; b = rb.slug;
    pair = [ra, rb];
    box!.innerHTML = compareHtml(ra, rb, teamMode);
    if (animate) { box!.classList.remove('swap'); void box!.offsetWidth; box!.classList.add('swap'); }
    const u = new URL(location.href);
    if (teamMode) u.searchParams.set('type', 'teams'); else u.searchParams.delete('type');
    u.searchParams.set('a', a); u.searchParams.set('b', b);
    history.replaceState(null, '', u.pathname + u.search);
    drawChart();
  }

  // ---------- Chart ----------
  let seen = false, intro = 0;
  let finish: () => void = () => {};
  async function drawChart() {
    if (!fig || !pair) return;
    const [ra, rb] = pair;
    const [sa, sb] = await Promise.all([series(ra.slug), series(rb.slug)]);
    if (pair[0] !== ra || pair[1] !== rb) return;
    const S = (r: any, s: GP[]) => ({ name: r.name, slug: r.slug, accent: r.accent || '#ff6a1f', series: s });
    fig.innerHTML = chartHtml(S(ra, sa), S(rb, sb), metric, teamMode);
    bindChart(true);
  }

  function bindChart(replay: boolean) {
    if (!fig) return;
    const meta = fig.querySelector<HTMLElement>('[data-last]');
    fig.classList.toggle('dense', meta?.dataset.dense === '1');
    const svg = fig.querySelector('svg')!;
    const tip = fig.querySelector<HTMLElement>('.tip')!;
    const guide = svg.querySelector('.guide')!;
    const hits = [...fig.querySelectorAll<SVGRectElement>('.hit')];
    const pts = [...fig.querySelectorAll<SVGCircleElement>('.pt')];
    const phone = matchMedia('(max-width: 700px)');
    let pinned: SVGRectElement | null = null;
    const who = (k: 'a' | 'b') => ({ n: meta?.dataset['n' + k] || '', c: meta?.dataset['c' + k] || '' });
    const row = (d: any, k: 'a' | 'b') => {
      const w = who(k);
      return `<dt><i style="--team:${esc(w.c)}"></i>${esc(w.n)}</dt><dd>${d ? `${esc(d.v)}${vt(metric === 'pay' && !teamMode ? 'R' : 'C')}${!teamMode && d.l ? `<img src="/img/t/${esc(d.l)}.svg" alt="" width="18" height="18" title="${esc(d.t)}">` : ''}` : '<span class="faint">No figure</span>'}</dd>`;
    };
    const show = (h: SVGRectElement) => {
      const d = JSON.parse(h.dataset.tip || '{}');
      hits.forEach((x) => x.classList.toggle('on', x === h));
      pts.forEach((p) => p.classList.toggle('on', p.dataset.s === d.s));
      guide.setAttribute('x1', h.dataset.x!); guide.setAttribute('x2', h.dataset.x!);
      guide.classList.add('on');
      const fut = d.a?.f || d.b?.f;
      tip.innerHTML = `${fut ? `<span class="fut">${esc(fut)}</span>` : ''}<b>${esc(d.s)}</b><dl class="cmpc-dl">${row(d.a, 'a')}${row(d.b, 'b')}</dl>${d.d ? `<p class="cmpc-d">${d.d === 'Level' ? 'Level' : `<span>Ahead:</span> ${esc(d.d)}${vt('C')}`}</p>` : ''}`;
      if (!phone.matches) {
        const m = svg.getScreenCTM();
        if (m) {
          const p = svg.createSVGPoint();
          p.x = +h.dataset.x!; p.y = Math.min(d.ya ?? 1e9, d.yb ?? 1e9);
          const sp = p.matrixTransform(m), fr = fig.getBoundingClientRect();
          tip.style.left = Math.max(140, Math.min(fr.width - 140, sp.x - fr.left)) + 'px';
          // Above the higher point, unless that would cover the chart's controls: then below the lower one.
          const room = sp.y - svg.getBoundingClientRect().top;
          const below = room < tip.offsetHeight + 24;
          if (below) { p.y = Math.max(d.ya ?? -1, d.yb ?? -1); }
          const at = below ? p.matrixTransform(m).y : sp.y;
          tip.classList.toggle('dn', below);
          tip.style.top = at - fr.top + 'px';
        }
      }
      tip.classList.add('on');
    };
    // Hovering a season shows it; leaving shows nothing again, unless a season was tapped (pinned) to keep it open.
    const hide = () => {
      if (phone.matches) return;
      if (pinned) return show(pinned);
      tip.classList.remove('on'); guide.classList.remove('on');
      hits.forEach((x) => x.classList.remove('on')); pts.forEach((p) => p.classList.remove('on'));
    };
    hits.forEach((h) => {
      h.addEventListener('pointerenter', () => show(h));
      h.addEventListener('pointerleave', hide);
      h.addEventListener('focus', () => show(h));
      h.addEventListener('blur', hide);
      h.addEventListener('click', () => { pinned = pinned === h ? null : h; show(h); });
    });
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('pointermove', (e) => { if (!(e.target as Element).closest?.('.hit')) hide(); });
    document.addEventListener('click', (e) => { if (pinned && !(e.target as Element).closest?.('.hit')) { pinned = null; hide(); } });
    fig.querySelectorAll<HTMLButtonElement>('[data-metric]').forEach((btn) => btn.addEventListener('click', () => {
      if (btn.dataset.metric === metric) return;
      metric = btn.dataset.metric as Metric;
      drawChart();
    }));
    const last = hits[Number(meta?.dataset.last)] || hits.at(-1);
    finish = () => {
      const sc = fig.querySelector<HTMLElement>('.chart-scroll');
      if (sc) sc.scrollLeft = sc.scrollWidth;
      // Open the latest season once, as a hint that the chart has details; the first move away closes it.
      if (last && !phone.matches) show(last);
      if (last && phone.matches) { pinned = last; show(last); }
    };
    if (seen && replay) {
      fig.classList.remove('in'); void fig.offsetWidth; fig.classList.add('in');
      clearTimeout(intro); intro = window.setTimeout(finish, 900);
    }
  }

  if (fig) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      seen = true;
      fig.classList.add('in');
      intro = window.setTimeout(() => finish(), 900);
    }, { rootMargin: '0px 0px -20% 0px' });
    io.observe(fig);
    bindChart(false);
  }

  // ---------- Pickers ----------
  function results() {
    const q = fold(input.value.trim());
    const hits = rows.filter((r) => !q || fold(r.name + ' ' + (r.teamName || '')).includes(q)).slice(0, 40);
    list.innerHTML = hits.map((r) => {
      const img = teamMode ? teamLogo(r.nbaTeamId) : headshot(r.nba);
      const v = teamMode ? r.payroll : r.salary;
      return `<li><button type="button" data-s="${r.slug}"><img src="${img}" alt="" width="40" height="40" loading="lazy"${teamMode ? ' class="logo-img"' : ''}><span>${r.name}<small>${teamMode ? r.conference + ' · ' + r.division : (r.posShort || '') + ' · ' + (r.teamName || '')}</small></span><b>${v ? short(v) : ''}</b></button></li>`;
    }).join('') || '<li class="faint" style="padding:12px">No matches.</li>';
  }

  fetch(`/data/${teamMode ? 'teams' : 'players'}.json`).then((r) => r.json()).then((d) => {
    rows = d;
    if (teamMode || a || b) draw(false);
    else pair = [rows.find((r) => r.slug === box.querySelector<HTMLAnchorElement>('.cmp-a .cmp-n')?.pathname.split('/')[2]) || rows[0], rows.find((r) => r.slug === box.querySelector<HTMLAnchorElement>('.cmp-b .cmp-n')?.pathname.split('/')[2]) || rows[1]];
  });

  box.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest('[data-pick]') as HTMLElement | null;
    if (!btn || !rows.length) return;
    side = btn.dataset.pick as 'a' | 'b';
    input.value = '';
    results();
    dlg.showModal();
    input.focus();
  });
  input.addEventListener('input', results);
  list.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest('button[data-s]') as HTMLElement | null;
    if (!btn) return;
    if (side === 'a') a = btn.dataset.s!; else b = btn.dataset.s!;
    dlg.close();
    draw();
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.getElementById('cmp-copy')?.addEventListener('click', async (e) => {
    const el = e.currentTarget as HTMLButtonElement;
    try { await navigator.clipboard.writeText(location.href); el.lastChild!.textContent = 'Link copied'; setTimeout(() => (el.lastChild!.textContent = 'Copy link to this comparison'), 2000); } catch {}
  });
}
