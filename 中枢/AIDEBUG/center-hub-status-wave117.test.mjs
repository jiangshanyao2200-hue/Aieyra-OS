import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertOrdinaryOutputPath, writeAtomicOrdinaryFile, isSafeKbSpecDoc } from './hub.mjs';
import { profileDir, createDesktopHub } from './desktop-status.mjs';

test('Wave 117: hub.mjs output guards reject UNC/NT/ctrl/.. and hardlinked leaves, and writeAtomicOrdinaryFile persists cleanly', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w117-hub-'));
  try {
    for (const bad of [
      '\\\\evil.invalid\\share\\map.html',
      '\\??\\C:\\Windows\\Temp\\map.html',
      dir + path.sep + 'sub' + path.sep + '..' + path.sep + 'map.html',
      path.join(dir, 'map\x1b.html'),
    ]) {
      assert.throws(() => assertOrdinaryOutputPath(bad), /无效|符号链接/);
    }

    const out = path.join(dir, 'nested', 'map.html');
    writeAtomicOrdinaryFile(out, '<html>ok</html>');
    assert.equal(fs.readFileSync(out, 'utf8'), '<html>ok</html>');

    const hl = path.join(dir, 'map-hl.html');
    fs.linkSync(out, hl);
    assert.throws(() => writeAtomicOrdinaryFile(out, '<html>overwrite</html>'), /硬链接|非常规/);
    fs.unlinkSync(hl);

    // isSafeKbSpecDoc rejects hardlinked or out-of-root docs while accepting ordinary docs inside kbRoot
    const kbDir = path.join(dir, 'kb');
    fs.mkdirSync(kbDir, { recursive: true });
    const doc = path.join(kbDir, 'spec.md');
    fs.writeFileSync(doc, '# Spec\n');
    assert.equal(isSafeKbSpecDoc(kbDir, doc), true);

    const docHl = path.join(dir, 'spec-hl.md');
    fs.linkSync(doc, docHl);
    assert.equal(isSafeKbSpecDoc(kbDir, doc), false);
    fs.unlinkSync(docHl);

    const outside = path.join(dir, 'outside.md');
    fs.writeFileSync(outside, '# Outside\n');
    assert.equal(isSafeKbSpecDoc(kbDir, outside), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 117: desktop-status.mjs rejects UNC/NT LOCALAPPDATA and reserved Windows KB filenames', async () => {
  const orig = process.env.LOCALAPPDATA;
  try {
    for (const badBase of ['\\\\evil.invalid\\share', '\\??\\C:\\Temp', 'C:\\Temp\\sub\\..\\other']) {
      process.env.LOCALAPPDATA = badBase;
      assert.throws(() => profileDir(), /未找到研发本机资料目录/);
    }
  } finally {
    if (orig === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = orig;
  }

  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w117-ds-'));
  try {
    const hub = createDesktopHub({ build_id: 'test-b1' }, { profile: tmpProfile });
    try {
      for (const badDoc of ['CON.md', 'sub/NUL .md', 'COM0.md', 'LPT0.md', 'CONIN$.md']) {
        await assert.rejects(() => hub({ action: 'doc_read', path: badDoc }), /非法文档路径/);
      }
    } finally {
      hub.close();
    }
  } finally {
    fs.rmSync(tmpProfile, { recursive: true, force: true });
  }
});
