// =============================================================================
// schemas.ts — single source of truth for every runtime-validated shape.
// =============================================================================
//
// Every data structure that crosses a boundary — frontmatter, the nav config,
// the search-index endpoint, component props that take rich data — declares
// its Zod schema here and exports both the schema and the inferred TS type.
//
// Components/pages then import the inferred type for build-time type safety
// AND call .parse(...) at runtime to catch shape drift from agent-written MDX
// or future authoring mistakes.

import { z } from 'astro/zod';

// ── Doc sections ────────────────────────────────────────────────────────────
/** Closed set of top-level documentation sections. Add new sections here only
 *  when you've also added the corresponding `src/content/docs/<section>/` folder
 *  AND a matching entry in `src/lib/nav.ts`. */
export const docSectionSchema = z.enum([
  'installing',
  'installation',
  'questions',
  'configuration',
  'reference',
]);
export type DocSection = z.infer<typeof docSectionSchema>;

// ── MDX frontmatter ─────────────────────────────────────────────────────────
/** Frontmatter for every `src/content/docs/**\/*.mdx` file. */
export const docFrontmatterSchema = z.object({
  /** Page title — shown in <title>, the h1 of the page if not overridden in
   *  MDX, and the sidebar (via nav.ts). */
  title: z.string().min(1, 'title is required'),
  /** Short blurb. Appears in <meta description> and og:description. */
  description: z.string().optional(),
  /** Section this page belongs to. */
  section: docSectionSchema,
  /** Sort key within the section (lower = earlier in the side-nav). */
  order: z.number().int().nonnegative().default(100),
  /** Hide from sidebar but keep the page reachable by URL. */
  hidden: z.boolean().default(false),
});
export type DocFrontmatter = z.infer<typeof docFrontmatterSchema>;

// ── Lucide icon names ───────────────────────────────────────────────────────
/** Lucide icon name without the `lucide:` prefix. Stored as a branded string
 *  so we can later swap in a literal-union of every Lucide name if we want
 *  exhaustive coverage — for now `string` keeps the schema permissive. */
export const lucideIconNameSchema = z.string().regex(/^[a-z0-9-]+$/, {
  message: 'Lucide icon names are kebab-case ASCII',
});
export type LucideIconName = z.infer<typeof lucideIconNameSchema>;

// ── Navigation ──────────────────────────────────────────────────────────────
/** Clean URL — must start with `/`, no `.html`, no trailing slash. */
export const cleanPathSchema = z
  .string()
  .startsWith('/', { message: 'paths must start with /' })
  .refine((p) => p === '/' || !p.endsWith('/'), 'no trailing slash')
  .refine((p) => !p.endsWith('.html'), 'no .html suffix');
export type CleanPath = z.infer<typeof cleanPathSchema>;

export const navItemSchema = z.object({
  /** Display label in the sidebar. */
  label: z.string().min(1),
  /** Clean URL — must match what [...slug].astro renders. */
  path: cleanPathSchema,
  /** Lucide icon name (without the `lucide:` prefix). */
  icon: lucideIconNameSchema,
});
export type NavItem = z.infer<typeof navItemSchema>;

export const navGroupSchema = z.object({
  /** Section header in the sidebar. */
  label: z.string().min(1),
  /** Lucide icon for the section header. */
  icon: lucideIconNameSchema,
  /** Optional landing path for the section. */
  path: cleanPathSchema.optional(),
  /** Pages under this section. */
  items: z.array(navItemSchema).min(1),
});
export type NavGroup = z.infer<typeof navGroupSchema>;

// ── Search index ────────────────────────────────────────────────────────────
export const searchKindSchema = z.enum(['page', 'section']);
export type SearchKind = z.infer<typeof searchKindSchema>;

/** One entry in `/search-index.json` — the shape the Cmd+K palette reads. */
export const searchEntrySchema = z.object({
  title: z.string().min(1),
  url: cleanPathSchema,
  /** Section label shown in the meta row + scored against. */
  page: z.string(),
  /** Short blurb — scored against. */
  snippet: z.string(),
  /** 'page' renders a file glyph; 'section' a hash glyph. */
  kind: searchKindSchema,
});
export type SearchEntry = z.infer<typeof searchEntrySchema>;

// ── Gallery image (Lightbox component) ──────────────────────────────────────
export const galleryImageSchema = z.object({
  /** Root-relative path (e.g. `/images/wallpapers/foo.png`). */
  src: z.string().startsWith('/', { message: 'image src must be root-relative (/images/...)' }),
  /** Short alt text — also used as caption if `caption` is omitted. */
  alt: z.string().min(1, 'alt text is required for accessibility'),
  caption: z.string().optional(),
  /** Filename suggested in the browser's download dialog. Falls back to the
   *  last segment of `src` if omitted. */
  downloadAs: z.string().optional(),
});
export type GalleryImage = z.infer<typeof galleryImageSchema>;

// ── Page headings (TOC) ─────────────────────────────────────────────────────
export const docHeadingSchema = z.object({
  depth: z.number().int().min(2).max(6),
  slug: z.string().min(1),
  text: z.string().min(1),
});
export type DocHeading = z.infer<typeof docHeadingSchema>;
