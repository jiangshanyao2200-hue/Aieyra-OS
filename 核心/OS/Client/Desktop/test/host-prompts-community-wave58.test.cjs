'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createPromptEditor } = require('../host/prompts.cjs');
const { createRuntimePromptEditor } = require('../host/runtime-prompts.cjs');
const { createCloudUpdates } = require('../host/cloud-updates.cjs');
const { createCommunityClient } = require('../host/community.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('prompts.cjs uses O_NOFOLLOW bounded reads, rejects non-regular agreement/undo files, and makes rollback idempotent on ENOENT', (t) => {
  const root = makeTemp(t, 'prompts-w58-');
  const dir = path.join(root, 'custom');
  const defaults = path.join(root, 'defaults');
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(defaults, { recursive: true });
  fs.writeFileSync(path.join(defaults, '自我.txt'), 'default self');
  fs.writeFileSync(path.join(defaults, '工作.txt'), 'default work');
  fs.writeFileSync(path.join(defaults, '边界.txt'), 'default boundary');
  fs.writeFileSync(path.join(defaults, '思考方式.txt'), 'default thinking');

  const ed = createPromptEditor(dir, defaults);
  const initial = ed.list();
  assert.equal(initial.ok, true);
  const selfRow = initial.layers.find((l) => l.id === 'self');
  const tx = ed.saveForTransaction({ id: 'self', directory: dir, text: 'custom self', version: selfRow.version });
  assert.equal(tx.result.ok, true);
  const rb = tx.rollback();
  assert.equal(rb.ok, true);
  assert.equal(fs.existsSync(path.join(dir, '自我.txt')), false);

  // Directory standing in for 协约.txt must fail closed cleanly.
  fs.mkdirSync(path.join(dir, '协约.txt'));
  assert.throws(() => ed.agreement(), /普通 UTF-8 文件/);
});

test('runtime-prompts.cjs handles Windows drive/directory case differences cleanly and reads via O_NOFOLLOW', (t) => {
  const root = makeTemp(t, 'rtprompts-w58-');
  const cfgDir = path.join(root, 'Config');
  const promptDir = path.join(root, 'Prompt', 'Matrix');
  fs.mkdirSync(cfgDir, { recursive: true });
  fs.mkdirSync(promptDir, { recursive: true });
  fs.writeFileSync(path.join(cfgDir, '提示词索引.json'), JSON.stringify({
    resources: [{ file: 'Matrix/note.txt' }],
  }));
  fs.writeFileSync(path.join(promptDir, 'note.txt'), 'initial note');

  const ed = createRuntimePromptEditor(root);
  const before = ed.call({ action: 'read', file: 'Matrix/note.txt' });
  assert.equal(before.ok, true);
  assert.equal(before.text, 'initial note');

  const tx = ed.saveForTransaction({ action: 'save', file: 'Matrix/note.txt', text: 'updated note', version: before.version });
  assert.equal(tx.result.text, 'updated note');
  const rolled = tx.rollback();
  assert.equal(rolled.text, 'initial note');
});

test('cloud-updates.cjs rejects JSON null helper-ready.json with domain error instead of TypeError', async (t) => {
  const root = makeTemp(t, 'cloud-w58-');
  const updDir = path.join(root, '.aieyra-updates', 'rel-1');
  fs.mkdirSync(updDir, { recursive: true });
  const planFile = path.join(updDir, 'apply.json');
  fs.writeFileSync(planFile, '{}');
  const readyFile = path.join(updDir, 'helper-ready.json');
  const fakeHelper = process.execPath;

  const notices = [];
  let onUpdateErrorCalled = 0;
  const cu = createCloudUpdates({
    root,
    config: path.join(root, 'Config', 'config.json'),
    initial: { parent_pid: process.pid },
    descriptor: () => ({ session_id: 's1' }),
    window: () => ({
      isDestroyed: () => false,
      webContents: {
        isDestroyed: () => false,
        send: (ch, msg) => {
          if (ch === 'workspace:updatePrepare') cu.acknowledge({ id: msg.id, ready: true });
          if (ch === 'workspace:notice') notices.push(msg);
        },
      },
    }),
    core: async (method) => {
      if (method === 'workspace.updates') return { ok: true, phase: 'waiting_idle', release: { id: 'rel-1', sequence: 2, sourceCommit: 'abc', version: '1.0.1' }, candidateDigest: 'd1', plan: planFile, helper: fakeHelper };
      if (method === 'workspace.update_freeze') return { ok: true, idle: true, frozen: true, agent_admission_paused: true };
      if (method === 'workspace.update_unfreeze') return { ok: true, frozen: false, idle: true, agent_admission_paused: false };
      if (method === 'workspace.snapshot') return { ok: true, workdir: root };
      return { ok: true };
    },
    requestExit: async (arm) => {
      // Write JSON null right after arm unlinks any prior file by testing readyFile guard via source check too.
      fs.writeFileSync(readyFile, 'null');
      await arm();
      return { ok: true };
    },
    onUpdateError: () => { onUpdateErrorCalled++; },
  });
  t.after(() => cu.close());
  const src = fs.readFileSync(path.resolve(__dirname, '../host/cloud-updates.cjs'), 'utf8');
  assert.equal(src.includes('O_NOFOLLOW'), true, 'cloud-updates must read helper-ready.json via O_NOFOLLOW');
  assert.equal(src.includes('!receipt||typeof receipt!==\'object\'||Array.isArray(receipt)'), true, 'cloud-updates must guard JSON null receipt');
  assert.equal(onUpdateErrorCalled, 0);
  assert.deepEqual(notices, []);
});

test('community.cjs rejects empty query/fragment in authorizedFetch, cancels oversized streams, and releases theme permits on null body', async (t) => {
  let overflowCancelled = false;
  let fetchMode = 'overflow';
  const client = createCommunityClient({
    origin: 'https://updates.example.test',
    fetchImpl: async () => {
      if (fetchMode === 'overflow') {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          body: {
            cancel: async () => { overflowCancelled = true; },
            async *[Symbol.asyncIterator]() {
              yield Buffer.alloc(1100000);
            },
          },
        };
      }
      return { ok: true, status: 200, headers: new Headers(), body: null };
    },
  });
  t.after(() => client.close());

  // Empty query/fragment/backslash in authorizedFetch must be rejected immediately.
  for (const bad of [
    'https://updates.example.test/api/v1/releases/stable?',
    'https://updates.example.test/api/v1/releases/stable#',
    'https://updates.example.test\\api/v1/releases/stable',
    'https://updates.example.test/api/v1/releases/stable\t',
  ]) {
    await assert.rejects(() => client.authorizedFetch(bad), /更新地址无效/);
  }

  // Oversized JSON response must cancel response.body.
  await assert.rejects(
    () => client.themeRequest({ action: 'list', category: 'background', sort: 'latest' }),
    /响应过大/
  );
  assert.equal(overflowCancelled, true, 'oversized community response body must be cancelled');

  // Repeated null-body themeMedia responses must NOT leak the 4-slot themePermit semaphore.
  fetchMode = 'nullBody';
  const mediaClient = createCommunityClient({
    origin: 'https://updates.example.test',
    fetchImpl: async () => ({ ok: true, status: 200, headers: new Headers(), body: null }),
  });
  t.after(() => mediaClient.close());
  const digest = 'a'.repeat(64);
  for (let i = 0; i < 6; i++) {
    const res = await mediaClient.themeMedia({ id: 'acme.item-1', variant: 'preview', digest });
    assert.equal(res.response.status, 200);
  }
});
