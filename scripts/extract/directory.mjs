// Directory rows (homepage player table, /teams/ payroll table): src/data/directory.json (row HTML harvested from
// WordPress) → src/data/league.json, compact fields the new templates and the Worker render from.
import * as cheerio from 'cheerio';
import fs from 'node:fs';
import { write, chip, text, slugOf, nbaId, teamId } from './lib.mjs';

const src = JSON.parse(fs.readFileSync('src/data/directory.json', 'utf8'));

function details($, row) {
  return row.find('.nlt-detail dl > div').map((_, d) => {
    const dd = $(d).find('dd');
    const ch = dd.find('.nlt-d');
    const c = dd.clone(); c.find('.nlt-d').remove();
    const o = { k: text($(d).find('dt').text()), v: text(c.text()) };
    if (ch.length) o.ch = chip($, ch);
    return o;
  }).get();
}

const players = src.players.rows.map((r) => {
  const $ = cheerio.load(`<table>${r.html}</table>`);
  const tr = $('tr.nlt-row');
  const td = tr.children('td');
  const who = tr.find('a.nlt-who');
  const nm = who.find('.nlt-name').clone(); nm.find('small,.nlt-pos-m').remove();
  const team = tr.find('a.nlt-team');
  const pct = tr.find('.nlt-pct').parent();
  const through = td.eq(5).clone(); through.find('.nlt-opt').remove();
  return {
    id: r.id, slug: slugOf(who.attr('href')), name: r.name, pos: r.pos || '', posShort: text(who.find('small').text()),
    nba: nbaId(who.find('img').attr('src')), accent: ($('tbody').attr('style') || '').match(/--nlt-accent:([^;"]+)/)?.[1] || null,
    team: slugOf(team.attr('href')), tid: r.tid, conference: r.conference, division: r.division,
    salary: r.value, change: r.change, changeChip: chip($, td.eq(2).find('.nlt-d')),
    cap: text(pct.find('.nlt-pct').text()), capChip: chip($, pct.find('.nlt-d')),
    age: text(td.eq(4).text()), through: text(through.text()), option: text(td.eq(5).find('.nlt-opt').text()),
    career: text(td.eq(6).text()), details: details($, $('table')),
    nameHtml: nm.html().replace(/<br[^>]*>/, '|').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
  };
});

const teams = src.teams.rows.map((r) => {
  const $ = cheerio.load(`<table>${r.html}</table>`);
  const tr = $('tr.nlt-row');
  const td = tr.children('td');
  const who = tr.find('a.nlt-who');
  const pct = tr.find('.nlt-pct').parent();
  const top = tr.find('.nlt-top');
  return {
    id: r.id, slug: slugOf(who.attr('href')), name: r.name, nbaTeamId: teamId(who.find('img').attr('src')),
    accent: ($('tbody').attr('style') || '').match(/--nlt-accent:([^;"]+)/)?.[1] || null,
    conference: r.conference, division: r.division, logo: r.image,
    payroll: r.value, change: r.change, changeChip: chip($, td.eq(2).find('.nlt-d')),
    cap: text(pct.find('.nlt-pct').text()), capChip: chip($, pct.find('.nlt-d')),
    tax: text(td.eq(4).text()), dead: text(td.eq(5).text()),
    top: top.length ? { name: text(top.clone().children('small').remove().end().text()), value: text(top.find('small').text()) } : null,
    details: details($, $('table')),
  };
});

write('league.json', { players, teams });
console.log('directory', players.length, teams.length);
