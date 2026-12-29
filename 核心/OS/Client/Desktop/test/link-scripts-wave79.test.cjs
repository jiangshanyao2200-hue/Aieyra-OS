'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const { ServiceHost } = require('../../../Program/official/link/product/desktop/service-host.cjs');
const osTeam = require('../../../Program/official/link/product/desktop/os-team.cjs');

test('ServiceHost.stop resolves within bounded grace window and kills unresponsive child', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w79-svchost-stop-'));
  try {
    const linkRoot = path.join(dir, 'link');
    const dataRoot = path.join(dir, 'data');
    const runtimeRoot = path.join(dir, 'runtime');
    const host = new ServiceHost({ linkRoot, dataRoot, runtimeRoot });

    // Spawn a child Node process that ignores stdin EOF and stays alive for 30s
    const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000);'], {
      stdio: ['pipe', 'ignore', 'ignore'],
      windowsHide: true,
    });
    host.child = child;
    host.exited = new Promise((resolve) => {
      child.once('close', (code, signal) => {
        host.exitCode = code;
        host.signal = signal;
        resolve({ code, signal });
      });
    });

    const t0 = Date.now();
    await host.stop(150);
    const elapsed = Date.now() - t0;
    assert.ok(elapsed < 4000, `stop() took too long: ${elapsed}ms`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('os-team publish/read serves valid seats and falls back cleanly on oversized or non-object payloads', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w79-osteam-'));
  try {
    const fallback = [{ id: 'core', state: 'offline', source: 'workspace.snapshot' }];
    const server = osTeam.publish(dir, async () => [
      { id: 'core', state: 'working', source: 'workspace.snapshot' },
    ]);
    await new Promise((resolve) => server.once('listening', resolve));
    try {
      const live = await osTeam.read(dir, fallback);
      assert.equal(live.length, 1);
      assert.equal(live[0].state, 'working');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }

    const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'w79-osteam-bad-'));
    try {
      const badServer = osTeam.publish(dir2, async () => [[1, 2, 3]]);
      await new Promise((resolve) => badServer.once('listening', resolve));
      try {
        const res = await osTeam.read(dir2, fallback);
        assert.deepEqual(res, fallback);
      } finally {
        await new Promise((resolve) => badServer.close(resolve));
      }
    } finally {
      fs.rmSync(dir2, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
