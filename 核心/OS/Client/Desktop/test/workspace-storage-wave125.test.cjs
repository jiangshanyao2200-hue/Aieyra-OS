'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { projectIndex, readJSON, atomic, plainDirectory } = require('../host/project-index.cjs');
const { createCanvasStore } = require('../../../Program/workspace/desktop-store.cjs');
const { readOrder } = require('../../../Program/workspace/order-records.cjs');

function createRedirectedDir(linkPath, targetDir) {
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/C', 'mklink', '/J', linkPath, targetDir], { stdio: 'ignore' });
  } else {
    fs.symlinkSync(targetDir, linkPath, 'dir');
  }
}

test('Wave 125 project-index rejects NT/device/traversal paths, hardlinks, redirected dirs, and invalid UTF-8', async (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w125-pi-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w125-out-'));
  t.after(() => {
    fs.rmSync(base, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });

  // 1. Unsafe paths rejected
  for (const bad of ['\\??\\C:\\work', `${base}${path.sep}..${path.sep}escape`, path.join(base, 'CON'), path.join(base, 'CONIN$')]) {
    assert.throws(() => projectIndex(bad), /项目目录已更改/);
    await assert.rejects(() => plainDirectory(bad), /项目目录已更改/);
  }

  // 2. Redirected directory rejected by plainDirectory & readJSON
  const linkDir = path.join(base, 'link-root');
  createRedirectedDir(linkDir, outside);
  await assert.rejects(() => plainDirectory(path.join(linkDir, 'sub')), /项目目录已更改/);
  assert.equal(fs.existsSync(path.join(outside, 'sub')), false);

  // 3. Hardlinked JSON file rejected on readJSON and atomic overwrite
  const orig = path.join(base, 'orig.json');
  const hard = path.join(base, 'hard.json');
  fs.writeFileSync(orig, '{"ok":true}');
  fs.linkSync(orig, hard);
  await assert.rejects(() => readJSON(hard, null), /暂时不可读/);
  await assert.rejects(() => atomic(hard, '{"ok":false}'), /暂时不可读/);

  // 4. Invalid UTF-8 rejected on readJSON
  const badUtf8 = path.join(base, 'bad.json');
  fs.writeFileSync(badUtf8, Buffer.from([0x7b, 0xff, 0x7d]));
  await assert.rejects(() => readJSON(badUtf8, null), /暂时不可读/);

  // Counterexample: ordinary JSON read/write succeeds
  const good = path.join(base, 'real', 'good.json');
  await plainDirectory(path.dirname(good));
  await atomic(good, JSON.stringify({ wave: 125 }));
  assert.deepEqual(await readJSON(good, null), { wave: 125 });
});

test('Wave 125 workspace desktop-store, snapshots, and order-records reject hardlinks and invalid UTF-8', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w125-ws-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR0cAAAAASUVORK5CYII=',
    'base64'
  );
  const store = createCanvasStore({
    dataRoot: root,
    decodeImage: (buf) => ({ width: 1, height: 1, data: buf }),
  });

  const opened = await store.open({ create: true, name: 'Wave125' });
  const projectId = opened.current;
  const imported = await store.importBytes(projectId, png, 'sample.png');
  const assetPath = await store.media(projectId, imported.file);

  // Counterexample: ordinary read succeeds
  const raw = await store.read(projectId, imported.file);
  assert.equal(raw.length, png.length);

  // Hardlinking the asset causes intact() to fail closed
  const hardAsset = path.join(root, 'hard-asset.png');
  fs.linkSync(assetPath, hardAsset);
  await assert.rejects(() => store.read(projectId, imported.file), /不再可用/);
  fs.unlinkSync(hardAsset);

  // Hardlinking an order record causes readOrder() to fail closed
  const orderOrig = path.join(root, 'order-orig.json');
  const orderHard = path.join(root, 'order-hard.json');
  fs.writeFileSync(orderOrig, '{"id":"canvas-1"}');
  fs.linkSync(orderOrig, orderHard);
  await assert.rejects(() => readOrder(orderHard, projectId, 'canvas-1'), /暂时不可读/);

  // Invalid UTF-8 in scene.json rejected cleanly
  const projDir = await store.project(projectId, true);
  fs.writeFileSync(path.join(projDir, 'scene.json'), Buffer.from([0x7b, 0xfe, 0x7d]));
  await assert.rejects(() => store.scene(projectId), /校验失败/);
});
