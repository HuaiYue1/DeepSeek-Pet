// Vector art for the compact companion. The same paths are used for all
// sizes. Head, eyes and clothing turn independently around the vertical axis.
'use strict';

const Whale = (() => {
  const { sin, cos, abs, PI, max, min } = Math;
  const ink = '#182653', line = '#31468b', skinLine = '#a7575d', white = '#fffefd';
  const sides = [-1, 1];
  const lerp = (a, b, t) => a + (b - a) * t;
  const sat = n => min(1, max(0, n));

  function create(canvas) {
    const c = canvas.getContext('2d', { willReadFrequently: true });
    const joints = Companion.createPose();
    let p, sx = 0, sy = 0;
    const cache = new Map();

    function group(x, y, r, fx, fy, fn) {
      c.save();
      c.translate(x, y);
      if (r) c.rotate(r);
      c.scale(fx, fy);
      fn();
      c.restore();
    }
    function gradient(g, colors) {
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
      return g;
    }
    const tint = (y1, y2, ...colors) => gradient(c.createLinearGradient(0, y1, 0, y2), colors);
    const glow = (x, y, radius, ...colors) => gradient(c.createRadialGradient(x, y, 0, x, y, radius), colors);
    const steel = (y1, y2) => tint(y1, y2, '#495ca8', '#263571', '#1c2657');
    const satin = (y1, y2) => tint(y1, y2, '#d3d8f7', '#ffffff', '#f5f3ff', '#c5c5ea');
    const gold = (y1, y2) => tint(y1, y2, '#fff8b4', '#ffcf6b', '#dd8443');
    function path(d, fill, stroke, weight = 1.65) {
      const a = typeof d === 'string' ? new Path2D(d) : d;
      if (fill) { c.fillStyle = fill; c.fill(a); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = weight; c.stroke(a); }
      return a;
    }
    // Only immutable coordinates are cached. Animated outlines are ephemeral.
    function art(d, ...style) {
      if (!cache.has(d)) cache.set(d, new Path2D(d));
      return path(cache.get(d), ...style);
    }
    function oval(x, y, w, h, color, stroke, sw, r = 0) {
      const d = new Path2D();
      d.ellipse(x, y, w, h, r, 0, 2 * PI);
      path(d, color, stroke, sw);
    }
    function jewel(x, y, size) {
      oval(x, y, size, size * 1.12, gold(y - size, y + size), ink, 1.3);
      oval(x, y, size * 0.73, size * 0.84, tint(y - size, y + size, '#203576', '#0075da', '#89fbff'));
      oval(x - size * 0.28, y - size * 0.4, size * 0.23, size * 0.23, white);
    }
    function bow(x, y, angle, size, blue) {
      group(x, y, angle, size, size, () => {
        const fabric = blue ? tint(-13, 16, '#b6ffff', '#58ceff', '#3183e0') : steel(-16, 8);
        for (const i of sides) group(0, 0, 0, i, 1, () => {
          art('M2 1 Q9 6 19 26 L10 24 L6 29 Q5 19 1 5Z', fabric, ink, 1.4);
          art('M4 4 L11 22 L15 23 Q7 9 9 3Z', '#141d623d');
          art('M2 -4 C9 -9 19 -19 22 -13 Q26 -6 23 9 C21 16 11 9 2 4Z', fabric, ink, 1.6);
          art('M4 -2 Q13 -8 17 -5 Q9 -2 8 0 Q13 0 17 6 Q8 2 4 2Z', '#10195950');
          art('M8 -7 Q20 -17 21 -11 L19 -8 Q19 -13 8 -7Z', '#ffffffb0');
        });
        oval(0, 0, 5.6, 6.3, fabric, ink, 1.3);
        if (!blue) jewel(0, 0, 5.7);
      });
    }

    function backHair() {
      const w = p.hair, x = p.headX, y = p.headY;
      group(x, y, 0, 1, 1, () => {
        const wash = tint(75, 274, '#17215b', '#344d97', '#5288de', '#97e5ff');
        for (const i of sides) {
          group(0, 0, 0, i, 1, () => {
            const f = 0.80 * w * i, v = 5 * sin(p.t * 2.3 + i) + p.pose.hair[1] * 0.22 - abs(w) * 0.31;
            const bend = 1 - max(0, p.headTurn * i) * 0.46;
            c.transform(bend, 0, f / 158, 1 + v / 160, -f * 0.62, -v * 0.62);
            art('M-24 98 Q52 34 81 106 C92 141 81 157 117 184 Q135 195 142 177 Q145 202 112 203 C152 238 112 278 84 263 Q63 294 19 266 L-20 251Z', wash, ink, 2);
            art('M57 143 Q72 169 80 207 C92 245 130 225 113 209 C131 221 126 253 94 252 Q82 252 69 232 Q78 259 92 258 Q74 273 54 249Z', '#24387570');
            art('M79 135 Q89 165 114 184 Q130 196 138 186 Q129 204 111 194 Q93 183 79 135Z', '#83cbff');
            art('M63 127 C87 141 82 195 130 218 C157 232 145 257 132 255 C148 247 138 229 127 226 C117 222 113 222 99 209 Q120 242 98 259 Q83 269 73 257 C98 270 109 237 90 217 C73 195 76 161 63 127Z', tint(140, 260, '#253776', '#4382cf', '#8ad6ff', '#c1faff'), line, 1.3);
            art('M76 157 C96 220 132 211 144 236 M97 232 Q104 256 84 259', null, '#c8faff', 1.25);
            art('M90 167 C102 191 135 203 148 192 M88 199 Q104 216 106 230 C114 268 151 243 131 231', null, '#4377ba', 1.2);
            art('M56 209 C88 247 60 255 85 276 Q58 271 58 246 Q52 271 36 261Z', tint(209, 279, '#4f83c9', '#adefff'), line, 1.35);
          });
        }
      });
    }

    // Blue irises, clipped catchlights and eyelids. The iris moves before
    // the head and stays within the moving eyelids during a blink.
    function eye(i, x, y, width) {
      if (width < 0.06) return;
      const sad = p.key === 'sideeye', stunned = p.key === 'aha';
      const open = (1 - p.blink) * (sad ? 0.53 : 1);
      group(x, y, i * -0.026, width * i, 1, () => {
        const up = 5 * (1 - open) - 6 * max(p.joy, p.pet);
        const top = up - 18 * open;
        const end = up - open * 6;
        const arch = 7 * p.sleep - 7 * max(p.joy, p.pet) + 4 * (1 - open);
        art('M-14 -22 Q-2 -31 12 -25', null, '#754351', 2.1);
        if (open < 0.11) {
          path('M-15 2Q1 ' + (15 * p.sleep - 15 * max(p.pet, p.joy) + 4) + ' 17 1L21 -2', null, '#452339', 3.6);
          return;
        }
        const lid = 'M-17 ' + (up + open * 3) + ' Q-14 ' + (top + arch) + ' 2 ' + (top + arch)
          + ' Q14 ' + (top + arch) + ' 18 ' + end;
        if (open > 0.09) {
          c.save();
          const shape = path(lid + ' Q21 ' + (up + 15 * open) + ' 3 ' + (up + 16 * open)
            + ' Q-16 ' + (up + 19 * open) + ' -17 ' + (up + open * 3) + 'Z', tint(-16, 8, '#beafd2', white, white));
          c.clip(shape);
          if (p.busy > 0.55) {
            const spiral = new Path2D();
            for (let j = 0; j < 66; j++) spiral.lineTo(j * 0.21 * cos(j * 0.25 + p.t * 5), j * 0.21 * sin(j * 0.25 + p.t * 5));
            path(spiral, null, '#482845', 2.9);
          } else {
            const r = stunned ? 0.7 : 1;
            group((sad ? -6 : 4.7 * p.glanceX + 1.9 * sin(p.headTurn)) * i - 1.2, 3.5 * p.glanceY - 3 * p.think + 0.7, 0, r, r, () => {
              oval(0, -1, 13.55, 17.6, tint(-13, 17, '#131737', '#283988', '#347af0', '#87ecff'), '#242243', 1.45);
              oval(0, -1, 6.6, 10, tint(-3, 8, '#111635', '#154ab2'));
              art('M-12 3 Q-7 14 0 9 Q8 13 12 3 Q10 15 0 16 Q-9 15 -12 3Z', '#7ceaff');
              oval(0, 12.8, 5.6, 2.7, '#ddffff');
              oval(i * -5, -8.4, 4.1, 4.2, white);
              oval(i * -9, -2, 1.7, 1.7, '#bbe7ff');
              oval(i * 8, 4, 2.15, 2.3, white);
              oval(i * 6, -10, 1.25, 1.25, '#90baff');
            });
          }
          c.restore();
          path('M0 ' + (up + 16 * open) + ' Q10 ' + (up + 17 * open) + ' 14 ' + (up + 12 * open), null, '#874a53', 1.25);
        }
        path(lid + ' l6 -6 q-1 8 -6 11', null, '#452339', 3.4);
        path('M-14 ' + (up - 5 * open) + ' Q-3 ' + (top + arch - 7 * open) + ' 17 ' + (end - 1) + ' l2 -7 l3 10 Q9 ' + (top + arch - 3 * open) + ' -14 ' + (up - 5 * open) + 'Z', '#452339');
      });
    }

    function face() {
      const yaw = sin(p.headTurn), pitch = p.focus * 5 + p.sleep * 5;
      const front = 50 * yaw;
      const cheeks = 'M-75 99 Q-78 159 ' + (front - 38 - 21 * yaw) + ' 175 Q' + front + ' 191 ' + (front + 38 - 21 * yaw)
        + ' 175 Q80 159 75 99 Q60 38 0 44 Q-64 37 -75 99Z';
      path(cheeks, tint(85, 178, '#efad9d', '#ffe0ce', '#fff0df', '#fff2e6'), skinLine, 1.7);
      c.save();
      c.clip(new Path2D(cheeks));
      for (const i of sides) {
        const away = sat(i * yaw);
        const scale = 1 - away ** 2 * 1.15 - 0.10 * abs(yaw);
        const cx = front + i * (31 - 4 * yaw ** 2);
        const cy = 125 + pitch;
        if (scale > 0) {
          group(cx + i * 9, cy + 17, 0, scale, 0.55, () => {
            oval(0, 0, 23, 23, glow(0, 0, 23, '#ff786eaa', '#ff969300'));
            for (let k = -1; k < 2; k++) {
              group(k * 5, 0, 0.28, 1, 1, () => art('M0 -4V4', null, '#e77c81aa', 1.55));
            }
          });
          eye(i, cx, cy, scale);
        }
      }
      group(front * 1.16, 156 + pitch - 2.2 * p.chew, 0, 1 - 0.22 * abs(yaw), 1, () => {
        oval(0, -11.4, 1.35, 0.8, '#efa58e');
        if (p.key === 'aha' || p.think > 0.5 || p.sleep > 0.48) {
          oval(0, 1, p.key === 'aha' ? 4.2 : 2.6, p.key === 'aha' ? 5.6 : 2.2, '#bd5260', '#772e49', 1.4);
        } else if (p.key === 'sideeye') art('M-6 1 H6', null, '#863b49', 1.9);
        else if (p.busy > 0.5) art('M-10 2Q-7 -3 -4 0T2 0T9 1', null, '#87333f', 2);
        else if (max(p.joy, p.hello, p.bite) > 0.23) {
          group(0, -2, 0, 1, max(p.joy, p.hello, p.bite * (1 - 0.77 * p.chew)), () => {
            art('M-10 0Q0 3 10 0Q7 15 0 14Q-8 14 -10 0Z', '#ae4459', '#6a2b42', 1.45);
            art('M-6 8Q-2 4 6 8Q0 18 -6 8Z', '#ff9fa0');
            art('M-8 1L-5 5L-2 2Z', white);
          });
        } else art('M-8 0Q-4 5 0 2Q4 5 8 0', null, '#933e47', 1.8);
      });
      c.restore();
    }

    function head() {
      const q = sin(p.headTurn);
      const fore = q * 50;
      const root = q * 20;
      const flick = 0.05 * sin(p.t * 2.9) + p.pose.ahoge * 0.36;
      group(p.headX, p.headY + 148, p.headTilt, 1, 1, () => {
        c.translate(0, -148);
        for (const i of sides) {
          group(i * 69 - 32 * q, 105 + p.sleep * 5, i * (0.08 * sin(3 * p.t + i) + p.sleep * 0.36 - p.pet * 0.28),
            i * (1 - 0.56 * sat(i * q)), 1, () => {
              art('M-3 -13C17 -16 31 15 65 18Q55 29 45 29Q43 35 34 34Q32 40 22 38Q20 45 0 40L-9 26Z', satin(17, 41), ink, 2);
              art('M-5 -14Q12 -17 27 1Q46 17 65 18Q13 35 -7 18Z', steel(-13, 26), ink, 1.65);
              art('M12 -6Q26 10 50 16Q28 16 12 -6Z', '#607dcc');
            });
        }
        art('M-79 144C-108 49 -45 24 1 24C61 20 105 68 81 144Q71 164 50 172H-46Q-74 161 -79 144Z', steel(30, 151), ink, 2.25);
        group(root, 34, flick, 1, 1, () => {
          art('M2 0C-5 -52 -78 -22 -51 -1C-74 -18 -10 -44 -3 1Z', tint(-30, 0, '#71bbff', '#3155b3'), '#213473', 1.7);
          art('M-45 -17Q-31 -26 -15 -19', null, '#a2dfff', 1.5);
        });
        face();
        // Tapered side locks conceal the far cheek as the face rotates.
        for (const i of sides) {
          const near = sat(-i * q), far = sat(i * q);
          group(0, 0, 0, i, 1, () => {
            const sx = 48 - 36 * near + 22 * far;
            const tip = 53 - 30 * near + 24 * far + i * p.hair * 0.13;
            const inner = 69 - 45 * near + 7 * far;
            path('M' + sx + ' 53 Q93 56 87 115 C84 150 ' + (tip - 5) + ' 173 ' + (tip + 4) + ' 192 Q'
              + (tip + 9) + ' 201 ' + (tip + 18) + ' 194 Q' + (tip + 9) + ' 211 ' + (tip - 3)
              + ' 200 C' + (tip - 23) + ' 184 ' + (tip + 7) + ' 161 ' + (tip + 5) + ' 150 Q'
              + (tip - 5) + ' 159 ' + (tip - 11 + 10 * far) + ' 150 C' + (inner + 6) + ' 152 '
              + inner + ' 107 ' + sx + ' 53Z',
            tint(60, 202, '#2f4694', '#456fc2', '#3661b0', '#8cdcff'), ink, 1.6);
            path('M' + (inner + 11) + ' 99Q85 122 ' + tip + ' 171 Q' + (tip + 27) + ' 131 ' + (inner + 11) + ' 99Z', '#82c2ff80');
            path('M82 82 C99 148 ' + (tip - 21) + ' 172 ' + (tip - 4) + ' 201', null, '#7fc3fa', 1.3);
          });
        }
        // The fringe fans out from the crown. Its part travels less than
        // the nose so the near temple becomes visible at three quarters.
        const b = fore * 0.88;
        const rim = 72 - q * q * 15;
        const fringe = 'M-86 109C-90 44 -45 26 ' + root + ' 27 Q89 19 87 108 Q' + (b + rim * (1 - 0.48 * q)) + ' 95 ' + (b + 20)
          + ' 70 Q' + (b + 20) + ' 98 ' + (b + 6) + ' 106 L' + (b + 9) + ' 94 Q' + (b + 7) + ' 113 ' + (b - 2)
          + ' 116 Q' + (b - 20) + ' 109 ' + (b - 31) + ' 81 Q' + (b - 40) + ' 104 ' + (b - 49)
          + ' 107 L' + (b - 48) + ' 99 Q' + (b - 57) + ' 120 -83 124Z';
        c.save(); c.translate(0, 4); path(fringe, '#a14f5755'); c.restore();
        path(fringe, tint(30, 119, '#20306b', '#3b5dae', '#5986e0', '#304895'), '#1e306a', 1.7);
        c.save();
        c.clip(new Path2D(fringe));
        group(root, 28, 0, 1, 1, () => {
          c.transform(1, 0, (b - root) / 80, 1, 0, 0);
          art('M-2 9Q-37 37 -1 85Q-16 60 -2 9 M4 14Q0 55 9 61Q10 48 4 14 M16 16Q26 58 68 72Q38 56 16 16 M-27 13Q-27 69 -63 84Q-39 57 -27 13', '#17276460');
          art('M-26 15 C-48 27 -39 77 -1 86 M-2 8Q-18 31 3 72 M9 10Q5 31 23 53 M19 11C42 20 41 62 85 69 M-32 14 Q-71 34 -71 87', null, '#273d86', 1.15);
          art('M-75 52Q-44 25 -17 36L-9 32L-2 37L13 34L26 38L24 34Q56 34 74 61Q54 48 39 51L36 45L31 49L20 47L16 52L12 45L3 48L-8 45L-12 49L-22 44L-27 50L-32 46L-49 52L-48 48Z', '#83b5ff73');
          art('M-58 48L-43 40L-48 45Z M-33 41L-27 38L-30 47Z M-24 39Q-21 51 -14 60L-21 40Z M7 36L12 43L9 43Z M44 44L54 46L60 52Z', '#b6e3ff9c');
          art('M-20 19Q-27 53 -7 73 M15 23Q27 52 41 57 M-39 21Q-56 47 -54 57', null, '#80c0ffa1', 1.25);
        });
        c.restore();
        // Pleated white headdress follows the skull, not the eyes.
        for (const i of sides) group(0, 0, 0, i, 1, () => {
          art('M0 24Q73 21 89 91L84 99Q70 37 0 38Z', satin(20, 93), ink, 1.6);
        });
        for (let j = -6; j <= 6; j++) {
          const a = j * 0.209;
          group(80 * sin(a), 105 - 75 * cos(a), a, 1, 1, () => {
            art('M-8 7L-12 -4Q-9 -14 -3 -10Q4 -15 11 -7L8 7Q0 4 -8 7Z', satin(-11, 8), '#575486', 1.1);
            art('M-8 -6L-4 6L-8 6ZM4 5L7 -5L7 6Z', '#bbbfe46b');
          });
        }
        group(42 + 39 * q, 86 - 8 * abs(q), -0.48 + q * 0.25, max(0.26, 1 - sat(q) * 0.8), 1, () => {
          art('M-10 -3H10V3H-10Z', gold(-3, 3), '#94602b', 1.1);
          art('M-7 -1H6', null, white, 0.9);
        });
        bow(83 + 10 * q, 92 + q * 9, 0.18 + flick, 0.85 * (1 - 0.74 * sat(q)), true);
      });
    }

    function tail() {
      const wave = sin(p.t * (2.8 + p.pet * 3)) * 0.08 + p.pose.tail * 0.75;
      // Curl behind the skirt before emerging on the other side.
      const side = Math.tanh(p.tail * 2.3);
      if (abs(side) < 0.12) return;
      group(p.waistX, 260 + p.waistY, wave - 0.16 * side * p.dirWeight - 0.09 * p.sit * side, side * 0.95, 1 - 0.34 * p.sit, () => {
        art('M0 0C42 -9 44 65 101 68Q143 70 142 19Q157 47 137 75C101 121 42 109 -3 54Z',
          tint(8, 100, '#192658', '#314594', '#558bdd'), ink, 2.3);
        art('M0 43C62 116 116 102 137 75C103 119 40 106 -2 54Z', '#abcdfc');
        art('M84 77 Q119 84 132 64 M70 73L76 75', null, '#84bdff', 2.8);
        group(142, 26, wave * 2 + 0.08 * sin(p.t * 4), 1, 1, () => {
          art('M-1 15C-10 -5 -46 18 -60 -24Q-42 -14 -26 -21Q-8 -26 -2 -7C-4 -39 22 -31 21 -66Q57 -34 29 -12Q7 3 7 15',
            tint(-57, 18, '#253573', '#4469c8', '#263a7a'), ink, 2);
          art('M23 -58Q43 -35 21 -16Q35 -36 23 -58 M-52 -19Q-33 0 -9 -5Q-26 -2 -52 -19', '#83beff');
        });
      });
    }

    // Knees are solved from the planted shoe and hip, with the forward
    // component projected onto the horizontal axis for a side view.
    function leg(i) {
      const f = p.feet[i > 0 ? 1 : 0], yaw = sin(p.turn);
      const x = p.waistX + i * 19 * cos(p.turn), y = 267 + p.waistY;
      const dx = f.x - x, dy = f.y - y, d = max(1, Math.hypot(dx, dy));
      const bend = Math.sqrt(max(0, 57 ** 2 - d * d / 4)) * (0.80 * yaw + 0.055 * i);
      const kx = x + dx * 0.5 + bend * dy / d, ky = y + dy * 0.5 - bend * dx / d;
      const near = i * yaw < 0;
      const color = tint(296 + p.waistY * 0.4, 385, '#d68988', near ? '#ffd8c4' : '#ffcdb8', '#fff1e0');
      function tube(a, b, w, h) {
        path('M' + (x - a) + ' ' + y + ' L' + (kx - b) + ' ' + ky + ' Q' + (kx - w) + ' ' + (ky + 10)
          + ' ' + (f.x - h) + ' ' + f.y + ' H' + (f.x + h) + ' Q' + (kx + w) + ' ' + (ky + 10)
          + ' ' + (kx + b) + ' ' + ky + ' L' + (x + a) + ' ' + y + 'Z', color, skinLine, 1.35);
      }
      tube(15, 12, 14, 8.5);
    }

    function shoe(i) {
      const yaw = sin(p.turn);
      const f = p.feet[i > 0 ? 1 : 0];
      group(f.x, f.y, f.roll, 1, 1, () => {
        const side = yaw * 13;
        oval(0, 1, 11.2, 17, satin(-14, 10), line, 1.5);
        art('M-11 -16Q-2 -10 11 -16L15 -9Q14 -5 10 -6Q7 -1 3 -4Q-2 0 -6 -4Q-15 -3 -14 -9Z', satin(-16, -3), '#695680', 1.15);
        art('M-9 -13L-10 -7M-3 -11L-4 -5M6 -12L8 -7', null, '#bdb9de', 1.1);
        const toe = side * 0.63;
        const radius = 17.7 + abs(yaw) * 5;
        group(toe, 7, 0, radius / 18, 1, () => {
          art('M-17 2Q-19 12 -13 13H13Q19 12 17 0Z', '#192143', '#151933', 1.6);
          art('M-17 1C-17 -15 -10 -14 0 -11Q16 -16 17 1C21 15 -21 15 -17 1Z', steel(-9, 11), ink, 1.85);
          oval(-toe * 0.68, -5, 9.25, 6.1, '#e0edff', ink, 1.35);
          path('M' + (-toe * 0.68 - 10) + ' -7 q10 -2 20 0', null, ink, 3.5);
          oval(i * 10 - toe * 0.68, -5.4, 2.65, 3.3, gold(-9, -2), '#ae643c', 1);
          oval(4, 4, 6, 1.65, '#82adf8', null, 0, -0.15);
        });
      });
    }

    function frill(x, y, rotation, size) {
      group(x, y, rotation, size, size, () => {
        art('M-9 -3L-11 8Q-9 12 -5 10Q-1 15 4 11Q10 12 11 7L8 -3Z', satin(-2, 13), '#66618c', 1);
        art('M-6 -1L-7 9L-3 0M4 -1L7 9L7 1', '#b1afdb9e');
      });
    }

    function whaleMark(x, y, size, color) {
      group(x, y, 0, size, size, () => {
        art('M-15 3C-13 -11 3 -10 6 0Q10 4 12 -3Q6 -4 10 -10Q14 -9 15 -6Q18 -10 22 -9Q22 -3 16 -2C14 14 -6 13 -15 5Z', color);
        oval(-9, 1, 1.5, 1.5, white);
        art('M-4 -9Q-6 -14 -11 -11Q-10 -17 -4 -14Q-5 -21 -2 -19Q2 -18 -3 -13Q5 -18 5 -12Q-2 -14 -4 -9Z', color);
      });
    }

    function dress() {
      const yaw = sin(p.turn), end = 43 * yaw;
      const hem = p.hem * 0.6;
      group(p.waistX, 232 + p.waistY, 0, 1 + p.sit * 0.19, 1 - 0.06 * p.sit - 0.15 * p.tuck, () => {
        c.transform(1, 0, hem / 72, 1, 0, 0);
        // A curved hem, individual flounces and the gold wave embroidery.
        for (let i = -7; i <= 7; i++) {
          const a = i * 0.185;
          frill(91 * sin(a), 48 + 37 * cos(a), -a * 0.66, 1.02);
        }
        art('M-37 -9C-70 3 -62 35 -92 57Q-87 74 -52 81Q0 98 53 82Q82 75 92 57C62 33 72 4 37 -9Z', tint(-8, 91, '#1a2250', '#405299', '#314082', '#171e50'), ink, 2);
        for (const i of sides) group(0, 0, 0, i, 1, () => {
          art('M33 7Q52 49 42 83Q56 52 44 19L60 77Q54 24 33 7M53 11Q69 53 78 69Q66 33 53 11', '#1b215d8c');
          art('M39 13Q45 25 45 34L50 54Q52 29 39 13M53 15L66 58L63 39Z', '#7184bf69');
          art('M-1 83Q58 83 86 58', null, '#ffda80', 1.4);
          art('M10 82Q30 79 33 73Q35 68 30 69Q27 70 30 72M34 77C47 85 61 68 52 62C45 57 41 66 47 67Q51 68 50 64M55 74Q66 65 62 58Q61 54 65 55C71 58 64 65 70 64', null, '#ffda80', 1.15);
          art('M36 58L38 63L43 65L38 66L36 71L34 66L30 65L34 63Z M69 47L71 51L75 53L71 54L69 58L67 54L64 53L67 51Z', '#ffe29a');
        });
        group(0, 0, 0, 1, 1, () => {
          c.transform(1 - 0.36 * yaw ** 2, 0, 0.27 * yaw, 1, end * 0.78, -9 * yaw ** 2);
          for (let i = -5; i <= 5; i++) {
            const a = 0.34 * i;
            frill(39 * sin(a), 25 + 39 * cos(a), -a, 0.8);
          }
          art('M-27 -5Q-48 17 -38 43Q-28 70 0 65Q30 68 38 43Q48 20 27 -5Z', satin(-5, 83), '#676390', 1.5);
          art('M-26 1 Q-17 19 8 9Q-8 31 -26 1 M-34 18Q-43 46 -16 56Q-35 46 -34 18 M28 8 Q30 38 9 61Q35 53 28 8', '#d9daf35c');
          whaleMark(15, 46, 0.63, '#354d9f');
        });
      });
      group(p.waistX, 236 + p.waistY, p.tilt, 1, 1, () => {
        art('M-32 0L-45 -41Q-39 -59 -17 -59H17Q40 -59 45 -41L32 0Z', steel(-53, -2), ink, 2);
        group(22 * yaw, 0, 0, 1 - 0.35 * yaw ** 2, 1, () => {
          for (const i of sides) for (let j = 0; j < 3; j++) frill(i * (22 + j * 3), -24 - j * 11, -i * 1.38, 0.77);
          art('M-28 -51Q-19 -27 -17 -12H17Q19 -27 28 -51Z', satin(-54, -5), '#545384', 1.2);
          for (let j = 0; j < 2; j++) oval(0, -32 + j * 9, 2.4, 2.4, ink);
          bow(0, -50, -0.04, 0.86, false);
        });
        art('M-36 -16Q1 -13 36 -16L34 0Q0 9 -34 0Z', steel(-23, -1), ink, 1.65);
        for (const i of sides) for (let j = 0; j < 2; j++) {
          const x = 25 * yaw + i * 18 * cos(p.turn);
          oval(x, -11 + 9 * j, 2.65, 2.9, gold(-15 + 9 * j, -8 + 9 * j), ink, 0.7);
        }
        art('M-36 0Q-4 4 36 0L38 6Q0 13 -38 6Z', satin(-4, 9), '#605888', 1);
      });
    }

    function heldItem() {
      const amount = max(p.hug, p.busy, p.eat);
      const coin = p.eat === amount;
      return {
        amount, coin,
        x: p.waistX + 31 * sin(p.turn),
        y: p.waistY + 249 - 17 * p.eat - 67 * p.bite - 4 * p.chew - 19 * p.busy - 15 * p.hug,
        w: coin ? 21 : p.busy > p.hug ? 51 : 40,
      };
    }

    function prop(item) {
      const { x, y, amount, coin } = item;
      const size = sat((amount - 0.21) * 1.36);
      if (!size) return;
      group(x, y + 12 * (1 - size), 0.045 * sin(1.6 * p.t), size, size, () => {
        if (coin) {
          oval(0, 0, 22, 23, gold(-22, 18), '#9e5730', 2.1);
          oval(0, -1, 17, 18, gold(17, -18), '#fff29d', 1.85);
          whaleMark(0, 2, 0.7, '#a05829');
        } else if (p.busy > p.hug) {
          art('M-51 -21H51Q57 -21 57 -15V17Q57 23 51 23H-51Q-57 23 -57 17V-15Q-57 -21 -51 -21Z', white, ink, 2.6);
          c.textAlign = 'center';
          c.font = 'bold 16px "Noto Sans CJK SC", sans-serif';
          c.fillStyle = ink;
          c.fillText('服务器繁忙', 0, 6);
        } else {
          // The sleeping companion cradles a miniature of her apron whale.
          art('M27 -8Q48 10 49 -18Q27 -20 33 -39Q45 -40 52 -27Q61 -40 76 -34Q73 -16 56 -16Q53 18 23 19Z', steel(-28, 10), ink, 2);
          oval(-3, 0, 44, 32, tint(-31, 32, '#84eaff', '#4282ee', '#3453b5'), ink, 2.1);
          art('M-42 8Q-21 2 -4 11Q16 20 36 11Q31 29 -2 31Q-32 31 -42 8Z', '#daeefe');
          oval(-25, -1, 3.3, 4, ink);
          oval(-26, -2, 1.3, 1.3, white);
          oval(-32, 4, 4, 2, '#ffafa1');
          art('M-17 -20Q-6 -30 8 -23', null, '#cdfaff', 3.6);
          art('M3 4Q4 23 19 19Q25 17 16 8', '#437edc', ink, 1.5);
        }
      });
    }

    function arm(i, item) {
      const yaw = sin(p.turn), wave = i > 0 ? p.hello : 0;
      const point = i < 0 ? p.think : 0;
      const raise = sat(p.carry + p.tuck + p.stretch + 0.4 * p.joy + p.fall);
      const x = p.waistX + 36 * i * cos(p.turn) + 42 * p.tilt;
      const y = 197 + p.waistY + 36 * i * sin(p.tilt);
      const swing = -i * p.swing;
      let hx = x + i * (26 + 13 * p.sit) * cos(p.turn) + swing * (p.run ? 53 : 39) + 12 * yaw;
      let hy = y + 76 - abs(swing) * (p.run ? 21 : 11);
      hx = lerp(hx, x + i * 65, raise) + 11 * p.beat;
      hy = lerp(hy, y + 11 - 40 * p.stretch - 21 * p.tuck, raise) + 25 * p.beat * i;
      hx = lerp(hx, x + 58 + 56 * p.pose.wave, wave);
      hy = lerp(hy, y - 32 + 9 * abs(p.pose.wave), wave);
      hx = lerp(hx, p.headX - 14, point);
      hy = lerp(hy, p.headY + 178, point);
      hx = lerp(hx, item.x + i * item.w, item.amount);
      hy = lerp(hy, item.y + 5, item.amount);
      const dx = hx - x, dy = hy - y;
      const d = max(1, Math.hypot(dx, dy));
      const flex = Math.sqrt(max(0, 43 ** 2 - d * d * 0.25));
      // Elbows point away from the body when she hugs or waves, behind
      // her when she runs. Forearm depth changes before the wrist crosses.
      const ex = (x + hx) / 2 + flex * ((1 - p.dirWeight) * i * 0.62 - yaw * 0.58 * p.dirWeight);
      const ey = (y + hy) / 2 + flex * (0.73 + 0.22 * wave);
      function tube(ax, ay, bx, by, upper) {
        group(ax, ay, Math.atan2(ay - by, bx - ax) * -1 - PI / 2, 1, max(0.25, Math.hypot(bx - ax, by - ay) / 42), () => {
          if (upper) {
            art('M-11 -5C-20 2 -23 21 -14 27Q-8 33 -10 42L10 42Q9 35 15 27C23 11 16 -18 -11 -5Z', steel(-2, 39), ink, 1.7);
            art('M-12 4Q-16 17 -12 22 M-8 17L-5 27', null, '#6d85c3', 1.9);
          } else {
            art('M-9 -4Q-12 2 -14 29L14 29Q12 11 9 -4Q3 -8 -9 -4Z', steel(12, 38), ink, 1.75);
            art('M-14 23H14L17 35H-17Z', steel(20, 34), ink, 1.7);
            art('M-14 25H14M-15 33H15', null, '#f4c278', 1.4);
            frill(-7, 35, 0.12, 0.75);
            frill(7, 35, -0.12, 0.75);
          }
        });
      }
      tube(x, y, ex, ey, true);
      return () => {
        tube(ex, ey, hx, hy, false);
        const rot = Math.atan2(hy - ey, hx - ex) - PI / 2 + p.pose.wrist * wave;
        group(hx, hy, rot, i, 1, () => {
          if (max(wave, p.stretch, p.tuck) > 0.48) {
            art('M-6 -2Q-9 0 -12 6Q-15 12 -10 11L-7 9L-7 18Q-6 22 -3 19L-2 11L-1 21Q2 25 4 20L4 11L6 18Q10 21 10 16L9 9Q15 17 14 9Q11 3 7 -2Z', '#ffe2cd', skinLine, 1.5);
          } else {
            art('M-7 -2Q-15 5 -11 10L-8 10C-7 20 8 18 10 9Q12 3 6 -2Z', tint(0, 17, '#ffd3bd', '#fff0e1'), skinLine, 1.5);
            art('M-8 10Q-9 6 -5 5', null, '#cd8177', 1.2);
          }
        });
      };
    }

    function paint() {
      const far = p.turn > 0 ? 1 : -1;
      const item = heldItem();
      tail();
      backHair();
      leg(far); leg(-far);
      const farArm = arm(far, item);
      const behind = sat((abs(p.turn) - 0.30) * 2.3) * (1 - max(item.amount, p.hello));
      if (behind > 0) farArm();
      dress();
      shoe(far); shoe(-far);
      const nearArm = arm(-far, item);
      head();
      prop(item);
      if (behind < 1) {
        c.globalAlpha = 1 - behind;
        farArm();
        c.globalAlpha = 1;
      }
      nearArm();
    }

    function render(m, dt, input) {
      p = Companion.step(joints, m, dt, input);
      const ratio = min(3, max(1.25, window.devicePixelRatio || 1));
      const w = Math.round(input.width * 1.48 * ratio);
      const h = Math.round(input.height * 1.24 * ratio);
      if (w !== canvas.width || h !== canvas.height) {
        canvas.width = w;
        canvas.height = h;
        c.lineCap = 'round';
        c.lineJoin = 'round';
      }
      sx = w / 1.48;
      sy = h / 1.24;
      c.resetTransform();
      c.clearRect(0, 0, w, h);
      c.setTransform(sy / 400, 0, 0, sy / 400, w / 2, sy * (0.18 - p.rise / 400));
      paint();
      return p;
    }
    // The final alpha covers the displaced hands, fins and hair as well as
    // the body. No stale hit mask from the original full-size portrait.
    function hit(u, v) {
      const x = Math.floor(sx * (u + 0.24)), y = Math.floor(sy * (v + 0.18));
      return x >= 0 && y >= 0 && x < canvas.width && y < canvas.height
        && c.getImageData(x, y, 1, 1).data[3] > 40;
    }
    function headAt(u, v) {
      return p && Math.hypot(((u - 0.5) * 272 - p.headX) / 80,
        (v * 400 + p.rise - 88 - p.headY) / 60) < 1;
    }
    return { render, hit, headAt };
  }
  return { create };
})();
