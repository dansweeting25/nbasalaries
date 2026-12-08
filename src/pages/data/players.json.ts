// Directory / skyline data for the browser, fetched on first use. Same rows the static page and the Worker render.
import { playerRows } from '../../lib/data';
export const GET = () => new Response(JSON.stringify(playerRows.map(({ nameHtml, ...r }: any) => r)), { headers: { 'content-type': 'application/json' } });
