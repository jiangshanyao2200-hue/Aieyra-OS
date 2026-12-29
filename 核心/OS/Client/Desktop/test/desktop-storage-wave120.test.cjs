'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const jsonStorage = require('../host/json-storage.cjs');
const { themePresetFile } = require('../host/theme-preset-files.cjs');
const { createComposerDraft } = require('../host/composer-draft.cjs');
const { createGroupDraftStore } = require('../host/group-draft.cjs');
const { acquireDraftWriteLock } = require('../host/draft-write-lock.cjs');

function createRedirectedDir(linkPath, targetDir) {
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/C', 'mklink', '/J', linkPath, targetDir], { stdio: 'ignore' });
  } else {
    fs.symlinkSync(targetDir, linkPath, 'dir');
  }
}

test('Wave 120 json-storage rejects NT/device paths, redirected ancestors, and hardlinks while allowing ordinary files', async (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w120-js-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w120-out-'));
  t.after(() => {
    fs.rmSync(base, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });

  // 1. NT namespace and Windows reserved device names rejected
  for (const bad of ['\\??\\C:\\Windows\\win.ini', '/??/etc/passwd', path.join(base, 'CON.json'), path.join(base, 'CONIN$'), path.join(base, 'LPT0.json')]) {
    assert.throws(() => jsonStorage.inspectJson(bad), (err) => err.code === 'JSON_STORAGE_PATH_INVALID');
    assert.throws(() => jsonStorage.atomicWriteJson(bad, { ok: true }), (err) => err.code === 'JSON_STORAGE_PATH_INVALID');
    await assert.rejects(() => jsonStorage.atomicWriteBytesAsync(bad, '{"ok":true}'), (err) => err.code === 'JSON_STORAGE_PATH_INVALID');
  }

  // 2. Redirected ancestor directory rejected on inspect, atomicWriteJson, and atomicWriteBytesAsync
  const linkDir = path.join(base, 'redirected');
  createRedirectedDir(linkDir, outside);
  const existingOutside = path.join(outside, 'secret.json');
  fs.writeFileSync(existingOutside, '{"secret":1}\n');

  const inspectRes = jsonStorage.inspectJson(path.join(linkDir, 'secret.json'));
  assert.equal(inspectRes.status, 'invalid');
  assert.equal(inspectRes.error.code, 'JSON_STORAGE_SYMLINK_REJECTED');

  assert.throws(
    () => jsonStorage.atomicWriteJson(path.join(linkDir, 'sub', 'write.json'), { bad: true }),
    (err) => err.code === 'JSON_STORAGE_SYMLINK_REJECTED'
  );
  assert.equal(fs.existsSync(path.join(outside, 'sub')), false, 'must not create nested dirs inside redirected target');

  await assert.rejects(
    () => jsonStorage.atomicWriteBytesAsync(path.join(linkDir, 'async.json'), '{"bad":true}'),
    (err) => err.code === 'JSON_STORAGE_SYMLINK_REJECTED'
  );
  assert.equal(fs.existsSync(path.join(outside, 'async.json')), false);

  // 3. Hardlinked target rejected on inspect and overwrite
  const orig = path.join(base, 'orig.json');
  const hard = path.join(base, 'hard.json');
  fs.writeFileSync(orig, '{"v":1}\n');
  fs.linkSync(orig, hard);
  const hardInspect = jsonStorage.inspectJson(hard);
  assert.equal(hardInspect.status, 'invalid');
  assert.equal(hardInspect.error.code, 'JSON_STORAGE_HARDLINK_REJECTED');
  assert.throws(() => jsonStorage.atomicWriteJson(hard, { v: 2 }), (err) => err.code === 'JSON_STORAGE_HARDLINK_REJECTED');

  // Counterexample: ordinary file succeeds end-to-end
  const okFile = path.join(base, 'real', 'ok.json');
  const written = jsonStorage.atomicWriteJson(okFile, { wave: 120 });
  assert.equal(written.created, true);
  assert.equal(jsonStorage.inspectJson(okFile).status, 'valid');
  await jsonStorage.atomicWriteBytesAsync(okFile, '{"wave":120,"async":true}\n');
  assert.deepEqual(jsonStorage.inspectJson(okFile).value, { wave: 120, async: true });
});

test('Wave 120 theme-preset-files rejects control/NT/device/traversal paths and invalid UTF-8', async (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w120-tp-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));

  const core = async () => ({
    ok: true,
    version: 'v1',
    settings: {
      theme_presets: {
        custom_one: { name: 'Custom', version: 1 }
      }
    }
  });

  // Invalid UTF-8 bytes in imported preset file must fail closed
  const badUtf8 = path.join(base, 'bad-utf8.json');
  fs.writeFileSync(badUtf8, Buffer.from([0x7b, 0x22, 0xff, 0xfe, 0x22, 0x7d]));
  await assert.rejects(
    () =>
      themePresetFile(
        {
          core,
          parent: null,
          dialog: {
            showOpenDialog: async () => ({ canceled: false, filePaths: [badUtf8] })
          }
        },
        { action: 'os_theme_preset_import', id: 'preset-a', expected_version: 'v1' }
      ),
    /UTF-8|无效/
  );

  // Traversal / reserved / NT path rejected on import
  for (const bad of ['\\??\\C:\\preset.json', `${base}${path.sep}..${path.sep}escape.json`, path.join(base, 'NUL.json'), path.join(base, 'bad\n.json')]) {
    await assert.rejects(
      () =>
        themePresetFile(
          {
            core,
            parent: null,
            dialog: {
              showOpenDialog: async () => ({ canceled: false, filePaths: [bad] })
            }
          },
          { action: 'os_theme_preset_import', id: 'preset-a', expected_version: 'v1' }
        ),
      /路径无效|不受支持/
    );
  }
});

test('Wave 120 composer-draft, group-draft, and draft-write-lock reject hardlinks, invalid UTF-8, and redirected lock dirs', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w120-dr-'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w120-dr-out-'));
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true });
    fs.rmSync(outside, { recursive: true, force: true });
  });

  const config = path.join(root, 'config.json');
  fs.writeFileSync(config, '{}');

  // 1. composer-draft rejects NT & traversal workdir
  assert.throws(() => createComposerDraft(config, '\\??\\C:\\work'), /工作目录无效/);
  assert.throws(() => createComposerDraft(config, `${root}${path.sep}a${path.sep}..${path.sep}b`), /工作目录无效/);

  // 2. composer-draft rejects hardlinked draft file & invalid UTF-8
  const composer = createComposerDraft(config, root);
  t.after(() => composer.close().catch(() => {}));
  fs.mkdirSync(path.dirname(composer.file), { recursive: true });
  const decoy = path.join(root, 'decoy-composer.json');
  fs.writeFileSync(decoy, '{}');
  fs.linkSync(decoy, composer.file);
  await assert.rejects(() => composer.inspect(), /记录异常/);
  fs.unlinkSync(composer.file);
  fs.writeFileSync(composer.file, Buffer.from([0x7b, 0xff, 0x7d]));
  await assert.rejects(() => composer.inspect(), /损坏/);

  // 3. group-draft rejects hardlinked draft file & invalid UTF-8
  const groupStore = createGroupDraftStore(config);
  const gid = 'a'.repeat(32);
  const groupDir = path.join(require('../src/paths.cjs').privatePath(config, 'runtime'), 'group-drafts');
  fs.mkdirSync(groupDir, { recursive: true });
  const groupFile = path.join(groupDir, gid + '.json');
  const groupDecoy = path.join(root, 'decoy-group.json');
  fs.writeFileSync(groupDecoy, '{}');
  fs.linkSync(groupDecoy, groupFile);
  await assert.rejects(() => groupStore.load(gid), /记录异常/);
  fs.unlinkSync(groupFile);
  fs.writeFileSync(groupFile, Buffer.from([0x7b, 0xfe, 0x7d]));
  await assert.rejects(() => groupStore.load(gid), /损坏/);

  // 4. draft-write-lock rejects NT path, reserved device name, redirected ancestor, and hardlinked legacy lock
  await assert.rejects(() => acquireDraftWriteLock('\\??\\C:\\draft.lock'), /路径无效/);
  await assert.rejects(() => acquireDraftWriteLock(path.join(root, 'CON.lock')), /路径无效/);

  const lockLinkDir = path.join(root, 'lock-link');
  createRedirectedDir(lockLinkDir, outside);
  await assert.rejects(() => acquireDraftWriteLock(path.join(lockLinkDir, 'draft.lock')), /目录异常/);

  const lockDecoy = path.join(root, 'lock-decoy.tmp');
  const hardLock = path.join(root, 'hard.lock');
  fs.writeFileSync(lockDecoy, '{"pid":999999}');
  fs.linkSync(lockDecoy, hardLock);
  await assert.rejects(() => acquireDraftWriteLock(hardLock, { timeout: 50 }), /保存锁异常/);

  // Counterexample: normal draft-write-lock acquires and releases cleanly
  const goodLock = path.join(root, 'good.lock');
  const rel = await acquireDraftWriteLock(goodLock);
  await rel();
});
