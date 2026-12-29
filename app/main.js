// DeepSeek-Pet — Electron main process.
//
// One small frameless, transparent, always-on-top window holds the pet and
// her speech bubble. The window ignores the mouse except over her own
// pixels (the renderer tells us), so the desktop underneath stays usable.

import { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, net, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATES, MORE_LINES, EVENT_LINES, RIGS } from '../art/states.mjs';
import { canInstallUpdate, installWindowsUpdate, isNewer, latestRelease } from './update.js';
import { bodySize, dropPosition, fitPosition, home, hopPosition, landing } from './desk.js';
import { surroundings, walkStep } from './walkway.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const spriteDir = path.join(here, '..', 'art', 'png');

// Pet height in logical pixels. The sprites are about 1300 px tall, enough
// for the largest size on a 4K screen at 200% scaling.
const SIZES = {
  small: { label: '小', height: 240 },
  medium: { label: '中', height: 300 },
  large: { label: '大', height: 380 },
  xlarge: { label: '特大', height: 480 },
};
const BUBBLE_ROOM = 72; // space above her for the speech bubble
const MIN_WIDTH = 340; // wide enough for the bubble
// Room around her, in pet heights, so she isn't cut off when she swings
// while carried.
const SWING_ROOM = 0.26; // on each side
const FLOOR_ROOM = 0.06; // below her feet

const isMac = process.platform === 'darwin';
const isLinux = process.platform === 'linux';

let win = null;
let tray = null;
let settings = { companion: true, outfit: 'winter', gravity: true, size: 'medium', onTop: true, roam: true, crossScreens: true, x: null, y: null };
const sprites = {};
const animations = {};
let spriteSize = [908, 1337];
let drop = null;
let drag = null;
let hop = null; // hopping between screens: the timer moving her
let saveTimer = null;
let displayTimer = null;
let update = null;
let releaseCheck = null;
let manualUpdate = '';
let updater = null;

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try {
    settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) };
  } catch {
    // first run: keep the defaults
  }
  if (settings.outfit !== 'maid') settings.outfit = 'winter';
  if (!SIZES[settings.size]) settings.size = 'medium';
}

// Saves where she is now too, so a save for some other setting never
// writes an old position (or drops one that was about to be saved).
function saveSettings() {
  clearTimeout(saveTimer);
  if (win && !drag) [settings.x, settings.y] = win.getPosition();
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
}

// Remember where she is once she has stopped moving for a moment.
function savePositionSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSettings, 800);
}

function loadPortrait(file) {
  // Use a data URL so pixel hit testing also works under file: in app.asar.
  try {
    return 'data:image/webp;base64,' + fs.readFileSync(path.join(here, file), 'base64');
  } catch (error) {
    console.warn('Whale illustration unavailable', error.message);
    return null;
  }
}

function loadSprites() {
  if (settings.companion || sprites.idle) return;
  for (const key of Object.keys(STATES)) {
    const image = nativeImage.createFromPath(path.join(spriteDir, `${key}.png`));
    if (image.isEmpty()) continue;
    // data URLs keep the renderer's canvas untainted, so it can hit-test her pixels
    sprites[key] = image.toDataURL();
    const { width, height } = image.getSize();
    spriteSize = [width, height];
  }
  for (const key of ['walk', 'wave', 'munch', 'jump', 'jump-in-place']) {
    const file = path.join(spriteDir, '..', 'animation', `${key}.gif`);
    if (fs.existsSync(file)) animations[key] = new Uint8Array(fs.readFileSync(file));
  }
}

function geometry(size = settings.size) {
  const petH = SIZES[size].height;
  const petW = Math.round((petH * spriteSize[0]) / spriteSize[1]);
  const floor = Math.round(petH * FLOOR_ROOM);
  const width = Math.max(petW + 2 * Math.round(petH * SWING_ROOM), MIN_WIDTH);
  return { petW, petH, floor, width, height: BUBBLE_ROOM + petH + floor };
}

function createWindow() {
  const g = geometry();
  const start = Number.isSafeInteger(settings.x) && Number.isSafeInteger(settings.y)
    ? fitPosition(settings, g, settings.companion, screen.getAllDisplays())
    : home(screen.getPrimaryDisplay().workArea, g);

  win = new BrowserWindow({
    width: g.width,
    height: g.height,
    x: Math.round(start.x),
    y: Math.round(start.y),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: settings.onTop,
    show: false,
    title: 'DeepSeek-Pet',
    webPreferences: {
      preload: path.join(here, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.setAlwaysOnTop(settings.onTop, 'floating');
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  // Click-through until the pointer is over her. Linux can't forward mouse
  // moves to an ignoring window, so there the window just stays clickable.
  if (!isLinux) win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(here, 'index.html'));
  win.once('ready-to-show', () => win.showInactive());
  // if the mouse-up got lost, stop following the cursor once she loses focus
  win.on('blur', () => {
    if (!drag) return;
    send({ type: 'drag-end', ...releaseDrag() });
  });
  win.on('moved', () => {
    if (!drag) savePositionSoon(); // a drag saves when it ends
  });
}

function send(command) {
  win?.webContents.send('pet:command', command);
}

function resize(size) {
  if (drop || hop || drag) return;
  const before = win.getBounds();
  const old = geometry();
  const g = geometry(size);
  settings.size = size;
  // keep her feet where they were
  const pos = fitPosition({
    x: Math.round(before.x + (before.width - g.width) / 2),
    y: before.y + before.height - old.floor - (g.height - g.floor),
  }, g, settings.companion, screen.getAllDisplays());
  win.setBounds({ ...pos, width: g.width, height: g.height });
  saveSettings();
  send({ type: 'geometry', geometry: g });
}

function setRoam(roam) {
  settings.roam = roam;
  saveSettings();
  send({ type: 'roam', on: roam });
}

function setCrossScreens(cross) {
  settings.crossScreens = cross;
  saveSettings();
}

function setOnTop(onTop) {
  settings.onTop = onTop;
  win.setAlwaysOnTop(onTop, 'floating');
  saveSettings();
}

function toggleVisible() {
  if (win.isVisible()) win.hide();
  else win.showInactive();
}

// A tray command works even when the pet is hidden or unreachable. Look
// up the id again since a display may disappear while the menu is open.
function moveToDisplay(id) {
  const target = screen.getAllDisplays().find(d => d.id === id) ?? screen.getPrimaryDisplay();
  if (drag) send({ type: 'drag-end', moved: finishDrag() });
  stopFlight();
  const g = geometry();
  win.setBounds({ ...home(target.workArea, g), width: g.width, height: g.height });
  send({ type: 'relocated' });
  win.showInactive();
  saveSettings();
}

function displayMenu() {
  const primary = screen.getPrimaryDisplay().id;
  const displays = screen.getAllDisplays().sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y);
  if (displays.length < 2) return { label: '回到主屏幕', click: () => moveToDisplay(primary) };
  return {
    label: '移到屏幕',
    submenu: displays.map((d, i) => ({
      label: `屏幕 ${i + 1}${d.id === primary ? '（主屏幕）' : ''} · ${d.label || d.bounds.width + ' × ' + d.bounds.height}`,
      click: () => moveToDisplay(d.id),
    })),
  };
}

// Unplugging a monitor can fire several events. Let a drag or jump finish
// before correcting the position, and never unhide the pet automatically.
function displaysChanged() {
  clearTimeout(displayTimer);
  displayTimer = setTimeout(() => {
    if (!win || win.isDestroyed()) return;
    if (drag || drop || hop) return displaysChanged();
    const displays = screen.getAllDisplays();
    if (!displays.length) return;
    refreshTray();
    const b = win.getBounds(), g = geometry();
    const pos = fitPosition(b, g, settings.companion, displays);
    if (pos.x === b.x && pos.y === b.y) return;
    win.setBounds({ ...pos, width: g.width, height: g.height });
    send({ type: 'relocated' });
    saveSettings();
  }, 200);
}

function chooseArt(companion, outfit = settings.outfit) {
  if (drag || drop || hop || (settings.companion === companion && settings.outfit === outfit)) return;
  const wardrobeOnly = companion && settings.companion;
  settings.outfit = outfit;
  settings.companion = companion;
  saveSettings();
  if (wardrobeOnly) {
    send({ type: 'outfit', outfit });
    return;
  }
  loadSprites();
  if (!isLinux) win.setIgnoreMouseEvents(true, { forward: true });
  win.reload();
}

function contextMenu() {
  const template = [
    ...(settings.companion ? [
      { label: '坐下抱小鲸鱼', click: () => send({ type: 'sit' }) },
      { label: '过来玩 · 跟随鼠标 15 秒', enabled: settings.roam, click: () => send({ type: 'follow' }) },
      { label: '出去散步', enabled: settings.roam, click: () => send({ type: 'stroll' }) },
    ] : []),
    { label: '说点什么', click: () => send({ type: 'say' }) },
    { label: '喂一个 Token', click: () => send({ type: 'state', key: 'eat' }) },
    { label: '深度思考一下', click: () => send({ type: 'state', key: 'think' }) },
    {
      label: '切换状态',
      submenu: Object.entries(STATES).map(([key, s]) => ({ label: s.name, click: () => send({ type: 'state', key }) })),
    },
    { type: 'separator' },
    {
      label: '形象',
      submenu: [
        { label: '大肥鱼 · 鲸鱼冬装', type: 'radio', checked: settings.companion && settings.outfit === 'winter', click: () => chooseArt(true, 'winter') },
        { label: '大肥鱼 · 女仆装', type: 'radio', checked: settings.companion && settings.outfit === 'maid', click: () => chooseArt(true, 'maid') },
        { label: '原立绘', type: 'radio', checked: !settings.companion, click: () => chooseArt(false) },
      ],
    },
    {
      label: '大小',
      submenu: Object.entries(SIZES).map(([key, s]) => ({ label: s.label, type: 'radio', checked: settings.size === key, click: () => resize(key) })),
    },
    displayMenu(),
    ...(settings.companion ? [{
      label: '松手后落到桌面底部', type: 'checkbox', checked: settings.gravity,
      click: item => { settings.gravity = item.checked; saveSettings(); },
    }] : []),
    { label: '自己走动', type: 'checkbox', checked: settings.roam, click: (item) => setRoam(item.checked) },
    { label: '跨屏幕走动', type: 'checkbox', checked: settings.crossScreens, enabled: settings.roam, click: (item) => setCrossScreens(item.checked) },
    { label: '总在最前', type: 'checkbox', checked: settings.onTop, click: (item) => setOnTop(item.checked) },
  ];
  if (!isLinux) {
    template.push({
      label: '开机启动',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked }),
    });
  }
  template.push({ type: 'separator' });
  if (update) template.push({ label: `打开 v${update.version} 下载页`, click: () => shell.openExternal(update.url) });
  template.push({ label: manualUpdate || '检查更新', enabled: !manualUpdate, click: () => checkForUpdate(true) });
  template.push({ type: 'separator' }, { label: '隐藏', click: () => win.hide() }, { label: '退出', click: () => app.quit() });
  return Menu.buildFromTemplate(template);
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(here, 'tray.png'));
  tray = new Tray(icon);
  tray.setToolTip('DeepSeek-Pet');
  refreshTray();
  if (!isMac) tray.on('click', toggleVisible);
}

function refreshTray() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '显示 / 隐藏', click: toggleVisible },
    displayMenu(),
    { label: '说点什么', click: () => send({ type: 'say' }) },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() },
  ]));
}

// ---------------------------------------------------------------- updates

async function getUpdater() {
  if (updater) return updater;
  const { default: { autoUpdater } } = await import('electron-updater');
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.on('download-progress', ({ percent }) => {
    manualUpdate = `正在下载更新… ${Math.round(percent)}%`;
  });
  autoUpdater.on('error', (error) => {
    console.warn('Update failed:', error);
    if (manualUpdate === '正在安装并重启…') {
      manualUpdate = '';
      send({ type: 'update', failed: true });
    }
  });
  updater = autoUpdater;
  return updater;
}

async function checkForUpdate(asked = false) {
  if (manualUpdate) return;
  if (asked) {
    manualUpdate = '正在检查更新…';
    send({ type: 'update', status: manualUpdate });
  }

  try {
    releaseCheck ??= latestRelease(net.fetch).finally(() => { releaseCheck = null; });
    const latest = await releaseCheck;
    const version = app.getVersion();
    const previous = update?.version;
    update = isNewer(latest.version, version) ? latest : null;
    if (!asked) {
      if (!manualUpdate && update && previous !== update.version) send({ type: 'update', version: update.version });
      return;
    }
    if (!update) {
      send({ type: 'update', upToDate: true, version });
      return;
    }

    const canInstall = canInstallUpdate({
      platform: process.platform,
      packaged: app.isPackaged,
      portable: !!process.env.PORTABLE_EXECUTABLE_FILE,
      hasConfig: fs.existsSync(path.join(process.resourcesPath || here, 'app-update.yml')),
    });
    if (canInstall && latest.installer) {
      const installing = await installWindowsUpdate(await getUpdater(), latest, () => {
        manualUpdate = '正在下载更新…';
        send({ type: 'update', status: `正在下载 v${latest.version}…` });
      }, () => {
        if (!finishDrag()) saveSettings();
        manualUpdate = '正在安装并重启…';
        send({ type: 'update', status: manualUpdate });
      });
      if (installing) return;
    }
    await shell.openExternal(latest.url);
    send({ type: 'update', version: latest.version, status: `已打开 v${latest.version} 的下载页。` });
  } catch (error) {
    if (asked) {
      console.warn('Update check failed:', error);
      send({ type: 'update', failed: true });
    }
  } finally {
    if (asked && manualUpdate !== '正在安装并重启…') manualUpdate = '';
  }
}

// ---------------------------------------------------------------- IPC

ipcMain.handle('pet:init', () => ({
  states: STATES,
  moreLines: MORE_LINES,
  eventLines: EVENT_LINES,
  rigs: RIGS,
  roam: settings.roam,
  version: app.getVersion(),
  companion: settings.companion,
  outfit: settings.outfit,
  portrait: settings.companion ? loadPortrait('whale.webp') : null,
  winterAtlas: settings.companion ? loadPortrait('winter.webp') : null,
  winterGait: settings.companion ? loadPortrait('winter-gait.webp') : null,
  sprites: settings.companion ? {} : sprites,
  animations: settings.companion ? {} : animations,
  geometry: geometry(),
}));

ipcMain.on('pet:ignore', (_e, ignore) => {
  if (!isLinux) win?.setIgnoreMouseEvents(ignore, { forward: true });
});

ipcMain.on('pet:menu', () => contextMenu().popup({ window: win }));

// Dragging follows the cursor from here, so it keeps up even when the
// pointer runs ahead of the window. The renderer asks for a step every
// animation frame, so the window moves in step with the screen; a timer
// covers for it if frames stall. Small moves count as a click.
function finishDrag() {
  if (!drag) return false;
  clearInterval(drag.timer);
  const { moved } = drag;
  drag = null;
  if (moved) saveSettings();
  return moved;
}

function follow() {
  const p = screen.getCursorScreenPoint();
  const dx = p.x - drag.cursor.x;
  const dy = p.y - drag.cursor.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  if (!drag.moved) {
    drag.moved = true;
    send({ type: 'drag-begin' });
  }
  const x = Math.round(drag.x + dx);
  const y = Math.round(drag.y + dy);
  if (x === drag.at[0] && y === drag.at[1]) return;
  drag.at = [x, y];
  // setBounds rather than setPosition: on Windows with fractional scaling
  // repeated setPosition calls make the window creep bigger
  win.setBounds({ x, y, width: drag.width, height: drag.height });
}

function stopFlight() {
  if (drop) {
    clearInterval(drop);
    drop = null;
    send({ type: 'land' });
  }
  if (hop) {
    clearInterval(hop); // caught in mid-hop
    hop = null;
  }
}

ipcMain.on('pet:drag-start', () => {
  finishDrag();
  stopFlight();
  const cursor = screen.getCursorScreenPoint();
  const { x, y, width, height } = win.getBounds();
  drag = { cursor, x, y, width, height, at: [x, y], moved: false, tick: Date.now() };
  drag.timer = setInterval(() => {
    if (Date.now() - drag.tick > 100) follow();
  }, 16);
});

// returns where the window is now, for her swing
ipcMain.handle('pet:drag-tick', () => {
  if (!drag) return null;
  drag.tick = Date.now();
  follow();
  return drag.at;
});

function releaseDrag() {
  const moved = finishDrag();
  if (!moved || !settings.companion || !settings.gravity) return { moved };
  const b = win.getBounds();
  const g = geometry();
  const { dest, duration } = landing(b, g, screen.getAllDisplays());
  if (Math.hypot(dest.x - b.x, dest.y - b.y) < 2) return { moved };
  const start = performance.now();
  drop = setInterval(() => {
    const u = (performance.now() - start) / duration;
    const pos = dropPosition(b, dest, u);
    win?.setBounds({ ...pos, width: g.width, height: g.height });
    if (u >= 1) {
      clearInterval(drop);
      drop = null;
      savePositionSoon();
      send({ type: 'land' });
    }
  }, 16);
  // Let the legs anticipate contact. Only the actual last move sends land.
  return { moved, falling: true, dropMs: duration };
}

ipcMain.handle('pet:drag-end', releaseDrag);

// No global event hook. Only answer the pet's own renderer, in relative
// coordinates. Do not retain samples or inspect other applications.
ipcMain.handle('pet:cursor', e => {
  if (!win || e.sender !== win.webContents || !win.isVisible() || drag || !settings.companion) return null;
  const pt = screen.getCursorScreenPoint();
  const b = win.getBounds(), g = geometry();
  const dx = pt.x - b.x - b.width / 2;
  const dy = pt.y - b.y - b.height + g.floor + g.petH * 0.72;
  const area = screen.getDisplayMatching(b).workArea;
  if (pt.x < area.x || pt.x >= area.x + area.width || pt.y < area.y || pt.y >= area.y + area.height) return null;
  return { x: dx / g.petH, y: dy / g.petH };
});

// Walking on her own (see walkway.js): a step of dx along her floor; at the
// edge of her screen she stops, or walks on to the next screen if allowed,
// hopping up or down onto its floor when it is at another height. Returns
// how far she moved, and how long a hop takes if she started one.
ipcMain.handle('pet:walk', (_e, dx) => {
  if (hop || drop) return { moved: 0, busy: true };
  if (drag || !win || !Number.isFinite(dx)) return { moved: 0 };
  const b = win.getBounds();
  const g = geometry();
  const pet = bodySize(g, settings.companion);
  const to = walkStep({ ...b, width: g.width, height: g.height }, dx, pet, screen.getAllDisplays(), settings.crossScreens);
  if (to.hop) return { moved: to.x - b.x, hop: hopTo(b, to, g) };
  if (to.x !== b.x) {
    // her own size rather than getBounds()'s, which can creep with fractional scaling
    win.setBounds({ x: Math.round(to.x), y: b.y, width: g.width, height: g.height });
    savePositionSoon();
  }
  return { moved: Math.round(to.x) - b.x };
});

// A little jump in an arc from where she is to `to`; returns how long it takes.
function hopTo(from, to, g) {
  const ms = 450;
  const start = performance.now();
  hop = setInterval(() => {
    const t = (performance.now() - start) / ms;
    win?.setBounds({ ...hopPosition(from, to, t), width: g.width, height: g.height });
    if (t >= 1) {
      clearInterval(hop);
      hop = null;
      savePositionSoon();
    }
  }, 16);
  return ms;
}

// What is around her: is she standing on the taskbar (or Dock), and is
// there a screen to walk on to either side?
ipcMain.handle('pet:where', () => {
  if (!win) return {};
  const g = geometry();
  const here = surroundings({ ...win.getBounds(), width: g.width, height: g.height }, bodySize(g, settings.companion),
    screen.getAllDisplays(), settings.roam && settings.crossScreens);
  return { onTaskbar: here.taskbar >= 20, roomLeft: here.roomLeft, roomRight: here.roomRight, left: here.left, right: here.right };
});

// Pretending to click the taskbar: be in front of it while she does. Only
// if she is kept on top anyway: otherwise you asked her not to cover your
// windows, and she could not get in front of the taskbar in any case.
ipcMain.on('pet:raise', () => {
  if (settings.onTop) win?.moveTop();
});

// ---------------------------------------------------------------- app

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => win?.showInactive());
  app.whenReady().then(() => {
    if (isMac) app.dock?.hide();
    loadSettings();
    loadSprites();
    createWindow();
    createTray();
    screen.on('display-added', displaysChanged);
    screen.on('display-removed', displaysChanged);
    screen.on('display-metrics-changed', displaysChanged);
    setTimeout(() => checkForUpdate(), 20000);
    setInterval(() => checkForUpdate(), 12 * 3600 * 1000);
  });
  app.on('before-quit', () => {
    clearInterval(drop);
    clearInterval(hop);
    clearInterval(drag?.timer);
    clearTimeout(displayTimer);
    clearTimeout(saveTimer);
  });
  app.on('window-all-closed', () => app.quit());
}
