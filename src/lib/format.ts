// Number formatting shared by pages, client scripts and the Worker.
export const usd = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
export function short(n: number, digits = 2): string {
  const a = Math.abs(n);
  if (a >= 1e9) return '$' + (n / 1e9).toFixed(digits) + 'B';
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(digits) + 'M';
  if (a >= 1e3) return '$' + Math.round(n / 1e3) + 'k';
  return '$' + Math.round(n);
}
export const parseMoney = (s: string | null | undefined): number | null => {
  if (!s) return null;
  const m = String(s).replace(/,/g, '').match(/(-|−)?\$?([\d.]+)\s*([kKmMbB])?/);
  if (!m) return null;
  const mult = { k: 1e3, m: 1e6, b: 1e9 }[(m[3] || '').toLowerCase() as 'k' | 'm' | 'b'] || 1;
  return (m[1] ? -1 : 1) * parseFloat(m[2]) * mult;
};
export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Strip accents for search ("Jokic" finds "Jokić").
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// "<p>Term</p><p>Explanation.</p>" runs (WordPress definition lists flattened into paragraphs) back into a <dl>.
export function defs(html: string): string {
  const ps = html.match(/<p>[\s\S]*?<\/p>/g);
  if (!ps || ps.join('') !== html.trim() || ps.length < 6 || ps.length % 2) return html;
  const text = (p: string) => p.replace(/<[^>]+>/g, '').trim();
  for (let i = 0; i < ps.length; i += 2) {
    const t = text(ps[i]), d = text(ps[i + 1]);
    if (t.length > 48 || /[.:]$/.test(t) || d.length < t.length + 20) return html;
  }
  let out = '<dl class="defs">';
  for (let i = 0; i < ps.length; i += 2) out += `<div><dt>${ps[i].slice(3, -4)}</dt><dd>${ps[i + 1].slice(3, -4)}</dd></div>`;
  return out + '</dl>';
}
export const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Markdown copy of a page, written at build by scripts/markdown.mjs ("/" → "/index.md", "/teams/x/" → "/teams/x.md").
export const mdPath = (path: string) => (path === '/' ? '/index.md' : path.replace(/\/$/, '') + '.md');
// Pages without a copy: the 404 page and search results.
export const hasMd = (path: string) => !/^\/(404|search)(\/|\.html|$)/.test(path);
