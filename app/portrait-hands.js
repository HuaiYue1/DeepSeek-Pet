// The two cuffs and round palms come from the Q illustration. All anchors
// and contact points are in that illustration's unscaled coordinates.
'use strict';

const PortraitHands = (() => {
  const { sin, cos, max, min, hypot, atan2 } = Math;
  const mix = (a, b, u) => a + u * (b - a);
  const sat = x => min(1, max(0, x));
  const ink = '#191a35';

  function layout(p, winter = false) {
    const total = p.hug + p.eat + p.busy;
    const amount = sat(total);
    const weight = max(0.0001, total);
    const extent = (98 * p.hug + 135 * p.busy + 58 * p.eat) / weight;
    const drop = (37 * p.hug + 7 * (p.busy + p.eat)) / weight;
    const item = p.busy > p.eat && p.busy > p.hug ? 'busy' : p.hug > p.eat ? 'hug' : 'eat';
    const scoop = 4 * p.hug * (1 - p.hug);
    const squeeze = p.grip * (0.7 + 0.3 * p.pose.breath);
    // Lift from the lap, catch the weight and settle against the chest.
    const toy = {
      item,
      x: 397 + 7 * p.look - 3 * p.hug - 7 * scoop,
      y: 651 - 153 * p.bite - 9 * p.chew - 5 * p.busy - 38 * p.hug
        + 80 * scoop - 5 * squeeze - 15 * (p.hug - p.grip) - 6 * p.sleep - (winter ? WinterOutfit.lift * p.bite : 0),
      angle: 0.035 * sin(2.2 * p.t) - 0.065 * p.sleep - 0.12 * scoop,
      size: sat((p[item] - 0.10) / 0.80) * sat((2 * p[item] - total) * 3),
      width: 1 - squeeze * 0.045,
      height: 1 + squeeze * 0.025,
    };
    const arms = [-1, 1].map(side => {
      const right = side > 0;
      const x = right ? 502 : 289, y = right ? 608 : 611;
      const point = right ? 0 : p.think;
      const spread = max(p.stretch, p.tuck, p.carry);
      const breath = 1.5 * p.pose.breath + sin(2.1 * p.t + side);
      let cx = x + side * (spread * 36 + p.swing * 19 - 0.6 * breath) + 63 * point;
      let cy = y - 67 * spread - side * p.swing * 26 - 76 * point - breath
        - 31 * (p.joy + p.pet) + side * 33 * p.beat;
      let angle = 0.72 * spread + 0.45 * point - side * 0.19 * p.swing;
      // The elbow rises on a shorter arc. The hand leads on the way up,
      // drifts inward on the return and follows through at the wrist.
      const lift = right ? p.hello : 0;
      const reach = 4 * lift * (1 - lift);
      const ex = x + side * (24 + 11 * spread) + lift * (24 + 12 * p.sweep);
      const ey = 613 - spread * 21 - lift * (22 + 6 * p.wrist);
      if (right) {
        const sweep = 0.33 + 0.43 * p.sweep;
        const cap = 0.47 + 0.53 * p.wrist;
        const tx = ex + 65 * sin(sweep) + 24 * sin(cap);
        const ty = ey - 65 * cos(sweep) - 24 * cos(cap);
        cx = mix(cx, tx, lift) + 19 * reach + 35 * (lift - p.balance) - 8 * p.prep;
        cy = mix(cy, ty, lift) + 9 * p.prep + 4 * reach;
        angle += lift * (1.44 + 0.5 * p.wrist + 0.16 * p.sweep);
      } else {
        // Keep the free hand alive, tucked in near the waist.
        cx += 8 * p.balance + 3 * p.prep;
        cy -= 13 * p.balance - 3 * p.lag;
        angle += 0.14 * p.lag;
      }
      // The long sleeves hang by the sides at rest. Blend the shoulders
      // back into the shared poses before enforcing two-hand contact.
      const rest = (1 - lift) * (1 - point) * (1 - spread) * (1 - max(p.joy, p.pet));
      if (winter) {
        cx += side * (117 * rest + 16 * lift);
        cy += 69 * rest - WinterOutfit.lift * (lift + point) - 18 * spread;
      }
      // Project the contact points using the toy's rotation and compression.
      const localX = side * extent * toy.width;
      const localY = drop * toy.height;
      cx = mix(cx, toy.x + localX * cos(toy.angle) - localY * sin(toy.angle), amount) + side * scoop * 10;
      cy = mix(cy, toy.y + localX * sin(toy.angle) + localY * cos(toy.angle), amount) + scoop * 19;
      angle = mix(angle, -0.17 + side * toy.angle + p.bite * 0.89, amount);
      const open = right ? p.open * (1 - amount) : 0;
      const tucked = winter ? rest * (1 - amount) : 0;
      const cuffAngle = winter ? mix(0.58 + angle, 4.12 - 0.20 * p.swing, tucked) : angle + 0.38;
      const reachToCuff = winter ? 43 - tucked * 34 : 22;
      return {
        side, x, y, ex, ey, cx, cy, angle, open, cuffAngle,
        wx: cx + side * reachToCuff * cos(cuffAngle), wy: cy + reachToCuff * sin(cuffAngle),
        grasp: max(p.grip * p.hug, p.eat, p.busy) * (1 - open),
      };
    });
    return { toy, arms };
  }

  function create(ctx, { path, oval, pose, gradient, draw }) {
    const line = (d, color, width) => path(d, null, color, width);
    function local(x, y, angle, w, h, paint) {
      pose(0, 0, angle, x, y, w, h, paint);
    }

    // One soft sleeve outline, without a joint drawn across the elbow.
    // The source cuffs hide the far edge of the fold.
    function sleeve({ x, side, ex, ey, wx, wy }) {
      const ax = x + 6 * side, ay = 570;
      const distance = hypot(wx - ax, wy - ay);
      const rot = atan2(wy - ay, wx - ax);
      const bow = min(47, max(0, ((ey - ay) * cos(rot) - (ex - ax) * sin(rot)) * side));
      local(ax, ay, rot, 1, side, () => {
        const d = distance, mid = d * 0.60;
        const shape = 'M-23 -5Q-21 -28 5 -27Q' + mid + ' ' + (1.44 * bow - 31) + ' ' + d
          + ' -31L' + d + ' 31Q' + (mid + 4) + ' ' + (bow * 1.84 + 39) + ' -12 22Q-25 13 -23 -5Z';
        path(shape, gradient(-18, bow + 34, '#354064', '#20263f'), ink, 3);
        ctx.save();
        ctx.clip(new Path2D(shape));
        path('M-10 -26Q' + mid + ' ' + (1.44 * bow - 11) + ' ' + d + ' -27L' + d
          + ' -11Q' + mid + ' ' + (1.54 * bow - 3) + ' -10 -26', '#435080');
        line('M10 17Q' + (mid - 6) + ' ' + (1.9 * bow + 19) + ' ' + d + ' 13', '#212843', 5);
        ctx.restore();
      });
    }

    function hand(a, winter) {
      // Use the actual texture even while waving. Keep the cream highlight
      // and pink underside facing the light as the cuff rotates underneath.
      const { x, y, cx, cy, side, angle, open, grasp } = a;
      const scaleX = 1 + 0.038 * open - 0.036 * grasp;
      const scaleY = 1 + 0.048 * open + 0.019 * grasp;
      pose(x, y, side * angle, cx - x, cy - y, scaleX, scaleY,
        () => {
          if (winter) {
            // Only the painted palm is visible beyond the fleece cuff.
            ctx.beginPath();
            ctx.ellipse(x, y, 27, 27.5, 0, 0, 2 * Math.PI);
            ctx.clip();
          }
          draw(side > 0 ? 'handR' : 'handL');
        });
      if (open > 0.001) {
        local(cx, cy, angle - 1.25, scaleX, scaleY, () => {
          // Rounded, joined fingertips. No long fingers or hard knuckle lines.
          ctx.globalAlpha = sat(open * 1.7);
          const f = open;
          const skin = gradient(-30, 25, '#ffefe3', '#ffe8da');
          const crest = 'M-26 8C-29 1 ' + (-32 - 8 * f) + ' -8 ' + (-26 - 8 * f) + ' -13'
            + 'Q' + (-26 - 4 * f) + ' -17 -23 -14'
            + 'C-22 -23 -18 ' + (-26 - 12 * f) + ' -9 ' + (-25 - 6 * f)
            + 'Q-3 ' + (-30 - 12 * f) + ' 6 ' + (-26 - 5 * f)
            + 'Q17 ' + (-26 - 8 * f) + ' 20 -19Q29 -16 27 1Q26 23 4 26Q-16 29 -26 8Z';
          path(crest, skin, '#432934', 2.8);
          path('M-23 8Q-10 23 11 17Q22 13 25 5Q19 26 1 25Q-15 25 -23 8', '#f4b5ad');
          ctx.globalAlpha = open * 0.74;
          path('M-20 -12Q-15 -8 -15 -2Q-18 -10 -24 -10M-10 -30L-8 -23L-6 -30M4 -30L6 -23L7 -30', '#e9a198');
        });
      }
      if (grasp > 0.001) {
        local(cx, cy, side * (angle + 0.12), side, 1, () => {
          ctx.globalAlpha = 0.76 * grasp;
          path('M-26 -7Q-20 -4 -11 -4Q-20 -2 -26 -4 M-26 3Q-20 6 -13 6Q-18 8 -26 6', '#d2807a');
        });
      }
    }

    function whale(sleep) {
      // Match the apron whale's heart-shaped flukes and pale belly.
      const blue = ctx.createRadialGradient(-39, -52, 4, -12, -49, 143);
      blue.addColorStop(0, '#688ed0');
      blue.addColorStop(0.54, '#4464a3');
      blue.addColorStop(1, '#2a3869');
      path('M65 6Q114 25 124 -26C93 -30 78 -59 88 -72Q101 -88 128 -56'
        + 'C146 -93 179 -81 177 -58Q174 -35 141 -25Q142 35 69 58Z',
      gradient(-79, 45, '#526ea9', '#293967'), ink, 4.2);
      path('M91 -63Q106 -46 124 -43L125 -32Q100 -37 91 -63M141 -32Q165 -39 175 -59Q171 -40 141 -28Z', '#8394c5');
      path('M133 -58Q143 -74 156 -73Q143 -69 137 -53', '#84abdb');
      const body = 'M-114 7C-114 -52 -65 -79 -13 -78C41 -78 64 -53 86 -20Q100 -1 116 -6'
        + 'Q114 43 53 69C-31 98 -116 62 -114 7Z';
      path(body, blue, ink, 4.4);
      ctx.save();
      ctx.clip(new Path2D(body));
      path('M-122 11Q-84 -6 -32 24Q42 67 121 10L118 86L-110 98Z',
        gradient(17, 80, '#fffcff', '#e5e6f4'), '#283860', 2.7);
      path('M-107 32Q-31 107 98 37L48 94L-82 86Z', '#b9c7e0');
      path('M-109 5Q-100 -51 -46 -66Q-94 -46 -109 5', '#7fafe0');
      path('M-77 -46Q-53 -70 -25 -63Q-21 -57 -34 -55Q-55 -56 -77 -46', '#91bae8');
      oval(-13, -61, 5, 3.7, '#a7caed');
      for (const x of [-52, 12]) {
        const y = x < 0 ? -12 : -9;
        oval(x - 1, y + 14, 13, 5.8, '#ee99a1');
        if (sleep < 0.84) {
          local(x, y, 0, 1, 1 - sleep, () => {
            oval(0, 0, 8.6, 12, '#121a3b');
            oval(0, 5, 6.4, 5.4, '#608bc9');
            oval(-2.2, -4.4, 3.8, 4.1, '#fff');
            oval(3.3, 5.5, 1.9, 1.9, '#e6f6ff');
          });
        } else line('M' + (x - 8) + ' ' + y + 'q8 9 17 0', '#161c3d', 4);
      }
      line('M-31 -5Q-21 7 -11 -4', '#202149', 3.6);
      path('M30 15Q48 23 70 12C70 28 48 50 29 46Q13 41 30 15',
        gradient(12, 46, '#506fb0', '#364581'), '#20264c', 3.5);
      path('M27 26Q27 46 54 34Q18 57 27 26', '#788fca');
      ctx.restore();
      // A small version of the blue side bow and diamond at her collar.
      local(52, -47, 0.29, 1, 1, () => {
        path('M-2 -2Q-30 -23 -32 -13Q-37 0 -30 13Q-27 20 -2 6Q21 22 26 14Q33 4 29 -12Q26 -23 -2 -2Z',
          gradient(-17, 19, '#81c4ee', '#428bca'), '#1c345c', 3.3);
        path('M-6 1Q-28 -8 -19 3L-7 5M3 0Q21 -8 18 0L4 5', '#326ba7');
        path('M-3 -9L6 1L-3 12L-12 1Z', '#f6d49e', '#23314f', 2);
        path('M-3 -5L2 1L-3 7L-8 1Z', '#419ed8');
      });
    }

    function prop({ item, x, y, angle, size, width, height }, p) {
      if (size < 0.01) return;
      const scale = item === 'hug' ? 0.84 + 0.16 * size : size;
      local(x, y, angle, scale * width, scale * height, () => {
        if (item === 'hug') {
          ctx.globalAlpha = size * size * (3 - 2 * size);
          whale(p.sleep);
        } else if (item === 'eat') {
          oval(0, 0, 59, 61, gradient(-57, 52, '#ffe699', '#d59346'), '#773d2d', 4);
          oval(0, -1, 47, 48, gradient(-47, 46, '#fbb34a', '#ffeaaa'), '#fff2bf', 4);
          path('M-28 -20H28M0 -20V26', null, '#a9692d', 12);
        } else {
          path('M-127 -54H127Q139 -54 139 -43V43Q139 54 127 54H-127Q-139 54 -139 43V-43Q-139 -54 -127 -54Z', '#fffaff', ink, 5);
          ctx.fillStyle = '#29335e';
          ctx.font = 'bold 38px "Noto Sans CJK SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('服务器繁忙', 0, 14);
        }
      });
    }

    return (p, { arms, toy }, winter) => {
      if (!winter) arms.forEach(sleeve);
      prop(toy, p);
      arms.forEach(a => hand(a, winter));
      if (winter) arms.forEach(winter.cuff);
    };
  }

  return { layout, create };
})();
