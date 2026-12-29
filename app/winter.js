// The source sheet is packed into independent painted pieces. Poses use
// portrait coordinates (floor 895) and the same clock as the other outfit.
'use strict';

const WinterOutfit = (() => {
  const { sin, cos, max, min, PI } = Math;
  const clamp = u => max(0, min(1, u));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const valid = image => image.width === 1536 && image.height === 1024;

  function layout(p) {
    const dx = p.waistX * 1.48 + 0.35 * p.hem;
    const dy = (p.waistY - 68 * p.sit) * 1.03 + 109 * p.sit + 15 * p.dip;
    const tilt = 0.39 * p.tilt + 0.013 * p.swing + 0.028 * p.beat - 0.013 * p.balance;
    const yaw = 0.37 * p.headTurn;
    const shoulder = 0.29 * p.turn;
    const headX = 397 + 1.14 * p.headX;
    const headY = 500 + dy + 38 * p.hug * (1 - p.hug) + 1.2 * (p.headY - p.waistY) + 12 * p.sleep + 7 * p.sit;
    const headAngle = p.nod + 0.34 * tilt;
    const total = p.hug + p.eat + p.busy;
    // Let the hands meet at the lap before lifting the plush.
    const hold = clamp(total + 0.48 * p.hug ** 2 * (1 - p.hug) + 0.30 * p.eat ** 2 * (1 - p.eat));
    const item = p.busy > p.eat && p.busy > p.hug ? 'busy' : p.hug > p.eat ? 'hug' : 'eat';
    const size = item === 'hug' ? ease((2 * p.hug - total - 0.14) * 1.6) : ease((2 * p[item] - total) * 1.45);
    const toy = { item, size,
      x: 397 + 4 * p.look, y: 646 - 115 * p.bite - 8 * p.chew - 7 * p.taste,
      width: 1, height: 1, angle: 0.022 * sin(2.2 * p.t) };
    // Reach toward the lap, then gather the whale into the arms. The
    // contact points live on the plush so they also follow its breathing.
    const gather = ease((p.hug - 0.45) / 0.53);
    const approach = p.hug * (1 - gather);
    const dip = 4 * gather * (1 - gather);
    const squeeze = p.grip * (0.75 + 0.25 * p.pose.breath + 0.55 * p.cuddle);
    toy.x += 14 * approach - 7 * p.hug + 7 * p.bite;
    // An interrupted hug can hand off directly to the next object without
    // dipping all the way back to the lap first.
    toy.y += (110 * approach + 31 * dip) * (1 - clamp(p.eat + p.busy))
      - 34 * gather - 7 * squeeze - 4 * p.sleep;
    toy.angle -= 0.14 * dip + 0.07 * p.sleep;
    toy.width -= squeeze * 0.034;
    toy.height += squeeze * 0.025;
    const extent = (100 * p.hug + 134 * p.busy + 58 * p.eat) / max(total, 1e-5);
    const inset = (33 * p.hug + 7 * (p.busy + p.eat)) / max(total, 1e-5);

    const arms = [-1, 1].map(side => {
      const lift = side > 0 ? p.hello : 0;
      const think = side < 0 ? p.think : 0;
      const spread = max(p.tuck, p.carry, p.stretch);
      const joy = max(p.joy, p.pet);
      const breathing = 0.024 * sin(p.t * 2.6 + side) + 0.022 * p.pose.breath;
      const ax = 397 + side * 107 * cos(shoulder), ay = 548 + p.sit * 6;
      const touch = side < 0 ? p.rub : p.tidy;
      const fidget = 0.07 * sin(22 * p.t) * touch;
      // Animate the upper arm and forearm in angles, keeping both lengths
      // fixed through the wave. The wrist trails the elbow on each reversal.
      const upper = 0.48 + breathing - 0.17 * side * p.swing - 0.12 * p.prep
        + 0.20 * side * p.beat + 0.59 * spread + 0.13 * side * p.rock;
      const elbow = mix(mix(upper, 1.25 + 0.07 * p.sweep, lift), side < 0 ? 2.45 : 1.92, touch);
      const free = 0.74 + breathing + side * (-0.30 * p.swing + 0.28 * p.beat)
        + 0.68 * spread + 0.16 * side * p.rock - (side < 0 ? 0.12 * p.balance : 0);
      const arc = mix(free, 2.76 - 0.44 * p.sweep, lift);
      const reach = clamp(max(hold, think, joy));
      // Raise the elbows with the coin instead of stretching the sleeves.
      const bend = 0.64 + 1.24 * p.bite;
      let ex = ax + side * 85 * mix(sin(elbow), mix(0.58 + 0.20 * joy, sin(bend), p.bite), reach);
      let ey = ay + 85 * mix(cos(elbow), mix(0.84 - 0.39 * joy - 0.45 * think, cos(bend), p.bite), reach);
      const waveAngle = arc + 0.41 * (p.sweep - p.wrist) * lift;
      const wrist = mix(waveAngle, side < 0 ? -2.25 : -2.95, touch);
      const angle = mix(wrist, -1.87 - 0.61 * p.bite - 0.6 * joy, reach);
      const open = side > 0 ? max(p.open, 0.6 * p.tidy) * (1 - reach) : 0;
      const palm = 34 + 9 * open;
      // Bring the forearm up in front of the body. Interpolating the wrist
      // through the full angular arc would fling the hand out past the hair.
      let cx = mix(ex + side * (76 * sin(arc) + palm * sin(waveAngle)), side < 0 ? 321 : 608, touch) + side * 80 * fidget;
      let cy = mix(ey + 76 * cos(arc) + palm * cos(waveAngle), side < 0 ? 421 : 412, touch) + 60 * fidget;
      cx = mix(cx, 397 + side * 99, joy);
      cy = mix(cy, 494 + side * 5 * p.beat, joy);
      cx = mix(cx, 352, think);
      cy = mix(cy, 491, think);
      const u = side * extent * toy.width;
      const v = inset * toy.height;
      cx = mix(cx, toy.x + u * cos(toy.angle) - v * sin(toy.angle), hold);
      cy = mix(cy, toy.y + u * sin(toy.angle) + v * cos(toy.angle), hold);
      const wx = cx - side * palm * sin(angle);
      const wy = cy - palm * cos(angle);
      // Keep the contact point fixed and let the elbow follow it. A
      // foreshortened forearm can look shorter, but never stretch.
      const length = Math.hypot(wx - ex, wy - ey);
      if (length > 76) {
        ex = mix(wx, ex, 76 / length);
        ey = mix(wy, ey, 76 / length);
      }
      return { side, ax, ay, ex, ey, wx, wy, cx, cy, angle, open };
    });
    const feet = p.feet.map((f, i) => {
      const side = i ? 1 : -1;
      return {
        side, x: 397 + 78 * side + (f.x - side * 20) * 957 / 400,
        y: 895 + (f.y - 376) * 1.32 - 4 * p.sit, angle: f.roll * 0.50 - side * 0.39 * p.sit,
      };
    });
    return { dx, dy, tilt, yaw, shoulder, headX, headY, headAngle, arms, feet, toy };
  }

  // Crop independently to prevent neighbouring sprites bleeding through at
  // fractional desktop scale. Mask the movable tassels and flexible spout.
  function cut(image, x, y, width, height, clip) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d');
    g.save();
    g.translate(-x, -y);
    if (clip) g.clip(new Path2D(clip));
    g.drawImage(image, x, y, width, height, x, y, width, height);
    g.restore();
    return canvas;
  }

  function create(ctx, atlas, gaitAtlas) {
    if (!valid(atlas)) throw Error('Unexpected winter sprite sheet dimensions');
    const source = (...args) => cut(atlas, ...args);
    const head = source(100, 0, 669, 552);
    const hair = source(800, 8, 650, 548);
    const cape = source(40, 570, 556, 439, 'M40 570H534L536 801L596 882V1010H40Z');
    const collar = source(174, 574, 298, 117,
      'M170 572H472V657Q466 684 444 686Q420 692 386 677Q356 691 320 682Q278 691 254 675Q211 698 172 669Z');
    const tail = source(1065, 556, 380, 253);
    const bootL = source(614, 817, 156, 180);
    const bootR = source(788, 817, 161, 180);
    const whale = source(1045, 812, 379, 209);
    const cuff = source(862, 693, 132, 115,
      'M867 801L871 754Q879 731 895 730Q901 717 914 717Q924 704 938 704Q952 698 966 703L994 719V807Z');
    const trim = source(862, 693, 132, 115,
      'M867 801L871 754Q879 731 895 730Q901 717 914 717Q924 704 938 704Q952 698 966 703L994 719V743L966 756Q959 765 948 765Q939 775 931 774L920 782L914 782L905 796H867Z');
    const spout = source(309, 0, 207, 114,
      'M309 0H516V80L447 90L445 109H405L402 92L309 92Z');
    const pomL = source(171, 360, 95, 130,
      'M210 361L220 361L226 411Q242 409 247 420Q262 431 258 450Q252 480 218 485Q184 484 180 456Q173 425 205 413Z');
    const pomR = source(595, 353, 95, 132,
      'M639 355L650 355L653 405Q683 410 683 442Q682 475 644 478Q612 480 604 448Q600 410 635 405Z');
    // The atlas is only decoded once. Paint the hidden attachment surfaces
    // here so a swinging pompom never exposes a copy in the base texture.
    const face = head.getContext('2d');
    face.save();
    face.setTransform(1, 0, 0, 1, -100, 0);
    face.globalCompositeOperation = 'destination-out';
    face.fill(new Path2D('M301 0H517V83L444 94L438 106H406L400 94L301 98Z'));
    face.globalCompositeOperation = 'source-over';
    face.fillStyle = '#7e99dc';
    face.fill(new Path2D('M403 97L445 97L443 108Q424 111 403 109Z'));
    face.restore();

    function place(x, y, r, sx, sy, paint) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r);
      ctx.scale(sx, sy);
      paint();
      ctx.restore();
    }
    function path(d, color, stroke, width = 3) {
      const shape = new Path2D(d);
      if (color) { ctx.fillStyle = color; ctx.fill(shape); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(shape); }
    }
    function shade(y0, y1, light, dark) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, light);
      g.addColorStop(1, dark);
      return g;
    }

    function eyes(p) {
      const smile = max(p.joy, p.pet, p.smileEyes, p.taste, p.grip);
      const close = max(p.blink, p.key === 'sideeye' ? 0.45 : 0);
      const dx = p.glanceX * 6 + sin(p.headTurn) * 4 + (p.key === 'sideeye' ? 9 : 0);
      const dy = p.glanceY * 4 - p.think * 4 + 25 * p.hug * (1 - p.hug);
      for (const i of [-1, 1]) {
        const x = i < 0 ? 357 : 503;
        const socket = i < 0 ? 'M314 432Q321 399 358 401Q387 401 387 434Q387 466 357 467Q317 465 314 432Z'
          : 'M474 433Q474 398 504 400Q537 396 548 431Q537 466 502 467Q475 466 474 433Z';
        // Inset the aperture under the bangs. Repaint the *entire* socket
        // before clipping the moving iris, including both original lashes.
        const t = ease(close);
        const w = 43 - 9 * t;
        const y = 430 + 11 * t;
        const curve = mix(-86, 22 * p.sleep - 24 * smile + 6, t);
        const lid = 'M' + (x - w) + ' ' + y + 'q' + w + ' ' + curve + ' ' + 2 * w + ' 0';
        ctx.save();
        if (t > 0.001) {
          const wipe = i < 0
            ? 'M297 430L304 410L306 407L310 407L318 390L333 386L335 385Q349 383 372 389L392 420L396 440Q393 471 365 471Q318 477 297 430Z'
            : 'M464 415Q483 379 526 386L533 387L552 401L559 422Q552 471 508 471Q469 473 464 443Z';
          const blush = ctx.createRadialGradient(x + i * 34, 488, 0, x + i * 34, 488, 52);
          blush.addColorStop(0, '#ffbdb5');
          blush.addColorStop(1, '#ffede6');
          path(wipe, blush);
          ctx.clip(new Path2D(lid + 'q' + (-w) + ' ' + (curve + 164 * (1 - t)) + ' ' + (-2 * w) + ' 0Z'));
          if (t < 0.98) ctx.drawImage(head, 100, 0);
        }
        if (Math.abs(dx) + Math.abs(dy) > 0.6 && t < 0.95) {
          ctx.clip(new Path2D(socket));
          ctx.fillStyle = '#fffbfe';
          ctx.fillRect(x - 32, 397, 64, 74);
          ctx.beginPath();
          ctx.ellipse(x + dx, 435 + dy, 29.7, 33, 0, 0, 2 * PI);
          ctx.clip();
          ctx.drawImage(head, 100 + dx, dy);
        }
        ctx.restore();
        if (t > 0.001) {
          path(lid, null, '#341d34', 7.8);
          path('M' + (x + i * (w - 5)) + ' ' + y + 'l' + i * 9 + ' -7', null, '#341d34', 4.6);
        }
        if (p.busy > 0.3 && close < 0.92) {
          ctx.beginPath();
          for (let n = 0; n < 78; n++) {
            const a = n * 0.21 + p.t * 5;
            ctx.lineTo(x + n * 0.34 * cos(a), 435 + n * 0.34 * sin(a));
          }
          ctx.strokeStyle = '#382550';
          ctx.lineWidth = 5;
          ctx.stroke();
        }
      }
    }

    function expression(p) {
      eyes(p);
      const happy = max(p.hello, p.joy, p.pet * 0.46, p.chew * 0.86, p.taste, p.grip * 0.45);
      const surprise = max(p.carry, p.key === 'aha' ? 1 : 0);
      if (max(happy, surprise, p.think, p.busy, p.sleep) < 0.025) return;
      ctx.save();
      ctx.globalAlpha = clamp(4 * max(happy, surprise, p.think, p.busy, p.sleep));
      path('M404 482Q433 474 455 480L454 501L406 503Z', '#ffece3');
      if (p.sleep > 0.46) path('M418 491Q424 498 430 491Q436 498 442 491', null, '#9e4e55', 2.6);
      else if (p.busy > 0.38) path('M411 492Q419 482 430 491T448 489', null, '#9e4e55', 3);
      else if (surprise > 0.33) path('M421 492C420 476 440 476 439 492C439 509 421 507 421 492Z', '#ef9297', '#923f55');
      else if (p.think > 0.35) path('M420 491H439', null, '#96444e');
      else {
        const h = 5 + 25 * happy;
        path('M411 487Q430 489 449 487C448 ' + (486 + h) + ' 413 ' + (486 + h) + ' 411 487Z',
          shade(487, 490 + h * 0.55, '#bd5567', '#ffa6a7'), '#984651', 2.3);
      }
      ctx.restore();
    }

    // Project a raised front and two receding side panels around the same
    // vertical axis. The front stays rigid (eyes / buttons move together).
    // Overlap each seam by one source pixel to avoid translucent cracks.
    function panels(image, x, y, left, right, shift) {
      const { width, height } = image;
      ctx.drawImage(image, 0, 0, left + 1, height, x, y, left + shift + 1, height);
      ctx.drawImage(image, right - 1, 0, width - right + 1, height,
        x + right + shift - 1, y, width - right - shift + 1, height);
      ctx.drawImage(image, left, 0, right - left, height, x + left + shift, y, right - left, height);
    }

    const sleevePatch = source(827, 640, 60, 56);
    const headAt = (x, y) => ((x - 429) / 251) ** 2 + ((y - 269) / 216) ** 2 < 1;
    function paintHead(p, f, side) {
      let matrix;
      const shift = 90 * Math.tan(f.yaw);
      place(f.headX, f.headY, f.headAngle, 1.048 * cos(f.yaw), 1, () => {
        ctx.translate(-430, -535);
        matrix = ctx.getTransform().inverse();
        // In the front drawing the little flukes stick out on our right.
        // Hide them behind the hood for the middle of a rightward turn.
        ctx.save();
        if (side?.dir > 0 && side.turn > 0.15) {
          const x = a => a + shift * (769 - a) / 189;
          const edge = new Path2D();
          edge.moveTo(100, 0);
          edge.lineTo(x(585), 0);
          edge.lineTo(x(602), 166);
          edge.quadraticCurveTo(x(616), 185, x(630), 213);
          edge.quadraticCurveTo(x(677), 231, 769, 292);
          edge.lineTo(769, 552);
          edge.lineTo(100, 552);
          ctx.clip(edge);
        }
        panels(head, 100, 0, 180, 480, shift);
        ctx.restore();
        const lag = p.nod - p.locks;
        place(422 + shift, 100, 0.32 * p.pose.ahoge + 0.23 * lag + 0.044 * sin(3.3 * p.t), 1, 1, () => {
          ctx.drawImage(spout, -113, -100);
        });
        for (const side of [-1, 1]) {
          const left = side < 0, y = left ? 359 : 353;
          const x = left ? 216 + shift * 116 / 180 : 646 + shift * 123 / 189;
          const width = 1 - side * shift / (left ? 180 : 189);
          const tug = left ? 0 : p.tidy * (0.19 + 0.09 * sin(22 * p.t));
          place(x, y, 0, side * width, 1, () => {
            path('M-9 1H9L12 48Q54 73 30 104Q14 133 -24 117Q-52 87 -11 52Z',
              shade(10, 116, '#343764', '#42548c'));
          });
          place(x, y, 1.16 * (p.ties - p.nod) + 0.037 * sin(2.8 * p.t + side) + tug, width, 1, () => {
            ctx.drawImage(left ? pomL : pomR, left ? -45 : -51, left ? 1 : 0);
          });
        }
        ctx.translate(shift, 0);
        expression(p);
      });
      return matrix;
    }

    // Paint a continuous padded sleeve over the two bones. Both ends
    // retain their width even as the elbow comes forward to hold a prop.
    function sleeve(a) {
      const { ax, ay, ex, ey, wx, wy } = a;
      const stroke = (width, style) => {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(mix(ax, ex, 0.59), mix(ay, ey, 0.59));
        ctx.quadraticCurveTo(ex, ey, mix(ex, wx, 0.44), mix(ey, wy, 0.44));
        ctx.lineTo(wx, wy);
        ctx.lineWidth = width;
        ctx.strokeStyle = style;
        ctx.stroke();
      };
      const g = ctx.createLinearGradient(ax, ay - 30, ex, ey + 55);
      g.addColorStop(0, '#59558c');
      g.addColorStop(0.54, '#403d74');
      g.addColorStop(1, '#272556');
      stroke(80, '#141432');
      stroke(73.5, g);
      const angle = Math.atan2(ey - ay, ex - ax) - PI / 2;
      place(mix(ax, ex, 0.48), mix(ay, ey, 0.48), angle, 0.91, 0.91, () => {
        ctx.beginPath();
        ctx.ellipse(0, 0, 23, 23, 0, 0, 2 * PI);
        ctx.clip();
        ctx.drawImage(sleevePatch, -29, -27);
      });
    }
    function mitten(a) {
      // The palm slides out of the cuff as the elbow rises. Keep the
      // rounded finger tips joined, with a tiny, separate thumb.
      if (a.open > 0.001) {
        place(a.wx, a.wy, PI - a.angle, 1, 1, () => {
          ctx.translate(0, -19 - 24 * a.open);
          const palm = 'M-20 9Q-30 2 -31 -8Q-30 -17 -21 -12Q-19 -24 -10 -21'
            + 'Q-3 -29 4 -22Q14 -26 17 -17Q25 -16 23 -1Q22 17 11 23L-15 23Z';
          path(palm, shade(-20, 18, '#fff3e9', '#f7bdaf'), '#392138', 3.1);
          path('M-27 -10Q-23 -10 -20 -3Q-19 -9 -24 -12M-12 -19L-9 -13L-9 -20'
            + 'M4 -21L5 -15L7 -21M15 -16L14 -11L17 -15', '#eda393');
          path('M-14 6Q5 16 20 -4Q14 14 6 16L-14 16Z', '#eea198');
        });
      }
      place(a.wx, a.wy, a.side * (0.56 - a.angle), a.side * 0.885, 0.9, () => {
        ctx.drawImage(a.open > 0.001 ? trim : cuff, -69, -54);
      });
    }

    function plush(p, toy) {
      if (toy.size <= 0.001) return;
      const k = 0.88 * (1 - (1 - toy.size) ** 2);
      place(toy.x, toy.y, toy.angle, k * toy.width, k * toy.height, () => {
        ctx.drawImage(whale, -163, -105);
        if (p.sleep < 0.1) return;
        ctx.globalAlpha = ease((p.sleep - 0.1) / 0.67);
        for (const [x, y] of [[-80, -34], [13, -28]]) {
          place(x, y, 0.08, 1, 1, () => {
            path('M-13 -9Q-8 -24 9 -15Q18 -5 9 15Q-3 20 -15 8Z',
              shade(-15, 14, '#7092d2', '#6684c9'));
            path('M-9 0Q0 9 9 0', null, '#1e234e', 4);
          });
        }
      });
    }

    function boot(foot, sit, front) {
      const left = foot.side < 0;
      const image = left ? bootL : bootR;
      const x = left ? -86 : -73;
      place(foot.x, foot.y, foot.angle, 0.67, 0.76 - 0.20 * sit, () => {
        if (front) {
          // Keep the ankles behind the cape as the toes come forward.
          ctx.globalAlpha = ease((sit - 0.30) / 0.48);
          ctx.beginPath();
          ctx.roundRect(x, -126, image.width, 150, 45);
          ctx.clip();
        }
        ctx.drawImage(image, x, -165);
      });
    }

    function paint(p, prop, side) {
      if (side && side.turn >= 0.55) return WinterGait.paint(ctx, gaitAtlas, tail, side, p);
      const f = layout(p);
      const body = draw => place(397 + f.dx, 646 + f.dy, f.tilt, 1, 1, () => {
        ctx.translate(-397, -646);
        draw();
      });
      const lag = p.nod - p.locks;
      // On a right turn the tail passes behind the cloak before it can
      // emerge on the other side. Let the head lead the change of view.
      const fold = side?.dir > 0 ? ease(side.turn / 0.55) : 0;
      place(538 + f.dx - 120 * fold, 794 + f.dy * 0.37, -0.14 + 0.045 * sin(2.1 * p.t)
        - 0.08 * p.hello + 0.09 * p.swing + 0.2 * lag + 0.105 * p.rock + 0.17 * p.sit, 1 - 0.6 * fold, 0.94 - 0.14 * p.sit,
      () => ctx.drawImage(tail, -32, -191));
      place(mix(397, f.headX, 0.68) - 7 * p.turn, f.headY - 177 + 1.25 * p.hairLag, p.locks, 1.19, 1.08 - 0.095 * p.sit,
        () => ctx.drawImage(hair, -325, -155));
      for (const foot of f.feet) boot(foot, p.sit, false);
      body(() => {
        const shift = 82 * Math.tan(f.shoulder);
        const cloak = draw => place(397, 480, 0.002 * p.hem,
          (0.83 + 0.137 * p.sit) * cos(f.shoulder), 0.81 - 0.067 * p.sit, draw);
        cloak(() => panels(cape, -280, -12, 184, 376, shift));
        f.arms.forEach(sleeve);
        cloak(() => ctx.drawImage(collar, -146 + shift, -8));
      });
      if (p.sit > 0.30) for (const foot of f.feet) boot(foot, p.sit, true);
      const matrix = side && side.turn >= 0.29 ? WinterGait.head(ctx, gaitAtlas, side, p) : paintHead(p, f, side);
      body(() => {
        if (f.toy.item === 'hug') plush(p, f.toy);
        else prop(f.toy, p);
        f.arms.forEach(mitten);
      });
      return matrix;
    }
    return { paint, headAt };
  }
  return { create, layout, valid };
})();
