// Side view in the same 957-unit space as Portrait. The turn and profile
// are separate drawings. Each row keys one eighth of a two-step cycle.
//                 body Y, nod, near arm, cape, hair, tail (angles in degrees)
'use strict';

const WinterGait = (() => {
  const walk = [
    [  0,  1, -31, -2,  2,  5], // near heel meets the floor
    [  7,  3, -21, -4,  0,  0], // take the weight
    [ -6,  2,   2, -2, -3, -6], // passing
    [-12, -1,  23,  1,  1, -3], // high point
    [  0,  0,  28,  3,  4,  6], // far heel
    [  6,  2,  16,  2,  1,  0],
    [ -7,  0,  -5,  0, -2, -5],
    [-12, -2, -24, -1,  1, -2],
  ];
  const run = [
    [-13,  3, -47, -2,  8,  8],
    [  6,  6, -29, -3,  6,  0],
    [ -8,  5,  11,  1,  2, -9],
    [-33,  1,  39,  6,  5, -5],
    [-13,  2,  44,  8, 10,  8],
    [  5,  5,  23,  5,  7,  0],
    [ -9,  4, -16,  3,  2, -9],
    [-33,  0, -42,  2,  4, -4],
  ];
  const rad = Math.PI / 180;
  const clamp = t => Math.min(1, Math.max(0, t));
  const ease = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;

  // Periodic cubic interpolation keeps the weight transfer continuous at
  // the loop seam. Boot contacts below use exact desktop distance instead.
  function sample(keys, cycle) {
    const f = cycle * 8, i = Math.floor(f), t = f - i;
    const a = keys[(i + 7) % 8], b = keys[i], c = keys[(i + 1) % 8], d = keys[(i + 2) % 8];
    return b.map((v, j) => mix(v, c[j], ease(t)) +
      0.5 * t * (1 - t) * ((c[j] - a[j]) * (1 - t) + (c[j] - d[j]) * t));
  }

  function foot(phase, fast, stride) {
    // A shorter stance gives the jog two brief flights per cycle. The
    // swing starts and ends at the same horizontal speed as the ground.
    const stance = fast ? 0.36 : 0.5;
    const t = Math.max(0, (phase - stance) / (1 - stance));
    const arc = Math.sin(Math.PI * t);
    const x = stride * (stance / 2 - phase + ease(t));
    const lift = arc * (fast ? 60 : 36) * (1.45 - 0.9 * t);
    const angle = arc * (fast ? 0.82 : 0.52) * Math.cos(Math.PI * t);
    return { x, lift, angle };
  }

  function create() {
    return { dir: 0, turn: 0, phase: 0.5, paused: Infinity, effort: 0, fast: false };
  }

  function step(s, m, dt, input, p) {
    const { dir, height, travel = 0, held, falling, turning, pat } = input;
    const moving = m.act === 'walk' || m.act === 'run';
    const interrupt = held || falling || pat || m.sprite !== 'idle' ||
      (!moving && m.act && m.act !== 'walk-stop');
    if (interrupt || p.sit > 0.24 || p.tuck > 0.02) {
      s.turn = 0;
      return null;
    }
    const enter = (moving || turning) && (!s.turn || dir === s.dir);
    if (!enter && !s.turn) return null;
    if (!s.turn) {
      s.dir = dir;
      s.phase = 0.5;
      s.paused = Infinity;
      s.effort = 0;
      s.fast = false;
    }
    s.turn = clamp(s.turn + dt * (enter ? 4.6 : -3.7));
    if (!s.turn) return null;
    if (enter && moving) s.fast = m.act === 'run';
    const stride = s.fast ? 226 : 190;
    if (travel && Math.sign(travel) === s.dir) {
      s.phase = (s.phase + Math.abs(travel) * 957 / height / stride) % 1;
      s.paused = 0;
    } else s.paused += dt;
    // Wait for actual movement before pushing off; recover even if the
    // window becomes blocked halfway through an airborne pose.
    s.effort = clamp(s.effort + dt * (enter && s.paused < 0.075 ? 7 : -8));
    const reach = ease(s.effort);
    const opening = ease(clamp((s.turn - 0.55) / 0.45));
    const [y, nod, arm, cape, hair, tail] = sample(s.fast ? run : walk, s.phase);
    const feet = [foot(s.phase, s.fast, stride), foot((s.phase + 0.5) % 1, s.fast, stride)];
    // Gather to the closest stance; never swap feet at a stop.
    const near = feet[0].x < feet[1].x ? -1 : 1;
    for (const [i, boot] of feet.entries()) {
      boot.x = mix(60 * (i ? -near : near), boot.x + (i ? 4 : -4), opening);
      boot.lift *= reach;
      boot.angle *= reach;
    }
    return {
      dir: s.dir, turn: s.turn, feet, opening,
      y: y * reach + 8 * Math.sin(Math.PI * s.turn),
      lean: opening * (12 + (s.fast ? 22 : 0) * reach),
      nod: nod * rad * reach, arm: arm * rad * reach,
      cape: cape * rad * reach, hair: hair * rad * reach, tail: tail * rad * reach,
    };
  }

  // A closed-eye cel in profile coordinates. Keep the fringe visible
  // across both eyelids, including the thin strip by the far cheek.
  function blink(ctx) {
    const blush = ctx.createRadialGradient(454, 469, 0, 454, 469, 57);
    blush.addColorStop(0, '#ffbfb4');
    blush.addColorStop(1, '#ffeade');
    ctx.fillStyle = blush;
    ctx.fill(new Path2D('M394 410L406 387L424 378L431 363L444 360L453 351L475 354L501 366L523 397L529 416Q528 456 477 452Q422 453 394 410Z' +
      'M570 404L583 372L594 362L601 379L591 446Q574 458 570 404Z'));
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#382138';
    ctx.stroke(new Path2D('M420 413Q464 448 507 416M578 417Q584 434 594 412'));
  }

  function head(ctx, sheet, frame, p) {
    ctx.save();
    ctx.translate(397 + 15 * frame.opening + frame.dir * frame.lean, 494 + frame.y);
    ctx.scale(frame.dir, 1);
    ctx.rotate(frame.nod + 0.1 * p.headTilt);
    ctx.scale(1.025, 1.025);
    ctx.translate(-429, -520);
    const matrix = ctx.getTransform().inverse();
    if (frame.turn >= 0.83) {
      ctx.translate(30, 0);
      ctx.drawImage(sheet, 55, 0, 643, 550, 55, 0, 643, 550);
      if (p.blink > 0.45) blink(ctx);
    } else {
      ctx.translate(-711, 0);
      if (frame.dir > 0 && frame.turn < 0.50) {
        ctx.clip(new Path2D('M791 297Q851 252 943 213Q961 181 987 153L1000 0H1454V550H791Z'));
      }
      ctx.drawImage(sheet, 791, 0, 663, 550, 791, 0, 663, 550);
    }
    ctx.restore();
    return matrix;
  }

  function paint(ctx, sheet, tail, frame, p) {
    ctx.save();
    ctx.translate(412, 0);
    ctx.scale(frame.dir, 1);
    const { opening, feet, y, lean, arm } = frame;
    function part(x, y, angle, scale, paint) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      paint();
      ctx.restore();
    }
    const swing = arm * opening;
    part(-95, 784 + 0.45 * y, -frame.tail, 0.94, () => {
      ctx.scale(frame.dir > 0 ? -0.38 - 0.62 * opening : -1, 1);
      ctx.drawImage(tail, -32, -191);
    });
    part(lean, 345 + y, frame.hair, 1.03, () => {
      ctx.drawImage(sheet, 578, 553, 623, 460, -374, -14, 623, 460);
    });
    for (const i of [1, 0]) {
      const f = feet[i];
      // Use size and draw order for depth, with one floor for both feet.
      part(f.x, 895 - f.lift, f.angle, i ? 0.67 : 0.73, () => {
        ctx.scale(0.90, 1);
        ctx.drawImage(sheet, 1254, 811, 174, 184, -70, -168, 174, 184);
      });
    }
    function sleeve(x, angle) {
      part(x, 532 + y, 0.83 - angle, 0.97, () => {
        ctx.drawImage(sheet, 1235, 578, 237, 226, -58, -55, 237, 226);
      });
    }
    sleeve(103 + lean, 0.13 - swing);
    part(lean, 463 + y, frame.cape, 0.85, () => {
      ctx.drawImage(sheet, 39, 575, 531, 437, -308, -11, 531, 437);
    });
    sleeve(-88 + lean, -0.34 + 0.41 * opening + swing);

    ctx.restore();
    return head(ctx, sheet, frame, p);
  }

  return { create, step, head, paint };
})();
