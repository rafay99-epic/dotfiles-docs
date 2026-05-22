// =============================================================================
// Astro Content Collections — schema for src/content/docs/*.mdx
// =============================================================================
//
// Each MDX file under src/content/docs/ has frontmatter validated against the
// schema below. The collection drives the catch-all route src/pages/[...slug].astro
// which renders any MDX file with the right layout + nav highlight.

import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const docs = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/docs' }),
  schema: z.object({
    /** Page title — shown in <title>, the h1 of the page if not overridden in MDX, and the sidebar (via nav.ts). */
    title: z.string(),
    /** Short blurb. Appears in <meta description> and og:description. */
    description: z.string().optional(),
    /** Section this page belongs to (matches the 4 top-level sections). */
    section: z.enum(['installing', 'installation', 'questions', 'configuration', 'reference']),
    /** Sort key within the section (lower = earlier in the side-nav). */
    order: z.number().default(100),
    /** Set to true to hide from sidebar but keep page reachable by URL. */
    hidden: z.boolean().default(false),
  }),
});

export const collections = { docs };
