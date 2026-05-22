// =============================================================================
// /search-index.json — generated at build time from the docs collection.
// =============================================================================
// The Cmd+K palette (see SearchPalette.astro) fetches this once on first open
// and caches it for the session. The shape is validated against the
// `searchEntrySchema` so a future change to either side of the wire surfaces
// as a build error instead of an empty palette.

import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { z } from 'astro/zod';
import { navGroups, navTop } from '../lib/nav';
import { searchEntrySchema, type SearchEntry } from '../lib/schemas';

export const GET: APIRoute = async () => {
  const docs = await getCollection('docs');

  // Map each clean URL to the section label it lives under, so search results
  // can show "Installation" / "Configuration" / etc. next to each title.
  const sectionLabel = new Map<string, string>();
  for (const item of navTop) sectionLabel.set(item.path, 'Overview');
  for (const group of navGroups) {
    for (const item of group.items) sectionLabel.set(item.path, group.label);
  }

  const items: SearchEntry[] = [];

  // Manual: the landing page isn't in the content collection.
  items.push({
    title: 'Overview',
    url: '/',
    page: 'Overview',
    snippet:
      'Tokyo Night macOS dotfiles — AeroSpace tiling, SketchyBar, Ghostty, Starship, synced Zsh + Fish.',
    kind: 'page',
  });

  // One entry per MDX page.
  for (const entry of docs) {
    if (entry.data.hidden) continue;
    const slug = entry.id.replace(/\.mdx$/, '').replace(/\/index$/, '');
    const url = '/' + slug;
    items.push({
      title: entry.data.title,
      url,
      page: sectionLabel.get(url) ?? entry.data.section,
      snippet: entry.data.description ?? '',
      kind: 'page',
    });
  }

  // Validate before serialising — protects the palette from any drift in this
  // generator (e.g. a future edit that forgets to set `kind`).
  const validated = z.array(searchEntrySchema).parse(items);

  return new Response(JSON.stringify(validated), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
};
