// Transient, window-relative input. No cursor history outside the pet.
'use strict';

const Attention = (() => {
  function create() {
    return { pointer: null, patUntil: 0, swiped: 0, x: null, sign: 0, last: 0, turns: 0 };
  }

  // Require a back-and-forth stroke over her crown without a mouse button.
  // A pause or leaving her hair clears the accumulated gesture.
  function stroke(s, time, x, onHead) {
    if (!onHead || time - s.last > 360) {
      s.x = null;
      s.swiped = s.sign = s.turns = 0;
    }
    if (!onHead) return false;
    s.last = time;
    if (s.x == null) s.x = x;
    const dx = x - s.x;
    if (Math.abs(dx) < 0.012) return false;
    s.x = x;
    if (s.sign && Math.sign(dx) !== s.sign && s.swiped > 0.065) s.turns++;
    s.sign = Math.sign(dx);
    s.swiped += Math.abs(dx);
    if (s.turns && s.swiped > 0.24) {
      const fresh = time > s.patUntil;
      s.patUntil = time + 1250;
      s.swiped = s.turns = 0;
      return fresh;
    }
    return false;
  }
  return { create, stroke };
})();
