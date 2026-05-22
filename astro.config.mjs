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
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
  },
});
