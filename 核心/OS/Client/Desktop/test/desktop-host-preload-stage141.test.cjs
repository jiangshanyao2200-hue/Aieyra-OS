'use strict';
// Stage 141 behavioral regression tests: Desktop host & preload security and lifecycle hardening.
const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const { listenTips } = require('../host/tip-window.cjs');
const { startChatBrowser } = require('../host/chat-browser.cjs');

function loadBrowserRuntime() {
  const Module = require('node:module');
  const origLoad = Module._load;
  const fakeElectron = {
    safeStorage: { isEncryptionAvailable: () => false },
    WebContentsView: class BaseView { constructor(wc) { this.webContents = wc; } },
  };
  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return fakeElectron;
    return origLoad.apply(this, arguments);
  };
  delete require.cache[require.resolve('../src/browser-runtime.cjs')];
  try {
    return require('../src/browser-runtime.cjs');
  } finally {
    Module._load = origLoad;
  }
}
const { wrapBrowserElectron } = loadBrowserRuntime();

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function trySymlink(target, linkPath, type = 'file') {
  try {
    fs.symlinkSync(target, linkPath, type);
    return true;
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EACCES')) return false;
    throw err;
  }
}

test('Stage 141: cloud-updates arm() rejects helper/plan outside .aieyra-updates and symlinked helper', async (t) => {
  const root = makeTemp(t, 'cu-stage141-');
  const updatesDir = path.join(root, '.aieyra-updates', 'rel-1');
  fs.mkdirSync(updatesDir, { recursive: true });
  fs.mkdirSync(path.join(root, 'Config'), { recursive: true });
  fs.writeFileSync(path.join(root, 'Config', 'release.json'), '{}');

  const outsideBin = path.join(root, 'evil.exe');
  fs.writeFileSync(outsideBin, 'evil');
  const validPlan = path.join(updatesDir, 'apply.json');
  fs.writeFileSync(validPlan, '{}');

  const source = fs.readFileSync(require.resolve('../host/cloud-updates.cjs'), 'utf8');
  let spawnCalls = 0;

  async function runArmWith(planReply) {
    const box = { exports: {} };
    vm.runInNewContext(source, {
      module: box,
      process: { env: {}, platform: process.platform },
      Buffer,
      require: (name) => {
        if (name === 'node:child_process') {
          return {
            spawn() {
              spawnCalls++;
              throw Error('spawn should not have been reached');
            },
          };
        }
        if (name === '../src/managed-update-bootstrap.cjs') {
          return { promoteBootstrap: async () => ({ phase: 'complete' }) };
        }
        return require(name);
      },
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
    });
    const notices = [];
    const win = {
      isDestroyed: () => false,
      webContents: {
        isDestroyed: () => false,
        send(ch, val) {
          if (ch === 'workspace:updatePrepare') app.acknowledge({ id: val.id, ready: true });
          if (ch === 'workspace:notice') notices.push(val);
        },
      },
    };
    const state = { ok: true, phase: 'waiting_idle', release: { id: 'rel-1', sequence: 2, sourceCommit: 'abc' }, candidateDigest: 'd1' };
    const app = box.exports.createCloudUpdates({
      root,
      config: path.join(root, 'Config', 'config.json'),
      window: () => win,
      canHandoff: () => true,
      initial: { parent_pid: 100 },
      descriptor: () => ({ session_id: 's1' }),
      core: async (action, p) => {
        if (action === 'workspace.updates' && p.action === 'handoff') return { ok: true, ...planReply };
        if (action === 'workspace.updates') return { ...state };
        if (action === 'workspace.update_freeze') return { ok: true, idle: true, frozen: true, agent_admission_paused: true };
        if (action === 'workspace.update_unfreeze') return { ok: true, idle: true, frozen: false, agent_admission_paused: false };
        if (action === 'workspace.snapshot') return { ok: true, workdir: root };
        return { ok: true };
      },
      requestExit: async (arm) => {
        await arm();
        return { ok: true };
      },
    });
    app.start();
    app.ready({ bootstrapEnabled: false });
    app.kick();
    await new Promise((r) => setTimeout(r, 60));
    app.close();
    return notices;
  }

  // 1) Helper outside .aieyra-updates rejected
  const n1 = await runArmWith({ helper: outsideBin, plan: validPlan });
  assert.equal(spawnCalls, 0);
  assert.ok(n1.some((m) => /更新交接路径无效/.test(m)), `expected invalid path notice, got ${JSON.stringify(n1)}`);

  // 2) Wrong basename inside .aieyra-updates rejected
  const renamed = path.join(updatesDir, 'cmd.exe');
  fs.writeFileSync(renamed, 'evil');
  const n2 = await runArmWith({ helper: renamed, plan: validPlan });
  assert.equal(spawnCalls, 0);
  assert.ok(n2.some((m) => /更新交接路径无效/.test(m)));

  // 3) Symlinked update-helper.exe inside .aieyra-updates rejected
  const symHelper = path.join(updatesDir, 'update-helper.exe');
  if (trySymlink(outsideBin, symHelper)) {
    const n3 = await runArmWith({ helper: symHelper, plan: validPlan });
    assert.equal(spawnCalls, 0);
    assert.ok(n3.some((m) => /符号链接|状态异常/.test(m)), `expected symlink rejection, got ${JSON.stringify(n3)}`);
  }
});

test('Stage 141: tip-window enforces allowedRoots confinement and blocks webview attachment', (t) => {
  const allowedDir = makeTemp(t, 'tip-root-s141-');
  const evilDir = makeTemp(t, 'tip-evil-s141-');
  const allowedHtml = path.join(allowedDir, 'index.html');
  const evilHtml = path.join(evilDir, 'spoof.html');
  fs.writeFileSync(allowedHtml, '<!doctype html>');
  fs.writeFileSync(evilHtml, '<!doctype html>');

  const handlers = new Map();
  const windows = [];
  class MockWC extends EventEmitter {
    constructor(url) {
      super();
      this._url = url;
      this.mainFrame = { url };
    }
    isDestroyed() { return false; }
    getURL() { return this._url; }
    getZoomFactor() { return 1; }
    setZoomFactor() {}
    setWindowOpenHandler() {}
    setBackgroundThrottling() {}
    send() {}
    loadURL() { return Promise.resolve(); }
  }
  class MockWin extends EventEmitter {
    constructor(opts = {}) {
      super();
      this.webContents = new MockWC(opts.url || pathToFileURL(allowedHtml).href);
      this.contentView = { children: [] };
      this._destroyed = false;
      windows.push(this);
    }
    isDestroyed() { return this._destroyed; }
    isFocused() { return true; }
    isVisible() { return false; }
    getContentBounds() { return { x: 0, y: 0, width: 800, height: 600 }; }
    getParentWindow() { return null; }
    setIgnoreMouseEvents() {}
    setBounds() {}
    showInactive() {}
    hide() {}
    destroy() { this._destroyed = true; this.emit('closed'); }
  }
  const electron = {
    BrowserWindow: Object.assign(MockWin, { getAllWindows: () => windows }),
    ipcMain: {
      handle: (ch, fn) => handlers.set(ch, fn),
      removeHandler: (ch) => handlers.delete(ch),
    },
    screen: { getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1280, height: 800 } }) },
  };

  const allowedWin = new MockWin({ url: pathToFileURL(allowedHtml).href });
  const evilWin = new MockWin({ url: pathToFileURL(evilHtml).href });
  const stop = listenTips({ electron, offscreen: true, allowedRoots: [allowedDir] });
  t.after(() => {
    stop();
    allowedWin.destroy();
    evilWin.destroy();
  });

  const handler = handlers.get('ui:tip');
  // Arbitrary file:// outside allowedRoots rejected
  assert.deepEqual(
    handler({ sender: evilWin.webContents, senderFrame: evilWin.webContents.mainFrame }, { action: 'show', text: 'evil', x: 0, y: 0, width: 10, height: 10 }),
    { ok: false }
  );
  // Traversal in file:// URL rejected
  const travUrl = pathToFileURL(allowedHtml).href.replace('index.html', '../evil/spoof.html');
  const travWc = new MockWC(travUrl);
  assert.deepEqual(
    handler({ sender: travWc, senderFrame: travWc.mainFrame }, { action: 'show', text: 'trav', x: 0, y: 0, width: 10, height: 10 }),
    { ok: false }
  );
  // Allowed root accepted & popup blocks will-attach-webview
  assert.deepEqual(
    handler({ sender: allowedWin.webContents, senderFrame: allowedWin.webContents.mainFrame }, { action: 'show', text: 'ok', x: 10, y: 10, width: 20, height: 20 }),
    { ok: true }
  );
  const popup = windows.find((w) => w.aieyraTipWindow);
  assert.ok(popup);
  let blocked = false;
  popup.webContents.emit('will-attach-webview', { preventDefault() { blocked = true; } });
  assert.equal(blocked, true);
});

test('Stage 141: browser-page-preload gates prompt to mainFrame and wipes password on defaultPrevented submit hijack', () => {
  const src = fs.readFileSync(require.resolve('../src/browser-page-preload.cjs'), 'utf8');

  // 1) Subframe must NOT expose window.prompt
  const exposed = [];
  vm.runInNewContext(src, {
    require: (id) => {
      if (id === 'electron') {
        return {
          contextBridge: {
            executeInMainWorld() {},
            exposeInMainWorld(name) { exposed.push(name); },
          },
          ipcRenderer: { on() {}, send() {}, sendSync() {}, invoke: async () => ({}) },
          webUtils: { getPathForFile: () => '' },
        };
      }
      throw Error('unexpected ' + id);
    },
    process: { isMainFrame: false },
    isSecureContext: true,
    location: { protocol: 'https:', origin: 'https://thirdparty.example', hostname: 'thirdparty.example' },
    window: { addEventListener() {}, removeEventListener() {} },
    document: { addEventListener() {}, querySelector: () => null, forms: [], baseURI: 'https://thirdparty.example/' },
    EventTarget: class {},
    HTMLFormElement: class {},
    HTMLInputElement: class {},
    URL,
    WeakMap,
    String,
    Array,
    Object,
  });
  assert.deepEqual(exposed, [], 'subframe must not receive main-world prompt bridge');

  // 2) MainFrame password-fill wipes password immediately if page submit handler calls preventDefault()
  const ipcHandlers = new Map();
  const sends = [];
  const listeners = new Map();
  class FakeET {
    addEventListener(type, fn, opts) {
      const cap = opts === true || !!(opts && opts.capture);
      const key = `${type}:${cap ? 'c' : 'b'}`;
      if (!listeners.has(this)) listeners.set(this, new Map());
      const m = listeners.get(this);
      if (!m.has(key)) m.set(key, new Set());
      m.get(key).add(fn);
    }
    removeEventListener(type, fn, opts) {
      const cap = opts === true || !!(opts && opts.capture);
      listeners.get(this)?.get(`${type}:${cap ? 'c' : 'b'}`)?.delete(fn);
    }
  }
  class FakeInput extends FakeET {
    constructor(type, name, ac = '') {
      super();
      this.type = type;
      this.name = name;
      this.autocomplete = ac;
      this.value = '';
      this.disabled = false;
    }
    getClientRects() { return [{ width: 100, height: 20 }]; }
  }
  const userIn = new FakeInput('text', 'u', 'username');
  const passIn = new FakeInput('password', 'p');
  class FakeForm extends FakeET {
    constructor() {
      super();
      this._method = 'post';
      this._target = '_self';
      this._action = 'https://app.example/login';
      this._elements = [userIn, passIn];
    }
    get method() { return this._method; }
    get target() { return this._target; }
    get action() { return this._action; }
    get elements() { return this._elements; }
    requestSubmit() {
      const ev = { target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopImmediatePropagation() {} };
      for (const fn of [...(listeners.get(this)?.get('submit:c') || [])]) fn(ev);
      // Hostile page listener intercepts submit and prevents default to harvest password.value later
      ev.preventDefault();
      for (const fn of [...(listeners.get(this)?.get('submit:b') || [])]) fn(ev);
    }
  }
  const form = new FakeForm();
  const winObj = new FakeET();
  const docObj = Object.assign(new FakeET(), {
    forms: [form],
    baseURI: 'https://app.example/',
    querySelector: () => null,
  });
  vm.runInNewContext(src, {
    require: (id) => {
      if (id === 'electron') {
        return {
          contextBridge: { executeInMainWorld() {}, exposeInMainWorld() {} },
          ipcRenderer: {
            on(ch, fn) { ipcHandlers.set(ch, fn); },
            send(ch, p) { sends.push([ch, p]); },
            sendSync() {},
            invoke: async () => ({}),
          },
          webUtils: { getPathForFile: () => '' },
        };
      }
      throw Error('unexpected ' + id);
    },
    process: { isMainFrame: true },
    isSecureContext: true,
    location: { protocol: 'https:', origin: 'https://app.example', hostname: 'app.example' },
    window: winObj,
    document: docObj,
    EventTarget: FakeET,
    HTMLFormElement: FakeForm,
    HTMLInputElement: FakeInput,
    URL,
    WeakMap,
    String,
    Array,
    Object,
    setTimeout,
    clearTimeout,
    queueMicrotask,
  });

  ipcHandlers.get('agent-browser:password-fill')(null, {
    id: 'fill-1',
    origin: 'https://app.example',
    username: 'alice',
    password: 'super-secret-password',
  });
  assert.equal(passIn.value, '', 'password must be wiped synchronously on defaultPrevented submit');
  assert.equal(sends.length, 1);
  assert.equal(sends[0][0], 'agent-browser:password-fill-complete');
  assert.equal(sends[0][1].id, 'fill-1');
  assert.equal(sends[0][1].submitted, false);
});

test('Stage 141: wrapBrowserElectron cancels superseded loadURL timer so stale timeout never calls wc.stop() on newer navigation', async () => {
  let stopCount = 0;
  const loadResolvers = [];
  class FakeView {
    constructor() {
      const ee = new EventEmitter();
      this.webContents = Object.assign(ee, {
        session: new EventEmitter(),
        isDestroyed: () => false,
        stop() { stopCount++; },
        loadURL() {
          return new Promise((resolve, reject) => loadResolvers.push({ resolve, reject }));
        },
      });
    }
  }
  const wrapped = wrapBrowserElectron({ WebContentsView: FakeView }, { timeoutMs: 40 });
  const view = new wrapped.WebContentsView();
  const p1 = view.webContents.loadURL('https://slow-first.example/');
  // Immediately supersede with a second navigation (even a local URL!)
  const p2 = view.webContents.loadURL('http://127.0.0.1:8080/local');
  // Wait longer than timeoutMs (40ms): first guard MUST have been detached and MUST NOT call wc.stop()
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(stopCount, 0, 'superseded navigation timer must not stop the newer navigation');
  loadResolvers[0].reject(Object.assign(Error('ERR_ABORTED'), { code: 'ERR_ABORTED' }));
  loadResolvers[1].resolve();
  await assert.rejects(p1, /ERR_ABORTED/);
  await p2;
  assert.equal(view.webContents.listenerCount('did-finish-load'), 0);
});

test('Stage 141: chat-browser blocks non-canonical IPv4 literals, data:/blob: frame navigations, and webview attachment', async (t) => {
  let beforeReqHandler = null;
  const wcEvents = new Map();
  const ses = {
    setPermissionRequestHandler() {},
    setPermissionCheckHandler() {},
    on() {},
    webRequest: { onBeforeRequest(fn) { beforeReqHandler = fn; } },
    clearStorageData: async () => {},
    clearCache: async () => {},
  };
  class FakeBW {
    constructor() {
      this._destroyed = false;
      this.webContents = {
        setFrameRate() {},
        setWindowOpenHandler() {},
        on(ev, fn) { wcEvents.set(ev, fn); },
        loadURL: async () => {},
        getURL: () => 'https://example.com/',
        getTitle: () => 'Ex',
        capturePage: async () => ({ isEmpty: () => true }),
        executeJavaScriptInIsolatedWorld: async () => ({ url: 'https://example.com/', title: 'Ex', text: '', elements: [] }),
      };
    }
    getTitle() { return 'Ex'; }
    isDestroyed() { return this._destroyed; }
    destroy() { this._destroyed = true; }
  }
  const browser = await startChatBrowser({
    BrowserWindow: FakeBW,
    session: { fromPartition: () => ses },
    lookup: async () => [{ address: '93.184.216.34', family: 4 }],
  });
  t.after(() => browser.close());

  for (const badUrl of [
    'http://2130706433/',
    'http://0x7f000001/',
    'http://0177.0.0.1/',
    'http://127.1/',
    'http://localhost../',
  ]) {
    await assert.rejects(() => browser.execute('owner', { action: 'open', url: badUrl }), /仅支持公开 HTTP\(S\) 网页/);
  }

  await browser.execute('owner', { action: 'open', url: 'https://example.com/' });
  assert.ok(wcEvents.has('will-attach-webview'));
  let webviewBlocked = false;
  wcEvents.get('will-attach-webview')({ preventDefault() { webviewBlocked = true; } });
  assert.equal(webviewBlocked, true);

  const checkReq = (info) => new Promise((resolve) => beforeReqHandler(info, resolve));
  assert.deepEqual(await checkReq({ url: 'data:text/html,<script>alert(1)</script>', resourceType: 'mainFrame' }), { cancel: true });
  assert.deepEqual(await checkReq({ url: 'blob:https://example.com/abc', resourceType: 'subFrame' }), { cancel: true });
  assert.deepEqual(await checkReq({ url: 'data:image/png;base64,AA==', resourceType: 'image' }), { cancel: false });
  assert.deepEqual(await checkReq({ url: 'about:blank', resourceType: 'mainFrame' }), { cancel: false });
});

test('Stage 141: extensions.cjs and main.cjs enforce navigation/webview/permission/artifact/pluginCall hardening', () => {
  const extSrc = fs.readFileSync(require.resolve('../host/extensions.cjs'), 'utf8');
  assert.match(extSrc, /window\.webContents\.on\('will-attach-webview'/);
  assert.match(extSrc, /window\.webContents\.on\('will-redirect'/);
  assert.match(extSrc, /window\.webContents\.on\('will-frame-navigate'/);

  const mainSrc = fs.readFileSync(require.resolve('../host/main.cjs'), 'utf8');
  assert.match(mainSrc, /officeSession\.setPermissionCheckHandler\(\(\)=>false\)/);
  assert.match(mainSrc, /win\.webContents\.session\.setPermissionCheckHandler\(\(\) => false\)/);
  assert.match(mainSrc, /win\.webContents\.on\('will-redirect'/);
  assert.match(mainSrc, /win\.webContents\.on\('will-frame-navigate'/);
  assert.match(mainSrc, /win\.webContents\.on\('will-attach-webview'/);
  assert.match(mainSrc, /const pluginCall=async\(event,p=\{\}\)=>\{[\s\S]*?if\(event\.senderFrame!==event\.sender\.mainFrame\)throw Error\('只能由程序主页面调用'\);/);
  assert.match(mainSrc, /assertSafeArtifactChain\(artifactPath\);shell\.showItemInFolder\(artifactPath\)/);
  assert.match(mainSrc, /stopTips=require\('\.\/tip-window\.cjs'\)\.listenTips\(/);
  assert.match(mainSrc, /tipTips:\{close:\(\)=>stopTips\?\.\(\)\}/);
});
