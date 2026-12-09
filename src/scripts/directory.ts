// Client side of the salary directory: instant search, filters and sort, "load more", and URLs that match the
// Worker's (so a filtered view can be shared or reloaded). The row data loads on first use, not with the page.
import { playerRow, teamRow, view, PER_PAGE, type PlayerRow, type TeamRow, type Params } from '../render/rows';
import { PARAMS, countText } from '../render/filters';

const sec = document.getElementById('salary-directory');
if (sec) {
  const mode = sec.dataset.mode as 'players' | 'teams';
  const teamMode = mode === 'teams';
  const form = sec.querySelector('form') as HTMLFormElement;
  const q = form.querySelector('input[name="q"]') as HTMLInputElement;
  const table = sec.querySelector('#dir-table') as HTMLTableElement;
  const count = sec.querySelector('#dir-count') as HTMLElement;
  const reset = sec.querySelector('#dir-reset') as HTMLAnchorElement;
  const more = sec.querySelector('#dir-load') as HTMLButtonElement | null;
  const sortSel = form.elements.namedItem('salary_sort') as RadioNodeList;
  const fs = sec.querySelector('#dir-fs') as HTMLDetailsElement;
  const badge = sec.querySelector('#fs-n') as HTMLElement;
  const clear = sec.querySelector('#fs-clear') as HTMLAnchorElement;
  const field = (k: string) => form.elements.namedItem(k) as RadioNodeList | HTMLSelectElement | null;
  let rows: (PlayerRow | TeamRow)[] | null = null;
  let loading: Promise<void> | null = null;
  let shown = PER_PAGE;

  // Start from whatever the URL says (the Worker already rendered it; this keeps the controls in step).
  const url = new URL(location.href);
  for (const k of PARAMS) { const el = field(k); const v = url.searchParams.get(k); if (el && v) el.value = v; }
  if (url.searchParams.get('q')) q.value = url.searchParams.get('q')!;
  const page = parseInt(url.searchParams.get('directory_page') || '1', 10) || 1;
  if (more && !url.searchParams.has('directory_page')) more.hidden = false;

  const load = () => (loading ||= fetch(`/data/${mode}.json`).then((r) => r.json()).then((d) => { rows = d; }));
  ['pointerenter', 'focusin', 'touchstart'].forEach((ev) => sec.addEventListener(ev, () => load(), { once: true, passive: true }));

  const params = (): Params => {
    const p: any = { q: q.value };
    for (const k of PARAMS) p[k] = field(k)?.value || '';
    return p;
  };

  async function update(opts: { keep?: boolean } = {}) {
    await load();
    if (!rows) return;
    const p = params();
    const list = view(rows as any[], p, teamMode);
    if (!opts.keep) shown = PER_PAGE;
    const vis = list.slice(0, shown);
    table.querySelectorAll(':scope > tbody').forEach((b) => b.remove());
    const html = vis.length
      ? vis.map((r: any) => (teamMode ? teamRow(r, { uid: 'c' }) : playerRow(r, { uid: 'c' }))).join('')
      : `<tbody><tr class="dt-empty"><td colspan="9">No ${teamMode ? 'teams' : 'players'} match these filters.</td></tr></tbody>`;
    table.insertAdjacentHTML('beforeend', html);
    count.textContent = countText(vis.length ? 1 : 0, vis.length, list.length, teamMode);
    if (more) more.hidden = shown >= list.length;
    // Header sort state
    const s = p.salary_sort || 'salary-desc';
    table.querySelectorAll('thead th').forEach((th) => th.removeAttribute('aria-sort'));
    const key = s === 'name' ? 'name' : 'salary';
    const th = table.querySelector(`thead button[data-sort="${key}"]`)?.closest('th');
    if (th && !s.startsWith('change')) th.setAttribute('aria-sort', s === 'name' || s.endsWith('asc') ? 'ascending' : 'descending');
    // URL: WordPress parameter names, no page number (we "load more" instead).
    const u = new URL(location.href);
    u.searchParams.delete('directory_page');
    for (const k of PARAMS) { const v = (p as any)[k]; if (v && !(k === 'salary_sort' && v === 'salary-desc')) u.searchParams.set(k, v); else u.searchParams.delete(k); }
    if (p.q) u.searchParams.set('q', p.q); else u.searchParams.delete('q');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    const filtered = PARAMS.some((k) => k !== 'salary_sort' && (p as any)[k]) || !!p.q;
    reset.hidden = !filtered;
    const n = PARAMS.filter((k) => (p as any)[k] && !(k === 'salary_sort' && (p as any)[k] === 'salary-desc')).length;
    badge.hidden = !n;
    badge.textContent = String(n);
  }

  let t = 0;
  q.addEventListener('input', () => { clearTimeout(t); t = window.setTimeout(update, 90); });
  form.addEventListener('change', () => update());
  form.addEventListener('submit', (e) => { e.preventDefault(); fs.open = false; update(); sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  // The panel closes like a menu: outside click or Escape.
  document.addEventListener('click', (e) => { if (fs.open && !fs.contains(e.target as Node)) fs.open = false; });
  fs.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fs.open) { fs.open = false; fs.querySelector('summary')?.focus(); } });
  more?.addEventListener('click', () => { shown += PER_PAGE; update({ keep: true }); });
  const clearAll = (e: Event) => { e.preventDefault(); for (const k of PARAMS) { const el = field(k); if (el) el.value = k === 'salary_sort' ? 'salary-desc' : ''; } q.value = ''; update(); };
  reset.addEventListener('click', clearAll);
  clear.addEventListener('click', clearAll);
  table.querySelector('thead')?.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button[data-sort]') as HTMLButtonElement | null;
    if (!b) return;
    const cur = sortSel.value;
    sortSel.value = b.dataset.sort === 'name' ? 'name' : cur === 'salary-desc' ? 'salary-asc' : 'salary-desc';
    update();
  });
  // A page > 1 or a filtered URL was rendered by the Worker; once the data is here, switch to the live view.
  if (page > 1) { shown = page * PER_PAGE; }
  if ([...url.searchParams.keys()].some((k) => (PARAMS as readonly string[]).includes(k) || k === 'q')) update({ keep: page > 1 });
}
