// =============================================================================
// Astro Content Collections — schema for src/content/docs/*.mdx
// =============================================================================
//
// Each MDX file under src/content/docs/ has frontmatter validated against the
// schema declared in src/lib/schemas.ts. Keeping the schema there (rather than
// inline here) means components / pages / endpoints share the same Zod object
// and the same inferred TypeScript type.

import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { docFrontmatterSchema } from './lib/schemas';

const docs = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/docs' }),
  schema: docFrontmatterSchema,
});

export const collections = { docs };
