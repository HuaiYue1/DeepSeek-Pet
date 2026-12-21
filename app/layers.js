// Hand-traced opaque parts of the existing illustrations, in source pixels.
// The source for each cut is chosen for the least occlusion. In particular,
// both hands are clear of the skirt in eat.png. No per-frame image decoding.
'use strict';

const Layers = (() => {
  function build(images) {
    const parts = {};
    function cut(name, src, rect, path, offset = [0, 0], paint) {
      const [x, y, w, h] = rect;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.translate(-x, -y);
      ctx.save();
      if (path) ctx.clip(new Path2D(path));
      if (src) ctx.drawImage(images[src], ...offset, 908, 1337);
      ctx.restore();
      if (paint) paint(ctx);
      const pixels = ctx.getImageData(0, 0, w, h).data;
      const alpha = new Uint8Array(w * h);
      for (let i = 0; i < alpha.length; ++i) alpha[i] = pixels[4 * i + 3];
      parts[name] = { x, y, w, h, canvas, alpha };
    }

    // Fill the small areas hidden behind joints so rotation never reveals
    // a hole between a shoe and its stocking, or the neck and collar.
    function fill(c, path, color, line) {
      const p = new Path2D(path);
      c.fillStyle = color;
      c.fill(p);
      if (line) {
        c.lineWidth = 2.5;
        c.strokeStyle = line;
        c.stroke(p);
      }
    }
    function behind(c, fn) {
      c.save();
      c.globalCompositeOperation = 'destination-over';
      fn();
      c.restore();
    }

    cut('tail', 'idle', [467, 708, 441, 415],
      'M538 1000 L558 995 Q630 979 641 968 Q696 957 712 930 L754 889 L769 891 L778 710 H908 V1123 H540 L540 1067 Z',
      [0, 0], c => behind(c, () => {
        fill(c, 'M490 921 Q554 894 624 944 Q645 998 678 1015 L615 1071 L544 1069 Q493 1049 490 921 Z', '#475ca1');
      }));
    for (const [name, x] of [['thighL', 391], ['thighR', 497]]) {
      cut(name, null, [x - 47, 752, 94, 260], null, [0, 0], c => {
        c.beginPath();
        c.moveTo(x, 790);
        c.lineTo(x, 973);
        c.lineCap = 'round';
        c.strokeStyle = '#a05550';
        c.lineWidth = 66;
        c.stroke();
        c.lineWidth = 62;
        c.strokeStyle = '#ffdbce';
        c.stroke();
      });
    }
    cut('back', 'eat', [53, 257, 797, 451],
      'M54 377 L235 373 L285 359 L314 304 L308 518 L299 544 L306 623 L225 660 L181 684 H54 Z M583 269 L650 312 L850 405 V696 H713 L629 649 L623 573 L631 471 Z',
      [-5, 0], c => behind(c, () => {
        const g = c.createLinearGradient(0, 300, 0, 644);
        g.addColorStop(0, '#243b75');
        g.addColorStop(1, '#6597e2');
        fill(c, 'M292 337 Q445 228 594 281 L618 410 L658 527 L614 651 H305 L265 513 Z', g);
      }));
    cut('skirt', 'eat', [119, 518, 658, 504],
      'M120 775 L163 774 L188 766 L194 730 L204 723 L191 689 L304 626 L296 533 L398 566 L535 574 L613 550 L596 619 L727 686 L710 718 L726 744 L717 758 L771 811 L770 875 L746 881 Q712 940 653 945 L646 958 L587 980 Q585 993 532 1000 L531 995 Q496 1002 485 993 L476 1001 L435 1004 L431 997 L390 992 L381 981 L362 972 L342 987 Q269 973 232 947 L207 919 L178 897 L147 873 Z',
      [-11, -6], c => {
        // The ribbon is behind the waist, including the shaded section
        // originally obscured by the sleeves.
        fill(c, 'M302 532 Q356 531 395 566 L381 577 L311 618 Q294 557 302 532 Z', '#ebe8f4');
        fill(c, 'M535 569 Q586 539 610 552 L596 613 L552 581 Z', '#e9e7f5');
      });

    cut('shinL', 'idle', [318, 957, 121, 181],
      'M366 976 L385 984 L386 990 Q400 998 424 999 L393 1111 Q365 1128 348 1113 Q327 1048 348 1009 Z',
      [0, 0], c => behind(c, () => fill(c, 'M369 962 L427 980 L409 1041 L349 1010 Z', '#ffd8cb')));
    cut('shinR', 'idle', [450, 976, 97, 180],
      'M466 1007 Q485 1008 491 995 L528 1002 Q551 1066 516 1136 Q490 1146 473 1134 Z',
      [0, 0], c => behind(c, () => fill(c, 'M464 976 L526 978 L536 1028 L468 1035 Z', '#ffd8cb')));
    cut('shoeL', 'idle', [308, 1085, 115, 220],
      'M311 1119 L340 1091 L347 1114 Q369 1127 390 1114 L395 1092 L420 1113 L420 1300 H311 Z');
    cut('shoeR', 'idle', [417, 1110, 135, 222],
      'M428 1154 L449 1128 L469 1116 L473 1130 Q497 1149 519 1136 L523 1115 L549 1132 L547 1326 L418 1326 Z');

    cut('bodice', 'idle', [313, 316, 273, 277],
      'M326 407 L337 369 L382 379 L402 374 L423 367 L425 354 L474 353 L485 358 L488 369 L540 375 L568 365 L579 414 L540 519 L530 530 L532 565 Q470 580 395 564 L392 537 L378 498 Z',
      [0, 0], c => behind(c, () => {
        fill(c, 'M421 321 L478 319 L479 374 L427 373 Z', '#ffd3bd', '#ae655c');
        fill(c, 'M393 534 Q456 518 533 537 L530 568 Q464 584 395 566 Z', '#252859');
      }));
    cut('upperL', 'idle', [298, 370, 112, 164],
      'M350 398 L390 452 L397 490 L380 516 Q326 523 310 477 L333 440 Z');
    cut('upperR', 'idle', [509, 370, 111, 164],
      'M556 383 L608 475 Q603 505 570 520 L539 519 L526 486 Z');
    cut('sleeveL', 'idle', [203, 485, 193, 237],
      'M333 505 Q356 494 382 512 L359 581 L297 688 L286 716 L267 706 L247 685 L225 704 L214 669 L235 655 L239 642 L261 618 L320 555 Z');
    cut('sleeveR', 'idle', [530, 485, 178, 237],
      'M542 515 Q560 493 586 505 L602 551 L654 619 L683 653 L702 668 L689 702 L674 683 L649 712 L630 687 L564 594 Z');
    cut('handL', 'idle', [160, 670, 115, 125],
      'M246 680 L268 697 L238 746 Q236 775 229 772 Q222 771 226 743 L212 756 L204 776 L200 777 L201 762 L190 789 L182 785 L187 771 L174 779 L170 773 L198 738 Z');
    cut('handR', 'idle', [638, 672, 119, 137],
      'M648 700 L673 685 L711 729 L746 780 L744 787 L735 785 L731 796 L721 791 L706 767 L697 746 L699 773 L693 774 L674 744 Z');
    cut('palm', 'hello', [593, 332, 117, 141],
      'M616 453 L621 424 L605 382 Q608 372 625 395 L641 345 Q649 337 649 351 L644 383 L668 345 Q679 341 674 359 L656 389 L684 367 Q696 366 689 380 L665 402 L691 393 Q705 393 698 401 L671 416 L650 446 L644 464 Z');
    cut('finger', 'think', [365, 330, 88, 144],
      'M378 458 L389 416 L397 383 L424 340 Q433 336 433 350 L417 380 L434 375 L443 391 L443 416 L413 450 L409 470 Z');

    // Forelocks cross in front of the collar. The neck and the loose lock
    // on top have independent pivots.
    cut('head', 'idle', [191, 34, 527, 416],
      'M192 212 L251 209 L305 112 L358 70 L387 60 L403 46 L708 34 V271 L606 285 L558 268 Q576 362 526 381 Q511 435 553 407 Q549 436 516 418 Q540 448 554 438 Q492 435 522 345 L534 304 L498 320 L474 338 L452 353 L404 349 L373 336 Q419 386 404 420 Q398 443 369 440 Q392 439 395 417 Q379 432 365 428 Q396 425 378 395 L337 369 L321 329 L276 356 H192 Z');
    cut('lock', 'idle', [253, 0, 157, 130],
      'M253 0 H410 L396 66 L383 49 L352 49 L306 99 L295 127 L253 130 Z');

    // Only the facial features change. Keep the ears, bow and outline
    // stable even when two of the original drawings have different scale.
    const faces = {
      hello: [-11, -3], happy: [-9, -2], sleep: [7, 0], busy: [-9, 2],
      sideeye: [6, -4], think: [4, -1], aha: [-4, -1], eat: [-10, -2],
    };
    for (const [key, offset] of Object.entries(faces)) {
      cut('face-' + key, key, [331, 174, 205, 180],
        key === 'eat' ? 'M345 234 L461 190 L525 221 L509 301 L462 325 L401 321 L349 298 Z'
          : 'M341 241 L462 182 L527 220 L520 300 L463 342 L389 343 L347 302 Z', offset,
        c => {
          const patch = c.getImageData(0, 0, 205, 180);
          const rgba = patch.data;
          for (let y = 0; y < 180; ++y) {
            for (let x = 0; x < 205; ++x) {
              const r = Math.hypot((x - 105) / 101, (y - 96) / 88);
              rgba[(y * 205 + x) * 4 + 3] *= Math.max(0, Math.min(1, (1 - r) * 5));
            }
          }
          c.putImageData(patch, 0, 0);
        });
    }

    cut('coin', 'eat', [336, 311, 202, 190],
      'M353 407 Q349 373 377 378 Q400 323 451 323 L458 337 L475 342 L488 337 Q520 358 516 403 Q539 427 515 453 L507 488 L484 480 L480 453 Q438 471 397 449 L390 485 L362 478 L365 443 Z');
    cut('board', 'busy', [301, 399, 329, 188],
      'M340 434 Q340 428 350 428 L589 414 Q600 414 600 435 L618 450 L615 513 L600 524 L599 565 L350 579 L348 538 L321 536 L320 470 L339 451 Z');
    cut('thought', 'think', [0, 14, 284, 275], 'M0 14 H284 L263 193 L273 286 L240 275 L188 244 L0 236 Z');
    return parts;
  }

  return { build };
})();
