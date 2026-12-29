// DeepSeek-Pet's behaviour: which sprite to show, what she says, what she
// gets up to on her own and how she reacts.
'use strict';

const $ = (id) => document.getElementById(id);
const petEl = $('pet');
const swingEl = $('swing');
const squashEl = $('squash');
const sprite = $('sprite');
const canvas = $('puppet');
const frameCanvas = $('frames');
const frameContext = frameCanvas.getContext('2d', { willReadFrequently: true });
const shadow = $('shadow');
const fxEl = $('fx');
const bubble = $('bubble');
const textEl = $('text');
const badge = $('badge');
const badgeText = badge.querySelector('span');

const NAP_AFTER = 120000; // ms without attention before she naps
const NAP_AFTER_OFF_PEAK = 45000; // sooner during DeepSeek's 00:30–08:30 off-peak discount
const POKE_WINDOW = 2500; // clicks this close together count as poking her
const SIDEEYE_CLICKS = 3; // poked this many times she gives you a look
const BUSY_CLICKS = 5; // ...and this many times she is "server busy"

let states = {};
let moreLines = {};
let eventLines = {};
let sprites = {};
let rigs = {};
const hitMaps = {};
const images = {}; // the sprites, loaded
let drawnKey = null;
let renderedKey = null;
let drawnMirror = false;
let drawnLift = 0;
let character = null;
let compact = false;
let falling = false;
let landedAt = -Infinity;
let dueAt = Infinity;
let followUntil = 0;
let sampling = false;
const senses = Attention.create();
let articulating = false;
let travel = 0; // signed, acknowledged movement, including a final pending reply
let petW = 204;
let puppet = null; // drawing her part by part (puppet.js), if there is WebGL2
const motion = Motion.create();
let look = 0; // a head tilt she looks about with
let shows = 0; // sprites shown so far: showing the same one again starts it over
let petH = 300;
let current = 'idle';
let interactive = false;
let pressed = false;
let dragging = false;
let roam = true; // walks about on her own
let walking = null;
let facing = -1; // -1 facing left, as drawn; 1 facing right
let lastTurn = 0;
let lastAttention = Date.now();
let clicks = [];
const timers = {};

function later(name, ms, fn) {
  clearTimeout(timers[name]);
  timers[name] = setTimeout(fn, ms);
}

function stop(...names) {
  for (const name of names) {
    clearTimeout(timers[name]);
    clearInterval(timers[name]);
  }
}

const random = (list) => list[Math.floor(Math.random() * list.length)];
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const lines = (key) => [states[key].line, ...(moreLines[key] || [])];
const eventLine = (kind) => random(eventLines[kind] || ['……']);

// Beijing time 00:30–08:30, when DeepSeek's API is half price.
function offPeak() {
  const hour = (Date.now() / 3600000 + 8) % 24;
  return hour >= 0.5 && hour < 8.5;
}

// Idle chatter, now and then about the time of day (yours, not Beijing's).
function chatLine() {
  const hour = new Date().getHours();
  if ((hour >= 23 || hour < 5) && Math.random() < 0.5) return eventLine('lateNight');
  if (hour >= 6 && hour < 10 && Math.random() < 0.3) return eventLine('morning');
  return random(lines('idle'));
}

// ---------------------------------------------------------------- bubble

function say(text, { ms = 3600, typing = false } = {}) {
  stop('type', 'bubble');
  bubble.classList.add('show');
  if (!typing) {
    textEl.textContent = text;
  } else {
    const chars = Array.from(text);
    let n = 0;
    textEl.innerHTML = '<span class="caret"></span>';
    timers.type = setInterval(() => {
      n += 1;
      textEl.textContent = chars.slice(0, n).join('');
      if (n < chars.length) textEl.insertAdjacentHTML('beforeend', '<span class="caret"></span>');
      else clearInterval(timers.type);
    }, 110);
  }
  if (ms) later('bubble', ms, hideBubble);
}

function hideBubble() {
  stop('type', 'bubble');
  bubble.classList.remove('show');
  badge.classList.remove('show', 'done');
}

// ---------------------------------------------------------------- states

// Show a state's sprite; say something; go back to idle after `ms` (0 = stay).
// Whatever she was doing (walking, dancing...) stops.
function show(key, { line, ms = 3600, then = 'idle', typing = false, quiet = false } = {}) {
  if (compact ? !states[key] : !sprites[key]) return;
  if (compact && key !== 'idle') {
    followUntil = 0;
    senses.patUntil = 0;
  }
  animate();
  stop('back', 'think', 'act', 'next');
  stopWalking();
  petEl.dataset.act = '';
  current = key;
  shows += 1;
  look = 0;
  if (!compact) sprite.src = sprites[key];
  // a new sprite comes in already facing the right way, without turning round
  petEl.classList.add('snap');
  petEl.classList.toggle('mirrored', mirrored());
  petEl.dataset.state = '';
  void petEl.offsetWidth; // restart the CSS animation
  petEl.classList.remove('snap');
  petEl.dataset.state = ['happy', 'busy', 'sleep'].includes(key) ? key : 'pop';
  badge.classList.remove('show', 'done');
  if (compact && quiet && key !== 'idle') hideBubble();
  if (!quiet) say(line ?? random(lines(key)), { ms: ms || 0, typing });
  if (ms && key !== then) later('back', ms, () => show(then, { quiet: true }));
}

// R1-style deep think: the thought types out while the timer runs, then the aha.
function deepThink() {
  const seconds = 3 + Math.floor(Math.random() * 6);
  show('think', { ms: 0, typing: true, line: random(lines('think')) });
  const started = Date.now();
  badge.classList.add('show');
  badge.classList.remove('done');
  badgeText.textContent = '思考中…';
  timers.think = setInterval(() => {
    const s = Math.round((Date.now() - started) / 1000);
    badgeText.textContent = `思考中… ${s} 秒`;
    if (s >= seconds) {
      clearInterval(timers.think);
      badge.classList.add('done');
      badgeText.textContent = `已深度思考（用时 ${s} 秒）`;
      later('back', 1600, () => {
        show('aha', { ms: 3000 });
        fx('spark', 5, 70);
      });
    }
  }, 250);
}

function nap() {
  stopWalking();
  show('sleep', { ms: 0, line: offPeak() ? states.sleep.line : random(moreLines.sleep || [states.sleep.line]) });
  later('bubble', 4000, hideBubble);
  stop('zz');
  timers.zz = setInterval(() => (current === 'sleep' ? fx('z') : stop('zz')), 1500);
}

function wake() {
  show('aha', { line: eventLine('wake'), ms: 2400 });
  fx('spark', 4, 70);
}

function attention() {
  lastAttention = Date.now();
}

setInterval(() => {
  const limit = offPeak() ? NAP_AFTER_OFF_PEAK : NAP_AFTER;
  if (current === 'idle' && !pressed && !walking && !falling && !petEl.dataset.act && Date.now() - lastAttention > limit) nap();
}, 5000);

// ---------------------------------------------------------------- facing

// She is drawn facing a little to the left; facing right she is mirrored,
// except in the sprites with writing on them.
const mirrored = () => facing > 0 && states[current]?.mirror !== false;

function turn(dir) {
  if (!dir || dir === facing) return;
  facing = dir;
  lastTurn = Date.now();
  petEl.classList.toggle('mirrored', mirrored());
}

// When the pointer comes near (but not onto her) she turns towards it.
function notice(x) {
  if (walking || dragging || Date.now() - lastTurn < 1500) return;
  const box = petEl.getBoundingClientRect();
  const dx = x - (box.left + box.width / 2);
  if (Math.abs(dx) > box.width * 0.45) turn(Math.sign(dx));
}

// ---------------------------------------------------------------- effects

// Little things floating up around her head. x and y are where they start,
// as fractions of her box; dx, dy and size are in px at the 中 size.
const EFFECTS = {
  z: { text: ['Z', 'z'], x: [0.6, 0.7], y: [0.06, 0.12], dx: [8, 24], dy: [-45, -70], size: [13, 20], color: ['#8C9BE6'], ms: 2200 },
  note: { text: ['♪', '♫'], x: [0.28, 0.74], y: [0.04, 0.16], dx: [-18, 18], dy: [-40, -65], size: [15, 21], color: ['#FF7EB6', '#4D6BFE'], ms: 1600 },
  heart: { text: ['♥'], x: [0.34, 0.7], y: [0.06, 0.16], dx: [-14, 14], dy: [-35, -55], size: [13, 18], color: ['#FF6FA5'], ms: 1500 },
  question: { text: ['?'], x: [0.66, 0.7], y: [0.02, 0.05], dx: [2, 8], dy: [-18, -26], size: [20, 24], color: ['#4D6BFE'], ms: 1400 },
  spark: { text: ['✦'], x: [0.24, 0.8], y: [0.02, 0.2], dx: [-10, 10], dy: [-12, -26], size: [12, 18], color: ['#F2C230', '#8FB1FF'], ms: 900 },
  sweat: { x: [0.3, 0.72], y: [0.08, 0.16], dx: [-6, 6], dy: [18, 30], size: [9, 12], ms: 1100 },
  coin: { text: ['T'], x: [0.52, 0.52], y: [0.22, 0.24], dx: [-70, 70], dy: [0, 0], size: [15, 18], ms: 900 },
  // a click on the taskbar, under her hand in front of her
  ripple: { x: () => (facing > 0 ? [0.66, 0.74] : [0.26, 0.34]), y: [1.025, 1.035], dx: [0, 0], dy: [0, 0], size: [36, 42], ms: 700 },
};

function fx(kind, count = 1, every = 250) {
  for (let i = 0; i < count; i++) setTimeout(() => spawn(kind), i * every);
}

function spawn(kind) {
  const e = EFFECTS[kind];
  const k = petEl.offsetHeight / 300;
  const el = document.createElement('span');
  el.className = `fx fx-${kind}`;
  if (e.text) el.textContent = random(e.text);
  const set = (name, value) => el.style.setProperty(name, value);
  set('--x', `${rand(...(typeof e.x === 'function' ? e.x() : e.x)) * 100}%`);
  set('--y', `${rand(...e.y) * 100}%`);
  set('--dx', `${rand(...e.dx) * k}px`);
  set('--dy', `${rand(...e.dy) * k}px`);
  set('--size', `${rand(...e.size) * k}px`);
  if (e.color) set('--color', random(e.color));
  set('--ms', `${e.ms}ms`);
  el.addEventListener('animationend', () => el.remove());
  fxEl.append(el);
}

// ---------------------------------------------------------------- on her own

// Walk (or jog) a way along her floor, waddling. The main process moves the
// window (see walkway.js): at the edge of her screen she turns round, or
// walks on to the next screen, hopping onto its floor if that is higher or
// lower. `then` runs once she has got there.
function walk({ dir = Math.random() < 0.5 ? -1 : 1, distance, run = false, line = 'walk', then } = {}) {
  const h = petEl.offsetHeight;
  const standingUp = compact && (petEl.dataset.act === 'sit' || current === 'sleep');
  show('idle', { quiet: true, ms: 0 });
  turn(dir);
  const act = run ? 'run' : 'walk';
  walking = {
    dir,
    speed: 0,
    left: Math.max(0, Math.round(distance ?? h * rand(0.6, 1.8))),
    act,
    then,
    acc: 0,
    travel: 0,
    pending: false,
    pause: compact ? (standingUp ? 0.48 : 0.22) : character ? 0.13 : 0,
    turning: false,
    stuck: 0,
  };
  petEl.dataset.act = walking.act;
  if (!compact && line && Math.random() < 0.6) say(eventLine(line), { ms: 2600 });
  animate();
}

function stopWalking() {
  if (!walking) return;
  walking = null;
  if (['walk', 'run', 'walk-stop', 'hop'].includes(petEl.dataset.act)) petEl.dataset.act = '';
}

function arrived(w) {
  stopWalking();
  w.then?.();
}

function stepWalk(dt) {
  const w = walking;
  if (w.pause > 0) {
    w.pause -= dt;
    if (w.pause <= 0) {
      if (w.left <= 0) arrived(w);
      else if (w.turning) {
        w.turning = false;
        w.dir = -w.dir;
        petEl.dataset.act = '';
        turn(w.dir);
        w.pause = 0.26;
        if (!compact && Math.random() < 0.6) say(eventLine('turn'), { ms: 2200 });
      } else {
        petEl.dataset.act = w.act;
      }
    }
    return;
  }
  if (w.pending) return;
  if (w.left <= 0) {
    petEl.dataset.act = 'walk-stop';
    w.pause = character ? 0.30 : 0.16;
    return;
  }
  const pace = compact && w.act === 'run' ? 1.44 : 1;
  const speed = Motion.walkSpeed(w.act, w.speed, w.left - w.acc, petH * pace, dt);
  w.acc = Math.min(w.left, w.acc + (w.speed + speed) * dt / 2);
  w.speed = speed;
  const step = Math.floor(w.acc);
  if (!step) return;
  w.acc -= step;
  w.pending = true;
  window.pet.walk(w.dir * step).then(({ moved, busy, hop }) => {
    w.pending = false;
    if (character && moved && !hop && !busy) travel += moved;
    if (walking !== w) return;
    if (busy) {
      w.speed = w.acc = 0;
      return;
    }
    const distance = Math.abs(moved);
    w.left = Math.max(0, w.left - distance);
    if (hop) {
      // on to the next screen, jumping up or down onto its floor
      w.speed = w.acc = 0;
      w.pause = hop / 1000;
      petEl.dataset.act = 'hop';
      if (Math.random() < 0.7) say(eventLine('arrive'), { ms: 2600 });
      return;
    }
    if (moved) {
      w.stuck = 0;
      w.travel += distance;
    } else if (++w.stuck > 2) {
      stopWalking(); // no room either way
    } else {
      // Gather her feet at the edge before she turns around.
      w.speed = w.acc = 0;
      w.turning = true;
      w.pause = character ? 0.30 : 0.16;
      petEl.dataset.act = 'walk-stop';
    }
  }, () => { if (walking === w) stopWalking(); });
}

// An activity's animation for `ms` (see data-act in style.css).
function playAct(name, ms) {
  petEl.dataset.act = name;
  later('act', ms, () => {
    if (petEl.dataset.act === name) petEl.dataset.act = '';
  });
}

function jog() {
  walk({ run: true, distance: petEl.offsetHeight * rand(1.2, 2.5), line: 'run' });
}

// A long walk, over to the screen next door and a little way into it.
function visit(where = {}) {
  const dir = where.left && where.right ? random([-1, 1]) : where.left ? -1 : 1;
  const toEdge = (dir < 0 ? where.roomLeft : where.roomRight) || 0;
  walk({ dir, distance: toEdge + petEl.offsetHeight * rand(1, 2.5), line: 'visit' });
}

// Walk a little way along the taskbar she is standing on (not off this
// screen), then pretend to click whatever is under her hand.
function tapTaskbar(where = {}) {
  const tap = async () => {
    const here = await window.pet.where().catch(() => ({}));
    if (!here.onTaskbar || busyNow()) return; // moved off it, or doing something else by now
    window.pet.raise();
    show('idle', { line: eventLine('taskbar'), ms: 3600 });
    playAct('tap', 1500);
    fx('ripple', 3, 500);
    later('next', 2300, () => say(eventLine('taskbarAfter'), { ms: 2400 }));
  };
  const distance = petEl.offsetHeight * rand(0.3, 1.2);
  const dirs = [-1, 1].filter((d) => ((d < 0 ? where.roomLeft : where.roomRight) || 0) > distance);
  if (roam && dirs.length) walk({ dir: random(dirs), distance, line: null, then: tap });
  else tap();
}

function jump() {
  show('happy', { line: eventLine('jump'), ms: compact ? 1300 : 2400, quiet: compact });
}

function dance() {
  show('happy', { line: eventLine('dance'), ms: 4400 });
  playAct('dance', 4000);
  fx('note', 7, 550);
}

function stretch() {
  show('idle', { line: eventLine('stretch'), ms: 3200 });
  playAct('stretch', 1800);
}

function lookAround() {
  show('idle', { line: eventLine('look'), ms: 2800 });
  fx('question');
  if (character || puppet) {
    // she tilts her head one way, then the other
    look = 0.1;
    later('next', 700, () => {
      look = -0.08;
      later('next', 800, () => (look = 0));
    });
    return;
  }
  const was = facing;
  later('next', 600, () => {
    turn(-was);
    later('next', 900, () => turn(was));
  });
}

function munch() {
  show('eat', { ms: 3100, quiet: compact });
  playAct('munch', 2600);
  if (!compact) fx('coin', 4, 500);
}

function wave() {
  show('hello', { ms: 3600 });
  playAct('wave', 2800);
}

function sweat() {
  show('busy', { ms: 3600 });
  fx('sweat', 5, 450);
}

function chat() {
  show('idle', { line: chatLine(), ms: 4200 });
}

// Minutes until DeepSeek's off-peak discount (Beijing 00:30–08:30) starts,
// or until it ends if it is on now.
function offPeakCountdown() {
  const minute = Math.floor((Date.now() / 60000 + 8 * 60) % 1440);
  return minute >= 30 && minute < 510 ? { during: true, minutes: 510 - minute } : { during: false, minutes: (1470 - minute) % 1440 };
}

// She glances at the clock on your taskbar and does the DeepSeek maths.
function clock() {
  const now = new Date();
  const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
  const { during, minutes } = offPeakCountdown();
  const left = minutes >= 60 ? `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分` : `${minutes} 分钟`;
  show('idle', { line: eventLine(during ? 'clockOffPeak' : 'clock').replace('{time}', time).replace('{left}', left), ms: 4600 });
}

function sit(ms = 14000) {
  followUntil = 0;
  show('idle', { quiet: true, ms: 0 });
  playAct('sit', ms);
}

// Looking is passive. Actively following the cursor requires a menu
// command, expires after 15 s and leaves a gap around the pointer.
function noticeCursor(point) {
  const now = performance.now();
  if (pressed || dragging || falling || !compact) return;
  if (!point) {
    senses.pointer = null;
    if (now < followUntil && walking) stopWalking();
    return;
  }
  const { x, y } = point;
  senses.pointer = Math.hypot(x, y) < 1.95 ? [x * 1.6, y * 1.65] : null;
  if (now >= followUntil || !roam) return;
  const gap = Math.abs(x) - 0.52, dir = Math.sign(x);
  if (walking) {
    if (gap <= 0.05 || walking.dir !== dir) stopWalking();
    else walking.left = Math.max(1, Math.round(petH * gap));
  } else if (gap > 0.18) {
    walk({ dir, run: gap > 0.9, distance: gap * petH, line: null });
  }
}

async function sense() {
  if (sampling || pressed || dragging || falling || document.hidden || !window.pet.cursor) return;
  sampling = true;
  try {
    const pt = await window.pet.cursor();
    noticeCursor(pt);
    if (pt && !pressed && !dragging) {
      // Re-evaluate transparent areas even if the mouse stays stationary
      // while her tail or an arm passes the pointer.
      const box = petEl.getBoundingClientRect();
      const x = box.left + box.width / 2 + pt.x * petH;
      const y = box.top + (0.28 + pt.y) * petH;
      setInteractive(overPet(x, y) || overBubble(x, y));
    } else if (!pt && !pressed) setInteractive(false);
  } catch {
    senses.pointer = null;
  } finally {
    sampling = false;
  }
}

function startFollow() {
  if (!roam) return;
  show('idle', { ms: 0, quiet: true });
  followUntil = performance.now() + 15000;
  say('鼠标往哪儿跑？', { ms: 1500 });
  later('follow', 15000, () => {
    if (followUntil) {
      followUntil = 0;
      stopWalking();
    }
  });
}

// Prefer a quiet companion to a stream of random speech bubbles. Idle
// sequences have a beginning and an end, and user actions can interrupt.
function pastime(where) {
  const n = Math.random();
  if (n < 0.35 && roam) {
    const dir = (where.roomLeft || 0) > (where.roomRight || 0) ? -1 : 1;
    const visitNext = (where.left || where.right) && n < 0.045;
    if (visitNext) visit(where);
    else walk({
      dir, distance: petH * rand(0.65, 1.7), run: n < 0.12, line: null,
      then: () => { if (n > 0.16) sit(rand(9000, 16000)); },
    });
  } else if (n < 0.68) sit(rand(9000, 18000));
  else if (n < 0.80) playAct('stretch', 1800);
  else if (n < 0.89) show('think', { ms: 2800, quiet: true });
  else if (n < 0.95) show('hello', { ms: 2300, quiet: true });
  else dance();
}

// What she does every so often when nobody is playing with her, how likely
// each is, and when it makes sense (`where`: what is around her, from the
// main process).
const ACTIVITIES = [
  { weight: 24, run: () => walk(), when: () => roam },
  { weight: 8, run: jog, when: () => roam },
  { weight: 10, run: visit, when: (where) => roam && (where.left || where.right) },
  { weight: 10, run: tapTaskbar, when: (where) => where.onTaskbar },
  { weight: 12, run: deepThink },
  { weight: 8, run: dance },
  { weight: 6, run: jump },
  { weight: 6, run: stretch },
  { weight: 6, run: lookAround },
  { weight: 7, run: munch },
  { weight: 5, run: wave },
  { weight: 5, run: clock },
  { weight: 5, run: chat },
  { weight: 4, run: sweat },
  { weight: 4, run: () => show('sideeye', { ms: 3200 }) },
];

const busyNow = () => current !== 'idle' || pressed || dragging || walking || falling
  || (compact && (petEl.dataset.act || performance.now() < Math.max(followUntil, senses.patUntil) || Date.now() - lastAttention < 3500));

async function ambient() {
  later('ambient', compact ? rand(14500, 25000) : rand(5000, 12000), ambient);
  if (busyNow()) return;
  const where = (await window.pet.where().catch(() => null)) || {};
  if (busyNow()) return; // something happened while we asked
  if (compact) return pastime(where);
  const options = ACTIVITIES.filter((a) => !a.when || a.when(where));
  let roll = Math.random() * options.reduce((sum, a) => sum + a.weight, 0);
  for (const a of options) {
    roll -= a.weight;
    if (roll < 0) {
      a.run(where);
      return;
    }
  }
}

// ---------------------------------------------------------------- hit testing

// Only her own pixels (and the bubble) catch the mouse; everything else
// clicks through to the desktop.
function registerImage(key, image, ctx, withBalance = false) {
  images[key] = image;
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  const alpha = new Uint8Array(width * height);
  let sx = 0, sy = 0, ss = 0, n = 0;
  for (let i = 0; i < alpha.length; i++) {
    alpha[i] = data[i * 4 + 3];
    if (withBalance && alpha[i] > 40) {
      const x = i % width;
      const y = Math.floor(i / width);
      sx += x;
      sy += y;
      ss += x * x + y * y;
      n++;
    }
  }
  const com = n ? [sx / n, sy / n] : [width / 2, height / 2];
  const spread = n ? Math.sqrt(Math.max(0, ss / n - com[0] ** 2 - com[1] ** 2)) : height / 4;
  hitMaps[key] = { w: width, h: height, alpha, com, spread };
}

async function buildHitMap(key, url) {
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    return;
  }
  const buffer = document.createElement('canvas');
  buffer.width = img.naturalWidth;
  buffer.height = img.naturalHeight;
  const ctx = buffer.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  registerImage(key, img, ctx, true);
}

// Which point of her picture (as fractions of it) is at (x, y) in the
// window, or null if none is.
function spritePoint(x, y) {
  const box = petEl.getBoundingClientRect();
  if (puppet || drawnKey) {
    const [bx, by] = boxPoint(x, y);
    const u = bx / box.width;
    const v = (by - drawnLift) / box.height;
    if (!drawnKey) {
      const [px, py] = Puppet.PAD;
      return puppet.pick((u + px) / (1 + 2 * px), (v + py) / (1 + 2 * py));
    }
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
    return [drawnMirror ? 1 - u : u, v];
  }
  // standing, the sprite's own box (it bobs and hops); tilted, undo the tilt
  let u, v;
  if (Swing.resting(swing)) {
    const r = sprite.getBoundingClientRect();
    [u, v] = [(x - r.left) / r.width, (y - r.top) / r.height];
  } else {
    const [bx, by] = boxPoint(x, y);
    [u, v] = [bx / box.width, by / box.height];
  }
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
  return [petEl.classList.contains('mirrored') ? 1 - u : u, v];
}

function overPet(x, y) {
  if (character) {
    const [bx, by] = boxPoint(x, y);
    return character.hit(bx / petW, by / petH);
  }
  const at = spritePoint(x, y);
  if (!at) return false;
  const map = hitMaps[renderedKey || current];
  if (!map) return true;
  const px = Math.floor(at[0] * map.w);
  const py = Math.floor(at[1] * map.h);
  // look a few pixels around so thin hair strands are easy to grab
  for (let dy = -4; dy <= 4; dy += 4) {
    for (let dx = -4; dx <= 4; dx += 4) {
      const qx = px + dx, qy = py + dy;
      if (qx >= 0 && qy >= 0 && qx < map.w && qy < map.h && map.alpha[qy * map.w + qx] > 40) return true;
    }
  }
  return false;
}

function overBubble(x, y) {
  if (!bubble.classList.contains('show')) return false;
  const r = bubble.getBoundingClientRect();
  return x >= r.left && x < r.right && y >= r.top && y < r.bottom;
}

function setInteractive(on) {
  if (on === interactive) return;
  interactive = on;
  window.pet.setIgnoreMouse(!on);
}

document.addEventListener('mousemove', (e) => {
  if (pressed) return;
  const onPet = overPet(e.clientX, e.clientY);
  if (compact && !falling && character) {
    const [x, y] = boxPoint(e.clientX, e.clientY);
    const head = onPet && current !== 'sleep' && character.headAt(x / petW, y / petH);
    if (Attention.stroke(senses, performance.now(), x / petH, head)) {
      followUntil = 0;
      if (petEl.dataset.act !== 'sit') show('idle', { quiet: true, ms: 0 });
      fx('heart', 3, 170);
    }
  }
  setInteractive(onPet || overBubble(e.clientX, e.clientY));
  if (onPet) {
    attention();
    stopWalking(); // she stops to see what you want
    if (current === 'sleep') wake();
  } else {
    notice(e.clientX);
  }
});

document.addEventListener('mouseleave', () => {
  if (!pressed) setInteractive(false);
});

// ---------------------------------------------------------------- picked up

// swing.js works out how she hangs, swings and lands; this draws it. The
// pose runs on animation frames while the mouse is down, she is walking or
// she is still settling (and all the time if she is a puppet), and while
// the mouse is down each frame also has the main process move the window
// after the mouse, so window and pose move in step.
const swing = Swing.create();
let framing = false;
let lastFrame = 0;
let windowAt = null; // where the main process last put the window
let grabbedAt = [0, 0]; // where the mouse went down, in her box
let puppetDue = 0; // time since the puppet was last drawn

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function drawPose() {
  const p = Swing.pose(swing);
  swingEl.style.transform = p.angle ? `rotate(${p.angle}rad)` : '';
  squashEl.style.transform = !puppet && !drawnKey && (p.sx !== 1 || p.tx || p.ty) ? `translate(${p.tx}px, ${p.ty}px) scale(${p.sx}, ${p.sy})` : '';
}

// The puppet in her pose from motion.js: breathing, blinking, hair and
// skirt swinging after her, stepping, and so on.
function drawCharacter(dt) {
  puppetDue += dt;
  const act = petEl.dataset.act || '';
  const mirror = !character && petEl.classList.contains('mirrored');
  const settled = compact && ['sit', 'sleep'].includes(act || current) && motion.spriteT > 1 && motion.actT > 1;
  if (!articulating && !travel && (settled || Motion.calm(motion)) && puppetDue < 1 / (settled ? 16 : 24) && motion.shows === shows
      && motion.act === act && motion.mirrored === mirror && !dragging) return; // only breathing and such: fewer frames will do
  Motion.step(motion, puppetDue, {
    at: [window.screenX, window.screenY],
    walkTravel: walking?.travel,
    plantedTurn: !!walking,
    height: petH,
    sprite: current,
    shows,
    act,
    held: dragging,
    tilt: swing.angle,
    mirrored: mirror,
    look,
  });
  if (walking) walking.travel = 0;
  const elapsed = puppetDue;
  puppetDue = 0;
  if (character) {
    const crossing = act === 'hop' ? Math.min(1, motion.actT / 0.45) : null;
    const now = performance.now();
    const pose = character.render(motion, elapsed, {
      dir: facing, travel, held: dragging, width: petW, height: petH, crossing,
      turning: !!walking && !act,
      pointer: senses.pointer, pat: senses.patUntil > now, falling,
      untilFloor: (dueAt - now) / 1000,
      landed: (now - landedAt) / 1000,
    });
    articulating = pose.active;
    travel = 0;
    shadow.style.opacity = falling ? 0 : motion.shadow;
    shadow.style.transform = 'scale(' + (1 - 0.36 * pose.tuck + (pose.sit || 0) * 1.65) + ')';
    return;
  }
  const selected = Frames.select(motion);
  const frameImage = selected ? images[selected] : null;
  const pose = motion.pose;
  // The standing jump GIF draws its own vertical arc.
  const lift = selected?.startsWith('jump-in-place-') ? 0 : motion.body.ty;
  petEl.classList.toggle('drawn-frame', !!frameImage);
  if (frameImage) {
    if (selected !== drawnKey || pose.mirror !== drawnMirror) {
      const { width, height } = frameImage;
      if (frameCanvas.width !== width || frameCanvas.height !== height) {
        frameCanvas.width = width;
        frameCanvas.height = height;
      }
      frameContext.setTransform(1, 0, 0, 1, 0, 0);
      frameContext.clearRect(0, 0, width, height);
      frameContext.setTransform(pose.mirror ? -1 : 1, 0, 0, 1, pose.mirror ? width : 0, 0);
      frameContext.drawImage(frameImage, 0, 0);
    }
    frameCanvas.style.transform = lift ? `translateY(${lift}px)` : '';
  } else if (puppet && images[current]) {
    puppet.show(current, images[current], rigs[current]);
    puppet.draw(pose);
    canvas.style.transform = lift ? `translateY(${lift}px)` : '';
  }
  shadow.style.opacity = motion.shadow;
  shadow.style.transform = motion.shadowScale !== 1 ? `scale(${motion.shadowScale})` : '';
  drawnKey = frameImage ? selected : null;
  renderedKey = drawnKey || (puppet ? current : null);
  drawnMirror = pose.mirror;
  drawnLift = lift;
}

function frame(now) {
  const dt = clamp((now - lastFrame) / 1000, 0.001, 0.05);
  lastFrame = now;
  if (pressed) window.pet.dragTick().then((at) => { if (at) windowAt = at; });
  const moving = pressed || walking || !Swing.resting(swing);
  if (moving) {
    Swing.step(swing, dt, windowAt);
    drawPose();
  }
  drawCharacter(dt);
  if (walking) stepWalk(dt);
  if (character || puppet || moving || drawnKey) requestAnimationFrame(frame);
  else framing = false;
}

function animate() {
  if (framing) return;
  framing = true;
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

// A point in the window as a point in her own box, undoing her tilt and squash.
function boxPoint(clientX, clientY) {
  const box = petEl.getBoundingClientRect();
  let x = clientX - box.left;
  let y = clientY - box.top;
  const p = Swing.pose(swing);
  if (p.angle) {
    const [ox, oy] = swing.pivot;
    const c = Math.cos(p.angle);
    const s = Math.sin(p.angle);
    [x, y] = [ox + (x - ox) * c + (y - oy) * s, oy - (x - ox) * s + (y - oy) * c];
  }
  if (puppet || drawnKey) return [x, y];
  const [fx, fy] = [box.width / 2, box.height];
  return [fx + (x - p.tx - fx) / p.sx, fy + (y - p.ty - fy) / p.sy];
}

function pickUp() {
  dragging = true;
  falling = false;
  dueAt = Infinity;
  landedAt = -Infinity;
  followUntil = 0;
  senses.pointer = null;
  // she is carried as the surprised sprite, so her balance is that sprite's
  show('aha', { line: eventLine('pickUp'), ms: 0, quiet: compact });
  const box = petEl.getBoundingClientRect();
  const map = hitMaps[current];
  const com = map ? [(map.com[0] * box.width) / map.w, (map.com[1] * box.height) / map.h] : [box.width / 2, box.height / 2];
  if (!character && petEl.classList.contains('mirrored')) com[0] = box.width - com[0];
  const spread = map ? (map.spread * box.height) / map.h : box.height / 4;
  Swing.grab(swing, { pivot: grabbedAt, com, spread, size: [box.width, box.height], at: windowAt || [window.screenX, window.screenY] });
  petEl.style.setProperty('--pivot-x', `${grabbedAt[0]}px`);
  petEl.style.setProperty('--pivot-y', `${grabbedAt[1]}px`);
  petEl.classList.add('held');
  animate();
}

function setDown(air = false, dropMs = Infinity) {
  falling = air;
  dueAt = air ? performance.now() + dropMs : Infinity;
  dragging = false;
  petEl.classList.remove('held');
  Swing.release(swing);
  animate();
  show('idle', { line: eventLine('setDown'), ms: 2600, quiet: compact });
}

// ---------------------------------------------------------------- mouse

petEl.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || !overPet(e.clientX, e.clientY)) return;
  pressed = true;
  attention();
  stopWalking();
  grabbedAt = boxPoint(e.clientX, e.clientY);
  windowAt = null;
  window.pet.dragStart();
  animate();
});

window.addEventListener('mouseup', async (e) => {
  if (e.button !== 0 || !pressed) return;
  pressed = false;
  const { moved, falling: air, dropMs } = await window.pet.dragEnd();
  if (dragging) setDown(air, dropMs);
  else if (!moved) click(e.detail);
});

// Use the native click count, but only after the main process has ruled
// out a drag. A separate dblclick handler races the async mouseup above.
function click(detail = 1) {
  const now = Date.now();
  clicks = clicks.filter((t) => now - t < POKE_WINDOW);
  clicks.push(now);
  if (compact && clicks.length === 1 && petEl.dataset.act === 'sit') {
    show('idle', { quiet: true, ms: 0 });
  } else if (clicks.length >= BUSY_CLICKS) {
    clicks = [];
    show('busy', { line: states.busy.line, ms: 4200 });
    fx('sweat', 4, 300);
  } else if (clicks.length >= SIDEEYE_CLICKS) {
    if (current !== 'sideeye') show('sideeye', { ms: 3200 });
  } else if (detail === 2 && clicks.length === 2) {
    munch();
  } else if (current !== 'busy') {
    if (compact) jump();
    else show('happy', { ms: 3200 });
    fx('heart', 3, 150);
  }
}

document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  attention();
  window.pet.showMenu();
});

// ---------------------------------------------------------------- main process

function applyGeometry(g) {
  petH = g.petH;
  petW = g.petW;
  document.documentElement.style.setProperty('--pet-w', `${g.petW}px`);
  document.documentElement.style.setProperty('--pet-h', `${g.petH}px`);
  document.documentElement.style.setProperty('--floor', `${g.floor}px`);
}

window.pet.onCommand((cmd) => {
  attention();
  if (cmd.type === 'land') {
    falling = false;
    dueAt = Infinity;
    landedAt = performance.now();
  } else if (cmd.type === 'relocated') {
    followUntil = 0;
    stopWalking();
    travel = 0;
    senses.pointer = null;
  } else if (cmd.type === 'outfit') {
    character?.setOutfit?.(cmd.outfit);
  } else if (cmd.type === 'sit') {
    if (!dragging && !falling) sit(60000);
  } else if (cmd.type === 'follow') {
    if (!dragging && !falling) startFollow();
  } else if (cmd.type === 'stroll') {
    if (roam && !dragging && !falling) {
      followUntil = 0;
      walk({ distance: petH * 1.6, line: null });
    }
  } else if (cmd.type === 'state') {
    followUntil = 0;
    stopWalking();
    if (cmd.key === 'eat') munch();
    else if (cmd.key === 'think') deepThink();
    else if (cmd.key === 'sleep') nap();
    else show(cmd.key, { ms: cmd.key === 'idle' ? 3600 : 4200 });
  } else if (cmd.type === 'say') {
    stopWalking();
    if (current === 'sleep') wake();
    else show('hello', { line: random([...lines('hello'), chatLine()]) });
  } else if (cmd.type === 'update') {
    if (dragging) return;
    stopWalking();
    const line = (kind) => eventLine(kind).replace('{version}', cmd.version);
    if (cmd.status) say(cmd.status, { ms: 6000 });
    else if (cmd.failed) show('busy', { line: line('updateFailed'), ms: 4200 });
    else if (cmd.upToDate) show('happy', { line: line('upToDate'), ms: 3600 });
    else {
      show('aha', { line: line('update'), ms: 6000 });
      fx('spark', 5, 70);
    }
  } else if (cmd.type === 'roam') {
    roam = cmd.on;
    if (!roam) { followUntil = 0; stopWalking(); }
  } else if (cmd.type === 'geometry') {
    applyGeometry(cmd.geometry);
  } else if (cmd.type === 'drag-begin') {
    pickUp();
  } else if (cmd.type === 'drag-end') {
    // the main process stopped following the mouse (she lost focus)
    pressed = false;
    if (dragging) setDown(cmd.falling, cmd.dropMs);
  }
});

async function winterSheet(src) {
  if (!src) return null;
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    if (WinterOutfit.valid(image)) return image;
  } catch (error) {
    console.warn('Winter illustration unavailable', error);
  }
  return null;
}

async function start() {
  const init = await window.pet.init();
  ({ states, moreLines, sprites } = init);
  eventLines = init.eventLines || {};
  rigs = init.rigs || {};
  roam = init.roam !== false;
  applyGeometry(init.geometry);
  compact = init.companion === true;
  await Promise.all(Object.entries(sprites).map(([key, url]) => buildHitMap(key, url)));
  try {
    if (compact) {
      if (init.portrait) {
        try {
          const image = new Image();
          image.src = init.portrait;
          await image.decode();
          const [atlas, gait] = await Promise.all([winterSheet(init.winterAtlas), winterSheet(init.winterGait)]);
          character = Portrait.create(frameCanvas, image, init.outfit, atlas, gait);
          petEl.classList.add('portrait');
        } catch (error) {
          console.warn('Using fallback whale drawing', error);
        }
      }
      character ??= Whale.create(frameCanvas);
      petEl.classList.add('companion');
      setInterval(sense, 80);
    } else {
      character = Character.create(frameCanvas, images);
    }
    petEl.classList.add('layered', 'drawn-frame');
  } catch (error) {
    console.warn('Using original animation renderer:', error);
    await Promise.all(Object.entries(init.animations || {}).map(([key, bytes]) => Frames.load(key, bytes, registerImage)));
    puppet = Puppet.create(canvas);
  }
  if (puppet) {
    petEl.classList.add('puppet');
    // GIF actions use the 2D canvas independently of WebGL.
    canvas.addEventListener('webglcontextlost', () => {
      puppet = null;
      petEl.classList.remove('puppet');
    });
  }
  show('hello', { line: states.hello.line, quiet: compact, ms: compact ? 2700 : 4200 });
  later('ambient', 9000, ambient);
  animate();
}

start();
