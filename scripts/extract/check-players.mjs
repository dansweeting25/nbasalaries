// Coverage check: every sentence of visible text on the WordPress player page must appear in its JSON.
import * as cheerio from 'cheerio';
import fs from 'node:fs';
const miss = {}; let pages = 0, total = 0, missing = 0;
const norm = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
for (const f of fs.readdirSync('src/data/players')) {
  const slug = f.slice(0, -5);
  const json = norm(fs.readFileSync('src/data/players/' + f, 'utf8').replace(/<[^>]+>/g, ' ').replace(/\\"/g, '"').replace(/\\n/g, ' '));
  const $ = cheerio.load(fs.readFileSync(`scripts/port-snapshot/players__${slug}.html`, 'utf8'));
  $('script,style,link,svg,aside,.nbasalarie-herojump,.nf-scroll-hint,.nf-carousel,button,.nf-tooltip,.nf-graph-key,.nf-chart-units,caption,thead,[data-nba-fin="salary_photo"],[data-nba-fin="worth_photo"],[data-nba-fin="why_photo"]').remove();
  pages++;
  $('main').find('p,li,h1,h2,h3,dt,dd,td,summary,span,small,strong,a').each((_, e) => {
    if ($(e).children('p,li,div,span,small,strong,a,b').length && e.tagName !== 'p' && e.tagName !== 'li') return;
    const t = norm($(e).text());
    if (!t || t.length < 2) return;
    total++;
    // compare chunks with spacing collapsed (inline tags become spaces in json)
    const tj = json.replace(/\s+/g, '');
    if (!tj.includes(t.replace(/\s+/g, ''))) { missing++; miss[t] = (miss[t] || 0) + 1; }
  });
}
console.log({ pages, total, missing });
console.log(Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 40));
