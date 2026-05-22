#!/usr/bin/env node
// =============================================================================
// zip-wallpapers.mjs — bundle every wallpaper into public/wallpapers.zip so the
// gallery's "Download all" button can serve a single archive.
// =============================================================================
// Runs in `prebuild` (see package.json) so the archive is always in sync with
// whatever's currently in public/images/wallpapers/. Uses the system `zip`
// command via child_process so there's zero npm dependency to keep in sync.
//
// Both macOS and the Vercel build image (Amazon Linux) ship `zip` in PATH —
// no setup needed. If it's ever missing the script exits gracefully without
// failing the build; the gallery falls back to per-image downloads.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const repoRoot = resolve(dirname(__filename), '..');
const wallpapersDir = resolve(repoRoot, 'public/images/wallpapers');
const outputZip = resolve(repoRoot, 'public/wallpapers.zip');

function log(msg) {
  console.log(`[zip-wallpapers] ${msg}`);
}

try {
  // Quick sanity check — anything to zip?
  const entries = readdirSync(wallpapersDir).filter(
    (name) => !name.startsWith('.') && /\.(png|jpe?g|webp|gif|avif)$/i.test(name),
  );

  if (entries.length === 0) {
    log('no wallpapers found, skipping');
    process.exit(0);
  }

  // Remove the stale archive first; `zip` would otherwise append to it.
  rmSync(outputZip, { force: true });
  mkdirSync(dirname(outputZip), { recursive: true });

  // -j strips paths so the archive is flat (foo.png instead of
  // wallpapers/foo.png inside the zip); -q quiets the per-file log; -X drops
  // extra macOS xattrs that bloat the file.
  execFileSync(
    'zip',
    ['-j', '-q', '-X', outputZip, ...entries.map((e) => resolve(wallpapersDir, e))],
    {
      stdio: ['ignore', 'inherit', 'inherit'],
    },
  );

  log(
    `bundled ${entries.length} wallpaper${entries.length === 1 ? '' : 's'} → public/wallpapers.zip`,
  );
} catch (err) {
  // Don't fail the build on a missing `zip` binary or any other zip mishap —
  // the gallery still works without the archive (each image downloads
  // individually). Surface the issue loudly though.
  console.warn(`[zip-wallpapers] could not create archive: ${err.message}`);
  process.exit(0);
}
