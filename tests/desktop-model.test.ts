import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHORTCUTS, isCombo, parseKeys, type Combo } from '../src/lib/shortcuts';
import { DesktopModel, currentTab, leafBoxes } from '../src/scripts/desktop-model';

const folder = (d: DesktopModel) =>
  d.focused?.kind === 'terminal' ? currentTab(d.focused).current.folder : d.focused?.name;
const all = Object.entries(SHORTCUTS).flatMap(([combo, keys]) =>
  isCombo(combo) ? Object.keys(keys).map((key): [Combo, string] => [combo, key]) : [],
);

test('focus follows the direction, and says when there is nothing there', () => {
  const d = new DesktopModel();
  d.run('o', 'l');
  assert.equal(folder(d), '~/docs');
  d.run('o', 'j');
  assert.equal(folder(d), '~');
  d.run('o', 'h');
  assert.equal(folder(d), '~/dotfiles');
  assert.equal(d.run('o', 'h'), 'No window on the left.');
});

test('a window sent to a workspace is there', () => {
  const d = new DesktopModel();
  d.run('os', '7');
  assert.equal(d.left.windows.length, 2);
  d.run('o', '7');
  assert.equal(folder(d), '~/dotfiles');
  d.run('o', 'Tab');
  assert.equal(d.workspace, 3);
});

test('closing a split gives its space to the neighbour', () => {
  const d = new DesktopModel();
  d.run('m', 'd');
  d.run('ms', 'd');
  d.run('m', 'w');
  assert.ok(d.focused?.kind === 'terminal');
  const boxes = leafBoxes(currentTab(d.focused).tree);
  assert.deepEqual(
    boxes.map(({ x, w, h }) => [x, w, h]),
    [
      [0, 0.5, 1],
      [0.5, 0.5, 1],
    ],
  );
});

test('windows on the second monitor come back when it goes away', () => {
  const d = new DesktopModel();
  const before = d.windowCount;
  d.run('cms', 'Right');
  assert.equal(d.left.windows.length, 2);
  d.setMonitors(1);
  assert.equal(d.left.windows.length, 3);
  assert.equal(d.windowCount, before);
});

test('a click names the shortcut that does the same', () => {
  const d = new DesktopModel();
  const third = d.left.windows[2];
  assert.ok(third);
  d.run('o', 'l');
  assert.deepEqual(d.click(third.id, null), ['o', 'j']);
});

test('every shortcut changes something once it is prepared', () => {
  const answersOnly = ['cms r', 'ms r'];
  for (const [combo, key] of all) {
    if (answersOnly.includes(`${combo} ${key}`)) continue;
    const d = new DesktopModel();
    d.prepare(combo, key);
    const before = JSON.stringify(d);
    d.run(combo, key);
    assert.notEqual(JSON.stringify(d), before, `${combo} ${key}`);
  }
});

test('5000 shortcuts in a row leave a desktop that still works', () => {
  const d = new DesktopModel();
  let seed = 7;
  for (let i = 0; i < 5000; i++) {
    seed = (seed * 48271) % 2147483647;
    const [combo, key] = all[seed % all.length] ?? ['o', 'l'];
    if (!combo.startsWith('cm')) d.setMonitors(1);
    d.run(combo, key);
    const { windows, focus } = d.active;
    assert.ok(windows.length === 0 || windows[focus], `focus is lost after ${combo} ${key}`);
  }
});

test('keys written in the docs are read as shortcuts', () => {
  assert.deepEqual(parseKeys('⌥ ⇧ H J'), { combo: 'os', keys: ['h', 'j'] });
  assert.deepEqual(parseKeys('⇧ ⌘ C'), { combo: 'ms', keys: ['c'] });
  assert.deepEqual(parseKeys('⌃ ⌘ ←'), { combo: 'cm', keys: ['Left'] });
});
