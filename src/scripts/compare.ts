// Compare page: reads ?type=&a=&b= from the URL, renders any pairing, opens a searchable picker for each side.
import { compareHtml } from '../render/compare';
import { headshot, teamLogo } from '../render/rows';
import { fold, short } from '../lib/format';

const box = document.getElementById('cmp');
if (box) {
  const url = new URL(location.href);
  const teamMode = url.searchParams.get('type') === 'teams';
  const dlg = document.getElementById('cmp-dlg') as HTMLDialogElement;
  const input = dlg.querySelector('input')!;
  const list = dlg.querySelector('.cmp-res')!;
  let rows: any[] = [];
  let a = url.searchParams.get('a') || '', b = url.searchParams.get('b') || '';
  let side: 'a' | 'b' = 'a';

  document.querySelectorAll<HTMLAnchorElement>('.cmp-tabs a').forEach((t) => t.setAttribute('aria-selected', String((t.dataset.type === 'teams') === teamMode)));
  const what = document.querySelector('.cmp-what');
  if (what && teamMode) what.textContent = 'teams';
  if (teamMode) document.title = document.title.replace('Player Salaries & Team Payrolls', 'Team Payrolls');

  function draw(animate = true) {
    const ra = rows.find((r) => r.slug === a) || rows[0];
    const rb = rows.find((r) => r.slug === b && r.slug !== ra.slug) || rows.find((r) => r !== ra);
    a = ra.slug; b = rb.slug;
    box!.innerHTML = compareHtml(ra, rb, teamMode);
    if (animate) { box!.classList.remove('swap'); void box!.offsetWidth; box!.classList.add('swap'); }
    const u = new URL(location.href);
    if (teamMode) u.searchParams.set('type', 'teams'); else u.searchParams.delete('type');
    u.searchParams.set('a', a); u.searchParams.set('b', b);
    history.replaceState(null, '', u.pathname + u.search);
  }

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
