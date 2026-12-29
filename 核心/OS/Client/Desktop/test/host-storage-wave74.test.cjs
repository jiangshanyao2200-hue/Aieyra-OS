'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const jsonStorage = require('../host/json-storage.cjs');
const { acquireDraftWriteLock } = require('../host/draft-write-lock.cjs');
const { ordinaryDirectory } = require('../host/attachment-references.cjs');

test('json-storage rejects UNC and control-character paths before any filesystem touch', () => {
  for (const bad of ['\\\\127.0.0.1\\c$\\test.json', '//127.0.0.1/share/test.json', 'a\x00.json', 'a\n.json']) {
    assert.throws(() => jsonStorage.inspectJson(bad), err => err.code === 'JSON_STORAGE_PATH_INVALID');
    assert.throws(() => jsonStorage.atomicWriteJson(bad, { ok: true }), err => err.code === 'JSON_STORAGE_PATH_INVALID');
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-js-w74-'));
  try {
    const target = path.join(dir, 'ok.json');
    const res = jsonStorage.atomicWriteJson(target, { wave: 74 });
    assert.equal(res.created, true);
    const snap = jsonStorage.inspectJson(target);
    assert.equal(snap.status, 'valid');
    assert.deepEqual(snap.value, { wave: 74 });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('draft-write-lock rejects UNC and control-character paths cleanly', async () => {
  for (const bad of ['\\\\127.0.0.1\\share\\draft.lock', '//127.0.0.1/share/draft.lock', 'bad\n.lock']) {
    await assert.rejects(() => acquireDraftWriteLock(bad), /路径无效/);
  }
});

test('attachment-references ordinaryDirectory checks redirected ancestor BEFORE creating subdirectories', async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-att-w74-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-out-w74-'));
  try {
    const linkDir = path.join(base, 'linked');
    if (process.platform === 'win32') {
      execFileSync('cmd.exe', ['/C', 'mklink', '/J', linkDir, outside], { stdio: 'ignore' });
    } else {
      fs.symlinkSync(outside, linkDir, 'dir');
    }
    const nestedInsideOutside = path.join(linkDir, 'should-not-be-created');
    await assert.rejects(() => ordinaryDirectory(nestedInsideOutside), /重定向/);
    assert.equal(
      fs.existsSync(path.join(outside, 'should-not-be-created')),
      false,
      'ordinaryDirectory must NOT create directories inside symlink/junction target before rejecting',
    );
    // Counterexample: normal nested directory succeeds.
    const safeDir = path.join(base, 'real', 'sub');
    await ordinaryDirectory(safeDir);
    assert.equal(fs.statSync(safeDir).isDirectory(), true);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  }
});
