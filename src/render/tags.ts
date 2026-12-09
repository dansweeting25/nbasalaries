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
// The tag itself. Tapping or hovering it opens a short explainer (src/scripts/site.ts); screen readers get the name.
export const vt = (k: VT) => `<i class="vt" data-vt="${k}" role="img" aria-label="${VT_NAME[k]} figure"></i>`;
// A figure followed by its tag, for template strings.
export const tv = (html: string, k: VT) => `${html}${vt(k)}`;

// The tag a figure carries, read from its label. League lines are verified; modelled figures (net worth, career or
// lifetime earnings, tax bills) estimated; shares, ranks, totals and changes calculated; contract money reported.
export const tagFor = (label = ''): VT | '' => {
  const l = label.toLowerCase();
  if (/net worth|career earn|lifetime|estimat|tax bill|tax-bill/.test(l)) return 'E';
  if (/share|%|rank|change|vs |average|avg|median|total|payroll|space|room|above|below|career|per (day|hour|minute|second|game)|since|earns it|would need/.test(l)) return 'C';
  if (/salary cap|^cap$|tax line|luxury-tax line|apron|minimum|maximum|exception/.test(l)) return 'V';
  if (/salary|pay|contract|guarantee|base|value|option|bonus|signing/.test(l)) return 'R';
  return '';
};
export const vtFor = (label = '') => { const k = tagFor(label); return k ? vt(k) : ''; };

// The tag for a labelled value (directory details, fact lists): none when the value holds no figure, or the label is
// a plain fact (age, height, a year).
export const tagForPair = (k: string, v: string): VT | '' => {
  if (!/\d/.test(v) || /^(age|height|founded|free agency|nationality|position|draft|drafted|born|jersey|no\.?)$/i.test(k.trim())) return '';
  const l = k.toLowerCase();
  if (/^vs (the )?(tax line|salary cap|cap|first apron|second apron)$/.test(l)) return 'V';
  if (/net worth|tax bill|estimat/.test(l)) return 'E';
  if (/vs |versus|share|%|payroll|career|average|rank|tax salary|total|change|space|room/.test(l)) return 'C';
  if (/cap$|tax line|apron|minimum|maximum|exception/.test(l) && !/dead|holds/.test(l)) return 'V';
  if (/salary|value|guarantee|through|option|dead cap|cap holds|bonus|contract|signing|pay/.test(l)) return 'R';
  return /\$|%/.test(v) ? 'C' : '';
};
