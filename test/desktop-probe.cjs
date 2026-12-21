// Isolated native-window integration test. Use only on a CI desktop.
// Launch the real main module, tray, transparent window and preload together.
// Never send OS input or move the user's pointer.
const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

async function run() {
  if (!process.env.PET_TEST_PROFILE) throw Error('missing temporary profile');
  const profile = process.env.PET_TEST_PROFILE;
  app.setPath('userData', profile);
  fs.writeFileSync(path.join(profile, 'settings.json'), JSON.stringify({ roam: false }));
  await import('../app/main.js');
  await app.whenReady();
  assert.equal(app.getPath('userData'), profile);
  const start = Date.now();
  let win;
  while (Date.now() - start < 10000) {
    win = BrowserWindow.getAllWindows()[0];
    if (win?.isVisible() && !win.webContents.isLoading()) break;
    await delay(50);
  }
  assert.ok(win?.isVisible(), 'desktop window did not appear');
  assert.ok(win.isAlwaysOnTop(), 'missing floating level');
  assert.equal(win.hasShadow(), false);
  assert.equal(win.isResizable(), false);
  const before = win.getBounds();
  const scene = await win.webContents.executeJavaScript(`(async () => {
    const end = performance.now() + 3500;
    while ((!document.querySelector('#pet.companion.portrait') || document.getElementById('frames').height <= 150) && performance.now() < end) {
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    const frame = document.getElementById('frames');
    const {width, height} = frame;
    const rgba = frame.getContext('2d').getImageData(0, 0, width, height).data;
    let clear = 0, opaque = 0;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] === 0) ++clear;
      if (rgba[i] > 220) ++opaque;
    }
    return {
      outfit: character.outfit, clear, opaque, companion: !!document.querySelector('#pet.companion.portrait'),
      root: getComputedStyle(document.body).backgroundColor,
      moved: (await window.pet.walk(-32)).moved
    };
  })()`);
  assert.equal(scene.outfit, 'winter');
  assert.ok(scene.companion && scene.clear > 1000 && scene.opaque > 1000, JSON.stringify(scene));
  assert.equal(scene.root, 'rgba(0, 0, 0, 0)');
  assert.equal(scene.moved, -32);
  // The renderer must handle both wardrobe commands on the same page.
  for (const outfit of ['maid', 'winter']) {
    win.webContents.send('pet:command', { type: 'outfit', outfit });
    const end = Date.now() + 2000;
    while (await win.webContents.executeJavaScript('character.outfit') !== outfit) {
      assert.ok(Date.now() < end, 'wardrobe command timed out for ' + outfit);
      await delay(25);
    }
  }
  await delay(150);
  const after = win.getBounds();
  assert.ok(Math.abs(before.x - after.x - 32) <= 1, JSON.stringify({ before, after }));
  assert.ok(Math.abs(before.y - after.y) <= 1);
  console.log('visible desktop and native movement verified', before.x, after.x, scene.opaque);
}

run().then(() => app.exit(0), error => {
  console.error(error);
  app.exit(1);
});
