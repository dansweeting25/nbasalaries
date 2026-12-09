// Directory filter controls: the same names and values as the WordPress directory, so old query URLs keep working.
export const GROUPS: [string, string][] = [
  ['', 'All'], ['Eastern', 'Eastern Conference'], ['Western', 'Western Conference'],
  ['Atlantic', 'Atlantic Division'], ['Central', 'Central Division'], ['Southeast', 'Southeast Division'],
  ['Northwest', 'Northwest Division'], ['Pacific', 'Pacific Division'], ['Southwest', 'Southwest Division'],
];
export const POSITIONS: [string, string][] = [['', 'All'], ['G', 'Guards'], ['F', 'Forwards'], ['C', 'Centers']];
// Third item: how the chip marks it (a rise or a drop, as the table's change chips do).
export const SORTS = {
  players: [['salary-desc', 'Highest salary', ''], ['salary-asc', 'Lowest salary', ''], ['change-desc', 'Biggest raise', 'up'], ['change-asc', 'Biggest pay cut', 'down'], ['name', 'Name A-Z', '']] as [string, string, string][],
  teams: [['salary-desc', 'Highest payroll', ''], ['salary-asc', 'Lowest payroll', ''], ['change-desc', 'Biggest rise', 'up'], ['change-asc', 'Biggest drop', 'down'], ['name', 'Name A-Z', '']] as [string, string, string][],
};
export const PARAMS = ['salary_team', 'salary_group', 'salary_position', 'salary_sort'] as const;
export const countText = (from: number, to: number, count: number, teamMode: boolean) =>
  count ? `Showing ${from}-${to} of ${count} · 2026-27` : `No matching ${teamMode ? 'teams' : 'players'} · 2026-27`;
