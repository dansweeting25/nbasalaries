import { teamRows } from '../../lib/data';
export const GET = () => new Response(JSON.stringify(teamRows.map(({ logo, ...r }: any) => r)), { headers: { 'content-type': 'application/json' } });
