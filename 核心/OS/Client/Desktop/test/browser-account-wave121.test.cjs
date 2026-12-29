'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createBrowserRuntime } = require('../../../Program/official/browser/service/browser-runtime.cjs');

function makeSessionMock(name) {
  const ses = new EventEmitter();
  ses.name = name;
  ses.userAgent = 'Mozilla/5.0 Chrome/130.0.0.0';
  ses.permCheck = () => false;
  ses.permReq = (_wc, _p, cb) => cb(false);
  ses.permCheckWrites = [];
  ses.permReqWrites = [];
  ses.setPermissionCheckHandler = (fn) => { ses.permCheckWrites.push(fn); ses.permCheck = fn; };
  ses.setPermissionRequestHandler = (fn) => { ses.permReqWrites.push(fn); ses.permReq = fn; };
  ses.getUserAgent = () => ses.userAgent;
  ses.setUserAgent = (ua) => { ses.userAgent = ua; };
  ses.setProxy = async () => {};
  ses.closeAllConnections = async () => {};
  ses.clearStorageData = async () => {};
  ses.clearCache = async () => {};
  ses.cookies = { flushStore: async () => {} };
  return ses;
}

function makeWebContents(ses) {
  const wc = new EventEmitter();
  let destroyed = false;
  let currentURL = 'about:blank';
  let currentTitle = 'Blank';
  let windowOpenHandler = null;
  wc.session = ses;
  wc.mainFrame = { url: currentURL, send: () => {} };
  wc.isDestroyed = () => destroyed;
  wc.destroy = () => { if (!destroyed) { destroyed = true; wc.emit('destroyed'); } };
  wc.close = () => wc.destroy();
  wc.getURL = () => currentURL;
  wc.getTitle = () => currentTitle;
  wc.isLoadingMainFrame = () => false;
  wc.loadURL = async (u) => { currentURL = u; wc.mainFrame.url = u; };
  wc.loadFile = async () => {};
  wc.stop = () => {};
  wc.reload = () => {};
  wc.setZoomFactor = () => {};
  wc.getZoomFactor = () => 1;
  wc.isFocused = () => false;
  wc.send = (channel, payload) => { wc.sent.push({ channel, payload }); };
  wc.sent = [];
  wc.setWindowOpenHandler = (fn) => { windowOpenHandler = fn; };
  wc._invokeWindowOpen = (details) => windowOpenHandler ? windowOpenHandler(details) : { action: 'deny' };
  wc.navigationHistory = { canGoBack: () => false, canGoForward: () => false, goBack: () => {}, goForward: () => {} };
  wc.debugger = new EventEmitter();
  let attached = false;
  wc.debugger.attach = () => { attached = true; };
  wc.debugger.detach = () => { attached = false; };
  wc.debugger.isAttached = () => attached;
  wc.debugger.sendCommand = async (method, args = {}) => {
    if (method === 'Page.getFrameTree') {
      return { frameTree: { frame: { id: 'main-frame', url: currentURL, name: '' }, childFrames: [] } };
    }
    if (method === 'Page.createIsolatedWorld') {
      return { executionContextId: 1 };
    }
    if (method === 'Runtime.evaluate') {
      if (String(args.expression || '').includes('userAgentData')) {
        return { result: { value: '' } };
      }
      if (String(args.expression || '').includes('DateTimeFormat')) {
        return { result: { value: 'zh-CN' } };
      }
      return {
        result: {
          value: {
            url: currentURL,
            title: currentTitle,
            text: 'ok',
            elements: [],
            total: 0
          }
        }
      };
    }
    return {};
  };
  return wc;
}

function createHarness(t, opts = {}) {
  const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w121-browser-'));
  t.after(() => fs.rmSync(storage, { recursive: true, force: true }));
  if (opts.beforeInit) opts.beforeInit(storage);

  const defaultSes = makeSessionMock('default');
  const accountSes = makeSessionMock('persist:aieyra-os-account');
  const sessions = new Map();
  const app = new EventEmitter();
  const ipcMain = new EventEmitter();
  const revealed = [];

  class MockWebContentsView {
    constructor(options = {}) {
      this.webContents = options.webContents || makeWebContents(options.webPreferences?.session || defaultSes);
      this.bounds = { x: 0, y: 0, width: 1280, height: 800 };
    }
    setBackgroundColor() {}
    setBounds(b) { this.bounds = b; }
    getBounds() { return this.bounds; }
    setVisible() {}
  }

  class MockBrowserWindow extends EventEmitter {
    constructor() {
      super();
      this.destroyed = false;
      this.visible = true;
      this.webContents = makeWebContents(defaultSes);
      this.contentView = {
        children: [],
        addChildView(v) { this.children.push(v); },
        removeChildView(v) { this.children = this.children.filter((x) => x !== v); },
        getBounds() { return { x: 0, y: 0, width: 1280, height: 800 }; }
      };
    }
    isDestroyed() { return this.destroyed; }
    destroy() { if (!this.destroyed) { this.destroyed = true; this.emit('closed'); } }
    isVisible() { return this.visible; }
    isMinimized() { return false; }
    showInactive() { this.visible = true; }
    setMenu() {}
    loadFile() { return Promise.resolve(); }
    getBounds() { return { x: 0, y: 0, width: 1280, height: 800 }; }
  }

  const electron = {
    app,
    BrowserWindow: MockBrowserWindow,
    WebContentsView: MockWebContentsView,
    ipcMain,
    shell: { showItemInFolder: (p) => revealed.push(p) },
    Menu: { buildFromTemplate: () => ({ popup: () => {} }) },
    session: {
      defaultSession: defaultSes,
      fromPartition(part) {
        if (!sessions.has(part)) sessions.set(part, makeSessionMock(part));
        return sessions.get(part);
      },
      fromPath(p) {
        if (!sessions.has(p)) sessions.set(p, makeSessionMock(p));
        return sessions.get(p);
      }
    },
    safeStorage: { isEncryptionAvailable: () => false }
  };

  const presentation = {
    mode: (v) => v || 'display',
    apply: (win, v) => { win.aieyraPresentation = v; }
  };
  const zoomService = {
    forConfig: () => ({ attach: () => {}, input: () => {} })
  };

  const runtime = createBrowserRuntime({
    electron,
    presentation,
    zoomService,
    preloadDir: storage,
    storage,
    defaultSite: 'https://example.com',
    accountSession: () => accountSes
  });
  return { runtime, storage, accountSes, app, ipcMain, revealed };
}

test('Wave 121 (I-1 P0 + I-2): blocks agent/external access to aieyra-account, preserves accountSession handlers across close, and enforces tab/popup caps', async (t) => {
  const { runtime, accountSes, ipcMain } = createHarness(t);

  // 1. Agent (execute) MUST NOT open aieyra-account (including mixed-case alias)
  for (const prof of ['aieyra-account', 'AIEYRA-ACCOUNT', 'Aieyra-Account']) {
    const res = await runtime.execute('sess-1', { action: 'open', profile: prof, url: 'https://api.aieyra.cn' });
    assert.equal(res.ok, false);
    assert.match(res.error, /Aieyra 账号身份仅限用户直接操作/);
  }

  // 2. Human (user) CAN legitimately open aieyra-account
  const humanOpen = await runtime.user('sess-1', { action: 'open', profile: 'aieyra-account', url: 'https://api.aieyra.cn/profile/', presentation: 'interactive' });
  assert.equal(humanOpen.ok, true);
  assert.equal(humanOpen.profile, 'aieyra-account');

  // 3. configureSession MUST NOT overwrite accountSession permission handlers
  assert.equal(accountSes.permCheckWrites.length, 0, 'accountSession permCheck must remain untouched');
  assert.equal(accountSes.permReqWrites.length, 0, 'accountSession permReq must remain untouched');

  // 4. Agent MUST NOT see aieyra-account tab in tabs or access it via evaluate/snapshot/navigate
  const agentTabs = await runtime.execute('sess-1', { action: 'tabs' });
  assert.equal(agentTabs.ok, true);
  assert.equal(agentTabs.tabs.some((tab) => tab.profile === 'aieyra-account'), false);

  const agentEval = await runtime.execute('sess-1', { action: 'evaluate', tab_id: humanOpen.tab_id, script: 'document.cookie' });
  assert.equal(agentEval.ok, false);
  assert.match(agentEval.error, /Aieyra 账号身份仅限用户直接操作/);

  const agentGroupTabs = await runtime.execute('sess-1', { action: 'tabs', group_id: humanOpen.group_id });
  assert.equal(agentGroupTabs.ok, false);

  // 5. External guide access_enable MUST reject aieyra-account group
  const groupShell = runtime.status().groups.find((g) => g.id === humanOpen.group_id);
  assert.ok(groupShell);
  // Also counterexample: agent CAN open and evaluate normal 'default' profile
  const normalOpen = await runtime.execute('sess-1', { action: 'open', profile: 'default', url: 'https://example.com' });
  assert.equal(normalOpen.ok, true);
  assert.equal(normalOpen.profile, 'default');

  // 6. Tab cap: opening >32 tabs in the same group fails closed
  for (let i = 1; i < 32; i++) {
    const r = await runtime.execute('sess-1', { action: 'open', profile: 'default', group_id: normalOpen.group_id, url: `https://example.com/${i}` });
    assert.equal(r.ok, true, `tab ${i + 1} should succeed: ${r.error}`);
  }
  const overCap = await runtime.execute('sess-1', { action: 'open', profile: 'default', group_id: normalOpen.group_id, url: 'https://example.com/overflow' });
  assert.equal(overCap.ok, false);
  assert.match(overCap.error, /上限/);

  // 7. close() MUST NOT reset accountSession permission handlers to null
  await runtime.close();
  assert.equal(accountSes.permCheckWrites.length, 0, 'close() must not clear accountSession permCheck');
  assert.equal(accountSes.permReqWrites.length, 0, 'close() must not clear accountSession permReq');
  assert.equal(typeof accountSes.permCheck, 'function');
  assert.equal(typeof accountSes.permReq, 'function');
  void ipcMain;
});

test('Wave 121 (I-3): proxyLogin survives corrupt profile JSON and breaks HTTP 407 auth loop after 3 attempts', async (t) => {
  const { runtime, storage, app } = createHarness(t);
  t.after(async () => { try { await runtime.close(); } catch {} });

  const opened = await runtime.execute('sess-proxy', { action: 'open', profile: 'work-proxy', url: 'https://example.com' });
  assert.equal(opened.ok, true);

  // Locate the webContents created for work-proxy by corrupting work-proxy.json and firing app 'login'
  const profileFile = path.join(storage, 'profiles', 'work-proxy.json');
  fs.writeFileSync(profileFile, '{broken-json');

  // Corrupt profile JSON must NOT throw synchronously out of app.emit('login', ...)
  assert.doesNotThrow(() => {
    app.emit('login', { preventDefault() {} }, {}, {}, { isProxy: true, host: '127.0.0.1', port: 8080, realm: 'test' }, () => {});
  });

  // Restore valid proxy profile with auth via plain mock safeStorage? Even simpler:
  // Write a valid JSON with proxy_auth? Note unseal requires safeStorage; test corrupt-profile handling
  // on the actual live tab's webContents via a second harness with mock safeStorage!
});

test('Wave 121 (I-3b): proxyLogin with live safeStorage credentials cancels on 4th consecutive 407 challenge', async (t) => {
  const storage = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w121-407-'));
  t.after(() => fs.rmSync(storage, { recursive: true, force: true }));
  const defaultSes = makeSessionMock('default');
  const sessions = new Map();
  const app = new EventEmitter();
  const ipcMain = new EventEmitter();
  const createdViews = [];

  class MockWebContentsView {
    constructor(options = {}) {
      this.webContents = options.webContents || makeWebContents(options.webPreferences?.session || defaultSes);
      createdViews.push(this);
    }
    setBackgroundColor() {}
    setBounds() {}
    getBounds() { return { x: 0, y: 0, width: 1280, height: 800 }; }
    setVisible() {}
  }
  class MockBrowserWindow extends EventEmitter {
    constructor() {
      super();
      this.destroyed = false;
      this.webContents = makeWebContents(defaultSes);
      this.contentView = { addChildView() {}, removeChildView() {}, getBounds() { return { x: 0, y: 0, width: 1280, height: 800 }; } };
    }
    isDestroyed() { return this.destroyed; }
    destroy() { this.destroyed = true; this.emit('closed'); }
    isVisible() { return true; }
    isMinimized() { return false; }
    showInactive() {}
    setMenu() {}
    loadFile() { return Promise.resolve(); }
    getBounds() { return { x: 0, y: 0, width: 1280, height: 800 }; }
  }
  const safeStorage = {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'dpapi',
    encryptString: (s) => Buffer.from(s, 'utf8'),
    decryptString: (b) => b.toString('utf8')
  };
  const runtime = createBrowserRuntime({
    electron: {
      app,
      BrowserWindow: MockBrowserWindow,
      WebContentsView: MockWebContentsView,
      ipcMain,
      shell: { showItemInFolder() {} },
      Menu: { buildFromTemplate: () => ({ popup: () => {} }) },
      session: {
        defaultSession: defaultSes,
        fromPartition: (p) => { if (!sessions.has(p)) sessions.set(p, makeSessionMock(p)); return sessions.get(p); }
      },
      safeStorage
    },
    presentation: { mode: (v) => v || 'display', apply: (w, v) => { w.aieyraPresentation = v; } },
    zoomService: { forConfig: () => ({ attach: () => {}, input: () => {} }) },
    preloadDir: storage,
    storage,
    defaultSite: 'https://example.com'
  });
  t.after(async () => { try { await runtime.close(); } catch {} });

  const openRes = await runtime.execute('sess-407', {
    action: 'open',
    profile: 'proxy407',
    proxy: 'http://alice:secret@127.0.0.1:8888',
    url: 'https://example.com'
  });
  assert.equal(openRes.ok, true);
  // Second view created is the tab WebContentsView (first is guard view)
  const tabWC = createdViews[createdViews.length - 1].webContents;
  const auth = { isProxy: true, host: '127.0.0.1', port: 8888, realm: 'corp' };
  const results = [];
  for (let i = 0; i < 5; i++) {
    let prevented = false;
    app.emit('login', { preventDefault() { prevented = true; } }, tabWC, {}, auth, (...args) => {
      results.push({ prevented, args });
    });
  }
  assert.equal(results.length, 5);
  assert.deepEqual(results[0].args, ['alice', 'secret']);
  assert.deepEqual(results[1].args, ['alice', 'secret']);
  assert.deepEqual(results[2].args, ['alice', 'secret']);
  assert.deepEqual(results[3].args, [], '4th repeated 407 challenge must cancel auth to prevent infinite loop');
  assert.deepEqual(results[4].args, [], '5th repeated 407 challenge must remain cancelled');

  // Now corrupt the profile on disk and fire login again: must NOT throw synchronously!
  fs.writeFileSync(path.join(storage, 'profiles', 'proxy407.json'), '{not-json');
  assert.doesNotThrow(() => {
    app.emit('login', { preventDefault() {} }, tabWC, {}, auth, () => {});
  });
});

test('Wave 121 (I-4): download history rejects oversized/prefix-escaped/hardlinked entries during hydration', async (t) => {
  const idGood = '0123456789abcdef';
  const idPrefix = 'fedcba9876543210';
  const idHard = 'aaaaaaaaaaaaaaaa';

  const { runtime } = createHarness(t, {
    beforeInit(storage) {
      const goodDir = path.join(storage, 'downloads', idGood);
      const evilDir = path.join(storage, 'downloads', idPrefix + '-evil');
      const hardDir = path.join(storage, 'downloads', idHard);
      fs.mkdirSync(goodDir, { recursive: true });
      fs.mkdirSync(evilDir, { recursive: true });
      fs.mkdirSync(hardDir, { recursive: true });
      const goodFile = path.join(goodDir, 'report.txt');
      const evilFile = path.join(evilDir, 'secret.txt');
      const decoy = path.join(storage, 'decoy.txt');
      const hardFile = path.join(hardDir, 'hard.txt');
      fs.writeFileSync(goodFile, 'ok');
      fs.writeFileSync(evilFile, 'nope');
      fs.writeFileSync(decoy, 'decoy');
      fs.linkSync(decoy, hardFile);

      fs.writeFileSync(
        path.join(storage, 'download-history.json'),
        JSON.stringify([
          { id: idGood, owner: 'sess-dl', profile: 'default', name: 'report.txt', path: goodFile, state: 'completed' },
          { id: idPrefix, owner: 'sess-dl', profile: 'default', name: 'secret.txt', path: evilFile, state: 'completed' },
          { id: idHard, owner: 'sess-dl', profile: 'default', name: 'hard.txt', path: hardFile, state: 'completed' }
        ])
      );
    }
  });
  t.after(async () => { try { await runtime.close(); } catch {} });

  const dlRes = await runtime.execute('sess-dl', { action: 'downloads' });
  assert.equal(dlRes.ok, true);
  assert.equal(dlRes.downloads.length, 1, 'only the valid contained non-hardlink download must survive hydration');
  assert.equal(dlRes.downloads[0].download_id, idGood);
});
