// desktop-view.ts — draws a DesktopModel and turns clicks and drags into changes.

import type { Combo } from '../lib/shortcuts';
import {
  currentTab,
  leafBoxes,
  tile,
  type DesktopModel,
  type DesktopWindow,
  type Rect,
  type Space,
} from './desktop-model';
import { el } from './dom';

/** Places on the screen, in percent. */
const ONE_MONITOR: Rect = { x: 0, y: 0, w: 100, h: 100 };
const LEFT_MONITOR: Rect = { x: 0, y: 11, w: 56, h: 78 };
const RIGHT_MONITOR: Rect = { x: 58, y: 19, w: 42, h: 62 };

const inset = (m: Rect): Rect => ({ x: m.x + 0.9, y: m.y + 1.4, w: m.w - 1.8, h: m.h - 2.8 });
const within = (outer: Rect, r: Rect): Rect => ({
  x: outer.x + r.x * outer.w,
  y: outer.y + r.y * outer.h,
  w: r.w * outer.w,
  h: r.h * outer.h,
});
function place(node: HTMLElement, r: Rect): void {
  node.style.left = `${r.x}%`;
  node.style.top = `${r.y}%`;
  node.style.width = `${r.w}%`;
  node.style.height = `${r.h}%`;
}

export interface DesktopView {
  render(): void;
  /** Renders without moving anything into place. */
  jump(): void;
}

/** `onPoint` hears which shortcut would have done what the pointer just did. */
export function createDesktopView(
  stage: HTMLElement,
  model: DesktopModel,
  onPoint: (combo: Combo, key: string) => void,
): DesktopView {
  const windows = new Map<number, HTMLElement>();
  const leftMonitor = el('div', { class: 'mon' });
  const rightMonitor = el('div', { class: 'mon' });
  const grip = el('div', { class: 'grip', hidden: true });
  const overlay = el('div', { class: 'over', hidden: true });
  const dropDown = el(
    'div',
    { class: 'drop f' },
    el(
      'div',
      { class: 'in' },
      el('div', { class: 'bar' }, el('span', { class: 'at' }, '~')),
      el(
        'div',
        { class: 'body' },
        el('div', { class: 'leaf' }, '❯ ', el('span', { class: 'cur' })),
      ),
    ),
  );
  stage.replaceChildren(leftMonitor, rightMonitor, grip, overlay, dropDown);
  /** What the grip resizes at the moment. */
  let resizing: { space: Space; area: Rect } | null = null;

  function content(w: DesktopWindow, focused: boolean): HTMLElement {
    const titles = w.kind === 'app' ? [w.name] : w.tabs.map((t) => t.current.folder);
    const current = w.kind === 'app' ? 0 : w.tab;
    const bar = titles.map((t, i) => el('span', { class: focused && i === current && 'at' }, t));
    const body = el('div', { class: w.kind === 'app' ? 'body app' : 'body' });
    if (w.kind === 'app') {
      for (const width of [42, 88, 76, 81, 54, 69]) {
        body.append(el('i', { style: `width:${width}%` }));
      }
    } else {
      body.style.setProperty('--scale', String(w.textScale));
      const tab = currentTab(w);
      const boxes = leafBoxes(tab.tree);
      for (const box of boxes) {
        const { leaf } = box;
        const mine = leaf === tab.current;
        const edge = box.edge ? ` ${box.edge}` : '';
        const prompt = leaf.lines[0] === 'Claude Code' ? '> ' : '❯ ';
        const pane = el(
          'div',
          { class: `leaf${edge}${mine ? '' : ' dim'}`, 'data-leaf': leaf.id },
          ...leaf.lines.map((line, i) =>
            el('div', {}, el('span', { class: mine && w.mark === i && 'hl' }, line)),
          ),
          el(
            'div',
            {},
            prompt + leaf.input,
            mine && focused && el('span', { class: 'cur' }),
            el('span', { class: 'ghost' }, leaf.ghost),
          ),
        );
        place(pane, { x: box.x * 100, y: box.y * 100, w: box.w * 100, h: box.h * 100 });
        body.append(pane);
      }
    }
    return el('div', { class: 'in' }, el('div', { class: 'bar' }, ...bar), body);
  }

  function windowElement(w: DesktopWindow, at: Rect): HTMLElement {
    const known = windows.get(w.id);
    if (known) return known;
    const node = el('div', { class: 'win off' });
    node.addEventListener('pointerdown', (e) => {
      const leaf = (e.target as Element).closest<HTMLElement>('[data-leaf]')?.dataset['leaf'];
      const wasOpen = model.dropDown || model.overlay !== null;
      const shortcut = model.click(w.id, leaf ? Number(leaf) : null);
      if (shortcut || wasOpen) render();
      if (shortcut) onPoint(...shortcut);
    });
    place(node, at);
    windows.set(w.id, node);
    stage.append(node);
    void node.offsetWidth; // start here, so it fades in instead of flying in
    return node;
  }

  function drawSpace(space: Space, monitor: Rect, active: boolean, seen: Set<number>): void {
    const area = inset(monitor);
    const rects = tile(space);
    space.windows.forEach((w, i) => {
      const current = i === space.focus;
      const focused = active && current && !model.dropDown;
      let share = rects[i] ?? { x: 0, y: 0, w: 1, h: 1 };
      const zoomed = current && (space.full || space.snap !== null);
      if (zoomed) {
        const half = !space.full && space.snap !== 'Enter';
        share = { x: half && space.snap === 'Right' ? 0.5 : 0, y: 0, w: half ? 0.5 : 1, h: 1 };
      }
      const at = within(area, share);
      const node = windowElement(w, at);
      place(node, at);
      node.style.zIndex = zoomed ? '5' : '1';
      node.classList.remove('off');
      node.classList.toggle('f', focused);
      node.replaceChildren(content(w, focused));
      seen.add(w.id);
    });
    if (!active || space.windows.length < 2 || space.full || space.snap) return;
    resizing = { space, area };
    grip.hidden = false;
    grip.className = `grip ${space.dir}`;
    const row = space.dir === 'row';
    place(grip, within(area, { x: row ? space.ratio : 0, y: row ? 0 : space.ratio, w: 1, h: 1 }));
    grip.style[row ? 'width' : 'height'] = '';
  }

  function render(): void {
    const two = model.monitors === 2;
    place(leftMonitor, two ? LEFT_MONITOR : ONE_MONITOR);
    place(rightMonitor, RIGHT_MONITOR);
    rightMonitor.style.opacity = two ? '1' : '0';
    grip.hidden = true;
    resizing = null;

    const seen = new Set<number>();
    drawSpace(model.left, two ? LEFT_MONITOR : ONE_MONITOR, !model.onRight, seen);
    if (two) drawSpace(model.rightSpace, RIGHT_MONITOR, model.onRight, seen);
    for (const [id, node] of windows) if (!seen.has(id)) node.classList.add('off');

    overlay.hidden = model.overlay === null;
    if (model.overlay) {
      const { title, lines } = model.overlay;
      overlay.replaceChildren(el('b', {}, title), ...lines.map((l) => el('div', {}, l || ' ')));
    }
    dropDown.classList.toggle('on', model.dropDown);
  }

  function jump(): void {
    for (const node of windows.values()) node.remove();
    windows.clear();
    stage.classList.add('still');
    render();
    void stage.offsetWidth;
    stage.classList.remove('still');
  }

  overlay.addEventListener('pointerdown', () => {
    model.dismiss();
    render();
  });
  grip.addEventListener('pointerdown', (e) => {
    if (!resizing) return;
    e.preventDefault();
    const { space, area } = resizing;
    const before = space.ratio;
    grip.setPointerCapture(e.pointerId);
    stage.classList.add('still');
    const move = (m: PointerEvent) => {
      const box = stage.getBoundingClientRect();
      const x = ((m.clientX - box.left) / box.width) * 100;
      const y = ((m.clientY - box.top) / box.height) * 100;
      model.resize(space, space.dir === 'row' ? (x - area.x) / area.w : (y - area.y) / area.h);
      render();
    };
    const drop = new AbortController();
    const end = () => {
      drop.abort();
      stage.classList.remove('still');
      if (Math.abs(space.ratio - before) < 0.01) return;
      onPoint('o', space.ratio > before === (space.focus === 0) ? '=' : '-');
    };
    grip.addEventListener('pointermove', move, { signal: drop.signal });
    grip.addEventListener('pointerup', end, { signal: drop.signal });
    grip.addEventListener('pointercancel', end, { signal: drop.signal });
  });

  jump();
  return { render, jump };
}
