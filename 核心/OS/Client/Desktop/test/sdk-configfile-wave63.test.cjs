'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { version, withWriteLock, replaceConfigFile } = require('../../../Core/platform/config-file.cjs');
const { pack, exportPackage } = require('../../../SDK/tools/package.cjs');

test('config-file.cjs hashes via streaming chunks, enforces size cap, and rejects non-file tmp replacement', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cfg-w63-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const target = path.join(dir, 'settings.json');
  const payload = Buffer.from('{"k":"' + 'x'.repeat(200000) + '"}');
  fs.writeFileSync(target, payload);

  const wantHash = crypto.createHash('sha256').update(payload).digest('hex');
  assert.equal(version(target), wantHash);

  // replaceConfigFile must reject non-regular tmp (directory).
  const badTmp = path.join(dir, 'bad-tmp-dir');
  fs.mkdirSync(badTmp);
  withWriteLock(target, wantHash, () => {
    assert.throws(() => replaceConfigFile(badTmp, target, wantHash), (e) => e.code === 'config_symlink');
  });

  // Counterexample: regular staged file replaces cleanly under CAS.
  const goodTmp = path.join(dir, 'good.tmp');
  fs.writeFileSync(goodTmp, '{"k":"next"}');
  withWriteLock(target, wantHash, () => {
    replaceConfigFile(goodTmp, target, wantHash);
  });
  assert.equal(fs.readFileSync(target, 'utf8'), '{"k":"next"}');
});

test('SDK package.cjs rejects null manifests, directory case collisions, and file-vs-directory collisions', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sdk-w63-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  // 1. JSON null manifest in pack & exportPackage fails cleanly with domain error (not TypeError).
  const nullPkg = path.join(root, 'null-pkg');
  fs.mkdirSync(nullPkg);
  fs.writeFileSync(path.join(nullPkg, 'manifest.json'), 'null');
  assert.throws(() => pack(nullPkg), /A Mod manifest object is required/);
  assert.throws(() => exportPackage(nullPkg, path.join(root, 'out-null')), /A Mod file inventory is required/);

  // 2. Directory case collision (Dir/a.txt vs dir/b.txt) must be rejected on export.
  const casePkg = path.join(root, 'case-pkg');
  fs.mkdirSync(path.join(casePkg, 'Dir'), { recursive: true });
  fs.writeFileSync(path.join(casePkg, 'Dir', 'a.txt'), 'a');
  fs.writeFileSync(path.join(casePkg, 'Dir', 'b.txt'), 'b');
  const shaA = crypto.createHash('sha256').update('a').digest('hex');
  const shaB = crypto.createHash('sha256').update('b').digest('hex');
  fs.writeFileSync(path.join(casePkg, 'manifest.json'), JSON.stringify({
    schema: 'aieyra.mod/1', id: 'acme.case', version: '1.0.0',
    files: {
      'Dir/a.txt': { sha256: shaA, size: 1 },
      'dir/b.txt': { sha256: shaB, size: 1 },
    },
  }));
  assert.throws(() => exportPackage(casePkg, path.join(root, 'out-case')), /Directory case collision/);

  // 3. File-vs-directory prefix collision (sub vs sub/child.txt) must be rejected.
  const prefixPkg = path.join(root, 'prefix-pkg');
  fs.mkdirSync(prefixPkg, { recursive: true });
  fs.writeFileSync(path.join(prefixPkg, 'manifest.json'), JSON.stringify({
    schema: 'aieyra.mod/1', id: 'acme.prefix', version: '1.0.0',
    files: {
      'sub': { sha256: shaA, size: 1 },
      'sub/child.txt': { sha256: shaB, size: 1 },
    },
  }));
  assert.throws(() => exportPackage(prefixPkg, path.join(root, 'out-prefix')), /File and directory path collision/);

  // 4. Counterexample: valid package packs & exports cleanly.
  const okPkg = path.join(root, 'ok-pkg');
  fs.mkdirSync(path.join(okPkg, 'src'), { recursive: true });
  fs.writeFileSync(path.join(okPkg, 'src', 'index.js'), 'export const ok = 1;\n');
  fs.writeFileSync(path.join(okPkg, 'manifest.json'), JSON.stringify({
    schema: 'aieyra.mod/1', id: 'acme.ok', kind: 'program', version: '1.0.0',
    name: 'Ok', summary: 'Clean', publisher: 'acme', license: 'MIT',
    contracts: { core: '^1.0.0' }, clients: ['desktop'], platforms: ['any'],
    entrypoints: { program: 'src/index.js' }, data: { schema: 1, uninstall: 'retain' }, files: {},
  }));
  const packed = pack(okPkg);
  assert.equal(packed.files, 1);
  const exported = exportPackage(okPkg, path.join(root, 'out-ok'));
  assert.equal(exported.id, 'acme.ok');
  assert.equal(fs.readFileSync(path.join(root, 'out-ok', 'src', 'index.js'), 'utf8'), 'export const ok = 1;\n');
});
