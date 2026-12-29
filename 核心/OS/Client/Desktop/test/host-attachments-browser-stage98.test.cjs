'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createAttachmentStore } = require('../host/attachments.cjs');
const { createAttachmentReferences } = require('../host/attachment-references.cjs');
const { createChatLayerPreferences } = require('../host/chat-layer-preferences.cjs');
const { createModuleRuntime } = require('../host/module-runtime.cjs');

function mkTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function trySymlink(target, linkPath) {
  try {
    fs.symlinkSync(target, linkPath);
    return true;
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EACCES')) return false;
    throw err;
  }
}

test('attachments.cjs rejects Windows UNC and device paths in stage()', async (t) => {
  const dir = mkTmp('aieyra-stage98-att-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cfgDir = path.join(dir, 'Config');
  fs.mkdirSync(cfgDir, { recursive: true });
  const cfgFile = path.join(cfgDir, 'config.json');
  fs.writeFileSync(cfgFile, '{}');
  const store = createAttachmentStore(cfgFile);

  for (const bad of [
    '\\\\attacker\\share\\secret.txt',
    '//attacker/share/secret.txt',
    '/\\attacker\\share\\secret.txt',
    '\\/attacker/share/secret.txt',
    '\\\\?\\UNC\\attacker\\share\\secret.txt',
    '\\\\.\\pipe\\secret',
  ]) {
    await assert.rejects(() => store.stage([bad]), /本机普通文件|网络共享/);
  }
});

test('attachment-references.cjs blocks prototype keys and symlinked reference files via single-fd O_NOFOLLOW', async (t) => {
  const dir = mkTmp('aieyra-stage98-ref-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cfgDir = path.join(dir, 'Config');
  fs.mkdirSync(cfgDir, { recursive: true });
  const cfgFile = path.join(cfgDir, 'config.json');
  fs.writeFileSync(cfgFile, '{}');

  const owner = 'a'.repeat(32);
  const refs = createAttachmentReferences(cfgFile, owner);
  const h = 'b'.repeat(64);
  const tok = refs.begin();

  // Prototype-polluting receipt & send IDs must be rejected
  await assert.rejects(() => refs.pinSend('__proto__', [h]), /发送引用编号无效/);
  await assert.rejects(() => refs.pinSend('constructor', [h]), /发送引用编号无效/);
  await assert.rejects(() => refs.sync({ token: tok, sequence: 1, hashes: [h], receipts: ['__proto__'] }), /回执无效/);

  // Legitimate pinSend + sync succeeds cleanly
  await refs.pinSend('send-1', [h]);
  const res = await refs.sync({ token: tok, sequence: 1, hashes: [h], receipts: ['r1'] });
  assert.equal(res.ok, true);
  assert.equal(res.sequence, 1);

  // Symlinked reference file must fail closed on load
  const owner2 = 'c'.repeat(32);
  const refDir = path.join(require('../src/paths.cjs').privatePath(cfgFile, 'attachments'), 'references-v2');
  fs.mkdirSync(refDir, { recursive: true });
  const decoy = path.join(dir, 'decoy.json');
  fs.writeFileSync(decoy, JSON.stringify({ version: 2, owner: owner2, refs: [], pending: {}, sends: {} }));
  if (trySymlink(decoy, path.join(refDir, owner2 + '.json'))) {
    const refs2 = createAttachmentReferences(cfgFile, owner2);
    await assert.rejects(() => refs2.pinSend('s1', [h]), /损坏/);
  }
});

test('chat-layer-preferences.cjs rejects symlinked preference files via inspectJson and persists valid keys', (t) => {
  const dir = mkTmp('aieyra-stage98-clp-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const prefFile = path.join(dir, 'prefs.json');
  const prefs = createChatLayerPreferences(prefFile);

  const saved = prefs.call({ key: 'home:sess_1', open: true, position: { x: 0.25, y: 0.75 } });
  assert.equal(saved.ok, true);
  assert.equal(saved.open, true);
  assert.deepEqual(saved.position, { x: 0.25, y: 0.75 });

  // Null payload throws structured error
  assert.throws(() => prefs.call(null), /偏好无效/);

  // Symlink preference file must fail closed
  const symFile = path.join(dir, 'sym-prefs.json');
  if (trySymlink(prefFile, symFile)) {
    const symPrefs = createChatLayerPreferences(symFile);
    assert.throws(() => symPrefs.call({ key: 'home:sess_1' }), /暂不可读/);
  }
});

test('module-runtime.cjs guards closeMain/reopen after close and swallows rejected shutdown without unhandled rejection', async () => {
  const adapters = Object.fromEntries(
    require('../host/module-catalog.cjs').MODULES.map((m) => [
      m.id,
      { state: () => ({ detached: false, open: false }), open: async () => {}, detach: async () => {}, dock: async () => {}, close: async () => {} },
    ])
  );
  let hideCalls = 0;
  let showCalls = 0;
  const rt = createModuleRuntime({
    adapters,
    showMain: async () => { showCalls++; },
    hideMain: async () => { hideCalls++; },
    shutdown: async () => { throw Error('shutdown boom'); },
  });
  rt.close();
  await rt.closeMain();
  await rt.reopen();
  assert.equal(hideCalls, 0);
  assert.equal(showCalls, 0);
});

test('browser.cjs installs navigation guards on shellView and portal and reads config via inspectJson', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'host', 'browser.cjs'), 'utf8');
  assert.match(src, /shellView\.webContents\.on\('will-redirect'/);
  assert.match(src, /portal\.webContents\.on\('will-redirect'/);
  assert.match(src, /inspectJson\(config\)/);
});
