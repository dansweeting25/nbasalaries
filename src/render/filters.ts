// Directory filter controls: the same names and values as the WordPress directory, so old query URLs keep working.
export const GROUPS: [string, string][] = [
  ['', 'All'], ['Eastern', 'Eastern Conference'], ['Western', 'Western Conference'],
  ['Atlantic', 'Atlantic Division'], ['Central', 'Central Division'], ['Southeast', 'Southeast Division'],
  ['Northwest', 'Northwest Division'], ['Pacific', 'Pacific Division'], ['Southwest', 'Southwest Division'],
];
export const POSITIONS: [string, string][] = [['', 'All'], ['G', 'Guards'], ['F', 'Forwards'], ['C', 'Centers']];
export const SORTS = {
  players: [['salary-desc', 'Salary: High to Low'], ['salary-asc', 'Salary: Low to High'], ['change-desc', 'Salary Change: Biggest Rise'], ['change-asc', 'Salary Change: Biggest Drop'], ['name', 'Name: A–Z']] as [string, string][],
  teams: [['salary-desc', 'Payroll: High to Low'], ['salary-asc', 'Payroll: Low to High'], ['change-desc', 'Payroll Change: Biggest Rise'], ['change-asc', 'Payroll Change: Biggest Drop'], ['name', 'Name: A–Z']] as [string, string][],
};
export const PARAMS = ['salary_team', 'salary_group', 'salary_position', 'salary_sort'] as const;
export const countText = (from: number, to: number, count: number, teamMode: boolean) =>
  count ? `Showing ${from}–${to} of ${count} · 2026–27` : `No matching ${teamMode ? 'teams' : 'players'} · 2026–27`;
