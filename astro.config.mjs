// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://nbasalaries.com',
  // Same URLs as WordPress: every page ends in a slash and builds as /path/index.html.
  trailingSlash: 'ignore',
  build: { format: 'directory', inlineStylesheets: 'always' },
  compressHTML: true,
  output: 'static',
  devToolbar: { enabled: false },
  vite: { build: { assetsInlineLimit: 0 } },
});
