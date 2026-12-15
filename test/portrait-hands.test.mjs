import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = ['motion', 'companion', 'portrait-hands']
  .map(file => fs.readFileSync(new URL('../app/' + file + '.js', import.meta.url), 'utf8')).join('\n');
const { Motion, Companion, PortraitHands } = vm.runInNewContext(source + ';({Motion, Companion, PortraitHands})');

function driver(fps) {
  const m = Motion.create(() => 0.52);
  const state = Companion.createPose();
  const dt = 1 / fps;
  let serial = 0;
  return (sprite, act = '', held = false) => {
    if (m.sprite !== sprite) ++serial;
    Motion.step(m, dt, { sprite, act, shows: serial, at: [400, 500], height: 300, walkTravel: 0, held, tilt: 0, mirrored: false });
    const p = Companion.step(state, m, dt, { dir: 1, height: 300, held });
    return PortraitHands.layout(p);
  };
}

test('two sweeps pivot at the elbow, with delayed opening and a relaxed return', () => {
  for (const fps of [15, 24, 30, 60, 120]) {
    const tick = driver(fps);
    const sample = t => frames[Math.round(t * fps)];
    const frames = Array.from({ length: 3 * fps }, () => tick('hello').arms[1]);
    assert.ok(sample(0.09).open < 0.12 && sample(0.09).cy < 590);
    for (let n = Math.ceil(0.54 * fps); n < 2.06 * fps; n++) {
      const { ex, ey, wx, wy, open } = frames[n];
      assert.ok(Math.abs(Math.hypot(wx - ex, wy - ey) - 88) < 1.8);
      assert.ok(open > 0.97);
    }
    for (const start of [0.58, 1.37]) {
      const outer = sample(start), inner = sample(start + 0.40);
      assert.ok(outer.cx - inner.cx > 68 && Math.abs(outer.ex - inner.ex) < 12);
      assert.ok(outer.angle - inner.angle > 0.85);
    }
    assert.ok(Math.abs(sample(2.8).cx - 502) < 0.3 && sample(2.8).open < 0.002);
  }
});

test('both palms stay attached below the whale face as it rocks and compresses', () => {
  const tick = driver(60);
  for (let i = 0; i < 360; i++) {
    const { toy, arms } = i < 150 ? tick('idle', 'sit') : tick('sleep');
    if (i < 90) continue;
    assert.equal(toy.item, 'hug');
    for (const hand of arms) {
      const x = hand.cx - toy.x, y = hand.cy - toy.y;
      const dx = (x * Math.cos(toy.angle) + y * Math.sin(toy.angle)) / toy.width;
      const dy = (y * Math.cos(toy.angle) - x * Math.sin(toy.angle)) / toy.height;
      assert.ok(Math.abs(hand.side * dx - 98) < 0.2 && Math.abs(dy - 37) < 0.2);
      assert.ok(hand.grasp > 0.98 && hand.open < 0.001);
    }
  }
});

test('an interrupted wave, bite or hug never teleports the hands', () => {
  for (const fps of [24, 60, 120]) {
    const tick = driver(fps);
    let prev;
    for (const [sprite, seconds, held] of [['hello', 0.63], ['sleep', 1.2], ['eat', 1.4],
      ['busy', 0.82], ['hello', 0.5], ['aha', 0.51, true], ['idle', 0.9]]) {
      for (let n = 0; n < fps * seconds; n++) {
        const { arms } = tick(sprite, '', held);
        arms.forEach(({ cx, cy, angle, grasp, open }, i) => {
          assert.ok(grasp >= 0 && open >= 0 && grasp + open <= 1.00001);
          if (!prev) return;
          const speed = fps * Math.hypot(cx - prev[i].cx, cy - prev[i].cy);
          assert.ok(speed < 1850, sprite + ' ' + fps + ' Hz: ' + speed);
          assert.ok(fps * Math.abs(angle - prev[i].angle) < 14);
        });
        prev = arms;
      }
    }
  }
});
