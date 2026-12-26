// checklist.ts — Markdown renders `- [ ]` with a disabled box. Let people tick it.

import { onEveryPage } from './dom';

onEveryPage(() => {
  for (const item of document.querySelectorAll<HTMLElement>('.task-list-item')) {
    const box = item.querySelector<HTMLInputElement>('input[type=checkbox]');
    if (!box) continue;
    box.disabled = false;
    box.setAttribute('aria-label', item.textContent?.trim() ?? '');
    item.addEventListener('click', (e) => {
      if (e.target instanceof Element && !e.target.closest('input, a')) box.click();
    });
  }
});
