// dom.ts — builds elements without HTML strings.

type Attributes = Record<string, string | number | boolean | undefined>;
type Child = Node | string | null | undefined | false;

/** Creates an element. `false` and `undefined` leave an attribute out. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== false) node.setAttribute(name, String(value));
  }
  node.append(
    ...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false),
  );
  return node;
}

/** The element, or an error that names it: the page and its script disagree. */
export function need<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`Missing ${selector}`);
  return found;
}

/**
 * Runs `connect` for this page and for every page <ClientRouter /> puts in its
 * place. Doesn't wait for `astro:page-load` the first time: that comes after
 * the fonts, and the keyboard should not.
 */
export function onEveryPage(connect: () => void): void {
  let body = document.body;
  connect();
  document.addEventListener('astro:page-load', () => {
    if (document.body === body) return;
    body = document.body;
    connect();
  });
}

const SYMBOLS = /^[⌃⌥⌘⇧⇥⏎←→↑↓⇪⌫ ]+$/;
/** The system font draws these keys the way a Mac does. */
export const isSymbol = (text: string): boolean => SYMBOLS.test(text);

export const keycap = (text: string): HTMLElement =>
  el('kbd', { class: isSymbol(text) ? 'sy' : undefined }, text);

export const keycaps = (...faces: string[]): HTMLElement =>
  el('span', { class: 'keys' }, ...faces.map(keycap));
