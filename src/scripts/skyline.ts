// Hover / touch readout for the salary skyline.
const sky = document.getElementById('skyline');
if (sky) {
  const svg = sky.querySelector('svg')!;
  const tip = sky.querySelector<HTMLElement>('.sky-tip')!;
  const hl = sky.querySelector<SVGRectElement>('.sky-hl')!;
  const n = Number(sky.dataset.n);
  let rows: any[] | null = null;
  let req: Promise<void> | null = null;
  const teamMode = sky.dataset.mode === 'teams';
  const top = Number(sky.dataset.top);
  const load = () => (req ||= fetch(`/data/${teamMode ? 'teams' : 'players'}.json`).then((r) => r.json()).then((d) => { rows = d.filter((p: any) => p.salary || p.payroll); }));
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  let cur = -1;
  const show = (clientX: number) => {
    if (!rows) return;
    const r = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.floor(((clientX - r.left) / r.width) * n)));
    if (i === cur) return;
    cur = i;
    const p = rows[i];
    if (!p) return;
    const v = teamMode ? p.payroll : p.salary;
    const h = (v / top) * 300;
    hl.hidden = false;
    hl.setAttribute('x', String((i * 1000) / n));
    hl.setAttribute('width', String(Math.max(2, 1000 / n)));
    hl.setAttribute('y', String(300 - h));
    hl.setAttribute('height', String(h));
    const img = teamMode ? `/img/t/${p.nbaTeamId}.svg` : p.nba ? `/img/p/${p.nba}-t.avif` : '';
    tip.innerHTML = `${img ? `<img src="${img}" alt="" width="36" height="36"${teamMode ? ' class="logo-img"' : ''}>` : ''}<span><b>#${i + 1} ${esc(p.name)}</b><small>${teamMode ? esc(p.division) + ' Division' : esc(p.teamName)} · $${v.toLocaleString('en-US')}</small></span>`;
    const x = Math.max(110, Math.min(r.width - 110, clientX - r.left));
    tip.style.left = x + 'px';
    tip.style.top = ((300 - h) / 300) * r.height + 'px';
    tip.classList.add('on');
    sky.dataset.href = `/${teamMode ? 'teams' : 'players'}/${p.slug}/`;
  };
  svg.addEventListener('pointerenter', () => load(), { passive: true });
  svg.addEventListener('pointermove', (e) => { load().then(() => show(e.clientX)); }, { passive: true });
  svg.addEventListener('pointerleave', () => { tip.classList.remove('on'); hl.hidden = true; cur = -1; });
  svg.addEventListener('click', () => { if (sky.dataset.href && cur >= 0) location.href = sky.dataset.href; });
}
