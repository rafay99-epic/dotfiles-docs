// =============================================================================
// Sidebar / mobile-nav source of truth.
// =============================================================================
//
// Grouped by what the reader wants to do: start, see what they get, change it,
// look something up. Every entry is Zod-validated at module load so a typo in a
// path or icon name turns into a build error instead of a runtime 404.

import { z } from 'astro/zod';
import { navGroupSchema, navItemSchema, type NavGroup, type NavItem } from './schemas';

const navTopSource = [{ label: 'Overview', path: '/', icon: 'home' }] as const;

const navGroupsSource = [
  {
    label: 'Start',
    icon: 'rocket',
    path: '/install',
    items: [
      { label: 'Install', path: '/install', icon: 'download' },
      { label: 'After installing', path: '/after-installing', icon: 'list-checks' },
      { label: 'Fix a problem', path: '/fix-a-problem', icon: 'life-buoy' },
    ],
  },
  {
    label: 'What you get',
    icon: 'package',
    path: '/apps',
    items: [
      { label: 'Apps', path: '/apps', icon: 'app-window' },
      { label: 'Terminal', path: '/terminal', icon: 'terminal' },
      { label: 'Windows and shortcuts', path: '/windows', icon: 'layout-grid' },
      { label: 'macOS settings', path: '/macos', icon: 'cog' },
    ],
  },
  {
    label: 'Change it',
    icon: 'sliders-horizontal',
    path: '/settings',
    items: [
      { label: 'Your settings', path: '/settings', icon: 'key-round' },
      { label: 'Customize', path: '/customize', icon: 'pencil' },
      { label: 'Update', path: '/update', icon: 'refresh-cw' },
    ],
  },
  {
    label: 'Reference',
    icon: 'book-open',
    path: '/commands',
    items: [
      { label: 'Commands', path: '/commands', icon: 'square-terminal' },
      { label: 'How it works', path: '/how-it-works', icon: 'wrench' },
      { label: 'Gallery', path: '/gallery', icon: 'images' },
    ],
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
    next: idx >= 0 && idx < allNavItems.length - 1 ? (allNavItems[idx + 1] ?? null) : null,
  };
}
