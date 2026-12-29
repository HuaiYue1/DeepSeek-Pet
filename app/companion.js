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
      lastStep: -Infinity, running: false, tired: false, bitten: 0,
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
        // Separate foot lanes: a front-facing character can take short
        // side steps without the two boots trading places every stride.
        const half = run ? 17 : 13.5;
        const offset = (i ? 1 : -1) * 20;
        const span = Math.max(8, half + dir * (s.feet[1 - i].x + offset));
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
      foot.up = (1 - a) * step.from.up + (run ? 30 : 18) * arc ** 2 * (1.22 - 0.44 * u);
      foot.roll = (1 - a) * step.from.roll + dir * arc * (0.13 + (run ? 0.54 : 0.30) * cos(PI * u));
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

  // Hand-drawn timing. Ease through unequal arcs, with a smaller second
  // wave and a short outward settle before lowering the arm.
  const beats = [[0.21, 0], [0.50, 1], [0.88, -0.97], [1.19, 0.72],
    [1.46, -0.62], [1.72, 0.28], [2.08, 0]];
  function greetingArc(t) {
    for (let n = 1; n < beats.length; ++n) {
      const [t1, b] = beats[n];
      if (t > t1) continue;
      const [t0, a] = beats[n - 1];
      return mix(a, b, ease((t - t0) / (t1 - t0)));
    }
    return 0;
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
    const { dir, height, travel = 0, held, crossing, pointer, falling, landed = Infinity, untilFloor = Infinity } = input;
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
    if (travel) {
      advance(s, travel * 400 / height, run);
      s.lastStep = t;
      s.running = run;
    } else if (!walking) close(s, dt);
    // Both feet stay in desktop coordinates. Transfer weight to the stance
    // leg early, then lift the entire rig briefly at the end of a run step.
    const phase = s.support ? s.support.done / s.support.span : 0;
    const support = s.swing ? -1 : 1;
    const rock = follow('rock', walking && s.support ? support * sin(PI * (phase + 0.22)) : 0, run ? 36 : 26);
    const pushOff = run && s.support ? sin(PI * clamp((phase - 0.62) / 0.38)) ** 2 : 0;
    // If movement stalls mid-stride, never hang in the air waiting for IPC.
    const runLift = 5.6 * pushOff * (1 - ease((t - s.lastStep - 0.04) / 0.07));
    const dirWeight = follow('stride', walking ? 1 : 0, 17);
    const sit = follow('sit', perching ? 1 : 0, perching ? 9 : 14);
    const dip = 4 * sit * (1 - sit);
    const sleep = follow('sleep', +asleep, 6);
    const pet = follow('pet', input.pat ? 1 : 0, 15);
    // Reserve the left hand for a short eye rub only when resting after
    // walking. A direct sit or a nap still gathers the whale immediately.
    if (act !== 'sit' || actT === 0) s.tired = act === 'sit' && t - s.lastStep < 0.85;
    const releaseRate = key === 'eat' ? 5 : 9;
    const rub = follow('rub', s.tired ? pulse(actT, 0.07, 0.51, 0.72, 1.16) : 0, s.tired ? 22 : releaseRate);
    const gathering = asleep || (perching && actT > (s.tired ? 1.16 : 0.3));
    const hug = follow('hug', +gathering, perching ? 7.5 : 8.2);
    const cuddle = perching && !asleep ? pulse(actT % 7.8, 3.2, 3.7, 4.3, 4.9) : 0;
    const carry = follow('carry', +!!held, 20);
    const fall = follow('fall', +!!falling, 25);
    const free = key === 'idle' && !act && !held && !falling && !input.pat;
    const tidy = follow('tidy', free ? pulse(landed, 0.25, 0.69, 0.82, 1.26) : 0, free ? 23 : releaseRate);
    // Load the weight, reach out and recover. On interruption the same
    // filters carry each part's velocity into the next action.
    const waving = key === 'hello' && !held && !falling;
    const greet = (a, b, c, d) => waving ? pulse(age, a, b, c, d) : 0;
    const prep = follow('prep', greet(0, 0.10, 0.12, 0.28), 32);
    const hello = follow('wave', greet(0.11, 0.44, 1.82, 2.30), waving ? 28 : 7);
    const open = follow('open', greet(0.19, 0.44, 1.78, 2.12), waving ? 23 : 13);
    const sweep = follow('sweep', waving ? greetingArc(age) : 0, waving ? 32 : 13);
    const wrist = follow('wrist', sweep, 23);
    const balance = follow('balance', hello - 0.54 * prep + 0.40 * sweep, 14);
    const lag = follow('lag', balance, 13);
    const bounce = follow('bounce', 11 * prep - 11 * greet(0.17, 0.40, 0.43, 0.74)
      - 6 * greet(0.83, 1.09, 1.15, 1.44) + 6 * greet(1.94, 2.21, 2.24, 2.46), 25);
    const smileEyes = follow('greetEyes', greet(0.67, 0.76, 0.96, 1.08), 45);
    const grip = follow('grip', ease((hug - 0.38) / 0.59), 14);
    const eat = follow('eat', +(key === 'eat' && age < 2.64), 10);
    const bite = follow('bite', key === 'eat' ? pulse(age, 0.33, 0.94, 1.04, 1.60) : 0, key === 'eat' ? 32 : 16);
    const taste = key === 'eat' ? pulse(age, 0.70, 0.94, 1.04, 1.31) : 0;
    if (key === 'eat') s.bitten = ease((age - 0.98) / 0.16);
    else if (eat < 0.01) s.bitten = 0;
    const chew = (1 - cos((age - 0.96) * 15)) * 0.5 * pulse(age, 0.89, 1.08, 2, 2.4) * eat;
    const think = follow('think', +(key === 'think'));
    const busy = follow('busy', +(key === 'busy'));
    const joy = follow('joy', +smile, 16);
    const snuggle = act === 'sit' ? pulse(actT - (s.tired ? 0.8 : 0), 0.70, 0.88, 1.10, 1.32) : 0;
    const blink = Math.max(pose.blink, smileEyes, pet, sleep, joy * 0.99, taste, rub, snuggle);
    const dance = follow('dance', +(act === 'dance'));
    const beat = sin(7.3 * t) * dance;
    const stretch = follow('stretch', Math.max(pose.reach, 0));
    const tap = act === 'tap' ? sin(PI * actT / 0.5) ** 2 : 0;
    const a = clamp((u - 0.2) / 0.47);
    const flight = 4 * a * (1 - a);
    const jumpTuck = Math.max(flight, crossing != null ? sin(PI * crossing) : 0);
    const tuck = Math.max(jumpTuck, fall);
    // Reach with the boots in the last 140 ms. The arms can trail the
    // landing, but neither carry nor fall may keep a foot off the floor.
    const folded = falling ? ease((untilFloor - 0.016) / 0.124) : 0;
    const legLift = Math.max(jumpTuck, fall * folded);
    const kicking = carry * (falling ? folded : landed < 0.25 ? 0 : 1);
    const landAge = falling ? Infinity : Math.min(landed, m.dropT);
    const squat = 19 * pulse(u, 0, 0.13, 0.14, 0.2) + 22 * pulse(u, 0.67, 0.76, 0.77, 0.98)
      + 24 * pulse(landAge, 0, 0.081, 0.09, 0.37) + tap * 12
      + 13 * pulse(landed, 0, 0.075, 0.09, 0.20) - 7 * pulse(landed, 0.15, 0.23, 0.26, 0.40);
    const leading = walking || input.turning;
    const pointing = pointer && !leading && !held && !falling && !perching && key !== 'eat';
    const px = pointing ? clamp(pointer[0], -1, 1) : 0;
    const py = pointing ? clamp(pointer[1], -1, 1) : 0;
    const glanceX = follow('eyes', leading ? dir : px, 36);
    const glanceY = follow('up', clamp(py + 1.6 * (eat + dip + cuddle) - tidy, -1, 1.6), 32);
    const look = follow('look', px, 12);
    const focus = follow('focus', py, 10);
    const headTurn = follow('yaw', leading ? dir * 1.14 : act === 'hop' ? dir * 0.8
      : pointing ? 0.55 * px : dir * (key === 'idle' ? 0.13 : 0.045), 17);
    const turn = follow('body', leading ? dir * 1.26 : headTurn * 0.52, 13);
    const [l, r] = s.feet;
    // Keep the last step's scale while gathering the feet at a stop.
    const bob = follow('bob', (r.up + l.up) * (s.running ? 5 / 38 : 18 / 23), s.running ? 50 : 36);
    const swing = follow('swing', clamp((r.x - l.x - 40) / (run ? 34 : 27), -1, 1) * dirWeight, 29);
    const weight = follow('weight', (l.up - r.up) / (run ? 30 : 18), 28);
    const lean = follow('lean', walking ? dir * (run ? 0.164 : 0.07) : 0, 12);
    const waistX = 7 * rock + 2 * weight - 6 * balance + beat * 13 + 2.2 * sin(1.45 * t) + 0.12 * (l.up - r.up) + busy * 3 * sin(34 * t);
    const waistY = 68 * sit + bounce + squat - bob + 4 * sin(t * 12) * pet + 4 * pet
      - pose.breath * 1.6 - 6 * stretch + 2 * chew - 6 * beat ** 2;
    const tilt = -0.055 * balance + 1.22 * lean + 0.062 * rock - 0.11 * beat - 0.07 * look - 0.03 * sin(t * 1.8) + tap * 0.16 * dir;
    const headTilt = pose.head - 0.08 * look - 0.14 * pet + 0.17 * sleep - 0.135 * lag + 0.045 * sweep
      + 0.09 * think + 0.025 * sin(t * 1.66) + lean * 0.36;
    const headX = waistX - 64 * tilt + 130 * lean + 4 * rock + 7 * turn - 5 * lag + 5 * look + 3 * sin(1.5 * t);
    const headY = waistY + 9 * eat + 6 * taste + 9 * dip + 9 * cuddle + 8 * sleep + 5 * focus + 2 * chew
      + 2 * pet + 3 * grip + 4 * (balance - lag) - 3 * stretch - 1.2 * pose.breath;
    const wind = follow('wind', -dirWeight * dir * (run ? 36 : 21) - 13 * turn, 10);
    const hair = wind + 52 * (balance - lag) + pose.hair[0] * 0.38 + sin(2.4 * t) * 5;
    const hem = 7 * (balance - lag) + 0.36 * pose.skirt[0] - 12 * lean + 4 * swing + beat * 5;
    const tail = follow('tail', 1.18 - 2.4 * ease((turn - 0.26) / 0.91), 11);
    // Follow-through from the neck to the locks, then to the hat ties.
    const nod = follow('nod', 0.62 * headTilt - 0.018 * weight + 0.017 * rock + 0.018 * turn - 0.06 * rub + 0.045 * tidy, 20);
    const locks = follow('locks', nod + hair * 0.0015 - 0.065 * swing, 12);
    const ties = follow('ties', locks + 0.09 * swing - 0.12 * (balance - lag), 10);
    // The ends of the hair lag behind the head on takeoff and touchdown.
    const lift = 58 * flight - squat;
    const hairLag = lift - follow('hairLift', lift, 19);
    const feet = s.feet.map((f, i) => {
      const side = i ? 1 : -1;
      const kick = side * sin(m.kick);
      return {
        x: mix(f.x + side * (8 * legLift + 7 * beat ** 2) + kicking * (kick * 18 + side * 5), side * 37, sit),
        y: 376 - f.up * (s.running ? 1 : 1.2) - legLift * (i ? 22 : 37) - kicking * (19 + 12 * kick) - sit * 2,
        roll: f.roll + side * (0.21 * sit + 0.28 * legLift) + kicking * kick * 0.23,
      };
    });
    return {
      t, key, age, turn, headTurn, headTilt, waistX, waistY, tilt, headX, headY, feet, hair, hem, tail, swing, weight, nod, locks, ties,
      sit, sleep, hug, carry, fall, beat, hello, prep, open, sweep, wrist, balance, lag, smileEyes, grip, eat, think, chew, bite, busy, pet, stretch, tap, joy,
      rise: 58 * flight + runLift, tuck, look, focus, glanceX, glanceY, blink, wind, dirWeight, pose, run,
      rock, dip, cuddle, tidy, rub, taste, bitten: s.bitten, hairLag,
      active: (waving && age < 2.65) || !!s.close || s.jump < 1 || pointing || leading || falling || landed < 1.3
        || tidy > 0.001 || rub > 0.001 || (act === 'sit' && actT < (s.tired ? 2.4 : 1.6))
        || ['sit', 'sleep', 'pat', 'pet', 'turn', 'yaw', 'reach', 'hug', 'nod', 'locks', 'ties', 'wave', 'prep', 'open', 'sweep', 'wrist', 'balance', 'lag', 'bounce', 'greetEyes', 'grip', 'eyes', 'look', 'busy', 'eat', 'bite', 'joy', 'carry'].some(k => absSpeed(s.joints[k]) > 0.12),
    };
  }

  return { createPose, step, advance, close };
})();
