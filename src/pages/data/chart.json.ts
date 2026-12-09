import { chartData } from '../../lib/chartdata';
export const GET = () => new Response(JSON.stringify(chartData), { headers: { 'content-type': 'application/json' } });
