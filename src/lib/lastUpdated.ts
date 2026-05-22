// =============================================================================
// lastUpdated.ts — resolves a "last updated" ISO date for a content file.
// =============================================================================
//
// Prefers `git log -1 --format=%aI -- <path>` so the timestamp reflects the
// last meaningful edit (not a random `touch`). Falls back to the file's
// mtime when git history is unavailable — which happens when:
//   - the file is uncommitted (local dev),
//   - the CI/CD runner does a shallow clone that doesn't include the commit
//     that touched this file (Vercel does this by default).
//
// All resolution happens once per file path; results are cached for the
// lifetime of the process so a build with N pages does N execFileSync calls
// at most.

import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';

const cache = new Map<string, string>();
// `import.meta.dirname` resolves to a chunk path inside .prerender/ during
// the static build, which breaks file lookups. `process.cwd()` is the
// project root for both `astro dev` and `astro build`.
const repoRoot = process.cwd();

function gitDateFor(absPath: string): string | null {
  try {
    const out = execFileSync(
      'git',
      ['log', '-1', '--format=%aI', '--', absPath],
      { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
}

function mtimeFor(absPath: string): string {
  return statSync(absPath).mtime.toISOString();
}

/**
 * Last-updated ISO date for a content file.
 * @param relativePath  Path relative to the repo root, e.g. `src/content/docs/foo.mdx`.
 */
export function getLastUpdated(relativePath: string): string {
  const cached = cache.get(relativePath);
  if (cached) return cached;

  const abs = resolve(repoRoot, relativePath);
  const date = gitDateFor(abs) ?? mtimeFor(abs);
  cache.set(relativePath, date);
  return date;
}

/** Human-friendly relative date (e.g. "3 days ago"). Pure, no I/O. */
export function relativeDate(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diff = Math.max(0, now - then);
  const s = Math.floor(diff / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} month${mo === 1 ? '' : 's'} ago`;
  const y = Math.floor(d / 365);
  return `${y} year${y === 1 ? '' : 's'} ago`;
}
