// Rig for the round-handed whale. All landmarks are in the 921-pixel
// character square, with the top of the square at row 563 of the source.
// The source remains untouched. Build small independent textures once.
'use strict';

const Portrait = (() => {
  const W = 921, H = 922, CX = 412, GROUND = 895, UNIT = 957;
  const PAD = 1.70;
  const { sin, cos, abs, max, min, PI } = Math;
  const sat = x => max(0, min(1, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ink = '#16152d';

  function surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  // The outline encloses the apron and headdress. Flood only from known
  // outside regions, including the negative space in the hair and tail.
  function matte(data) {
    const size = W * H, queue = new Int32Array(size), outside = new Uint8Array(size);
    let read = 0, write = 0;
    function visit(i) {
      if (outside[i]) return;
      const k = i * 4;
      if (min(data[k], data[k + 1], data[k + 2]) < 166) return;
      outside[i] = 1;
      queue[write++] = i;
    }
    for (const [x, y] of [[5, 10], [102, 565], [726, 531], [752, 719],
      [36, 663], [82, 683], [766, 630], [144, 337], [234, 71], [403, 870]]) visit(y * W + x);
    while (read < write) {
      const n = queue[read++];
      if (n % W) visit(n - 1);
      if (n % W < W - 1) visit(n + 1);
      if (n >= W) visit(n - W);
      if (n < size - W) visit(n + W);
    }
    for (let n = 0; n < size; n++) {
      const k = 4 * n;
      if (outside[n]) {
        data[k + 3] = 0;
      } else if (outside[n - 1] || outside[n + 1] || outside[n - W] || outside[n + W]) {
        const v = min(data[k], data[k + 1], data[k + 2]);
        // Unmatte the white fringe on a dark desktop.
        const a = sat((216 - v) / 185);
        for (let j = k; j < k + 3; j++) data[j] = 255 - (255 - data[j]) / a;
        data[k + 3] = Math.round(255 * a);
      }
    }
  }

  const crown = 'M183 0H381L373 60Q368 84 355 94Q354 71 343 59L282 48L194 108Z';
  const left = 'M290 539Q260 561 242 592L232 631Q248 650 230 658L188 707L166 728Q161 764 224 806L285 836';
  const hands = [
    'M231 610Q237 582 265 581Q297 575 313 594Q327 617 310 636Q290 665 256 658Q223 650 231 610Z',
    'M474 600Q486 571 526 582Q556 584 566 621Q564 655 527 657Q493 651 478 633Q468 620 474 600Z',
  ];

  function layers(image) {
    if (image.width !== W || image.height !== 2048) throw Error('Unexpected whale portrait dimensions');
    const frame = surface(W, H);
    const ctx = frame.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 563, W, H, 0, 0, W, H);
    const rgba = ctx.getImageData(0, 0, W, H);
    matte(rgba.data);
    ctx.putImageData(rgba, 0, 0);
    const result = {};
    const part = (key, x, y, w, h, shape, cuts = [], backing = null) => {
      const layer = surface(w, h);
      const g = layer.getContext('2d');
      g.translate(-x, -y);
      if (backing) backing(g);
      g.save();
      g.clip(new Path2D(shape));
      if (cuts.length) g.clip(new Path2D('M0 0H921V922H0Z ' + cuts.join(' ')), 'evenodd');
      g.drawImage(frame, 0, 0);
      g.restore();
      result[key] = { canvas: layer, x, y };
    };
    const fill = (g, path, color) => {
      g.fillStyle = color;
      g.fill(new Path2D(path));
    };
    part('tuft', 188, 0, 195, 100, crown);
    part('head', 22, 30, 810, 515,
      'M10 0H842V458H729L709 437Q656 429 636 401Q638 448 604 468L609 458Q598 479 570 484L579 472'
      + ' Q551 491 518 497Q483 522 438 526Q396 531 352 527Q290 526 259 506L248 489Q201 492 174 459L169 473Q153 460 151 448L133 459L115 463L72 470H10Z', [crown], g => {
        fill(g, 'M298 81Q359 45 405 69L428 118H308Z', '#fdfaff');
      });
    part('tail', 489, 541, 430, 323,
      'M559 832Q637 791 699 800L742 767L746 749L725 739Q770 741 785 703L756 688Q793 664 799 633L807 580L915 543V875H555Z',
      [], g => {
        // Continue the part of the tail concealed by the skirt and curls.
        fill(g, 'M503 753Q605 795 704 732Q754 749 782 710L795 638L814 643L795 728L746 795Q669 869 532 805Z', '#455282');
        fill(g, 'M557 806Q593 814 629 813L601 838L552 816Z', '#697aa9');
        fill(g, 'M757 686L788 703L800 622L777 611Z', '#455282');
      });
    // Extra hair behind the neck and sleeves covers the area hidden in
    // the resting drawing, allowing the head to pivot without opening seams.
    part('hairL', 4, 398, 410, 415,
      'M3 480L134 472L148 452L162 459L247 494L260 521L290 540Q260 561 242 592L232 631Q248 650 230 658L188 707L166 728L179 765L179 805H2Z',
      [], g => fill(g, 'M154 420Q150 469 129 495L160 515L175 741L258 702L319 573L376 472Z', '#40598e'));
    part('hairR', 390, 377, 422, 430,
      'M534 501L585 473L622 413L650 426L706 437L794 471L799 635Q795 667 756 688L736 702Q732 735 713 744Q707 782 748 763Q744 792 706 787L684 797L655 763L656 731L633 707L615 668L572 635L561 590Q536 546 508 532Z',
      [], g => fill(g, 'M420 465L641 382Q708 407 713 463L691 520L661 702L642 744L555 727L492 625Z', '#395184'));
    part('dress', 153, 485, 513, 381,
      left + ' Q326 848 373 850Q408 857 440 851Q492 850 530 839L562 826Q650 785 656 723L633 707L615 668L572 635L552 586L510 539L507 513L443 525L394 530L293 518Z',
      hands);
    part('handL', 220, 566, 110, 104, hands[0]);
    part('handR', 463, 565, 120, 106, hands[1]);
    part('shoeL', 275, 797, 111, 105,
      'M283 834Q317 844 376 851L379 905H275Z', [], g => fill(g, 'M285 843L293 804L369 810L374 865L293 863Z', '#222743'));
    part('shoeR', 425, 797, 110, 105,
      'M436 852Q482 851 530 837L526 905H429Z', [], g => fill(g, 'M440 867L441 810L521 808L527 847L509 869Z', '#222743'));
    part('eyeL', 224, 366, 124, 106,
      'M232 424L244 396L253 396L260 376L273 380L277 370L300 376L312 376Q341 386 341 413L340 457L280 466L255 459Z');
    part('eyeR', 431, 346, 125, 114,
      'M433 390Q443 361 477 357L500 359L511 351L521 363L535 366L551 399L537 440L495 454L440 446Z');
    part('mouth', 358, 461, 70, 57, 'M365 470L417 463L426 483L413 514L372 514Z');
    return result;
  }

  function create(canvas, image) {
    const art = layers(image);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const joints = Companion.createPose();
    let p, sx, sy, headMatrix;
    function pose(x, y, angle, dx, dy, scaleX, scaleY, draw) {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      if (angle) ctx.rotate(angle);
      ctx.scale(scaleX, scaleY);
      ctx.translate(-x, -y);
      draw();
      ctx.restore();
    }
    function draw(name) {
      const part = art[name];
      ctx.drawImage(part.canvas, part.x, part.y);
    }
    function path(shape, fill, color, width = 3) {
      const d = new Path2D(shape);
      if (fill) { ctx.fillStyle = fill; ctx.fill(d); }
      if (color) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(d); }
    }
    function oval(x, y, w, h, fill, color, width = 3) {
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (color) { ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke(); }
    }
    function gradient(y0, y1, a, b) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      return g;
    }

    function eyes() {
      const close = max(p.blink, p.key === 'sideeye' ? 0.48 : 0);
      const happy = max(p.joy, p.pet);
      const gaze = p.glanceX * 7 + sin(p.headTurn) * 7 + (p.key === 'sideeye' ? 12 : 0);
      for (const i of [-1, 1]) {
        const left = i < 0, x = left ? 292 : 493, y = left ? 426 : 411;
        const iris = left ? 306 : 480;
        const original = left ? 'eyeL' : 'eyeR';
        const socket = left ? 'M254 421Q264 385 299 389Q340 391 338 431Q337 462 304 462Q266 462 254 433Z'
          : 'M446 407Q447 373 481 374Q524 374 532 405Q529 451 479 451Q443 451 446 407';
        const wipe = left ? 'M233 422L244 394L248 398L253 394L259 376L272 377L277 369L300 373L315 374Q323 392 341 404L346 451Q329 471 285 465Q246 459 233 422Z'
          : 'M432 388Q442 357 484 354L501 357L507 351Q535 372 549 398L541 421Q519 458 461 450Q434 431 432 388Z';
        const dx = gaze - p.think * 3, dy = p.glanceY * 5 - p.think * 6;
        if (close < 0.01 && p.busy < 0.4 && abs(dx) + abs(dy) < 1.1) continue;
        ctx.save();
        if (close > 0.01 || p.busy > 0.4) {
          // Close the upper lid, retaining the fringe and the blush below.
          const skin = ctx.createRadialGradient(x + 3, y + 18, 21, x, y + 22, 86);
          skin.addColorStop(0, '#ffecdf');
          skin.addColorStop(0.85, '#ffeadd');
          skin.addColorStop(1, '#ffe8da');
          path(wipe, skin);
          if (close < 0.9) {
            ctx.save();
            ctx.clip(new Path2D(wipe));
            pose(x, y + 12, 0, 0, 0, 1, 1 - close, () => draw(original));
            ctx.restore();
          } else {
            const arch = 19 * p.sleep - 29 * happy + 5;
            pose(x, y + 7, -0.064, i, 0, 1, 1, () => {
              path('M' + (x - 39) + ' ' + (y + 7) + ' Q' + x + ' ' + (y + 7 + arch) + ' ' + (x + 39) + ' ' + (y + 5),
                null, '#341b2b', 8);
              path('M' + (x + i * 32) + ' ' + (y + 6) + ' l' + i * 12 + ' -8', null, '#341b2b', 5);
            });
          }
        } else {
          ctx.clip(new Path2D(socket));
          ctx.fillStyle = '#fffbff';
          ctx.fillRect(iris - 38, y - 38, 76, 82);
          ctx.translate(dx, dy);
          ctx.beginPath();
          ctx.ellipse(iris, y + 1, left ? 32.5 : 34.5, 38.5, -0.16, 0, 2 * PI);
          ctx.clip();
          draw(original);
        }
        ctx.restore();
        if (p.busy > 0.4 && close < 0.9) {
          ctx.beginPath();
          for (let n = 0; n < 80; n++) {
            const angle = n * 0.19 + p.t * 6;
            ctx.lineTo(iris + n * 0.38 * cos(angle), y + n * 0.38 * sin(angle));
          }
          ctx.lineWidth = 5.5;
          ctx.strokeStyle = '#3e314b';
          ctx.stroke();
        }
      }
    }

    function face() {
      draw('head');
      // Carry the jaw outline across the part that touched the bow.
      path('M252 495Q264 519 345 527Q395 533 444 526Q484 522 518 497', null, '#2d2031', 2.8);
      headMatrix = ctx.getTransform().inverse();
      pose(357, 79, p.pose.ahoge * 0.30 + 0.038 * sin(3 * p.t), 0, 0, 1, 1, () => draw('tuft'));
      eyes();
      const shut = max(p.sleep, p.think, p.key === 'sideeye' ? 1 : 0, p.chew * 0.83, p.pet * 0.8);
      const surprise = p.carry + (p.key === 'aha' ? 1 : 0);
      if (shut > 0.01 || surprise > 0.1 || p.busy > 0.01) {
        oval(394, 488, 32, 29, '#ffecde');
        if (surprise > 0.1) oval(394, 489, 13, 16, '#faaba7', '#974c55', 2.6);
        else if (p.busy > 0.3) path('M370 486Q378 473 391 484T415 480', null, '#9c5453', 4);
        else if (shut < 0.89) pose(394, 488, 0, 0, 0, 1 - shut * 0.33, 1 - shut, () => draw('mouth'));
        else if (p.think > 0.5 || p.key === 'sideeye') path('M384 489h20', null, '#92424b', 4);
        else path('M376 484Q385 495 394 486Q403 495 413 482', null, '#974952', 3.7);
      }
    }

    function prop(item, x, y, scale) {
      if (scale < 0.01) return;
      pose(0, 0, 0.046 * sin(2.2 * p.t), x, y, scale, scale, () => {
        if (item === 'hug') {
          path('M51 -18Q99 9 112 -26Q82 -27 74 -66Q107 -69 119 -46Q130 -73 166 -68Q161 -28 130 -25Q116 37 64 40Z', '#394b81', ink, 4);
          oval(0, 0, 107, 75, gradient(-73, 70, '#73bcff', '#335497'), ink, 4);
          path('M-99 21Q-73 4 -25 27Q45 51 97 23Q80 72 0 72Q-71 69 -99 21Z', '#edf7ff');
          oval(-57, -4, 8, 10, ink);
          oval(-60, -7, 3, 3, '#fff');
          oval(-70, 11, 13, 5, '#ffacaa');
          path('M-35 -48Q-8 -69 25 -53', null, '#b9e7ff', 6);
          path('M7 6Q18 51 51 44Q64 40 36 14', '#416fc2', ink, 4);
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

    function body() {
      // Fill beneath moving cuffs with the continuing sleeve, bib and belt.
      path('M268 542Q392 469 513 518L566 632L608 678L555 717H269L233 631Z', '#29324d');
      path('M306 518Q386 507 488 517L484 657H309Z', '#fff7fd');
      path('M305 559L331 556L306 645L273 644Z M489 552L460 548L481 645H521Z', '#303857');
      path('M279 606Q387 626 516 606L510 636Q393 655 284 636Z', '#273450');
      for (const i of [-1, 1]) {
        oval(399 + 130 * i, 616, 46, 45, '#293251', ink);
        oval(399 + 127 * i, 611, 41, 40, '#303a5e');
      }
      draw('dress');
    }

    function hands() {
      const amount = max(p.hug, p.eat, p.busy);
      const item = p.busy > p.eat && p.busy > p.hug ? 'busy' : p.hug > p.eat ? 'hug' : 'eat';
      const px = 397 + p.look * 7;
      const py = 651 - p.bite * 153 - p.hug * 49 - p.chew * 9 - p.busy * 5;
      prop(item, px, py, sat((amount - 0.16) / 0.8));
      for (const i of [-1, 1]) {
        const x = i < 0 ? 287 : 501, y = 610;
        const greet = i === 1 ? p.hello : 0;
        const point = i === -1 ? p.think : 0;
        const spread = max(p.stretch, p.tuck, p.carry);
        const target = item === 'hug' ? 83 : item === 'busy' ? 132 : 60;
        let hx = x + i * spread * 36 + p.swing * i * 19 + (85 + p.pose.wave * 131) * greet + 66 * point;
        let hy = y - 67 * spread - p.swing * i * 26 - (107 + p.pose.wrist * 67) * greet
          - 76 * point - 31 * (p.joy + p.pet) + i * 33 * p.beat;
        hx = mix(hx, px + target * i, amount);
        hy = mix(hy, py + 9, amount);
        const ax = x + i * 16, ay = 606;
        const bx = hx + i * 23, by = hy + 20;
        const d = 'M' + ax + ' ' + ay + 'Q' + (ax + i * 34) + ' ' + (ay + 26) + ' ' + bx + ' ' + by;
        if (Math.hypot(hx - x, hy - y) > 3) {
          path(d, null, ink, 68);
          path(d, null, '#2c3453', 62);
        }
        pose(x, y, -0.36 * i * spread - point * 0.6 + greet * (0.86 + p.pose.wrist) + i * p.bite * 0.51,
          hx - x, hy - y, 1, 1, () => draw(i < 0 ? 'handL' : 'handR'));
      }
    }

    function paint() {
      const side = sin(p.headTurn);
      const rock = p.swing * 0.028 + p.beat * 0.05;
      const bob = p.waistY - p.sit * 68;
      const dx = p.waistX * 1.7 + p.hem * 0.5;
      const dy = bob * 1.12 + p.sit * 37;
      const tilt = p.tilt * 0.26 + rock;
      const headX = p.headX * 1.25 + 10 * side;
      const headY = dy + (p.headY - p.waistY) * 1.4 + p.sit * 28 + 9 * p.sleep + 4 * p.dirWeight;
      pose(575, 781, 0.07 * sin(2.7 * p.t) + p.pose.tail * 1.1 - 0.13 * p.pet - 0.11 * p.hello,
        dx * 0.5, dy * 0.43, 1 - max(0, side) * 0.13, 1 - 0.10 * p.sit, () => draw('tail'));
      // Continuous hair under the ribbon even when the skirt and hair
      // swing in opposite directions during a quick change of direction.
      pose(396, 537, tilt * 0.35, dx * 0.5, dy * 0.65, 1, 1, () => {
        path('M205 457L623 427L665 733L589 752L560 667H242L198 733L173 708Z', '#395384');
      });
      for (const i of [-1, 1]) {
        const sway = p.hair * 0.0012 + 0.016 * sin(2 * p.t + i);
        pose(i < 0 ? 214 : 580, 435, -sway - i * 0.03 * p.tuck,
          headX * 0.63, headY * 0.68, 1, 1 - p.sit * 0.06, () => draw(i < 0 ? 'hairL' : 'hairR'));
      }
      for (const i of [-1, 1]) {
        const f = p.feet[i > 0 ? 1 : 0];
        const x = i < 0 ? 329 : 482;
        pose(x, 882, f.roll * 0.50, (f.x - i * 20) * UNIT / 400, (f.y - 376) * 0.70,
          1, 1, () => draw(i < 0 ? 'shoeL' : 'shoeR'));
      }
      pose(397, 656, tilt, dx, dy, 1 + 0.05 * p.sit, 1 - 0.058 * p.sit, body);
      pose(397, 519, p.headTilt * 0.55 + rock * 0.55, headX, headY, 1, 1, face);
      pose(397, 656, tilt, dx, dy, 1, 1, hands);
    }

    function render(m, dt, input) {
      p = Companion.step(joints, m, dt, input);
      const ratio = min(3, max(1.5, window.devicePixelRatio || 1));
      const w = Math.round(input.width * PAD * ratio);
      const h = Math.round(input.height * 1.24 * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.imageSmoothingQuality = 'high';
      }
      sx = w / PAD;
      sy = h / 1.24;
      ctx.resetTransform();
      ctx.clearRect(0, 0, w, h);
      const k = sy / UNIT;
      ctx.setTransform(k, 0, 0, k, w / 2 - k * CX, sy * (1.18 - p.rise / 400) - GROUND * k);
      paint();
      return p;
    }

    function hit(u, v) {
      const x = Math.floor(sx * (u + (PAD - 1) / 2)), y = Math.floor(sy * (v + 0.18));
      return x >= 0 && y >= 0 && x < canvas.width && y < canvas.height
        && ctx.getImageData(x, y, 1, 1).data[3] > 40;
    }

    function headAt(u, v) {
      if (!headMatrix) return false;
      const x = sx * (u + (PAD - 1) / 2), y = sy * (v + 0.18);
      const t = headMatrix;
      const dx = t.a * x + t.c * y + t.e - 393;
      const dy = t.b * x + t.d * y + t.f - 244;
      return (dx / 248) ** 2 + (dy / 198) ** 2 < 1;
    }
    return { render, hit, headAt };
  }

  return { create, layers };
})();
