'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { createProfiles } = require('../../../Program/official/browser/service/browser-profiles.cjs');
const { createAttachmentReferences } = require('../host/attachment-references.cjs');

function makeSafeStorage() {
  return {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'dpapi',
    encryptString: (str) => Buffer.from('enc:' + str, 'utf8'),
    decryptString: (buf) => {
      const s = buf.toString('utf8');
      if (!s.startsWith('enc:')) throw new Error('bad ciphertext');
      return s.slice(4);
    },
  };
}

test('browser-profiles clearing proxy removes encrypted credentials from disk and memory (P0 W74-1)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w77-bprof-'));
  try {
    const profiles = createProfiles(dir, 'TestUA/1.0', makeSafeStorage());
    const created = profiles.create({
      label: 'ProxyUser',
      proxy: 'http://alice:supersecret@proxy.example.com:8080',
    });
    assert.equal(profiles.publicProfile(profiles.read(created.id)).proxy_authenticated, true);

    // Clearing proxy without passing clear_proxy_auth:true must purge proxy_auth_encrypted
    profiles.update(created.id, { label: 'ProxyUser', proxy: '' });
    const after = profiles.read(created.id);
    assert.equal(after.proxy, '');
    assert.equal(after.proxy_auth, null);
    assert.equal(after.proxy_auth_encrypted, undefined);
    assert.equal(profiles.publicProfile(after).proxy_authenticated, false);

    const diskJson = JSON.parse(fs.readFileSync(path.join(dir, 'profiles', created.id + '.json'), 'utf8'));
    assert.equal(Object.hasOwn(diskJson, 'proxy_auth_encrypted'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('browser-runtime upload validates symlinks/UNC/private-roots and configureProxy protects sibling tabs', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '../../../Program/official/browser/service/browser-runtime.cjs'),
    'utf8'
  );
  assert.match(src, /function validateUploadFile\(/);
  assert.match(src, /Upload does not allow symbolic links/);
  assert.match(src, /Upload cannot read private profile files/);
  assert.match(src, /const hasLiveProfileTab=/);
  assert.match(src, /if\(!hasLiveProfileTab\)/);

  // Verify browser manifest.json matches browser-profiles.cjs and browser-runtime.cjs
  const pkgDir = path.join(__dirname, '../../../Program/official/browser');
  const manifest = JSON.parse(fs.readFileSync(path.join(pkgDir, 'manifest.json'), 'utf8'));
  for (const rel of ['service/browser-profiles.cjs', 'service/browser-runtime.cjs']) {
    const bytes = fs.readFileSync(path.join(pkgDir, rel));
    assert.equal(manifest.files[rel].size, bytes.length);
    assert.equal(manifest.files[rel].sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
  }
});

test('attachment-references preserves concurrent pins across two instances sharing one profile (P0 W74-5)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w77-attref-'));
  try {
    const configDir = path.join(dir, 'Config');
    fs.mkdirSync(configDir, { recursive: true });
    const config = path.join(configDir, 'config.json');
    fs.writeFileSync(config, '{}');

    const owner = 'a'.repeat(32);
    const h1 = '1'.repeat(64);
    const h2 = '2'.repeat(64);
    const h3 = '3'.repeat(64);

    const refsA = createAttachmentReferences(config, owner);
    const refsB = createAttachmentReferences(config, owner);

    await refsA.pinSend('send-a', [h1]);
    await refsB.pinSend('send-b', [h2]);
    // Previously refsA wrote from its stale cached state and silently erased send-b!
    await refsA.pinSend('send-c', [h3]);

    const refFile = path.join(
      require('../src/paths.cjs').privatePath(config, 'attachments'),
      'references-v2',
      owner + '.json'
    );
    const disk = JSON.parse(fs.readFileSync(refFile, 'utf8'));
    assert.deepEqual(disk.sends['send-a'], [h1]);
    assert.deepEqual(disk.sends['send-b'], [h2]);
    assert.deepEqual(disk.sends['send-c'], [h3]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
