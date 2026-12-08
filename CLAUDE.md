# nbasalaries.com

Read README.md first. Rules:

1. URLs never change (trailing slashes, same paths as WordPress). Redirects go in `public/_redirects`.
2. Meta is preserved: titles, descriptions, canonicals, OG/Twitter and JSON-LD come from each page's `meta` in
   `src/data`. Only `og:image` is replaced, by the generated card.
3. Keep pages fast: no new third-party scripts in `<head>`, no client framework, images as AVIF with width/height,
   CSS stays inlined. Analytics load only after interaction (see `Base.astro`).
4. Inline `<script>`/`<style>` in `.astro` files carry `is:inline`, and `{` `}` in text are written `&#123;` `&#125;`.
5. Shared things belong in `src/layouts/Base.astro`, `src/components/` or `src/render/` (used by the Worker too),
   not copied into pages.
6. Run `npm run build` after changes. For Worker changes, run `npm run preview` and try the URL with a query string.
7. Form recipient addresses and secrets are Cloudflare variables, never committed.
8. Pushing to `main` deploys production; any other branch deploys staging.
