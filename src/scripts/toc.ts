// Highlights the contents entry for the section being read, and fills the reading-progress bar where there is one.
const links = [...document.querySelectorAll<HTMLAnchorElement>('.toc a')];
if (links.length) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.hash === '#' + e.target.id));
  }, { rootMargin: '-20% 0px -70% 0px' });
  const seen = new Set<string>();
  links.forEach((a) => { const id = decodeURIComponent(a.hash.slice(1)); const t = document.getElementById(id); if (t && !seen.has(id)) { seen.add(id); io.observe(t); } });
}

const bar = document.querySelector<HTMLElement>('[data-read-bar]');
const pct = document.querySelector<HTMLElement>('[data-read-pct]');
const story = document.querySelector<HTMLElement>('.article-body');
if (bar && story) {
  let queued = false;
  const update = () => {
    queued = false;
    const r = story.getBoundingClientRect();
    const done = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
    bar.style.setProperty('--read', done.toFixed(3));
    if (pct) pct.textContent = Math.round(done * 100) + '%';
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}
