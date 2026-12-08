// Live money counters. [data-live] holds a rate in dollars per second; its [data-arrival] output counts from when
// the page opened. [data-career] counts a season's pay accruing between data-start and data-end on top of data-base
// (same arithmetic as the WordPress pages). Updates 10× a second, paused in background tabs.
const els = document.querySelectorAll<HTMLElement>('[data-live]');
if (els.length) {
  const t0 = performance.now();
  const slow = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n: number, cents: boolean) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  const tick = () => {
    if (document.hidden) return;
    const secs = (performance.now() - t0) / 1000;
    els.forEach((el) => {
      const cents = el.dataset.cents !== 'false';
      const out = el.querySelector('[data-arrival]');
      if (out) out.textContent = fmt(secs * Number(el.dataset.rate), cents);
      const car = el.querySelector<HTMLElement>('[data-career]');
      if (car) {
        const s = Number(car.dataset.start), e = Number(car.dataset.end);
        const f = Math.max(0, Math.min(1, (Date.now() - s) / (e - s)));
        car.textContent = fmt(Number(car.dataset.base) + Number(car.dataset.annual) * f, cents);
      }
    });
  };
  tick();
  setInterval(tick, slow ? 1000 : 100);
  document.addEventListener('visibilitychange', tick);
}
