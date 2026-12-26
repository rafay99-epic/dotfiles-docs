// =============================================================================
// search.ts — the ⌘K palette.
// =============================================================================
// Names first: pages, shortcuts and apps, all matched here. Then the full text
// from Pagefind, which only exists after `bun run build`.

import { SHORTCUTS, comboSymbols, isCombo, keyFace, type Shortcut } from '../lib/shortcuts';
import type { SearchIndex } from '../lib/schemas';
import { el, keycaps, need, onEveryPage } from './dom';

interface Hit {
  title: string;
  url: string;
  /** Shown on the right: what kind of hit it is, or the keys. */
  aside: HTMLElement | string;
  excerpt?: string;
}

interface PagefindModule {
  init?: () => Promise<void>;
  search(query: string): Promise<{ results: { data(): Promise<PagefindPage> }[] }>;
}
interface PagefindPage {
  meta: { title?: string };
  sub_results: { title: string; url: string; excerpt: string }[];
}

const shortcutHits: (Omit<Hit, 'aside'> & { keys: string[] })[] = Object.entries(SHORTCUTS).flatMap(
  ([combo, keys]) =>
    Object.entries(keys)
      .filter(([, s]: [string, Shortcut]) => !s.inRange)
      .map(([key, s]) => ({
        title: s.range?.text ?? s.listText ?? s.text,
        url: `/?try=${encodeURIComponent(`${combo}.${key}`)}`,
        keys: [...(isCombo(combo) ? comboSymbols(combo) : []), s.range?.keys ?? keyFace(key)],
      })),
);

let index: Promise<SearchIndex> | undefined;
const loadIndex = () => {
  index ??= fetch('/search-index.json').then((r) => {
    if (!r.ok) throw new Error(`search-index.json: ${r.status}`);
    return r.json() as Promise<SearchIndex>;
  });
  // A failed download is tried again the next time.
  index.catch(() => (index = undefined));
  return index;
};

let pagefind: Promise<PagefindModule | null> | undefined;
const loadPagefind = () => {
  const url = '/pagefind/pagefind.js';
  pagefind ??= import(/* @vite-ignore */ url)
    .then(async (m: PagefindModule) => {
      await m.init?.();
      return m;
    })
    .catch(() => null);
  return pagefind;
};

/** Pagefind marks the match with HTML. Only the text is wanted. */
const textOf = (html: string) =>
  new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
const clean = (url: string) => url.replace(/\/(?=#|$)/, '') || '/';

async function findText(query: string): Promise<Hit[]> {
  const engine = await loadPagefind();
  if (!engine) return [];
  const { results } = await engine.search(query);
  const pages = await Promise.all(results.slice(0, 8).map((r) => r.data()));
  return pages.flatMap((page) =>
    page.sub_results.slice(0, 1).map((r) => ({
      title: r.title,
      url: clean(r.url),
      aside: page.meta.title === r.title ? 'Page' : (page.meta.title ?? 'Page'),
      excerpt: textOf(r.excerpt),
    })),
  );
}

async function findNames(words: string[]): Promise<Hit[]> {
  const { pages, apps } = await loadIndex().catch((): SearchIndex => ({ pages: [], apps: [] }));
  const matches = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const hits: Hit[] = [
    ...pages
      .filter((p) => matches(p.title))
      .map((p) => ({ title: p.title, url: p.url, aside: 'Page' })),
    ...shortcutHits
      .filter((s) => matches(s.title))
      .map(({ keys, ...s }) => ({ ...s, aside: keycaps(...keys) })),
    ...apps.filter(matches).map((name) => ({
      title: name,
      url: `/apps?find=${encodeURIComponent(name)}`,
      aside: 'App',
    })),
  ];
  const starts = (h: Hit) => Number(h.title.toLowerCase().startsWith(words[0] ?? ''));
  return hits.sort((a, b) => starts(b) - starts(a)).slice(0, 30);
}

function connect(dialog: HTMLDialogElement): () => void {
  const input = need<HTMLInputElement>(dialog, 'input');
  const box = need(dialog, '[data-hits]');
  let selected = 0;
  /** Grows with every key, so a slow answer can't replace a newer one. */
  let turn = 0;

  const links = () => [...box.querySelectorAll<HTMLAnchorElement>('a')];
  function select(i: number): void {
    const all = links();
    selected = all.length ? (i + all.length) % all.length : 0;
    all.forEach((a, n) => a.classList.toggle('sel', n === selected));
    all[selected]?.scrollIntoView({ block: 'nearest' });
  }
  const draw = (hits: Hit[]) =>
    hits.map((h) =>
      el(
        'a',
        { href: h.url },
        el('span', {}, h.title, h.excerpt ? el('small', {}, h.excerpt) : null),
        h.aside,
      ),
    );

  async function update(): Promise<void> {
    const mine = ++turn;
    const query = input.value.trim().toLowerCase();
    if (!query) {
      const { pages } = await loadIndex().catch((): SearchIndex => ({ pages: [], apps: [] }));
      if (mine !== turn) return;
      box.replaceChildren(...draw(pages.map((p) => ({ ...p, aside: p.group }))));
      return select(0);
    }
    const names = await findNames(query.split(/\s+/));
    if (mine !== turn) return;
    box.replaceChildren(...draw(names));
    select(0);
    const text = await findText(query);
    if (mine !== turn) return;
    const known = new Set(names.map((h) => h.url));
    box.append(...draw(text.filter((h) => !known.has(h.url))));
    if (links().length === 0)
      box.replaceChildren(el('p', {}, 'Nothing found. Try "split" or "monitor".'));
    else select(selected);
  }

  input.addEventListener('input', () => void update());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      select(selected + (e.key === 'ArrowDown' ? 1 : -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      links()[selected]?.click();
    }
  });
  // On the backdrop, or on a result.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || (e.target as Element).closest('a')) dialog.close();
  });

  return () => {
    if (dialog.open) return;
    input.value = '';
    void update();
    void loadPagefind();
    dialog.showModal();
    input.focus();
  };
}

let open: (() => void) | null = null;
onEveryPage(() => {
  const dialog = document.querySelector<HTMLDialogElement>('[data-search]');
  open = dialog ? connect(dialog) : null;
});
document.addEventListener('click', (e) => {
  if (e.target instanceof Element && e.target.closest('[data-search-open]')) open?.();
});
document.addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
  e.preventDefault();
  open?.();
});
