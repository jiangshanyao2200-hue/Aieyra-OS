'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const cfg = require('../src/config.cjs');
const spec = require('../src/spec.cjs');
const {createSelfSettings} = require('../src/self-settings.cjs');
const {createSera} = require('../src/sera.cjs');
const {installationKeys} = require('../host/growth-device.cjs');
const {createObservationHub} = require('../host/observation.cjs');
const {createIrisWorkbench} = require('../host/iris-workbench.cjs');
const {createPromptEditor} = require('../host/prompts.cjs');
const {createRuntimePromptEditor} = require('../host/runtime-prompts.cjs');

function makeTmp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
}

function trySymlink(target, linkPath, type) {
  try {
    fs.symlinkSync(target, linkPath, type);
    return true;
  } catch (err) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(err?.code)) return false;
    throw err;
  }
}

test('Wave 89 sera.cjs: hides and blocks config history/restore touching forbidden keys (matrix_profile)', async t => {
  const dir = makeTmp(t, 'w89-sera-');
  const file = path.join(dir, 'config.json');
  const base = spec.defaults();
  fs.writeFileSync(file, JSON.stringify({...base, matrix_profile: 'prof-initial', language: 'zh-CN'}, null, 2));

  const save = (next, expected) => cfg.save(file, next, expected);
  const redact = s => s;
  const self = createSelfSettings({file, save, redact});
  const sera = createSera({file, save, redact});

  // Privileged settings actor modifies forbidden config key matrix_profile
  const v0 = (await self.call('inspect', {scope: 'config'})).version;
  const appliedForbidden = await self.call('apply', {
    scope: 'config',
    expected_version: v0,
    patch: {matrix_profile: 'prof-changed'},
  });
  assert.equal(appliedForbidden.ok, true);
  assert.ok(appliedForbidden.recovery_id);

  // Permitted config change by Sera (e.g. language)
  const v1 = appliedForbidden.version;
  const appliedAllowed = await sera({
    action: 'apply',
    scope: 'config',
    expected_version: v1,
    patch: {language: 'en-US'},
  });
  assert.equal(appliedAllowed.ok, true);
  assert.ok(appliedAllowed.recovery_id);

  // Sera history MUST hide the matrix_profile revision while showing the language revision
  const hist = await sera({action: 'history', scope: 'config'});
  assert.equal(hist.ok, true);
  assert.ok(!hist.items.some(item => item.id === appliedForbidden.recovery_id), 'forbidden config revision must be hidden from Sera history');
  assert.ok(hist.items.some(item => item.id === appliedAllowed.recovery_id), 'permitted config revision must appear in Sera history');

  // Sera restore targeting the forbidden recovery_id MUST be rejected without mutating matrix_profile
  const blockedRestore = await sera({
    action: 'restore',
    scope: 'config',
    expected_version: appliedAllowed.version,
    recovery_id: appliedForbidden.recovery_id,
  });
  assert.equal(blockedRestore.ok, false);
  assert.match(blockedRestore.error, /专用区域/);
  assert.equal(cfg.load(file).settings.matrix_profile, 'prof-changed');

  // Positive counterexample: Sera restore targeting the permitted language revision succeeds
  const allowedRestore = await sera({
    action: 'restore',
    scope: 'config',
    expected_version: appliedAllowed.version,
    recovery_id: appliedAllowed.recovery_id,
  });
  assert.equal(allowedRestore.ok, true);
  assert.equal(cfg.load(file).settings.language, 'zh-CN');
});

test('Wave 89 growth-device: blocks symlinked growth-identity dir and never overwrites existing key on linkSync EPERM', t => {
  const dir = makeTmp(t, 'w89-growth-');
  const outside = path.join(dir, 'outside');
  fs.mkdirSync(outside);
  const root1 = path.join(dir, 'root1');
  fs.mkdirSync(root1);

  const fakeSafeStorage = {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'dpapi',
    encryptString: s => Buffer.from(s, 'utf8'),
    decryptString: b => b.toString('utf8'),
  };

  // Symlinked growth-identity directory must be refused
  const linkDir = path.join(root1, 'growth-identity');
  if (trySymlink(outside, linkDir, process.platform === 'win32' ? 'junction' : 'dir')) {
    const getKey = installationKeys(root1, fakeSafeStorage);
    assert.throws(() => getKey('acc-1'));
  }

  // Positive + EPERM fallback test: existing key bytes must never be clobbered when linkSync throws EPERM
  const root2 = path.join(dir, 'root2');
  fs.mkdirSync(root2);
  const getKey2 = installationKeys(root2, fakeSafeStorage);
  const first = getKey2('acc-2');
  const firstPem = first.publicKey.export({type: 'spki', format: 'pem'});

  const origLink = fs.linkSync;
  fs.linkSync = () => { throw Object.assign(Error('not permitted'), {code: 'EPERM'}); };
  try {
    // New account works via wx fallback
    const third = getKey2('acc-3');
    assert.equal(third.privateKey.asymmetricKeyType, 'ed25519');
    // Existing account keeps exact same key
    const again = getKey2('acc-2');
    assert.equal(again.publicKey.export({type: 'spki', format: 'pem'}), firstPem);
  } finally {
    fs.linkSync = origLink;
  }
});

test('Wave 89 observation.cjs: broken subscriber notify error never aborts sibling delivery or emits unhandledRejection', async t => {
  const rejections = [];
  const onRej = err => rejections.push(err);
  process.on('unhandledRejection', onRej);
  t.after(() => process.removeListener('unhandledRejection', onRej));

  const hub = createObservationHub({
    interval: 10000,
    createPresentation: () => ({
      ingest() {},
      tick() {},
      liveActivities: () => [],
      terminal: () => [],
      current: () => null,
      plan: () => null,
      planFeedback: () => null,
    }),
    read: async ({task_id}) => ({
      ok: true,
      version: 1,
      core_epoch: 'ep-1',
      session_id: task_id,
      revision: 2,
      roles: [{id: 'ag-1', role: 'matrix', generation: 1, state: 'running'}],
      live: {},
    }),
  });
  t.after(() => hub.close());

  const binding = {task_id: 'task-1', agent_id: 'ag-1', core_epoch: 'ep-1', role: 'matrix', generation: 1};
  const received = [];
  hub.subscribe('broken', binding, () => { throw Error('destroyed webContents'); });
  hub.subscribe('healthy', binding, frame => received.push(frame));

  // Triggering visible on broken subscriber must NOT throw synchronously or reject unhandled
  assert.doesNotThrow(() => hub.visible('broken', true));
  hub.visible('healthy', true);
  await new Promise(r => setTimeout(r, 30));

  assert.equal(rejections.length, 0, 'zero unhandledRejections must occur');
  assert.ok(received.some(f => f.status === 'ready'), 'healthy sibling subscriber must still receive ready frame');
});

test('Wave 89 iris-workbench: concurrent catalog() with different keys does not falsely fail and draw() times out cleanly', async t => {
  let conns = [];
  const controllers = new Set();
  let releaseFirst;
  const gate = new Promise(r => { releaseFirst = r; });
  let firstStarted = false;

  const wb = createIrisWorkbench({
    identity: () => ({id: '11', epoch: 1, version: 1, tokens: [{id: '10', usable: true, managed: false}]}),
    connections: () => conns,
    controllers,
    drawTimeoutMs: 40,
    request: async route => {
      if (route === '/api/user/workbench-models') {
        if (!firstStarted) {
          firstStarted = true;
          await gate;
        }
        return {success: true, data: {'IMAGE图片': [{kind: 'image', name: 'gpt-image-2.6', multiplier: 1}]}};
      }
      return {data: []};
    },
    accountSession: {
      // Never-resolving fetch to verify draw timeout bounds execution and cleans up controllers
      fetch: (_url, {signal}) => new Promise((_res, rej) => {
        signal.addEventListener('abort', () => rej(Object.assign(Error('aborted'), {name: 'AbortError'})), {once: true});
      }),
    },
  });

  const p1 = wb.handle('proj-iris', {action: 'catalog', refresh: true}, new AbortController().signal);
  // Mutate connections while p1 is in-flight and start a second catalog()
  conns = [{id: 'user-aieyra-10', token_id: '10', account_id: '11', api_key: 'sk-1234567890123456', base_url: 'https://token.aieyra.cn/v1', key_name: 'K10'}];
  const p2 = wb.handle('proj-iris', {action: 'catalog', refresh: true}, new AbortController().signal);
  releaseFirst();
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok, true, 'concurrent catalog with changed connections must not falsely throw 账号已切换');
  assert.equal(r2.ok, true);

  // Draw request on stalled upstream must time out cleanly to {unknown: true} and release controller
  const offer = r2.models.find(m => m.ref);
  assert.ok(offer);
  const drawRes = await wb.handle('proj-iris', {action: 'draw', model: offer.model, ref: offer.ref, payload: {prompt: 'test'}}, new AbortController().signal);
  assert.deepEqual(drawRes, {unknown: true});
  assert.equal(controllers.size, 0, 'timed-out draw controller must be cleaned up');
});

test('Wave 89 prompts.cjs & runtime-prompts.cjs: atomic backup works cleanly and preserves exact content', t => {
  const dir = makeTmp(t, 'w89-prompts-');
  const userDir = path.join(dir, 'user-prompts');
  const defDir = path.join(dir, 'default-prompts');
  fs.mkdirSync(userDir, {recursive: true});
  fs.mkdirSync(defDir, {recursive: true});
  fs.writeFileSync(path.join(defDir, '自我.txt'), '默认自我');

  const editor = createPromptEditor(userDir, defDir);
  const selfBefore = editor.list().layers.find(l => l.id === 'self');
  assert.equal(selfBefore.text, '默认自我');
  const saved1 = editor.save({id: 'self', directory: userDir, version: selfBefore.version, text: 'original self prompt'});
  const selfFile = path.join(userDir, '自我.txt');
  assert.ok(fs.existsSync(selfFile));
  const saved2 = editor.save({id: 'self', directory: userDir, version: saved1.layer.version, text: 'updated self prompt'});
  assert.equal(saved2.layer.text, 'updated self prompt');
  const backupFile = selfFile + '.backup.' + saved1.layer.version;
  assert.equal(fs.readFileSync(backupFile, 'utf8'), 'original self prompt');

  // Verify truncated existing backup still fails closed instead of silently overwriting
  const saved3Ver = saved2.layer.version;
  const badBackup = selfFile + '.backup.' + saved3Ver;
  fs.writeFileSync(badBackup, 'corrupt-truncated');
  assert.throws(() => editor.save({id: 'self', directory: userDir, version: saved3Ver, text: 'should fail'}), /备份校验失败/);

  // Verify runtime-prompts.cjs atomic backup + save
  const rtRoot = path.join(dir, 'rt-root');
  const rtCfgDir = path.join(rtRoot, 'Config');
  const rtDir = path.join(rtRoot, 'Prompt', 'Matrix', '运行协定');
  fs.mkdirSync(rtCfgDir, {recursive: true});
  fs.mkdirSync(rtDir, {recursive: true});
  const rtFile = path.join(rtDir, 'sample.txt');
  fs.writeFileSync(rtFile, 'runtime v1');
  fs.writeFileSync(path.join(rtCfgDir, '提示词索引.json'), JSON.stringify({
    resources: [{key: 'sample', file: 'Matrix/运行协定/sample.txt', source: 'test'}],
  }));
  const rtEditor = createRuntimePromptEditor(rtRoot);
  const rtList = rtEditor.call({action: 'list'});
  assert.ok(rtList.files.length >= 1);
  const targetRel = rtList.files[0].file;
  const rtBefore = rtEditor.call({action: 'read', file: targetRel});
  const rtAfter = rtEditor.call({action: 'save', file: targetRel, version: rtBefore.version, text: 'runtime v2'});
  assert.equal(rtAfter.text, 'runtime v2');
  const rtBackup = rtAfter.path + '.backup.' + rtBefore.content_version;
  assert.equal(fs.readFileSync(rtBackup, 'utf8'), 'runtime v1');
});
