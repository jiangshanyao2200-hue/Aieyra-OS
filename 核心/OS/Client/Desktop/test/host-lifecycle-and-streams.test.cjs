'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { createResources } = require('../host/resources.cjs');
const { createCommunityClient } = require('../host/community.cjs');

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

test('resources acquire cancels response body on HTTP error and cleans up .part on rename failure', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-res-test-'));
  try {
    const payload = Buffer.from('{"schema":"aieyra-bundle/1","kind":"prompt","text":"hello"}');
    const manifest = {
      schema: 'aieyra-resource/1',
      id: 'demo.prompt',
      version: '1.0.0',
      kind: 'prompt',
      permissions: [],
      artifact: {
        name: 'demo.aieyra',
        size: payload.length,
        sha256: sha256(payload),
      },
    };

    // 1) Non-OK HTTP status must cancel response.body
    let cancelCalls = 0;
    const resourcesFailHttp = createResources({
      directory: path.join(dir, 'case1'),
      client: {
        call: async () => ({ item: { manifest } }),
        centerDownload: async () => ({
          response: {
            ok: false,
            status: 503,
            body: { cancel: async () => { cancelCalls++; } },
          },
          assertCurrent: () => {},
        }),
      },
    });
    await assert.rejects(
      () => resourcesFailHttp.call({ action: 'center_acquire', id: 'demo.prompt' }),
      /资源下载失败（503）/,
    );
    assert.equal(cancelCalls, 1, 'HTTP error response.body must be cancelled');

    // 2) Rename failure must unlink .part file without leaving orphans
    const case2Dir = path.join(dir, 'case2');
    const origRenameSync = fs.renameSync;
    const resourcesRenameFail = createResources({
      directory: case2Dir,
      client: {
        call: async () => ({ item: { manifest } }),
        centerDownload: async () => ({
          response: {
            ok: true,
            status: 200,
            body: (async function* () { yield payload; })(),
          },
          assertCurrent: () => {},
        }),
      },
    });
    fs.renameSync = () => {
      const err = new Error('simulated EBUSY');
      err.code = 'EBUSY';
      throw err;
    };
    try {
      await assert.rejects(
        () => resourcesRenameFail.call({ action: 'center_acquire', id: 'demo.prompt' }),
        /simulated EBUSY/,
      );
    } finally {
      fs.renameSync = origRenameSync;
    }
    const downloadsDir = path.join(case2Dir, 'downloads');
    const leftover = fs.existsSync(downloadsDir) ? fs.readdirSync(downloadsDir) : [];
    assert.deepEqual(leftover, [], 'failed renameSync must not leave .part files behind');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('community themeMedia cancels response body when aborted mid-flight and call() forwards AbortSignal', async () => {
  // 1) themeMedia mid-flight abort after fetch resolves -> body.cancel() must run
  let cancelCount = 0;
  let resolveFetch;
  const controller = new AbortController();
  const client1 = createCommunityClient({
    origin: 'https://cloud.aieyra.test',
    fetchImpl: async () => new Promise((res) => { resolveFetch = res; }),
  });
  const pending = client1.themeMedia({
    id: 'u1.theme_abc123',
    variant: 'preview',
    digest: 'a'.repeat(64),
    signal: controller.signal,
  });
  // Wait a tick for fetchImpl to be invoked
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(typeof resolveFetch, 'function');
  resolveFetch({
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'image/png' }),
    body: {
      cancel: async () => { cancelCount++; },
      getReader: () => ({ read: async () => ({ done: true }), cancel: async () => { cancelCount++; } }),
    },
  });
  controller.abort();
  await assert.rejects(() => pending, (err) => err?.code === 'cloud_cancelled');
  assert.equal(cancelCount, 1, 'aborted themeMedia response.body must be cancelled');
  client1.close();

  // 2) client.call(p, signal) must forward caller AbortSignal to fetchImpl
  let seenSignal = null;
  const callCtrl = new AbortController();
  const makeJsonResp = (obj) => {
    const buf = Buffer.from(JSON.stringify(obj));
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      body: (async function* () { yield buf; })(),
    };
  };
  const accountOrigin = require('../../../Contracts/official-services.json').account;
  const client3 = createCommunityClient({
    origin: 'https://cloud.aieyra.test',
    fetchImpl: async (url, init) => {
      if (url.endsWith('/api/v1/auth/start')) {
        return makeJsonResp({
          flow: 'flow-1',
          authorizationUrl: accountOrigin + '/aieyra/os/authorize?flow=flow-1',
        });
      }
      if (url.endsWith('/api/v1/auth/exchange')) {
        return makeJsonResp({
          accessToken: 'A'.repeat(43),
          expiresAt: Date.now() + 600_000,
          user: { id: 'u1' },
        });
      }
      seenSignal = init.signal;
      return makeJsonResp({ items: [] });
    },
  });
  await client3.connect(
    { id: 'u1' },
    {
      fetch: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ callbackUrl: 'https://cloud.aieyra.test/auth/desktop-callback?state=flow-1&code=ok-code' }),
      }),
    },
  );
  await client3.call({ action: 'list' }, callCtrl.signal);
  assert.ok(seenSignal, 'fetchImpl must receive an AbortSignal');
  assert.equal(seenSignal.aborted, false);
  callCtrl.abort();
  assert.equal(seenSignal.aborted, true, 'aborting caller signal must abort forwarded fetch signal');
  client3.close();
});

test('browser.cjs close() and workSurface clearWork() do not throw when main win is already destroyed', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-browser-close-'));
  const config = path.join(dir, 'config.json');
  fs.writeFileSync(config, JSON.stringify({ language: 'zh-CN' }));

  const Module = require('node:module');
  const origLoad = Module._load;
  let themeStopped = 0;
  let runtimeClosed = 0;
  let winDestroyed = false;

  const ownerContents = new EventEmitter();
  ownerContents.isDestroyed = () => winDestroyed;
  ownerContents.getZoomFactor = () => 1;
  const contentView = {
    children: [],
    addChildView(c) { this.children.push(c); },
    removeChildView(c) { this.children = this.children.filter((x) => x !== c); },
  };
  const win = Object.assign(new EventEmitter(), {
    isDestroyed: () => winDestroyed,
    isVisible: () => !winDestroyed,
    isMinimized: () => false,
    getContentSize: () => [1280, 800],
    getBounds: () => ({ x: 0, y: 0, width: 1280, height: 800 }),
    webContents: ownerContents,
    get contentView() {
      if (winDestroyed) throw new Error('Object has been destroyed');
      return contentView;
    },
  });

  const fakeElectron = {
    View: class {
      setBackgroundColor() {}
      setBounds() {}
      setVisible() {}
      getVisible() { return false; }
      addChildView() {}
    },
    WebContentsView: class {
      constructor() {
        this.webContents = Object.assign(new EventEmitter(), {
          loadFile: async () => {},
          isDestroyed: () => false,
          close() {},
        });
      }
      setBackgroundColor() {}
      setBounds() {}
    },
    BrowserWindow: class {},
    screen: {},
  };

  let mountedGroup = null;
  Module._load = function (request, parent, isMain) {
    const fromBrowser = parent?.filename && parent.filename.endsWith('browser.cjs');
    if (request === 'electron') return fakeElectron;
    if (fromBrowser && request === './window-theme.cjs') {
      return {
        createWindowTheme: () => ({
          read: () => ({ settings: {} }),
          watch: () => () => { themeStopped++; },
        }),
      };
    }
    if (fromBrowser && request === './profile.cjs') {
      return { createProfileStore: () => ({ read: () => ({}) }) };
    }
    if (fromBrowser && request === '../src/paths.cjs') {
      return { privatePath: () => path.join(dir, 'browser') };
    }
    if (fromBrowser && request === '../src/browser-runtime.cjs') {
      return {
        createBrowserRuntime: ({ mount }) => {
          mountedGroup = mount({ owner: 'program/browser', profile: 'default', fp: { width: 800, height: 600 } });
          mountedGroup.id = 'grp-1';
          return {
            status: () => ({ groups: [{ id: 'grp-1', owner: 'program/browser', active_tab_id: 'tab-1', detached: false }], count: 1 }),
            close: () => { runtimeClosed++; },
            execute: async () => ({ ok: true }),
          };
        },
      };
    }
    return origLoad.apply(this, arguments);
  };

  try {
    const browserPath = require.resolve('../host/browser.cjs');
    delete require.cache[browserPath];
    const { createEmbeddedBrowser } = require(browserPath);
    const browser = createEmbeddedBrowser({ win, config });
    // Trigger runtime creation via status/openArtifact/execute -> call status first, then mount via execute.
    const source = Object.assign(new EventEmitter(), {
      isDestroyed: () => false,
      isVisible: () => true,
      isMinimized: () => false,
      getContentSize: () => [1000, 700],
      webContents: { getZoomFactor: () => 1 },
      contentView: { addChildView() {}, removeChildView() {} },
    });
    // Ensure runtime is mounted so `groups` has a live group
    return browser.execute('program/browser', { action: 'status' }).then(() => {
      browser.workSurface({ visible: true, tab_id: 'tab-1', bounds: { x: 10, y: 10, width: 600, height: 400 } }, source, false);
      assert.equal(ownerContents.listenerCount('did-start-navigation'), 1);

      // Destroy main window while workSurface is active, then emit source 'closed' AND call browser.close()
      winDestroyed = true;
      assert.doesNotThrow(() => source.emit('closed'));
      assert.doesNotThrow(() => browser.close());
      assert.equal(themeStopped, 1, 'stopTheme must still run when main window is already destroyed');
      assert.equal(runtimeClosed, 1, 'runtime.close() must still run when main window is already destroyed');
    });
  } finally {
    Module._load = origLoad;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('cloud-updates ready tolerates malformed AIEYRA_UPDATE_HEALTH URL without crashing', () => {
  const { createCloudUpdates } = require('../host/cloud-updates.cjs');
  const prev = process.env.AIEYRA_UPDATE_HEALTH;
  process.env.AIEYRA_UPDATE_HEALTH = ':::not-a-valid-url:::';
  try {
    const updater = createCloudUpdates({
      requestExit: async () => ({ ok: true }),
      window: () => null,
      root: os.tmpdir(),
      config: path.join(os.tmpdir(), 'config.json'),
      initial: { parent_pid: process.pid },
      descriptor: () => ({ session_id: 's1' }),
      core: async () => ({ ok: true }),
    });
    const res = updater.ready({ bootstrapEnabled: false });
    assert.deepEqual(res, { ok: true });
    assert.equal(process.env.AIEYRA_UPDATE_HEALTH, undefined, 'health env var must still be cleared');
    updater.close();
  } finally {
    if (prev !== undefined) process.env.AIEYRA_UPDATE_HEALTH = prev;
    else delete process.env.AIEYRA_UPDATE_HEALTH;
  }
});

test('json-storage inspectJson opens with O_NOFOLLOW and rejects symlinks cleanly', () => {
  const { inspectJson } = require('../host/json-storage.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-json-nofollow-'));
  try {
    const target = path.join(dir, 'target.json');
    const link = path.join(dir, 'link.json');
    fs.writeFileSync(target, JSON.stringify({ ok: true }));
    let symlinkCreated = false;
    try {
      fs.symlinkSync(target, link);
      symlinkCreated = true;
    } catch {
      // Unprivileged Windows without Developer Mode may disallow symlink creation.
    }
    const valid = inspectJson(target);
    assert.equal(valid.status, 'valid');
    assert.deepEqual(valid.value, { ok: true });
    if (symlinkCreated) {
      const rejected = inspectJson(link);
      assert.equal(rejected.status, 'invalid');
      assert.equal(rejected.error.code, 'JSON_STORAGE_SYMLINK_REJECTED');
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('bridge validateDescriptor rejects malformed URL cleanly and requestCore fails fast on truncated HTTP response drop', async () => {
  const http = require('node:http');
  const { validateDescriptor, requestCore } = require('../host/bridge.cjs');
  assert.throws(() => validateDescriptor({ url: 'not-a-url', token: 'a'.repeat(64) }), /无效的核心连接/);

  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': '500' });
    res.write('{"ok":true,"data":{"partial":');
    // Abruptly destroy underlying socket mid-response to simulate Core crash/restart.
    setTimeout(() => req.socket.destroy(), 15);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const descriptor = {
      url: `http://127.0.0.1:${port}/v1/rpc`,
      token: 'a'.repeat(64),
      capabilities: ['workspace.conversation'],
    };
    const started = Date.now();
    await assert.rejects(
      requestCore(descriptor, 'workspace.conversation', { action: 'send', id: 'c1' }),
      err => err.send_delivery === 'unknown'
    );
    assert.ok(Date.now() - started < 5000, 'truncated mid-response drop must fail fast instead of hanging until timeout');
  } finally {
    server.close();
  }
});
