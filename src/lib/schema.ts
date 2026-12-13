// Extra JSON-LD nodes added to the Yoast graph.
import { SITE } from './site';
import { strip } from './data';

// Plain text for schema: inline tags go without a gap ("$13m</strong>," stays "$13m,"), block tags leave a space.
const plain = (html: string) => strip(String(html || '').replace(/<\/?(a|strong|em|b|i|span|abbr|sup|sub|small|mark|code)\b[^>]*>/gi, ''));

export const faqLd = (url: string, items: { q: string; a: string }[]) => ({
  '@type': 'FAQPage',
  '@id': new URL(url, SITE.url).href + '#faq',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: plain(f.q), acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } })),
});

// WordPress built its FAQPage from the accordion plus every section whose heading is a question, so the
// migrated pages do the same: a question heading answered by the text under it, and any h2-h4 question
// inside that text answered by what follows it.
const isQ = (s?: string) => /\?$/.test(strip(s || ''));
const HEAD = /<h[2-4][\s>]/i;

export function htmlQs(html = '') {
  const out: { q: string; a: string }[] = [];
  for (const m of html.matchAll(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>([\s\S]*?)(?=<h[2-4][\s>]|$)/gi))
    if (isQ(m[1]) && strip(m[2])) out.push({ q: m[1], a: m[2] });
  return out;
}

export type FaqSec = { q?: string; a?: (string | undefined)[]; more?: (string | undefined)[] };
export function faqFrom(secs: FaqSec[]) {
  const out: { q: string; a: string }[] = [];
  for (const s of secs) {
    const a = (s.a || []).map((h) => (h || '').split(HEAD)[0]).join(' ');
    if (isQ(s.q) && strip(a)) out.push({ q: s.q!, a });
    for (const h of [...(s.a || []), ...(s.more || [])]) out.push(...htmlQs(h || ''));
  }
  return out;
}
export const faqQs = <T extends { q: string }>(items: T[] = []) => items.filter((f) => isQ(f.q));

// Yoast's article node carried a CommentAction for WordPress comments, which no longer exist.
export function dropComments(ld: any) {
  if (!ld?.['@graph']) return ld;
  const g = structuredClone(ld);
  for (const n of g['@graph']) if (Array.isArray(n.potentialAction)) n.potentialAction = n.potentialAction.filter((a: any) => a['@type'] !== 'CommentAction');
  return g;
}

// The salary database as a schema.org Dataset (Google Dataset Search, AI crawlers), pointing at the downloads.
export function datasetLd(kind: 'players' | 'teams', url: string, count: number) {
  const players = kind === 'players';
  const name = players ? `NBA player salaries ${SITE.season}` : `NBA team payrolls ${SITE.season}`;
  return {
    '@type': 'Dataset',
    '@id': new URL(url, SITE.url).href + '#dataset',
    name,
    description: players
      ? `Scheduled base salary for all ${count} NBA players in the ${SITE.season} season, with team, position, age, share of the salary cap, contract type, value, guaranteed amount, final season, options, free agency year and career earnings. US dollars.`
      : `Cap payroll for all ${count} NBA teams in the ${SITE.season} season, with the previous season's payroll, share of the salary cap, tax salary, estimated luxury tax, dead cap, cap holds and top salary. US dollars.`,
    url: new URL(url, SITE.url).href,
    isAccessibleForFree: true,
    inLanguage: 'en-US',
    temporalCoverage: '2026-07-01/2027-06-30',
    keywords: players ? ['NBA salaries', 'NBA contracts', 'player salary', 'salary cap'] : ['NBA payrolls', 'luxury tax', 'salary cap', 'NBA teams'],
    creator: { '@id': `${SITE.url}/#organization` },
    publisher: { '@id': `${SITE.url}/#organization` },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${SITE.url}/data/${kind}.csv` },
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${SITE.url}/data/${kind}.json` },
    ],
  };
}
