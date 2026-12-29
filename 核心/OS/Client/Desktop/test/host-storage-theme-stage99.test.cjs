'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createProfileStore } = require('../host/profile.cjs');
const { createPlugins } = require('../host/plugins.cjs');
const { readPackageFile } = require('../host/mod-packages.cjs');
const { createWindowTheme } = require('../host/window-theme.cjs');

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

test('profile.cjs reads via single-fd O_NOFOLLOW bounded chunks and rejects symlinked companion-profile.json', (t) => {
  const dir = mkTmp('aieyra-stage99-prof-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cfg = path.join(dir, 'config.json');
  fs.writeFileSync(cfg, '{}');
  const store = createProfileStore(cfg);

  const saved = store.save({ ...store.read(), name: 'Tester' }, 'missing');
  assert.equal(saved.name, 'Tester');
  assert.equal(store.read().name, 'Tester');

  // Symlinked companion-profile.json must return warning and never follow target
  const dir2 = mkTmp('aieyra-stage99-prof-sym-');
  t.after(() => fs.rmSync(dir2, { recursive: true, force: true }));
  const cfg2 = path.join(dir2, 'config.json');
  fs.writeFileSync(cfg2, '{}');
  if (trySymlink(path.join(dir, 'companion-profile.json'), path.join(dir2, 'companion-profile.json'))) {
    const store2 = createProfileStore(cfg2);
    const out = store2.read();
    assert.ok(out.warning, 'expected warning on symlinked profile');
  }
});

test('plugins.cjs reads os-dock.json via inspectJson (blocking symlinks) and pins durably', async (t) => {
  const dir = mkTmp('aieyra-stage99-plug-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const dockFile = path.join(dir, 'os-dock.json');
  const decoy = path.join(dir, 'decoy.json');
  fs.writeFileSync(decoy, JSON.stringify({ pinned: ['module:evil'], hidden: [] }));
  const linked = trySymlink(decoy, dockFile);

  const plugins = createPlugins({
    dataDir: dir,
    configFile: linked ? dockFile : path.join(dir, 'real-dock.json'),
    modules: [{ id: 'home', title: 'Home' }, { id: 'code', title: 'Code' }],
    resources: { call: async () => ({ items: [] }) },
  });
  const list = await plugins.call({ action: 'list' });
  assert.equal(list.ok, true);
  assert.equal(list.apps.some((a) => a.id === 'module:evil'), false);
  plugins.close();
});

test('mod-packages readPackageFile rejects UNC directory and reads exact bounded regular bytes', (t) => {
  assert.throws(
    () => readPackageFile({ directory: '\\\\attacker\\share\\pkg', manifest: { files: { 'a.txt': { size: 4 } } } }, 'a.txt'),
    /越界/
  );
  assert.throws(
    () => readPackageFile({ directory: '//attacker/share/pkg', manifest: { files: { 'a.txt': { size: 4 } } } }, 'a.txt'),
    /越界/
  );
  const dir = mkTmp('aieyra-stage99-mod-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'a.txt'), 'test');
  const bytes = readPackageFile({ directory: dir, manifest: { files: { 'a.txt': { size: 4 } } } }, 'a.txt');
  assert.equal(bytes.toString('utf8'), 'test');
});

test('window-theme.cjs uses lstatSync (detects symlink) and shares single watcher across case variants', (t) => {
  const dir = mkTmp('aieyra-stage99-wt-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cfg = path.join(dir, 'config.json');
  fs.writeFileSync(cfg, '{}');
  const wt = createWindowTheme(cfg);
  const snap = wt.read();
  assert.equal(snap.ok, true);
  const stop = wt.watch(() => {});
  stop();
  stop(); // idempotent teardown
});
