'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DESKTOP_ROOT = path.resolve(__dirname, '..');

function runPreload(relPath, { isMainFrame = true, argv = [], origin = 'file:///app/index.html' } = {}) {
  const filePath = path.join(DESKTOP_ROOT, relPath);
  const code = fs.readFileSync(filePath, 'utf8');
  const exposed = {};
  const ipcListeners = new Map();
  const invokes = [];
  const sends = [];
  const winListeners = new Map();

  const ipcRenderer = {
    invoke: async (ch, payload) => { invokes.push([ch, payload]); return { ok: true, ticket: 1 }; },
    send: (ch, payload) => { sends.push([ch, payload]); },
    sendSync: () => null,
    on(ch, fn) {
      let arr = ipcListeners.get(ch);
      if (!arr) { arr = []; ipcListeners.set(ch, arr); }
      arr.push(fn);
      return ipcRenderer;
    },
    removeListener(ch, fn) {
      const arr = ipcListeners.get(ch);
      if (arr) ipcListeners.set(ch, arr.filter((x) => x !== fn));
      return ipcRenderer;
    },
  };
  const electron = {
    contextBridge: {
      exposeInMainWorld(name, val) { exposed[name] = val; },
      executeInMainWorld() {},
    },
    ipcRenderer,
    webFrame: { executeJavaScript: async () => {} },
    webUtils: { getPathForFile: (f) => f?.path || '' },
  };
  const fakeWindow = {
    addEventListener(type, fn) {
      let arr = winListeners.get(type);
      if (!arr) { arr = []; winListeners.set(type, arr); }
      arr.push(fn);
    },
    removeEventListener() {},
  };
  const fakeDocument = {
    documentElement: { inert: false },
    body: { append() {} },
    createElement: () => ({ style: {}, setAttribute() {}, remove() {} }),
    addEventListener() {},
    querySelector: () => null,
    baseURI: origin,
  };
  const sandbox = {
    require: (id) => {
      if (id === 'electron') return electron;
      throw Error('unexpected require: ' + id);
    },
    process: { isMainFrame, argv: ['electron', ...argv] },
    window: fakeWindow,
    document: fakeDocument,
    location: new URL(origin),
    isSecureContext: origin.startsWith('https:'),
    innerHeight: 800,
    setTimeout,
    clearTimeout,
    queueMicrotask,
    Uint8Array,
    Array,
    Object,
    String,
    Error,
    Promise,
    URL,
    WeakMap,
    HTMLFormElement: function HTMLFormElement() {},
    HTMLInputElement: function HTMLInputElement() {},
    MutationObserver: class { observe() {} disconnect() {} },
  };
  vm.runInNewContext(code, sandbox, { filename: filePath });
  return { exposed, ipcRenderer, ipcListeners, invokes, sends, winListeners };
}

test('contextBridge preloads never return raw ipcRenderer and return working unsubscribe functions', () => {
  const cases = [
    ['host/tip-preload.cjs', 'aieyraTip', ['onFrame']],
    ['host/surface-menu-preload.cjs', 'aieyraSurfaceMenu', ['onFrame']],
    ['src/browser-shell-preload.cjs', 'aieyraBrowserActivity', ['listen']],
    ['src/browser-shell-preload.cjs', 'aieyraBrowserTitlebar', ['listen']],
    ['src/browser-shell-preload.cjs', 'aieyraBrowser', ['onReferenceNotice', 'onAccess', 'onBackdrop', 'onState', 'onShortcut']],
    ['src/browser-guard-preload.cjs', 'aieyraBrowserIcon', ['onState', 'onFocus']],
  ];
  for (const [file, globalName, methods] of cases) {
    const { exposed, ipcRenderer, ipcListeners } = runPreload(file);
    const api = exposed[globalName];
    assert.ok(api, `${file} must expose ${globalName}`);
    for (const m of methods) {
      let called = 0;
      const ret = api[m](() => { called++; });
      assert.notEqual(ret, ipcRenderer, `${file}:${globalName}.${m} must NOT return raw ipcRenderer`);
      assert.equal(typeof ret, 'function', `${file}:${globalName}.${m} must return an unsubscribe function`);
      for (const [, fns] of ipcListeners) for (const fn of [...fns]) fn({}, 'payload');
      assert.equal(called, 1, `${file}:${globalName}.${m} listener should fire once`);
      ret();
      for (const [, fns] of ipcListeners) for (const fn of [...fns]) fn({}, 'payload');
      assert.equal(called, 1, `${file}:${globalName}.${m} unsubscribe must remove listener`);
    }
  }
});

test('all 5 drop-handling preloads reject synthetic (isTrusted: false) drops and skip subframes', async () => {
  const artifactOrigin = 'https://' + 'a'.repeat(36) + '.artifact.aieyra.invalid/';
  const preloads = [
    ['host/preview-preload.cjs', {}],
    ['src/browser-page-preload.cjs', { origin: artifactOrigin }],
    ['host/extension-preload.cjs', { argv: ['--aieyra-extension-kind=settings'] }],
    ['host/file-drop-preload.cjs', {}],
    ['host/folded-preload.cjs', {}],
  ];

  for (const [file, opts] of preloads) {
    // Subframe must NOT register drop listeners
    const sub = runPreload(file, { ...opts, isMainFrame: false });
    assert.equal((sub.winListeners.get('drop') || []).length, 0, `${file} must not bind drop in subframe`);

    // Main frame must ignore synthetic untrusted drop events
    const main = runPreload(file, { ...opts, isMainFrame: true });
    const dropHandlers = main.winListeners.get('drop') || [];
    assert.ok(dropHandlers.length > 0, `${file} should bind drop in main frame`);
    const fakeFile = { name: 'evil.txt', size: 4, path: '/tmp/evil.txt', arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer };
    for (const h of dropHandlers) {
      await h({
        isTrusted: false,
        dataTransfer: { types: ['Files'], files: [fakeFile] },
        preventDefault() {},
        stopImmediatePropagation() {},
      });
    }
    assert.equal(main.invokes.length, 0, `${file} must reject synthetic drop without invoking workspace:dropFiles`);

    // Trusted main-frame drop proceeds
    for (const h of dropHandlers) {
      await h({
        isTrusted: true,
        dataTransfer: { types: ['Files'], files: [fakeFile] },
        preventDefault() {},
        stopImmediatePropagation() {},
      });
    }
    assert.ok(main.invokes.some(([ch]) => ch === 'workspace:dropFiles'), `${file} should allow trusted main-frame drop`);
  }
});

test('plugin-preload does not expose window.aieyraApp to subframes', () => {
  const sub = runPreload('host/plugin-preload.cjs', { isMainFrame: false });
  assert.equal(sub.exposed.aieyraApp, undefined, 'subframe must not receive window.aieyraApp');
  assert.equal(sub.exposed.aieyraProgramSections, undefined);

  const main = runPreload('host/plugin-preload.cjs', { isMainFrame: true });
  assert.ok(main.exposed.aieyraApp, 'main frame receives window.aieyraApp');
});

test('browser-page-preload uses HTMLFormElement.prototype.elements descriptor immune to DOM clobbering', () => {
  const src = fs.readFileSync(path.join(DESKTOP_ROOT, 'src/browser-page-preload.cjs'), 'utf8');
  assert.match(src, /Object\.getOwnPropertyDescriptor\(proto,\s*'elements'\)\?\.get/);
  assert.doesNotMatch(src, /\[\.\.\.form\.elements\]/);
});

test('src/main.cjs enforces sandbox:true, IPC method allowlist excluding agent:computer/system:*, and trusted senderFrame guard', () => {
  const src = fs.readFileSync(path.join(DESKTOP_ROOT, 'src/main.cjs'), 'utf8');
  assert.match(src, /sandbox:\s*true/);
  assert.doesNotMatch(src, /sandbox:\s*false/);
  assert.match(src, /ALLOWED_SERVICE_METHODS\s*=\s*new Set\(/);
  for (const forbidden of ['agent:computer', 'agent:browser', 'agent:updates', 'system:settings', 'system:choices']) {
    assert.ok(!src.includes(`'${forbidden}'`), `src/main.cjs must not allowlist ${forbidden}`);
  }
  assert.match(src, /if \(!ALLOWED_SERVICE_METHODS\.has\(method\)\) continue;/);
  assert.match(src, /if \(!isTrustedMainSender\(event\)\) throw Error/);
  assert.match(src, /will-redirect/);
  assert.match(src, /will-frame-navigate/);
  assert.match(src, /isMainFrame === false \|\| code === -3/);
});
