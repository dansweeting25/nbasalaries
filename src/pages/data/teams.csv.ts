// Every team payroll as CSV, for spreadsheets and AI tools. Same records as llms-full.txt and the MCP server.
import { teams, csv } from '../../render/ai';
export const GET = () => new Response(csv(teams, ['rank', 'name', 'conference', 'division', 'payroll', 'payroll_prev', 'cap_share_pct', 'tax_salary', 'luxury_tax_estimate', 'dead_cap', 'cap_holds', 'top_salary', 'arena', 'founded', 'url']), { headers: { 'content-type': 'text/csv; charset=utf-8' } });
