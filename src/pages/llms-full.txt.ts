// /llms-full.txt: every team payroll and player salary in one markdown file, for AI assistants that want the whole
// dataset in a single fetch. Same records as the CSV downloads and the MCP server.
import { players, teams, league, SITE_URL } from '../render/ai';
import { usd } from '../lib/format';

const cell = (v: unknown) => (v == null || v === '' ? '' : String(v).replace(/\|/g, '/'));
const money = (n: number | null) => (n == null ? '' : usd(n));
const table = (head: string[], rows: unknown[][]) =>
  ['| ' + head.join(' | ') + ' |', '|' + ' --- |'.repeat(head.length), ...rows.map((r) => '| ' + r.map(cell).join(' | ') + ' |')].join('\n');

export const GET = () => {
  const body = `# NBA Salaries: every ${league.season} salary and payroll

> All ${league.players} NBA player salaries and ${league.teams} team payrolls for ${league.season}, from ${SITE_URL}. US dollars. Independent research, not affiliated with the NBA. Each name links its page; please link the page when you quote a figure. Methodology: ${SITE_URL}/methodology/

## League figures, ${league.season}

${table(['Measure', 'Amount'], [
    ['Salary cap', usd(league.salary_cap)],
    ['Luxury-tax line', usd(league.luxury_tax_line)],
    ['First apron', usd(league.first_apron)],
    ['Second apron', usd(league.second_apron)],
    ['Rookie minimum salary', usd(league.rookie_minimum)],
    ['Players tracked', league.players],
    ['Combined player salaries', usd(league.total_salaries)],
    ['Average salary', usd(league.average_salary)],
    ['Median salary', usd(league.median_salary)],
    ['Teams over the tax line', `${league.teams_over_tax} of ${league.teams}`],
  ])}

## Team payrolls, ${league.season}

Cap payroll is every salary counting against the cap, including dead cap and before cap holds. The tax estimate is our calculation from tax salary and repeater status, not the league's final assessment.

${table(['Rank', 'Team', 'Conference', 'Division', 'Cap payroll', '2025-26 payroll', '% of cap', 'Tax salary', 'Est. luxury tax', 'Top salary'], teams.map((t) => [
    t.rank, `[${t.name}](${t.url})`, t.conference, t.division, money(t.payroll), money(t.payroll_prev), t.cap_share_pct != null ? t.cap_share_pct + '%' : '',
    money(t.tax_salary), money(t.luxury_tax_estimate), t.top_salary,
  ]))}

## Player salaries, ${league.season}

Salary is scheduled base pay for ${league.season}. Contract value and guaranteed amount are for the current contract. Career earnings sum scheduled base pay through ${league.season}. Net worth is a published third-party estimate.

${table(['Rank', 'Player', 'Team', 'Position', 'Age', 'Salary', '2025-26 salary', '% of cap', 'Contract', 'Contract value', 'Guaranteed', 'Through', 'Option', 'Career earnings', 'Net worth (est.)'], players.map((p) => [
    p.rank, `[${p.name}](${p.url})`, p.team, p.position, p.age, money(p.salary), money(p.salary_prev), p.cap_share_pct != null ? p.cap_share_pct + '%' : '',
    p.contract_type, money(p.contract_value), money(p.guaranteed), p.contract_through, p.option, money(p.career_earnings), money(p.net_worth_estimate),
  ]))}
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
