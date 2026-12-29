// Hidden page, no network, tray or real desktop movement. Only the OS end
// of IPC is stubbed. Run this through renderer.test.mjs with a fresh profile.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const root = path.resolve(__dirname, '..');
  const { STATES, MORE_LINES, EVENT_LINES, RIGS } = await import('../art/states.mjs');
  const outfit = process.argv.includes('--winter') ? 'winter' : 'maid';
  const companion = outfit === 'winter' || process.argv.includes('--companion');
  const sprites = {};
  for (const key of companion ? [] : Object.keys(STATES)) {
    const file = path.join(root, 'art/png', key + '.png');
    sprites[key] = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
  }
  ipcMain.handle('pet:cursor', () => null);
  ipcMain.handle('pet:init', () => ({
    companion, outfit,
    winterAtlas: companion ? 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'app/winter.webp'), 'base64') : null,
    winterGait: companion ? 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'app/winter-gait.webp'), 'base64') : null,
    portrait: companion ? 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'app/whale.webp'), 'base64') : null,
    states: STATES, moreLines: MORE_LINES, eventLines: EVENT_LINES, rigs: RIGS, sprites,
    roam: false, geometry: { petW: 204, petH: 300, floor: 18 },
  }));
  ipcMain.handle('pet:where', () => ({}));
  ipcMain.handle('pet:drag-end', () => ({ moved: false }));
  let movedTotal = 0;
  ipcMain.handle('pet:walk', (_, moved) => {
    movedTotal += moved;
    return { moved };
  });
  const win = new BrowserWindow({
    show: false, width: 440, height: 500,
    webPreferences: { preload: path.join(root, 'app/preload.cjs'), backgroundThrottling: false },
  });
  await win.loadFile(path.join(root, 'app/index.html'));
  const result = await win.webContents.executeJavaScript(`(async () => {
    const until = performance.now() + 15000;
    while (!character && performance.now() < until) await new Promise(r => setTimeout(r, 30));
    if (!character || !petEl.classList.contains('layered')) throw Error('layered renderer did not start');
    stop('ambient', 'back');
    if (compact !== ${companion} || (compact && (!character.headAt || !petEl.classList.contains('portrait')))) throw Error('unexpected renderer');
    if (compact) {
      // Read the shipped WebP in Chromium. Whites enclosed by ink stay
      // opaque, while the desktop and the spaces inside curls show through.
      const ref = new Image();
      const { portrait, outfit, winterAtlas } = await window.pet.init();
      if (character.outfit !== outfit) throw Error('wrong outfit at startup');
      const winter = outfit === 'winter';
      ref.src = portrait;
      await ref.decode();
      const atlas = new Image();
      atlas.src = winterAtlas;
      await atlas.decode();
      if (!WinterOutfit.valid(atlas)) throw Error('bad winter atlas');
      const art = Portrait.layers(ref);
      const alpha = (name, x, y) => {
        const part = art[name];
        return part.canvas.getContext('2d').getImageData(x - part.x, y - part.y, 1, 1).data[3];
      };
      for (const [key, x, y] of [['head',425,64], ['dress',376,703], ['handL',289,611], ['handR',502,608], ['tail',858,626]]) {
        if (alpha(key, x, y) < 250) throw Error('missing detail ' + key);
      }
      for (const [key, x, y] of [['head',60,108], ['hairL',105,565], ['hairR',728,532], ['dress',286,609], ['dress',502,610]]) {
        if (alpha(key, x, y) > 3) throw Error('unexpected opaque texture ' + key);
      }
      // Resting palms and cuff highlights must come from the shipped art.
      const source = document.createElement('canvas').getContext('2d');
      for (const [key, x, y] of [['handL',289,611], ['handR',502,608], ['handL',256,630], ['handR',538,626]]) {
        source.drawImage(ref, x, y + 563, 1, 1, 0, 0, 1, 1);
        const expected = source.getImageData(0, 0, 1, 1).data;
        const layer = art[key];
        const actual = layer.canvas.getContext('2d').getImageData(x - layer.x, y - layer.y, 1, 1).data;
        if (actual.some((v,i) => Math.abs(v - expected[i]) > 2)) throw Error('changed painted hand ' + key);
      }
      // Sample both palms during the greeting and in front of the plush.
      const probe = document.createElement('canvas');
      const model = Portrait.create(probe, ref, outfit, atlas);
      const motionTest = Motion.create(() => 0.5);
      const tick = (sprite, act, frames) => {
        let pose;
        for (let j = 0; j < frames; j++) {
          Motion.step(motionTest, 1/24, {
            at: [0,0], walkTravel: 0, shows: sprite === 'hello' ? 1 : 2,
            height: 300, sprite, act, held: false, tilt: 0, mirrored: false
          });
          pose = model.render(motionTest, 1/24, { dir: -1, width: 204, height: 300, travel: 0 });
        }
        const painted = model.outfit === 'winter';
        const rig = painted ? WinterOutfit.layout(pose) : PortraitHands.layout(pose);
        const tilt = painted ? rig.tilt : 0.26 * pose.tilt - 0.018 * pose.balance;
        const dx = painted ? rig.dx : 1.7 * pose.waistX + 0.5 * pose.hem;
        const dy = painted ? rig.dy : (pose.waistY - 68 * pose.sit)*1.12 + 37 * pose.sit;
        const oy = painted ? 646 : 656;
        const sample = (u, v) => {
          const scale = probe.height / 1.24 / 957;
          return probe.getContext('2d').getImageData(Math.floor(probe.width/2 + scale*(u-412)), Math.floor(probe.height / 1.24 * 1.18 + scale*(v-895)), 1, 1).data;
        };
        const pixel = (x, y) => {
          const u = 397 + dx + (x-397)*Math.cos(tilt) - (y-oy)*Math.sin(tilt);
          const v = oy + dy + (x-397)*Math.sin(tilt) + (y-oy)*Math.cos(tilt);
          return sample(u, v);
        };
        return { ...rig, pixel, sample };
      };
      const skin = ([r,g,b,a]) => r > 209 && r > b && g > 152 && a > 240;
      const wave = tick('hello', '', 15);
      const a = wave.arms[1];
      for (const h of wave.arms) {
        if (!skin(wave.pixel(h.cx, h.cy))) throw Error('missing painted palm');
      }
      const finger = winter ? a.angle : a.angle - 1.25;
      const tip = winter ? 12 : 18;
      if (!skin(wave.pixel(a.cx + tip * Math.sin(finger),
                           a.cy + (winter ? 1 : -1) * tip * Math.cos(finger)))) throw Error('missing raised fingertips');
      if (winter) {
        for (const h of wave.arms) {
          const [r,g,b] = wave.pixel(h.wx, h.wy);
          if (Math.min(r,g,b) < 186) throw Error('missing winter cuff');
        }
      }
      const hug = tick('idle', 'sit', 40);
      for (const arm of hug.arms) {
        if (!skin(hug.pixel(arm.cx, arm.cy))) throw Error('grip hidden behind whale');
      }
      const blue = hug.pixel(hug.toy.x - 20, hug.toy.y - 30);
      if (blue[2] - blue[0] < 40) throw Error('missing whale');
      if (winter) {
        for (const foot of hug.feet) {
          const [r, , b, a] = hug.sample(foot.x, foot.y - 18);
          if (a < 230 || b - r < 30) throw Error('seated boot hidden by coat');
        }
        model.setOutfit('maid');
        const swap = tick('idle', 'sit', 1);
        if (swap.toy.size < 0.98 || model.outfit !== 'maid') throw Error('outfit change interrupted hug');
        model.setOutfit('winter');
        const restore = tick('idle', 'sit', 1);
        if (restore.toy.size < 0.98 || model.outfit !== 'winter') throw Error('winter restore interrupted hug');
      }
      // The notch must remove only the token, not the coat beneath it.
      const gold = ([r,g,b,a]) => r > 200 && g > 130 && r - b > 60 && a > 230;
      const before = tick('eat', 'munch', 22);
      if (!gold(before.pixel(before.toy.x, before.toy.y - 45))) throw Error('missing token');
      const after = tick('eat', 'munch', 22);
      const notch = after.pixel(after.toy.x, after.toy.y - 45);
      if (gold(notch) || notch[3] < 230 || !gold(after.pixel(after.toy.x + 22, after.toy.y - 6))) {
        throw Error('incorrect bite mask');
      }
      // Use the actual page instance so this also exercises atlas loading.
      // The trailing flukes extend outside the nominal pet box. The same
      // point ahead of her must let the desktop receive the mouse.
      if (winter) {
        for (const dir of [-1, 1]) {
          walk({ dir, distance: 30, line: null });
          for (let i = 0; i < 18; i++) drawCharacter(1 / 30);
          if (!character.hit(0.5 - dir * 0.55, 0.745) || character.hit(0.5 + dir * 0.55, 0.745)) {
            throw Error('side view did not follow direction ' + dir);
          }
          if (!character.headAt(0.5, 0.32) || character.headAt(0.5, 0.85)) throw Error('side head hit test');
          // Sample both passing poses at the largest desktop size. Only
          // one boot is supporting her; its sole must reach the floor.
          for (let i = 1; i <= 18; i++) {
            character.render(motion, 1 / 30, {
              dir, width: 326, height: 480, travel: dir * 190 * 480 / 957 / 24
            });
            if (i !== 6 && i !== 18) continue;
            const scale = frameCanvas.height / 1.24 / 480;
            const row = Math.floor((480 * 1.18 - 1) * scale);
            const strip = frameContext.getImageData(frameCanvas.width / 2 - 50, row, 100, 1).data;
            if (!strip.some((v, j) => j % 4 === 3 && v > 125)) throw Error('walking boot above the floor');
          }
          stopWalking();
          for (let i = 0; i < 12; i++) drawCharacter(1 / 30);
        }
      }
    }
    const names = Object.keys(states);
    for (const state of names) {
      show(state, { ms: 0, quiet: true });
      for (let i = 0; i < 10; ++i) drawCharacter(1 / 30);
      const box = petEl.getBoundingClientRect();
      const rendered = frameCanvas.getBoundingClientRect();
      if (Math.abs(rendered.width / box.width - (compact ? 1.70 : 1.48)) > .01) throw Error('CSS canvas geometry');
      let hits = 0, misses = 0;
      const w = frameCanvas.width, h = frameCanvas.height;
      const pixels = frameContext.getImageData(0, 0, w, h).data;
      for (let y = 4; y < h; y += 8) {
        for (let x = 4; x < w; x += 8) {
          const alpha = pixels[(y * w + x) * 4 + 3];
          const hit = overPet(rendered.left + (x + .5) / w * rendered.width, rendered.top + (y + .5) / h * rendered.height);
          if (alpha > 230) ++hits;
          if ((alpha > 230 && !hit) || (alpha < 3 && hit)) ++misses;
        }
      }
      if (hits < 160 || misses > hits * .05) throw Error(state + ' ' + JSON.stringify({hits,misses}));
    }
    if (compact) {
      show('idle', { ms: 0, quiet: true });
      for (let i = 0; i < 30; i++) drawCharacter(1/30);
      const box = petEl.getBoundingClientRect();
      for (const u of [0.37, 0.64, 0.44]) {
        document.dispatchEvent(new MouseEvent('mousemove', {
          clientX: box.left + box.width * u, clientY: box.top + box.height * 0.22
        }));
      }
      if (senses.patUntil < performance.now()) throw Error('missed a head stroke');
      sit();
      if (petEl.dataset.act !== 'sit') throw Error('did not sit');
      click();
      if (petEl.dataset.act) throw Error('did not stand');
      roam = true;
      startFollow();
      noticeCursor({x: -1.8, y: 0});
      if (walking?.dir !== -1 || walking.act !== 'run') throw Error('did not follow');
      noticeCursor({x: -0.3, y: 0});
      if (walking) throw Error('ignored follow gap');
      followUntil = senses.patUntil = 0;
    }
    // Chromium dispatches dblclick before the mouseup IPC reply returns.
    // The reply must not turn feeding back into a single-click jump.
    clicks = [];
    show('idle', { ms: 0, quiet: true });
    for (let i = 0; i < 30; i++) drawCharacter(1 / 30);
    const body = petEl.getBoundingClientRect();
    const point = { clientX: body.left + body.width / 2, clientY: body.top + body.height / 2 };
    for (const [i, expected] of ['happy', 'eat', 'sideeye', 'sideeye', 'busy'].entries()) {
      const options = { ...point, detail: i + 1, bubbles: true };
      petEl.dispatchEvent(new MouseEvent('mousedown', options));
      petEl.dispatchEvent(new MouseEvent('mouseup', options));
      if (i === 1) petEl.dispatchEvent(new MouseEvent('dblclick', options));
      const deadline = performance.now() + 2000;
      while (clicks.length !== (i + 1) % 5 && performance.now() < deadline) {
        await new Promise(r => setTimeout(r, 5));
      }
      if (current !== expected || (i === 1 && petEl.dataset.act !== 'munch')) {
        throw Error('click ' + (i + 1) + ': expected ' + expected + ', got ' + current);
      }
    }
    // A minimized or hidden Windows runner need not deliver display ticks.
    // Advance the real frame callback at 60 Hz, yielding for each IPC reply.
    // An already scheduled native callback may run once before the first tick.
    const native = window.requestAnimationFrame;
    let next = frame;
    window.requestAnimationFrame = cb => { next = cb; return 0; };
    try {
      walk({dir: -1, distance: 12, line: null});
      for (let tick = 0; tick < 120 && walking; ++tick) {
        const draw = next;
        next = null;
        if (!draw) throw Error('frame loop stopped while walking');
        draw(lastFrame + 1000 / 60);
        const end = performance.now() + 3000;
        while (walking?.pending && performance.now() < end) await new Promise(r => setTimeout(r, 4));
        if (walking?.pending) throw Error('walk IPC did not complete');
      }
      if (walking || petEl.dataset.act) throw Error('walk did not settle ' + JSON.stringify(walking));
    } finally {
      window.requestAnimationFrame = native;
    }
    return names.length;
  })()`);
  if (movedTotal !== -12) throw Error('unexpected travel ' + movedTotal);
  console.log('rendered ' + result + ' states');
  app.exit(0);
}).catch(error => {
  console.error(error);
  app.exit(1);
});
