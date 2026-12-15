// The same joint hierarchy draws every activity. All measurements below
// use the illustration's 908 × 1337 coordinates. No full-body frame swaps.
'use strict';

const Character = (() => {
  const W = 908, H = 1337;
  const clamp = x => Math.min(1, Math.max(0, x));
  const mix = (a, b, u) => a + (b - a) * u;
  const pair = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
  const angle = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  const length = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);

  // The hip and the planted ankle constrain the two leg bones. Bend the
  // knee slightly outward on each side and forward in the direction of travel.
  function knee(hip, ankle, side, turn) {
    const d = length(hip, ankle);
    const along = (d * d + 206 ** 2 - 170 ** 2) / (2 * Math.max(1, d));
    const flex = Math.sqrt(Math.max(0, 206 ** 2 - along ** 2));
    const mid = pair(hip, ankle, along / Math.max(d, 1));
    return [mid[0] + flex * (side * 0.085 + 0.26 * turn), mid[1]];
  }

  function create(canvas, images) {
    const parts = Layers.build(images);
    const ctx = canvas.getContext('2d');
    const s = Stride.create();
    const hits = [];
    const expressions = {};
    let sx, sy;

    function joint(x, y, a, fn, dx = 0, dy = 0, scaleX = 1, scaleY = 1) {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.rotate(a);
      ctx.scale(scaleX, scaleY);
      ctx.translate(-x, -y);
      fn();
      ctx.restore();
    }

    function draw(name, opacity = 1) {
      const part = parts[name];
      if (!part || opacity < 0.01) return;
      ctx.globalAlpha = clamp(opacity);
      ctx.drawImage(part.canvas, part.x, part.y);
      ctx.globalAlpha = 1;
      if (opacity > 0.15) hits.push([part, ctx.getTransform().inverse(), opacity]);
    }

    function bone(name, from, to, a, b) {
      const r = angle(from, to);
      const stretch = length(a, b) / length(from, to);
      ctx.save();
      ctx.translate(...a);
      ctx.rotate(angle(a, b));
      ctx.scale(stretch, 1);
      ctx.rotate(-r);
      ctx.translate(-from[0], -from[1]);
      draw(name);
      ctx.restore();
    }

    // The matrices are recorded during painting, including the padding,
    // rotation, and pose of each hand. No GPU readback on mousemove.
    function hit(u, v) {
      const x = sx * (u + 0.24), y = sy * (v + 0.18);
      for (let i = hits.length - 1; i >= 0; --i) {
        const [p, t, opacity] = hits[i];
        const px = Math.floor(t.a * x + t.c * y + t.e) - p.x;
        const py = Math.floor(t.b * x + t.d * y + t.f) - p.y;
        if (px >= 0 && py >= 0 && px < p.w && py < p.h && p.alpha[py * p.w + px] * opacity > 40) return true;
      }
      return false;
    }

    function leg(i, p) {
      const side = i ? 1 : -1;
      const tag = i ? 'R' : 'L';
      const foot = p.legs[i];
      const base = i ? [495, 1140] : [367, 1120];
      const ankle = [base[0] + foot.x, base[1] - foot.up];
      const hip = [443 + 52 * side + p.hips[0], 782 + p.hips[1]];
      const bend = knee(hip, ankle, side, p.turn);
      const axis = i ? 497 : 391;
      bone('thigh' + tag, [axis, 790], [axis, 973], hip, bend);
      bone('shin' + tag, i ? [497, 988] : [393, 972], base, bend, ankle);
      joint(...base, foot.roll, () => draw('shoe' + tag), foot.x, -foot.up);
    }

    // Lower the lashes on two independently placed lids. All points are
    // local to the head, so blinking follows its turn even on a jump.
    function blink(amount) {
      if (amount < 0.02) return;
      for (const [x, y, tilt] of [[381, 279, -0.22], [481, 251, -0.21]]) {
        joint(x, y, tilt, () => {
          const bottom = y - 28 + 54 * amount;
          ctx.beginPath();
          ctx.moveTo(x - 33, y - 6);
          ctx.quadraticCurveTo(x, y - 50, x + 35, y - 6);
          ctx.lineTo(x + 32, bottom - 3);
          ctx.quadraticCurveTo(x, bottom + 18, x - 30, bottom + 1);
          ctx.closePath();
          ctx.fillStyle = '#ffdfd3';
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(x - 30, bottom - 2);
          ctx.quadraticCurveTo(x, bottom + 13, x + 32, bottom - 8);
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#542d39';
          ctx.stroke();
        });
      }
    }

    function face(m, p, dt) {
      draw('head');
      joint(394, 58, m.pose.ahoge, () => draw('lock'));
      expressions[m.sprite] ??= 0;
      for (const key of Object.keys(expressions)) {
        const a = expressions[key] = clamp(expressions[key] + (key === m.sprite ? 1 : -1) * dt / 0.11);
        if (key !== 'idle') draw('face-' + key, a);
      }
      if (['idle', 'hello', 'aha', 'think', 'eat'].includes(m.sprite)) blink(m.pose.blink);
      joint(270, 245, -0.035 * Math.sin(m.t * 3), () => draw('thought', p.think), 0, -12 * p.think);
    }

    function arm(i, p, m, prop) {
      const tag = i ? 'R' : 'L';
      const side = i ? 1 : -1;
      const shoulder = i ? [551, 432] : [361, 432];
      const base = i ? [566, 508] : [355, 508];
      const wrist = i ? [661, 686] : [255, 686];
      const raised = i ? p.wave : 0;
      const point = i ? 0 : p.think;
      const swing = -side * p.arm;
      const out = p.hands * 0.28 + p.tuck * 0.3 + p.reach * 0.57 + 0.11 * p.beat;
      let elbow = [base[0] + 19 * swing + side * 44 * out, base[1] - 13 * out];
      const swingAngle = 0.16 * swing + side * out;
      const a = angle(base, wrist) - swingAngle;
      let hand = [elbow[0] + 201 * Math.cos(a), elbow[1] + 201 * Math.sin(a)];
      if (i) {
        // Fold at the elbow in an arc. The palm lags behind the forearm.
        elbow = pair(elbow, [598, 544], raised);
        const theta = mix(a, -1.25 + m.pose.wave * 0.72, raised);
        const reach = mix(201, 106, raised);
        hand = [elbow[0] + reach * Math.cos(theta), elbow[1] + reach * Math.sin(theta)];
      } else {
        elbow = pair(elbow, [362, 554], point);
        hand = pair(hand, [396 + p.turn * 8, 444], point);
      }
      elbow = pair(elbow, i ? [592, 564] : [320, 562], prop.amount);
      hand = pair(hand, prop.wrists[i], clamp(prop.amount / 0.72));
      // A reaching wrist can pass directly in front of its elbow. Open the
      // elbow outwards so the foreshortened sleeve always has visible length.
      const fold = Math.max(point, prop.amount);
      const bend = Math.sqrt(Math.max(0, 102 ** 2 - (elbow[1] - hand[1]) ** 2));
      if (fold > 0 && bend > 0) {
        const limit = hand[0] + side * bend;
        elbow[0] = mix(elbow[0], i ? Math.max(elbow[0], limit) : Math.min(elbow[0], limit), clamp(fold * 2));
      }
      bone('upper' + tag, shoulder, base, shoulder, elbow);
      return () => {
        bone('sleeve' + tag, base, wrist, elbow, hand);
        const grip = prop.visible;
        const open = clamp((raised + point - 0.38) / 0.25);
        const roll = angle(elbow, hand) - angle(base, wrist);
        joint(...wrist, roll, () => draw('hand' + tag, (1 - grip) * (1 - open)),
          hand[0] - wrist[0], hand[1] - wrist[1]);
        if (i && raised) {
          joint(634, 451, roll + 2.34 + m.pose.wrist * 0.38, () => draw('palm', open * (1 - grip)),
            hand[0] - 634, hand[1] - 451);
        } else if (!i && point) {
          joint(393, 453, 0, () => draw('finger', open * (1 - grip)), hand[0] - 393, hand[1] - 453);
        }
      };
    }

    function body(m, p, dt) {
      const [dx, dy] = p.hips;
      const pose = m.pose;
      const breathing = pose.breath * 3;
      const yaw = p.chest;
      const coin = p.snack > p.sign;
      const amount = coin ? p.snack : p.sign;
      const lift = coin ? 75 * (1 - p.bite) - 15 * p.chew : 0;
      const dyProp = lift + (1 - amount) * 130;
      const prop = {
        amount, visible: clamp((amount - 0.61) / 0.16),
        wrists: coin ? [[375, 472 + dyProp], [498, 478 + dyProp]] : [[335, 530 + dyProp], [603, 505 + dyProp]],
      };
      joint(560, 932, pose.tail + p.arm * 0.05, () => draw('tail'), dx, dy);
      joint(446, 293, pose.hair[0] * -0.0018 + p.lean * 0.66,
        () => draw('back'), dx + yaw * 9, dy + pose.hair[1] * 0.55);
      // Leg depth is fixed for this three-quarter view. Never swap textures
      // when the direction changes, including in the middle of a step.
      leg(0, p);
      leg(1, p);
      joint(456, 561, -pose.skirt[0] * 0.002 + 0.023 * p.arm + p.beat * 0.04,
        () => draw('skirt'), dx, dy + pose.skirt[1] * 0.3);
      joint(454, 558, p.lean, () => {
        const left = arm(0, p, m, prop);
        const right = arm(1, p, m, prop);
        draw('bodice');
        joint(448, 347, p.head, () => face(m, p, dt), p.turn * 11, -2 * p.chew);
        left();
        right();
        if (amount > 0.01) {
          const scale = 0.92 + 0.08 * amount;
          joint(455, 462, 0, () => draw(coin ? 'coin' : 'board', prop.visible),
            0, dyProp, scale, scale);
        }
      }, dx + 5 * yaw, dy, 1 - 0.025 * Math.abs(yaw), 1 + (breathing + 9 * p.reach) / 220);
    }

    function render(m, dt, input) {
      const p = Stride.step(s, m, dt, input);
      const scale = Math.min(window.devicePixelRatio || 1, H / input.height);
      const h = Math.round(input.height * scale * 1.24);
      const w = Math.round(input.width * scale * 1.48);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      sx = w / 1.48;
      sy = h / 1.24;
      hits.length = 0;
      ctx.resetTransform();
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(sx / W, 0, 0, sy / H, sx * 0.24, sy * 0.18 - p.rise * sy / H);
      body(m, p, dt);
      return p;
    }
    return { render, hit };
  }

  return { create, knee };
})();
