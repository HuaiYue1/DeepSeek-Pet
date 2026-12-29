import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../app/winter-gait.js', import.meta.url), 'utf8');
const gait = vm.runInNewContext(src + '\n;WinterGait');

function rig(dir = 1, height = 300, fps = 60) {
  const s = gait.create();
  return ({ act = 'walk', sprite = 'idle', travel = 0, sit = 0, tuck = 0, ...input } = {}) =>
    gait.step(s, { act, sprite }, 1 / fps, { dir, height, travel, ...input }, { sit, tuck });
}

test('both boots pass one another and the planted boot cancels desktop travel', () => {
  for (const height of [240, 300, 380, 480]) for (const fps of [24, 60, 120]) for (const dir of [-1, 1]) {
    const tick = rig(dir, height, fps);
    let prev, nearAhead = false, farAhead = false, contacts = 0, x = 0;
    for (let i = 0; i < 3 * fps; i++) {
      // The compositor delivers integer steps, sometimes zero on fast displays.
      const next = Math.floor(Math.max(0, i / fps - 0.25) * height * 0.18) * dir;
      const travel = next - x;
      x = next;
      const pose = tick({ travel });
      if (i > fps / 2) {
        const [a, b] = pose.feet;
        assert.ok(a.lift === 0 || b.lift === 0);
        if (a.x > b.x + 60) nearAhead = true;
        if (b.x > a.x + 60) farAhead = true;
        pose.feet.forEach((boot, j) => {
          const last = prev.feet[j];
          if (travel && !last.lift && !boot.lift) {
            assert.ok(Math.abs((boot.x - last.x) * height * dir / 957 + travel) < 1e-6);
            contacts++;
          }
        });
      }
      prev = pose;
    }
    assert.ok(nearAhead && farAhead && contacts > 30);
  }
});

test('walk cycle repeats by distance independent of batching or scale', () => {
  function move(height, steps) {
    const tick = rig(1, height);
    for (let i = 0; i < 20; i++) tick();
    let p;
    for (let i = 0; i < steps; i++) p = tick({ travel: 164 * height / (957 * steps) });
    return p;
  }
  const a = move(300, 18), b = move(480, 41);
  for (const key of ['y', 'nod', 'arm', 'cape', 'hair', 'tail']) assert.ok(Math.abs(a[key] - b[key]) < 1e-8);
  for (const i of [0, 1]) assert.ok(Math.abs(a.feet[i].x - b.feet[i].x) < 1e-8);
});

test('a jog has flight, waits for actual travel and lands on a stalled window', () => {
  const tick = rig();
  let p;
  for (let i = 0; i < 24; i++) {
    p = tick({ act: 'run' });
    assert.ok(p.feet.every(f => !f.lift));
  }
  for (let i = 0; i < 60; i++) {
    p = tick({ act: 'run', travel: 2 });
    if (p.feet.every(f => f.lift > 5)) break;
  }
  assert.ok(p.feet.every(f => f.lift > 5));
  for (let i = 0; i < 14; i++) p = tick({ act: 'run' });
  assert.ok(p.feet.every(f => f.lift === 0 && f.angle === 0));
});

test('the turn passes through the front at the edge; interruptions release the side pose', () => {
  for (const fps of [24, 60, 120]) {
    const tick = rig(-1, 300, fps);
    let p;
    for (let i = 0; i < Math.ceil(fps * 0.23); i++) p = tick();
    assert.equal(p.dir, -1);
    assert.equal(p.turn, 1);
    for (let i = 0; i < Math.ceil(fps * 0.30); i++) p = tick({ act: 'walk-stop' });
    assert.equal(p, null);
    for (let i = 0; i < Math.ceil(fps * 0.26); i++) p = tick({ dir: 1, act: '', turning: true });
    assert.equal(p.dir, 1);
    assert.equal(p.turn, 1);
    assert.ok(p.feet.every(f => !f.lift));
  }
  for (const event of [{ held: true }, { falling: true }, { act: 'hop' }, { act: 'sit' },
    { sprite: 'eat' }, { sprite: 'happy' }, { pat: true }, { sit: 0.8 }, { tuck: 0.7 }]) {
    const tick = rig();
    for (let i = 0; i < 24; i++) tick({ travel: 1 });
    assert.equal(tick(event), null);
    assert.equal(tick({ act: '' }), null);
  }
});
