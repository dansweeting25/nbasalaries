// Coverage check: every visible text node on the WordPress team page must appear in its JSON (or league.json).
import * as cheerio from 'cheerio';
import fs from 'node:fs';
const norm = (s) => s.replace(/[▲▼]/g, '').replace(/\s+/g, '');
const miss = {}; let total = 0, missing = 0;
const league = fs.readFileSync('src/data/league.json', 'utf8');
for (const f of fs.readdirSync('src/data/teams')) {
  const slug = f.slice(0, -5);
  const json = norm((fs.readFileSync('src/data/teams/' + f, 'utf8') + league).replace(/<[^>]+>/g, ' ').replace(/\\"/g, '"'));
  const $ = cheerio.load(fs.readFileSync(`scripts/port-snapshot/teams__${slug}.html`, 'utf8'));
  $('script,style,link,svg,aside,.nba-unified-hint,button,caption,thead,.nlt-detail,.nst-hero-jump,.nst-pills,.nlh-tip,.nlt-sr,.nlt-pos-m').remove();
  const walk = (el) => $(el).contents().each((_, n) => {
    if (n.type === 'text') {
      const t = n.data.replace(/\s+/g, ' ').trim();
      if (t.length < 2) return;
      total++;
      if (!json.includes(norm(t))) { missing++; miss[t] = (miss[t] || 0) + 1; }
    } else if (n.type === 'tag') walk(n);
  });
  walk($('main'));
}
console.log({ total, missing });
console.log(Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 40));
