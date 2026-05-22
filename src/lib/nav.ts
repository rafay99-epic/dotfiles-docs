// =============================================================================
// Sidebar / mobile-nav source of truth.
// =============================================================================
//
// The 4-section structure: Installing, Installation, Asking important
// questions, Configuration, plus a Reference group for adjacent material.
// Every entry is Zod-validated at module load so a typo in a path or icon
// name turns into a build error instead of a runtime 404.

import { z } from 'astro/zod';
import { navGroupSchema, navItemSchema, type NavGroup, type NavItem } from './schemas';

const navTopSource = [{ label: 'Overview', path: '/', icon: 'home' }] as const;

const navGroupsSource = [
  {
    label: 'Installing',
    icon: 'package',
    path: '/installing',
    items: [
      { label: 'What gets installed', path: '/installing', icon: 'boxes' },
      { label: 'Apps & tools', path: '/installing/apps', icon: 'app-window' },
      { label: 'Symlinks', path: '/installing/symlinks', icon: 'link' },
      { label: 'Desktop & WM', path: '/installing/desktop', icon: 'layout-grid' },
      { label: 'Terminal & Shell', path: '/installing/terminal', icon: 'terminal' },
    ],
  },
  {
    label: 'Installation',
    icon: 'download',
    path: '/installation',
    items: [
      { label: 'How to install', path: '/installation', icon: 'rocket' },
      { label: 'Quick install', path: '/installation/quick', icon: 'zap' },
      { label: 'Manual install', path: '/installation/manual', icon: 'wrench' },
      { label: 'Portability', path: '/installation/portability', icon: 'laptop-minimal-check' },
    ],
  },
  {
    label: 'Asking important questions',
    icon: 'help-circle',
    path: '/questions',
    items: [
      { label: 'The wizard', path: '/questions', icon: 'settings-2' },
      { label: 'Every question', path: '/questions/all', icon: 'list-checks' },
      { label: 'Reconfigure later', path: '/questions/reconfigure', icon: 'refresh-cw' },
    ],
  },
  {
    label: 'Configuration',
    icon: 'sliders-horizontal',
    path: '/configuration',
    items: [
      { label: 'Your local.env', path: '/configuration', icon: 'key-round' },
      { label: 'Customize recipes', path: '/configuration/customize', icon: 'chef-hat' },
      { label: 'NAS workflow', path: '/configuration/nas', icon: 'server' },
      { label: 'Backup (Time Machine)', path: '/configuration/backup', icon: 'hard-drive-upload' },
      { label: 'macOS tweaks', path: '/configuration/macos', icon: 'cog' },
      { label: 'Maintenance', path: '/configuration/maintenance', icon: 'refresh-cw' },
    ],
  },
  {
    label: 'Reference',
    icon: 'book-open',
    items: [{ label: 'Gallery', path: '/reference/gallery', icon: 'images' }],
  },
] as const;

// Runtime-validate at module load — a typo here surfaces immediately, not
// after a deploy when someone clicks a broken sidebar link.
export const navTop: readonly NavItem[] = z.array(navItemSchema).parse(navTopSource);

export const navGroups: readonly NavGroup[] = z.array(navGroupSchema).parse(navGroupsSource);

/** Flat list of every navigable item — used by the prev/next pager. */
export const allNavItems: readonly NavItem[] = [...navTop, ...navGroups.flatMap((g) => g.items)];

/** Find prev/next siblings around the current path. Returns `null` for the
 *  ends of the list (so the pager can hide the missing arrow). The `?? null`
 *  coalesce satisfies noUncheckedIndexedAccess, which (correctly) treats
 *  array indexing as `T | undefined`. */
export function adjacent(currentPath: string): {
  prev: NavItem | null;
  next: NavItem | null;
} {
  const idx = allNavItems.findIndex((i) => i.path === currentPath);
  return {
    prev: idx > 0 ? (allNavItems[idx - 1] ?? null) : null,
    next:
      idx >= 0 && idx < allNavItems.length - 1
        ? (allNavItems[idx + 1] ?? null)
        : null,
  };
}
