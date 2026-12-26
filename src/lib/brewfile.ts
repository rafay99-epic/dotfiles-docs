// =============================================================================
// brewfile.ts — the package list for the Apps page, read at build time.
// =============================================================================
// Reads the Brewfile from the dotfiles repo, so the page always lists what the
// installer really installs as of the last build. Descriptions come from
// Homebrew, or from the tap's own file for packages outside Homebrew.
//
// No Brewfile fails the build: Vercel then keeps the previous version online,
// which beats publishing an empty page. A missing description is only left out.

const BREWFILE_URL = 'https://raw.githubusercontent.com/rafay99-epic/dotfiles/main/Brewfile';

export interface BrewPackage {
  name: string;
  description: string;
  homepage: string | null;
}

export interface BrewSection {
  title: string;
  packages: BrewPackage[];
  /** VS Code extension ids, listed after the packages. */
  extensions: string[];
}

type Kind = 'brew' | 'cask';

const SECTION = /^# ── (.+?) ─+$/;
const PACKAGE = /^(brew|cask) +"([^"]+)"[^#]*(?:# *(.*))?$/;
const EXTENSION = /^vscode +"([^"]+)"/;

async function getText(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

/** Description and homepage, from Homebrew's API or the tap's Ruby file. */
async function lookUp(kind: Kind, fullName: string): Promise<Omit<BrewPackage, 'name'> | null> {
  const [owner, tap, name] = fullName.split('/');
  if (owner && tap && name) {
    const folder = kind === 'cask' ? 'Casks' : 'Formula';
    const ruby = await getText(
      `https://raw.githubusercontent.com/${owner}/homebrew-${tap}/HEAD/${folder}/${name}.rb`,
    );
    const field = (key: string) => ruby?.match(new RegExp(`^\\s*${key} "(.+)"`, 'm'))?.[1];
    return { description: field('desc') ?? '', homepage: field('homepage') ?? null };
  }

  const api = kind === 'cask' ? 'cask' : 'formula';
  const json = await getText(`https://formulae.brew.sh/api/${api}/${fullName}.json`);
  if (json === null) return null;
  const { desc, homepage } = JSON.parse(json) as { desc: string | null; homepage: string | null };
  return { description: desc ?? '', homepage };
}

async function load(): Promise<BrewSection[]> {
  const brewfile = await getText(BREWFILE_URL);
  if (brewfile === null) throw new Error(`Could not download ${BREWFILE_URL}`);

  const sections: { title: string; packages: Promise<BrewPackage>[]; extensions: string[] }[] = [];
  for (const line of brewfile.split('\n')) {
    const title = SECTION.exec(line)?.[1];
    if (title) sections.push({ title, packages: [], extensions: [] });

    const section = sections.at(-1);
    const extension = EXTENSION.exec(line)?.[1];
    if (extension) section?.extensions.push(extension);

    const [, kind, fullName, comment = ''] = PACKAGE.exec(line) ?? [];
    if (!kind || !fullName) continue;
    section?.packages.push(
      lookUp(kind as Kind, fullName).then((found) => ({
        name: fullName.split('/').at(-1) ?? fullName,
        // The Brewfile's own comment, without its [signin] / [password] tag.
        description: found?.description || comment.replace(/\[\w+\] */, ''),
        homepage: found?.homepage ?? null,
      })),
    );
  }
  if (sections.length === 0) throw new Error('The Brewfile has no "# ── Section ──" headings');

  return Promise.all(
    sections.map(async (section) => ({
      ...section,
      packages: await Promise.all(section.packages),
    })),
  );
}

let cached: Promise<BrewSection[]> | undefined;

/** The Brewfile's sections in order. Downloaded once per build. */
export function getBrewfile(): Promise<BrewSection[]> {
  cached ??= load();
  return cached;
}
