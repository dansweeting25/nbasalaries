// Social share cards (1200×630 JPEG), drawn with satori at build time and cached in .cache/og by content hash,
// so a rebuild only redraws cards whose data changed. Served from /og/… (see src/pages/og/[...path].ts).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import satori from 'satori';
import sharp from 'sharp';

const VERSION = 6; // bump to redraw every card after changing the design below
const W = 1200, H = 630;
const C = { bg: '#0a0b0d', bg3: '#181b22', ink: '#f4f0e8', ink2: '#b9b4aa', ink3: '#8a867e', accent: '#ff6a1f', accentInk: '#ff8a4c', line: 'rgba(255,255,255,.1)' };
const root = process.cwd();
const fontDir = path.join(root, 'node_modules/@fontsource/archivo/files');
const fonts = [500, 800, 900].flatMap((weight) => ['latin', 'latin-ext'].map((sub) => ({
  name: 'Archivo', weight: weight as 500 | 800 | 900, style: 'normal' as const,
  data: fs.readFileSync(path.join(fontDir, `archivo-${sub}-${weight}-normal.woff`)),
})));

type Node = { type: string; props: Record<string, any> };
const h = (type: string, style: Record<string, any>, ...children: any[]): Node =>
  ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((c) => c !== null && c !== false && c !== undefined) } });
const img = (src: string, style: Record<string, any>): Node => ({ type: 'img', props: { src, style } });

const cacheDir = path.join(root, '.cache/og');
const pngCache = new Map<string, string>();
async function dataUri(file: string, size?: number): Promise<string | null> {
  const key = file + size;
  if (pngCache.has(key)) return pngCache.get(key)!;
  const abs = path.join(root, 'public', file);
  if (!fs.existsSync(abs)) return null;
  let s = sharp(abs, file.endsWith('.svg') ? { density: 300 } : {});
  if (size) s = s.resize(size, size, { fit: 'inside' });
  const uri = 'data:image/png;base64,' + (await s.png().toBuffer()).toString('base64');
  pngCache.set(key, uri);
  return uri;
}

const mark = 'data:image/svg+xml;base64,' + Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18.5" fill="${C.accent}"/><g fill="none" stroke="${C.bg}" stroke-width="2.2" stroke-linecap="round"><path d="M1.5 20h37M20 1.5v37"/><path d="M7 6.8c6.8 6.9 6.8 19.5 0 26.4M33 6.8c-6.8 6.9-6.8 19.5 0 26.4"/></g></svg>`,
).toString('base64');
// Large outline ball used as the backdrop of page cards.
const ballOutline = (color: string) => 'data:image/svg+xml;base64,' + Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><g fill="none" stroke="${color}" stroke-width=".35"><circle cx="20" cy="20" r="18.5"/><path d="M1.5 20h37M20 1.5v37M7 6.8c6.8 6.9 6.8 19.5 0 26.4M33 6.8c-6.8 6.9-6.8 19.5 0 26.4"/></g></svg>`,
).toString('base64');

const brand = () => h('div', { alignItems: 'center', gap: 14 },
  img(mark, { width: 44, height: 44 }),
  h('div', { fontSize: 28, fontWeight: 900, letterSpacing: -0.5 }, 'NBA', h('span', { color: C.accentInk, marginLeft: 8 }, 'Salaries')));

const footer = (right = '') => h('div', { position: 'absolute', left: 64, right: 64, bottom: 40, justifyContent: 'space-between', fontSize: 20, fontWeight: 500, color: C.ink3, letterSpacing: 1 },
  h('div', {}, 'nbasalaries.com'), right && h('div', {}, right));

const glow = (color: string, x: number, y: number, size: number, opacity = 0.55) =>
  h('div', { position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, opacity, backgroundImage: `radial-gradient(circle at center, ${color} 0%, transparent 68%)` });

const eyebrow = (text: string, color: string) => h('div', { alignItems: 'center', gap: 12, fontSize: 21, fontWeight: 800, letterSpacing: 3, color, textTransform: 'uppercase' },
  h('div', { width: 28, height: 4, borderRadius: 2, background: color }), text);

const stat = (label: string, value: string) => h('div', { flexDirection: 'column', gap: 6 },
  h('div', { fontSize: 17, fontWeight: 800, letterSpacing: 2, color: C.ink3, textTransform: 'uppercase' }, label),
  h('div', { fontSize: 30, fontWeight: 800, color: C.ink, letterSpacing: -0.5 }, value));

// Big display type that shrinks to fit its longest word on one line.
function fit(text: string, width: number, max: number, perChar = 0.64) {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length));
  return Math.min(max, Math.floor(width / (longest * perChar)));
}
// Estimated line count when word-wrapped at a given size (Archivo 900 runs about 0.6em a character).
function lines(text: string, width: number, size: number, perChar = 0.6) {
  const cap = Math.floor(width / (size * perChar));
  let n = 1, len = 0;
  for (const w of text.split(/\s+/)) { if (len && len + 1 + w.length > cap) { n++; len = w.length; } else len += (len ? 1 : 0) + w.length; }
  return n;
}
// Largest size at which the text fits in the box.
function fitBox(text: string, width: number, height: number, max: number, lh = 1) {
  let size = fit(text, width, max, 0.62);
  while (size > 36 && lines(text, width, size, 0.62) * size * lh > height) size -= 2;
  return size;
}

// Lighten very dark team colours so they read on the near-black card.
function readable(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.45) { const k = (0.45 - lum) * 1.6; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
  return `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})`;
}

export interface PlayerCard { kind: 'player'; name: string; team: string; pos: string; accent: string; salary: string; season: string; stats: [string, string][]; headshot: string | null; logo: string | null }
export interface TeamCard { kind: 'team'; name: string; group: string; accent: string; payroll: string; season: string; stats: [string, string][]; logo: string | null }
export interface PageCard { kind: 'page'; kicker: string; title: string; text?: string; season: string; images?: string[]; logos?: string[] }
export interface ArticleCard { kind: 'article'; kicker: string; title: string; byline: string; cover: string | null; avatar: string | null }
export type Card = PlayerCard | TeamCard | PageCard | ArticleCard;

async function playerTree(c: PlayerCard) {
  const ink = readable(c.accent);
  const head = c.headshot ? await dataUri(c.headshot) : null;
  const logo = c.logo ? await dataUri(c.logo, 520) : null;
  const size = fit(c.name, 600, 104);
  return h('div', { width: W, height: H, background: C.bg, color: C.ink, fontFamily: 'Archivo', position: 'relative', overflow: 'hidden' },
    glow(c.accent, 930, 300, 1100, 0.75),
    logo && img(logo, { position: 'absolute', right: -40, top: 40, width: 520, height: 520, opacity: head ? 0.16 : 0.9 }),
    head && img(head, { position: 'absolute', right: -70, bottom: 0, width: 780, height: 570 }),
    h('div', { position: 'absolute', left: 0, top: 0, bottom: 0, width: 760, backgroundImage: `linear-gradient(90deg, ${C.bg} 0%, ${C.bg} 62%, rgba(10,11,13,0) 100%)` }),
    h('div', { position: 'absolute', left: 64, top: 52, flexDirection: 'column', width: 640, height: H - 52 - 92 },
      brand(),
      h('div', { flexDirection: 'column', marginTop: 'auto', gap: 18 },
        eyebrow(`${c.team} · ${c.pos}`, ink),
        h('div', { fontSize: size, fontWeight: 900, lineHeight: 0.95, letterSpacing: -2, maxWidth: 640 }, c.name),
        h('div', { alignItems: 'baseline', gap: 16, marginTop: 6 },
          h('div', { fontSize: 64, fontWeight: 900, color: C.accentInk, letterSpacing: -1.5 }, c.salary),
          h('div', { fontSize: 22, fontWeight: 800, color: C.ink3, letterSpacing: 2, textTransform: 'uppercase' }, c.season)),
        h('div', { gap: 44, marginTop: 10 }, c.stats.map(([k, v]) => stat(k, v))))),
    footer());
}

async function teamTree(c: TeamCard) {
  const ink = readable(c.accent);
  const logo = c.logo ? await dataUri(c.logo, 640) : null;
  const size = fit(c.name, 640, 96);
  return h('div', { width: W, height: H, background: C.bg, color: C.ink, fontFamily: 'Archivo', position: 'relative', overflow: 'hidden' },
    glow(c.accent, 940, 315, 1000, 0.8),
    h('div', { position: 'absolute', right: 70, top: 125, width: 380, height: 380, borderRadius: 190, border: `2px solid ${C.line}` }),
    logo && img(logo, { position: 'absolute', right: 90, top: 145, width: 340, height: 340 }),
    h('div', { position: 'absolute', left: 64, top: 52, flexDirection: 'column', width: 660, height: H - 52 - 92 },
      brand(),
      h('div', { flexDirection: 'column', marginTop: 'auto', gap: 18 },
        eyebrow(c.group, ink),
        h('div', { fontSize: size, fontWeight: 900, lineHeight: 0.95, letterSpacing: -2 }, c.name),
        h('div', { alignItems: 'baseline', gap: 16, marginTop: 6 },
          h('div', { fontSize: 64, fontWeight: 900, color: C.accentInk, letterSpacing: -1.5 }, c.payroll),
          h('div', { fontSize: 22, fontWeight: 800, color: C.ink3, letterSpacing: 2, textTransform: 'uppercase' }, 'payroll')),
        h('div', { gap: 44, marginTop: 10 }, c.stats.map(([k, v]) => stat(k, v))))),
    footer());
}

async function pageTree(card: PageCard) {
  let c = card;
  const heads = (await Promise.all((c.images || []).map((f) => dataUri(f)))).filter(Boolean) as string[];
  const logos = (await Promise.all((c.logos || []).map((f) => dataUri(f, 120)))).filter(Boolean) as string[];
  const art = heads.length || logos.length;
  const width = art ? 600 : 960;
  // Keep season ranges such as 2026-27 on one line (word joiner after the dash).
  c = { ...c, title: c.title.replace(/(\d)[–-](\d)/g, "$1-\u2060$2") };
  const text = c.text ? (lines(c.text, width, 26, 0.5) > 3 ? '' : c.text) : '';
  const textH = text ? lines(text, width, 26, 0.5) * 35 + 22 : 0;
  const size = fitBox(c.title, width, H - 52 - 92 - 44 - 30 - 22 - textH - 24, art ? 84 : 96);
  return h('div', { width: W, height: H, background: C.bg, color: C.ink, fontFamily: 'Archivo', position: 'relative', overflow: 'hidden' },
    glow(C.accent, 1050, 120, 1000, 0.45),
    !art && img(ballOutline('rgba(255,138,76,.35)'), { position: 'absolute', right: -170, top: -120, width: 760, height: 760 }),
    heads.length > 0 && h('div', { position: 'absolute', right: -30, bottom: 0, width: 620, height: 470 },
      heads.slice(0, 3).map((src, i) => img(src, { position: 'absolute', bottom: 0, left: i * 140, width: 400, height: 292 }))),
    logos.length > 0 && h('div', { position: 'absolute', right: 64, top: 130, width: 460, flexWrap: 'wrap', gap: 10 },
      logos.map((src) => h('div', { width: 66, height: 66, borderRadius: 16, background: C.bg3, border: `1px solid ${C.line}`, alignItems: 'center', justifyContent: 'center' }, img(src, { width: 46, height: 46 })))),
    h('div', { position: 'absolute', left: 64, top: 52, flexDirection: 'column', width, height: H - 52 - 92 },
      brand(),
      h('div', { flexDirection: 'column', marginTop: 'auto', gap: 22 },
        eyebrow(c.kicker, C.accentInk),
        h('div', { fontSize: size, fontWeight: 900, lineHeight: 1, letterSpacing: -2 }, c.title),
        text && h('div', { fontSize: 26, fontWeight: 500, lineHeight: 1.35, color: C.ink2, maxWidth: width }, text))),
    footer(art ? '' : `${c.season} season`));
}

// Articles: the cover framed on the right, the headline and byline on the left.
async function articleTree(c: ArticleCard) {
  const cover = c.cover ? await dataUri(c.cover, 1120) : null;
  const av = c.avatar ? await dataUri(c.avatar, 96) : null;
  const width = cover ? 560 : 960;
  const title = c.title.replace(/(\d)[–-](\d)/g, "$1-\u2060$2");
  const size = fitBox(title, width, 300, cover ? 72 : 96);
  return h('div', { width: W, height: H, background: C.bg, color: C.ink, fontFamily: 'Archivo', position: 'relative', overflow: 'hidden' },
    glow(C.accent, 980, 200, 1100, 0.5),
    cover && h('div', { position: 'absolute', right: 56, top: 168, width: 520, height: 260, borderRadius: 22, overflow: 'hidden', border: `2px solid ${C.line}`, boxShadow: '0 40px 90px rgba(0,0,0,.55)' },
      img(cover, { width: 520, height: 260, objectFit: 'cover' })),
    h('div', { position: 'absolute', left: 64, top: 52, flexDirection: 'column', width, height: H - 52 - 92 },
      brand(),
      h('div', { flexDirection: 'column', marginTop: 'auto', gap: 22 },
        eyebrow(c.kicker, C.accentInk),
        h('div', { fontSize: size, fontWeight: 900, lineHeight: 1, letterSpacing: -2 }, title),
        h('div', { alignItems: 'center', gap: 14, fontSize: 22, fontWeight: 500, color: C.ink2 },
          av && img(av, { width: 44, height: 44, borderRadius: 22 }), c.byline))),
    footer());
}

export async function renderCard(card: Card): Promise<Buffer> {
  const key = crypto.createHash('sha1').update(JSON.stringify([VERSION, card])).digest('hex');
  const file = path.join(cacheDir, key + '.jpg');
  if (fs.existsSync(file)) return fs.readFileSync(file);
  const tree = card.kind === 'player' ? await playerTree(card) : card.kind === 'team' ? await teamTree(card) : card.kind === 'article' ? await articleTree(card) : await pageTree(card);
  const svg = await satori(tree as any, { width: W, height: H, fonts });
  const out = await sharp(Buffer.from(svg)).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  fs.mkdirSync(cacheDir, { recursive: true });
  fs.writeFileSync(file, out);
  return out;
}
