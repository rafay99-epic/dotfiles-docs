// =============================================================================
// Heading extraction for the "On this page" TOC.
// =============================================================================
// The migrated MDX files use a mix of markdown headings (`## Heading`) and raw
// HTML headings with explicit IDs (`<h2 id="anchor">Heading</h2>` — the form
// MDX accepts when an author wants a chosen anchor instead of a slugified one).
//
// Astro's render(entry).headings only sees the markdown form. To populate the
// TOC consistently for both forms, walk the raw MDX body and pick up either.

import GithubSlugger from 'github-slugger';
import { z } from 'astro/zod';
import { docHeadingSchema, type DocHeading } from './schemas';

export type { DocHeading };

const HTML_HEADING = /^<h([2-6])\s+id="([^"]+)">(.+?)<\/h\1>\s*$/;
const MD_HEADING = /^(#{2,6})\s+(.+?)\s*$/;

/** Strip simple markdown / inline-code from heading text so the TOC reads cleanly. */
function clean(text: string): string {
  return text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim();
}

export function extractHeadings(body: string): DocHeading[] {
  const slugger = new GithubSlugger();
  const out: DocHeading[] = [];
  let inFence = false;

  for (const rawLine of body.split('\n')) {
    const line = rawLine.trimEnd();

    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const html = HTML_HEADING.exec(line);
    if (html) {
      // Regex matched 3 capture groups by construction — destructure with
      // explicit names so noUncheckedIndexedAccess doesn't treat them as
      // `string | undefined`. The schema parse at function exit is the final
      // guard against a malformed value sneaking through.
      const [, depthRaw, slug, text] = html as unknown as readonly [
        string,
        string,
        string,
        string,
      ];
      out.push({
        depth: Number.parseInt(depthRaw, 10),
        slug,
        text: clean(text),
      });
      slugger.slug(slug); // reserve so a later markdown heading doesn't collide
      continue;
    }

    const md = MD_HEADING.exec(line);
    if (md) {
      const [, hashes, rawText] = md as unknown as readonly [string, string, string];
      const text = clean(rawText);
      out.push({
        depth: hashes.length,
        slug: slugger.slug(text),
        text,
      });
    }
  }

  // Validate at the boundary — if a future change to this function produces a
  // heading with depth 7 or an empty slug, fail loud at build instead of
  // silently rendering a broken TOC link.
  return z.array(docHeadingSchema).parse(out);
}
