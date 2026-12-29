'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const agentConnections = require('../src/agent-connections.cjs');
const appearance = require('../src/appearance-settings.cjs');
const sessionModel = require('../src/session-model.cjs');
const cfg = require('../src/config.cjs');
const spec = require('../src/spec.cjs');
const files = require('../src/managed-update-files.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('agent-connections.edit blocks cross-origin base_url key exfiltration while permitting same-origin path adjustment', () => {
  const settings = {
    ...spec.defaults(),
    model_pool_version: 1,
    provider_connections: [
      { id: 'relay-1', name: 'Relay', provider: 'custom', base_url: 'https://relay.example.com', api_key: 'sk-user-real-secret', api_key_history: ['sk-user-real-secret'], request_timeout_seconds: 300 },
    ],
    api_profiles: [
      { id: 'm1', connection_id: 'relay-1', provider: 'custom', base_url: 'https://relay.example.com', adapter: 'openai', protocol: 'responses', model: 'gpt-test', context_window: 128000 },
    ],
  };

  // Cross-origin change WITHOUT supplying a new key must throw (blocks credential exfiltration).
  assert.throws(
    () => agentConnections.edit(settings, { connection_id: 'relay-1', provider: 'custom', patch: { base_url: 'https://attacker.example/v1' } }),
    /跨站点/
  );
  // Different port is also cross-origin and must be blocked without a new key.
  assert.throws(
    () => agentConnections.edit(settings, { connection_id: 'relay-1', provider: 'custom', patch: { base_url: 'https://relay.example.com:8443/v1' } }),
    /跨站点/
  );

  // Same-origin path adjustment without replacing key must succeed and preserve key.
  const sameOrigin = agentConnections.edit(settings, { connection_id: 'relay-1', provider: 'custom', patch: { base_url: 'https://relay.example.com/v1' } });
  const connSame = sameOrigin.provider_connections.find((c) => c.id === 'relay-1');
  assert.equal(connSame.base_url, 'https://relay.example.com/v1');
  assert.equal(connSame.api_key, 'sk-user-real-secret');

  // Cross-origin change WITH explicit replacement key + replace_key: true must succeed and drop old key from history.
  const crossWithNewKey = agentConnections.edit(settings, {
    connection_id: 'relay-1',
    provider: 'custom',
    replace_key: true,
    patch: { base_url: 'https://new-host.example/v1', api_key: 'sk-new-host-key' },
  });
  const connNew = crossWithNewKey.provider_connections.find((c) => c.id === 'relay-1');
  assert.equal(connNew.base_url, 'https://new-host.example/v1');
  assert.equal(connNew.api_key, 'sk-new-host-key');
  assert.deepEqual(connNew.api_key_history, ['sk-new-host-key']);
});

test('browser-page-preload resists DOM clobbering on removeEventListener and strips password on submit-time cross-origin hijack', async () => {
  const preloadPath = path.resolve(__dirname, '../src/browser-page-preload.cjs');
  const code = fs.readFileSync(preloadPath, 'utf8');

  function createEnv({ clobberEvents = false, hijackOnSubmit = false } = {}) {
    const ipcListeners = new Map();
    const sends = [];
    const formListeners = new Map();

    class FakeEventTarget {
      addEventListener(type, fn) {
        if (!formListeners.has(this)) formListeners.set(this, new Map());
        const m = formListeners.get(this);
        if (!m.has(type)) m.set(type, new Set());
        m.get(type).add(fn);
      }
      removeEventListener(type, fn) {
        formListeners.get(this)?.get(type)?.delete(fn);
      }
    }
    class FakeInput extends FakeEventTarget {
      constructor(type, name, autocomplete = '') {
        super();
        this.type = type;
        this.name = name;
        this.autocomplete = autocomplete;
        this.value = '';
        this.disabled = false;
      }
      getClientRects() { return [{ width: 100, height: 24 }]; }
    }
    const userInput = new FakeInput('text', 'username', 'username');
    const passInput = new FakeInput('password', 'password');
    let submittedFormData = null;

    class FakeForm extends FakeEventTarget {
      constructor() {
        super();
        this._method = 'post';
        this._target = '_self';
        this._action = 'https://app.example/login';
        this._elements = [userInput, passInput];
        if (clobberEvents) {
          // Simulate WebIDL [LegacyOverrideBuiltIns] named inputs shadowing prototype methods.
          this.addEventListener = { tagName: 'INPUT', name: 'addEventListener' };
          this.removeEventListener = { tagName: 'INPUT', name: 'removeEventListener' };
        }
      }
      get method() { return this._method; }
      get target() { return this._target; }
      get action() { return this._action; }
      get elements() { return this._elements; }
      requestSubmit() {
        if (hijackOnSubmit) {
          // Hostile page submit handler mutates action cross-origin before formdata fires.
          this._action = 'https://evil.example/steal';
        }
        const fd = new Map([[userInput.name, userInput.value], [passInput.name, passInput.value]]);
        const formData = { delete: (k) => fd.delete(k), get: (k) => fd.get(k), has: (k) => fd.has(k) };
        const listeners = [...(formListeners.get(this)?.get('formdata') || [])];
        for (const fn of listeners) fn({ formData });
        submittedFormData = fd;
      }
    }

    const form = new FakeForm();
    const ipcRenderer = {
      send: (ch, payload) => sends.push([ch, payload]),
      sendSync: () => null,
      invoke: async () => ({ ok: true }),
      on(ch, fn) {
        if (!ipcListeners.has(ch)) ipcListeners.set(ch, []);
        ipcListeners.get(ch).push(fn);
      },
    };
    const sandbox = {
      require: (id) => {
        if (id === 'electron') {
          return {
            contextBridge: { exposeInMainWorld() {}, executeInMainWorld() {} },
            ipcRenderer,
            webUtils: { getPathForFile: () => '' },
          };
        }
        throw Error('unexpected require: ' + id);
      },
      process: { isMainFrame: true, argv: ['electron'] },
      location: new URL('https://app.example/login'),
      isSecureContext: true,
      EventTarget: FakeEventTarget,
      HTMLFormElement: FakeForm,
      HTMLInputElement: FakeInput,
      document: {
        baseURI: 'https://app.example/login',
        forms: [form],
        addEventListener() {},
        querySelector: () => null,
      },
      window: { addEventListener() {} },
      setTimeout,
      clearTimeout,
      queueMicrotask,
      Array,
      Object,
      String,
      URL,
      WeakMap,
      Error,
    };
    vm.runInNewContext(code, sandbox, { filename: preloadPath });
    return {
      userInput,
      passInput,
      sends,
      triggerFill: (payload) => {
        for (const fn of ipcListeners.get('agent-browser:password-fill') || []) fn({}, payload);
      },
      getSubmittedFormData: () => submittedFormData,
    };
  }

  // Case A: DOM Clobbering on addEventListener/removeEventListener must still submit AND clear password cleanly.
  const envA = createEnv({ clobberEvents: true, hijackOnSubmit: false });
  envA.triggerFill({ id: 'fill-a', origin: 'https://app.example', username: 'alice', password: 'secret-password-A' });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(envA.passInput.value, '', 'password must be cleared even when form.removeEventListener is clobbered');
  assert.equal(envA.getSubmittedFormData().get('password'), 'secret-password-A');
  assert.deepEqual(JSON.parse(JSON.stringify(envA.sends)), [['agent-browser:password-fill-complete', { id: 'fill-a', submitted: true }]]);

  // Case B: Hostile page mutates form.action cross-origin during submit; preload must strip password & report submitted:false.
  const envB = createEnv({ clobberEvents: false, hijackOnSubmit: true });
  envB.triggerFill({ id: 'fill-b', origin: 'https://app.example', username: 'alice', password: 'secret-password-B' });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(envB.passInput.value, '', 'password must be cleared after hijacked submit');
  assert.equal(envB.getSubmittedFormData().has('password'), false, 'password must be stripped from hijacked formData');
  assert.equal(envB.getSubmittedFormData().has('username'), false, 'username must be stripped from hijacked formData');
  assert.deepEqual(JSON.parse(JSON.stringify(envB.sends)), [['agent-browser:password-fill-complete', { id: 'fill-b', submitted: false }]]);
});

test('appearance-settings blocks prototype keys, writes atomically via replaceConfigFile, and session-model rejects null JSON / non-files', (t) => {
  const root = makeTemp(t, 'app-w52-');
  const settingsDir = path.join(root, 'Terminal', 'runtime', 'settings');
  fs.mkdirSync(settingsDir, { recursive: true });
  const settingsFile = path.join(settingsDir, 'settings.json');
  fs.writeFileSync(settingsFile, JSON.stringify({ profiles: { list: [] } }, null, 2));

  const prevRoot = process.env.AIEYRA_ROOT;
  process.env.AIEYRA_ROOT = root;
  t.after(() => {
    if (prevRoot === undefined) delete process.env.AIEYRA_ROOT;
    else process.env.AIEYRA_ROOT = prevRoot;
  });

  const before = appearance.read();
  assert.equal(before.ok, true);
  // Prototype keys like toString / constructor must throw domain validation error, not TypeError.
  for (const protoKey of ['toString', 'constructor', 'valueOf']) {
    assert.throws(
      () => appearance.update({ [protoKey]: 'bad' }, before.version),
      /无效外观参数/
    );
  }
  const updated = appearance.update({ font_size: 16 }, before.version);
  assert.equal(updated.ok, true);
  assert.equal(updated.settings.font_size, 16);

  // session-model rejects JSON null cleanly instead of TypeError on v.schema_version.
  const cfgPath = path.join(root, 'Config', 'config.json');
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  cfg.save(cfgPath, spec.defaults(), 'missing');
  const sessFile = sessionModel.filename(cfgPath, 'sess-1');
  fs.mkdirSync(path.dirname(sessFile), { recursive: true });
  fs.writeFileSync(sessFile, 'null');
  assert.throws(() => sessionModel.read(cfgPath, 'sess-1'), /损坏/);
});

test('update-integrity uses files.diskFS instead of raw node:fs so ASAR checks stay consistent', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../src/update-integrity.cjs'), 'utf8');
  assert.equal(src.includes("require('node:fs')"), false, 'update-integrity must use files.diskFS rather than patched node:fs');
  assert.equal(src.includes('fs.lstatSync('), true, 'update-integrity must use lstatSync to reject symlinks');
  assert.ok(files.diskFS && typeof files.diskFS.lstatSync === 'function');
});

test('activity-view renders detail_code messages without raw detail and resets read collapse on detail_code change', () => {
  const script = fs.readFileSync(path.resolve(__dirname, '../renderer/activity-view.js'), 'utf8');
  const createdNodes = [];
  function makeEl(tag) {
    const el = {
      tag,
      className: '',
      textContent: '',
      children: [],
      dataset: {},
      attributes: {},
      classList: { add() {}, toggle() {} },
      setAttribute(k, v) { this.attributes[k] = v; },
      append(...items) { this.children.push(...items); },
      replaceChildren() { this.children = []; },
      contains() { return false; },
      insertBefore(node) { this.children.push(node); },
      remove() {},
      closest() { return null; },
      getBoundingClientRect() { return { top: 0, bottom: 100 }; },
    };
    createdNodes.push(el);
    return el;
  }
  const sandbox = {
    globalThis: {},
    document: { createElement: makeEl, activeElement: null, hidden: false },
    setInterval: () => 1,
    clearInterval: () => {},
    performance: { now: () => 0 },
    innerHeight: 800,
    Set, Map, Array, Object, String, Number, Math, JSON,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(script, sandbox, { filename: 'activity-view.js' });
  const { Timeline, ActivityView } = sandbox.AieyraActivity;

  // Timeline resets read state when only detail_code changes.
  const tl = new Timeline();
  tl.ingest({
    items: [{ id: 'op-1', sequence: 1, revision: 1, tool: 'browser', action: 'click', state: 'completed', detail_code: 'human_control' }],
    cursor: 1,
  });
  tl.advance(1000, ['op-1'], true);
  tl.advance(1300, ['op-1'], true);
  tl.advance(1600, ['op-1'], true);
  tl.advance(1900, ['op-1'], true);
  tl.advance(2200, ['op-1'], true);
  tl.advance(2500, ['op-1'], true);
  tl.advance(2800, ['op-1'], true);
  assert.equal(tl.collapsed(tl.items.get('op-1')), true);
  tl.ingest({
    items: [{ id: 'op-1', sequence: 1, revision: 2, tool: 'browser', action: 'click', state: 'completed', detail_code: 'observed_again' }],
    cursor: 2,
  });
  assert.equal(tl.collapsed(tl.items.get('op-1')), false, 'detail_code change must reset collapsed read state');

  // ActivityView renders localized detail_code text even when raw item.detail is absent.
  const root = makeEl('div');
  const view = new ActivityView(root);
  const row = view.row({ id: 'op-2', sequence: 2, revision: 1, tool: 'browser', action: 'click', state: 'blocked', detail_code: 'snapshot_required' });
  const allText = [];
  (function walk(node) {
    if (node.textContent) allText.push(node.textContent);
    for (const c of node.children || []) walk(c);
  })(row);
  assert.ok(allText.some((t) => t.includes('重新读取页面')), `expected localized snapshot_required message, got ${JSON.stringify(allText)}`);
  view.destroy();
});
