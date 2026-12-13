// MCP server at /mcp: lets AI assistants (Claude, ChatGPT, Cursor and other MCP clients) look up exact salary
// figures instead of guessing. Streamable HTTP transport, stateless: every POST carries one JSON-RPC message (or a
// batch) and gets a JSON reply; there is no session and no server-sent stream. Read-only and public, so no sign-in.
// Data comes from src/render/ai.ts, the same records as the CSV downloads and llms-full.txt. Every result carries
// the page URL so assistants can cite it.
// MCP Apps (io.modelcontextprotocol/ui): five tools point at an HTML view (src/render/mcp-view.ts) that hosts such as
// Claude and ChatGPT draw under the answer: a salary card, payroll gauge, ranked list or comparison. Hosts without
// MCP Apps ignore it and use the JSON text as before. Discovery files (server card, api-catalog) are served here too.
import { players, teams, league, roster, findPlayers, findTeam, norm, looks, SITE_URL, SEASON, type PlayerRecord, type TeamRecord } from './render/ai';
import { mdPath } from './lib/format';
import { VIEW_URI, VIEW_MIME, viewHtml } from './render/mcp-view';

type Json = Record<string, any>;
interface Hit { type: string; title: string; url: string; excerpt: string }

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'mcp-session-id, mcp-protocol-version',
  'access-control-max-age': '86400',
};
const SOURCE = `NBA Salaries (${SITE_URL}). ${SEASON} season, US dollars. Link the page url when you cite a figure.`;
const INSTRUCTIONS = `Exact ${SEASON} NBA player salaries, contracts and team payrolls from nbasalaries.com (${players.length} players, ${teams.length} teams). Salaries are scheduled base pay in US dollars. Use search or get_player/get_team for specific names, list_players and list_teams for rankings and filters, get_league_figures for the cap, tax line and aprons. Set include_page to get the full page as markdown (contract history, sources, analysis). Every result has a url: link it when you quote a figure.`;

const str = { type: 'string' };
const int = (min: number, max: number, def: number, description: string) => ({ type: 'integer', minimum: min, maximum: max, default: def, description });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
// Tools whose answers come with the salary card. Both spellings of the key: hosts read ui.resourceUri, older ones the flat key.
const WITH_VIEW = new Set(['get_player', 'get_team', 'list_players', 'list_teams', 'compare_players']);
const VIEW_KEY = 'com.nbasalaries/view';
const TOOLS = [
  {
    name: 'search',
    title: 'Search NBA Salaries',
    description: 'Find players, teams and articles on nbasalaries.com by name or keyword. Returns titles, page URLs and the 2026-27 salary or payroll where there is one.',
    inputSchema: { type: 'object', properties: { query: { ...str, description: 'Player, team or topic, e.g. "Curry", "Lakers", "max contract"' }, limit: int(1, 20, 8, 'Most results to return') }, required: ['query'] },
  },
  {
    name: 'get_player',
    title: 'Player salary and contract',
    description: 'One player\'s 2026-27 salary, league rank, share of the cap, contract type, value, guaranteed amount, end year, options, free agency, career earnings and net worth estimate. Accepts a name or nickname; returns close matches if the name is ambiguous.',
    inputSchema: { type: 'object', properties: { name: { ...str, description: 'Player name, e.g. "Stephen Curry", "Jokic", "SGA"' }, include_page: { type: 'boolean', default: false, description: 'Also return the full player page as markdown: season-by-season salary history, every contract, sources and analysis' } }, required: ['name'] },
  },
  {
    name: 'get_team',
    title: 'Team payroll and roster',
    description: 'One team\'s 2026-27 cap payroll, rank, share of the cap, position against the cap and luxury-tax line, estimated tax bill, and every player on the roster with salary and contract end.',
    inputSchema: { type: 'object', properties: { team: { ...str, description: 'Team name, nickname, city or abbreviation, e.g. "Golden State Warriors", "Warriors", "GSW"' }, include_page: { type: 'boolean', default: false, description: 'Also return the full team page as markdown: future salary grid, apron detail, payroll history and FAQs' } }, required: ['team'] },
  },
  {
    name: 'list_players',
    title: 'Rank and filter players',
    description: 'Players ranked by 2026-27 salary (or age, career earnings, name), optionally filtered by team, position, salary range, contract end or option. Use for questions like "highest-paid centers" or "players earning over $40M".',
    inputSchema: {
      type: 'object',
      properties: {
        team: { ...str, description: 'Team name or abbreviation' },
        position: { type: 'string', enum: ['Guard', 'Forward', 'Center'] },
        min_salary: { type: 'number', description: 'US dollars' },
        max_salary: { type: 'number', description: 'US dollars' },
        contract_through: { ...str, description: 'Final contract season, e.g. "2026-27" for expiring deals' },
        has_option: { type: 'boolean', description: 'Only players with a player, team or mutual option' },
        sort: { type: 'string', enum: ['salary_desc', 'salary_asc', 'age_desc', 'age_asc', 'career_desc', 'name'], default: 'salary_desc' },
        limit: int(1, 100, 25, 'Most players to return'),
        offset: int(0, 600, 0, 'Skip this many (for paging)'),
      },
    },
  },
  {
    name: 'list_teams',
    title: 'Rank and filter teams',
    description: 'All 30 team payrolls for 2026-27 ranked by payroll or estimated luxury tax, optionally filtered by conference or division.',
    inputSchema: { type: 'object', properties: { conference: { type: 'string', enum: ['Eastern', 'Western'] }, division: { type: 'string', enum: ['Atlantic', 'Central', 'Southeast', 'Northwest', 'Pacific', 'Southwest'] }, sort: { type: 'string', enum: ['payroll_desc', 'payroll_asc', 'tax_desc'], default: 'payroll_desc' } } },
  },
  {
    name: 'compare_players',
    title: 'Compare players',
    description: 'Side-by-side 2026-27 salary, rank, cap share, contract and career earnings for two to six players, with each one\'s difference from the first.',
    inputSchema: { type: 'object', properties: { names: { type: 'array', items: str, minItems: 2, maxItems: 6, description: 'Player names' } }, required: ['names'] },
  },
  {
    name: 'get_league_figures',
    title: 'League cap, tax and apron figures',
    description: '2026-27 salary cap, luxury-tax line, first and second aprons, rookie minimum, and league-wide salary totals, average and median.',
    inputSchema: { type: 'object', properties: {} },
  },
].map((t) => ({
  ...t,
  annotations: { title: t.title, ...readOnly },
  ...(WITH_VIEW.has(t.name) && { _meta: { ui: { resourceUri: VIEW_URI }, 'ui/resourceUri': VIEW_URI } }),
}));

const RESOURCE = {
  uri: VIEW_URI,
  name: 'salary-card',
  title: 'NBA salary card',
  description: 'Interactive card for salary answers: player contract card, team payroll gauge with roster, ranked lists and comparisons.',
  mimeType: VIEW_MIME,
};
const viewMeta = (origin: string) => ({ ui: { csp: { resourceDomains: [origin] }, prefersBorder: true } });

// Pictures, colours and league thresholds for the card, only for the rows in this answer.
function forView(data: Json): Json {
  const urls = new Set<string>();
  const add = (x: any) => x?.url && urls.add(x.url);
  add(data.player); add(data.team);
  for (const k of ['roster', 'players', 'teams']) (data[k] || []).forEach(add);
  return {
    season: SEASON,
    looks: Object.fromEntries([...urls].filter((u) => looks[u]).map((u) => [u, looks[u]])),
    thresholds: { salary_cap: league.salary_cap, luxury_tax_line: league.luxury_tax_line, first_apron: league.first_apron, second_apron: league.second_apron, players: league.players },
  };
}

// MCP server card: what the server is and where it lives, for clients that look before they connect. The path is not
// settled yet (SEP-2127 and IETF drafts), so the Worker serves the same card at each one in use.
export const CARD_PATHS = ['/.well-known/mcp/server-card.json', '/.well-known/mcp.json', '/.well-known/mcp-server-card'];
export function serverCard() {
  return {
    name: 'com.nbasalaries/nba-salaries',
    title: 'NBA Salaries',
    description: INSTRUCTIONS,
    version: '1.1.0',
    websiteUrl: `${SITE_URL}/`,
    documentationUrl: `${SITE_URL}/llms.txt`,
    icons: [{ src: `${SITE_URL}/icon-512.png`, mimeType: 'image/png', sizes: ['512x512'] }],
    remotes: [{ type: 'streamable-http', url: `${SITE_URL}/mcp`, supportedProtocolVersions: VERSIONS }],
    serverInfo: { name: 'nbasalaries', title: 'NBA Salaries', version: '1.1.0' },
    protocolVersion: VERSIONS[0],
    transport: { type: 'streamable-http', endpoint: '/mcp' },
    capabilities: CAPABILITIES,
    authentication: { required: false, schemes: [] },
    tools: TOOLS.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations })),
    resources: [RESOURCE],
    prompts: [],
  };
}

// RFC 9727 API catalog: one linkset naming the MCP server and the data downloads.
export function apiCatalog() {
  const at = (p: string) => `${SITE_URL}${p}`;
  return {
    linkset: [
      { anchor: at('/.well-known/api-catalog'), item: [{ href: at('/mcp') }, { href: at('/data/players.csv') }, { href: at('/data/teams.csv') }, { href: at('/llms-full.txt') }] },
      { anchor: at('/mcp'), 'service-desc': [{ href: at(CARD_PATHS[0]), type: 'application/json' }], 'service-doc': [{ href: at('/llms.txt'), type: 'text/plain' }] },
      { anchor: at('/data/players.csv'), 'service-doc': [{ href: at('/methodology/'), type: 'text/html' }], describedby: [{ href: at('/players/'), type: 'text/html' }] },
      { anchor: at('/data/teams.csv'), 'service-doc': [{ href: at('/methodology/'), type: 'text/html' }], describedby: [{ href: at('/teams/'), type: 'text/html' }] },
    ],
  };
}

class ToolError extends Error {}

const brief = (p: PlayerRecord) => ({ rank: p.rank, name: p.name, team: p.team, position: p.position, age: p.age, salary: p.salary, contract_through: p.contract_through, option: p.option, url: p.url });
const teamBrief = (t: TeamRecord) => ({ rank: t.rank, name: t.name, conference: t.conference, division: t.division, payroll: t.payroll, cap_share_pct: t.cap_share_pct, tax_salary: t.tax_salary, luxury_tax_estimate: t.luxury_tax_estimate, url: t.url });
const clampInt = (v: unknown, min: number, max: number, def: number) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

function onePlayer(name: unknown): PlayerRecord {
  const q = String(name ?? '').trim();
  if (!q) throw new ToolError('Give a player name.');
  const hits = findPlayers(q, 6);
  if (!hits.length) throw new ToolError(`No player matches "${q}". Try search, or list_players with a team.`);
  const exact = hits.filter((p) => norm(p.name) === norm(q) || p.slug === norm(q).replace(/ /g, '-'));
  if (hits.length > 1 && exact.length !== 1) throw new ToolError(`"${q}" matches several players: ${hits.map((p) => `${p.name} (${p.team})`).join('; ')}. Ask again with the full name.`);
  return exact[0] || hits[0];
}

async function page(assets: Fetcher, url: string): Promise<string | null> {
  const res = await assets.fetch(new URL(mdPath(new URL(url).pathname), SITE_URL));
  return res.ok ? res.text() : null;
}

async function callTool(name: string, args: Json, assets: Fetcher, search: (q: string) => Hit[]): Promise<Json> {
  switch (name) {
    case 'search': {
      const q = String(args.query ?? '').trim();
      if (!q) throw new ToolError('Give a search query.');
      const limit = clampInt(args.limit, 1, 20, 8);
      const hits = search(q).slice(0, limit).map((h) => {
        const slug = h.url.split('/').filter(Boolean).pop() || '';
        const type = h.type === 'teams' ? 'team' : h.type === 'post' ? 'article' : h.type;
        const p = type === 'player' ? players.find((x) => x.slug === slug) : undefined;
        const t = type === 'team' ? teams.find((x) => x.slug === slug) : undefined;
        return {
          type,
          title: h.title,
          url: new URL(h.url, SITE_URL).href,
          ...(p && { team: p.team, salary: p.salary, rank: p.rank }),
          ...(t && { payroll: t.payroll, rank: t.rank }),
          ...(!p && !t && h.excerpt && { summary: h.excerpt.replace(/<[^>]+>/g, '').slice(0, 240) }),
        };
      });
      return { query: q, results: hits, source: SOURCE };
    }
    case 'get_player': {
      const p = onePlayer(args.name);
      const { markdown, ...rec } = p;
      const out: Json = { player: { ...rec, markdown_url: markdown, rank_note: `#${p.rank} of ${players.length} by ${SEASON} salary` }, source: SOURCE };
      if (args.include_page) out.page_markdown = await page(assets, p.url);
      return out;
    }
    case 'get_team': {
      const t = findTeam(String(args.team ?? ''));
      if (!t) throw new ToolError(`No team matches "${args.team ?? ''}". Use a team name, nickname or abbreviation.`);
      const { markdown, ...rec } = t;
      const tax = t.tax_salary ?? t.payroll;
      const out: Json = {
        team: {
          ...rec,
          markdown_url: markdown,
          vs_salary_cap: t.payroll - league.salary_cap,
          vs_luxury_tax_line: tax - league.luxury_tax_line,
          over_tax_line: tax > league.luxury_tax_line,
        },
        roster: roster(t.slug).map(brief),
        notes: 'vs_* fields are dollars above (positive) or below (negative) each threshold; the tax line uses tax salary. Apron positions use apron salary and are on the team page (include_page).',
        source: SOURCE,
      };
      if (args.include_page) out.page_markdown = await page(assets, t.url);
      return out;
    }
    case 'list_players': {
      let rows = players.slice();
      if (args.team) {
        const t = findTeam(String(args.team));
        if (!t) throw new ToolError(`No team matches "${args.team}".`);
        rows = rows.filter((p) => p.team_slug === t.slug);
      }
      const pos = ({ g: 'Guard', f: 'Forward', c: 'Center' } as Record<string, string>)[String(args.position ?? '').trim().toLowerCase()[0]];
      if (pos) rows = rows.filter((p) => p.position === pos);
      if (args.min_salary != null) rows = rows.filter((p) => (p.salary ?? 0) >= Number(args.min_salary));
      if (args.max_salary != null) rows = rows.filter((p) => (p.salary ?? 0) <= Number(args.max_salary));
      if (args.contract_through) rows = rows.filter((p) => p.contract_through === String(args.contract_through));
      if (args.has_option != null) rows = rows.filter((p) => !!p.option === !!args.has_option);
      const sorts: Record<string, (a: PlayerRecord, b: PlayerRecord) => number> = {
        salary_desc: (a, b) => (b.salary ?? 0) - (a.salary ?? 0) || a.rank - b.rank,
        salary_asc: (a, b) => (a.salary ?? 0) - (b.salary ?? 0) || b.rank - a.rank,
        age_desc: (a, b) => (b.age ?? 0) - (a.age ?? 0),
        age_asc: (a, b) => (a.age ?? 99) - (b.age ?? 99),
        career_desc: (a, b) => (b.career_earnings ?? 0) - (a.career_earnings ?? 0),
        name: (a, b) => a.name.localeCompare(b.name),
      };
      rows.sort(sorts[String(args.sort)] || sorts.salary_desc);
      const offset = clampInt(args.offset, 0, 600, 0), limit = clampInt(args.limit, 1, 100, 25);
      const total = rows.length;
      const sum = rows.reduce((s, p) => s + (p.salary ?? 0), 0);
      return { total, combined_salary: sum, average_salary: total ? Math.round(sum / total) : 0, offset, players: rows.slice(offset, offset + limit).map(brief), source: SOURCE };
    }
    case 'list_teams': {
      let rows = teams.slice();
      if (args.conference) rows = rows.filter((t) => t.conference.toLowerCase().startsWith(String(args.conference).toLowerCase().slice(0, 4)));
      if (args.division) rows = rows.filter((t) => t.division.toLowerCase() === String(args.division).toLowerCase());
      if (args.sort === 'payroll_asc') rows.reverse();
      if (args.sort === 'tax_desc') rows.sort((a, b) => (b.luxury_tax_estimate ?? 0) - (a.luxury_tax_estimate ?? 0));
      return { total: rows.length, teams: rows.map(teamBrief), source: SOURCE };
    }
    case 'compare_players': {
      const names: unknown[] = Array.isArray(args.names) ? args.names.slice(0, 6) : [];
      if (names.length < 2) throw new ToolError('Give two to six player names.');
      const list = names.map(onePlayer);
      const base = list[0];
      return {
        players: list.map((p) => ({
          ...brief(p),
          cap_share_pct: p.cap_share_pct,
          contract_type: p.contract_type,
          contract_value: p.contract_value,
          guaranteed: p.guaranteed,
          career_earnings: p.career_earnings,
          salary_vs_first: p === base ? 0 : (p.salary ?? 0) - (base.salary ?? 0),
        })),
        source: SOURCE,
      };
    }
    case 'get_league_figures':
      return { ...league, methodology: `${SITE_URL}/methodology/`, source: SOURCE };
  }
  throw new RpcError(-32602, `Unknown tool: ${name}`);
}

class RpcError extends Error {
  constructor(public code: number, message: string) { super(message); }
}

const CAPABILITIES = { tools: { listChanged: false }, resources: { listChanged: false }, extensions: { 'io.modelcontextprotocol/ui': {} } };

async function handle(msg: Json, assets: Fetcher, search: (q: string) => Hit[], origin: string): Promise<Json | null> {
  const isRequest = msg && typeof msg === 'object' && typeof msg.method === 'string' && 'id' in msg;
  if (!isRequest) return null; // notifications and client responses need no reply
  const reply = (result: Json) => ({ jsonrpc: '2.0', id: msg.id, result });
  const params: Json = msg.params && typeof msg.params === 'object' ? msg.params : {};
  try {
    switch (msg.method) {
      case 'initialize': {
        const asked = String(params.protocolVersion || '');
        return reply({
          protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
          capabilities: CAPABILITIES,
          serverInfo: { name: 'nbasalaries', title: 'NBA Salaries', version: '1.1.0', websiteUrl: SITE_URL },
          instructions: INSTRUCTIONS,
        });
      }
      case 'ping':
        return reply({});
      case 'tools/list':
        return reply({ tools: TOOLS });
      case 'tools/call': {
        const name = String(params.name || '');
        if (!TOOLS.some((t) => t.name === name)) throw new RpcError(-32602, `Unknown tool: ${name}`);
        try {
          const data = await callTool(name, params.arguments && typeof params.arguments === 'object' ? params.arguments : {}, assets, search);
          const { page_markdown, ...rest } = data;
          const content = [{ type: 'text', text: JSON.stringify(rest) }];
          if (page_markdown) content.push({ type: 'text', text: page_markdown });
          return reply({ content, structuredContent: rest, ...(WITH_VIEW.has(name) && { _meta: { [VIEW_KEY]: forView(rest) } }) });
        } catch (e) {
          if (e instanceof ToolError) return reply({ content: [{ type: 'text', text: e.message }], isError: true });
          throw e;
        }
      }
      case 'resources/list':
        return reply({ resources: [{ ...RESOURCE, _meta: viewMeta(origin) }] });
      case 'resources/read': {
        if (params.uri !== VIEW_URI) throw new RpcError(-32002, `Resource not found: ${params.uri ?? ''}`);
        return reply({ contents: [{ uri: VIEW_URI, mimeType: VIEW_MIME, text: viewHtml(origin), _meta: viewMeta(origin) }] });
      }
      case 'resources/templates/list':
        return reply({ resourceTemplates: [] });
      case 'prompts/list':
        return reply({ prompts: [] });
    }
    throw new RpcError(-32601, `Method not found: ${msg.method}`);
  } catch (e) {
    const err = e instanceof RpcError ? e : new RpcError(-32603, 'Internal error');
    return { jsonrpc: '2.0', id: msg.id, error: { code: err.code, message: err.message } };
  }
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS } });

export async function handleMcp(request: Request, assets: Fetcher, search: (q: string) => Hit[]): Promise<Response> {
  const origin = new URL(request.url).origin;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') {
    // No server-sent stream (stateless server); browsers get a short explanation.
    return new Response(`NBA Salaries MCP server (Streamable HTTP). Add ${SITE_URL}/mcp to an MCP client as a remote server; no sign-in needed. Tools: ${TOOLS.map((t) => t.name).join(', ')}.\n`, {
      status: 405,
      headers: { allow: 'POST, OPTIONS', 'content-type': 'text/plain; charset=utf-8', ...CORS },
    });
  }
  const raw = await request.text();
  if (raw.length > 65536) return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400); }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.slice(0, 20).map((m) => handle(m, assets, search, origin)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  if (!body || typeof body !== 'object') return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request' } }, 400);
  const out = await handle(body as Json, assets, search, origin);
  return out ? json(out) : new Response(null, { status: 202, headers: CORS });
}
