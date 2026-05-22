// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import icon from 'astro-icon';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://dotfiles.rafay99.com',

  vite: {
    plugins: [tailwindcss()],
  },

  // Shiki syntax highlighting — applies to markdown fenced blocks (```bash …)
  // AND to the <Code> component used inside CodeBlock.astro. Tokyo Night Storm
  // matches the rest of the site's palette.
  markdown: {
    shikiConfig: {
      theme: 'tokyo-night',
      wrap: true,
    },
  },

  integrations: [
    mdx(),
    icon({
      include: { lucide: ['*'] },
    }),
    // Emits /sitemap-index.xml + /sitemap-0.xml at build. The `site:` value at
    // the top of this config feeds the absolute URLs.
    sitemap({
      // Search-engine crawl filters — keep machine-only routes out of the index.
      filter: (page) =>
        !page.includes('/search-index.json') && !page.includes('/og/'),
    }),
  ],

  // Astro 6: clean URLs (no .html suffix) — must match vercel.json.
  trailingSlash: 'never',
  build: {
    format: 'directory',
  },
});
