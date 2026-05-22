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
    sitemap({
      filter: (page) => !page.includes('/search-index.json') && !page.includes('/og/'),
    }),
  ],

  // Astro 6: clean URLs (no .html suffix). We accept `/foo` AND `/foo/` at
  // request time because Vercel auto-redirects `/foo/` → `/foo` in production
  // (vercel.json has `trailingSlash: false`) — but `astro preview` doesn't
  // redirect, it just 404s under `trailingSlash: 'never'`. Using `'ignore'`
  // here makes local preview match Vercel's lenient behaviour; the build
  // still emits `<slug>/index.html` files because `format: 'directory'`.
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
});
