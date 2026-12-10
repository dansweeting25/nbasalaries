// Builds the optimised image set the site serves, from NBA.com originals:
//   public/img/p/<nbaId>-1040.avif, -640.avif, -360.avif   player headshot (transparent cut-out, 1040x760 source;
//                                               1040 is the sharp one for the player page hero)
//   public/img/p/<nbaId>-t.avif                 120px square face crop for tables, cards and search
//   public/img/t/<nbaTeamId>.svg                team logo
//   public/img/a/<slug>-800.avif, -1600.avif    article covers (from the JPEG in public/wp-content/uploads)
// Originals are cached in .cache/ (not committed). Existing outputs are skipped, so re-running only fetches
// what is new. Run after adding players: `node scripts/images.mjs`.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const league = JSON.parse(fs.readFileSync('src/data/league.json', 'utf8'));
const CACHE = '.cache/headshots';
const P = 'public/img/p';
const T = 'public/img/t';
for (const d of [CACHE, P, T]) fs.mkdirSync(d, { recursive: true });

const ids = new Set(league.players.map((p) => p.nba).filter(Boolean));
for (const f of fs.readdirSync('src/data/teams')) {
  const t = JSON.parse(fs.readFileSync(path.join('src/data/teams', f), 'utf8'));
  for (const x of t.roster.extra?.players || []) if (x.nba) ids.add(x.nba);
}

async function get(url, file) {
  if (fs.existsSync(file)) return true;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url);
      if (r.status === 404 || r.status === 403) return false;
      if (!r.ok) throw new Error(String(r.status));
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      return true;
    } catch (e) { await new Promise((res) => setTimeout(res, 500 * 2 ** i)); }
  }
  return false;
}

async function player(id) {
  const out = [`${P}/${id}-640.avif`, `${P}/${id}-360.avif`, `${P}/${id}-t.avif`, `${P}/${id}-1040.avif`];
  if (out.every((f) => fs.existsSync(f))) return 'skip';
  const src = `${CACHE}/${id}.png`;
  if (!(await get(`https://cdn.nba.com/headshots/nba/latest/1040x760/${id}.png`, src))) return 'missing';
  const img = sharp(src);
  const make = (f, fn) => (fs.existsSync(f) ? null : fn().toFile(f));
  await make(out[0], () => img.clone().resize(640).avif({ quality: 50, effort: 6 }));
  await make(out[1], () => img.clone().resize(360).avif({ quality: 50, effort: 6 }));
  await make(out[2], () => img.clone().extract({ left: 245, top: 0, width: 550, height: 550 }).resize(120, 120).avif({ quality: 55, effort: 6 }));
  await make(out[3], () => img.clone().avif({ quality: 50, effort: 6 }));
  return 'done';
}

async function pool(items, n, fn) {
  const res = {};
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const it = items[i++]; const r = await fn(it); res[r] = (res[r] || 0) + 1; }
  }));
  return res;
}

console.log('headshots', ids.size, await pool([...ids], 8, player));
console.log('logos', await pool(league.teams.map((t) => t.nbaTeamId), 6, async (id) => {
  const f = `${T}/${id}.svg`;
  return (await get(`https://cdn.nba.com/logos/nba/${id}/primary/L/logo.svg`, f)) ? 'ok' : 'missing';
}));

// Article covers: AVIF at 800 and 1600 wide next to the WordPress JPEGs (which stay as the fallback and og:image).
const A = 'public/img/a';
fs.mkdirSync(A, { recursive: true });
for (const f of fs.readdirSync('src/data/articles')) {
  const a = JSON.parse(fs.readFileSync(path.join('src/data/articles', f), 'utf8'));
  const src = path.join('public', a.cover.src);
  for (const w of [800, 1600]) {
    const out = `${A}/${a.slug}-${w}.avif`;
    if (!fs.existsSync(out) && fs.existsSync(src)) await sharp(src).resize(w).avif({ quality: 55, effort: 6 }).toFile(out);
  }
}
console.log('covers done');
