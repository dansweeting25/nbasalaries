// Team pages: scripts/port-snapshot/teams__*.html → src/data/teams/<slug>.json
import fs from 'node:fs';
import { SNAP, load, write, meta, clean, chip, text, slugOf, teamId } from './lib.mjs';

const comp = ($, k) => $(`.nst-component-${k}`).first();
const paras = ($, el) => $(el).children('p').not('.nba-unified-hint').map((_, x) => clean($, x)).get().join('');
const headingFor = ($, el) => text($(el).closest('section').find('h2').first().text());
// Rich-text paragraphs that sit in a section next to (not inside) its component.
const prose = ($, el) => $(el).closest('section').children('.bde-shortcode').filter((_, d) => !$(d).find('.nst').length).map((_, d) => $(d).children().map((_, x) => clean($, x)).get().join('')).get().join('');

function team(slug) {
  const { $ } = load('teams__' + slug);
  const t = { slug, meta: meta($) };
  t.wpId = Number(($('body').attr('class') || '').match(/postid-(\d+)/)?.[1]) || null;
  const accent = $('#nba-team-accent').html() || $('style').filter((_, s) => /--nba-team-accent/.test($(s).html() || '')).first().html() || '';
  t.accent = accent.match(/--nba-team-accent:([^;}]+)/)?.[1]?.trim() || null;

  const hero = comp($, 'hero');
  t.name = text(hero.find('h1').text()).replace(/ Salaries$/, '');
  t.h1 = text(hero.find('h1').text());
  const hp = hero.find('.nst-hero > div > p');
  t.tagline = text(hp.eq(0).text());
  t.group = text(hero.find('.nst-meta').text());
  t.nbaTeamId = teamId(hero.find('img').attr('src'));

  const m = comp($, 'metrics');
  t.stats = m.find('.nst-stats > div').map((_, d) => {
    const s = $(d).find('small');
    const ch = s.find('.nlt-d');
    const sc = s.clone(); sc.find('.nlt-d').remove();
    const o = { label: text($(d).find('span').first().text()), value: text($(d).find('strong').text()), note: text(sc.text()) };
    if (ch.length) o.change = chip($, ch);
    return o;
  }).get();
  t.snapshotNote = text(m.find('.nst-note').text());

  const h = comp($, 'history');
  t.history = {
    heading: headingFor($, h), intro: paras($, h),
    tabs: h.find('.nst-chart-tabs button').map((_, b) => text($(b).text())).get(),
    seasons: JSON.parse(h.find('[data-history]').attr('data-history') || '[]'),
    changes: h.find('.nst-bar-button').map((_, b) => [[text($(b).find('strong').text()), chip($, $(b).find('.nlt-d')) || text($(b).find('small').text())]]).get(),
    note: text(h.find('p.nst-note').text()),
  };

  const r = comp($, 'roster');
  const rosterSlugs = (el) => $(el).find('tr.nlt-row a.nlt-who').map((_, a) => slugOf($(a).attr('href'))).get();
  const extra = r.find('details.nst-accordion').first();
  t.roster = {
    heading: headingFor($, r), intro: r.children('p').first().length ? clean($, r.children('p').first()) : '',
    players: rosterSlugs(r.children('.nlt')),
    extra: extra.length ? { summary: text(extra.find('summary').first().text()), summaryParts: extra.find('summary').first().children().map((_, x) => text($(x).text())).get(), note: extra.children('p').map((_, x) => clean($, x)).get().join('') + extra.find('.nst-extra').children('p').map((_, x) => clean($, x)).get().join(''),
      players: extra.find('.nst-extra > div').map((_, d) => { const a = $(d).find('a.nst-player'); const nm = a.children('span').last().clone(); nm.find('small').remove(); return { slug: slugOf(a.attr('href')), name: text(nm.text()), pos: text(a.find('small').text()), nba: (a.find('img').attr('src') || '').match(/\/(\d+)\.png/)?.[1] || null, type: text($(d).children('span').text()), salary: text($(d).children('b').text()) }; }).get() } : null,
    after: r.children('p').slice(1).map((_, x) => clean($, x)).get().join(''),
  };

  const card = (a) => ({ slug: slugOf($(a).attr('href')), value: text($(a).find('.nlc-value').text()), label: text($(a).find('.nlc-copy small').first().text()), change: chip($, $(a).find('.nlt-d')) });
  const dv = comp($, 'division');
  t.division = { heading: headingFor($, dv), intro: paras($, dv), teams: dv.find('a.nlc-card').map((_, a) => card(a)).get() };

  const c = comp($, 'cap');
  const tax = c.find('.nst-tax-panel');
  t.cap = {
    heading: headingFor($, c),
    prose: prose($, c),
    intro: c.children('p').first().length ? clean($, c.children('p').first()) : '',
    thresholds: c.find('.nst-threshold-grid > div').map((_, d) => {
      const p = $(d).find('p');
      const sm = text(p.find('small').text());
      const pc = p.clone(); pc.find('small').remove();
      return { label: text($(d).find('h3').text()), value: text($(d).find('strong').text()), fill: Number(($(d).find('.nst-threshold-track i').attr('style') || '').match(/width:([\d.]+)/)?.[1] ?? 0), status: text(pc.text()), basis: sm };
    }).get(),
    tax: tax.length ? {
      heading: text(tax.find('h3').first().text()),
      bill: text(tax.find('.nst-tax-summary strong').text()), rate: text(tax.find('.nst-tax-summary span').text()),
      text: tax.children('p').not('.nst-note').map((_, x) => clean($, x)).get().join(''),
      history: tax.find('.nst-tax-history span').map((_, s) => [[text($(s).find('b').text()), text($(s).clone().children('b').remove().end().text())]]).get(),
      note: tax.children('p.nst-note').map((_, x) => clean($, x)).get().join(''),
      bandsTitle: text(tax.find('details summary').text()),
      bands: tax.find('.nst-tax-bands > div').map((_, b) => [$(b).children().map((_, x) => text($(x).text())).get()]).get(),
    } : null,
    after: c.children().filter((i, e) => i > 0 && !$(e).is('.nst-threshold-grid,.nst-tax-panel')).map((_, x) => clean($, x)).get().join(''),
  };

  const e = comp($, 'eras');
  t.eras = {
    heading: headingFor($, e),
    items: e.find('details.nst-accordion').map((_, d) => ({ title: text($(d).find('summary').text()), html: $(d).children().not('summary').map((_, x) => clean($, x)).get().join('') })).get(),
    after: e.children().not('details').map((_, x) => clean($, x)).get().join(''),
  };

  const k = comp($, 'contracts');
  t.contracts = {
    heading: headingFor($, k),
    prose: prose($, k),
    lead: paras($, k),
    legend: k.find('.nlf-legend li').map((_, li) => [[($(li).find('i').attr('class') || '').trim(), text($(li).text())]]).get(),
    seasons: k.find('thead th').slice(1).map((_, th) => text($(th).text())).get(),
    rows: k.find('tbody tr').map((_, tr) => {
      const a = $(tr).find('th a');
      return [{
        slug: slugOf(a.attr('href')), name: text(a.find('span').last().clone().children('small').remove().end().text()), pos: text(a.find('small').text()),
        cells: $(tr).find('td').map((_, td) => {
          const d = $(td).find('details');
          if (!d.length) return [null];
          const kind = (d.attr('class') || '').match(/nst-c-(\w+)/)?.[1] || 'g';
          const sum = d.find('summary').clone(); const badge = text(sum.find('b').text()); sum.find('b').remove();
          return [{ kind, value: text(sum.text()), badge, detail: d.find('p').html().split(/<br\s*\/?>/).map((x) => text(x.replace(/<[^>]+>/g, ''))).filter(Boolean) }];
        }).get(),
      }];
    }).get(),
    after: k.children('p').slice(1).map((_, x) => clean($, x)).get().join(''),
  };

  const f = comp($, 'future');
  t.future = {
    heading: headingFor($, f), intro: paras($, f),
    seasons: f.find('details.nst-future-card').map((_, d) => {
      const s = $(d).find('summary');
      return [{
        season: text(s.find('span').first().text()), value: text(s.find('strong').text()), rank: text(s.find('b').text()),
        list: $(d).find('ol li').map((_, li) => [[slugOf($(li).find('a').attr('href')), text($(li).find('b').text())]]).get(),
      }];
    }).get(),
  };

  const p = comp($, 'peers');
  t.peers = { heading: headingFor($, p), intro: paras($, p), rows: p.find('a.nlp-row').map((_, a) => ({ slug: slugOf($(a).attr('href')), value: text($(a).find('.nlp-val b').text()), bar: Number(($(a).find('.nlp-bar i').attr('style') || '').match(/width:([\d.]+)/)?.[1] ?? 0), change: chip($, $(a).find('.nlt-d')) })).get() };

  const tt = comp($, 'topteams');
  t.topTeams = { heading: headingFor($, tt), teams: tt.find('a.nlc-card').map((_, a) => card(a)).get() };

  const q = comp($, 'faq');
  t.faq = {
    heading: headingFor($, q),
    items: q.find('details.nst-accordion').map((_, d) => ({ q: text($(d).find('summary').text()), a: $(d).children().not('summary').map((_, x) => clean($, x)).get().join('') })).get(),
  };
  const refs = $('main summary').filter((_, s) => text($(s).text()) === 'Data References').parent();
  t.footnote = refs.length ? clean($, refs.prevAll('p').first()) : '';
  t.references = refs.find('li a').map((_, a) => ({ href: $(a).attr('href'), text: text($(a).text()) })).get();
  return t;
}

const slugs = fs.readdirSync(SNAP).filter((f) => f.startsWith('teams__')).map((f) => f.slice(7, -5)).sort();
fs.rmSync('src/data/teams', { recursive: true, force: true });
for (const s of slugs) write(`teams/${s}.json`, team(s));
console.log('teams', slugs.length);
