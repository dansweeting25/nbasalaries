// Figure tags: how each number was arrived at. V verified (official league figures), R reported (contract figures
// from public records), E estimated (our modelled figures) and C calculated (worked out by us from the others).
// Used by Astro pages and by the Worker's row renderers, so it returns plain HTML.
export type VT = 'V' | 'R' | 'E' | 'C';
export const VT_NAME: Record<VT, string> = { V: 'Verified', R: 'Reported', E: 'Estimated', C: 'Calculated' };
export const VT_ABOUT: Record<VT, string> = {
  V: 'Official league figures, such as the salary cap, the tax line and the aprons.',
  R: 'Contract figures from team and league announcements and established salary trackers.',
  C: 'Worked out by us from those figures: totals, cap shares, ranks, averages and changes.',
  E: 'Our own modelled figures, such as net worth and lifetime earnings, shown with context.',
};
export const vt = (k: VT) => `<i class="vt" data-vt="${k}" role="img" aria-label="${VT_NAME[k]}" title="${VT_NAME[k]}"></i>`;
