'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { readPackage, readPackageFile } = require('../host/mod-packages.cjs');
const { createToolOperations } = require('../host/tool-operations.cjs');
const { createPlugins } = require('../host/plugins.cjs');
const { createProfileStore } = require('../host/profile.cjs');

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

test('mod-packages readPackageFile rejects prototype keys, control chars, UNC and non-integer size', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w75-modpkg-'));
  try {
    const content = Buffer.from('{"ok":true}');
    fs.writeFileSync(path.join(dir, 'index.json'), content);
    const validItem = {
      directory: dir,
      manifest: {
        files: {
          'index.json': { size: content.length, sha256: sha256(content) },
        },
      },
    };
    const files = readPackage(validItem);
    assert.equal(Object.getPrototypeOf(files), null);
    assert.equal(files['index.json'].toString('utf8'), '{"ok":true}');

    assert.throws(() => readPackageFile(validItem, 'toString'), /不存在|越界/);
    assert.throws(() => readPackageFile(validItem, 'constructor'), /不存在|越界/);
    assert.throws(() => readPackageFile(validItem, '__proto__'), /不存在|越界/);
    assert.throws(() => readPackageFile(validItem, 'index.json\x00'), /越界/);
    assert.throws(() => readPackageFile(validItem, '..\\index.json'), /越界/);
    assert.throws(
      () => readPackageFile({ ...validItem, directory: '\\\\server\\share\\pkg' }, 'index.json'),
      /越界/
    );
    assert.throws(
      () =>
        readPackageFile(
          { directory: dir, manifest: { files: { 'index.json': { size: -1 } } } },
          'index.json'
        ),
      /大小/
    );
    assert.throws(
      () =>
        readPackage({
          directory: dir,
          manifest: { files: { 'index.json': { size: content.length, sha256: 'not-a-hash' } } },
        }),
      /内容已变化/
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('tool-operations rejects unsafe paths, primitive terminal results, and executes cleanly', async () => {
  assert.throws(() => createToolOperations({ file: '\\\\server\\share\\ops.json', scope: 's' }));
  assert.throws(() => createToolOperations({ file: '/tmp/ops\x07.json', scope: 's' }));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w75-ops-'));
  try {
    const file = path.join(dir, 'ops.json');
    const ops = createToolOperations({ file, scope: 'test-scope' });
    const res = await ops.execute('req-1', { a: 1 }, async () => ({ ok: true, value: 42 }));
    assert.equal(res.ok, true);
    assert.equal(res.value, 42);
    const replay = await ops.execute('req-1', { a: 1 }, async () => {
      throw new Error('must not replay');
    });
    assert.equal(replay.replayed, true);
    assert.equal(replay.value, 42);

    // Corrupt persisted file with primitive terminal result -> must mark store unavailable
    const badFile = path.join(dir, 'bad-ops.json');
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    saved.rows[0].result = 12345;
    fs.writeFileSync(badFile, JSON.stringify(saved));
    const badOps = createToolOperations({ file: badFile, scope: 'test-scope' });
    assert.throws(() => badOps.query('req-1'), (err) => err.code === 'RECEIPT_STORE_UNAVAILABLE');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('plugins handles corrupted non-array prefs, rejects invalid pin/open ids, and avoids lost updates', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w75-plugins-'));
  try {
    const cfgFile = path.join(dir, 'os-dock.json');
    fs.writeFileSync(cfgFile, JSON.stringify({ pinned: 'module:corrupt', hidden: 42 }));
    const modules = [
      { id: 'chat', title: 'Chat' },
      { id: 'code', title: 'Code' },
    ];
    const resources = { call: async () => ({ items: [] }) };
    const plugins = createPlugins({ dataDir: dir, configFile: cfgFile, modules, resources });

    const listed = await plugins.call({ action: 'list' });
    assert.equal(listed.ok, true);

    await assert.rejects(() => plugins.call({ action: 'pin', id: '   ', pinned: true }), /参数无效/);
    await assert.rejects(() => plugins.call({ action: 'pin', id: 'module:a\x00', pinned: true }), /参数无效/);
    await assert.rejects(() => plugins.call({ action: 'open', id: 'mod:' }), /未知的应用/);
    await assert.rejects(() => plugins.call({ action: 'open', id: 'center:   ' }), /未知的应用/);

    // Simulate external disk update before pin so fresh disk state is merged
    fs.writeFileSync(cfgFile, JSON.stringify({ pinned: ['module:chat'], hidden: [] }));
    await plugins.call({ action: 'pin', id: 'module:code', pinned: true });
    const persisted = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    assert.deepEqual(persisted.pinned.sort(), ['module:chat', 'module:code']);

    // Verify a brand-new createPlugins instance reloads saved os-dock.json (status==='valid' regression)
    const reloaded = createPlugins({ dataDir: dir, configFile: cfgFile, modules, resources });
    await reloaded.call({ action: 'pin', id: 'module:chat', pinned: false });
    const afterReload = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
    assert.deepEqual(afterReload.pinned, ['module:code']);
    assert.deepEqual(afterReload.hidden, ['module:chat']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('profile validate drops array recommended and prototype chatLayout keys, rejects control chars in role description', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w75-profile-'));
  try {
    const store = createProfileStore(path.join(dir, 'config.json'));
    const validated = store.validate({
      chatLayout: {
        constructor: 12,
        toString: 34,
        recommended: ['invalid'],
      },
      roles: {
        matrix: { name: 'Eyra', description: 'Line 1\nLine 2' },
      },
    });
    assert.equal(Object.hasOwn(validated.chatLayout, 'constructor'), false);
    assert.equal(Object.hasOwn(validated.chatLayout, 'toString'), false);
    assert.equal(validated.chatLayout.recommended, undefined);
    assert.equal(validated.roles.matrix.description, 'Line 1\nLine 2');

    assert.throws(
      () => store.validate({ roles: { matrix: { name: 'Eyra', description: 'bad\x00desc' } } }),
      /角色简介/
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
