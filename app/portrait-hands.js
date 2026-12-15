// Hand rig in the source illustration's coordinate system. The same wrist
// drives the sleeve, the lace and the palm, even halfway through a gesture.
'use strict';

const PortraitHands = (() => {
  const { sin, cos, max, min, hypot, atan2 } = Math;
  const mix = (a, b, u) => a + u * (b - a);
  const sat = x => min(1, max(0, x));
  const ink = '#191a35';

  function layout(p) {
    // Blend the holds rather than switching the wrists to the next object
    // in one frame when an action is interrupted.
    const total = p.hug + p.eat + p.busy;
    const amount = sat(total);
    const weight = max(0.0001, total);
    const extent = (98 * p.hug + 135 * p.busy + 58 * p.eat) / weight;
    const drop = (37 * p.hug + 7 * (p.busy + p.eat)) / weight;
    const item = p.busy > p.eat && p.busy > p.hug ? 'busy' : p.hug > p.eat ? 'hug' : 'eat';
    const squeeze = p.grip * (0.7 + 0.3 * p.pose.breath);
    const toy = {
      item,
      x: 397 + 7 * p.look - 3 * p.hug,
      y: 651 - 153 * p.bite - 9 * p.chew - 5 * p.busy - 38 * p.hug - 5 * squeeze,
      angle: 0.035 * sin(2.2 * p.t) - 0.065 * p.sleep,
      size: sat((p[item] - 0.10) / 0.80) * sat((2 * p[item] - total) * 3),
      width: 1 - squeeze * 0.045,
      height: 1 + squeeze * 0.025,
    };
    // Contact points belong to the moving object, including its roll.
    const arms = [-1, 1].map(side => {
      const lift = side > 0 ? p.hello : 0;
      const point = side < 0 ? p.think : 0;
      const spread = max(p.stretch, p.tuck, p.carry);
      const x = side < 0 ? 287 : 502;
      let cx = x + side * (spread * 36 + p.swing * 19) + 66 * point;
      let cy = 610 - 67 * spread - side * p.swing * 26 - 76 * point
        - 31 * (p.joy + p.pet) + side * 33 * p.beat;
      let angle = -0.87 + 0.65 * spread + 0.45 * point;
      const ex = mix(x + side * (31 + 12 * spread), 570 + 5 * p.sweep, lift);
      const ey = mix(620 - spread * 19, 604 + 2.5 * p.sweep, lift);
      // Circular arc at constant radius, followed by a softer wrist turn.
      const forearm = 0.275 + 0.35 * p.sweep;
      const palm = forearm + 0.29 * p.wrist;
      const wristX = ex + 88 * sin(forearm);
      const wristY = ey - 88 * cos(forearm);
      angle = mix(angle, palm, lift);
      cx = mix(cx, wristX + 28 * sin(palm), lift) + 46 * lift * (1 - lift);
      cy = mix(cy, wristY - 28 * cos(palm), lift);
      const localX = side * extent * toy.width;
      const localY = drop * toy.height;
      cx = mix(cx, toy.x + localX * cos(toy.angle) - localY * sin(toy.angle), amount);
      cy = mix(cy, toy.y + localX * sin(toy.angle) + localY * cos(toy.angle), amount);
      angle = mix(angle, -1.31 - 0.16 * p.hug + side * toy.angle + p.bite * 0.57, amount);
      const open = side > 0 ? p.open * (1 - amount) : 0;
      const reach = 23 + 5 * open;
      return {
        side, x, ex, ey, cx, cy, angle, open,
        wx: cx - side * reach * sin(angle), wy: cy + reach * cos(angle),
        grasp: max(p.grip * p.hug, p.eat, p.busy) * (1 - open),
      };
    });
    return { toy, arms };
  }

  function create(ctx, { path, oval, pose, gradient }) {
    const line = (d, color, width) => path(d, null, color, width);
    function local(x, y, angle, w, h, draw) {
      pose(0, 0, angle, x, y, w, h, draw);
    }
    function sleeve({ x, side, ex, ey, wx, wy }) {
      // Short puffed upper sleeve. Both sections pivot around the same seam.
      const start = x + side * 5;
      const length = hypot(ex - start, ey - 571);
      local(start, 571, atan2(ey - 571, ex - start), 1, side, () => {
        const d = 'M0 0H' + length;
        line(d, ink, 75);
        line(d, gradient(-36, 33, '#404d77', '#232640'), 69);
        path('M-24 -18Q-16 -39 12 -30Q-1 -30 -12 -24L-4 -18Q-13 -23 -24 -18', '#536394');
        path('M-20 4Q-5 13 3 30L23 31Q10 28 -20 4', '#242944');
        path('M-12 8Q-4 15 20 19L3 20Z', '#44517f');
        path('M5 29Q29 21 41 10Q39 23 27 31', '#1f223b');
        line('M' + (length - 15) + ' -21q12 4 15 16', '#222741', 3);
      });
      const h = hypot(wx - ex, wy - ey);
      local(wx, wy, atan2(wx - ex, ey - wy), 1, 1, () => {
        const d = 'M0 0V' + h;
        line(d, ink, 68);
        const cloth = ctx.createLinearGradient(-31, 0, 32, 0);
        for (const [k, c] of [[0, '#293353'], [0.35, '#3e4b74'], [0.87, '#272d51'], [1, '#222542']]) {
          cloth.addColorStop(k, c);
        }
        line(d, cloth, 62);
        if (h > 35) {
          ctx.globalAlpha = sat((h - 35) / 16);
          path('M-30 21Q-32 33 -28 50L-26 56Q-25 49 -12 38L-26 44Q-16 31 0 34Z', '#536292');
          path('M-31 24Q-12 45 31 31L29 39Q6 46 -31 24', '#232644');
          path('M23 16Q33 26 18 ' + (h + 12) + 'L29 ' + h + 'L30 13Z', '#212540');
          path('M-26 ' + (h + 5) + 'q10 32 45 12q-24 7 -45 -12', '#222441');
        }
      });
    }

    function cuff() {
      // Piped navy band and the tiny four-point gold embroidery on the dress.
      path('M-36 3Q-39 19 -33 32Q1 50 34 31Q40 19 36 1Z',
        gradient(6, 41, '#1c213d', '#394267'), ink, 3.4);
      line('M-34 11Q-4 31 35 10M-33 28Q1 45 33 27', '#c9aa82', 1.9);
      path('M-7 29Q-1 28 0 21Q2 28 8 29Q2 30 0 36Q-1 31 -7 29Z', '#efcc92');
      for (const i of [-1, 1]) {
        oval(15 * i, 27, 1.9, 1.9, '#e8c896');
        line('M' + 22 * i + ' 25q' + 5 * i + ' -1 ' + 5 * i + ' -6', '#d2ac80', 2);
      }
      path('M-34 6Q-45 0 -36 -12Q-30 -25 -17 -17Q-6 -26 4 -18Q14 -27 24 -16Q41 -20 40 -5Q46 6 34 10Z',
        gradient(-19, 4, '#fffbff', '#b3adc6'), '#302439', 2.8);
    }

    function frill() {
      path('M-38 -4Q-29 4 -21 -2Q-13 -5 -10 4Q0 -1 6 5Q13 0 22 1Q25 -8 37 -6'
        + 'L34 10Q31 15 19 13Q11 20 2 17Q-10 20 -17 14Q-27 17 -34 10Z',
      gradient(-3, 17, '#f5eff8', '#fffaff'), '#51435f', 2.4);
      path('M-35 2L-26 12L-32 9Z M-21 0L-16 14L-22 9Z M-9 5L-3 17L-10 14Z M9 5L9 15L14 7Z M26 0L20 12L27 8Z', '#d5ccdc');
    }

    // Corresponding landmarks on the relaxed fist, the open palm and the
    // back of the gripping hand. Fingers extend without changing layers.
    function palm({ open: o, grasp: g }) {
      const at = (a, b, c) => a + o * (b - a) + g * (c - a);
      const pt = (x, y, a, b, u, v) => at(x, a, u) + ' ' + at(y, b, v) + ' ';
      const d = 'M-15 6C' + pt(-13, -8, -14, -10, -12, -9) + pt(-27, -10, -24, -13, -22, -11) + pt(-26, -25, -29, -24, -23, -25)
        // Thumb rotates behind the toy when she cups its belly.
        + 'C' + pt(-31, -35, -36, -33, -24, -31) + pt(-26, -43, -46, -39, -24, -33) + pt(-22, -42, -40, -45, -24, -37)
        + 'Q' + pt(-22, -42, -34, -51, -24, -39) + pt(-22, -42, -22, -37, -23, -40)
        // Four fingertips. The valleys stay above the first knuckles.
        + 'C' + pt(-23, -50, -25, -47, -22, -50) + pt(-13, -55, -38, -71, -11, -53) + pt(-11, -48, -28, -74, -11, -43)
        + 'Q' + pt(-11, -47, -21, -77, -11, -41) + pt(-11, -46, -12, -47, -11, -38)
        + 'Q' + pt(-11, -45, -9, -43, -11, -38) + pt(-11, -47, -10, -53, -11, -48)
        + 'C' + pt(-11, -58, -12, -65, -11, -61) + pt(3, -58, -11, -84, 2, -62) + pt(3, -49, -2, -84, 2, -51)
        + 'Q' + pt(3, -47, 6, -84, 2, -49) + pt(3, -45, 4, -50, 2, -38)
        + 'Q' + pt(3, -44, 5, -44, 2, -42) + pt(3, -48, 9, -53, 2, -52)
        + 'C' + pt(4, -58, 13, -66, 2, -65) + pt(17, -55, 16, -81, 16, -66) + pt(17, -45, 25, -77, 16, -53)
        + 'Q' + pt(17, -44, 32, -74, 16, -48) + pt(17, -42, 19, -44, 16, -39)
        + 'Q' + pt(17, -41, 18, -40, 16, -39) + pt(17, -43, 23, -45, 16, -49)
        + 'C' + pt(20, -49, 36, -63, 17, -61) + pt(29, -44, 49, -58, 29, -60) + pt(28, -34, 40, -43, 29, -48)
        + 'Q' + pt(28, -19, 31, -31, 30, -27) + pt(21, -13, 25, -19, 23, -17)
        + 'Q' + pt(13, -6, 14, -8, 16, -10) + '15 6Z';
      path(d, gradient(-50, 0, '#ffede1', '#ffddd1'), '#502c40', 3);
      ctx.save();
      ctx.clip(new Path2D(d));
      path('M-33 -24Q-10 2 24 -18L28 4H-26Z', '#f5b3ac');
      path('M-16 -9Q-7 -3 11 -6L15 7H-19Z', '#ffd3c4');
      ctx.globalAlpha = o;
      path('M-27 -36Q-8 -34 -8 -15Q-15 -30 -27 -36M-12 -39Q8 -38 16 -27Q8 -34 -12 -39', '#f8b7aa');
      oval(-16, -23, 6, 4, '#ffcfbd');
      ctx.globalAlpha = sat(1 - o);
      for (const [x, y] of [[-11, -46],[3, -45],[17, -42]]) {
        const start = mix(y, -40, g);
        line('M' + x + ' ' + start + 'q-1 5 1 ' + (9 + 5 * g), '#c77d77', 2.3);
      }
      ctx.globalAlpha = sat(1 - o - g);
      path('M-29 -24Q-26 -41 -16 -41Q-1 -41 -2 -35Q-3 -30 -14 -29Q-15 -24 -18 -22',
        '#ffe7d8', '#cd8983', 2.0);
      ctx.restore();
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
      local(x, y, angle, size * width, size * height, () => {
        if (item === 'hug') {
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

    return p => {
      const { arms, toy } = layout(p);
      arms.forEach(sleeve);
      prop(toy, p);
      for (const a of arms) {
        local(a.wx, a.wy, a.side * a.angle, a.side, 1, () => {
          cuff();
          palm(a);
          frill();
        });
      }
    };
  }

  return { layout, create };
})();
