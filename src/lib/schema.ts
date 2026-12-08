// Extra JSON-LD nodes added to the Yoast graph.
import { SITE } from './site';
import { strip } from './data';

export const faqLd = (url: string, items: { q: string; a: string }[]) => ({
  '@type': 'FAQPage',
  '@id': new URL(url, SITE.url).href + '#faq',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: strip(f.a) } })),
});

// Yoast's article node carried a CommentAction for WordPress comments, which no longer exist.
export function dropComments(ld: any) {
  if (!ld?.['@graph']) return ld;
  const g = structuredClone(ld);
  for (const n of g['@graph']) if (Array.isArray(n.potentialAction)) n.potentialAction = n.potentialAction.filter((a: any) => a['@type'] !== 'CommentAction');
  return g;
}
