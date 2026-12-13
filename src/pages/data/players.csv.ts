// Every player salary as CSV, for spreadsheets and AI tools. Same records as llms-full.txt and the MCP server.
import { players, csv } from '../../render/ai';
export const GET = () => new Response(csv(players, ['rank', 'name', 'team', 'position', 'age', 'salary', 'salary_prev', 'cap_share_pct', 'contract_type', 'contract_value', 'guaranteed', 'contract_through', 'option', 'free_agency', 'career_earnings', 'net_worth_estimate', 'height', 'nationality', 'url']), { headers: { 'content-type': 'text/csv; charset=utf-8' } });
