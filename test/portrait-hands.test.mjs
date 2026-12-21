import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = ['motion', 'companion', 'winter', 'portrait-hands']
  .map(file => fs.readFileSync(new URL('../app/' + file + '.js', import.meta.url), 'utf8')).join('\n');
const { Motion, Companion, PortraitHands } = vm.runInNewContext(source + ';({Motion, Companion, PortraitHands})');

function driver(fps, winter = false) {
  const m = Motion.create(() => 0.52);
  const state = Companion.createPose();
  const dt = 1 / fps;
  let serial = 0;
  return (sprite, act = '', held = false) => {
    if (m.sprite !== sprite) ++serial;
    Motion.step(m, dt, { sprite, act, shows: serial, at: [400, 500], height: 300, walkTravel: 0, held, tilt: 0, mirrored: false });
    const p = Companion.step(state, m, dt, { dir: 1, height: 300, held });
    return { ...PortraitHands.layout(p, winter), p };
  };
}

test('the greeting dips, leads with the elbow, softens each swing and relaxes', () => {
  for (const fps of [15, 24, 30, 60, 120]) {
    const tick = driver(fps);
    const frames = Array.from({ length: 3 * fps }, () => tick('hello'));
    const at = t => frames[Math.round(t * fps)];
    const hand = t => at(t).arms[1];
    assert.ok(hand(0.15).cy > hand(0).cy + 3 && hand(0.15).open < 0.05);
    assert.ok(hand(0.34).cy < 580 && hand(0.34).open < 0.5);
    const first = hand(0.55).cx - hand(0.94).cx;
    const second = hand(1.25).cx - hand(1.55).cx;
    assert.ok(first > 68 && first < 95 && second > 35 && second < first * 0.77);
    assert.ok(hand(0.55).cy - hand(0.94).cy > 12);
    assert.ok(hand(0.55).ex - hand(0.94).ex < first * 0.4);
    assert.ok(hand(0.55).angle - hand(0.94).angle > 0.85);
    assert.ok(at(0.75).p.wrist > at(0.75).p.sweep + 0.21);
    assert.ok(at(0.55).p.balance > at(0.55).p.lag + 0.3);
    assert.ok(at(0.94).p.balance < at(0.94).p.lag);
    assert.ok(at(0.94).arms[0].cy < at(0).arms[0].cy - 4);
    assert.ok(hand(0.94).open > 0.98 && hand(2.15).open < 0.25);
    assert.ok(Math.abs(hand(2.8).cx - 502) < 2 && hand(2.8).open < 0.002);
  }
});

test('the same greeting stays smooth and on time across desktop frame rates', () => {
  function track(fps) {
    const tick = driver(fps);
    return Array.from({ length: 3 * fps }, () => {
      const { p, arms } = tick('hello');
      const { cx, cy } = arms[1];
      const angle = 0.26 * p.tilt - 0.018 * p.balance;
      return {
        x: 1.7 * p.waistX + 0.5 * p.hem + (cx - 397) * Math.cos(angle) - (cy - 656) * Math.sin(angle),
        y: 1.12 * p.waistY + (cx - 397) * Math.sin(angle) + (cy - 656) * Math.cos(angle),
      };
    });
  }
  const reference = track(120);
  const diff = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (const fps of [15, 24, 30, 60]) {
    const frames = track(fps);
    for (let i = 1; i < frames.length; ++i) {
      assert.ok(diff(frames[i], frames[i - 1]) * fps < 800);
      // Allow one frame of timing quantization at the lower refresh rate.
      assert.ok(diff(frames[i], reference[i * 120 / fps]) < 800 / fps);
    }
  }
});

test('winter mitts uncover the hands to wave and close over the fingertips at rest', () => {
  for (const fps of [15, 24, 30, 60, 120]) {
    const tick = driver(fps, true);
    const distance = a => Math.hypot(a.cx - a.wx, a.cy - a.wy);
    const start = tick('idle').arms;
    assert.ok(start.every(a => a.cy > 665 && distance(a) < 10));
    const wave = Array.from({ length: fps * 3 }, () => tick('hello').arms[1]);
    const outer = wave[Math.round(0.55 * fps)], inner = wave[Math.round(0.94 * fps)];
    assert.ok(outer.cx - inner.cx > 68 && outer.cy < 505 && distance(outer) > 40);
    for (let i = 1; i < wave.length; ++i) {
      const a = wave[i], b = wave[i - 1];
      assert.ok(distance(a) <= 43.1);
      assert.ok(fps * Math.hypot(a.wx - b.wx, a.wy - b.wy) < 1200);
    }
    assert.ok(distance(wave.at(-1)) < 10);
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
