# nbasalaries.com

Astro site on Cloudflare Workers. Every page is built ahead of time from JSON in `src/data`. A small Worker handles
the parts that depend on the request: directory filters, search and the contact form. URLs, titles, meta
descriptions, canonicals, Open Graph tags and Yoast JSON-LD are the same as on the old WordPress site.

About 580 pages: 530 players, 30 teams, articles, information pages, search and 404.

## Deploys

GitHub Actions (`.github/workflows/deploy.yml`) builds and deploys every push:

| Branch       | Worker                | URL                                                              |
| ------------ | --------------------- | ---------------------------------------------------------------- |
| `main`       | `nbasalaries`         | production (nbasalaries.com once the domain is switched over)    |
| anything else | `nbasalaries-staging` | https://staging.nbasalaries.com: noindex, robots.txt disallows all |

From a terminal: `npm run deploy:staging` or `npm run deploy` (these need `CLOUDFLARE_API_TOKEN`).

## Where things are

- `src/data/`: the content.
  - `players/<slug>.json`, `teams/<slug>.json`, `pages/<name>.json`, `articles/<slug>.json`: one file per page,
    including its `meta` (title, description, robots, canonical, OG, Twitter, JSON-LD).
  - `league.json`: the directory rows for players and teams.
  - `search.json`: the search index used by the Worker.
- `src/pages/`: routes.
  - `players/[slug].astro`, `teams/[slug].astro`, `[slug].astro` (information pages and articles), `index.astro`,
    `teams/index.astro`, `articles/index.astro`, `search/`, `404.astro`.
  - `[sitemap].xml.ts`: `/sitemap_index.xml`, `/sitemap.xml`, `page-`, `post-`, `player-` and `teams-sitemap.xml`.
  - `og/[...path].ts`: 1200×630 share cards, drawn at build time by `src/lib/og.ts` and cached in `.cache/og`.
  - `data/*.json.ts`: JSON the browser loads on demand (directory rows, command-palette search index).
- `src/layouts/Base.astro`: the `<head>` (meta, schema, icons, speculation rules), header, footer, ⌘K palette and
  the deferred analytics.
- `src/components/`: page sections.
- `src/render/`: HTML for directory rows plus filter and sort logic. The Astro build, the browser and the Worker
  all use it, so a row looks the same wherever it is rendered.
- `src/scripts/`: browser code (theme, palette, directory, live counters, charts, form). It is bundled and loaded
  with `defer`.
- `src/styles/`: `base.css` (tokens and shared components), `directory.css` and `profile.css`. CSS is inlined into
  each page.
- `src/worker.ts`: the Worker.
- `public/`: fonts, images (`img/p` headshots, `img/t` logos, `img/a` article covers), icons, `robots.txt`,
  `_headers` (security and cache headers) and `_redirects`.

## The Worker

It runs first for `/`, `/teams/`, `/page/*`, `/search/*`, `/wp-json/*`, `/wp-admin/*` and `/api/*`. Every other
request goes straight to the static files. On staging it runs for everything, so that every response is noindex.

- **Directory URLs.** `?salary_team=`, `salary_group`, `salary_position`, `salary_sort`, `directory_page` on `/`
  and `/teams/`: rows are filtered, sorted and paged into the built page. Filtered views are `noindex, follow`, as
  on WordPress.
- **Search.** `/?s=term`, `/page/N/?s=term` and `/search/term/` render results. `/wp-json/wp/v2/search` returns the
  same JSON as the WordPress REST API.
- **Contact form.** `/api/forms` (and `/wp-admin/admin-ajax.php`) stores each submission in D1 (table
  `submissions`). It emails the submission through the `EMAIL` binding (`send_email` in `wrangler.jsonc`)
  once `FORM_TO` is set in the dashboard. On the Workers Free plan that needs Email Routing enabled on nbasalaries.com and
  FORM_TO set to a verified destination address; onboarding the domain to Email Sending lifts that limit. Turnstile is optional: set
  `PUBLIC_TURNSTILE_SITE_KEY` at build time and `TURNSTILE_SECRET` on the Worker.

To read submissions:

```bash
npx wrangler d1 execute nbasalaries --remote --command "select * from submissions order by id desc limit 20"
```

## Analytics

Google Analytics 4 (`G-QPK9L46XZ6`, the same property the WordPress site used) and, once `PUBLIC_CLARITY_ID` is set as
a GitHub Actions variable or in `.env`, Microsoft Clarity. Both run on nbasalaries.com only, never on staging or previews,
and wait for the first scroll, tap, keypress or pointer move, or 6 seconds, so they never slow down the first paint.
Google Consent Mode keeps Analytics cookieless in the UK, the EU, Iceland, Liechtenstein, Norway and Switzerland, where
the site would otherwise need a consent banner, and turns its advertising signals off everywhere. The cookie notice and
privacy policy describe exactly this; change them if the setup changes. Cloudflare Web Analytics is also on, added by
Cloudflare at the edge for browser requests (curl without an HTML Accept header won't see it), and sets no cookies.

## For AI assistants

- Every page has a markdown copy at the same path ending in `.md` (`/players/stephen-curry/` → `/players/stephen-curry.md`,
  `/` → `/index.md`), written at the end of `astro build` from the finished HTML by `scripts/markdown.mjs`. Pages link
  it with `<link rel="alternate" type="text/markdown">`. Where the Worker runs (every request on staging; `/`,
  `/teams/` and the other `run_worker_first` paths in production), `Accept: text/markdown` also gets the copy.
- `/llms.txt` (site map for assistants) and `/llms-full.txt` (every salary and payroll as markdown tables) are built
  from `src/pages/llms*.txt.ts`; `/data/players.csv` and `/data/teams.csv` from `src/pages/data/`.
- `/mcp` is an MCP server (Streamable HTTP, stateless, read-only, no sign-in) in `src/mcp.ts`: search, get_player,
  get_team, list_players, list_teams, compare_players and get_league_figures. All of these read the same records,
  `src/render/ai.ts`, so they always match the pages.
- MCP Apps: get_player, get_team, list_players, list_teams and compare_players point at `ui://nbasalaries/salary-card.html`
  (`src/render/mcp-view.ts`), a self-contained card that Claude, ChatGPT and other MCP Apps hosts draw under the answer
  (player contract card, payroll gauge with roster, ranked lists, comparison with metric tabs). Photos, logos and team
  colours travel in the result's `_meta`, so the model's context stays lean. Roster rows open that player's card in
  place where the host can proxy tool calls.
- WebMCP: `Base.astro` registers the MCP tools, plus `read_this_page`, with `document.modelContext` in browsers that have
  a built-in agent (Chrome origin trial). Feature-detected, so other browsers download nothing and run nothing. Set
  `PUBLIC_WEBMCP_TOKEN` to the Chrome origin trial token to switch it on for every Chrome visitor.
- Discovery: the Worker serves the MCP server card at `/.well-known/mcp/server-card.json` (also `/.well-known/mcp.json`
  and `/.well-known/mcp-server-card`, as the path is not settled) and an RFC 9727 catalog at `/.well-known/api-catalog`,
  linked from every page with `<link rel="api-catalog">`.
- The `.md` copies and llms files send `X-Robots-Tag: noindex` (`public/_headers`) so search engines index the pages,
  not the copies. Home and `/teams/` carry a schema.org `Dataset` pointing at the CSV and JSON downloads.

## Updating content

While WordPress is still live, `npm run sync` refreshes all content from it:

- crawls the sitemaps into `scripts/port-snapshot/`
- reruns `scripts/extract/*`, the search index and `scripts/images.mjs`

Check `git diff --stat src/data` afterwards.

After go-live, edit the JSON in `src/data` directly. For a trade, signing, waiver or extension:

1. Edit the player file, his row in `league.json` (team and salary) and the contract rows in the team files. Waived
   salary goes in the team's `Dead Cap` detail in `league.json`.
2. Set `_snapshot` in `scripts/team-adjustments.json` to the day the rosters were checked.
3. Run `npm run refresh` (`npm run refresh -- --check` only lists the changes). It recalculates payrolls, ranks, cap
   and tax lines, payroll shares, the league lists, and the figures on the home, teams, about and article pages, and
   dates every page it changed. It prints a "by hand" line for any sentence it cannot safely reword.
4. A player who leaves the league: move his file to `src/data/inactive/`, take him out of `league.json` and
   `search.json`, and add a 302 to his last club in `public/_redirects`.

The build fetches headshots for new players from NBA.com (`scripts/images.mjs`).

## Run locally

```bash
npm install
npm run dev        # Astro dev server (no Worker)
npm run preview    # build + wrangler dev: Worker, forms and a local D1
```

The first build draws every share card, which takes a couple of minutes. Later builds reuse `.cache/og`.
