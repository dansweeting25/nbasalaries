// Live money counters. [data-live] holds a rate in dollars per second; its [data-arrival] output counts from when
// the page opened, ticks off things that money would buy ([data-buy]) and compares a typical US worker
// ([data-worker], $63,000 a year). [data-career] counts a season's pay accruing between data-start and data-end on
// top of data-base (same arithmetic as the WordPress pages), with the share of the season paid so far.
// Updates 10× a second, paused in background tabs.
const els = document.querySelectorAll<HTMLElement>('[data-live]');
const BUYS: [string, number][] = [
  ['a coffee', 5], ['a hot dog at the arena', 8], ['a movie ticket', 15], ['a large pizza', 25], ['a video game', 70],
  ['an NBA jersey', 130], ['a pair of sneakers', 180], ['a games console', 500], ['a new phone', 1000],
  ["a month's rent", 2000], ['a family holiday', 6000], ['a used car', 25000],
];
const WORKER = 63000 / (365 * 86400);
if (els.length) {
  const t0 = performance.now();
  const slow = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n: number, cents: boolean) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  const left = (s: number) => (s < 60 ? `${Math.ceil(s)}s to go` : s < 3600 ? `${Math.ceil(s / 60)} min to go` : `${(s / 3600).toFixed(1)} h to go`);
  const state = new Map<HTMLElement, number>();
  const tick = () => {
    if (document.hidden) return;
    const secs = (performance.now() - t0) / 1000;
    els.forEach((el) => {
      const cents = el.dataset.cents !== 'false';
      const rate = Number(el.dataset.rate);
      const earned = secs * rate;
      const out = el.querySelector('[data-arrival]');
      if (out) out.textContent = fmt(earned, cents);
      const w = el.querySelector('[data-worker]');
      if (w) w.textContent = fmt(secs * WORKER, true);
      const buy = el.querySelector<HTMLElement>('[data-buy]');
      if (buy) {
        let i = state.get(buy) ?? 0;
        const got = buy.querySelector('[data-buy-got]')!;
        while (i < BUYS.length && earned >= BUYS[i][1]) {
          const li = document.createElement('li');
          li.textContent = BUYS[i][0].replace(/^an? /, '').replace(/^./, (c) => c.toUpperCase());
          got.append(li);
          if (got.childElementCount > 5) got.firstElementChild?.remove();
          i++;
        }
        state.set(buy, i);
        const next = BUYS[i];
        if (next) {
          const prev = i ? BUYS[i - 1][1] : 0;
          buy.querySelector('[data-buy-name]')!.textContent = `${next[0]} (${fmt(next[1], false)})`;
          buy.querySelector('[data-buy-left]')!.textContent = left((next[1] - earned) / rate);
          buy.querySelector<HTMLElement>('[data-buy-bar]')!.style.setProperty('--f', String((earned - prev) / (next[1] - prev)));
        }
      }
      const car = el.querySelector<HTMLElement>('[data-career]');
      if (car) {
        const s = Number(car.dataset.start), e = Number(car.dataset.end);
        const f = Math.max(0, Math.min(1, (Date.now() - s) / (e - s)));
        car.textContent = fmt(Number(car.dataset.base) + Number(car.dataset.annual) * f, cents);
        const pct = el.querySelector('[data-season-pct]');
        if (pct) pct.textContent = (f * 100).toFixed(f < .1 ? 3 : 2) + '%';
        el.querySelector<HTMLElement>('[data-season-bar]')?.style.setProperty('--f', String(f));
      }
    });
  };
  tick();
  setInterval(tick, slow ? 1000 : 100);
  document.addEventListener('visibilitychange', tick);
}
