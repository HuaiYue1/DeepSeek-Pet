import test from 'node:test';
import assert from 'node:assert/strict';
import { bodySize, fitPosition, home, hopPosition, landing } from '../app/desk.js';
import { surroundings, walkStep } from '../app/walkway.js';

const g = { width: 360, height: 390, petW: 204, petH: 300, floor: 18 };
const primary = {
  id: 1, scaleFactor: 1.25,
  bounds: { x: 0, y: 0, width: 1440, height: 900 },
  workArea: { x: 0, y: 24, width: 1440, height: 826 },
};
const left = {
  id: 2, scaleFactor: 2,
  bounds: { x: -1920, y: -400, width: 1920, height: 1080 },
  workArea: { x: -1920, y: -400, width: 1860, height: 1080 },
};

test('unplugging recovers the pet but a valid floating position survives other changes', () => {
  const floating = { x: -1350, y: -200 };
  assert.deepEqual(fitPosition(floating, g, true, [primary, left]), floating);
  assert.deepEqual(fitPosition(floating, g, true, [primary]), { x: 1040, y: 478 });
  assert.deepEqual(home(left.workArea, g), { x: -460, y: 308 });
  assert.deepEqual(fitPosition({ x: 900, y: 700 }, g, false, [primary]), { x: 900, y: 478 });
});

test('restore and landing respect the body width and side dock in logical pixels', () => {
  const pos = { x: -190, y: -500 };
  const screens = [primary, left];
  const compact = fitPosition(pos, g, true, screens);
  assert.deepEqual(compact, { x: -383, y: -400 });
  assert.deepEqual(fitPosition(pos, g, false, screens), { x: -342, y: -400 });
  const { dest } = landing({ ...g, ...pos }, g, screens);
  assert.deepEqual(dest, { x: compact.x, y: 308 });
  assert.deepEqual(fitPosition(dest, g, true, screens), dest);
});

test('a smaller work area centres an oversized pet and leaves her feet visible', () => {
  const area = { x: 8, y: 12, width: 240, height: 305 };
  const pos = home(area, g);
  assert.deepEqual(pos, { x: -52, y: -55 });
  assert.deepEqual(fitPosition(pos, g, true, [{ bounds: area, workArea: area }]), pos);
});

test('one step onto a higher display clears its side dock, even at odd body widths', () => {
  const pet = bodySize(g, true);
  const screens = [primary, left];
  const from = { ...g, x: -37, y: 478 };
  const to = walkStep(from, -1, pet, screens, true);
  assert.deepEqual(to, { x: -383, y: 308, hop: true });
  const there = surroundings({ ...g, ...to }, pet, screens, true);
  assert.equal(there.display, left);
  assert.equal(there.grounded, true);
  assert.equal(there.roomRight, 0.5);
  assert.equal(walkStep({ ...g, ...to }, -1, pet, screens, true).hop, false);
});

test('large height differences keep the same jump clearance in both directions', () => {
  const high = { x: -383, y: -700 }, low = { x: -37, y: 478 };
  for (const [from, to] of [[high, low], [low, high]]) {
    assert.deepEqual(hopPosition(from, to, 0), from);
    assert.deepEqual(hopPosition(from, to, 1.1), to);
    const arc = Array.from({ length: 101 }, (_, i) => hopPosition(from, to, i / 100));
    assert.equal(Math.min(...arc.map(p => p.y)), high.y - 40);
    assert.ok(arc.every(p => p.y <= low.y && p.x >= high.x && p.x <= low.x));
  }
});
