// Run the packaged Electron dependency against the actual page and preload.
// Bare Node checkouts without Electron can still run all pure motion tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';

for (const mode of ['winter', 'companion', 'original']) {
  test('Electron paints and hit-tests all nine states in ' + mode + ' mode', async t => {
    if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
      return t.skip('Electron requires a graphical session');
    }
    const electron = createRequire(import.meta.url)('electron');
    const probe = fileURLToPath(new URL('./renderer-probe.cjs', import.meta.url));
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'deepseek-pet-test-'));
    try {
      const { stdout } = await promisify(execFile)(electron, [probe, '--user-data-dir=' + dir, '--' + mode], { timeout: 45000 });
      assert.match(stdout, /rendered 9 states/);
    } finally {
      await fs.rm(dir, { recursive: true, force: true, maxRetries: 5 });
    }
  });
}

// The full app creates a real tray and floating window. Keep that out of
// interactive development machines unless explicitly requested.
test('desktop launch, transparent scene, floating level and native movement', async t => {
  if ((process.env.GITHUB_ACTIONS !== 'true' && process.env.PET_DESKTOP_TEST !== '1')
      || !['darwin', 'win32'].includes(process.platform)) {
    return t.skip('dedicated Windows or macOS desktop required');
  }
  const electron = createRequire(import.meta.url)('electron');
  const probe = fileURLToPath(new URL('./desktop-probe.cjs', import.meta.url));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'deepseek-desktop-test-'));
  try {
    const { stdout } = await promisify(execFile)(electron, [probe, '--user-data-dir=' + dir], {
      timeout: 25000, env: { ...process.env, PET_TEST_PROFILE: dir },
    });
    assert.match(stdout, /visible desktop and native movement verified/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 5 });
  }
});
