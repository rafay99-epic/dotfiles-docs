// apps.ts — filter and picker on the Apps page. The list itself is in the HTML.

import { need, onEveryPage } from './dom';

function connect(root: HTMLElement): void {
  const filter = need<HTMLInputElement>(root, '[data-filter]');
  const none = need(root, '[data-none]');
  const rail = need(root, '[data-total]');
  const count = need(root, '[data-count]');
  const picked = need(root, '[data-picked]');
  const command = need(root, '[data-command]');
  const copy = need(root, '[data-copy]');
  const groups = [...root.querySelectorAll<HTMLElement>('[data-group]')];
  const sections = [...root.querySelectorAll<HTMLElement>('[data-section]')];
  const boxes = [...root.querySelectorAll<HTMLInputElement>('.app input')];
  let group = '';

  function show(): void {
    const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
    let any = false;
    for (const section of sections) {
      const open = group === '' || section.dataset['section'] === group;
      let rows = 0;
      for (const row of section.querySelectorAll<HTMLElement>('.app')) {
        const text = row.dataset['find'] ?? '';
        row.hidden = !open || !words.every((w) => text.includes(w));
        if (!row.hidden) rows += 1;
      }
      section.hidden = rows === 0;
      any ||= rows > 0;
    }
    none.hidden = any;
    for (const g of groups) g.setAttribute('aria-pressed', String(g.dataset['group'] === group));
  }

  function pick(): void {
    const lines = boxes.filter((b) => b.checked).map((b) => b.value);
    picked.hidden = lines.length === 0;
    count.textContent = lines.length
      ? `${lines.length} ticked`
      : `${rail.dataset['total']} in total. Nothing ticked yet.`;
    // `brew bundle` reads a Brewfile from stdin, so taps keep their options.
    const text = `brew bundle --file=- <<'EOF'\n${lines.join('\n')}\nEOF`;
    command.textContent = text;
    copy.dataset['copy'] = text;
  }

  filter.addEventListener('input', show);
  for (const g of groups) {
    g.addEventListener('click', () => {
      group = g.dataset['group'] ?? '';
      show();
    });
  }
  for (const b of boxes) b.addEventListener('change', pick);
  need(root, '[data-clear]').addEventListener('click', () => {
    for (const b of boxes) b.checked = false;
    pick();
    filter.focus();
  });

  // Search links to an app as /apps?find=ripgrep
  filter.value = new URL(location.href).searchParams.get('find') ?? '';
  show();
  pick();
}

onEveryPage(() => {
  const root = document.querySelector<HTMLElement>('[data-apps]');
  if (root) connect(root);
});
