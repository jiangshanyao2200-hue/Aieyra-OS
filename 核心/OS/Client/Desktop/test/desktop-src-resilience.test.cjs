'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
const { EventEmitter } = require('node:events');

function withStubbedElectron(fakeElectron, fn) {
  const origLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return fakeElectron;
    return origLoad.apply(this, arguments);
  };
  try {
    return fn();
  } finally {
    Module._load = origLoad;
  }
}

test('config:save requires expected_version and preserves concurrent server-owned fields atomically under write lock', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-config-save-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const configFile = path.join(dir, 'config.json');

  const cfg = require('../src/config.cjs');
  const spec = require('../src/spec.cjs');
  const { createService } = require('../src/service.cjs');

  const initial = {
    ...spec.defaults(),
    adapter: 'openai',
    model: 'gpt-test',
    model_context_window: 16384,
    base_url: 'http://127.0.0.1:11434/v1',
    api_key: 'sk-initial',
    official_account: { user_id: 'u-1', token: 'tok-v1' },
  };
  const saved = cfg.save(configFile, initial);
  const service = createService(configFile);
  t.after(() => service.close());

  // 1. Omitting expected_version must be rejected with version_conflict instead of bypassing CAS.
  const noVersion = service.call('config:save', {
    settings: { ...initial, api_key: 'sk-stale-overwrite' },
  });
  assert.equal(noVersion.ok, false, 'config:save without expected_version must fail');
  assert.equal(noVersion.code, 'version_conflict');

  // 2. Stale expected_version must be rejected after a concurrent write updates official_account.
  const concurrent = cfg.save(configFile, {
    ...cfg.load(configFile).settings,
    official_account: { user_id: 'u-1', token: 'tok-v2-refreshed' },
  }, saved.version);
  const stale = service.call('config:save', {
    expected_version: saved.version,
    settings: { ...initial, api_key: 'sk-stale' },
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'version_conflict');
  assert.equal(cfg.load(configFile).settings.official_account.token, 'tok-v2-refreshed');

  // 3. Counterexample: valid current expected_version succeeds while preserving server-owned official_account.
  const ok = service.call('config:save', {
    expected_version: concurrent.version,
    settings: {
      ...cfg.load(configFile).settings,
      temperature: 0.5,
      official_account: { user_id: 'forged', token: 'evil' },
    },
  });
  assert.equal(ok.ok, true, `expected valid config:save to succeed, got ${JSON.stringify(ok)}`);
  const after = cfg.load(configFile).settings;
  assert.equal(after.temperature, 0.5);
  assert.equal(after.official_account.token, 'tok-v2-refreshed');
});

test('browser-page-preload handles DOM-clobbered form.action/method/target without crashing autofill or submit capture', async (t) => {
  const ipcHandlers = new Map();
  const sent = [];
  const syncSent = [];
  const fakeElectron = {
    contextBridge: { executeInMainWorld() {}, exposeInMainWorld() {} },
    ipcRenderer: {
      on(ch, fn) { ipcHandlers.set(ch, fn); },
      send(ch, payload) { sent.push({ ch, payload }); },
      sendSync(ch, payload) { syncSent.push({ ch, payload }); return null; },
    },
    webUtils: { getPathForFile: () => '' },
  };

  class FakeHTMLInputElement {
    constructor({ type = 'text', name = '', value = '', autocomplete = '', disabled = false, visible = true } = {}) {
      this.type = type;
      this.name = name;
      this.value = value;
      this.autocomplete = autocomplete;
      this.disabled = disabled;
      this._visible = visible;
    }
    getClientRects() { return this._visible ? [{ width: 100, height: 24 }] : []; }
  }

  class FakeHTMLFormElement {
    constructor({ method = 'post', target = '', action = 'https://login.example/signin', elements = [] } = {}) {
      this._method = method;
      this._target = target;
      this._action = action;
      this.elements = elements;
      this._listeners = new Map();
      this.submitted = false;
    }
    get method() { return this._method; }
    get target() { return this._target; }
    get action() { return this._action; }
    addEventListener(type, fn) {
      const list = this._listeners.get(type) || [];
      list.push(fn);
      this._listeners.set(type, list);
    }
    removeEventListener(type, fn) {
      const list = this._listeners.get(type) || [];
      this._listeners.set(type, list.filter(f => f !== fn));
    }
    requestSubmit() {
      this.submitted = true;
      for (const fn of (this._listeners.get('formdata') || []).slice()) fn();
    }
  }

  // Form 1: unrelated search form whose <input name="action"> clobbers form.action!
  const clobberedSearch = new FakeHTMLFormElement({
    method: 'post',
    action: 'https://login.example/search',
    elements: [new FakeHTMLInputElement({ type: 'hidden', name: 'action', value: 'search' })],
  });
  Object.defineProperty(clobberedSearch, 'action', {
    value: clobberedSearch.elements[0],
    configurable: true,
  });

  // Form 2: real login form that ALSO has <input type="hidden" name="action" value="login">!
  const userInput = new FakeHTMLInputElement({ type: 'text', name: 'username', autocomplete: 'username' });
  const passInput = new FakeHTMLInputElement({ type: 'password', name: 'password' });
  const hiddenAction = new FakeHTMLInputElement({ type: 'hidden', name: 'action', value: 'login' });
  const hiddenMethod = new FakeHTMLInputElement({ type: 'hidden', name: 'method', value: 'spoof' });
  const loginForm = new FakeHTMLFormElement({
    method: 'post',
    action: 'https://login.example/auth',
    elements: [hiddenAction, hiddenMethod, userInput, passInput],
  });
  Object.defineProperty(loginForm, 'action', { value: hiddenAction, configurable: true });
  Object.defineProperty(loginForm, 'method', { value: hiddenMethod, configurable: true });

  const docListeners = new Map();
  const origGlobals = {
    HTMLFormElement: global.HTMLFormElement,
    HTMLInputElement: global.HTMLInputElement,
    document: global.document,
    location: global.location,
    isSecureContext: global.isSecureContext,
    isMainFrame: process.isMainFrame,
  };
  t.after(() => {
    global.HTMLFormElement = origGlobals.HTMLFormElement;
    global.HTMLInputElement = origGlobals.HTMLInputElement;
    global.document = origGlobals.document;
    global.location = origGlobals.location;
    global.isSecureContext = origGlobals.isSecureContext;
    process.isMainFrame = origGlobals.isMainFrame;
  });

  global.HTMLFormElement = FakeHTMLFormElement;
  global.HTMLInputElement = FakeHTMLInputElement;
  global.isSecureContext = true;
  global.location = { protocol: 'https:', origin: 'https://login.example', hostname: 'login.example' };
  global.document = {
    baseURI: 'https://login.example/signin',
    forms: [clobberedSearch, loginForm],
    querySelector: () => null,
    addEventListener(type, fn) { docListeners.set(type, fn); },
  };
  process.isMainFrame = true;

  const modPath = require.resolve('../src/browser-page-preload.cjs');
  delete require.cache[modPath];
  withStubbedElectron(fakeElectron, () => require('../src/browser-page-preload.cjs'));

  // 1. Autofill must not throw on clobbered form.action/method and must submit the valid login form.
  const fillHandler = ipcHandlers.get('agent-browser:password-fill');
  assert.ok(fillHandler, 'password-fill handler registered');
  assert.doesNotThrow(() => {
    fillHandler({}, { id: 'fill-1', origin: 'https://login.example', username: 'alice', password: 'secret' });
  });
  assert.equal(loginForm.submitted, true, 'valid login form with clobbered action input must be submitted');
  await new Promise((r) => queueMicrotask(r));
  assert.deepEqual(sent.at(-1), {
    ch: 'agent-browser:password-fill-complete',
    payload: { id: 'fill-1', submitted: true },
  });

  // 2. Submit capture on clobbered login form must send native string action URL, never DOM input object.
  userInput.value = 'alice';
  passInput.value = 'typed-secret';
  docListeners.get('input')({ isTrusted: true, target: passInput });
  assert.doesNotThrow(() => {
    docListeners.get('submit')({ isTrusted: true, target: loginForm, submitter: null });
  });
  assert.equal(syncSent.length, 1);
  assert.equal(syncSent[0].ch, 'agent-browser:password-candidate');
  assert.equal(syncSent[0].payload.action, 'https://login.example/auth');
});

test('wrapBrowserElectron ignores subframe and superseded-navigation did-fail-load while preserving timeout guard', async () => {
  const fakeElectron = {
    safeStorage: { isEncryptionAvailable: () => false },
    WebContentsView: class BaseView { constructor(wc) { this.webContents = wc; } },
  };
  const modPath = require.resolve('../src/browser-runtime.cjs');
  delete require.cache[modPath];
  const { wrapBrowserElectron } = withStubbedElectron(fakeElectron, () => require('../src/browser-runtime.cjs'));
  const wrapped = wrapBrowserElectron(fakeElectron, { timeoutMs: 40 });

  const raceTimeout = (p, label) => Promise.race([
    p,
    new Promise((_, rej) => setTimeout(() => rej(Error(`${label}: hung past 300ms because timeout guard was disarmed`)), 300)),
  ]);

  // 1. Subframe did-fail-load (isMainFrame=false) must NOT disarm main-frame timeout.
  {
    const session = new EventEmitter();
    let stopped = 0;
    const wc = Object.assign(new EventEmitter(), {
      session,
      isDestroyed: () => false,
      stop() { stopped++; },
      loadURL: () => new Promise(() => {}),
    });
    const view = new wrapped.WebContentsView(wc);
    const pending = view.webContents.loadURL('https://blackhole.example/page');
    wc.emit('did-fail-load', {}, -2, 'ERR_FAILED', 'https://ads.example/frame', false);
    await assert.rejects(raceTimeout(pending, 'subframe did-fail-load'), err => err.code === 'ERR_TIMED_OUT');
    assert.equal(stopped, 1);
    assert.equal(wc.listenerCount('did-fail-load'), 0);
    assert.equal(wc.listenerCount('did-start-navigation'), 0);
  }

  // 2. Superseded prior-load ERR_ABORTED (-3) for a different URL must NOT disarm new load timeout.
  {
    const session = new EventEmitter();
    let stopped = 0;
    const wc = Object.assign(new EventEmitter(), {
      session,
      isDestroyed: () => false,
      stop() { stopped++; },
      loadURL: () => new Promise(() => {}),
    });
    const view = new wrapped.WebContentsView(wc);
    const pending = view.webContents.loadURL('https://blackhole-b.example/page');
    wc.emit('did-fail-load', {}, -3, 'ERR_ABORTED', 'https://slow-a.example/old', true);
    await assert.rejects(raceTimeout(pending, 'superseded ERR_ABORTED'), err => err.code === 'ERR_TIMED_OUT');
    assert.equal(stopped, 1);
    assert.equal(wc.listenerCount('did-fail-load'), 0);
  }

  // 3. Counterexample: main-frame failure for the active load still disarms timeout cleanly.
  {
    const session = new EventEmitter();
    let stopped = 0, rejectLoad;
    const wc = Object.assign(new EventEmitter(), {
      session,
      isDestroyed: () => false,
      stop() { stopped++; },
      loadURL: () => new Promise((_r, rej) => { rejectLoad = rej; }),
    });
    const view = new wrapped.WebContentsView(wc);
    const pending = view.webContents.loadURL('https://fail-fast.example/page');
    wc.emit('did-fail-load', {}, -105, 'ERR_NAME_NOT_RESOLVED', 'https://fail-fast.example/page', true);
    await new Promise(r => setTimeout(r, 70));
    assert.equal(stopped, 0, 'main-frame failure for active load should disarm timeout');
    rejectLoad(Object.assign(Error('ERR_NAME_NOT_RESOLVED'), { code: 'ERR_NAME_NOT_RESOLVED' }));
    await assert.rejects(pending, err => err.code === 'ERR_NAME_NOT_RESOLVED');
  }
});

test('agent-interaction fails fast when standalone host is absent and never leaks timers on missing/broken socket', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-interact-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const configFile = path.join(dir, 'config.json');
  fs.writeFileSync(configFile, '{}');
  const { createInteraction } = require('../src/agent-interaction.cjs');
  const interact = createInteraction(configFile);
  t.after(() => interact.close());

  const started = Date.now();
  await assert.rejects(
    interact.browser('owner', { action: 'open', url: 'https://example.com' }),
    /retired|embedded|unavailable|closed/i
  );
  assert.ok(Date.now() - started < 2000, 'must fail fast without spawning doomed Electron child or waiting 15s');
});
