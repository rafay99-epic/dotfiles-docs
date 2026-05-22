// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import icon from 'astro-icon';

// https://astro.build/config
export default defineConfig({
  site: 'https://dotfiles.rafay99.com',

  vite: {
    plugins: [tailwindcss()],
  },

  integrations: [
    mdx(),
    icon({
      // Lucide icons match the existing site's iconography.
      // Use as: <Icon name="lucide:zap" /> in .astro / .mdx
      include: { lucide: ['*'] },
    }),
  ],

  // Astro 6: clean URLs (no .html suffix) — must match vercel.json.
  trailingSlash: 'never',
  build: {
    format: 'directory',
  },
});
