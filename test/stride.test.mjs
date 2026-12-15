// Deterministic production motion + skeleton regression tests. No DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = ['motion', 'stride', 'character']
  .map(file => fs.readFileSync(new URL('../app/' + file + '.js', import.meta.url), 'utf8'))
  .join('\n');
const { Motion, Stride, Character } = vm.runInNewContext(src + '\n;({ Motion, Stride, Character })');

function rig(fps = 60, height = 300) {
  const s = Stride.create();
  const m = Motion.create(() => 0.5);
  const dt = 1 / fps;
  const at = [0, 0];
  return ({ sprite = 'idle', act = '', dir = -1, travel = 0, held = false, shows = 0, crossing = null } = {}) => {
    at[0] += travel;
    Motion.step(m, dt, { at, height, sprite, act, shows, walkTravel: Math.abs(travel), mirrored: false, held });
    return Stride.step(s, m, dt, { height, travel, dir, held, crossing });
  };
}

test('leaving idle in either direction never moves a shoe until the window moves', () => {
  for (const height of [240, 300, 380, 480]) {
    for (const dir of [-1, 1]) {
      const render = rig(60, height);
      render();
      for (let i = 0; i < 12; ++i) {
        const p = render({ act: 'walk', dir });
        for (const f of p.legs) assert.ok(f.x === 0 && f.up === 0 && f.roll === 0);
      }
    }
  }
});

test('one shoe is planted in desktop space with irregular IPC steps, both ways', () => {
  for (const dir of [-1, 1]) {
    for (const h of [240, 300, 380, 480]) {
      const render = rig(60, h);
      let previous = render();
      let contacts = 0;
      for (let i = 0; i < 240; ++i) {
        const travel = dir * [0, 1, 1, 2, 0, 3][i % 6];
        const pose = render({ act: 'walk', travel, dir });
        const planted = pose.legs.findIndex(f => f.up < 1e-6);
        assert.ok(planted !== -1);
        if (previous.legs[planted].up < 1e-6) {
          const slip = (pose.legs[planted].x - previous.legs[planted].x) * h / 1337 + travel;
          assert.ok(Math.abs(slip) < 1e-6, 'planted ankle slipped ' + slip);
          ++contacts;
        }
        // Resting ankle coordinates in character.js are 367 and 495.
        assert.ok(128 + pose.legs[1].x - pose.legs[0].x > 96, 'ankles converged');
        previous = pose;
      }
      assert.ok(contacts > 210);
    }
  }
});

test('same distance yields the same footholds independent of IPC batching', () => {
  for (const sign of [-1, 1]) {
    const a = Stride.create(), b = Stride.create();
    for (let i = 0; i < 151; ++i) Stride.plant(a, 2 * sign, true);
    Stride.plant(b, 302 * sign, true);
    for (let i = 0; i < 2; ++i) {
      for (const k of ['x', 'up', 'roll']) assert.ok(Math.abs(a.legs[i][k] - b.legs[i][k]) < 1e-6);
    }
  }
});

test('hover, normal arrival and turning close the stride at any phase', () => {
  for (const fps of [30, 60, 120]) {
    for (const interruption of ['', 'walk-stop']) {
      for (const distance of [1, 6, 12, 19, 26, 32, 38, 44, 51]) {
        const render = rig(fps);
        let last;
        for (let i = 0; i < distance; ++i) last = render({ act: 'run', travel: -1 });
        for (let tick = 0; tick < Math.ceil(fps * 0.31); ++tick) {
          const pose = render({ act: interruption });
          for (let j = 0; j < 2; ++j) {
            const f = pose.legs[j], before = last.legs[j];
            assert.ok(Math.hypot(f.x - before.x, f.up - before.up) * 300 / 1337 < 300 / fps);
          }
          last = pose;
        }
        assert.ok(last.legs.every(f => f.x === 0 && f.up === 0 && f.roll === 0));
        const turn = render({ dir: 1 });
        assert.ok(Math.abs(turn.turn - last.turn) < 0.25);
      }
    }
  }
});

test('the loading crouch and landing surround one ballistic flight; crossing adds no height', () => {
  const render = rig();
  const seq = Array.from({ length: 66 }, () => render({ sprite: 'happy', shows: 1 }));
  assert.ok(seq[8].hips[1] > 40 && seq[8].rise === 0);
  assert.ok(seq[24].rise > 145 && seq[24].legs.every(f => f.up > 40));
  assert.ok(seq[42].rise === 0 && seq[42].hips[1] > 45);
  assert.equal(seq.at(-1).hips[1], 0);
  const cross = rig();
  for (let i = 0; i <= 27; ++i) {
    const p = cross({ act: 'hop', crossing: i / 27 });
    assert.equal(p.rise, 0);
    if (i === 13) assert.ok(p.tuck > 0.98);
  }
});

test('interrupting with feed or drag keeps joint transforms finite and returns to rest', () => {
  const render = rig();
  for (const sprite of ['hello', 'happy', 'eat', 'think', 'busy', 'aha', 'idle']) {
    for (let i = 0; i < 12; ++i) {
      const p = render({ sprite, shows: sprite, held: sprite === 'aha' });
      assert.ok(!JSON.stringify(p).includes('null'));
      if (sprite === 'eat') assert.equal(p.rise, 0);
      for (const side of [-1, 1]) {
        assert.ok(Character.knee([443, 780], [465, 1120], side, p.turn).every(Number.isFinite));
      }
    }
  }
  let last;
  for (let i = 0; i < 100; ++i) last = render();
  assert.ok(last.snack < 0.001 && last.wave < 0.001 && last.hands < 0.001);
});
