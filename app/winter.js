// Winter outfit for the front-facing portrait. The hat and coat patterns
// use the front view's own coordinates, fitted to the existing head and
// torso anchors. Paint their embroidery once, then move individual parts.
'use strict';

const WinterOutfit = (() => {
  const { sin, cos, PI } = Math;
  const ink = '#191937', blueInk = '#313466', fold = '#c7c4df';

  function create(ctx) {
    let g;
    function local(x, y, angle, sx, sy, paint) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.scale(sx, sy);
      paint();
      g.restore();
    }
    // Three texels per design unit cover the largest in-app display size.
    function part(x, y, w, h, paint) {
      const canvas = document.createElement('canvas');
      canvas.width = w * 3;
      canvas.height = h * 3;
      g = canvas.getContext('2d');
      g.scale(3, 3);
      g.translate(-x, -y);
      g.lineJoin = g.lineCap = 'round';
      paint();
      g = ctx;
      return () => g.drawImage(canvas, x, y, w, h);
    }
    function path(d, fill, stroke = null, width = 1.8) {
      const shape = new Path2D(d);
      if (fill) { g.fillStyle = fill; g.fill(shape); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(shape); }
    }
    function oval(x, y, rx, ry, fill, rotation = 0) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, rotation, 0, 2 * PI);
      g.fillStyle = fill;
      g.fill();
    }
    function grad(y0, y1, ...colors) {
      const ramp = g.createLinearGradient(0, y0, 0, y1);
      colors.forEach((c, i) => ramp.addColorStop(i / (colors.length - 1), c));
      return ramp;
    }
    function reflect(centre, paint) {
      paint();
      local(2 * centre, 0, 0, -1, 1, paint);
    }
    function bow(x, y, size, dark = false) {
      local(x, y, 0, size, size, () => {
        const tint = dark ? grad(-11, 11, '#515182', '#303063', '#222346')
          : grad(-11, 11, '#b1d6ff', '#789ae4', '#5369b0');
        reflect(0, () => {
          path('M0 -4C-5 -7 -15 -14 -18 -9Q-21 -4 -18 8Q-16 14 -2 5L0 4Z', tint, ink, 1.45);
          path('M-2 -1Q-16 -5 -12 0Q-8 4 -3 2L-10 7L-3 4Z', dark ? '#1e2043' : '#425598');
          path('M-16 -7L-14 -7L-9 -5Q-16 -6 -16 -2Z', '#ffffff65');
        });
        oval(0, 0, 3.7, 5.2, ink);
        oval(0, 0, 2.8, 4.2, '#ebbe9e');
        oval(-0.6, -1.4, 1.8, 2.2, '#fff8db');
      });
    }
    function snowflake(x, y, r) {
      local(x, y, 0.24, r / 8, r / 8, () => {
        for (let i = 0; i < 6; ++i) {
          g.rotate(PI / 3);
          path('M0 0V-8M-1.9 -6.8L0 -4.7L1.9 -6.8', null, '#fffaff', 1.35);
        }
      });
    }
    function puff(x, y, size) {
      local(x, y, 0, size / 16, size / 16, () => {
        path('M-16 -3Q-16 -8 -12 -9Q-12 -14 -7 -13Q-5 -18 0 -16Q5 -18 9 -13Q14 -13 14 -7Q19 -3 16 2Q18 7 13 10Q12 15 7 14Q3 19 -2 16Q-7 18 -10 14Q-16 13 -15 7Q-20 3 -16 -3Z',
          grad(-13, 15, '#fffefe', '#fffaff', '#eee7f7', '#d8d1ec'), ink, 1.65);
        path('M-15 -1Q-12 5 -8 4Q-3 10 0 6Q6 9 9 4Q13 5 15 -1Q15 7 10 8Q9 13 3 11Q0 16 -5 12Q-10 13 -11 8Q-16 7 -15 -1Z', '#ffffffa8');
        oval(-5, -6, 6, 4, '#ffffff', -0.3);
      });
    }

    // Continue the original hair where the old headband and apron bow
    // were visible. These patches move with the same strands as the art.
    function fringe() {
      path('M528 150Q637 161 681 256L704 328Q673 340 642 372Q620 232 528 150Z', '#334476');
      path('M520 152Q593 151 639 321Q644 343 638 357Q610 240 520 152Z', '#415e9a');
      path('M558 173Q627 218 643 358', null, '#273361', 2.7);
    }
    function tress() {
      path('M536 589Q560 660 609 669C630 682 619 718 596 708Q608 728 631 719Q654 703 624 661Q653 683 670 723Q682 766 644 775Q619 782 613 751Q565 768 538 743Z',
        grad(587, 766, '#395184', '#4270af', '#5ca3d8'), '#192342', 3);
      path('M528 578Q620 635 637 709Q650 685 616 647Q590 624 599 616Q534 594 528 578', '#477db9');
      path('M554 670Q566 702 607 714Q630 724 637 697C626 734 575 733 554 670M626 666Q667 712 645 740Q664 728 654 705', '#6db5ed');
      path('M569 619C573 653 619 631 629 680Q616 663 592 661C616 681 590 705 573 687Q570 657 569 619Z', '#4c80c1');
      path('M577 631C589 649 625 638 628 679', null, '#243965', 2.8);
      path('M606 752Q639 744 641 720C644 732 635 760 613 761Z', '#335893');
    }
    // The short coat reveals both flukes and the section of the tail
    // hidden behind the original apron. Keep the same pivot and silhouette.
    const tail = part(452, 502, 467, 368, () => {
      path('M471 729C579 781 728 780 765 706C724 664 719 597 770 541Q778 531 779 547C786 579 817 602 802 650C823 602 869 599 895 561Q903 551 905 568C914 630 883 678 818 704C820 788 746 854 652 851C568 850 506 813 471 729Z',
        grad(557, 854, '#405283', '#455b98', '#364573'), ink, 4.7);
      path('M511 775Q566 829 672 819Q768 809 808 744Q770 851 649 848Q564 849 511 775', '#869acf');
      path('M729 814Q673 837 628 828Q572 823 540 804Q582 844 652 845Q702 846 729 814', '#acbfe8');
      path('M802 655Q820 631 829 625Q801 657 804 673Q799 651 787 638Z', '#283762');
      path('M775 563Q793 590 798 611Q796 588 775 563M825 630Q867 614 891 578Q877 610 825 630', '#5a77b6');
      oval(677, 788, 23, 6, '#7892c4', -0.23);
      oval(710, 776, 7, 4.1, '#8ea9dc', -0.45);
    });
    const fluke = part(324, 106, 121, 100, () => {
      path('M330 166Q367 168 362 160C344 151 343 129 356 115Q359 112 361 119C370 125 386 123 388 152Q404 141 422 150Q431 154 435 148C438 174 408 185 383 175Q377 189 358 200Z',
        grad(121, 193, '#546bb3', '#405697', '#263870'), ink, 2);
      path('M356 120Q355 149 380 162Q356 156 351 139M391 164Q418 157 431 155Q424 168 391 164', '#6c84ca73');
      path('M386 154Q388 159 383 167Q384 159 380 148', '#2c3d7f');
    });
    const spout = part(174, 52, 98, 60, () => {
      path('M223 104C219 85 190 109 181 94C174 80 202 64 219 81C226 53 264 53 265 69C266 90 234 76 237 104Z',
        grad(57, 101, '#bcd9ff', '#8cb7f2', '#6b8ad4'), ink, 2);
      path('M182 89Q185 98 205 92Q220 89 222 99C219 91 204 97 194 98Q183 99 182 89M228 100Q231 83 249 81Q260 78 263 72Q263 82 247 84Q236 87 236 100', '#617dc0');
      oval(238, 65, 5, 3, '#f4ffffa6', -0.36);
      oval(201, 78, 4, 2, '#dfefff');
      oval(231, 70, 1.7, 1.8, '#fff');
    });
    const hat = part(55, 91, 355, 164, () => {
      path('M110 179C124 141 172 98 228 98C284 96 327 130 351 166C374 173 413 213 395 225Q386 232 360 227L353 229Q231 98 111 231C77 247 54 231 70 210Q82 193 110 179Z',
        grad(96, 237, '#829cde', '#829ddd', '#6c85ce', '#556cb3'), ink, 2.1);
      path('M117 176Q144 119 202 106Q155 121 129 171Q124 177 117 176M244 101Q308 109 345 163Q296 112 244 101', '#a3baf1');
      for (const [x, y, w, h] of [[144,149,7,3],[154,144,4,2.6],[158,137,2,1.5],[306,136,7,3],[315,142,3,2],[296,134,2,1.6]]) {
        oval(x, y, w, h, '#aec6f275', x < 200 ? -0.64 : 0.62);
      }
      path('M66 221C90 226 99 211 112 206L103 231Q72 243 66 221M350 202C368 208 379 223 398 217Q398 231 359 226Z', '#f4f1ff');
      path('M106 209Q111 188 123 182Q115 192 108 215M327 172Q350 175 362 209Q346 181 327 172', '#384480');
      path('M109 187Q99 188 81 203Q98 187 111 180M348 167Q369 174 388 202Q366 178 352 172', '#b0cafa');
      reflect(229, () => {
        oval(171.5, 141, 7.5, 11.2, '#1a1c47', 0.32);
        oval(172.5, 138, 5.7, 8.4, '#292b5d', 0.32);
        oval(154, 156, 10.2, 5.4, '#f7bcca', -0.35);
        oval(151, 155, 5.8, 2.35, '#ffdae1', -0.34);
      });
      // Inner plush lip, then the white rib knit across the forehead.
      path('M103 229C108 203 141 174 175 167Q228 126 284 165C326 172 353 195 366 230L350 245C327 205 283 178 233 183Q151 182 117 246Q106 246 103 229Z', '#22234661');
      path('M103 234Q100 225 106 219Q105 213 112 208Q111 201 119 198Q119 190 127 187Q130 181 137 179Q141 172 149 172Q154 167 162 166Q170 161 178 160Q189 151 198 150Q209 142 223 142Q231 139 243 142Q255 141 268 149Q277 148 286 156Q295 156 301 162Q311 161 317 169Q326 167 331 175Q340 176 344 184Q353 187 354 195Q364 199 362 207Q369 211 367 218Q374 233 363 237Q359 244 351 239Q344 241 342 230Q335 229 334 221Q327 219 325 212Q315 211 314 204Q305 205 300 198Q292 200 286 192Q278 194 273 188Q260 188 255 184Q243 186 234 182Q223 186 214 184Q206 189 195 187Q189 193 180 192Q171 199 163 199Q159 205 151 206Q148 213 141 214Q136 222 132 222Q130 230 123 231Q117 242 111 240Q105 240 103 234Z',
        grad(139, 240, '#fffdff', '#fffaff', '#f9f6ff', '#ebe5f9'), '#453e6b', 1.4);
      for (const [x, y, lean] of [[123,230,-2],[141,213,-4],[163,198,-1],[180,192,2],[195,187,3],[214,184,2],[234,182,0],[255,184,-4],[273,187,-6],[286,192,-5],[301,197,-2],[315,204,-1],[334,220,3]]) {
        const h = 38 - Math.abs(x - 234) * 0.16;
        local(x, y, 0, 1, 1, () => {
          path('M0 0Q-7 -10 ' + lean + ' ' + -h + ' Q-4 -9 2 -3L6 -4L4 -1Z', '#dad4ed');
          path('M-2 -5Q-8 -1 -14 -6Q-12 -1 -5 -1Z', '#ede8fa');
        });
      }
    });
    const pin = part(-25, -20, 50, 43, () => {
      path('M-4 1L-12 17L-2 14L2 7L10 17L14 12L5 0', '#5267af', ink, 1.4);
      bow(0, 0, 0.99);
    });
    const tassel = part(-21, -4, 42, 76, () => {
      path('M-2 0L-4 42H4L2 0Z', '#e6e6ff', ink, 1.8);
      puff(0, 52, 16.4);
    });
    function hood(p) {
      const drag = p.lag - p.balance;
      const sway = p.hair * 0.002 + 0.13 * drag - 0.11 * p.swing + 0.06 * p.beat;
      local(397, 178, -0.049, 2.13, 1.89, () => {
        g.translate(-232, -182);
        local(354, 175, 0.06 * sin(2.9 * p.t) + 0.15 * drag - 0.1 * p.swing, 1, 1, () => {
          g.translate(-354, -175);
          fluke();
        });
        hat();
        local(230, 101, 0.29 * p.pose.ahoge + 0.35 * drag + 0.06 * sin(3 * p.t), 1, 1, () => {
          g.translate(-230, -101);
          spout();
        });
        for (const side of [-1, 1]) {
          const x = side < 0 ? 111 : 359;
          local(x, 240, 0.055 * sin(2.5 * p.t + side) + sway + 0.03 * side, 1, 1, tassel);
          local(x, 242, 0.18 * side, side, 1, pin);
        }
      });
    }

    function embroidery() {
      // The little whales face the placket. Their pale bellies flow into
      // the same two-tone crest that runs across the coat.
      path('M141 460Q144 460 149 454Q157 441 170 441Q187 442 189 456Q191 470 173 472Q154 471 148 464L140 466Z',
        grad(440, 471, '#7f9bde', '#7290d7', '#abc6f4'));
      path('M150 464Q159 470 170 461Q181 453 188 457Q188 467 177 471Q161 475 150 464', '#f8fbff');
      oval(176, 455, 1.2, 1.45, '#1d244b');
      oval(162, 446, 3.9, 1.6, '#b2d3f6', -0.37);
      path('M167 440Q167 436 162 435Q165 431 168 436Q168 430 172 433Q168 435 169 440', '#a2d0ff');
      path('M130 465Q138 458 149 469Q154 475 162 474Q170 472 177 479Q183 483 188 478C194 468 206 469 206 480Q200 475 197 479Q210 486 214 480L214 491Q206 495 197 488Q184 484 172 484Q147 478 130 471Z', '#739ddd');
      path('M132 467Q139 462 146 469Q153 478 161 477Q168 475 175 482Q182 488 190 481C194 475 201 475 201 479C201 486 192 479 198 479Q197 481 200 480M177 483Q183 487 190 484Q197 482 203 486Q210 489 213 485', null, '#effbff', 2);
      path('M198 416L218 408L221 461L189 461Z', '#1115304d');
      path('M202 427L199 449M215 426L213 451', null, '#191d40', 3);
      path('M193 444L222 447L220 461L192 458Z', '#27264f', ink, 1.5);
      path('M194 445L221 448', null, '#686c99', 1.25);
      oval(207, 451, 1.2, 1.3, '#a7a5c8');
      path('M193 442Q193 438 199 438Q197 432 204 436Q213 430 216 436Q223 435 222 444L217 442Q212 446 207 441Q202 445 198 442Z', '#eeeaff', '#8a8bb2', 0.85);
      snowflake(186, 424, 8);
      for (const [x, y, r] of [[171,427,1],[191,410,0.9],[203,399,1.4],[186,464,1],[155,479,1.1]]) oval(x,y,r,r,'#c9e4ff');
    }
    const coat = part(106, 327, 268, 205, () => {
      path('M165 474L310 474L317 510Q245 526 165 512Z', '#444576', ink);
      reflect(240, () => {
        path('M207 340C168 376 161 411 127 475Q118 475 121 483Q115 489 123 495Q119 502 129 503Q131 509 141 507Q147 513 155 511Q160 516 168 514Q174 519 183 516Q189 522 196 519Q204 523 210 520Q220 522 223 518Q233 522 235 512Q239 492 240 468V353Z',
          grad(340, 521, '#ccc5e5', '#faf6ff', '#fffaff', '#eae5f6'), ink, 2);
        path('M122 482Q126 474 136 478Q141 467 148 476L216 478L228 417Q233 419 234 438Q232 444 234 448Q230 456 232 462Q228 467 230 474Q226 479 229 488Q224 494 226 501Q222 511 215 506Q210 511 204 508Q194 512 187 508Q178 511 171 505Q161 508 156 502Q146 502 140 496Q128 498 122 482',
          grad(462, 514, '#e0d9f1', '#fffaff', '#f6f0ff'));
        path('M128 473Q158 413 185 371Q202 346 230 349Q236 379 226 422L211 495Q163 493 128 473Z',
          grad(357, 499, '#272550', '#38386e', '#414987', '#363764'), ink, 1.85);
        path('M168 403L196 364Q175 422 144 465Q159 424 168 403M210 363Q205 390 193 402Q207 394 216 374L209 433L222 418L229 373', '#28285491');
        path('M155 444Q175 432 187 402Q179 427 155 444M168 457Q185 448 193 423L195 439Z', '#5765a350');
        path('M209 495L224 422Q230 380 231 370Q238 372 237 393Q231 397 235 405Q229 410 233 419Q227 430 230 437Q225 445 228 453Q223 456 224 467Q219 472 221 481Q220 489 215 499Z', '#fffaff');
        embroidery();
        for (const y of [395, 415]) {
          path('M234 ' + y + 'h6', null, '#696889', 1.7);
          oval(234, y, 2.4, 2.5, ink);
          oval(233.6, y - 0.4, 0.9, 0.9, '#8183b8');
        }
      });
      path('M240 371V470', null, '#5c5679', 1.25);
    });
    const collar = part(149, 309, 182, 84, () => {
      reflect(240, () => {
        path('M244 328Q179 313 176 335Q169 341 175 352Q166 354 162 361Q153 379 169 378Q175 383 182 377Q188 378 192 374Q199 378 207 375Q218 378 225 373L244 367',
          grad(325, 377, '#bcbdd8', '#f2edff', '#fffaff', '#dbd9f1'), ink, 1.5);
        path('M173 350Q193 353 221 367Q194 359 183 359Q177 370 171 370Q176 365 173 350', fold);
        path('M180 355Q183 360 189 356Q194 361 206 360L220 372Q204 377 188 373Q184 368 180 355', '#fffaff');
        path('M210 352L235 364L222 382L212 380L218 372Z', '#21224b', ink, 1);
      });
      bow(240, 358, 1.75, true);
      path('M240 344L244 350L249 350L250 355L254 358L249 362L248 367L243 368L240 372L236 368L231 367L230 362L226 358L230 354L231 349L236 350Z', '#fff9ef', '#46395d', 1.4);
      path('M240 347L244 355L250 358L243 360L240 369L237 360L230 358L237 355Z', '#c3b6cb');
      path('M240 351L245 358L240 365L235 358Z', grad(351, 365, '#fff', '#f2ddd7', '#b5a5b9'));
      oval(239, 356, 1.6, 2, '#fff');
    });
    const tie = part(-21, -4, 42, 69, () => {
      path('M-1 0L-3 41H2L1 0Z', '#3c3763', ink, 1.15);
      puff(0, 41, 13.1);
    });
    function cape(p) {
      local(397, 513, 0.002 * p.hem, 1.91, 1.81, () => {
        g.translate(-240, -358);
        coat();
      });
    }
    function scarf(p) {
      local(397, 528 + 18 * p.sit, 0, 1.91, 1.81, () => {
        g.translate(-240, -358);
        for (const side of [-1, 1]) {
          const swing = (p.balance - p.lag) * 0.24 + p.swing * 0.13 + 0.052 * sin(3.5 * p.t + side);
          local(240 + side * 9, 367, -side * 0.48 + swing, side, 1, tie);
        }
        collar();
      });
    }

    const boot = part(-33, -112, 72, 120, () => {
      path('M-21 -107L16 -103L17 -33H-20Z', '#d5d3ed', ink, 1.8);
      path('M-19 -34Q-25 -15 -18 -2Q-16 1 15 0Q24 0 22 -9L18 -33Z', grad(-35, 0, '#17183d', '#373b76', '#242150'), ink, 2);
      path('M-17 -4H17Q7 -2 -17 -4M-14 -18L1 -18L-2 -24L8 -21L12 -18Q19 -19 16 -14L5 -16Q1 -11 -5 -16L-15 -14Z', '#fffaff');
      path('M-23 -44Q-18 -50 -12 -47Q-8 -51 0 -48Q5 -52 10 -47Q16 -50 21 -46Q27 -47 24 -39Q28 -35 24 -30Q17 -25 12 -28Q8 -25 3 -28Q-3 -24 -8 -28Q-13 -25 -19 -29Q-27 -27 -24 -36Q-28 -41 -23 -44Z', grad(-46, -27, '#cac7e1', '#faf5ff', '#fffaff'), ink);
      bow(0, -26, 0.68);
      snowflake(14, -10, 3.6);
      puff(24, -37, 8.2);
      oval(-15, -9, 4, 1.25, '#5f639c', 0.15);
    });
    function shoe(side, x) {
      local(x, 894, 0, side * 1.9, 1.76, boot);
    }

    const trim = part(-29, -17, 58, 34, () => {
      path('M-25 -6Q-25 -12 -17 -11Q-12 -15 -6 -12Q0 -16 6 -12Q12 -16 17 -11Q23 -13 24 -7Q29 -5 26 1Q29 7 22 9Q20 13 15 11Q9 15 3 12Q-4 16 -10 12Q-17 15 -20 10Q-26 11 -25 4Q-30 0 -25 -6Z',
        grad(-14, 14, '#ddd7ee', '#fffaff', '#fffaff', '#d6d2ec'), ink, 1.65);
      path('M-24 -4Q-17 6 -10 4Q-4 11 1 6Q10 11 15 4Q22 6 25 0Q25 9 19 8Q13 14 8 10Q4 13 -3 11Q-9 13 -12 10Q-22 12 -24 -4Z', '#e7e1f5');
      oval(-9, -5, 9, 3, '#fff', -0.13);
    });
    function sleeve(a) {
      const x = a.x + a.side * 11, y = 541;
      const d = Math.hypot(a.wx - x, a.wy - y);
      const rot = Math.atan2(a.wy - y, a.wx - x);
      const bend = Math.min(55, Math.max(0,
        ((a.ey - y) * cos(rot) - (a.ex - x) * sin(rot)) * a.side));
      local(x, y, rot, 1, a.side, () => {
        const m = d * 0.62, cy = 1.75 * bend;
        path('M-24 -9Q-22 -33 3 -33Q' + m + ' ' + (cy - 43) + ' ' + d + ' -42L' + d +
          ' 39Q' + m + ' ' + (cy + 53) + ' -11 26Q-29 16 -24 -9Z',
          grad(-38, 46 + bend, '#51558f', '#3a3c71', '#292954'), ink, 3.2);
        path('M-1 -29Q' + m + ' ' + (cy - 44) + ' ' + d + ' -38Q' + m + ' ' +
          (cy - 26) + ' -1 -29', '#666ea14d');
        path('M1 18Q' + m + ' ' + (cy + 25) + ' ' + d + ' 23Q' + m + ' ' +
          (cy + 43) + ' 1 18', '#25274f7a');
        const size = Math.max(0, Math.min(13, (d - 37) * 0.29));
        if (size > 0) {
          snowflake(d * 0.39, bend * 0.76 - 5, size);
          oval(d * 0.52, bend * 0.78 - 17, 1.9, 1.9, '#e3e9ff');
        }
      });
    }
    function cuff(a) {
      local(a.wx, a.wy, a.side * (a.cuffAngle - PI / 2), 1.79, 1.85, trim);
    }
    return { fringe, tress, tail, hood, cape, scarf, sleeve, cuff, shoe };
  }

  return { create, scale: 0.91, lift: 32 };
})();
