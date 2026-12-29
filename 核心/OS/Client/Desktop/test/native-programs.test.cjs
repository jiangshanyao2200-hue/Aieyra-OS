'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createNativePrograms } = require('../../../Program/runtime/native.cjs');
const catalog = require('../../../Program/official/catalog.cjs');

test('createNativePrograms followup re-verifies after transient background rejection for both foreground admit and refresh', async () => {
  const sample = catalog.programs[0];
  assert.ok(sample, 'official catalog must have at least one native program');

  // Case 1: Background admit fails transiently while a foreground admit is queued -> followup re-admits cleanly
  let rejectFirst;
  let verifyCalls = 0;
  let closeCalls = 0;
  const np1 = createNativePrograms({
    resolve: async (pkgId) => ({ manifest: { id: pkgId }, digest: 'a'.repeat(64) }),
    verify: async () => {
      verifyCalls++;
      if (verifyCalls === 1) {
        return new Promise((_, reject) => { rejectFirst = reject; });
      }
      return { files: { 'ok.txt': 'v2' } };
    },
    adapters: {
      [sample.id]: { close: () => { closeCalls++; }, acceptSource: async () => {} },
    },
  });

  const bg = np1.admit(sample.id, false);
  const fg = np1.admit(sample.id, true);
  // Wait a microtask for verify #1 to start
  await new Promise((r) => setImmediate(r));
  assert.equal(verifyCalls, 1);
  rejectFirst(new Error('transient mid-save read failure'));

  await assert.rejects(() => bg, /transient mid-save read failure/);
  const fgItem = await fg;
  assert.equal(fgItem.digest, 'a'.repeat(64));
  assert.equal(verifyCalls, 2, 'followup must re-verify after background rejection');
  assert.doesNotThrow(() => np1.assert(sample.id), 'program must stay admitted after followup succeeds');

  // Case 2: Background admit fails transiently while refresh() is queued after file save
  let rejectBg2;
  let verify2 = 0;
  const np2 = createNativePrograms({
    resolve: async (pkgId) => ({ manifest: { id: pkgId }, digest: 'b'.repeat(64) }),
    verify: async () => {
      verify2++;
      if (verify2 === 1) return new Promise((_, reject) => { rejectBg2 = reject; });
      return { files: { 'ok.txt': 'saved' } };
    },
    adapters: {
      [sample.id]: { close: () => {}, acceptSource: async () => {} },
    },
  });
  const bg2 = np2.admit(sample.id, false);
  const refreshed = np2.refresh(sample.id);
  await new Promise((r) => setImmediate(r));
  rejectBg2(new Error('transient parse error'));
  await assert.rejects(() => bg2, /transient parse error/);
  const refItem = await refreshed;
  assert.equal(refItem.digest, 'b'.repeat(64));
  assert.equal(verify2, 2);
  assert.doesNotThrow(() => np2.assert(sample.id));

  // Case 3: Shutdown or generation change during in-flight rejection still rejects followup cleanly
  let rejectBg3;
  const np3 = createNativePrograms({
    resolve: async (pkgId) => ({ manifest: { id: pkgId }, digest: 'c'.repeat(64) }),
    verify: async () => new Promise((_, reject) => { rejectBg3 = reject; }),
    adapters: {
      [sample.id]: { close: () => {}, acceptSource: async () => {} },
    },
  });
  const bg3 = np3.admit(sample.id, false);
  const fg3 = np3.admit(sample.id, true);
  await new Promise((r) => setImmediate(r));
  const shut = np3.shutdown();
  rejectBg3(new Error('aborted'));
  await assert.rejects(() => bg3, /aborted/);
  await assert.rejects(() => fg3, /程序服务已关闭/);
  await shut;
});
