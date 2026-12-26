// =============================================================================
// desktop-model.ts — the small tiling desktop behind the keyboard. No DOM here.
// =============================================================================
// Enough of Spaceman, Ghostty, Rectangle and Hammerspoon to feel what each
// shortcut does. It is a simplified copy: one main window, the rest stacked.

import { WORKSPACE_APPS, type Combo } from '../lib/shortcuts';

export type Direction = 'h' | 'j' | 'k' | 'l';
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Leaf {
  id: number;
  folder: string;
  lines: string[];
  input: string;
  /** The grey suggestion after the input. */
  ghost: string;
}
interface Split {
  dir: 'row' | 'col';
  a: Pane;
  b: Pane;
}
type Pane = Leaf | Split;
interface Tab {
  tree: Pane;
  current: Leaf;
}
export interface TerminalWindow {
  id: number;
  kind: 'terminal';
  tabs: Tab[];
  tab: number;
  textScale: number;
  /** Line that "jump to prompt" landed on, or -1. */
  mark: number;
}
export interface AppWindow {
  id: number;
  kind: 'app';
  name: string;
}
export type DesktopWindow = TerminalWindow | AppWindow;

export interface Space {
  windows: DesktopWindow[];
  focus: number;
  dir: 'row' | 'col';
  /** Share of the main window. */
  ratio: number;
  full: boolean;
  snap: 'Left' | 'Right' | 'Enter' | null;
}

export interface LeafBox extends Rect {
  leaf: Leaf;
  /** The side that has a line to its neighbour. */
  edge: 'left' | 'top' | null;
}

const MAX_WINDOWS = 5;
const MAX_SPLITS = 4;
const WHOLE: Rect = { x: 0, y: 0, w: 1, h: 1 };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const WHERE: Record<Direction, string> = {
  h: 'on the left',
  l: 'on the right',
  j: 'below',
  k: 'above',
};
const isDirection = (key: string): key is Direction => /^[hjkl]$/.test(key);

/** Index of the closest rectangle in a direction, or -1. */
export function nearest(rects: readonly Rect[], from: number, dir: Direction): number {
  const a = rects[from];
  if (!a) return -1;
  const horizontal = dir === 'h' || dir === 'l';
  let best = -1;
  let bestDistance = Infinity;
  rects.forEach((b, i) => {
    if (i === from) return;
    const overlap = horizontal
      ? Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      : Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const gap = {
      h: a.x - (b.x + b.w),
      l: b.x - (a.x + a.w),
      k: a.y - (b.y + b.h),
      j: b.y - (a.y + a.h),
    }[dir];
    if (overlap < 0.01 || gap < -0.01) return;
    // Closest first. On a tie, the top or left one.
    const distance = gap * 1000 + (horizontal ? b.y : b.x);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
}

/** Every split in a tab, with its place as a share of the window. */
export function leafBoxes(pane: Pane, r: Rect = WHOLE, edge: LeafBox['edge'] = null): LeafBox[] {
  if (!('dir' in pane)) return [{ leaf: pane, ...r, edge }];
  return pane.dir === 'row'
    ? [
        ...leafBoxes(pane.a, { ...r, w: r.w / 2 }, edge),
        ...leafBoxes(pane.b, { ...r, x: r.x + r.w / 2, w: r.w / 2 }, 'left'),
      ]
    : [
        ...leafBoxes(pane.a, { ...r, h: r.h / 2 }, edge),
        ...leafBoxes(pane.b, { ...r, y: r.y + r.h / 2, h: r.h / 2 }, 'top'),
      ];
}

/** Where each window sits when tiled, as a share of the monitor. */
export function tile(space: Space): Rect[] {
  const n = space.windows.length;
  const r = space.ratio;
  return space.windows.map((_, i) => {
    if (n === 1) return WHOLE;
    const share = 1 / (n - 1);
    const at = (i - 1) * share;
    if (space.dir === 'row') {
      return i === 0 ? { x: 0, y: 0, w: r, h: 1 } : { x: r, y: at, w: 1 - r, h: share };
    }
    return i === 0 ? { x: 0, y: 0, w: 1, h: r } : { x: at, y: r, w: share, h: 1 - r };
  });
}

/** Replaces one leaf. Returning null removes it, and its neighbour takes the space. */
function replaceLeaf(pane: Pane, target: Leaf, make: () => Pane | null): Pane | null {
  if (!('dir' in pane)) return pane === target ? make() : pane;
  const a = replaceLeaf(pane.a, target, make);
  const b = replaceLeaf(pane.b, target, make);
  return a && b ? { ...pane, a, b } : (a ?? b);
}

export const currentTab = (w: TerminalWindow): Tab => {
  const tab = w.tabs[w.tab];
  if (!tab) throw new Error('A terminal window always has a current tab');
  return tab;
};

export class DesktopModel {
  private nextId = 0;
  private spaces: Space[] = [];
  private right = this.space();
  private rightApp = 0;

  workspace = 3;
  private lastWorkspace = 2;
  monitors: 1 | 2 = 1;
  onRight = false;
  dropDown = false;
  overlay: { title: string; lines: string[] } | null = null;

  constructor() {
    this.reset();
  }

  // ── Building blocks ───────────────────────────────────────────────────────
  private space(...windows: DesktopWindow[]): Space {
    return { windows, focus: 0, dir: 'row', ratio: 0.5, full: false, snap: null };
  }
  private leaf(folder = '~', lines: string[] = [], input = 'up', ghost = 'date'): Leaf {
    return { id: ++this.nextId, folder, lines: [...lines], input, ghost };
  }
  private terminal(leaf = this.leaf()): TerminalWindow {
    const id = ++this.nextId;
    const tabs = [{ tree: leaf, current: leaf }];
    return { id, kind: 'terminal', tabs, tab: 0, textScale: 1, mark: -1 };
  }
  private app(name: string): AppWindow {
    return { id: ++this.nextId, kind: 'app', name };
  }

  /** The state the page opens with. Ids are never reused, so old elements can't be mixed up. */
  reset(): void {
    this.spaces = Array.from({ length: 10 }, (_, i) => {
      const name = WORKSPACE_APPS[i + 1];
      return name && name !== 'Ghostty' ? this.space(this.app(name)) : this.space();
    });
    this.at(3).windows.push(
      this.terminal(this.leaf('~/dotfiles', ['❯ git status', 'nothing to commit'])),
      this.terminal(this.leaf('~/docs', ['❯ bun dev', 'ready on :4321'], 'git p', 'ush')),
      this.terminal(this.leaf('~', ['❯ killport 3000'], 'cd dot', 'files')),
    );
    this.right = this.space(this.app('Docs'));
    this.rightApp = this.right.windows[0]?.id ?? 0;
    this.workspace = 3;
    this.lastWorkspace = 2;
    this.monitors = 1;
    this.onRight = this.dropDown = false;
    this.overlay = null;
  }

  // ── Reading ───────────────────────────────────────────────────────────────
  private at(workspace: number): Space {
    const space = this.spaces[workspace - 1];
    if (!space) throw new Error(`No workspace ${workspace}`);
    return space;
  }
  get left(): Space {
    return this.at(this.workspace);
  }
  get rightSpace(): Space {
    return this.right;
  }
  get active(): Space {
    return this.onRight ? this.right : this.left;
  }
  get focused(): DesktopWindow | undefined {
    return this.active.windows[this.active.focus];
  }
  get windowCount(): number {
    return [...this.spaces, this.right].reduce((n, s) => n + s.windows.length, 0);
  }
  /** For the workspace buttons: 1 to 5, and any other that is in use. */
  workspaces(): { number: number; empty: boolean; current: boolean }[] {
    return this.spaces
      .map((s, i) => ({
        number: i + 1,
        empty: s.windows.length === 0,
        current: i + 1 === this.workspace && !this.onRight,
      }))
      .filter((w) => w.number <= 5 || !w.empty || w.current);
  }

  // ── Small changes ─────────────────────────────────────────────────────────
  private goTo(workspace: number): void {
    if (workspace !== this.workspace) {
      this.lastWorkspace = this.workspace;
      this.workspace = workspace;
    }
    this.onRight = false;
  }
  private unzoom(space: Space): void {
    space.full = false;
    space.snap = null;
  }
  private removeFocused(space: Space): void {
    space.windows.splice(space.focus, 1);
    space.focus = clamp(space.focus, 0, Math.max(0, space.windows.length - 1));
    this.unzoom(space);
  }
  private addFocused(space: Space, w: DesktopWindow): void {
    space.windows.push(w);
    space.focus = space.windows.length - 1;
    this.unzoom(space);
  }
  /** Ghostty's shortcuts need a terminal: go to one, or open one. */
  private useTerminal(): TerminalWindow {
    const now = this.focused;
    if (now?.kind === 'terminal') return now;
    if (this.onRight || !this.left.windows.some((w) => w.kind === 'terminal')) this.goTo(3);
    const space = this.left;
    const found = space.windows.find((w) => w.kind === 'terminal');
    if (found) {
      space.focus = space.windows.indexOf(found);
      return found;
    }
    const opened = this.terminal();
    this.addFocused(space, opened);
    return opened;
  }
  private addTab(w: TerminalWindow): void {
    const leaf = this.leaf();
    w.tabs.push({ tree: leaf, current: leaf });
    w.tab = w.tabs.length - 1;
  }
  private turnTab(step: 1 | -1): string | null {
    const w = this.useTerminal();
    if (w.tabs.length < 2) {
      this.addTab(w);
      return 'There was one tab, so here is a second.';
    }
    w.tab = (w.tab + step + w.tabs.length) % w.tabs.length;
    return null;
  }
  private split(dir: Split['dir']): string | null {
    const tab = currentTab(this.useTerminal());
    if (leafBoxes(tab.tree).length >= MAX_SPLITS) {
      return 'Four splits is all this small screen fits.';
    }
    const old = tab.current;
    const added = this.leaf(old.folder);
    tab.tree = replaceLeaf(tab.tree, old, () => ({ dir, a: old, b: added })) ?? added;
    tab.current = added;
    return null;
  }

  /** Runs a shortcut. Returns a message when its own text would not say what happened. */
  run(combo: Combo, key: string): string | null {
    const dropWasOpen = this.dropDown;
    this.overlay = null;
    this.dropDown = false;
    if (combo.startsWith('cm')) this.setMonitors(2);
    switch (combo) {
      case 'o':
        return this.runWindows(key);
      case 'os':
        return this.runMove(key);
      case 'm':
        if (key === '`') {
          this.dropDown = !dropWasOpen;
          return this.dropDown ? null : 'And it slides away again';
        }
        return this.runTerminal(key);
      case 'ms':
        return this.runTerminalShift(key);
      case 'om':
        return this.runSplits(key);
      case 'co':
        if (!this.focused) return 'This workspace is empty.';
        this.active.full = false;
        this.active.snap = key === 'Left' || key === 'Right' ? key : 'Enter';
        return null;
      case 'cm': {
        const toRight = key === 'Right';
        const side = toRight ? 'right' : 'left';
        if (toRight === this.onRight) return `You are on the ${side} monitor already.`;
        this.onRight = toRight;
        return null;
      }
      case 'cms':
        return this.runSend(key);
      case 'c':
        return this.runShell(key);
    }
  }

  private runWindows(key: string): string | null {
    if (/^\d$/.test(key)) {
      const n = Number(key) || 10;
      this.goTo(n);
      const [only, second] = this.left.windows;
      if (!only) return `Workspace ${n} is empty. Send a window here with ⌥ ⇧ ${key}.`;
      return !second && only.kind === 'app' ? `Workspace ${n}, ${only.name}` : `Workspace ${n}`;
    }
    if (key === 'Tab') {
      this.goTo(this.lastWorkspace);
      return `Back to workspace ${this.workspace}`;
    }
    const space = this.active;
    if (!this.focused) return 'This workspace is empty.';
    if (space.windows.length < 2) return 'There is only one window here. Try ⌥ 3.';
    this.unzoom(space);
    if (key === '`') {
      space.focus = (space.focus + 1) % space.windows.length;
    } else if (key === '-' || key === '=') {
      const step = (key === '=' ? 0.08 : -0.08) * (space.focus === 0 ? 1 : -1);
      const ratio = clamp(space.ratio + step, 0.2, 0.8);
      if (ratio === space.ratio) return 'That is as far as it goes.';
      space.ratio = ratio;
    } else if (key === '/') {
      space.dir = space.dir === 'row' ? 'col' : 'row';
      return space.dir === 'row' ? 'Side by side' : 'Stacked';
    } else if (isDirection(key)) {
      const next = nearest(tile(space), space.focus, key);
      if (next < 0) return `No window ${WHERE[key]}.`;
      space.focus = next;
    }
    return null;
  }

  private runMove(key: string): string | null {
    const space = this.active;
    const w = this.focused;
    if (!w) return 'This workspace is empty.';
    if (/^\d$/.test(key)) {
      const n = Number(key) || 10;
      if (!this.onRight && n === this.workspace) return `It is already on workspace ${n}.`;
      const target = this.at(n);
      if (target.windows.length >= MAX_WINDOWS) {
        return `Workspace ${n} is full on this small screen.`;
      }
      this.removeFocused(space);
      this.addFocused(target, w);
      return `Sent to workspace ${n}. Go there with ⌥ ${key}.`;
    }
    if (key === 'f') {
      space.full = !space.full;
      space.snap = null;
      return space.full ? null : 'Back to its place';
    }
    if (space.windows.length < 2) return 'There is only one window here.';
    this.unzoom(space);
    if (key === '`') {
      space.focus = (space.focus - 1 + space.windows.length) % space.windows.length;
    } else if (isDirection(key)) {
      const next = nearest(tile(space), space.focus, key);
      const other = space.windows[next];
      if (!other) return "It can't go further that way.";
      space.windows[space.focus] = other;
      space.windows[next] = w;
      space.focus = next;
    }
    return null;
  }

  private runTerminal(key: string): string | null {
    const w = this.useTerminal();
    const space = this.active;
    const tab = currentTab(w);
    switch (key) {
      case 't':
        this.addTab(w);
        return null;
      case 'w':
        if (leafBoxes(tab.tree).length > 1) {
          tab.tree = replaceLeaf(tab.tree, tab.current, () => null) ?? tab.tree;
          tab.current = leafBoxes(tab.tree)[0]?.leaf ?? tab.current;
          return 'Closed the split';
        }
        if (w.tabs.length > 1) {
          w.tabs.splice(w.tab, 1);
          w.tab = Math.max(0, w.tab - 1);
          return 'Closed the tab';
        }
        this.removeFocused(space);
        return 'Closed the window';
      case 'n':
        if (space.windows.length >= MAX_WINDOWS) {
          return 'Five windows is all this small screen fits.';
        }
        this.addFocused(space, this.terminal());
        return null;
      case 'd':
        return this.split('row');
      case 'k':
        tab.current.lines = [];
        w.mark = -1;
        return null;
      case '=':
      case '-':
        w.textScale = clamp(w.textScale * (key === '=' ? 1.2 : 1 / 1.2), 0.7, 1.9);
        return null;
      case '0':
        w.textScale = 1;
        return null;
      case 'Enter':
        space.full = !space.full;
        space.snap = null;
        return null;
      case ',':
        this.overlay = {
          title: 'ghostty/config',
          lines: ['theme = TokyoNight', 'font-size = 18', 'copy-on-select = true'],
        };
        return null;
      default: {
        const prompts = tab.current.lines.flatMap((l, i) => (l.startsWith('❯') ? [i] : []));
        if (!prompts.length) return 'No older prompt here.';
        const at = prompts.indexOf(w.mark);
        const step = key === 'Up' ? -1 : 1;
        const from = at < 0 ? prompts.length : at;
        w.mark = prompts[clamp(from + step, 0, prompts.length - 1)] ?? -1;
        return null;
      }
    }
  }

  private runTerminalShift(key: string): string | null {
    if (key === 'c') {
      this.overlay = {
        title: 'Maccy',
        lines: ['killport 3000', 'https://github.com', 'git status'],
      };
      return null;
    }
    if (key === ']') return this.turnTab(1);
    if (key === '[') return this.turnTab(-1);
    if (key === 'd') return this.split('col');
    const w = this.useTerminal();
    const { lines } = currentTab(w).current;
    if (key === 'r') {
      w.textScale = 1;
      return 'Config reloaded';
    }
    if (key === 'p') {
      const actions = ['> split', 'Split Right', 'Split Down', 'Equalize Splits'];
      this.overlay = { title: 'Command palette', lines: actions };
    }
    if (key === 's') this.overlay = { title: 'screen.txt', lines: [...lines] };
    if (key === 'y') this.overlay = { title: 'selection.txt', lines: lines.slice(-1) };
    return null;
  }

  private runSplits(key: string): string | null {
    const tab = currentTab(this.useTerminal());
    const boxes = leafBoxes(tab.tree);
    if (boxes.length < 2) return 'Only one split here. ⌘ D makes another.';
    if (!isDirection(key)) return null;
    const next = nearest(
      boxes,
      boxes.findIndex((b) => b.leaf === tab.current),
      key,
    );
    const box = boxes[next];
    if (!box) return `No split ${WHERE[key]}.`;
    tab.current = box.leaf;
    return null;
  }

  private runSend(key: string): string | null {
    if (key === 'r') return 'Hammerspoon config reloaded';
    const toRight = key === 'Right';
    const side = toRight ? 'right' : 'left';
    const w = this.focused;
    if (toRight === this.onRight) return `It is on the ${side} monitor already.`;
    if (!w) return 'There is no window to send.';
    const target = toRight ? this.right : this.left;
    if (target.windows.length >= MAX_WINDOWS) return 'That monitor is full on this small screen.';
    this.removeFocused(this.active);
    this.onRight = toRight;
    this.addFocused(target, w);
    return null;
  }

  private runShell(key: string): string | null {
    if (key === 'Tab') return this.turnTab(1);
    const leaf = currentTab(this.useTerminal()).current;
    if (key === 'r') {
      const lines = ['killport 3000', 'bun dev', 'git status', '> '];
      this.overlay = { title: 'Atuin', lines };
    } else if (key === 'v') {
      leaf.lines = ['Claude Code'];
      leaf.input = '[Image #1]';
      leaf.ghost = '';
    } else if (leaf.ghost) {
      leaf.input += leaf.ghost;
      leaf.ghost = '';
      return `Accepted: ${leaf.input}`;
    } else {
      leaf.lines = [...leaf.lines, `❯ ${leaf.input}`].slice(-4);
      leaf.input = 'kill';
      leaf.ghost = 'port 3000';
      return 'New command, new suggestion. Press it again.';
    }
    return null;
  }

  /** Plugs the second monitor in or out. Unplugged, its windows come back, as on a Mac. */
  setMonitors(count: 1 | 2): void {
    if (count === this.monitors) return;
    this.monitors = count;
    if (count === 2) return;
    const all = [...this.spaces, this.right];
    const own = all.flatMap((s) => s.windows).find((w) => w.id === this.rightApp);
    const back = this.right.windows.filter((w) => w !== own);
    for (const s of all) {
      s.windows = s.windows.filter((w) => w !== own);
      s.focus = clamp(s.focus, 0, Math.max(0, s.windows.length - 1));
    }
    this.left.windows.push(...back);
    this.right = this.space(...(own ? [own] : []));
    this.onRight = false;
  }

  /** A fresh desktop where the shortcut has something to do. For practice. */
  prepare(combo: Combo, key: string): void {
    this.reset();
    if (combo === 'o' || combo === 'os') {
      this.left.focus = { h: 1, j: 1, k: 2 }[key] ?? 0;
      if (key === '3') this.goTo(1);
    }
    if (combo === 'om') {
      this.run('os', 'f');
      this.run('m', 'd');
      this.run('ms', 'd');
      const tab = currentTab(this.useTerminal());
      const start = leafBoxes(tab.tree)[{ h: 1, j: 1, k: 2 }[key] ?? 0];
      if (start) tab.current = start.leaf;
    }
    if (key === '[' || key === ']' || (combo === 'c' && key === 'Tab')) this.run('m', 't');
    if (combo === 'm' && key === '0') this.useTerminal().textScale = 1.6;
    if (combo.startsWith('cm')) {
      this.setMonitors(2);
      this.onRight = key === 'Left';
    }
  }

  /** Closes what is in front. True if something was. */
  dismiss(): boolean {
    const open = this.dropDown || this.overlay !== null;
    this.dropDown = false;
    this.overlay = null;
    return open;
  }

  /** Clicking focuses. Returns the shortcut that would have done the same. */
  click(windowId: number, leafId: number | null): [Combo, string] | null {
    this.dismiss();
    const space = [this.left, this.right].find((s) => s.windows.some((w) => w.id === windowId));
    if (!space) return null;
    const i = space.windows.findIndex((w) => w.id === windowId);
    if (space !== this.active) {
      this.onRight = space === this.right;
      space.focus = i;
      return ['cm', this.onRight ? 'Right' : 'Left'];
    }
    const to = (rects: readonly Rect[], a: number, b: number) =>
      (['h', 'j', 'k', 'l'] as const).find((d) => nearest(rects, a, d) === b);
    if (i !== space.focus) {
      const dir = to(tile(space), space.focus, i);
      this.unzoom(space);
      space.focus = i;
      return ['o', dir ?? '`'];
    }
    const w = space.windows[i];
    if (w?.kind !== 'terminal' || leafId === null) return null;
    const tab = currentTab(w);
    const boxes = leafBoxes(tab.tree);
    const b = boxes.findIndex((x) => x.leaf.id === leafId);
    const target = boxes[b];
    if (!target || target.leaf === tab.current) return null;
    const dir = to(
      boxes,
      boxes.findIndex((x) => x.leaf === tab.current),
      b,
    );
    tab.current = target.leaf;
    return dir ? ['om', dir] : null;
  }

  /** Dragging the line between windows. */
  resize(space: Space, ratio: number): void {
    space.ratio = clamp(ratio, 0.2, 0.8);
  }
}
