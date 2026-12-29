import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = ['motion', 'companion', 'winter', 'portrait-hands']
  .map(file => fs.readFileSync(new URL('../app/' + file + '.js', import.meta.url), 'utf8')).join('\n');
const { Motion, Companion, PortraitHands, WinterOutfit } = vm.runInNewContext(source + ';({Motion, Companion, PortraitHands, WinterOutfit})');

function driver(fps, winter = false) {
  const m = Motion.create(() => 0.52);
  const state = Companion.createPose();
  const dt = 1 / fps;
  let serial = 0;
  return (sprite, act = '', held = false) => {
    if (m.sprite !== sprite) ++serial;
    Motion.step(m, dt, { sprite, act, shows: serial, at: [400, 500], height: 300, walkTravel: 0, held, tilt: 0, mirrored: false });
    const p = Companion.step(state, m, dt, { dir: 1, height: 300, held });
    return { ...(winter ? WinterOutfit.layout(p) : PortraitHands.layout(p)), p };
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

test('the winter wave keeps both bones rigid while the palm opens and settles', () => {
  for (const fps of [15, 24, 30, 60, 120]) {
    const tick = driver(fps, true);
    const start = tick('idle').arms;
    assert.ok(start.every(a => a.cy > 665 && a.open === 0));
    const wave = Array.from({ length: fps * 3 }, () => tick('hello').arms[1]);
    const at = t => wave[Math.round(fps * t)];
    const first = at(0.55).cx - at(0.94).cx;
    const second = at(1.25).cx - at(1.54).cx;
    assert.ok(first > 68 && first < 96 && second > 35 && second < 0.77 * first);
    assert.ok(at(0.55).cy < 500 && at(0.94).open > 0.98);
    let b = start[1];
    for (const a of wave) {
      assert.ok(Math.abs(Math.hypot(a.ex - a.ax, a.ey - a.ay) - 85) < 1e-6);
      assert.ok(Math.abs(Math.hypot(a.wx - a.ex, a.wy - a.ey) - 76) < 1e-6);
      assert.ok(fps * Math.hypot(a.wx - b.wx, a.wy - b.wy) < 850);
      assert.ok(fps * Math.hypot(a.cx - b.cx, a.cy - b.cy) < 1120);
      b = a;
    }
    assert.ok(b.open < 0.001 && Math.abs(start[1].cy - b.cy) < 10);
  }
});

test('winter hands follow the plush and release it smoothly on interruption', () => {
  for (const fps of [24, 60, 120]) {
    const tick = driver(fps, true);
    let last;
    for (const [key, seconds] of [['hello', 0.63], ['sleep', 1.2], ['eat', 1.4],
      ['busy', 0.82], ['hello', 0.5], ['aha', 0.51], ['idle', 0.9]]) {
      for (let n = 0; n < fps * seconds; n++) {
        const { arms, toy } = tick(key, '', key === 'aha');
        arms.forEach(({ cx, cy, side, angle }, i) => {
          if (key === 'sleep' && n >= fps) {
            assert.equal(toy.item, 'hug');
            const x = cx - toy.x, y = cy - toy.y;
            assert.ok(Math.abs((x * Math.cos(toy.angle) + y * Math.sin(toy.angle)) / toy.width - side * 100) < 1);
            assert.ok(Math.abs((y * Math.cos(toy.angle) - x * Math.sin(toy.angle)) / toy.height - 33) < 1);
          }
          if (!last) return;
          assert.ok(fps * Math.hypot(cx - last[i].cx, cy - last[i].cy) < 1300);
          assert.ok(fps * Math.abs(angle - last[i].angle) < 16);
        });
        last = arms;
      }
    }
  }
});

test('painted boots use separate lanes and the supporting boot stays on the desktop', () => {
  for (const act of ['walk', 'run']) for (const dir of [-1, 1]) {
    const m = Motion.create(() => 0.52);
    const state = Companion.createPose();
    let x = 0, last, contacts = 0;
    const height = 300;
    for (let j = 0; j < 200; ++j) {
      const travel = dir * [1, 0, 1, 3, 1, 2][j % 6];
      x += travel;
      Motion.step(m, 1/60, { sprite: 'idle', act, shows: 1, at: [x, 0], height,
        walkTravel: Math.abs(travel), held: false, tilt: 0, mirrored: false });
      const p = Companion.step(state, m, 1/60, { dir, height, travel, held: false });
      const { feet } = WinterOutfit.layout(p);
      assert.ok(feet[1].x - feet[0].x > 65);
      feet.forEach((foot, i) => {
        if (foot.y !== 895 || last?.[i].y !== 895 || !travel) return;
        assert.ok(Math.abs(travel + (foot.x - last[i].x) * height / 957) < 1e-6);
        ++contacts;
      });
      last = feet;
    }
    assert.ok(contacts > 120);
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

test('the winter token reaches the mouth without covering the eyes, then keeps its bite mark', () => {
  for (const fps of [24, 60, 120]) {
    const tick = driver(fps, true);
    const frames = Array.from({ length: 2 * fps }, () => tick('eat', 'munch'));
    const bite = frames[fps];
    const { headY, headAngle, tilt, dy, toy } = bite;
    const top = 646 + dy + (toy.x - 397) * Math.sin(tilt) + (toy.y - 646) * Math.cos(tilt) - 61;
    const mouth = headY - 44 * Math.cos(headAngle);
    assert.ok(Math.abs(top - mouth) < 20 && top > headY - 68);
    assert.ok(bite.p.blink > 0.95 && bite.toy.size > 0.99);
    assert.equal(frames[Math.floor(0.9 * fps)].p.bitten, 0);
    assert.ok(frames.at(-1).toy.y > toy.y + 90 && frames.at(-1).p.bitten === 1);
    for (const { arms } of frames) for (const arm of arms) {
      assert.ok(Math.hypot(arm.wx - arm.ex, arm.wy - arm.ey) <= 76.001);
    }
    assert.equal(tick('idle').p.bitten, 1);
    assert.equal(tick('eat', 'munch').p.bitten, 0);
  }
});

test('winter sitting brings the boots forward and lowers the coat before gathering the whale', () => {
  const tick = driver(60, true);
  const standing = tick('idle');
  const frames = Array.from({ length: 90 }, () => tick('idle', 'sit'));
  const seated = frames.at(-1);
  assert.ok(frames[17].dy > standing.dy + 80 && frames[17].toy.size === 0);
  assert.ok(seated.dy - standing.dy > 100 && seated.dy - standing.dy < 120);
  assert.ok(seated.feet[0].angle > 0.2 && seated.feet[1].angle < -0.2);
  assert.ok(seated.toy.size > 0.99 && seated.toy.y < frames[34].toy.y - 65);
  for (let i = 0; i < 60; i++) tick('idle');
  const awake = tick('idle');
  assert.ok(Math.abs(awake.dy) < 3 && awake.toy.size === 0);
});
