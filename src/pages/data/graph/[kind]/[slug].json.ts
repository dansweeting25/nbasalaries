// Season series for the compare chart: /data/graph/p/<player>.json and /data/graph/t/<team>.json.
import { players, teams } from '../../../../lib/data';
import { playerSeries, teamSeries } from '../../../../lib/seasons';

export function getStaticPaths() {
  return [
    ...Object.keys(players).map((slug) => ({ params: { kind: 'p', slug } })),
    ...Object.keys(teams).map((slug) => ({ params: { kind: 't', slug } })),
  ];
}
export const GET = ({ params }: { params: { kind: string; slug: string } }) =>
  new Response(JSON.stringify(params.kind === 't' ? teamSeries(params.slug) : playerSeries(params.slug)), { headers: { 'content-type': 'application/json' } });
