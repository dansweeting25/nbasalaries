// Recalculates every stored figure that depends on rosters and contracts, after src/data has been edited by hand:
// team payrolls, ranks, cap shares, tax bills, future commitments, the league lists on every team page, each
// player's payroll share and ranks, and the headline figures on the home, teams and article pages.
//
//   node scripts/refresh.mjs                  write the changes
//   node scripts/refresh.mjs --check          list what would change, write nothing (exit 1 if anything would)
//
// What it reads (edit these for a trade, signing, waiver or extension):
//   league.json players      team and salary (cash) of each player
//   teams/<slug>.json        contracts.rows (cap charge by season), roster.extra (two-way players)
//   league.json teams        details: Dead Cap, Cap Holds
//   scripts/team-adjustments.json   what tax and apron salary add to cap payroll, by team
// Written copy (salary, contract and "why" sections, team paragraphs) is not generated. The script swaps payroll
// figures, shares and rank words inside it, leaves the rest of the wording alone, and prints a "by hand" line for
// anything that needs rewriting, such as a new top three on a team page.
import fs from 'node:fs';

const CHECK = process.argv.includes('--check');
const D = new URL('../src/data/', import.meta.url);
const read = (p) => JSON.parse(fs.readFileSync(new URL(p, D), 'utf8'));
const files = (dir) => fs.readdirSync(new URL(dir, D)).filter((f) => f.endsWith('.json'));
const CAP = 164_961_000, TAX = 200_428_000, A1 = 209_015_000, A2 = 221_686_000, CAP_PREV = 154_647_000;
const SEASON = '2026-27';

const league = read('league.json');
const teams = Object.fromEntries(files('teams').map((f) => [f.slice(0, -5), read(`teams/${f}`)]));
const players = Object.fromEntries(files('players').map((f) => [f.slice(0, -5), read(`players/${f}`)]));
const adjust = JSON.parse(fs.readFileSync(new URL('team-adjustments.json', import.meta.url), 'utf8'));
const pages = Object.fromEntries(files('pages').map((f) => [f.slice(0, -5), read(`pages/${f}`)]));
const articles = Object.fromEntries(files('articles').map((f) => [f.slice(0, -5), read(`articles/${f}`)]));
const before = { pages: map(pages, JSON.stringify), articles: map(articles, JSON.stringify), league: JSON.stringify(league), teams: map(teams, JSON.stringify), players: map(players, JSON.stringify) };

function map(o, fn) { return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fn(v)])); }
const num = (s) => Number(String(s ?? '').replace(/[^\d.]/g, '')) || 0;
const each = (o, fn) => { for (const k in o) { if (typeof o[k] === 'string') o[k] = fn(o[k]); else if (o[k] && typeof o[k] === 'object') each(o[k], fn); } };
const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
const M = (v) => `$${(Math.round(v / 1e4) / 100).toFixed(2)}M`;
const mil = (v) => `$${(Math.round(v / 1e4) / 100).toFixed(2)} million`;
const short = (v) => (Math.abs(v) >= 1e6 ? M(v) : `$${Math.round(v / 1e3)}k`);
const pct = (v, d = 2) => `${v.toFixed(d)}%`;
const signed = (d, f) => ({ text: `${d >= 0 ? '+' : '−'}${f(Math.abs(d))}`, dir: d > 0 ? 'up' : 'down' });
const p14 = (v) => Number(v.toPrecision(14)); // stored shares keep 14 significant figures
const ONES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
const ord = (k) => (k <= 20 ? ONES[k - 1] : k === 30 ? 'thirtieth' : `twenty-${ONES[k - 21]}`);
const byHand = [];
const cellCap = (c) => (c ? num(c.detail[0].split(' ')[0]) : 0);

// ---- Teams ------------------------------------------------------------------------------------------------------
const T = {};
for (const lt of league.teams) {
  const t = teams[lt.slug];
  const d = Object.fromEntries(lt.details.map((x) => [x.k, x]));
  const rows = t.contracts.rows;
  const active = rows.reduce((s, r) => s + cellCap(r.cells[0]), 0);
  const dead = num(d['Dead Cap'].v), prev = num(d['Cap Payroll 2025-26'].v), holds = num(d['Cap Holds'].v);
  const a = adjust[lt.slug] || {};
  const payroll = active + dead;
  const top = [...rows].sort((x, y) => cellCap(y.cells[0]) - cellCap(x.cells[0]));
  const top3 = top.slice(0, 3).reduce((s, r) => s + cellCap(r.cells[0]), 0) / active * 100;
  const future = [1, 2, 3].map((i) => rows.reduce((s, r) => s + cellCap(r.cells[i]), 0));
  T[lt.slug] = { lt, t, d, active, dead, prev, holds, payroll, tax: payroll + (a.tax || 0), apron: payroll + (a.apron || 0), top, top3, future };
}
const all = Object.values(T);
const byPayroll = [...all].sort((a, b) => b.payroll - a.payroll);
const byActive = [...all].sort((a, b) => b.active - a.active);

// Luxury tax: marginal bands of $6,064,000. First two columns are the band, then the rate for each status.
const RATES = { standard: [1, 1.25, 3.5, 4.75], repeater: [3, 3.25, 5.5, 6.75] };
const BAND = 6_064_000;
function taxBill(over, repeater) {
  const bands = [];
  for (let i = 0, left = over; left > 0; i++, left -= BAND) {
    const base = RATES[repeater ? 'repeater' : 'standard'];
    const rate = i < 4 ? base[i] : base[3] + 0.5 * (i - 3);
    const amt = Math.min(left, BAND);
    bands.push([i * BAND, i * BAND + amt, rate, amt * rate]);
  }
  return { bands, total: bands.reduce((s, b) => s + b[3], 0) };
}

for (const x of all) {
  const { lt, t, d, active, dead, prev, payroll } = x;
  const was = { active: num(d['Active Roster Payroll'].v), payroll: lt.payroll, rank: Number(t.stats[0].note.match(/#(\d+)/)[1]), lines: t.cap.thresholds.map((h) => h.status), count: t.roster.players.length + (t.roster.extra?.players?.length || 0) };
  x.was = was;
  const change = payroll - prev;
  const share = (payroll / CAP) * 100;
  const pp = share - (prev / CAP_PREV) * 100;
  const chg = signed(change, short), ppc = signed(pp, (v) => `${v.toFixed(2)} pp`);
  const over = x.tax - TAX;
  const repeater = /repeater/i.test(t.cap.tax?.rate || '');
  const bill = over > 0 ? taxBill(over, repeater) : null;
  x.bill = bill ? bill.total : 0;
  // Directory row
  lt.payroll = payroll; lt.change = change;
  lt.changeChip = { ...chg, title: 'vs 2025-26' };
  lt.cap = pct(share); lt.capChip = ppc;
  lt.tax = bill ? M(bill.total) : lt.tax && !/\d/.test(lt.tax) ? lt.tax : 'None';
  lt.dead = dead ? short(dead) : 'None';
  lt.top = { name: x.top[0].name, value: M(cellCap(x.top[0].cells[0])) };
  const set = (k, v, ch) => { if (d[k]) { d[k].v = v; if (ch) d[k].ch = ch; } };
  set(`Cap Payroll ${SEASON}`, usd(payroll), { ...chg, title: 'vs 2025-26' });
  set('Share of Salary Cap', pct(share), ppc);
  set('Active Roster Payroll', usd(active));
  set('Tax Salary', usd(x.tax));
  set('Versus Tax Line', `${short(Math.abs(over))} ${over >= 0 ? 'Above' : 'Below'}`);
  set('Est. Luxury-Tax Bill', bill ? usd(bill.total) : 'None');
  set('Top Salary', `${lt.top.name} · ${lt.top.value}`);
  // Team page: headline stats
  const st = t.stats;
  st[0].value = M(active); st[0].note = `#${byActive.indexOf(x) + 1} of 30 NBA teams`;
  st[1].value = M(payroll); st[1].change = chg;
  st[2].value = pct(share); st[2].change = ppc;
  st[3].value = pct(x.top3);
  const cur = t.history.seasons[t.history.seasons.length - 1];
  cur.payroll = payroll;
  const lastCh = t.history.changes[t.history.changes.length - 1];
  if (lastCh[1] && typeof lastCh[1] === 'object') Object.assign(lastCh[1], chg);
  // Roster order: biggest cap charge first in the contract grid, best paid first in the table.
  const cash = (s) => league.players.find((p) => p.slug === s)?.salary ?? 0;
  const n = t.contracts.rows.length;
  t.roster.intro = t.roster.intro.replace(/have \d+ standard contracts in this snapshot, with \$[\d.]+M/, `have ${n} standard contracts in this snapshot, with ${M(active)}`)
    .replace(/<p>(.*?)\. [^.]*? carries the largest cap hit at \$[\d.]+M\.<\/p>/, (m) => m)
    .replace(/([^.>]+?) carries the largest cap hit at \$[\d.]+M/, ` ${x.top[0].name} carries the largest cap hit at ${M(cellCap(x.top[0].cells[0]))}`);
  const want = new Set(t.contracts.rows.map((r) => r.slug));
  const kept = t.roster.players.filter((s) => want.has(s));
  for (const s of want) if (!kept.includes(s)) { const i = kept.findIndex((k) => cash(k) < cash(s)); kept.splice(i < 0 ? kept.length : i, 0, s); }
  t.roster.players = kept;
  for (const e of t.roster.extra?.players || []) { const p = league.players.find((q) => q.slug === e.slug); if (p?.salary) e.salary = usd(p.salary); }
  if (t.roster.extra?.players) { const k = t.roster.extra.players.length; t.roster.extra.summary = `Two-Way and Other Roster Contracts ${k} Player${k === 1 ? '' : 's'}`; t.roster.extra.summaryParts = [`${k} Player${k === 1 ? '' : 's'}`]; }
  // Cap and tax
  t.cap.intro = t.cap.intro.replace(/standard roster accounts for \$[\d.]+M\. Add \$[\d.]+M in dead cap to reach \$[\d.]+M/, `standard roster accounts for ${M(active)}. Add ${M(dead)} in dead cap to reach ${M(payroll)}`);
  const line = (v, l) => `${M(Math.abs(v - l))} ${v >= l ? 'above' : 'below'}`;
  [[payroll, CAP], [x.tax, TAX], [x.apron, A1], [x.apron, A2]].forEach(([v, l], i) => { const h = t.cap.thresholds[i]; h.status = line(v, l); h.fill = Math.min(100, p14((v / l) * 100)); });
  // Figures inside the written paragraph, page title and description
  {
    const word = (v) => v.replace('M', ' million');
    const now = t.cap.thresholds.map((h) => h.status), swap = {
      [mil(was.payroll)]: mil(payroll), [mil(was.active)]: mil(active), [mil(was.payroll - was.active)]: mil(dead),
      [mil(Math.abs(was.payroll - CAP))]: mil(Math.abs(payroll - CAP)),
    };
    was.lines.forEach((l, i) => { if (i) swap[word(l.split(' ')[0])] = word(now[i].split(' ')[0]); });
    const old = t.cap.prose;
    t.cap.prose = old.replace(/\$[\d.]+ million/g, (m) => swap[m] || m);
    const m1 = (v) => `$${(v / 1e6).toFixed(1)}M`, swapMeta = { [usd(was.active)]: usd(active), [M(was.active)]: M(active), [m1(was.active)]: m1(active), [usd(Math.abs(was.active - CAP))]: usd(Math.abs(active - CAP)) };
    const size = n + (t.roster.extra?.players?.length || 0), rk = byActive.indexOf(x) + 1;
    each(t.meta, (v) => v.replace(/\$[\d,.]*\dM?/g, (m) => swapMeta[m] || m).replace(new RegExp(`\\brank ${ord(was.rank)} in the NBA`), `rank ${ord(rk)} in the NBA`).replace(/\b(all|All) \d+ (?=[A-Z][\w ]+ salaries|contracts)/, `$1 ${size} `));
    if (was.lines.some((l, i) => l.split(' ')[1] !== now[i].split(' ')[1])) byHand.push(`teams/${lt.slug}: crossed a cap, tax or apron line (${now.join(', ')})`);
    const three = x.top.slice(0, 3), miss = three.filter((r) => !t.cap.prose.includes(mil(cellCap(r.cells[0]))) && !t.cap.prose.includes(mil(cash(r.slug))));
    // The share quoted there is of the three amounts it quotes, which can be cash salaries or cap charges.
    const quoted = three.reduce((k, r) => k + (t.cap.prose.includes(mil(cellCap(r.cells[0]))) ? cellCap(r.cells[0]) : cash(r.slug)), 0);
    t.cap.prose = t.cap.prose.replace(/([\d.]+)(?=%(?:<\/strong>)? of the roster total)/, (m) => (Math.abs(m - (quoted / active) * 100) < 0.11 ? m : ((quoted / active) * 100).toFixed(1)));
    if (miss.length) byHand.push(`teams/${lt.slug}: cap.prose top three is now ${three.map((r) => `${r.name} ${mil(cellCap(r.cells[0]))}`).join(', ')}`);
  }
  if (t.cap.tax) {
    t.cap.tax.bill = M(x.bill);
    t.cap.tax.text = bill ? `<p>Based on ${usd(x.tax)} in tax salary, ${usd(over)} above the tax line. This is an estimate, not the final season-end assessment.</p>`
      : '<p>The recorded tax salary is below the tax line, so this snapshot produces no luxury-tax bill. This is an estimate, not the final season-end assessment.</p>';
    if (bill) t.cap.tax.bands = bill.bands.map(([lo, hi, r, amt]) => [`${M(lo)}–${M(hi)} above tax`, `$${r.toFixed(2)} per $1`, usd(amt)]);
    else if (t.cap.tax.bands) t.cap.tax.bands = [];
  }
  t.cap.after = t.cap.after.replace(/Cap holds: \$[\d.]+M/, `Cap holds: ${M(x.holds)}`);
  t.eras.after = t.eras.after.replace(/current roster puts [\d.]+% of active/, `current roster puts ${pct(x.top3)} of active`);
  for (const f of t.faq.items) {
    f.a = f.a.replace(/^<p>.*? has the largest current cap hit at \$[\d,]+\. (His|Their) listed cash salary is \$[\d,]+\./, (m, w) => `<p>${x.top[0].name} has the largest current cap hit at ${usd(cellCap(x.top[0].cells[0]))}. ${w} listed cash salary is ${usd(cash(x.top[0].slug))}.`)
      .replace(/active roster cap payroll is \$[\d,]+/, `active roster cap payroll is ${usd(active)}`)
      .replace(/cap charges equal [\d.]+% of/, `cap charges equal ${pct((active / CAP) * 100)} of`);
  }
}

// League lists stored on every team page
const card = (x) => ({ slug: x.lt.slug, value: M(x.payroll), label: `${SEASON} Cap Payroll`, change: x.lt.changeChip });
const futureRank = [0, 1, 2].map((i) => [...all].sort((a, b) => b.future[i] - a.future[i]));
for (const x of all) {
  const { t, lt } = x;
  t.division.teams = byPayroll.filter((y) => y.lt.division === lt.division && y !== x).map(card);
  t.peers.intro = t.peers.intro.replace(/rank #\d+ of 30/, `rank #${byPayroll.indexOf(x) + 1} of 30`);
  t.peers.rows = byPayroll.map((y) => ({ slug: y.lt.slug, value: M(y.payroll), bar: Math.round((y.payroll / byPayroll[0].payroll) * 1e4) / 100, change: y.lt.changeChip }));
  if (t.topTeams?.teams) t.topTeams.teams = byPayroll.slice(0, 6).map(card);
  t.future.seasons.forEach((s, i) => { s.value = M(x.future[i]); s.rank = `#${futureRank[i].indexOf(x) + 1} of 30`; s.list = futureRank[i].map((y) => [y.lt.slug, M(y.future[i])]); });
}
league.teams.sort((a, b) => b.payroll - a.payroll);
league.players.sort((a, b) => (b.salary ?? -1) - (a.salary ?? -1));

// ---- Players ----------------------------------------------------------------------------------------------------
const paid = league.players.filter((p) => p.salary != null).sort((a, b) => b.salary - a.salary || a.name.localeCompare(b.name));
const nbaRank = new Map();
paid.forEach((p, i) => nbaRank.set(p.slug, i && paid[i - 1].salary === p.salary ? nbaRank.get(paid[i - 1].slug) : i + 1));
for (const lp of league.players) {
  const p = players[lp.slug];
  if (!p || lp.salary == null) continue;
  const x = T[lp.team], share = (lp.salary / x.active) * 100;
  const mates = paid.filter((q) => q.team === lp.team);
  const inTeam = mates.findIndex((q) => q.salary === lp.salary) + 1;
  const st = p.metrics.stats;
  // Payroll figures, shares and the player's place on the payroll, inside the written copy
  {
    const row = x.t.contracts.rows.find((r) => r.slug === lp.slug), charge = row ? cellCap(row.cells[0]) : lp.salary, wasPlace = Number(st[2]?.note?.match(/^#(\d+) within (.+)$/)?.[1]);
    const mn = `$${(Math.round(x.active / 1e4) / 100).toFixed(2)}m`;
    for (const o of [p.salary, p.proportions]) {
      const k = 'html' in o ? 'html' : 'copy';
      o[k] = o[k].replace(/([\d.]+)%(<\/strong> of [^<]{3,40} <strong>)\$([\d.]+)m(?=<\/strong> payroll)/g, (m, sh, mid, pay) => {
        const near = [lp.salary, charge].sort((a, b) => Math.abs(a / pay / 1e4 - sh) - Math.abs(b / pay / 1e4 - sh))[0];
        const v = pct((near / x.active) * 100);
        return Math.abs(v.slice(0, -1) - sh) < 0.0051 && mn === `$${pay}m` ? m : `${v}${mid}${mn}`;
      }).replace(/\$[\d.]+m(?=<\/strong> payroll)/g, mn);
      // Older pages write the payroll out in full ("$220,838,432 active-roster base payroll").
      if (/active-roster base payroll/.test(o[k]) && x.was.active !== x.active) {
        o[k] = o[k].split(usd(x.was.active)).join(usd(x.active)).split(mil(x.was.active)).join(mil(x.active));
        for (const v of [lp.salary, charge]) o[k] = o[k].split(pct((v / x.was.active) * 100)).join(pct((v / x.active) * 100));
      }
    }
    if (wasPlace && wasPlace !== inTeam) {
      const old = p.salary.html;
      p.salary.html = old.replace(new RegExp(`\\b${ord(wasPlace)}\\b(?= (at|on|in|among) )`), ord(inTeam));
      if (old === p.salary.html && new RegExp(`\\b(${ONES.join('|')})\\b(?= (at|on) (the )?<a)`).test(old)) byHand.push(`players/${lp.slug}: salary copy, was #${wasPlace} at the club, now #${inTeam}`);
    }
  }
  if (/in the NBA$/.test(st[0].note)) st[0].note = `#${nbaRank.get(lp.slug)} in the NBA`;
  if (/ within /.test(st[2]?.note || '')) { st[2].value = pct(share); st[2].note = `#${inTeam} within ${x.lt.name}`; }
  const g = p.graph.find((q) => q.season === SEASON); if (g && /%/.test(g.payroll)) g.payroll = pct(share);
  for (const s of p.history.stints) for (const r of s.rows || []) if (r.season === SEASON && r.team === lp.team && /%/.test(r.payroll.v)) { r.payroll.v = pct(share); r.payroll.n = p14(share); }
  const dn = p.proportions?.donuts?.find((q) => /payroll/i.test(q.label)); if (dn) { dn.share = p14(share); dn.value = pct(share); }
  // Teammates, best paid first; an order that is already right (ties included) is left alone.
  const others = mates.filter((q) => q.slug !== lp.slug), pay = (l) => l.map((s) => others.find((q) => q.slug === s)?.salary).join();
  const best = others.slice(0, 12).map((q) => q.slug);
  if (pay(p.teamCarousel.players) !== pay(best) || new Set(p.teamCarousel.players).size !== best.length) p.teamCarousel.players = best;
}

// Roster inside each team page's schema: every player listed at the club, in name order.
for (const x of all) {
  const g = x.t.meta.ld['@graph'].find((q) => q['@type'] === 'SportsTeam');
  const on = league.players.filter((p) => p.team === x.lt.slug), url = (p) => `https://nbasalaries.com/players/${p.slug}/`;
  if (g && [...on.map(url)].sort().join() !== (g.athlete || []).map((q) => q.url).sort().join()) g.athlete = on.sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ '@type': 'Person', '@id': `${url(p)}#player`, name: p.name, url: url(p) }));
}

// ---- League-wide pages: home, teams, about and the highest-paid article -------------------------------------------
const cashes = paid.map((p) => p.salary);
const total = cashes.reduce((a, b) => a + b, 0), avg = total / cashes.length;
const median = (l) => { const o = [...l].sort((a, b) => a - b), k = o.length >> 1; return o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2; };
const bn = (v) => `$${(v / 1e9).toFixed(2)}B`;
const count = league.players.length, low = Math.min(...cashes), top5 = paid.slice(0, 5);
const twoWays = league.teams.reduce((k, t) => k + (teams[t.slug].roster.extra?.players?.length || 0), 0);
const bar = (href, name, v, of, sub, color) => ({ href, name, value: M(v), bar: Math.round((v / of) * 1e4) / 100, sub, color });
const names = (l) => `${l.slice(0, -1).join(', ')}, and ${l[l.length - 1]}`;
const ROOKIE_MIN = 1_357_763;
const minPaid = league.players.filter((p) => p.salary === ROOKIE_MIN).sort((a, b) => a.name.localeCompare(b.name));
const playerFigures = (s) => s
  .replace(/an average of <strong>\$[\d.]+M<\/strong>/, `an average of <strong>${M(avg)}</strong>`)
  .replace(/median salary is <strong>\$[\d.]+M<\/strong>/, `median salary is <strong>${M(median(cashes))}</strong>`)
  .replace(/ranges from \$[\d,]+ on a two-way/, `ranges from ${usd(low)} on a two-way`)
  .replace(/league’s \d+ players earn \$[\d.]+B combined/, `league’s ${count} players earn ${bn(total)} combined`)
  .replace(/top five earn \$[\d.]+M, or [\d.]+% of/, `top five earn ${M(top5.reduce((a, p) => a + p.salary, 0))}, or ${(top5.reduce((a, p) => a + p.salary, 0) / total * 100).toFixed(1)}% of`)
  .replace(/\d+ players are on exactly that figure, including .*?\.(?=<)/, `${minPaid.length} players are on exactly that figure, including ${names(minPaid.slice(0, 3).map((p) => p.name))}.`)
  .replace(/\d+ players are on two-way deals/, `${twoWays} players are on two-way deals`)
  .replace(/is \$[\d.]+M across the \d+ players in our database/, `is ${M(avg)} across the ${count} players in our database`)
  .replace(/much lower at \$[\d.]+M/, `much lower at ${M(median(cashes))}`)
  .replace(/league average salary of \$[\d.]+M/, `league average salary of ${M(avg)}`)
  .replace(/All \d+ NBA player salaries/, `All ${count} NBA player salaries`)
  .replace(/covering \d+ players and all 30 teams/, `covering ${count} players and all 30 teams`)
  .replace(/\| \$\d+k to \$[\d.]+M/, `| $${Math.round(low / 1e3)}k to $${(Math.round(paid[0].salary / 1e5) / 10).toFixed(1)}M`)
  .replace(/across (our|the) \d+ players( in our directory)? is (<strong>)?\$[\d.]+M(<\/strong>)? and the median is (<strong>)?\$[\d.]+M/, (m, w, d = '', a = '', b = '') => `across ${w} ${count} players${d} is ${a}${M(avg)}${b} and the median is ${a}${M(median(cashes))}`);
const block = (pg, type, title) => pg.blocks.find((b) => b.type === type && (!title || b.title.startsWith(title)));
const list = (pg) => pg.meta.ld['@graph'].find((q) => q['@type'] === 'ItemList');
{
  const h = pages.index;
  each(h, playerFigures);
  block(h, 'stats').items = [['Players', String(count)], ['Combined Salary', bn(total)], ['Average Salary', M(avg)], ['Median Salary', M(median(cashes))]];
  list(h).itemListElement = league.players.slice(0, 25).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `https://nbasalaries.com/players/${p.slug}/`, name: p.name }));
  const b5 = block(h, 'bars', 'Top 5 Salaries'), keep5 = pay5(b5.items.map((i) => i.href.split('/')[2]));
  const five = keep5 || top5;
  b5.items = five.map((p) => bar(`/players/${p.slug}/`, p.name, p.salary, five[0].salary, T[p.team].lt.name, T[p.team].lt.accent));
  block(h, 'bars', 'Lowest').items = minPaid.slice(0, 5).map((p) => bar(`/players/${p.slug}/`, p.name, p.salary, avg, T[p.team].lt.name, T[p.team].lt.accent));
  each(pages.about, playerFigures);
  each(pages['highest-paid-nba-players-2026-27'], playerFigures);
  each(articles['highest-paid-nba-players-2026-27'], playerFigures);
}
// The five best paid in the order the page already uses, if it is still right (three of them are tied).
function pay5(slugs) { const l = slugs.map((s) => paid.find((p) => p.slug === s)); return l.every(Boolean) && l.map((p) => p.salary).join() === top5.map((p) => p.salary).join() ? l : null; }
{
  const h = pages.teams, pr = byPayroll.map((x) => x.payroll), sum = pr.reduce((a, b) => a + b, 0);
  const div = (x) => `${x.lt.division} Division`, url = (x) => `/teams/${x.lt.slug}/`;
  const lowest = [...byPayroll].reverse().slice(0, 5), top = byPayroll.slice(0, 5);
  each(h.blocks, (s) => s
    .replace(/carry <strong>\$[\d.]+B<\/strong> in cap payroll for 2026-27, an average of <strong>\$[\d.]+M<\/strong> per team and a median of <strong>\$[\d.]+M<\/strong>/, `carry <strong>${bn(sum)}</strong> in cap payroll for 2026-27, an average of <strong>${M(sum / 30)}</strong> per team and a median of <strong>${M(median(pr))}</strong>`)
    .replace(/\d+ teams are above the tax line this season, while \d+ (is|are) still under the cap/, () => { const u = pr.filter((v) => v < CAP).length; return `${pr.filter((v) => v > TAX).length} teams are above the tax line this season, while ${u} ${u === 1 ? 'is' : 'are'} still under the cap`; })
    .replace(/The <strong>[^<]+<\/strong> carry the biggest payroll in 2026-27 at <strong>\$[\d,]+<\/strong>, ahead of .*?\.(?=<)/, `The <strong>${top[0].lt.name}</strong> carry the biggest payroll in 2026-27 at <strong>${usd(top[0].payroll)}</strong>, ahead of ${names(top.slice(1).map((x) => x.lt.name))}.`)
    .replace(/Those five alone account for \$[\d.]+B/, `Those five alone account for ${bn(top.reduce((a, x) => a + x.payroll, 0))}`)
    .replace(/The <strong>[^<]+<\/strong> run the smallest payroll in the league at <strong>\$[\d,]+<\/strong>, followed by .*?\.(?=<)/, `The <strong>${lowest[0].lt.name}</strong> run the smallest payroll in the league at <strong>${usd(lowest[0].payroll)}</strong>, followed by ${names(lowest.slice(1).map((x) => x.lt.name))}.`)
    .replace(/highest and lowest spending team is \$[\d.]+M/, `highest and lowest spending team is ${M(pr[0] - pr[29])}`));
  block(h, 'stats').items = [['Teams', '30'], ['Combined Payroll', bn(sum)], ['Average Payroll', M(sum / 30)], ['Median Payroll', M(median(pr))]];
  block(h, 'bars', 'Top 5').items = top.map((x) => bar(url(x), x.lt.name, x.payroll, pr[0], div(x), x.lt.accent));
  block(h, 'bars', 'Lowest').items = lowest.map((x) => bar(url(x), x.lt.name, x.payroll, pr[0], div(x), x.lt.accent));
  list(h).itemListElement = byPayroll.slice(0, 25).map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: `https://nbasalaries.com${url(x)}`, name: x.lt.name }));
}
// The snapshot date: when every roster was last checked against its source.
const SNAP = adjust._snapshot, NOW = `${SNAP}T12:00:00+00:00`;
for (const x of all) {
  for (const f of x.t.faq.items) f.a = f.a.replace(/in the \d{4}-\d\d-\d\d snapshot/, `in the ${SNAP} snapshot`);
  if (x.t.snapshotNote) x.t.snapshotNote = x.t.snapshotNote.replace(/(Offseason|Season) snapshot: \d{4}-\d\d-\d\d/, `Season snapshot: ${SNAP}`);
}
const longDate = new Date(NOW).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
for (const k of ['index', 'teams']) { const u = block(pages[k], 'updated'); if (u) u.date = longDate; }
// "Last updated" (page foot, schema and sitemap) moves with the figures: every file that changed gets the snapshot date.
const stamp = (now, was) => {
  if (JSON.stringify(now) === was) return;
  const m = now.meta; if (!m) return;
  if (m.og) m.og['article:modified_time'] = NOW;
  const pg = m.ld?.['@graph']?.find((q) => /^(WebPage|CollectionPage|Article)$/.test(q['@type'])); if (pg) pg.dateModified = NOW;
  if ('modified' in now) now.modified = NOW;
};
for (const [set, was] of [[teams, before.teams], [players, before.players], [pages, before.pages], [articles, before.articles]]) for (const k in set) stamp(set[k], was[k]);

// ---- Output -----------------------------------------------------------------------------------------------------
let n = 0;
const diff = (a, b, path = '') => {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diff(a[k], b[k], `${path}.${k}`));
  return [`${path}: ${JSON.stringify(a)?.slice(0, 110)} -> ${JSON.stringify(b)?.slice(0, 110)}`];
};
const out = (file, was, now) => {
  const s = JSON.stringify(now);
  if (s === was) return;
  n++;
  if (CHECK) { for (const l of diff(JSON.parse(was), now)) console.log(file, l); return; }
  const f = new URL(file, D), raw = fs.readFileSync(f, 'utf8');
  const indent = (raw.match(/^\{\n( +)/) || [])[1]?.length || 0;
  fs.writeFileSync(f, JSON.stringify(now, null, indent) + (raw.endsWith('\n') ? '\n' : ''));
};
out('league.json', before.league, league);
for (const k in teams) out(`teams/${k}.json`, before.teams[k], teams[k]);
for (const k in players) out(`players/${k}.json`, before.players[k], players[k]);
for (const k in pages) out(`pages/${k}.json`, before.pages[k], pages[k]);
for (const k in articles) out(`articles/${k}.json`, before.articles[k], articles[k]);
for (const l of byHand) console.log('by hand:', l);
console.log(`${n} files ${CHECK ? 'would change' : 'changed'}`);
if (CHECK && n) process.exitCode = 1;
