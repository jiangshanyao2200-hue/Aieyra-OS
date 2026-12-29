'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { artifactSource } = require('../../../Program/official/browser/service/browser-artifacts.cjs');
const { createBrowserPasswords } = require('../../../Program/official/browser/service/browser-passwords.cjs');
const { acquireBrowserStorage } = require('../../../Program/official/browser/service/browser-storage-lease.cjs');
const { createBookmarks } = require('../../../Program/official/browser/service/browser-bookmarks.cjs');
const { createBrowserPreferences } = require('../../../Program/official/browser/service/browser-preferences.cjs');
const { atomicWriteJson } = require('../host/json-storage.cjs');

function makeSafeStorage() {
  return {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'dpapi',
    encryptString: (s) => Buffer.from('enc:' + s, 'utf8'),
    decryptString: (b) => {
      const s = b.toString('utf8');
      if (!s.startsWith('enc:')) throw new Error('bad');
      return s.slice(4);
    },
  };
}

test('browser-artifacts artifactSource rejects UNC and control-char paths', async () => {
  await assert.rejects(() => artifactSource('\\\\127.0.0.1\\share\\index.html'), /路径无效/);
  await assert.rejects(() => artifactSource('/tmp/bad\x00/index.html'), /路径无效/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w80-art-'));
  try {
    const html = path.join(dir, 'index.html');
    fs.writeFileSync(html, '<h1>ok</h1>');
    const src = await artifactSource(html);
    assert.ok(src.origin.endsWith('.artifact.aieyra.invalid'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('browser-passwords rejects control-char username, strips extra credential keys, and filters prototype keys', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w80-pw-'));
  try {
    const safe = makeSafeStorage();
    const store = createBrowserPasswords(dir, safe, atomicWriteJson);
    assert.equal(store.save('default', 'https://example.com', { username: 'bad\x07user', password: 'pw' }), false);
    assert.equal(
      store.save('default', 'https://example.com', { username: 'alice', password: 'secret', extra: 'leaked' }),
      true
    );
    const saved = store.get('default', 'https://example.com');
    assert.deepEqual(saved, { username: 'alice', password: 'secret' });
    assert.equal(Object.hasOwn(saved, 'extra'), false);

    // Raw file containing __proto__ entry must not pollute loaded Map
    const pwFile = path.join(dir, 'passwords', 'default.json');
    const raw = JSON.parse(fs.readFileSync(pwFile, 'utf8'));
    raw.entries['constructor'] = 'bogus';
    raw.entries['https://corrupt.example'] = 'not-valid-ciphertext';
    fs.writeFileSync(pwFile, JSON.stringify(raw));
    const reloaded = createBrowserPasswords(dir, safe, atomicWriteJson);
    assert.equal(reloaded.status('default', 'https://example.com').origins.includes('constructor'), false);
    // Corrupt entry can be overwritten cleanly by explicit save() (F80-2)
    assert.equal(reloaded.save('default', 'https://corrupt.example', { username: 'bob', password: 'pw2' }), true);
    assert.deepEqual(reloaded.get('default', 'https://corrupt.example'), { username: 'bob', password: 'pw2' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('browser-storage-lease rejects UNC storage, oversized lock, and cleans up partial lock on write failure (F80-1)', () => {
  assert.throws(() => acquireBrowserStorage('\\\\127.0.0.1\\share\\browser'), /Invalid browser storage lock/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w80-lease-'));
  try {
    fs.writeFileSync(path.join(dir, '.browser-host.lock'), 'x'.repeat(8192));
    assert.throws(() => acquireBrowserStorage(dir), /Invalid browser storage lock/);
    fs.unlinkSync(path.join(dir, '.browser-host.lock'));

    // Simulate writeFileSync failure (ENOSPC) leaving zero partial 0-byte lock file
    const origWrite = fs.writeFileSync;
    let failedOnce = false;
    fs.writeFileSync = function (...args) {
      if (!failedOnce) {
        failedOnce = true;
        throw Object.assign(new Error('no space'), { code: 'ENOSPC' });
      }
      return origWrite.apply(this, args);
    };
    try {
      assert.throws(() => acquireBrowserStorage(dir), /no space/);
    } finally {
      fs.writeFileSync = origWrite;
    }
    assert.equal(fs.existsSync(path.join(dir, '.browser-host.lock')), false);
    const release = acquireBrowserStorage(dir);
    release();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('browser-bookmarks rejects oversized bookmarks.json before reading full payload', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w80-bm-'));
  try {
    fs.writeFileSync(path.join(dir, 'bookmarks.json'), ' '.repeat((1 << 20) + 16));
    assert.throws(() => createBookmarks(dir), /Bookmarks could not be loaded/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('browser-preferences rejects array/primitive update and non-object persisted JSON', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w80-pref-'));
  try {
    const prefs = createBrowserPreferences(dir, { atomicWriteJson });
    assert.throws(() => prefs.update(['google']), /无效的浏览器设置/);
    assert.throws(() => prefs.update('google'), /无效的浏览器设置/);

    fs.writeFileSync(path.join(dir, 'preferences.json'), '[]');
    const bad = createBrowserPreferences(dir, { atomicWriteJson });
    assert.ok(bad.read().error);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('browser manifest.json digests match all 6 Wave 80 service files', () => {
  const pkgDir = path.join(__dirname, '../../../Program/official/browser');
  const manifest = JSON.parse(fs.readFileSync(path.join(pkgDir, 'manifest.json'), 'utf8'));
  for (const rel of [
    'service/browser-artifacts.cjs',
    'service/browser-passwords.cjs',
    'service/browser-storage-lease.cjs',
    'service/browser-bookmarks.cjs',
    'service/browser-preferences.cjs',
    'service/browser-library.cjs',
  ]) {
    const bytes = fs.readFileSync(path.join(pkgDir, rel));
    assert.equal(manifest.files[rel].size, bytes.length);
    assert.equal(manifest.files[rel].sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
  }
});
