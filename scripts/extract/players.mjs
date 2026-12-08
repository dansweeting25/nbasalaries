// Player pages: scripts/port-snapshot/players__*.html → src/data/players/<slug>.json
import fs from 'node:fs';
import { SNAP, load, write, meta, clean, inner, chip, text, slugOf, nbaId, num } from './lib.mjs';

const fin = ($, k) => $(`[data-nba-fin="${k}"]`).first();

function stat($, el) {
  const e = $(el);
  const o = { label: text(e.find('.nf-label').text()), value: text(e.find('.nf-value').text()) };
  const c = e.find('.nf-change').first();
  if (c.length) o.change = chip($, c);
  const r = text(e.find('.nf-rank').text());
  if (r) o.note = r;
  return o;
}

function carousel($, el) {
  const e = $(el);
  if (!e.length || !e.find('.nf-player-card').length) return null;
  const cta = e.find('.nf-carousel-cta').first();
  return {
    heading: text(e.find('.nf-carousel-heading h2').text()),
    cta: { href: cta.attr('href'), text: text(cta.find('span').first().text()) },
    players: e.find('.nf-player-card').map((_, c) => slugOf($(c).find('.nf-card-cta').attr('href'))).get(),
  };
}

function dl($, el) {
  const out = [];
  $(el).find('dt').each((_, dt) => out.push([text($(dt).text()), text($(dt).next('dd').text())]));
  return out;
}

export function player(slug) {
  const { $ } = load('players__' + slug);
  const p = { slug, meta: meta($) };
  p.name = text($('h1').first().text());
  p.wpId = num(($('body').attr('class') || '').match(/postid-(\d+)/)?.[1]);
  const accent = $('#nba-team-accent').html() || '';
  p.accent = accent.match(/--nba-team-accent:([^;]+)/)?.[1] || '#1d428a';
  p.accentText = accent.match(/--nba-team-text:([^;]+)/)?.[1] || p.accent;
  p.headshot = $('link[rel="preload"][as="image"]').attr('href') || p.meta.og?.['og:image'] || null;
  p.nbaId = nbaId(p.headshot);

  const team = fin($, 'team').find('a.nf-team-link');
  p.team = team.length ? { slug: slugOf(team.attr('href')), name: text(team.text()) } : null;
  p.identity = fin($, 'identity').find('.nf-identity span').map((_, s) => text($(s).text())).get();

  const t = fin($, 'ticker');
  const tk = t.find('.nf-ticker');
  p.ticker = {
    rate: num(tk.attr('data-rate')), base: num(tk.attr('data-base')), annual: num(tk.attr('data-annual')),
    start: num(tk.attr('data-start')), end: num(tk.attr('data-end')),
    labels: tk.find('span').map((_, s) => text($(s).text())).get(),
    career: text(tk.find('[data-career]').text()),
    note: inner($, t.find('details p').first()),
    sources: t.find('details a').map((_, a) => ({ href: $(a).attr('href'), text: text($(a).text()) })).get(),
  };

  const m = fin($, 'metrics');
  p.metrics = { heading: text(m.find('h2').text()), stats: m.find('.nf-stat').map((_, s) => stat($, s)).get() };

  p.graphHeading = text($('#salary-history > h2, #salary-history h2.bde-heading').first().text());
  p.graphIntro = inner($, fin($, 'graph_intro'));
  const g = fin($, 'graph');
  p.graph = g.find('.nf-chart-point').map((_, c) => {
    const d = JSON.parse($(c).attr('data-detail'));
    const o = { season: d.year, team: d.team, teamSlug: slugOf(d.url), color: d.color, salary: d.salary, cap: d.cap, payroll: d.payroll };
    if (d.draft) o.draft = d.draft;
    if (d.status) o.status = d.status;
    o.delta = d.delta;
    return o;
  }).get();
  p.graphTitle = text(g.find('.nf-chart-heading').text());

  p.teamCarousel = carousel($, fin($, 'top_carousel'));
  p.leagueCarousel = carousel($, fin($, 'team_carousel'));

  const h = fin($, 'history');
  p.history = {
    heading: text(h.find('h2').first().text()),
    intro: h.children('p').not('.nf-scroll-hint').map((_, x) => clean($, x)).get().join(''),
    stints: h.find('details.nf-era').map((_, d) => {
      const e = $(d);
      const s = {
        years: text(e.find('.nf-era-years').text()),
        team: text(e.find('.nf-team-full').text()),
        short: text(e.find('.nf-team-short').text()),
        tagline: text(e.find('.nf-stint-tagline').text()),
        range: text(e.find('.nf-range').text()),
        facts: e.find('.nf-era-meta > span').map((_, x) => { const b = $(x).find('b'); const k = text(b.text()); b.remove(); return [[k, text($(x).text())]]; }).get(),
        context: inner($, e.find('.nf-era-context')),
        rows: e.find('tbody tr').map((_, r) => {
          const td = $(r).find('td');
          const cell = (i) => { const c = td.eq(i); const ch = c.find('.nf-change'); const cc = c.clone(); cc.find('.nf-change').remove(); return { v: text(cc.text()), n: num(c.attr('data-value')), ch: ch.length ? chip($, ch) : null }; };
          return [{
            season: text(td.eq(0).text()), age: text(td.eq(1).text()),
            team: slugOf(td.eq(2).find('a').attr('href')), short: text(td.eq(2).text()),
            salary: cell(3), cap: cell(4), payroll: cell(5),
          }];
        }).get(),
      };
      if ('open' in (d.attribs || {})) s.open = true;
      const status = text(e.find('.nf-future-label, .nf-era-status').text());
      if (status) s.status = status;
      return s;
    }).get(),
    sources: h.children('details').not('.nf-era').map((_, x) => clean($, x)).get().join(''),
  };

  const section = (id, cls) => {
    const sec = $('#' + id);
    return { heading: text(sec.find('h2.bde-heading').first().text()), html: sec.find(cls).map((_, x) => inner($, x)).get().join('') };
  };
  p.salary = section('salary', '.bde-f-text-506-151');
  p.salary.sources = inner($, fin($, 'salary_sources'));
  const wn = fin($, 'whats_next');
  p.whatsNext = { heading: text(wn.find('h3').text()), html: wn.children('p').map((_, x) => clean($, x)).get().join('') };
  const tm = fin($, 'time');
  p.time = { heading: text(tm.find('h2').text()), intro: tm.children('p').map((_, x) => clean($, x)).get().join(''), stats: tm.find('.nf-stat').map((_, s) => stat($, s)).get() };
  p.contract = section('contract', '.bde-f-text-506-154');
  const pr = fin($, 'proportions');
  p.proportions = {
    heading: text(pr.find('h3').first().text()),
    donuts: pr.find('figure').map((_, f) => {
      const d = $(f).find('.nf-donut');
      const span = d.find('span').first().clone(); span.find('.nf-change').remove();
      return { label: text($(f).find('figcaption').text()), share: num((d.attr('style') || '').match(/--share:([\d.]+)/)?.[1]), value: text(span.text()), change: chip($, d.find('.nf-change')) };
    }).get(),
    copy: pr.find('.nf-proportion-copy p').map((_, x) => clean($, x)).get().join(''),
    sources: pr.find('details').map((_, x) => clean($, x)).get().join(''),
  };
  const c = fin($, 'contract');
  const slides = {};
  c.find('.nf-slide').each((_, s) => {
    const a = $(s).find('.nf-deal');
    slides[$(s).attr('data-panel')] = { title: text(a.find('.nf-deal-title').text()), value: text(a.find('.nf-value').text()), facts: dl($, a) };
  });
  const buttons = c.find('.nf-switch button').map((_, b) => ({ label: text($(b).text()), panel: $(b).attr('data-slide'), pressed: $(b).attr('aria-pressed') === 'true' })).get();
  p.cards = buttons.map((b) => ({ label: b.label, active: b.pressed, ...slides[b.panel] }));

  p.worth = section('net-worth', '.bde-f-text-506-156');
  const w = fin($, 'worth').find('.nf-stat');
  p.worth.stat = w.length ? stat($, w) : null;
  p.worth.sources = inner($, fin($, 'worth_sources'));
  p.why = section('why', '.bde-f-text-506-158');
  p.why.sources = inner($, fin($, 'why'));
  const me = fin($, 'methodology');
  p.methodology = { heading: text(me.find('h2').text()), summary: text(me.find('summary').text()), html: me.find('details > p').map((_, x) => clean($, x)).get().join('') };
  return p;
}

const slugs = fs.readdirSync(SNAP).filter((f) => f.startsWith('players__')).map((f) => f.slice(9, -5)).sort();
const index = [];
fs.rmSync('src/data/players', { recursive: true, force: true });
for (const slug of slugs) {
  const p = player(slug);
  write(`players/${slug}.json`, p);
  index.push(slug);
}
console.log('players', index.length);
