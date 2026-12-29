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

test('walking shifts weight, running has a short flight and a stalled step settles', () => {
  for (const fps of [24, 60, 120]) for (const dir of [-1, 1]) {
    const tick = rig(fps);
    const start = tick({ act: 'walk', dir });
    assert.ok(dir * start.glanceX > dir * start.headTurn && dir * start.headTurn > dir * start.turn);
    const walk = Array.from({ length: fps * 2 }, () => tick({ act: 'walk', dir, travel: dir * 54 / fps }));
    const y = walk.slice(fps).map(p => p.waistY * 1.03 * 300 / 957);
    assert.ok(Math.max(...y) - Math.min(...y) > 3 && Math.max(...y) - Math.min(...y) < 7);
    assert.ok(walk.every(p => p.rise === 0) && walk.some(p => p.rock > 0.5) && walk.some(p => p.rock < -0.5));
    const run = Array.from({ length: fps * 2 }, () => tick({ act: 'run', dir, travel: dir * 108 / fps }));
    const airborne = run.filter(p => p.rise > 0.5);
    assert.ok(airborne.length > run.length * 0.1 && airborne.length < run.length * 0.45);
    assert.ok(Math.max(...run.map(p => p.rise)) > 4 && run.every(p => p.rise <= 6));
    let p = run.at(-1);
    for (let i = 0; i < fps && p.rise < 2; ++i) p = tick({ act: 'run', dir, travel: dir * 108 / fps });
    assert.ok(p.rise >= 2);
    for (let i = 0; i < fps * 0.15; ++i) p = tick({ act: 'run', dir });
    assert.equal(p.rise, 0);
    for (let i = 0; i < fps * 0.35; ++i) p = tick({ act: 'walk-stop', dir });
    assert.ok(p.feet.every(f => f.y === 376) && Math.abs(p.waistY) < 3);
    const pivot = tick({ turning: true, dir: -dir, pointer: [dir, 0] });
    assert.ok(pivot.glanceX * dir < 0 && pivot.feet.every(f => f.y === 376));
  }
});

test('boots reach the floor before the squat for short and long drops, even with a late land event', () => {
  for (const fps of [24, 60, 120]) for (const duration of [0.14, 0.297, 0.95]) {
    const tick = rig(fps);
    for (let i = 0; i < fps; ++i) tick({ sprite: 'aha', held: true });
    let high = 0;
    for (let i = 0; i / fps < duration; ++i) {
      const p = tick({ falling: true, untilFloor: duration - i / fps });
      high = Math.max(high, 376 - p.feet[0].y);
      assert.ok(p.waistY < 3 && !p.tidy);
    }
    assert.ok(high > 15);
    const waiting = tick({ falling: true, untilFloor: -0.01 });
    assert.ok(waiting.feet.every(f => f.y === 376) && waiting.waistY < 3);
    const impact = tick({ landed: 0 });
    assert.ok(impact.feet.every(f => f.y === 376) && impact.waistY < 3);
    const squat = tick({ landed: 0.08 });
    assert.ok(squat.feet.every(f => f.y === 376) && squat.waistY > 33 && squat.hairLag < 0);
    let p;
    for (let i = 0; i < fps * 0.7; ++i) p = tick({ landed: 0.1 + i / fps });
    assert.ok(p.tidy > 0.9 && Math.abs(p.waistY) < 3);
    for (let i = 0; i < fps; ++i) p = tick({ landed: 0.8 + i / fps });
    assert.ok(p.tidy < 0.001);
  }
});

test('a walk into a rest rubs the eye before the hug while a direct sit skips the rub', () => {
  const tick = rig();
  for (let i = 0; i < 60; i++) tick({ act: 'walk', travel: 1 });
  for (let i = 0; i < 18; i++) tick({ act: 'walk-stop' });
  const rest = Array.from({ length: 330 }, () => tick({ act: 'sit' }));
  assert.ok(rest[39].rub > 0.95 && rest[39].blink > 0.95 && rest[39].hug === 0);
  assert.ok(rest[132].rub < 0.001 && rest[132].hug > 0.98);
  assert.ok(rest[239].glanceY > 1 && rest[325].glanceY < 0.1);
  const direct = rig();
  const sit = Array.from({ length: 60 }, () => direct({ act: 'sit' }));
  assert.ok(sit.every(p => !p.rub) && sit.at(-1).hug > 0.95);
  const interrupted = Array.from({ length: 60 }, () => tick({ sprite: 'aha', held: true }));
  assert.ok(interrupted.at(-1).hug < 0.01 && interrupted.at(-1).sit < 0.01);
});
