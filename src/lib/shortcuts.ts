// =============================================================================
// shortcuts.ts — every shortcut the keyboard on the site can show and run.
// =============================================================================
// The real keys are set in the dotfiles repo: spaceman's defaults,
// ghostty/config, hammerspoon/init.lua and Rectangle's recommended set. Change
// one there and change it here, plus the table on the matching docs page.

/** Held modifiers, always in this order: c = ⌃, o = ⌥, m = ⌘, s = ⇧. */
export type Combo = 'o' | 'os' | 'm' | 'ms' | 'om' | 'co' | 'cm' | 'cms' | 'c';
export type Modifier = 'c' | 'o' | 'm' | 's';

export interface Shortcut {
  /** Fits on a key. */
  label: string;
  /** A full sentence, without the period. */
  text: string;
  /** For a range of keys: how the list shows it. The rest of the range is `inRange`. */
  range?: { keys: string; text: string };
  inRange?: true;
  /** Shorter text for the list. */
  listText?: string;
}

export const MODIFIERS: Record<Modifier, { symbol: string; name: string }> = {
  c: { symbol: '⌃', name: 'Control' },
  o: { symbol: '⌥', name: 'Option' },
  m: { symbol: '⌘', name: 'Command' },
  s: { symbol: '⇧', name: 'Shift' },
};
const MODIFIER_ORDER = ['c', 'o', 'm', 's'] as const;

const KEY_SYMBOLS: Record<string, string> = {
  Tab: '⇥',
  Enter: '⏎',
  Left: '←',
  Right: '→',
  Up: '↑',
  Down: '↓',
};
/** What is printed on a key. */
export const keyFace = (key: string): string => KEY_SYMBOLS[key] ?? key.toUpperCase();

/** The app that always opens on a workspace: spaceman/config.toml. */
export const WORKSPACE_APPS: Record<number, string> = {
  1: 'Brave',
  2: 'T3 Code',
  3: 'Ghostty',
  4: 'Chrome',
  5: 'WhatsApp',
};

const goTo: Record<string, Shortcut> = {};
const sendTo: Record<string, Shortcut> = {};
for (let n = 1; n <= 10; n++) {
  const key = String(n % 10);
  const app = WORKSPACE_APPS[n];
  goTo[key] = app
    ? {
        label: app,
        text: `Go to workspace ${n}, where ${app} opens`,
        listText: `Workspace ${n}, ${app}`,
      }
    : {
        label: `Space ${n}`,
        text: `Go to workspace ${n}`,
        ...(n === 6
          ? { range: { keys: '6 … 0', text: 'Workspaces 6 to 10' } }
          : { inRange: true as const }),
      };
  sendTo[key] = {
    label: `To ${n}`,
    text: `Send the window to workspace ${n}`,
    ...(n === 1
      ? { range: { keys: '1 … 0', text: 'Send the window to a workspace' } }
      : { inRange: true as const }),
  };
}

const s = (label: string, text: string): Shortcut => ({ label, text });

export const SHORTCUTS: Record<Combo, Record<string, Shortcut>> = {
  o: {
    ...goTo,
    '`': s('Next', 'Next window'),
    '-': s('Smaller', 'Make the window smaller'),
    '=': s('Bigger', 'Make the window bigger'),
    Tab: s('Last space', 'Back to the last workspace'),
    h: s('Left', 'Focus the window on the left'),
    j: s('Down', 'Focus the window below'),
    k: s('Up', 'Focus the window above'),
    l: s('Right', 'Focus the window on the right'),
    '/': s('Flip split', 'Switch between side by side and stacked'),
  },
  os: {
    ...sendTo,
    '`': s('Previous', 'Previous window'),
    h: s('Move ←', 'Move the window left'),
    j: s('Move ↓', 'Move the window down'),
    k: s('Move ↑', 'Move the window up'),
    l: s('Move →', 'Move the window right'),
    f: s('Full', 'Full screen'),
  },
  m: {
    '`': s('Drop', 'Drop-down terminal, from any app'),
    t: s('New tab', 'New tab'),
    w: s('Close', 'Close the tab or split'),
    n: s('Window', 'New window'),
    d: s('Split →', 'Split right'),
    k: s('Clear', 'Clear the screen'),
    '=': s('Text +', 'Bigger text'),
    '-': s('Text −', 'Smaller text'),
    '0': s('Normal', 'Normal text size'),
    Enter: s('Full screen', 'Full screen'),
    ',': s('Config', 'Open the Ghostty config'),
    Up: s('Prev', 'Jump to the previous prompt'),
    Down: s('Next', 'Jump to the next prompt'),
  },
  ms: {
    ']': s('Next tab', 'Next tab'),
    '[': s('Prev tab', 'Previous tab'),
    d: s('Split ↓', 'Split down'),
    p: s('Actions', 'Search every Ghostty action'),
    s: s('Screen', 'Open the screen in your editor'),
    y: s('Selection', 'Open the selection in your editor'),
    r: s('Reload', 'Reload the Ghostty config'),
    c: s('Clipboard', 'Open the last 999 things you copied'),
  },
  om: {
    h: s('Left', 'Go to the split on the left'),
    j: s('Down', 'Go to the split below'),
    k: s('Up', 'Go to the split above'),
    l: s('Right', 'Go to the split on the right'),
  },
  co: {
    Left: s('Left half', 'Left half of the screen'),
    Right: s('Right half', 'Right half of the screen'),
    Enter: s('Fill', 'Fill the screen'),
  },
  cm: {
    Left: s('Monitor', 'Focus the monitor on the left'),
    Right: s('Monitor', 'Focus the monitor on the right'),
  },
  cms: {
    Left: s('Send', 'Send the window to the left monitor'),
    Right: s('Send', 'Send the window to the right monitor'),
    r: s('Reload', 'Reload the Hammerspoon config'),
  },
  c: {
    r: s('History', 'Search your command history'),
    f: s('Accept', 'Accept the grey suggestion'),
    v: s('Image', 'Paste an image into Claude Code'),
    Tab: s('Next tab', 'Next tab'),
  },
};

export const TASK_NAMES = ['Windows', 'Terminal', 'Shell', 'Halves', 'Monitors'] as const;
export type TaskName = (typeof TASK_NAMES)[number];
/** The tabs above the keyboard. The first combo is the one a tab opens with. */
export const TASKS: Record<TaskName, readonly [Combo, ...Combo[]]> = {
  Windows: ['o', 'os'],
  Terminal: ['m', 'ms', 'om'],
  Shell: ['c'],
  Halves: ['co'],
  Monitors: ['cm', 'cms'],
};

export const isCombo = (value: string): value is Combo => Object.hasOwn(SHORTCUTS, value);
export const findShortcut = (combo: string, key: string): Shortcut | undefined =>
  isCombo(combo) && Object.hasOwn(SHORTCUTS[combo], key) ? SHORTCUTS[combo][key] : undefined;

/** The modifiers in a combo, as symbols: "os" → ["⌥", "⇧"]. */
export const comboSymbols = (combo: string): string[] =>
  MODIFIER_ORDER.filter((m) => combo.includes(m)).map((m) => MODIFIERS[m].symbol);

export const joinModifiers = (held: Iterable<string>): string => {
  const set = new Set(held);
  return MODIFIER_ORDER.filter((m) => set.has(m)).join('');
};

/** "⌥ ⇧ H J" → { combo: "os", keys: ["h", "j"] }. Used by <Keys /> in the docs. */
export function parseKeys(text: string): { combo: string; keys: string[] } {
  const held: string[] = [];
  const keys: string[] = [];
  for (const part of text.trim().split(/\s+/)) {
    const modifier = MODIFIER_ORDER.find((m) => MODIFIERS[m].symbol === part);
    const named = Object.keys(KEY_SYMBOLS).find((k) => KEY_SYMBOLS[k] === part || k === part);
    if (modifier) held.push(modifier);
    else keys.push(named ?? part.toLowerCase());
  }
  return { combo: joinModifiers(held), keys };
}
