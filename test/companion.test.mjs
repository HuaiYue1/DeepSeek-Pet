import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { landing, dropPosition } from '../app/desk.js';

const src = ['motion', 'attention', 'companion']
  .map(n => fs.readFileSync(new URL('../app/' + n + '.js', import.meta.url), 'utf8')).join('\n');
const { Motion, Attention, Companion } = vm.runInNewContext(src + '\n;({ Motion, Attention, Companion })');

function rig(fps = 60) {
  const s = Companion.createPose(), m = Motion.create(() => 0.42);
  let x = 0, seq = 0;
  return (opts = {}) => {
    const { sprite = 'idle', act = '', dir = 1, travel = 0, held = false } = opts;
    if (m.sprite !== sprite) seq++;
    const dt = 1 / fps;
    x += travel;
    Motion.step(m, dt, { sprite, act, height: 300, at: [x, 0], held, shows: seq, mirrored: false, walkTravel: Math.abs(travel) });
    return Companion.step(s, m, dt, { ...opts, height: 300, dir, travel, held });
  };
}

test('stance locks in screen space, including uneven steps and a mid-stride release', () => {
  for (const fps of [30, 60, 120]) for (const dir of [-1, 1]) {
    const tick = rig(fps);
    let before = tick(), contacts = 0;
    for (let j = 0; j < 240; ++j) {
      const travel = dir * [1, 1, 3, 2, 4, 0][j % 6];
      const pose = tick({ act: 'walk', dir, travel });
      assert.ok(pose.feet.some(f => Math.abs(f.y - 376) < 1e-6));
      pose.feet.forEach((f, i) => {
        const prev = before.feet[i];
        if (prev.y === 376 && f.y === 376 && travel) {
          assert.ok(Math.abs((f.x - prev.x) * 0.75 + travel) < 1e-6);
          contacts++;
        }
      });
      before = pose;
    }
    assert.ok(contacts >= 175);
    for (let j = 0; j < fps * 0.45; ++j) before = tick({ dir });
    assert.ok(before.feet.every(f => f.y === 376 && Math.abs(f.x) === 20));
  }
});

test('eyes lead a continuous head and torso turn', () => {
  const tick = rig();
  const first = tick({ pointer: [1, 0] });
  assert.ok(first.glanceX > first.look && first.headTurn > first.turn);
  let p;
  for (let j = 0; j < 60; j++) p = tick({ act: 'run', dir: -1, travel: -3 });
  assert.ok(p.headTurn < -1);
  for (let j = 0; j < 55; j++) {
    const next = tick({ act: 'walk', dir: 1 });
    assert.ok(Math.abs(next.headTurn - p.headTurn) < 0.25);
    p = next;
  }
  assert.ok(p.turn > 1);
});

test('sleep lowers the torso and hugs the toy, waking releases both', () => {
  const tick = rig();
  let p;
  for (let j = 0; j < 100; j++) p = tick({ sprite: 'sleep' });
  assert.ok(p.blink > 0.99 && p.hug > 0.99 && p.waistY > 60);
  for (let j = 0; j < 70; j++) p = tick({ sprite: 'aha' });
  assert.ok(p.hug < 0.001 && Math.abs(p.waistY) < 3);
});

test('a stroke needs a reversal, expires and never triggers off her head', () => {
  const s = Attention.create();
  assert.equal(Attention.stroke(s, 1, -0.12, true), false);
  assert.equal(Attention.stroke(s, 90, 0.13, true), false);
  assert.equal(Attention.stroke(s, 180, 0.01, true), true);
  assert.ok(s.patUntil > 1200 && s.patUntil < 1500);
  assert.equal(Attention.stroke(s, 350, 0.15, true), false);
  assert.equal(Attention.stroke(s, 2200, -0.13, true), false);
  assert.equal(Attention.stroke(s, 2230, 0.15, false), false);
});

test('a drop lands inside the dragged-to display and clears the dock', () => {
  const primary = { x: 0, y: 0, width: 1440, height: 900 };
  const left = { x: -1920, y: -200, width: 1920, height: 1080 };
  const screens = [primary, left].map(b => ({ bounds: b, workArea: { ...b, height: b.height - 50 } }));
  const g = { width: 360, height: 390, floor: 18, petH: 300 };
  const from = { ...g, x: -2040, y: -190 };
  const { dest, duration } = landing(from, g, screens);
  assert.equal(dest.y + g.height - g.floor, 830);
  assert.ok(dest.x + g.width / 2 > -1920 + 130);
  assert.ok(duration < 950 && duration > 150);
  const half = dropPosition(from, dest, 0.5);
  assert.ok(Math.abs(half.y - from.y - (dest.y - from.y) / 4) < 1);
  assert.deepEqual(dropPosition(from, dest, 5), dest);
  assert.deepEqual(dropPosition(dest, from, 1), { x: from.x, y: from.y });
});

test('release in midair defers landing squash until floor contact', () => {
  const tick = rig();
  for (let i = 0; i < 24; ++i) tick({ sprite: 'aha', held: true });
  for (let i = 0; i < 30; ++i) assert.ok(tick({ falling: true }).waistY < 3);
  assert.ok(tick({ landed: 0.08 }).waistY > 18);
  assert.ok(tick({ landed: 0.5 }).waistY < 3);
});
