// Figure tags: where a number comes from. V verified (official league figures), R reported (contract figures from
// public records) and E estimated (our modelled figures). Anything worked out from those (totals, shares, ranks,
// averages, changes) carries no tag: the key says untagged figures are our maths on the tagged ones.
// Used by Astro pages and by the Worker's row renderers, so it returns plain HTML.
export type VT = 'V' | 'R' | 'E';
export const VT_NAME: Record<VT, string> = { V: 'Verified', R: 'Reported', E: 'Estimated' };
export const VT_ABOUT: Record<VT, string> = {
  V: 'Official league figures, such as the salary cap, the tax line and the aprons.',
  R: 'Contract figures from team and league announcements and established salary trackers.',
  E: 'Our own modelled figures, such as net worth and lifetime earnings, shown with context.',
};
// What the key says about figures without a tag.
export const VT_UNTAGGED = 'Untagged figures are our maths on the tagged ones: totals, shares, ranks, averages and changes.';
// The tag itself. Tapping or hovering it opens a short explainer (src/scripts/site.ts); screen readers get the name.
export const vt = (k: VT) => `<i class="vt" data-vt="${k}" role="img" aria-label="${VT_NAME[k]} figure"></i>`;


// The tag a figure carries, read from its label. League lines are verified; modelled figures (net worth, career or
// lifetime earnings, tax bills) estimated; contract money reported. Shares, ranks, totals and changes are worked out
// from those, so they get no tag (checked before the money words, so "payroll" is not read as "pay").
export const tagFor = (label = ''): VT | '' => {
  const l = label.toLowerCase();
  if (/net worth|career earn|lifetime|estimat|tax bill|tax-bill/.test(l)) return 'E';
  if (/share|%|rank|change|vs |average|avg|median|total|payroll|space|room|above|below|career|per (day|hour|minute|second|game)|since|earns it|would need/.test(l)) return '';
  if (/salary cap|^cap$|tax line|luxury-tax line|apron|minimum|maximum|exception/.test(l)) return 'V';
  if (/salary|pay|contract|guarantee|base|value|option|bonus|signing/.test(l)) return 'R';
  return '';
};
export const vtFor = (label = '') => { const k = tagFor(label); return k ? vt(k) : ''; };

// The tag for a labelled value (directory details, fact lists): none when the value holds no figure, when the label
// is a plain fact (age, height, a year), or when the figure is worked out from others.
export const tagForPair = (k: string, v: string): VT | '' => {
  if (!/\d/.test(v) || /^(age|height|founded|free agency|nationality|position|draft|drafted|born|jersey|no\.?)$/i.test(k.trim())) return '';
  const l = k.toLowerCase();
  if (/^vs (the )?(tax line|salary cap|cap|first apron|second apron)$/.test(l)) return 'V';
  if (/net worth|tax bill|estimat/.test(l)) return 'E';
  if (/vs |versus|share|%|payroll|career|average|rank|tax salary|total|change|space|room/.test(l)) return '';
  if (/cap$|tax line|apron|minimum|maximum|exception/.test(l) && !/dead|holds/.test(l)) return 'V';
  if (/salary|value|guarantee|through|option|dead cap|cap holds|bonus|contract|signing|pay/.test(l)) return 'R';
  return '';
};
