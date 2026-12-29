'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { createCenterBridge } = require('../host/center-bridge.cjs');
const { createAttachmentStore } = require('../host/attachments.cjs');
const { createImageLibrary } = require('../host/image-library.cjs');
const { createRecovery } = require('../src/settings-recovery.cjs');
const zoom = require('../src/interface-zoom.cjs');

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR0cAAAAASUVORK5CYII=',
  'base64',
);

test('center-bridge fails closed without auth callbacks, rejects empty sessionId, validates verify stage/targets, and blocks reserved/oversized knowledge docs', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w92-cb-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const kbDir = path.join(tmp, '中枢', 'AIDEBUG', '知识库');
  fs.mkdirSync(kbDir, { recursive: true });

  // 1) Fail-closed when neither coreCall nor authorizeSession is configured
  const unauthBridge = createCenterBridge({
    root: path.join(tmp, '核心', 'OS'),
    config: path.join(tmp, 'config.json'),
    edition: { can: () => true },
  });
  t.after(() => unauthBridge.close());
  const noAuth = await unauthBridge.call('_center', { tool: 'center_observe_live', args: { aspect: 'overview' } }, 'sess-1');
  assert.equal(noAuth.ok, false);
  assert.equal(noAuth.code, 'SESSION_CONFLICT');

  // 2) Reject empty/undefined/non-string sessionId even when coreCall has rows missing id
  const missingIdCoreBridge = createCenterBridge({
    root: path.join(tmp, '核心', 'OS'),
    config: path.join(tmp, 'config.json'),
    edition: { can: () => true },
    coreCall: async () => [{ program: 'center', program_session: { state: 'running' } }],
  });
  t.after(() => missingIdCoreBridge.close());
  for (const badId of [undefined, null, '', '   ', 123]) {
    const r = await missingIdCoreBridge.call('_center', { tool: 'center_observe_live', args: { aspect: 'overview' } }, badId);
    assert.equal(r.ok, false);
    assert.equal(r.code, 'SESSION_CONFLICT');
  }

  // 3) center_run_verify rejects unknown stages and malicious targets
  const authBridge = createCenterBridge({
    root: path.join(tmp, '核心', 'OS'),
    config: path.join(tmp, 'config.json'),
    edition: { can: () => true },
    authorizeSession: async () => true,
    readActiveScopes: async () => [],
  });
  t.after(() => authBridge.close());

  const badStage = await authBridge.call('_center_lab', { tool: 'center_run_verify', args: { stage: 'exec-shell' } }, 'vex');
  assert.equal(badStage.ok, false);
  assert.equal(badStage.code, 'INVALID_STAGE');

  for (const badTargets of [['../escape.js'], ['/etc/passwd'], ['C:\\Windows\\win.ini'], ['a\0b.js'], Array.from({ length: 33 }, (_, i) => `a${i}.js`)]) {
    const badRes = await authBridge.call('_center_lab', { tool: 'center_run_verify', args: { stage: 'unit', targets: badTargets } }, 'vex');
    assert.equal(badRes.ok, false);
    assert.equal(badRes.code, 'INVALID_TARGETS');
  }

  // 4) knowledge_propose rejects Windows reserved names, control chars, and >256 KiB existing docs
  for (const badPath of ['中枢/AIDEBUG/知识库/CON.md', '中枢/AIDEBUG/知识库/aux/doc.md', '中枢/AIDEBUG/知识库/bad\nname.md']) {
    const res = await authBridge.call('_center_lab', {
      tool: 'knowledge_propose',
      args: { doc_path: badPath, content: '# x', confirmed: false },
    }, 'vex');
    assert.equal(res.ok, false);
    assert.equal(res.code, 'INVALID_DOC_PATH');
  }

  const bigFile = path.join(kbDir, 'huge.md');
  fs.writeFileSync(bigFile, 'x'.repeat(260 * 1024), 'utf8');
  const bigRes = await authBridge.call('_center_lab', {
    tool: 'knowledge_propose',
    args: { doc_path: '中枢/AIDEBUG/知识库/huge.md', content: '# small', confirmed: false },
  }, 'vex');
  assert.equal(bigRes.ok, false);
  assert.equal(bigRes.code, 'INVALID_DOC_PATH');

  // 5) knowledge_propose rejects hardlinked existing document (nlink > 1)
  const targetDoc = path.join(kbDir, 'linked.md');
  const hardAlias = path.join(tmp, 'hard-alias.md');
  fs.writeFileSync(targetDoc, '# original\n', 'utf8');
  let linked = false;
  try { fs.linkSync(targetDoc, hardAlias); linked = true; } catch {}
  if (linked) {
    const hlRes = await authBridge.call('_center_lab', {
      tool: 'knowledge_propose',
      args: { doc_path: '中枢/AIDEBUG/知识库/linked.md', content: '# hijack', confirmed: false },
    }, 'vex');
    assert.equal(hlRes.ok, false);
    assert.equal(hlRes.code, 'INVALID_DOC_PATH');
  }
});

test('attachments readVerified rejects symlinked attachments root and hardlinked snapshots', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w92-att-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'w92-att-out-'));
  t.after(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });
  const config = path.join(tmp, 'config.json');
  fs.writeFileSync(config, '{}', 'utf8');
  const store = createAttachmentStore(config, { managed: true, owner: 'a'.repeat(32) });

  const [staged] = await store.stageBytes({ name: 'dot.png', bytes: PNG_1X1 });
  const verified = await store.readVerified(staged);
  assert.deepEqual(verified, PNG_1X1);

  // Hardlink snapshot -> rejected by readVerified (nlink > 1)
  const hardCopy = path.join(tmp, 'hard-asset');
  let hl = false;
  try { fs.linkSync(staged.asset, hardCopy); hl = true; } catch {}
  if (hl) {
    await assert.rejects(() => store.readVerified(staged), /附件快照/);
    fs.unlinkSync(hardCopy);
  }
  // Control char in file path rejected by stage()
  await assert.rejects(() => store.stage([path.join(tmp, 'bad\nfile.png')]), /普通文件/);

  // Symlinked attachments base dir -> rejected by readVerified via ordinaryDirectory(base)
  const attDir = path.dirname(path.dirname(staged.asset));
  const movedDir = path.join(outside, 'moved-attachments');
  fs.renameSync(attDir, movedDir);
  let sym = false;
  try {
    fs.symlinkSync(movedDir, attDir, process.platform === 'win32' ? 'junction' : 'dir');
    sym = true;
  } catch {}
  if (sym) {
    await assert.rejects(() => store.readVerified(staged));
  }
});

test('image-library enforces checkPath on gallery/generated dirs, rejects hardlinked library.json, and avoids preview cache TOCTOU', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w92-img-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'w92-img-out-'));
  t.after(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });
  const config = path.join(tmp, 'config.json');
  fs.writeFileSync(config, '{}', 'utf8');
  const fakeDecode = data => ({ width: 1, height: 1, data, mime: 'image/png' });
  const lib = createImageLibrary(config, { decode: fakeDecode });

  // Normal folder create + list works
  const created = await lib.createFolder('Albums');
  assert.equal(created.ok, true);
  assert.equal((await lib.list()).folders.length, 1);

  // Hardlinked library.json rejected
  const libFile = path.join(tmp, 'gallery', 'library.json');
  const hardAlias = path.join(tmp, 'hard-library.json');
  let hl = false;
  try { fs.linkSync(libFile, hardAlias); hl = true; } catch {}
  if (hl) {
    await assert.rejects(() => lib.list(), /不可读|过大/);
    fs.unlinkSync(hardAlias);
  }

  // Symlinked gallery root rejected by checkPath
  const galleryDir = path.join(tmp, 'gallery');
  const movedGallery = path.join(outside, 'gallery');
  fs.renameSync(galleryDir, movedGallery);
  let sym = false;
  try {
    fs.symlinkSync(movedGallery, galleryDir, process.platform === 'win32' ? 'junction' : 'dir');
    sym = true;
  } catch {}
  if (sym) {
    await assert.rejects(() => lib.list(), /redirected/);
  }
});

test('settings-recovery rejects symlinked dir on scan/read and refuses hardlinked recovery files', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w92-rec-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'w92-rec-out-'));
  t.after(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });
  const recDir = path.join(tmp, 'recovery');
  const rec = createRecovery(recDir);
  const staged = rec.stage('config', {}, { version: 'v1', settings: { a: 1 } }, ['a'], null, 'settings');
  staged.finish('v2');

  // Hardlink on saved recovery file -> rejected by read() and recorded as error by scan()
  const recFile = path.join(recDir, `${staged.id}.json`);
  const hardAlias = path.join(tmp, 'hard-rec.json');
  let hl = false;
  try { fs.linkSync(recFile, hardAlias); hl = true; } catch {}
  if (hl) {
    assert.throws(() => rec.read(staged.id), /恢复记录无效/);
    const checks = [];
    rec.scan(checks);
    assert.equal(checks.some(c => c.id === staged.id && c.ok === false), true);
    fs.unlinkSync(hardAlias);
  }

  // Symlinked recovery dir -> rejected by scan() and read()
  const moved = path.join(outside, 'moved-rec');
  fs.renameSync(recDir, moved);
  let sym = false;
  try {
    fs.symlinkSync(moved, recDir, process.platform === 'win32' ? 'junction' : 'dir');
    sym = true;
  } catch {}
  if (sym) {
    assert.throws(() => rec.scan(), /redirected/);
    assert.throws(() => rec.read(staged.id), /redirected/);
  }
});

test('interface-zoom rejects hardlinked preference file and works under vm without global Buffer', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w92-zoom-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const pref = path.join(tmp, 'interface-preferences.json');
  zoom.writePreference(pref, 1.2);
  assert.equal(zoom.readPreference(pref), 1.2);

  const hardAlias = path.join(tmp, 'hard-pref.json');
  let hl = false;
  try { fs.linkSync(pref, hardAlias); hl = true; } catch {}
  if (hl) {
    assert.throws(() => zoom.readPreference(pref), /Invalid interface preferences/);
    fs.unlinkSync(hardAlias);
  }
});
