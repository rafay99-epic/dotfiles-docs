// timeline.ts — the slider in InstallTimeline.astro.

import { need, onEveryPage } from './dom';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function connect(root: HTMLElement): void {
  const range = need<HTMLInputElement>(root, '[data-range]');
  const time = need(root, '[data-time]');
  const state = need(root, '[data-state]');
  const buttons = [...root.querySelectorAll<HTMLElement>('[data-step]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')];
  const steps = buttons.map((b) => ({
    at: Number(b.dataset['step']),
    auto: b.dataset['auto'] !== undefined,
    title: b.lastChild?.textContent?.trim() ?? '',
  }));
  const end = Number(root.dataset['end']);
  const alone = steps.find((s) => s.auto)?.at ?? 0;

  function show(): void {
    const now = Number(range.value);
    const i = steps.findLastIndex((s) => s.at <= now);
    const step = steps[i];
    if (!step) return;
    time.textContent = clock(now);
    if (now >= end) state.textContent = 'Done.';
    else if (step.auto) {
      state.textContent = `Runs by itself for another ${clock((steps[i + 1]?.at ?? end) - now)}.`;
    } else if (now > alone) state.textContent = 'It needs you once more.';
    else state.textContent = `Stay close for another ${clock(alone - now)}.`;
    range.setAttribute('aria-valuetext', `${clock(now)}, ${step.title}. ${state.textContent}`);
    buttons.forEach((b, n) => {
      if (n === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    panels.forEach((p, n) => (p.hidden = n !== i));
  }

  range.addEventListener('input', show);
  for (const b of buttons) {
    b.addEventListener('click', () => {
      range.value = b.dataset['step'] ?? '0';
      show();
    });
  }
  show();
}

onEveryPage(() => {
  const root = document.querySelector<HTMLElement>('[data-timeline]');
  if (root) connect(root);
});
