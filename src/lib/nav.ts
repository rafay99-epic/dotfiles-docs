// =============================================================================
// Sidebar / mobile-nav source of truth.
// =============================================================================
//
// The 4-section structure the user asked for: Installing, Installation,
// Asking important questions, Configuration. Each section has child pages
// (rendered from src/content/docs/<section>/*.mdx).
//
// To add a page: drop the MDX file under the right section folder, then add
// an entry here. Keep `slug` matching the file's slug (folder + filename
// without .mdx). `path` is what the router maps to.

export type NavItem = {
  /** Display label in the sidebar. */
  label: string;
  /** Clean URL — must match what [...slug].astro renders. */
  path: string;
  /** Lucide icon name (without the `lucide:` prefix). */
  icon: string;
};

export type NavGroup = {
  /** Section header in the sidebar (uppercase small-caps). */
  label: string;
  /** Lucide icon for the section header. */
  icon: string;
  /** Optional landing path for the section (link the header to its overview). */
  path?: string;
  /** Pages under this section. */
  items: NavItem[];
};

export const navTop: NavItem[] = [
  { label: 'Overview', path: '/', icon: 'home' },
];

export const navGroups: NavGroup[] = [
  {
    label: 'Installing',
    icon: 'package',
    path: '/installing',
    items: [
      { label: 'What gets installed', path: '/installing',           icon: 'boxes' },
      { label: 'Apps & tools',        path: '/installing/apps',      icon: 'app-window' },
      { label: 'Symlinks',            path: '/installing/symlinks',  icon: 'link' },
      { label: 'Desktop & WM',        path: '/installing/desktop',   icon: 'layout-grid' },
      { label: 'Terminal & Shell',    path: '/installing/terminal',  icon: 'terminal' },
    ],
  },
  {
    label: 'Installation',
    icon: 'download',
    path: '/installation',
    items: [
      { label: 'How to install',  path: '/installation',          icon: 'rocket' },
      { label: 'Quick install',   path: '/installation/quick',    icon: 'zap' },
      { label: 'Manual install',  path: '/installation/manual',   icon: 'wrench' },
      { label: 'Portability',     path: '/installation/portability', icon: 'laptop-minimal-check' },
    ],
  },
  {
    label: 'Asking important questions',
    icon: 'help-circle',
    path: '/questions',
    items: [
      { label: 'The wizard',          path: '/questions',           icon: 'settings-2' },
      { label: 'Every question',      path: '/questions/all',       icon: 'list-checks' },
      { label: 'Reconfigure later',   path: '/questions/reconfigure', icon: 'refresh-cw' },
    ],
  },
  {
    label: 'Configuration',
    icon: 'sliders-horizontal',
    path: '/configuration',
    items: [
      { label: 'Your local.env',      path: '/configuration',                 icon: 'key-round' },
      { label: 'Customize recipes',   path: '/configuration/customize',       icon: 'chef-hat' },
      { label: 'NAS workflow',        path: '/configuration/nas',             icon: 'server' },
      { label: 'Backup (Time Machine)', path: '/configuration/backup',        icon: 'hard-drive-upload' },
      { label: 'macOS tweaks',        path: '/configuration/macos',           icon: 'cog' },
      { label: 'Maintenance',         path: '/configuration/maintenance',     icon: 'refresh-cw' },
    ],
  },
  {
    label: 'Reference',
    icon: 'book-open',
    items: [
      { label: 'Gallery',  path: '/gallery',  icon: 'images' },
    ],
  },
];

/** Flatten every item so [...slug].astro can do exact-match lookup. */
export const allNavItems: NavItem[] = [
  ...navTop,
  ...navGroups.flatMap((g) => g.items),
];

/** Find next/prev for footer pager. */
export function adjacent(currentPath: string) {
  const idx = allNavItems.findIndex((i) => i.path === currentPath);
  return {
    prev: idx > 0 ? allNavItems[idx - 1] : null,
    next: idx >= 0 && idx < allNavItems.length - 1 ? allNavItems[idx + 1] : null,
  };
}
