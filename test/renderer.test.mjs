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

for (const mode of ['companion', 'original']) {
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
