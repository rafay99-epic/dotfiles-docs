// copy.ts — every button with data-copy copies that text.

document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return;
  const button = e.target.closest<HTMLElement>('[data-copy]');
  const text = button?.dataset['copy'];
  if (!button || !text) return;
  const say = (label: string) => {
    button.textContent = label;
    setTimeout(() => (button.textContent = 'Copy'), 1600);
  };
  navigator.clipboard.writeText(text).then(
    () => say('Copied'),
    () => say('Not copied'),
  );
});
