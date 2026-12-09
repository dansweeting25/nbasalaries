// Position archives (/positions/guards/, /positions/forwards/, /positions/centers/): who plays where, the figures
// for each group and the page meta (new pages, so the meta is written here rather than extracted from WordPress).
import { playerList, teamBySlug } from '../render/league';
import { short } from './format';
import { SITE } from './site';

export const POSITIONS = [
  { slug: 'guards', code: 'G', one: 'guard', many: 'Guards' },
  { slug: 'forwards', code: 'F', one: 'forward', many: 'Forwards' },
  { slug: 'centers', code: 'C', one: 'center', many: 'Centers' },
] as const;
export type Position = (typeof POSITIONS)[number];

export function positionData(pos: Position) {
  const all = playerList.filter((p) => p.pos === pos.code);
  const paid = all.filter((p) => p.salary != null);
  const total = paid.reduce((s, p) => s + p.salary!, 0);
  const sorted = paid.map((p) => p.salary!).sort((a, b) => a - b);
  const median = sorted.length ? (sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2) : 0;
  const league = playerList.filter((p) => p.salary != null).reduce((s, p) => s + p.salary!, 0);
  // Team spending on this position, highest first.
  const byTeam = new Map<string, number>();
  for (const p of paid) byTeam.set(p.team, (byTeam.get(p.team) || 0) + p.salary!);
  const teams = [...byTeam.entries()].filter(([t]) => teamBySlug[t]).sort((a, b) => b[1] - a[1]);
  return { all, paid, total, avg: paid.length ? total / paid.length : 0, median, share: league ? (total / league) * 100 : 0, teams };
}

export function positionIntro(pos: Position): string {
  const d = positionData(pos);
  const [a, b, c] = d.paid;
  const t = d.teams[0];
  const b_ = (s: string) => `<strong>${s}</strong>`;
  const lines = [
    `${d.paid.length} NBA ${pos.many.toLowerCase()} are under contract for ${SITE.season}, earning ${b_(short(d.total))} between them: ${d.share.toFixed(1)}% of all player salaries.`,
    a && `${a.name} leads the position on ${b_(short(a.salary!))}${b && c ? `, ahead of ${b.name} and ${c.name}` : ''}.`,
    `The typical ${pos.one} earns ${short(d.median)}, while the average is pulled up to ${short(d.avg)} by the max contracts at the top.`,
    t && `${teamBySlug[t[0]].name} spend the most on ${pos.many.toLowerCase()}, ${short(t[1])} in total.`,
  ];
  return lines.filter(Boolean).join(' ');
}

export function positionMeta(pos: Position) {
  const url = `${SITE.url}/positions/${pos.slug}/`;
  const title = `NBA ${pos.one[0].toUpperCase() + pos.one.slice(1)} Salaries ${SITE.season}: Every ${pos.one[0].toUpperCase() + pos.one.slice(1)} Ranked | NBA Salaries`;
  const d = positionData(pos);
  const description = `All ${d.paid.length} NBA ${pos.many.toLowerCase()} ranked by ${SITE.season} salary, with contracts, cap shares and team spending. ${d.paid[0]?.name} leads at ${short(d.paid[0]?.salary || 0)}.`;
  const modified = new Date().toISOString().slice(0, 10);
  return {
    title, description, canonical: url, robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    og: { 'og:locale': 'en_US', 'og:type': 'website', 'og:title': title.replace(/ \| NBA Salaries$/, ''), 'og:description': description, 'og:url': url, 'og:site_name': 'NBA Salaries' },
    twitter: { 'twitter:card': 'summary_large_image' },
    ld: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', '@id': url, url, name: title.replace(/ \| NBA Salaries$/, ''), description, isPartOf: { '@id': `${SITE.url}/#website` }, dateModified: modified, breadcrumb: { '@id': `${url}#breadcrumb` } },
        { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`, itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE.url}/` },
          { '@type': 'ListItem', position: 2, name: pos.many, item: url },
        ] },
        { '@type': 'ItemList', name: `Highest-paid NBA ${pos.many.toLowerCase()}, ${SITE.season}`, itemListElement: d.paid.slice(0, 10).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE.url}/players/${p.slug}/`, name: p.name })) },
      ],
    },
  };
}
