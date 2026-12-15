// Foot contacts and action envelopes in the shared 908 × 1337 art space.
// A planted ankle stays fixed in desktop coordinates even if an IPC reply
// covers several pixels. Only a swinging foot can change its foothold.
'use strict';

const Stride = (() => {
  const H = 1337;
  const STEP = 96;
  // She walks in three-quarter view. Leave room for both shoes at the
  // narrow end of a side step, with a slightly wider stance mid-stride.
  const OUT = 37;
  const TAU = 2 * Math.PI;
  const clamp = x => Math.min(1, Math.max(0, x));
  const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const mix = (a, b, t) => a + (b - a) * t;
  const rest = () => ({ x: 0, up: 0, roll: 0 });
  const zero = () => ({ x: 0, v: 0 });

  // Closed-form critically damped spring. A new target inherits velocity.
  function follow(s, goal, rate, dt) {
    const d = s.x - goal;
    const v = s.v + rate * d;
    const decay = Math.exp(-rate * dt);
    s.x = goal + (d + v * dt) * decay;
    s.v = (s.v - rate * v * dt) * decay;
    return s.x;
  }

  function create() {
    return {
      legs: [rest(), rest()], step: null, landing: null, next: 0, direction: 0,
      gaze: zero(), chest: zero(), weight: zero(), bounce: zero(), drive: zero(),
      arm: zero(), reach: zero(), wave: zero(), hands: zero(), snack: zero(), bite: zero(),
      think: zero(), sign: zero(), carry: zero(), dance: zero(), lean: zero(),
      time: 0, jump: Infinity, lastShows: null,
    };
  }

  function plant(s, dx, run) {
    const dir = Math.sign(dx);
    let distance = Math.abs(dx);
    while (distance > 1e-7) {
      if (!s.step || s.direction !== dir) {
        const i = s.direction === dir ? s.next : dir > 0 ? 1 : 0;
        const support = s.legs[1 - i];
        const target = STEP / 2 + (i ? 1 : -1) * dir * OUT;
        const span = Math.max(STEP * 0.35, target + dir * support.x);
        s.step = { i, span, target, start: { ...s.legs[i] }, done: 0 };
        s.direction = dir;
        s.landing = null;
      }
      const step = s.step;
      const amount = Math.min(distance, step.span - step.done);
      const { i, span, start } = step;
      step.done += amount;
      distance -= amount;
      const u = clamp(step.done / span);
      const arc = Math.sin(Math.PI * u);
      const foot = s.legs[i];
      const support = s.legs[1 - i];
      support.x -= dir * amount;
      support.up *= 1 - ease(u);
      support.roll *= 1 - ease(u);
      // Ease the shoe in world space, then subtract the pelvis travel.
      foot.x = mix(start.x, dir * (span + step.target), ease(u)) - dir * step.done;
      foot.up = start.up * (1 - ease(u)) + (run ? 78 : 54) * arc ** 2;
      foot.roll = start.roll * (1 - ease(u)) + dir * 0.16 * Math.sin(TAU * u) * arc;
      if (u >= 1 - 1e-8) {
        s.next = 1 - i;
        s.step = null;
      }
    }
  }

  // Interruptible two-beat close. Put the airborne foot down before
  // picking up the other one. This also handles hover and lost focus.
  function settle(s, dt) {
    if (!s.direction && !s.landing) return;
    if (!s.landing) {
      const first = s.step?.i ?? (1 - s.next);
      s.landing = { first, age: 0, from: s.legs.map(f => ({ ...f })) };
      s.direction = 0;
      s.step = null;
    }
    const a = s.landing;
    a.age += dt;
    for (let i = 0; i < 2; ++i) {
      const p = a.from[i];
      const t = clamp((a.age - (i === a.first ? 0 : 0.14)) / 0.14);
      const remaining = 1 - ease(t);
      s.legs[i].x = p.x * remaining;
      s.legs[i].up = p.up * remaining + Math.min(15, Math.abs(p.x) * 0.4) * Math.sin(Math.PI * t) ** 2;
      s.legs[i].roll = p.roll * remaining;
    }
    if (a.age >= 0.28) {
      s.landing = null;
      s.legs = [rest(), rest()];
    }
  }

  // One continuous takeoff, a ballistic flight, then a damped recovery.
  // Cross-screen flight belongs to the window, never add a second arc.
  function leap(s, m, dt, held) {
    const jump = m.sprite === 'happy' && !m.act;
    const start = jump && s.lastShows !== m.shows;
    s.lastShows = m.shows;
    if (start && s.jump >= 0.84) s.jump = 0;
    // Cancel a pending takeoff when a double click becomes feeding.
    if (!jump && s.jump < 0.21) s.jump = Infinity;
    if (held) s.jump = Infinity;
    const t = s.jump;
    s.jump += dt;
    const air = clamp((t - 0.21) / 0.4);
    const height = 4 * air * (1 - air);
    const anticipation = ease(t / 0.14) * (1 - ease((t - 0.14) / 0.07));
    const landing = ease((t - 0.61) / 0.09) * (1 - ease((t - 0.70) / 0.20));
    return { rise: 148 * height, tuck: height, squash: 45 * anticipation + 51 * landing };
  }

  function step(s, m, dt, { dir, height, travel, held, crossing = null }) {
    s.time += dt;
    const run = m.act === 'run';
    const walking = m.act === 'walk' || run;
    if (travel) plant(s, travel * H / height, run);
    if (!walking && !travel) settle(s, dt);

    const [left, right] = s.legs;
    const swing = (right.up - left.up) / (run ? 78 : 54);
    const gait = walking ? (right.x - left.x - OUT * 2) / STEP : 0;
    const drive = follow(s.drive, walking ? 1 : 0, 17, dt);
    const turn = follow(s.gaze, dir, 16, dt);
    const chest = follow(s.chest, turn, 11, dt);
    const shift = follow(s.weight, -swing * 22, 28, dt);
    const bounce = follow(s.bounce, Math.abs(swing) * (run ? 27 : 15), 34, dt);
    const arm = follow(s.arm, gait * (run ? 1.28 : 1), 24, dt);
    const ahead = follow(s.lean, dir * drive * (run ? 0.085 : 0.048), 12, dt);
    const carry = follow(s.carry, held ? 1 : 0, 20, dt);
    const dance = follow(s.dance, m.act === 'dance' ? 1 : 0, 14, dt);
    const beat = Math.sin(TAU * s.time / 0.9) * dance;
    const reach = follow(s.reach, m.pose.reach, 24, dt);
    const wave = follow(s.wave, ['hello', 'happy'].includes(m.sprite) ? 1 : 0, 14, dt);
    const think = follow(s.think, m.sprite === 'think' ? 1 : 0, 13, dt);
    const sign = follow(s.sign, m.sprite === 'busy' ? 1 : 0, 14, dt);
    const snack = follow(s.snack, m.sprite === 'eat' ? 1 : 0, 13, dt);
    const bite = follow(s.bite, m.sprite === 'eat' && m.spriteT > 0.32 && m.spriteT < 1.65 ? 1 : 0, 16, dt);
    const chew = bite * (0.5 - 0.5 * Math.cos(TAU * (m.spriteT - 0.32) / 0.56));
    const hands = follow(s.hands, (m.sprite === 'aha' || held) ? 1 : 0, 16, dt);
    const jump = leap(s, m, dt, held);
    if (crossing != null) {
      jump.tuck = Math.sin(Math.PI * clamp(crossing)) ** 2;
      jump.squash += 26 * Math.sin(Math.PI * clamp((crossing - 0.78) / 0.22)) ** 2;
    }
    const drop = m.dropT < 0.32 ? 48 * Math.sin(Math.PI * (m.dropT / 0.32) ** 0.65) ** 2 : 0;
    const tap = m.act === 'tap' ? Math.sin(Math.PI * m.actT / 0.5) ** 2 : 0;
    const hips = [shift + beat * 24, jump.squash + drop - bounce + tap * 14 - 12 * beat ** 2];
    const legs = s.legs.map((f, i) => {
      const kick = Math.sin(m.kick + i * Math.PI);
      return {
        x: f.x + (i ? 1 : -1) * jump.tuck * 16 + carry * 26 * kick,
        up: f.up + (i ? 48 : 66) * jump.tuck + carry * (28 + 24 * kick),
        roll: f.roll + (i ? 0.15 : -0.2) * jump.tuck + carry * 0.12 * kick,
      };
    });
    return {
      legs, hips, arm, turn, chest, wave, think, sign, snack, chew, bite, reach, hands, beat,
      lean: ahead + 0.042 * beat + dir * tap * 0.12 + 0.007 * Math.sin(m.t * 1.4),
      head: m.pose.head + 0.075 * turn + 0.04 * chew, rise: jump.rise, tuck: jump.tuck,
      active: !!s.landing || s.jump < 0.95 || Math.abs(s.gaze.x - dir) > 0.002,
    };
  }

  return { create, step, plant, settle, STEP };
})();
