// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { writeMarkdown } from './scripts/markdown.mjs';

export default defineConfig({
  site: 'https://nbasalaries.com',
  // Same URLs as WordPress: every page ends in a slash and builds as /path/index.html.
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'always' },
  compressHTML: true,
  output: 'static',
  devToolbar: { enabled: false },
  // A markdown copy of every page for AI assistants and agents (/players/x/ → /players/x.md).
  integrations: [
    {
      name: 'markdown-copies',
      hooks: { 'astro:build:done': async ({ dir, logger }) => logger.info(`${await writeMarkdown(fileURLToPath(dir))} markdown copies`) },
    },
  ],
  vite: { build: { assetsInlineLimit: 0 } },
});
