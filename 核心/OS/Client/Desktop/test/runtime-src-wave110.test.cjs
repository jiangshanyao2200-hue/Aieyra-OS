'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const programRuntime = require('../../../Program/runtime/desktop.cjs');
const sessionModel = require('../src/session-model.cjs');
const { createRecovery } = require('../src/connection-recovery.cjs');
const sessions = require('../src/sessions.cjs');
const { createStore } = require('../src/catalog-store.cjs');
const cfg = require('../src/config.cjs');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Program/runtime/desktop.cjs filename rejects DEL, CONIN$/CONOUT$/COM0/LPT0, and space-before-dot reserved names', () => {
  for (const bad of [
    'app/index\x7f.html',
    'CONIN$.html',
    'dir/CONOUT$.js',
    'COM0.json',
    'LPT0.txt',
    'NUL .html',
    'aux .js',
  ]) {
    assert.throws(() => programRuntime.filename(bad), /程序文件路径无效/, `expected reject for ${JSON.stringify(bad)}`);
  }
  assert.equal(programRuntime.filename('app/index.html'), 'app/index.html');
});

test('Program/runtime/desktop.cjs allows public literal IPv6 HTTPS origin without DNS lookup while blocking private IPv6/rebind', async () => {
  let beforeRequestHandler = null;
  let lookupCalls = 0;
  const fakeWindow = {
    isDestroyed: () => false,
    on: () => {},
    show: () => {},
    destroy: () => {},
    loadURL: async () => {},
    webContents: {
      on: () => {},
      setWindowOpenHandler: () => {},
      session: {
        protocol: {
          isProtocolHandled: async () => false,
          handle: () => {},
        },
        setPermissionRequestHandler: () => {},
        setPermissionCheckHandler: () => {},
        on: () => {},
        removeListener: () => {},
        webRequest: {
          onBeforeRequest: (fn) => {
            beforeRequestHandler = fn;
          },
        },
      },
    },
  };
  const rt = programRuntime.createProgramRuntime({
    programWindow: () => fakeWindow,
    offscreen: true,
    lookup: async () => {
      lookupCalls++;
      return [{ address: '127.0.0.1', family: 4 }];
    },
  });
  await rt.open({
    id: 'official.ipv6demo',
    name: 'IPv6 Demo',
    digest: 'd1',
    mode: 'human',
    entry: 'index.html',
    files: { 'index.html': Buffer.from('<html></html>') },
    network: ['https://[2606:4700:4700::1111]', 'https://example.com'],
  });
  assert.equal(typeof beforeRequestHandler, 'function');

  const check = (url) => new Promise((resolve) => {
    beforeRequestHandler({ url }, (res) => resolve(res));
  });

  const allowedV6 = await check('https://[2606:4700:4700::1111]/v1/ping');
  assert.equal(allowedV6.cancel, false, 'public IPv6 literal origin must be permitted without DNS failure');
  assert.equal(lookupCalls, 0, 'literal IPv6 must not trigger DNS lookup');

  const blockedRebind = await check('https://example.com/data');
  assert.equal(blockedRebind.cancel, true, 'DNS rebinding to 127.0.0.1 must be cancelled');
  assert.equal(lookupCalls, 1);

  const blockedLoopbackV6 = await check('https://[::1]/secret');
  assert.equal(blockedLoopbackV6.cancel, true);

  rt.shutdown();
});

test('Program/runtime/desktop.cjs open rejects NT \\??\\ and raw .. traversal storage roots', async () => {
  const rt = programRuntime.createProgramRuntime({
    storageRoot: '\\??\\C:\\Windows\\Temp\\prog-store',
    offscreen: true,
  });
  await assert.rejects(
    () => rt.open({
      id: 'official.badroot',
      name: 'Bad Root',
      digest: 'd1',
      mode: 'human',
      entry: 'index.html',
      files: { 'index.html': Buffer.from('<html></html>') },
    }),
    /程序资料路径无效/
  );
  rt.shutdown();
});

test('session-model.cjs rejects NT \\??\\ paths, raw .. segments, and hardlinked selection files on read and select', () => {
  const dir = makeTempDir('aieyra-w110-smodel-');
  try {
    const cfgFile = path.join(dir, 'settings.json');
    assert.throws(() => sessionModel.filename('\\??\\C:\\settings.json', 'sess1'), /配置路径无效/);
    assert.throws(() => sessionModel.filename(dir + path.sep + '..' + path.sep + 'settings.json', 'sess1'), /配置路径无效/);

    const target = sessionModel.filename(cfgFile, 'sess-hardlink');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify({ schema_version: 1, profile_id: 'p1' }), 'utf8');
    const alias = path.join(dir, 'hardlink-alias.json');
    fs.linkSync(target, alias);
    assert.throws(() => sessionModel.read(cfgFile, 'sess-hardlink'), /会话模型选择文件损坏/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('connection-recovery.cjs rejects restoring into an explicitly disabled connection and rejects hardlinked checkpoint files', () => {
  const dir = makeTempDir('aieyra-w110-crecov-');
  try {
    const cfgFile = path.join(dir, 'settings.json');
    const saved = cfg.save(cfgFile, {
      provider_connections: [
        {
          id: 'conn-1',
          name: 'Primary',
          base_url: 'https://api.example.com/v1',
          api_key: 'sk-live-secret-1234',
          api_key_history: [],
          enabled: true,
        },
      ],
      api_profiles: [
        {
          id: 'prof-1',
          connection_id: 'conn-1',
          base_url: 'https://api.example.com/v1',
          model: 'gpt-5',
          api_protocol: 'openai_responses',
          enabled: true,
        },
      ],
    });
    const rec = createRecovery(cfgFile, (next, exp) => cfg.save(cfgFile, next, exp));
    rec.checkpoint(saved.settings, saved.settings.api_profiles[0], 'sk-live-secret-1234');

    const loaded = cfg.load(cfgFile);
    const disabledState = {
      ...loaded.settings,
      provider_connections: loaded.settings.provider_connections.map((c) => ({ ...c, enabled: false })),
    };
    const res = rec.restore(disabledState, loaded.version);
    assert.equal(res.ok, false);
    assert.match(res.errors[0], /已禁用/);

    // Hardlinked checkpoint file must fail closed on status() and checkpoint()
    const cpFile = cfgFile + '.connection-recovery.json';
    const hardlink = path.join(dir, 'cp-hardlink.json');
    fs.linkSync(cpFile, hardlink);
    assert.throws(() => rec.status(), /连接恢复记录无效/);
    assert.throws(() => rec.checkpoint(saved.settings, saved.settings.api_profiles[0], 'sk-live-secret-1234'), /连接恢复记录无效/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sessions.cjs rejects hardlinked session JSONL files and treats hardlinked lock files as active/unsafe', async () => {
  const dir = makeTempDir('aieyra-w110-sess-');
  try {
    const cfgFile = path.join(dir, 'settings.json');
    const id = crypto.randomBytes(16).toString('hex');
    const file = sessions.fileFor(cfgFile, id);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ kind: 'message', value: { role: 'user', content: 'hello' } }) + '\n', 'utf8');

    // Hardlinked .lock file must mark session active so restore() refuses it
    const lockFile = file.replace(/\.jsonl$/, '.lock');
    fs.writeFileSync(lockFile, '1234', 'utf8');
    const lockAlias = path.join(dir, 'lock-alias');
    fs.linkSync(lockFile, lockAlias);
    const desc = await sessions.describe(file);
    assert.equal(desc.active, true, 'hardlinked .lock must be treated as active/unsafe');
    await assert.rejects(() => sessions.restore(cfgFile, id), /正在其他窗口使用/);
    fs.unlinkSync(lockAlias);
    fs.unlinkSync(lockFile);

    // Hardlinked .jsonl file must be rejected by describe()
    const dataAlias = path.join(dir, 'data-alias.jsonl');
    fs.linkSync(file, dataAlias);
    await assert.rejects(() => sessions.describe(file), /会话文件无效/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('catalog-store.cjs put rejects hardlinked target files using bigint stat and empty ids', () => {
  const dir = makeTempDir('aieyra-w110-cat-');
  try {
    const cfgFile = path.join(dir, 'settings.json');
    const store = createStore(cfgFile);
    assert.throws(() => store.put('', { models: [] }), /模型目录标识无效/);
    store.put('conn-1', { models: ['m1'] });
    assert.deepEqual(store.get('conn-1'), { models: ['m1'] });

    const pathsMod = require('../src/paths.cjs');
    const cacheDir = pathsMod.profile(cfgFile).unified
      ? path.join(path.dirname(cfgFile), 'catalog-cache')
      : path.join(pathsMod.dataDir(cfgFile), path.basename(cfgFile) + '.catalog-cache');
    const hashFile = path.join(cacheDir, crypto.createHash('sha256').update('conn-1').digest('hex') + '.json');
    const alias = path.join(dir, 'cat-hardlink.json');
    fs.linkSync(hashFile, alias);
    assert.equal(store.get('conn-1'), null);
    assert.throws(() => store.put('conn-1', { models: ['m2'] }), /模型目录缓存目标无效/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
