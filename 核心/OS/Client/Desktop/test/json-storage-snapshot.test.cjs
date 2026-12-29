'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { atomicWriteBytesAsync, sha256Buffer } = require('../host/json-storage.cjs');

const busy = () => Object.assign(Error('busy'), { code: 'EBUSY' });

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'json-snapshot-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const target = path.join(dir, 'record.json');
  await fs.writeFile(target, 'original');
  return {
    target,
    async verify(expected) {
      assert.equal(await fs.readFile(target, 'utf8'), expected);
      assert.deepEqual(await fs.readdir(dir), ['record.json']);
    }
  };
}

for (const method of ['lstat', 'readFile']) {
  test('a denied initial ' + method + ' cannot turn a later edit into the write baseline', async t => {
    const { target, verify } = await fixture(t);
    let attempts = 0;
    const storage = {
      ...fs,
      async [method](file) {
        if (++attempts === 1) {
          await fs.writeFile(target, 'later');
          throw busy();
        }
        return fs[method](file);
      }
    };
    await assert.rejects(atomicWriteBytesAsync(target, 'stale', { storage }), { code: 'EBUSY' });
    assert.equal(attempts, 1);
    await verify('later');
  });
}

test('a known snapshot allows retry after short contention, including a busy recheck', async t => {
  const { target, verify } = await fixture(t);
  let reads = 0, renames = 0;
  const storage = {
    ...fs,
    async readFile(file) {
      if (++reads === 3) throw busy();
      return fs.readFile(file);
    },
    async rename(from, to) {
      if (++renames === 1) throw busy();
      return fs.rename(from, to);
    }
  };
  await atomicWriteBytesAsync(target, 'updated', { storage });
  assert.equal(renames, 2);
  assert.equal(reads, 4);
  await verify('updated');
});

test('a later edit during a rename retry is protected without an explicit hash', async t => {
  const { target, verify } = await fixture(t);
  let renames = 0;
  const storage = { ...fs, async rename() {
    renames++;
    await fs.writeFile(target, 'later');
    throw busy();
  } };
  await assert.rejects(atomicWriteBytesAsync(target, 'stale', { storage }), { code: 'JSON_STORAGE_CAS_MISMATCH' });
  assert.equal(renames, 1);
  await verify('later');
});

test('create-only and hash conditions remain effective on ordinary storage', async t => {
  const { target, verify } = await fixture(t);
  await assert.rejects(atomicWriteBytesAsync(target, 'stale', { expectedInputSha256: null }), { code: 'JSON_STORAGE_CAS_MISMATCH' });
  await atomicWriteBytesAsync(target, 'updated', { expectedInputSha256: sha256Buffer('original') });
  await assert.rejects(atomicWriteBytesAsync(target, 'stale', { expectedInputSha256: sha256Buffer('original') }), { code: 'JSON_STORAGE_CAS_MISMATCH' });
  await verify('updated');
});

test('write-only adapters support unconditional writes but cannot silently ignore a condition', async t => {
  const { target, verify } = await fixture(t);
  for (const field of ['lstat', 'readFile']) {
    const storage = { ...fs, [field]: undefined };
    await atomicWriteBytesAsync(target, field, { storage });
    for (const expectedInputSha256 of [null, sha256Buffer(field)]) {
      await assert.rejects(atomicWriteBytesAsync(target, 'stale', { storage, expectedInputSha256 }), { code: 'JSON_STORAGE_CAS_UNAVAILABLE' });
    }
    await verify(field);
  }
});

test('a missing first snapshot or a lost recheck prevents a blind second rename', async t => {
  const { target, verify } = await fixture(t);
  for (const initiallyReadable of [true, false]) {
    let renames = 0;
    const storage = {
      ...fs,
      readFile: initiallyReadable ? fs.readFile : undefined,
      async rename(from, to) {
        if (++renames > 1) return fs.rename(from, to);
        storage.readFile = undefined;
        await fs.writeFile(target, 'later');
        throw busy();
      }
    };
    const code = initiallyReadable ? 'JSON_STORAGE_CAS_UNAVAILABLE' : 'EBUSY';
    await assert.rejects(atomicWriteBytesAsync(target, 'stale', { storage }), { code });
    assert.equal(renames, 1);
    await verify('later');
  }
});

for (const initiallyPresent of [true, false]) {
  test('an edit during staging survives the first replacement, target initially present: ' + initiallyPresent, async t => {
    const {target, verify} = await fixture(t);
    if (!initiallyPresent) await fs.unlink(target);
    let renames = 0;
    const storage = {
      ...fs,
      async writeFile(...args) {
        await fs.writeFile(...args);
        await fs.writeFile(target, 'newer');
      },
      async rename(from, to) {
        renames++;
        return fs.rename(from, to);
      }
    };
    await assert.rejects(atomicWriteBytesAsync(target, 'stale', {storage}), {code:'JSON_STORAGE_CAS_MISMATCH'});
    assert.equal(renames, 0);
    await verify('newer');
  });
}
