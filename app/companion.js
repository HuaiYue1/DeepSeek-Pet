// The small desktop character. Coordinates in portrait units (height 400).
// Positive yaw looks right. Feet are relative to the window, not the waist.
'use strict';

const Companion = (() => {
  const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
  const mix = (a, b, f) => a + (b - a) * f;
  const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const pulse = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)));
  const { sin, cos, PI } = Math;
  const rest = side => ({ x: side * 20, up: 0, roll: 0 });
  function createPose() {
    return {
      joints: {}, feet: [rest(-1), rest(1)], support: null, close: null,
      swing: 0, direction: 0, time: 0, jump: Infinity, serial: -1,
    };
  }

  // Travel is the actual displacement acknowledged by the desktop. A contact
  // stays put even when several pixels arrive in the same compositor frame.
  function advance(s, travel, run) {
    const dir = Math.sign(travel);
    let left = Math.abs(travel);
    while (left > 1e-7) {
      if (s.direction !== dir || !s.support) {
        if (s.direction !== dir) s.swing = dir > 0 ? 1 : 0;
        s.direction = dir;
        s.close = null;
        const i = s.swing;
        const half = run ? 44 : 33;
        const offset = (i ? 1 : -1) * 7;
        const span = Math.max(16, half + dir * (s.feet[1 - i].x + offset));
        s.support = { from: { ...s.feet[i] }, span, done: 0, target: dir * half + offset };
      }
      const foot = s.feet[s.swing], other = s.feet[1 - s.swing];
      const step = s.support;
      const part = Math.min(left, step.span - step.done);
      step.done += part;
      left -= part;
      const u = step.done / step.span;
      const a = ease(u), arc = sin(PI * u);
      other.x -= dir * part;
      other.up *= 1 - a;
      other.roll *= 1 - a;
      foot.x = mix(step.from.x, step.target + dir * step.span, a) - dir * step.done;
      foot.up = (1 - a) * step.from.up + (run ? 38 : 23) * arc ** 2 * (1.22 - 0.44 * u);
      foot.roll = (1 - a) * step.from.roll + dir * arc * (0.17 + (run ? 0.84 : 0.46) * cos(PI * u));
      if (u > 1 - 1e-8) {
        s.support = null;
        s.swing = 1 - s.swing;
      }
    }
  }

  function close(s, dt) {
    if (s.direction && !s.close) {
      s.close = { age: 0, first: s.support ? s.swing : 1 - s.swing, from: s.feet.map(f => ({ ...f })) };
      s.direction = 0;
      s.support = null;
    }
    if (!s.close) return;
    const c = s.close;
    c.age += dt;
    s.feet.forEach((f, i) => {
      const u = clamp((c.age - (i === c.first ? 0 : 0.14)) / 0.17);
      const dest = rest(i ? 1 : -1);
      f.x = mix(c.from[i].x, dest.x, ease(u));
      f.up = c.from[i].up * (1 - ease(u)) + Math.min(9, Math.abs(dest.x - c.from[i].x) * 0.25) * sin(PI * u) ** 2;
      f.roll = c.from[i].roll * (1 - ease(u));
    });
    if (c.age >= 0.31) s.close = null;
  }

  const absSpeed = j => Math.abs(j?.v || 0);
  function step(s, m, dt, input) {
    // A critically damped response for each joint. Keep the velocity on
    // interruption, including when a hand reaches for a moving pointer.
    function follow(key, goal, rate = 14) {
      const j = s.joints[key] ??= { x: key === 'tail' ? 1.18 : 0, v: 0 };
      const d = j.x - goal;
      const b = j.v + rate * d;
      const f = Math.exp(-dt * rate);
      j.x = goal + (d + b * dt) * f;
      j.v = (j.v - rate * b * dt) * f;
      return j.x;
    }
    const { dir, height, travel = 0, held, crossing, pointer, falling, landed } = input;
    const { sprite: key, spriteT: age, act, actT, pose } = m;
    const t = s.time += dt;
    const run = act === 'run';
    const walking = run || act === 'walk';
    const asleep = key === 'sleep';
    const perching = act === 'sit' || asleep;
    const smile = key === 'happy';
    const hop = smile && act !== 'dance' && !input.pat;
    if (m.shows !== s.serial) {
      s.serial = m.shows;
      if (hop && s.jump >= 0.85) s.jump = 0;
    }
    if (held || (s.jump < 0.2 && !hop)) s.jump = Infinity;
    const u = s.jump;
    s.jump += dt;
    if (travel) advance(s, travel * 400 / height, run);
    else if (!walking) close(s, dt);
    const dirWeight = follow('stride', walking ? 1 : 0, 17);
    const sit = follow('sit', perching ? 1 : 0, perching ? 9 : 14);
    const sleep = follow('sleep', +asleep, 6);
    const pet = follow('pet', input.pat ? 1 : 0, 15);
    const hug = follow('hug', perching && (asleep || actT > 0.3) ? 1 : 0, 10);
    const carry = follow('carry', +!!held, 20);
    const fall = follow('fall', +!!falling, 25);
    // Raise the elbow first. Turn the palm out as it clears the sleeve,
    // then wave twice and settle. An interrupted gesture retains velocity.
    const waving = key === 'hello' && !held && !falling;
    const hello = follow('wave', +(waving && age < 2.12), waving ? 14 : 11);
    const open = follow('open', +(waving && age > 0.10 && age < 2.07), 16);
    const cycle = (age - 0.34) / 0.79;
    const arc = pulse(age, 0.24, 0.51, 1.69, 2.1) * sin(2 * PI * cycle);
    const sweep = follow('sweep', waving ? arc : 0, waving ? 32 : 12);
    const wrist = follow('wrist', sweep, 19);
    const grip = follow('grip', hug > 0.56 ? 1 : 0, 14);
    const eat = follow('eat', +(key === 'eat' && age < 2.64), 13);
    const bite = follow('bite', key === 'eat' ? pulse(age, 0.30, 0.90, 1.71, 2.28) : 0, key === 'eat' ? 32 : 16);
    const chew = (1 - cos((age - 0.96) * 15)) * 0.5 * pulse(age, 0.89, 1.08, 2, 2.4) * eat;
    const think = follow('think', +(key === 'think'));
    const busy = follow('busy', +(key === 'busy'));
    const joy = follow('joy', +smile, 16);
    const blink = Math.max(pose.blink, pet, sleep, joy * 0.99);
    const dance = follow('dance', +(act === 'dance'));
    const beat = sin(7.3 * t) * dance;
    const stretch = follow('stretch', Math.max(pose.reach, 0));
    const tap = act === 'tap' ? sin(PI * actT / 0.5) ** 2 : 0;
    const a = clamp((u - 0.2) / 0.47);
    const flight = 4 * a * (1 - a);
    const tuck = Math.max(flight, crossing != null ? sin(PI * crossing) : 0, fall);
    const landAge = falling ? Infinity : Math.min(landed ?? Infinity, m.dropT);
    const squat = 19 * pulse(u, 0, 0.13, 0.14, 0.2) + 22 * pulse(u, 0.67, 0.76, 0.77, 0.98)
      + 24 * pulse(landAge, 0, 0.081, 0.09, 0.37) + tap * 12;
    const pointing = pointer && !walking && !held && !falling && !asleep && !perching;
    const px = pointing ? clamp(pointer[0], -1, 1) : 0;
    const py = pointing ? clamp(pointer[1], -1, 1) : 0;
    const glanceX = follow('eyes', px, 36);
    const glanceY = follow('up', py, 32);
    const look = follow('look', px, 12);
    const focus = follow('focus', py, 10);
    const headTurn = follow('yaw', walking ? dir * 1.14 : act === 'hop' ? dir * 0.8
      : pointing ? 0.55 * px : dir * (key === 'idle' ? 0.13 : 0.045), 17);
    const turn = follow('body', walking ? dir * 1.26 : headTurn * 0.52, 13);
    const [l, r] = s.feet;
    const stepHeight = (r.up + l.up) / (run ? 38 : 23);
    const airborne = follow('bob', stepHeight, run ? 50 : 36);
    const swing = follow('swing', clamp((r.x - l.x - 14) / 68, -1, 1) * dirWeight, 29);
    const lean = follow('lean', walking ? dir * (run ? 0.164 : 0.07) : 0, 12);
    const waistX = beat * 13 + 2.2 * sin(1.45 * t) + 0.12 * (l.up - r.up) + busy * 3 * sin(34 * t);
    const waistY = 68 * sit + squat - (run ? 12 : 6) * airborne + 4 * sin(t * 12) * pet + 4 * pet
      - pose.breath * 1.6 - 6 * stretch + 2 * chew - 6 * beat ** 2;
    const tilt = -lean - 0.11 * beat - 0.07 * look - 0.03 * sin(t * 1.8) + tap * 0.16 * dir;
    const headTilt = pose.head - 0.08 * look - 0.14 * pet + 0.17 * sleep - 0.08 * hello
      + 0.09 * think + 0.025 * sin(t * 1.66) + lean * 0.36;
    const headX = waistX - 64 * tilt + 5 * look + 3 * sin(1.5 * t);
    const headY = waistY + 8 * sleep + 5 * focus + 2 * chew + 2 * pet - 3 * stretch - 1.2 * pose.breath;
    const wind = follow('wind', -dirWeight * dir * (run ? 36 : 21) - 13 * turn, 10);
    const hair = wind + pose.hair[0] * 0.38 + sin(2.4 * t) * 5;
    const hem = 0.36 * pose.skirt[0] - 12 * lean + 4 * swing + beat * 5;
    const tail = follow('tail', 1.18 - 2.4 * ease((turn - 0.26) / 0.91), 11);
    const feet = s.feet.map((f, i) => {
      const side = i ? 1 : -1;
      const kick = side * sin(m.kick);
      return {
        x: mix(f.x + side * (8 * tuck + 7 * beat ** 2) + carry * (kick * 18 + side * 5), side * 36, sit),
        y: 376 - f.up - tuck * (i ? 22 : 37) - carry * (19 + 12 * kick) - sit * 2,
        roll: f.roll + side * (0.21 * sit + 0.28 * tuck) + carry * kick * 0.23,
      };
    });
    return {
      t, key, age, turn, headTurn, headTilt, waistX, waistY, tilt, headX, headY, feet, hair, hem, tail, swing,
      sit, sleep, hug, carry, fall, beat, hello, open, sweep, wrist, grip, eat, think, chew, bite, busy, pet, stretch, tap, joy,
      rise: 58 * flight, tuck, look, focus, glanceX, glanceY, blink, wind, dirWeight, pose, run,
      active: !!s.close || s.jump < 1 || pointing || walking || falling || landed < 0.5
        || ['sit', 'sleep', 'pat', 'pet', 'turn', 'yaw', 'reach', 'hug', 'wave', 'open', 'sweep', 'wrist', 'grip', 'eyes', 'look', 'busy', 'eat', 'bite', 'joy', 'carry'].some(k => absSpeed(s.joints[k]) > 0.12),
    };
  }

  return { createPose, step, advance, close };
})();
