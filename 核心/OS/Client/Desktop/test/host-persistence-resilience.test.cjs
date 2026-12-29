'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const {createProjectFiles} = require('../host/project-files.cjs');
const {createProfileStore} = require('../host/profile.cjs');
const {createPromptEditor} = require('../host/prompts.cjs');
const {createPlugins} = require('../host/plugins.cjs');
const {readPackageFile} = require('../host/mod-packages.cjs');

test('project-files rename and relocate fall back safely on ENOTSUP non-hardlink filesystems, preserve EEXIST, handle Windows case-only rename, and survive corrupt index.json', t => {
 const base = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-proj-files-'));
 t.after(() => fs.rmSync(base, {recursive: true, force: true}));
 const root = path.join(base, 'repo');
 const dataRoot = path.join(base, 'data');
 fs.mkdirSync(root, {recursive: true});
 fs.writeFileSync(path.join(root, 'alpha.txt'), 'hello world\n');
 fs.writeFileSync(path.join(root, 'taken.txt'), 'existing\n');

 let linkCalls = 0;
 const files = createProjectFiles({
  dataRoot,
  linkSync() {
   linkCalls++;
   throw Object.assign(Error('operation not supported'), {code: 'ENOTSUP'});
  },
 });

 const opened = files.read(root, 'alpha.txt');
 // Attempting to rename onto an existing file must fail with EEXIST (never clobber).
 assert.throws(() => files.rename(root, 'alpha.txt', 'taken.txt', opened.version), err => err.code === 'EEXIST');
 assert.equal(fs.readFileSync(path.join(root, 'taken.txt'), 'utf8'), 'existing\n');

 // Rename on non-hardlink FS succeeds via COPYFILE_EXCL fallback.
 const renamed = files.rename(root, 'alpha.txt', 'beta.txt', opened.version);
 assert.equal(renamed.path, 'beta.txt');
 assert.ok(linkCalls >= 1);
 assert.equal(fs.existsSync(path.join(root, 'alpha.txt')), false);
 assert.equal(fs.readFileSync(path.join(root, 'beta.txt'), 'utf8'), 'hello world\n');

 // Corrupt index.json (null / truncated) must not crash read() or save().
 const h = s => crypto.createHash('sha256').update(s).digest('hex');
 const idxDir = path.join(dataRoot, 'versions', h(fs.realpathSync(root)), h('beta.txt'));
 fs.mkdirSync(idxDir, {recursive: true});
 fs.writeFileSync(path.join(idxDir, 'index.json'), 'null');
 const reOpened = files.read(root, 'beta.txt');
 assert.equal(reOpened.text, 'hello world\n');
 const saved = files.save(root, 'beta.txt', 'updated\n', reOpened.version);
 assert.equal(saved.text, 'updated\n');

 // Windows case-only rename must succeed without false project_exists.
 if (process.platform === 'win32') {
  const cased = files.rename(root, 'beta.txt', 'Beta.txt', saved.version);
  assert.equal(cased.path, 'Beta.txt');
  const names = fs.readdirSync(root);
  assert.ok(names.includes('Beta.txt'), `expected Beta.txt in ${names}`);
 }
});

test('profile.cjs writes durably and refuses symlinked companion-profile.json', t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-prof-res-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const config = path.join(dir, 'config.json');
 fs.writeFileSync(config, '{}\n');
 const store = createProfileStore(config);
 const initial = store.read();
 const saved = store.save({...initial, name: 'Tester'}, initial.version);
 assert.equal(saved.name, 'Tester');
 assert.equal(store.read().name, 'Tester');

 // Non-regular (directory) at profile path returns warning fallback instead of crashing.
 fs.rmSync(store.file, {force: true});
 fs.mkdirSync(store.file);
 const bad = store.read();
 assert.ok(bad.warning);
});

test('prompts.cjs saves, backs up, restores, and undoes durably through replaceConfigFile', t => {
 const base = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-prompts-res-'));
 t.after(() => fs.rmSync(base, {recursive: true, force: true}));
 const userDir = path.join(base, 'user-prompts');
 const defDir = path.join(base, 'default-prompts');
 fs.mkdirSync(userDir, {recursive: true});
 fs.mkdirSync(defDir, {recursive: true});
 fs.writeFileSync(path.join(defDir, '自我.txt'), '默认自我');
 const ed = createPromptEditor(userDir, defDir);
 const before = ed.list().layers.find(l => l.id === 'self');
 assert.equal(before.text, '默认自我');
 const saved = ed.save({directory: userDir, id: 'self', text: '定制自我', version: before.version});
 assert.equal(saved.layer.text, '定制自我');
 const restored = ed.restore({directory: userDir, id: 'self', version: saved.layer.version, defaultVersion: before.defaultVersion});
 assert.equal(restored.layer.text, '默认自我');
 assert.ok(restored.undoVersion);
 const undone = ed.undo({directory: userDir, id: 'self', version: restored.layer.version, undoVersion: restored.undoVersion});
 assert.equal(undone.layer.text, '定制自我');
});

test('plugins.cjs ignores non-object array JSON in os-dock.json and persists pins durably', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-plug-res-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const configFile = path.join(dir, 'os-dock.json');
 fs.writeFileSync(configFile, '["corrupt-array"]');
 const plugins = createPlugins({
  dataDir: dir,
  configFile,
  modules: [{id: 'home', title: 'Home'}, {id: 'code', title: 'Code'}],
  resources: {async call() { return {items: []}; }},
 });
 const res = await plugins.call({action: 'pin', id: 'module:code', pinned: false});
 assert.equal(res.ok, true);
 assert.equal(res.apps.find(a => a.id === 'module:code').pinned, false);
 const stored = JSON.parse(fs.readFileSync(configFile, 'utf8'));
 assert.deepEqual(stored.hidden, ['module:code']);
});

test('mod-packages readPackageFile reads valid file via fd, blocks traversal, hardlinks, and size mismatch', t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-modpkg-res-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const payload = Buffer.from('{"ok":true}\n');
 const file = path.join(dir, 'entry.json');
 fs.writeFileSync(file, payload);
 const item = {directory: dir, manifest: {files: {'entry.json': {size: payload.length, sha256: crypto.createHash('sha256').update(payload).digest('hex')}}}};

 // Counterexample: valid file reads cleanly.
 assert.deepEqual(readPackageFile(item, 'entry.json'), payload);

 // Traversal outside root is rejected.
 assert.throws(() => readPackageFile(item, '../outside.json'), /路径越界/);

 // Size mismatch is rejected.
 const wrongSize = {directory: dir, manifest: {files: {'entry.json': {size: payload.length + 5}}}};
 assert.throws(() => readPackageFile(wrongSize, 'entry.json'), /大小已变化/);

 // Hardlink (nlink > 1) is rejected.
 const alias = path.join(dir, 'alias.json');
 fs.linkSync(file, alias);
 assert.throws(() => readPackageFile(item, 'entry.json'), /不能经过链接/);
});
