// =============================================================================
// keyboard.ts — the keyboard, its readout and practice mode.
// =============================================================================
// A page holds one board: <Keyboard /> draws the keys, <Screen /> the desktop.
// Both sit inside an element with data-board="Windows,Halves", the tabs to show.
// Keys written with <Keys /> in the docs text run on the same board.

import {
  MODIFIERS,
  SHORTCUTS,
  TASKS,
  TASK_NAMES,
  comboSymbols,
  findShortcut,
  isCombo,
  joinModifiers,
  keyFace,
  type Combo,
  type Modifier,
  type TaskName,
} from '../lib/shortcuts';
import { DesktopModel } from './desktop-model';
import { createDesktopView } from './desktop-view';
import { el, isSymbol, keycap, keycaps, need, onEveryPage } from './dom';

/** A key on the drawing. `width` 1 is a letter key, and a row adds up to 14.5. */
type Key =
  | { kind: 'key'; key: string; width: number; long?: string }
  | { kind: 'modifier'; key: Modifier; width: number; long?: string }
  | { kind: 'blank'; width: number; face: string; long?: string }
  | { kind: 'up-down' };
const letters = (keys: string): Key[] =>
  [...keys].map((key) => ({ kind: 'key', key, width: 1 }) as const);
const modifier = (key: Modifier, width: number, long?: string): Key =>
  long ? { kind: 'modifier', key, width, long } : { kind: 'modifier', key, width };
const ROWS: readonly (readonly Key[])[] = [
  [...letters('`1234567890-='), { kind: 'blank', width: 1.5, face: '⌫', long: 'delete' }],
  [{ kind: 'key', key: 'Tab', width: 1.5, long: 'tab' }, ...letters('qwertyuiop[]\\')],
  [
    { kind: 'blank', width: 1.75, face: '⇪', long: 'caps' },
    ...letters("asdfghjkl;'"),
    { kind: 'key', key: 'Enter', width: 1.75, long: 'return' },
  ],
  [modifier('s', 2.25, 'shift'), ...letters('zxcvbnm,./'), modifier('s', 2.25, 'shift')],
  [
    { kind: 'blank', width: 1, face: 'fn' },
    modifier('c', 1),
    modifier('o', 1),
    modifier('m', 1.25),
    { kind: 'blank', width: 5, face: '' },
    modifier('m', 1.25),
    modifier('o', 1),
    { kind: 'key', key: 'Left', width: 1 },
    { kind: 'up-down' },
    { kind: 'key', key: 'Right', width: 1 },
  ],
];

interface Quiz {
  questions: [Combo, string][];
  at: number;
  /** Wrong answers to the current question. */
  wrong: number;
  missed: [Combo, string][];
  /** Showing "Right" before the next question. */
  waiting: boolean;
}

interface Board {
  run(combo: string, key: string): void;
  /** A key without its modifiers: uses the ones on show. */
  type(key: string): boolean;
  hold(combo: string): void;
  escape(): void;
  practicing(): boolean;
  destroy(): void;
}

/** Swaps the children, and keeps focus on the button that had it. */
function redraw(box: HTMLElement, ...children: (Node | string)[]): void {
  const label = (n: Element) => n.getAttribute('aria-label') ?? n.textContent;
  const active = document.activeElement;
  const name = active && box.contains(active) ? label(active) : null;
  box.replaceChildren(...children);
  if (name === null) return;
  const same = [...box.querySelectorAll('button')].find((b) => label(b) === name);
  (same ?? box.querySelector<HTMLElement>('.practice'))?.focus();
}

const sentence = (text: string) => el('span', { class: 'text' }, text);

function createBoard(root: HTMLElement): Board {
  const tasksBox = need(root, '[data-tasks]');
  const keysBox = need(root, '[data-keys]');
  const stage = need(root, '[data-stage]');
  const controls = need(root, '[data-controls]');
  const say = need(root, '[data-say]');
  const list = root.querySelector<HTMLElement>('[data-list]');
  const wanted = (root.dataset['board'] ?? '').split(',');
  const tasks = TASK_NAMES.filter((t) => wanted.includes(t));
  const combos = tasks.flatMap((t) => [...TASKS[t]]);

  const model = new DesktopModel();
  /** The modifiers on show. Can be a mix that no shortcut uses. */
  let held: string = combos[0] ?? 'o';
  let key: string | null = null;
  let message: string | null = null;
  /** The layer to go back to when real modifier keys are let go. */
  let before: string | null = null;
  let quiz: Quiz | null = null;
  let timer = 0;

  const view = createDesktopView(stage, model, (combo, k) => {
    if (quiz) return;
    key = k;
    message = `Or press it: ${findShortcut(combo, k)?.text.toLowerCase()}`;
    show(combo);
  });

  // ── The line under the screen ─────────────────────────────────────────────
  const tell = (combo: string, k: string, text = findShortcut(combo, k)?.text ?? '') =>
    say.replaceChildren(keycaps(...comboSymbols(combo), keyFace(k)), sentence(text));
  function rest(): void {
    if (key !== null && findShortcut(held, key)) return tell(held, key, message ?? undefined);
    if (!isCombo(held)) {
      return say.replaceChildren(sentence('Nothing uses'), keycaps(...comboSymbols(held)));
    }
    if (held !== 'o') return say.replaceChildren(sentence('Press a key to try it.'));
    const start = el('span', { class: 'text' }, 'Press ');
    start.append(
      ...['H', 'J', 'K', 'L'].flatMap((k) => [keycap(k), ' ']),
      'to move between windows.',
    );
    say.replaceChildren(start);
  }

  // ── Drawing ───────────────────────────────────────────────────────────────
  const findKey = (k: string) =>
    keysBox.querySelector<HTMLElement>(`[data-key="${CSS.escape(k)}"]`);
  function flash(k: string, name: 'hit' | 'wrong'): void {
    const node = findKey(k);
    node?.classList.add(name);
    setTimeout(() => node?.classList.remove(name), name === 'hit' ? 90 : 450);
  }

  /** On a phone the keys are too small for words, so each has a short face too. */
  const faces = (long: string, short: string) => [
    el('span', { class: isSymbol(long) ? 'long sy' : 'long' }, long),
    el('span', { class: isSymbol(short) ? 'short sy' : 'short' }, short),
  ];

  function drawKey(k: string, long = keyFace(k)): HTMLElement {
    const shortcut = findShortcut(held, k);
    const legend = faces(long, keyFace(k));
    if (!shortcut && !quiz) return el('span', {}, ...legend);
    const name = quiz
      ? keyFace(k)
      : `${comboSymbols(held).join(' ')} ${keyFace(k)}: ${shortcut?.text}`;
    const node = el(
      'button',
      { type: 'button', class: 'on', 'data-key': k, 'aria-label': name, tabindex: -1 },
      ...legend,
      !quiz && el('small', {}, shortcut?.label ?? ''),
    );
    node.addEventListener('click', () => press(k));
    node.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && !quiz) tell(held, k);
    });
    return node;
  }
  function drawModifier(m: Modifier, long?: string): HTMLElement {
    const { symbol, name } = MODIFIERS[m];
    const down = held.includes(m);
    const node = el(
      'button',
      {
        type: 'button',
        class: down ? 'on down' : 'on',
        'aria-pressed': down ? 'true' : 'false',
        'aria-label': name,
        tabindex: -1,
      },
      ...faces(long ?? symbol, symbol),
    );
    node.addEventListener('click', () => {
      if (quiz) return;
      const next = down ? [...held].filter((x) => x !== m) : [...held, m];
      if (next.length > 0) choose(joinModifiers(next));
    });
    return node;
  }
  function drawCap(cap: Key): HTMLElement {
    if (cap.kind === 'up-down') {
      const halves = ['Up', 'Down'].map((k) => el('div', { class: 'half' }, drawKey(k)));
      return el('div', { class: 'k split', style: '--u:1' }, ...halves);
    }
    const face =
      cap.kind === 'key'
        ? drawKey(cap.key, cap.long)
        : cap.kind === 'modifier'
          ? drawModifier(cap.key, cap.long)
          : el('span', {}, ...faces(cap.long ?? cap.face, cap.face));
    return el('div', { class: 'k', style: `--u:${cap.width}` }, face);
  }

  function drawTasks(): void {
    const current = tasks.find((t) => TASKS[t].some((c) => c === held));
    const tab = (name: TaskName) => {
      const node = el('button', { type: 'button', 'aria-pressed': String(name === current) }, name);
      node.addEventListener('click', () => choose(TASKS[name][0]));
      return node;
    };
    const layers = current && TASKS[current].length > 1 ? TASKS[current] : [];
    const layer = (combo: Combo) => {
      const names = [...combo].map((m) => MODIFIERS[m as Modifier].name).join(' ');
      const pressed = String(combo === held);
      const symbols = comboSymbols(combo).join(' ');
      const node = el(
        'button',
        { type: 'button', 'aria-pressed': pressed, 'aria-label': names },
        symbols,
      );
      node.addEventListener('click', () => choose(combo));
      return node;
    };
    redraw(
      tasksBox,
      ...tasks.map(tab),
      layers.length > 0 ? el('div', { class: 'layers' }, ...layers.map(layer)) : '',
    );
  }

  function drawList(): void {
    if (!list) return;
    list.hidden = quiz !== null;
    const shortcuts = isCombo(held) ? Object.entries(SHORTCUTS[held]) : [];
    const combo = held;
    redraw(
      list,
      ...shortcuts
        .filter(([, s]) => !s.inRange)
        .map(([k, s]) => {
          const face = s.range?.keys ?? keyFace(k);
          const text = s.range?.text ?? s.listText ?? s.text;
          const node = el(
            'button',
            { type: 'button', 'data-row': k },
            keycaps(...comboSymbols(combo), face),
            el('span', {}, text),
          );
          node.addEventListener('click', () => press(k));
          return node;
        }),
    );
  }

  function mark(): void {
    const first =
      key !== null && findKey(key)
        ? key
        : keysBox.querySelector<HTMLElement>('[data-key]')?.dataset['key'];
    for (const node of keysBox.querySelectorAll<HTMLElement>('[data-key]')) {
      node.classList.toggle('down', !quiz && node.dataset['key'] === key);
      node.tabIndex = node.dataset['key'] === first ? 0 : -1;
    }
    list?.querySelectorAll<HTMLElement>('[data-row]').forEach((node) => {
      node.classList.toggle('now', node.dataset['row'] === key);
    });
    const current = key === null ? null : `${held}.${key}`;
    for (const node of document.querySelectorAll<HTMLElement>('[data-try]')) {
      node.classList.toggle('now', node.dataset['try'] === current);
    }
  }

  function drawControls(): void {
    const spaces = model.workspaces().map((w) => {
      const node = el(
        'button',
        {
          type: 'button',
          class: w.empty && 'empty',
          'aria-current': w.current && 'true',
          'aria-label': `Workspace ${w.number}`,
        },
        String(w.number),
      );
      node.addEventListener('click', () => {
        if (!quiz) run('o', String(w.number % 10));
      });
      return node;
    });
    const practice = el(
      'button',
      { type: 'button', class: 'practice' },
      quiz ? 'Stop' : 'Practice',
    );
    practice.addEventListener('click', () => (quiz ? stop() : begin()));
    const reset = el('button', { type: 'button' }, 'Reset');
    reset.addEventListener('click', stop);
    redraw(controls, ...spaces, el('div', { class: 'end' }, practice, !quiz && reset));
  }

  /** Redraws everything for a set of held modifiers. */
  function show(next: string): void {
    held = next;
    if (!quiz) model.setMonitors(held.startsWith('cm') ? 2 : 1);
    redraw(keysBox, ...ROWS.map((r) => el('div', { class: 'kr' }, ...r.map(drawCap))));
    keysBox.classList.toggle('quiz', quiz !== null);
    drawTasks();
    drawList();
    mark();
    drawControls();
    view.render();
    if (!quiz) rest();
  }

  // ── Doing ─────────────────────────────────────────────────────────────────
  function choose(combo: string): void {
    if (quiz) stop();
    if (combo === held) return;
    key = message = null;
    show(combo);
  }
  function run(combo: string, k: string): void {
    if (!isCombo(combo) || !findShortcut(combo, k)) return;
    key = k;
    if (combo !== held) show(combo);
    message = model.run(combo, k);
    view.render();
    mark();
    drawControls();
    flash(k, 'hit');
    rest();
  }
  const press = (k: string) => (quiz ? answer(quiz, k) : run(held, k));

  /** Back to the opening state, without practice. */
  function stop(): void {
    clearTimeout(timer);
    quiz = null;
    key = message = null;
    model.reset();
    show(held);
    view.jump();
  }

  // ── Practice: the labels go away and you find the key ─────────────────────
  function begin(): void {
    const task = tasks.find((t) => TASKS[t].some((c) => c === held)) ?? tasks[0];
    if (!task) return;
    const questions = TASKS[task]
      .flatMap((combo) =>
        Object.entries(SHORTCUTS[combo])
          .filter(([, s]) => !s.inRange)
          .map(([k]) => ({ question: [combo, k] as [Combo, string], order: Math.random() })),
      )
      .sort((a, b) => a.order - b.order)
      .slice(0, 8)
      .map((q) => q.question);
    quiz = { questions, at: 0, wrong: 0, missed: [], waiting: false };
    ask(quiz);
  }
  const progress = (q: Quiz) => el('span', { class: 'n' }, `${q.at + 1} of ${q.questions.length}`);
  function ask(q: Quiz): void {
    const question = q.questions[q.at];
    if (!question) return finish(q);
    const [combo, k] = question;
    q.wrong = 0;
    q.waiting = false;
    key = null;
    model.prepare(combo, k);
    show(combo);
    view.jump();
    const text = findShortcut(combo, k)?.text ?? '';
    say.replaceChildren(keycaps(...comboSymbols(combo), '?'), sentence(text), progress(q));
  }
  function answer(q: Quiz, k: string): void {
    const question = q.questions[q.at];
    if (!question || q.waiting) return;
    const [combo, right] = question;
    const wantedText = findShortcut(combo, right)?.text;
    if (k === right) {
      q.waiting = true;
      model.run(combo, k);
      view.render();
      drawControls();
      flash(k, 'hit');
      findKey(k)?.classList.add('down');
      const done = el('b', {}, 'Right');
      say.replaceChildren(keycaps(...comboSymbols(combo), keyFace(k)), done, progress(q));
      timer = window.setTimeout(() => {
        q.at += 1;
        ask(q);
      }, 900);
      return;
    }
    if (q.wrong === 0) q.missed.push(question);
    q.wrong += 1;
    flash(k, 'wrong');
    if (q.wrong > 1) {
      findKey(right)?.classList.add('down');
      const caps = keycaps(...comboSymbols(combo), keyFace(right));
      say.replaceChildren(caps, sentence('This one. Press it to go on.'));
      return;
    }
    const other = findShortcut(combo, k);
    const was = other ? `${keyFace(k)} is "${other.text}".` : `Nothing on ${keyFace(k)}.`;
    say.replaceChildren(
      keycaps(...comboSymbols(combo), '?'),
      sentence(`${was} You want "${wantedText}".`),
    );
  }
  function finish(q: Quiz): void {
    const total = q.questions.length;
    const [first] = q.questions[0] ?? [held];
    held = first;
    stop();
    const score = `${total - q.missed.length} of ${total} on the first try.`;
    say.replaceChildren(
      sentence(q.missed.length > 0 ? `${score} Look again at` : score),
      ...q.missed.slice(0, 3).map(([combo, k]) => keycaps(...comboSymbols(combo), keyFace(k))),
    );
  }

  // ── Keys in the docs text ─────────────────────────────────────────────────
  const listeners = new AbortController();
  const { signal } = listeners;
  for (const node of root.querySelectorAll<HTMLElement>('[data-try]')) {
    const [combo = '', k = ''] = (node.dataset['try'] ?? '').split('.');
    const text = findShortcut(combo, k)?.text;
    if (!text || !combos.some((c) => c === combo)) continue;
    const go = () => {
      if (!quiz) run(combo, k);
    };
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', `${comboSymbols(combo).join(' ')} ${keyFace(k)}: ${text}`);
    node.title = 'Try it';
    node.tabIndex = 0;
    node.addEventListener('click', go, { signal });
    node.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        go();
      },
      { signal },
    );
  }

  // Arrow keys walk over the keys that do something. Tab leaves the keyboard.
  keysBox.addEventListener(
    'keydown',
    (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step || e.metaKey || e.ctrlKey || e.altKey) return;
      const nodes = [...keysBox.querySelectorAll<HTMLElement>('[data-key]')];
      const at = nodes.findIndex((n) => n === document.activeElement);
      const next = nodes[(at + step + nodes.length) % nodes.length];
      if (!next) return;
      e.preventDefault();
      e.stopPropagation();
      for (const n of nodes) n.tabIndex = n === next ? 0 : -1;
      next.focus();
      if (!quiz) tell(held, next.dataset['key'] ?? '');
    },
    { signal },
  );
  keysBox.addEventListener('pointerleave', () => !quiz && rest(), { signal });

  show(held);
  return {
    run,
    type(k) {
      if (!quiz && !findShortcut(held, k)) return false;
      press(k);
      return true;
    },
    hold(combo) {
      if (quiz) return;
      if (combos.some((c) => c === combo)) {
        before ??= held;
        choose(combo);
      } else if (combo === '' && before !== null) {
        const back = before;
        before = null;
        choose(back);
      }
    },
    escape() {
      if (quiz) stop();
      else if (model.dismiss()) view.render();
    },
    practicing: () => quiz !== null,
    destroy() {
      clearTimeout(timer);
      listeners.abort();
    },
  };
}

// ── The page ────────────────────────────────────────────────────────────────
// This module runs once, and the page under it changes: see <ClientRouter />.
let board: Board | null = null;

const CODES: Record<string, string> = {
  Minus: '-',
  Equal: '=',
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  Slash: '/',
  Comma: ',',
  Period: '.',
  Semicolon: ';',
  Quote: "'",
  Backslash: '\\',
  Enter: 'Enter',
  Tab: 'Tab',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
};
/** By place on the keyboard, because ⌥ changes what a key types. */
const keyFromCode = (code: string): string | undefined =>
  /^(Key|Digit)(.)$/.exec(code)?.[2]?.toLowerCase() ?? CODES[code];
const heldKeys = (e: KeyboardEvent): string => {
  const main = `${e.ctrlKey ? 'c' : ''}${e.altKey ? 'o' : ''}${e.metaKey ? 'm' : ''}`;
  return main && e.shiftKey ? `${main}s` : main;
};
const isModifier = (e: KeyboardEvent) => ['Alt', 'Meta', 'Control', 'Shift'].includes(e.key);
const isBusy = (e: KeyboardEvent) =>
  document.querySelector('dialog[open], .lb-modal.open') !== null ||
  (e.target instanceof Element && e.target.closest('input, textarea, select') !== null);

document.addEventListener('keydown', (e) => {
  if (!board || e.defaultPrevented || isBusy(e)) return;
  const combo = heldKeys(e);
  if (isModifier(e)) return board.hold(combo);
  if (e.key === 'Escape') return board.escape();
  const key = keyFromCode(e.code);
  if (!key || e.repeat) return;
  if (combo) {
    // ⌘ and ⌃ shortcuts belong to the browser, so holding them only shows the keys.
    if (!/^(o|os|co|cm|cms)$/.test(combo) || !findShortcut(combo, key)) return;
    e.preventDefault();
    board.run(combo, key);
    return;
  }
  // Plain keys press the layer on show, except the ones that move around the page.
  const onButton = e.target instanceof Element && e.target.closest('button, a, [role=button]');
  const free = board.practicing() && key !== 'Tab' && !onButton;
  if (e.shiftKey || (!free && /^(Tab|Enter|Up|Down)$/.test(key))) return;
  if (board.type(key)) e.preventDefault();
});
document.addEventListener('keyup', (e) => {
  if (isModifier(e)) board?.hold(heldKeys(e));
});
window.addEventListener('blur', () => board?.hold(''));

onEveryPage(() => {
  board?.destroy();
  const root = document.querySelector<HTMLElement>('[data-board]');
  board = root ? createBoard(root) : null;
  // Search links to a shortcut as /?try=os.h
  const url = new URL(location.href);
  const wanted = url.searchParams.get('try');
  if (!wanted || !board) return;
  const [combo = '', key = ''] = wanted.split('.');
  url.searchParams.delete('try');
  history.replaceState(history.state, '', url);
  board.run(combo, key);
});
