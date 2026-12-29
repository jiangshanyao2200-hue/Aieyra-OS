'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const officialLib = require('../../../Theme/runtime/official-library.cjs');
const updateFiles = require('../src/managed-update-files.cjs');
const roleMedia = require('../src/role-media.cjs');
const requestRecords = require('../host/request-records.cjs');
const centerRevisions = require('../host/center-revisions.cjs');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function makeBmpHeader(width, height) {
  const buf = Buffer.alloc(54);
  buf.write('BM', 0, 'ascii');
  buf.writeUInt32LE(54, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  return buf;
}

function makeGifHeader(width, height) {
  const buf = Buffer.alloc(13);
  buf.write('GIF89a', 0, 'ascii');
  buf.writeUInt16LE(width, 6);
  buf.writeUInt16LE(height, 8);
  return buf;
}

test('Wave 114: official-library preDecodeImageDimensions & imageDecoder block BMP/GIF decompression bombs before nativeImage and reject non-PNG/JPEG/WebP network preview', async () => {
  assert.deepEqual(officialLib.preDecodeImageDimensions(makeBmpHeader(20000, 20000)), { width: 20000, height: 20000 });
  assert.deepEqual(officialLib.preDecodeImageDimensions(makeGifHeader(18000, 1000)), { width: 18000, height: 1000 });

  let decodeCalls = 0;
  const decode = officialLib.imageDecoder({
    createFromBuffer() {
      decodeCalls++;
      return { isEmpty: () => true };
    },
  });
  assert.throws(() => decode(makeBmpHeader(20000, 20000), { category: 'background', variant: 'preview' }), /尺寸过大/);
  assert.throws(() => decode(makeGifHeader(20000, 2000), { category: 'background', variant: 'image' }), /尺寸过大/);
  assert.equal(decodeCalls, 0);

  // Network preview returning BMP bytes must be rejected by createOfficialLibrary before calling decode()
  const bmpBytes = makeBmpHeader(64, 64);
  const bmpSha = crypto.createHash('sha256').update(bmpBytes).digest('hex');
  const item = {
    id: 'official.bmp01',
    digest: bmpSha,
    category: 'background',
    orientation: 'landscape',
    width: 1920,
    height: 1080,
    title: 'BMP Preview',
    author: { name: 'Tester' },
    official: true,
    status: 'approved',
    likes: 0,
    liked: false,
    preview: '/api/v1/themes/items/official.bmp01/preview?v=' + bmpSha,
    image: '/api/v1/themes/items/official.bmp01/image?v=' + bmpSha,
    artifact: { name: 'bg.png', sha256: bmpSha, size: bmpBytes.length },
  };
  let libDecodeCalls = 0;
  const lib = officialLib.createOfficialLibrary({
    client: {
      themeOrigin: 'https://themes.aieyra.invalid',
      status: () => ({ signedIn: true, user: { id: 'u1' } }),
      themeRequest: async () => ({ item }),
      themeMedia: async () => ({
        response: {
          ok: true,
          headers: new Map([['content-length', String(bmpBytes.length)]]),
          body: (async function* () { yield bmpBytes; })(),
        },
        assertCurrent: () => {},
      }),
    },
    profile: { read: () => ({ version: 'v1', mediaRotation: {} }), update: (x) => x },
    decode: async () => { libDecodeCalls++; return 'data:image/jpeg;base64,AA=='; },
  });
  await assert.rejects(() => lib.call({ action: 'image', id: item.id, digest: bmpSha, variant: 'preview' }), /主题图片校验失败/);
  assert.equal(libDecodeCalls, 0);
  lib.close();
});

test('Wave 114: managed-update-files safeName rejects DEL/COM0/CONIN$, atomicJSON rejects hardlink/NT/.. paths, and sourceNames checks root/leaves', () => {
  for (const bad of [
    'Core/file\x7f.go',
    'Core/COM0.go',
    'Core/LPT0.go',
    'Core/CONIN$.txt',
    'Core/NUL .go',
  ]) {
    assert.throws(() => updateFiles.safeName(bad), /更新文件路径无效/);
  }
  const dir = makeTempDir('aieyra-w114-muf-');
  try {
    assert.throws(() => updateFiles.atomicJSON('\\??\\C:\\Temp\\x.json', {}), /更新目标路径无效/);
    assert.throws(() => updateFiles.atomicJSON(dir + path.sep + '..' + path.sep + 'x.json', {}), /更新目标路径无效/);

    const target = path.join(dir, 'state.json');
    updateFiles.atomicJSON(target, { ok: true });
    const alias = path.join(dir, 'state-hl.json');
    fs.linkSync(target, alias);
    assert.throws(() => updateFiles.atomicJSON(target, { ok: false }), /没有链接的普通文件/);
    fs.unlinkSync(alias);

    // sourceNames succeeds on clean product directory with Core file
    const coreDir = path.join(dir, 'Core');
    fs.mkdirSync(coreDir, { recursive: true });
    fs.writeFileSync(path.join(coreDir, 'hello.go'), 'package CORE\n');
    const names = updateFiles.sourceNames(dir);
    assert.deepEqual(names, ['Core/hello.go']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 114: role-media.cjs contacts reads clean contacts via single fd and skips hardlinked contact files', () => {
  const dir = makeTempDir('aieyra-w114-rm-');
  try {
    const cfgFile = path.join(dir, 'config.json');
    const contactsDir = path.join(require('../src/paths.cjs').privatePath(cfgFile, 'conversations'), 'contacts');
    fs.mkdirSync(contactsDir, { recursive: true });

    const cleanId = 'a'.repeat(32);
    const hlId = 'b'.repeat(32);
    fs.writeFileSync(path.join(contactsDir, cleanId + '.json'), JSON.stringify({ name: 'CleanContact' }));
    const hlFile = path.join(contactsDir, hlId + '.json');
    fs.writeFileSync(hlFile, JSON.stringify({ name: 'HardlinkedContact' }));
    fs.linkSync(hlFile, path.join(dir, 'hl-alias.json'));

    const rows = roleMedia.contacts(cfgFile);
    assert.ok(rows.some((r) => r.id === cleanId && r.name === 'CleanContact'), 'clean contact should load');
    assert.ok(!rows.some((r) => r.id === hlId), 'hardlinked contact must be skipped');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 114: request-records.cjs rejects hardlinked usage.jsonl while reading clean regular ledger', () => {
  const dir = makeTempDir('aieyra-w114-rr-');
  try {
    const ledgerDir = path.join(dir, 'session-1');
    fs.mkdirSync(ledgerDir, { recursive: true });
    const file = path.join(ledgerDir, 'usage.jsonl');
    const line = JSON.stringify({
      session: 's1',
      usage: { at: '2026-12-27T06:00:00Z', model: 'm1', input_tokens: 10, output_tokens: 5, usage_reported: true },
    }) + '\n';
    fs.writeFileSync(file, line);
    assert.equal(requestRecords.readLedger(ledgerDir, 's1').length, 1);

    const hl = path.join(dir, 'usage-hl.jsonl');
    fs.linkSync(file, hl);
    assert.equal(requestRecords.readLedger(ledgerDir, 's1').length, 0, 'hardlinked usage.jsonl must be skipped');
    fs.unlinkSync(hl);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Wave 114: center-revisions.cjs recordChange rejects path-traversal and invalid resource identifiers', () => {
  const dir = makeTempDir('aieyra-w114-cr-');
  try {
    const cfgFile = path.join(dir, 'config.json');
    fs.writeFileSync(cfgFile, '{}');
    for (const badResource of ['../escape', 'a/b', 'bad\\name', 'UPPER', '', 'a:b']) {
      assert.throws(
        () => centerRevisions.recordChange(cfgFile, badResource, { before: 'a', after: 'b' }, () => 'ok'),
        /中枢资源标识无效/
      );
    }
    const res = centerRevisions.recordChange(cfgFile, 'config', { before: 'v1', after: 'v2' }, () => 'saved');
    assert.equal(res, 'saved');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
