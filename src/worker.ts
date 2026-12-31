// Worker for nbasalaries.com. Static files are served straight from the assets; the Worker only sees the paths in
// run_worker_first (wrangler.jsonc), or every request on staging:
//   / and /teams/ with directory parameters    filtered, sorted, paged directory (same URLs as WordPress)
//   /?s=, /page/N/?s=, /search/term/           search results page
//   /wp-json/wp/v2/search                      WordPress-style live search JSON (kept for old integrations)
//   /api/forms, /wp-admin/admin-ajax.php       contact form: D1 + email, optional Turnstile
//   /feed/ and old WordPress URLs              RSS feed, 301s for archives, ?p= ids, /player/, uppercase paths
//   /mcp                                       MCP server for AI assistants (src/mcp.ts)
//   /.well-known/api-catalog, mcp server card  discovery for agents: RFC 9727 catalog and the MCP server card
//   Accept: text/markdown                      the page's markdown copy (/x/ → /x.md), where the Worker runs
// On staging (STAGING=1) every response is noindex and robots.txt disallows everything.
import { playerRow, teamRow, view, PER_PAGE, type Params } from './render/rows';
import { PARAMS, countText } from './render/filters';
import { playerRows, teamRows, leagueBySlug, teamBySlug } from './render/league';
import { esc, mdPath, hasMd } from './lib/format';
import { handleMcp, serverCard, apiCatalog, CARD_PATHS } from './mcp';
import items from './data/search.json';

interface Env {
  ASSETS: Fetcher;
  DB?: D1Database;
  EMAIL?: { send(msg: Record<string, unknown>): Promise<unknown> };
  SITE_NAME: string;
  FORM_FROM?: string;
  FORM_TO?: string;
  TURNSTILE_SECRET?: string;
  STAGING?: string;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const res = await route(request, env, ctx);
    if (env.STAGING !== '1') return res;
    const out = new Response(res.body, res);
    out.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return out;
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (env.STAGING === '1' && path === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
  if (path === '/api/forms' || path === '/wp-admin/admin-ajax.php') return handleForm(request, env, ctx);
  if (path === '/wp-json/wp/v2/search') return liveSearch(url);
  if (path.startsWith('/wp-json/')) return Response.json([], { status: 404 });
  if (path.startsWith('/wp-admin/')) return Response.json({ success: true, data: {} });
  if (path === '/mcp' || path === '/mcp/') return handleMcp(request, env.ASSETS, find);
  if (CARD_PATHS.includes(path)) return discovery(request, JSON.stringify(serverCard(), null, 2), 'application/json');
  if (path === '/.well-known/api-catalog') return discovery(request, JSON.stringify(apiCatalog(), null, 2), 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"');

  if (request.method === 'GET' || request.method === 'HEAD') {
    if (path === '/feed/' || path === '/feed') {
      const feed = await env.ASSETS.fetch(new URL('/feed.xml', url));
      return new Response(feed.body, { status: feed.status, headers: { 'content-type': 'application/rss+xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
    }
    const to = legacy(url);
    if (to) return Response.redirect(new URL(to, url).href, 301);
    if (path.endsWith('/') && hasMd(path) && wantsMarkdown(request)) {
      const md = await env.ASSETS.fetch(new URL(mdPath(path), url));
      if (md.ok) return new Response(request.method === 'HEAD' ? null : md.body, { headers: { 'content-type': 'text/markdown; charset=utf-8', vary: 'accept', 'cache-control': 'public, max-age=3600', 'x-robots-tag': 'noindex' } });
    }
    const s = searchRequest(url);
    if (s) return renderSearch(env.ASSETS, url, s.term, s.page);
    const mode = path === '/' ? 'players' : path === '/teams/' ? 'teams' : null;
    const keys = [...PARAMS, 'q', 'directory_page'];
    if (mode && keys.some((k) => url.searchParams.has(k))) return renderDirectory(await env.ASSETS.fetch(new URL(path, url)), mode, url);
  }
  const res = await env.ASSETS.fetch(request);
  return res.status === 404 ? notFound(env.ASSETS, url, request.method === 'HEAD') : res;
}

// The site's 404 page (dist/404.html, served at /404 by the assets' HTML handling) with a 404 status.
async function notFound(assets: Fetcher, url: URL, head = false): Promise<Response> {
  const nf = await assets.fetch(new URL('/404', url));
  return new Response(head ? null : nf.body, { status: 404, headers: nf.headers });
}

// ---------------------------------------------------------------------------------------------------------------
// Old WordPress URLs that have no page of their own now. In production the Worker only sees paths that match no
// file (plus run_worker_first), so none of this runs for ordinary page views.
const byId = new Map((items as { id: number; url: string }[]).map((i) => [String(i.id), i.url]));
const ATTACHMENTS: Record<string, string> = { '2243': '/wp-content/uploads/2026/10/highest-paid-nba-players-2026-27.jpg' };

function legacy(url: URL): string | null {
  const p = url.pathname;
  const q = url.searchParams;
  if (p === '/') {
    const id = q.get('p') || q.get('page_id');
    if (id) return byId.get(id) || '/';
    const a = q.get('attachment_id');
    if (a) return ATTACHMENTS[a] || '/';
    return null;
  }
  if (p === '/index.php') return '/';
  if (p === '/wp-sitemap.xml' || /^\/wp-sitemap-[\w-]+\.xml$/.test(p)) return '/sitemap_index.xml';
  if (/^\/comments\/feed\/?$/.test(p)) return '/feed/';
  if (/^\/(author|category|tag)\/[^/]+\/(feed\/|page\/\d+\/)?$/.test(p)) return '/articles/';
  // Archives WordPress made for divisions, conferences and positions
  if (/^\/nba_(division|conference)\//.test(p)) return '/teams/';
  const pos = p.match(/^\/player_position\/([\w-]*)/i)?.[1].toLowerCase();
  if (pos !== undefined) return /cent|^c$/.test(pos) ? '/positions/centers/' : /forward|^[sp]?f$/.test(pos) ? '/positions/forwards/' : /guard|^[sp]?g$/.test(pos) ? '/positions/guards/' : '/';
  if (/^\/\d{4}\/(\d{2}\/){0,2}(page\/\d+\/)?$/.test(p)) return '/articles/';
  if (/^\/page\/\d+\/?$/.test(p) && !q.has('s')) return '/';
  if (/^\/teams\/page\/\d+\/?$/.test(p)) return '/teams/';
  let m = p.match(/^\/player\/([a-z0-9-]+)\/?$/i);
  if (m) return `/players/${m[1].toLowerCase()}/`;
  m = p.match(/^(\/.+?\/)(feed|embed|amp|trackback)\/?$/);
  if (m) return m[1];
  // WordPress matched slugs in any case; files keep theirs.
  if (/[A-Z]/.test(p) && !/\.[a-z0-9]+$/i.test(p) && !p.startsWith('/search/')) return p.toLowerCase().replace(/\/?$/, '/') + url.search;
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Directory views. Filtered views and pages after the first are "noindex, follow" with no canonical, and page N
// titles read "… — Page N | NBA Salaries", as WordPress (Yoast) did.
function renderDirectory(page: Response, mode: 'players' | 'teams', url: URL): Response {
  const teamMode = mode === 'teams';
  const p = Object.fromEntries([...PARAMS, 'q'].map((k) => [k, (url.searchParams.get(k) || '').trim()])) as Params;
  const all = view((teamMode ? teamRows : playerRows) as any[], p, teamMode);
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const requested = Math.max(1, parseInt(url.searchParams.get('directory_page') || '1', 10) || 1);
  const n = Math.min(requested, pages);
  const rows = all.slice((n - 1) * PER_PAGE, n * PER_PAGE);
  const html = rows.length
    ? rows.map((r: any) => (teamMode ? teamRow(r) : playerRow(r))).join('')
    : `<tbody><tr class="dt-empty"><td colspan="9">No ${teamMode ? 'teams' : 'players'} match these filters.</td></tr></tbody>`;
  const base = teamMode ? '/teams/' : '/';
  const query = [...PARAMS, 'q'].filter((k) => (p as any)[k]).map((k) => `${k}=${encodeURIComponent((p as any)[k]).replace(/%20/g, '+')}`);
  const link = (i: number) => esc(`${base}?${[...query, `directory_page=${i}`].join('&')}#salary-directory`);
  let nav = '';
  for (let i = 1; i <= pages; i++) {
    if (i !== 1 && i !== pages && Math.abs(i - n) > 2) { if (i === n - 3 || i === n + 3) nav += '<span>…</span>'; continue; }
    nav += `<a href="${link(i)}"${i === n ? ' aria-current="page"' : ''} aria-label="Page ${i}">${i}</a>`;
  }
  const filtered = [...PARAMS, 'q'].some((k) => k !== 'salary_sort' && (p as any)[k]);
  const noindex = filtered || !!p.salary_sort || requested > 1;
  let select = '';
  return new HTMLRewriter()
    .on('#dir-table > tbody', { element(e) { e.remove(); } })
    .on('#dir-table > thead', { element(e) { e.after(html, { html: true }); } })
    .on('#dir-count', { element(e) { e.setInnerContent(countText(rows.length ? (n - 1) * PER_PAGE + 1 : 0, (n - 1) * PER_PAGE + rows.length, all.length, teamMode)); } })
    .on('#dir-reset', { element(e) { if (filtered) e.removeAttribute('hidden'); } })
    .on('#dir-pager', { element(e) { e.setInnerContent(nav, { html: true }); } })
    .on('#salary-directory input[name="q"]', { element(e) { if (p.q) e.setAttribute('value', p.q); } })
    .on('#salary-directory input[type="radio"]', { element(e) {
      const name = e.getAttribute('name') || '';
      const want = (p as any)[name] || (name === 'salary_sort' ? 'salary-desc' : '');
      if ((e.getAttribute('value') ?? '') === want) e.setAttribute('checked', ''); else e.removeAttribute('checked');
    } })
    .on('#fs-n', { element(e) {
      const n = PARAMS.filter((k) => (p as any)[k] && !(k === 'salary_sort' && (p as any)[k] === 'salary-desc')).length;
      if (n) { e.removeAttribute('hidden'); e.setInnerContent(String(n)); }
    } })
    .on('#salary-directory select', { element(e) { select = e.getAttribute('name') || ''; } })
    .on('#salary-directory select option', { element(e) {
      const want = (p as any)[select] || (select === 'salary_sort' ? 'salary-desc' : '');
      if ((e.getAttribute('value') ?? '') === want) e.setAttribute('selected', ''); else e.removeAttribute('selected');
    } })
    .on('meta[name="robots"]', { element(e) { if (noindex) e.setAttribute('content', 'noindex, follow'); } })
    .on('link[rel="canonical"]', { element(e) { if (noindex) e.remove(); } })
    .on('title', { text(t) { if (requested > 1 && t.text.includes(' | NBA Salaries')) t.replace(esc(t.text.replace(' | NBA Salaries', ` — Page ${requested} | NBA Salaries`)), { html: true }); } })
    .transform(page);
}

// ---------------------------------------------------------------------------------------------------------------
// Search: WordPress URLs, 10 results a page, ranked like WordPress (phrase in title, then all words in title,
// then other matches; newest first within each group).
type Item = { id: number; type: string; title: string; url: string; date: string; image: { src: string } | null; excerpt: string; text: string };
const SEARCH_PER_PAGE = 10;
const enc = (s: string) => encodeURIComponent(s).replace(/%20/g, '+');

function searchRequest(url: URL): { term: string; page: number } | null {
  let m = url.pathname.match(/^\/search\/([^/]+)\/(?:page\/(\d+)\/)?$/);
  if (m) return { term: decodeURIComponent(m[1].replace(/\+/g, ' ')), page: Number(m[2] || 1) };
  if (!url.searchParams.has('s')) return null;
  m = url.pathname.match(/^\/(?:page\/(\d+)\/)?$/);
  if (!m) return null;
  return { term: url.searchParams.get('s') || '', page: Number(m[1] || url.searchParams.get('paged') || 1) };
}

function find(term: string): Item[] {
  const q = term.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const fq = fold(q), fw = words.map(fold);
  const rank = (i: Item) => { const t = fold(i.title); return t.includes(fq) ? 0 : fw.every((w) => t.includes(w)) ? 1 : 2; };
  return (items as Item[])
    .filter((i) => fw.every((w) => fold(i.title).includes(w) || fold(i.excerpt).includes(w) || i.text.includes(w)))
    .map((i) => ({ i, r: rank(i) }))
    .sort((a, b) => a.r - b.r || (a.i.date < b.i.date ? 1 : a.i.date > b.i.date ? -1 : 0))
    .map((x) => x.i);
}

function resultCard(i: Item): string {
  const slug = i.url.split('/').filter(Boolean).pop() || '';
  let img = '', kind = 'Page', sub = i.excerpt;
  if (i.type === 'player') {
    const p = leagueBySlug[slug];
    kind = 'Player';
    img = p?.nba ? `/img/p/${p.nba}-t.avif` : '/img/player.svg';
    if (p) sub = `${teamBySlug[p.team]?.name || ''} · ${p.salary ? '$' + p.salary.toLocaleString('en-US') : ''} in 2026-27`;
  } else if (i.type === 'teams') {
    const t = teamBySlug[slug];
    kind = 'Team';
    img = t ? `/img/t/${t.nbaTeamId}.svg` : '';
    if (t) sub = `${t.conference}ern Conference · ${t.division} Division · $${t.payroll.toLocaleString('en-US')} cap payroll`;
  } else if (i.type === 'post') {
    kind = 'Article';
    img = i.image?.src || '';
  }
  if (sub.length > 200) sub = sub.slice(0, 200).replace(/\s+\S*$/, '') + '…';
  return `<li><a class="sres${i.type === 'teams' ? ' is-team' : ''}" href="${esc(i.url)}">${img ? `<img src="${esc(img)}" alt="" width="56" height="56" loading="lazy">` : '<span class="sres-i" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg></span>'}`
    + `<span><small>${kind}</small><b>${esc(i.title)}</b><span>${esc(sub)}</span></span></a></li>`;
}

async function renderSearch(assets: Fetcher, url: URL, term: string, page: number): Promise<Response> {
  const all = find(term);
  const pages = Math.max(1, Math.ceil(all.length / SEARCH_PER_PAGE));
  if (all.length && page > pages) return notFound(assets, url);
  const visible = all.slice((page - 1) * SEARCH_PER_PAGE, page * SEARCH_PER_PAGE);
  const link = (n: number) => esc(`${n > 1 ? `/page/${n}/` : '/'}?s=${enc(term)}`);
  const nav = pages > 1 ? `<nav class="pager" style="margin-top:24px" aria-label="Search pages">${page > 1 ? `<a href="${link(page - 1)}" style="padding:0 16px">Previous</a>` : ''}<span>Page ${page} of ${pages}</span>${page < pages ? `<a href="${link(page + 1)}" style="padding:0 16px">Next</a>` : ''}</nav>` : '';
  const body = term.trim()
    ? all.length
      ? `<p class="muted">${all.length} result${all.length === 1 ? '' : 's'} for “${esc(term)}”</p><ol class="sres-list">${visible.map(resultCard).join('')}</ol>${nav}`
      : `<p class="lede">Nothing matches “${esc(term)}”. Try a player’s surname or a team name, or browse the <a href="/">player</a> and <a href="/teams/">team</a> directories.</p>`
    : '<p class="muted">Type a player, team or topic above.</p>';
  const title = `You searched for ${esc(term)}${page > 1 ? ` - Page ${page} of ${pages}` : ''} - NBA Salaries`;
  const tpl = await assets.fetch(new URL('/search/', url));
  let html = await tpl.text();
  html = html.replace(/<!--results-->[\s\S]*?<!--\/results-->/, body)
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1https://nbasalaries.com/search/${esc(enc(term))}/`)
    .replace('Search NBA Salaries</h1>', `Results for “${esc(term)}”</h1>`)
    .replace('name="s" placeholder', `name="s" value="${esc(term)}" placeholder`);
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

// Discovery documents: readable from any origin, cached for an hour; HEAD answers with the catalog link (RFC 9727).
function discovery(request: Request, body: string, type: string): Response {
  const headers = { 'content-type': type, 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600', link: '</.well-known/api-catalog>; rel="api-catalog"' };
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD', ...headers } });
  return new Response(request.method === 'HEAD' ? null : body, { headers });
}

// Agents that ask for markdown (Accept: text/markdown ahead of, or instead of, text/html) get the page's .md copy.
function wantsMarkdown(request: Request): boolean {
  const accept = (request.headers.get('accept') || '').toLowerCase();
  const md = accept.indexOf('text/markdown');
  const html = accept.indexOf('text/html');
  return md >= 0 && (html < 0 || md < html);
}

function liveSearch(url: URL): Response {
  const q = (url.searchParams.get('search') || '').trim();
  const per = Math.min(100, Math.max(1, parseInt(url.searchParams.get('per_page') || '10', 10) || 10));
  const subtypes = (url.searchParams.get('subtype') || 'player,teams').split(',');
  const hits = q ? find(q).filter((i) => subtypes.includes(i.type)) : [];
  const body = hits.slice(0, per).map((h) => ({ id: h.id, title: h.title, url: new URL(h.url, url.origin).href, type: 'post', subtype: h.type }));
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=UTF-8', 'x-wp-total': String(hits.length), 'cache-control': 'public, max-age=300' } });
}

// ---------------------------------------------------------------------------------------------------------------
// Contact form. Accepts the Breakdance FormData (fields[name] …) from the new form and any old cached page.
// Stored in D1 (table submissions), emailed to FORM_TO through the EMAIL binding when both are configured.
async function handleForm(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const wantsJson = (request.headers.get('accept') || '').includes('application/json') || new URL(request.url).pathname.startsWith('/wp-admin/');
  const reply = (ok: boolean, message = '', status = 200) => {
    if (wantsJson) return Response.json({ success: ok, data: ok ? {} : { message } }, { status });
    const back = new URL(request.headers.get('referer') || '/contact/');
    if (ok) back.searchParams.set('sent', '1');
    back.hash = 'contact-message';
    return ok ? Response.redirect(back.href, 303) : new Response(message, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  };
  if (request.method !== 'POST') return reply(false, 'Method not allowed', 405);
  let form: FormData;
  try { form = await request.formData(); } catch { return reply(false, 'Bad request', 400); }
  const action = String(form.get('action') || '');
  if (!action.startsWith('breakdance_form_')) return Response.json({ success: true, data: {} });

  const fields: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (typeof v !== 'string') continue;
    const m = k.match(/^fields\[(.+)\]$/);
    if (m) fields[m[1]] = (fields[m[1]] ? `${fields[m[1]]}, ` : '') + v.slice(0, 5000);
  }
  // Bots fill the hidden field: say thanks, keep nothing.
  if (fields.hpname) return reply(true);
  delete fields.hpname;
  if (!fields.name?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email || '') || !fields.message?.trim()) {
    return reply(false, 'Please fill in your name, a valid email address and your message.', 400);
  }
  const ip = request.headers.get('cf-connecting-ip') || '';
  if (env.TURNSTILE_SECRET) {
    const body = new FormData();
    body.append('secret', env.TURNSTILE_SECRET);
    body.append('response', String(form.get('cf-turnstile-response') || ''));
    if (ip) body.append('remoteip', ip);
    const v = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body }).then((r) => r.json<{ success: boolean }>()).catch(() => ({ success: false }));
    if (!v.success) return reply(false, 'Please complete the verification and try again.', 400);
  }

  const formName = String(form.get('form_id') || action);
  const page = request.headers.get('referer') || '';
  let id: number | undefined;
  if (env.DB) {
    const r = await env.DB.prepare('INSERT INTO submissions (form, page, fields, ip, user_agent) VALUES (?, ?, ?, ?, ?) RETURNING id')
      .bind(formName, page, JSON.stringify(fields), ip, request.headers.get('user-agent') || '').first<{ id: number }>();
    id = r?.id;
  }
  if (env.EMAIL && env.FORM_TO && env.FORM_FROM) {
    const rows = Object.entries(fields);
    const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n') + `\n\nPage: ${page}`;
    const html = `<table cellpadding="6">${rows.map(([k, v]) => `<tr><th align="left" valign="top">${esc(k)}</th><td>${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('')}</table><p>Page: ${esc(page)}</p>`;
    ctx.waitUntil(
      env.EMAIL.send({ from: { email: env.FORM_FROM, name: env.SITE_NAME }, to: env.FORM_TO, replyTo: fields.email, subject: `${fields.topic || 'New enquiry'} · ${env.SITE_NAME}`, text, html })
        .then(async () => { if (env.DB && id) await env.DB.prepare('UPDATE submissions SET emailed = 1 WHERE id = ?').bind(id).run(); })
        .catch((e) => console.error('email failed', e)),
    );
  }
  return reply(true);
}
