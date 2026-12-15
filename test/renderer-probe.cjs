// Hidden page, no network, tray or real desktop movement. Only the OS end
// of IPC is stubbed. Run this through renderer.test.mjs with a fresh profile.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const root = path.resolve(__dirname, '..');
  const { STATES, MORE_LINES, EVENT_LINES, RIGS } = await import('../art/states.mjs');
  const companion = process.argv.includes('--companion');
  const sprites = {};
  for (const key of companion ? [] : Object.keys(STATES)) {
    const file = path.join(root, 'art/png', key + '.png');
    sprites[key] = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
  }
  ipcMain.handle('pet:cursor', () => null);
  ipcMain.handle('pet:init', () => ({
    companion,
    portrait: companion ? 'data:image/webp;base64,' + fs.readFileSync(path.join(root, 'app/whale.webp'), 'base64') : null,
    states: STATES, moreLines: MORE_LINES, eventLines: EVENT_LINES, rigs: RIGS, sprites,
    roam: false, geometry: { petW: 204, petH: 300, floor: 18 },
  }));
  ipcMain.handle('pet:where', () => ({}));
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
      ref.src = (await window.pet.init()).portrait;
      await ref.decode();
      const art = Portrait.layers(ref);
      const alpha = (name, x, y) => {
        const part = art[name];
        return part.canvas.getContext('2d').getImageData(x - part.x, y - part.y, 1, 1).data[3];
      };
      for (const [key, x, y] of [['head',425,64], ['dress',376,703], ['handL',286,609], ['handR',502,610], ['tail',858,626]]) {
        if (alpha(key, x, y) < 250) throw Error('missing detail ' + key);
      }
      for (const [key, x, y] of [['head',60,108], ['hairL',105,565], ['hairR',728,532], ['dress',286,609], ['dress',502,610]]) {
        if (alpha(key, x, y) > 3) throw Error('unexpected opaque texture ' + key);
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
