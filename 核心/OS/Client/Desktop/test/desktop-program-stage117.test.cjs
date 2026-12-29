'use strict';
// Stage 117 regression tests:
// - Program/runtime/desktop.cjs async DNS validation in webRequest.onBeforeRequest
// - official-account.cjs will-download (deduped) + portal will-attach-webview + dual-signature will-frame-navigate
// - main.cjs -> extensions.cjs -> program-agent-overlay.cjs shared haloStore propagation
const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');

const { createProgramRuntime } = require('../../../Program/runtime/desktop.cjs');
const { createOfficialAccount, ACCOUNT } = require('../host/official-account.cjs');

test('Program/runtime/desktop.cjs blocks DNS-rebound private IPs and ungranted origins in webRequest.onBeforeRequest and cleans up on close', async () => {
  let beforeReqHandler = null;
  let clearedOnBeforeRequest = false;
  let protocolHandler = null;
  const wcEvents = new Map();

  const fakeSession = {
    protocol: {
      isProtocolHandled: async () => false,
      handle: (_scheme, fn) => { protocolHandler = fn; },
    },
    setPermissionRequestHandler() {},
    setPermissionCheckHandler() {},
    on() {},
    removeListener() {},
    webRequest: {
      onBeforeRequest(fn) {
        if (fn === null) clearedOnBeforeRequest = true;
        else beforeReqHandler = fn;
      },
    },
  };

  class FakeWin extends EventEmitter {
    constructor() {
      super();
      this._destroyed = false;
      this.webContents = {
        session: fakeSession,
        setWindowOpenHandler() {},
        on(ev, fn) { wcEvents.set(ev, fn); },
      };
    }
    isDestroyed() { return this._destroyed; }
    async loadURL() {}
    show() {}
    destroy() { this._destroyed = true; this.emit('closed'); }
    close() { this.destroy(); }
  }

  let dnsMap = {
    'api.allowed.example': [{ address: '93.184.216.34', family: 4 }],
    'rebind.allowed.example': [{ address: '127.0.0.1', family: 4 }],
    'meta.allowed.example': [{ address: '169.254.169.254', family: 4 }],
    'mixed.allowed.example': [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.1', family: 4 }],
  };

  const runtime = createProgramRuntime({
    BrowserWindow: FakeWin,
    offscreen: true,
    lookup: async (host) => dnsMap[host] || [{ address: '127.0.0.1', family: 4 }],
  });

  const opened = await runtime.open({
    id: 'acme.demo',
    name: 'Demo',
    digest: 'a'.repeat(64),
    mode: 'human',
    entry: 'index.html',
    files: { 'index.html': Buffer.from('<h1>hi</h1>') },
    network: [
      'https://api.allowed.example',
      'https://rebind.allowed.example',
      'https://meta.allowed.example',
      'https://mixed.allowed.example',
    ],
  });
  assert.equal(opened.ok, true);
  assert.equal(typeof beforeReqHandler, 'function');
  assert.equal(typeof protocolHandler, 'function');

  const check = (url) => new Promise(resolve => beforeReqHandler({ url }, resolve));

  // Same-program resource, data:, blob:, about:blank allowed
  assert.deepEqual(await check('aieyra-resource://acme.demo/index.html'), { cancel: false });
  assert.deepEqual(await check('data:image/png;base64,AA=='), { cancel: false });
  assert.deepEqual(await check('about:blank'), { cancel: false });

  // Other program origin blocked
  assert.deepEqual(await check('aieyra-resource://other.app/secret.json'), { cancel: true });

  // Allowlisted public HTTPS origin resolving to public IP allowed
  assert.deepEqual(await check('https://api.allowed.example/v1/data'), { cancel: false });

  // Non-allowlisted origin or HTTP downgrade blocked
  assert.deepEqual(await check('https://ungranted.example/v1'), { cancel: true });
  assert.deepEqual(await check('http://api.allowed.example/v1'), { cancel: true });

  // Allowlisted origins whose DNS resolves to loopback / metadata / mixed private IP blocked
  assert.deepEqual(await check('https://rebind.allowed.example/admin'), { cancel: true });
  assert.deepEqual(await check('https://meta.allowed.example/latest/meta-data/'), { cancel: true });
  assert.deepEqual(await check('https://mixed.allowed.example/probe'), { cancel: true });

  // Shutting down runtime clears onBeforeRequest listener
  runtime.shutdown();
  assert.equal(clearedOnBeforeRequest, true);
});

test('official-account.cjs wires deduped will-download on accountSession and will-attach-webview + dual-sig will-frame-navigate on portal', (t) => {
  const downloadHandlers = [];
  const cookies = new EventEmitter();
  cookies.get = async () => [];
  const accountSession = {
    cookies,
    setPermissionRequestHandler() {},
    setPermissionCheckHandler() {},
    on(ev, fn) { if (ev === 'will-download') downloadHandlers.push(fn); },
  };
  const session = { fromPartition: () => accountSession };

  const acc1 = createOfficialAccount({ session });
  const acc2 = createOfficialAccount({ session });
  t.after(() => { acc1.close(); acc2.close(); });

  // will-download wired ONCE per session instance (WeakSet dedup) and cancels downloads
  assert.equal(downloadHandlers.length, 1);
  let dlPrevented = false;
  downloadHandlers[0]({ preventDefault() { dlPrevented = true; } });
  assert.equal(dlPrevented, true);

  // Structural check for portal.webContents will-attach-webview & dual-signature will-frame-navigate
  const src = fs.readFileSync(require.resolve('../host/official-account.cjs'), 'utf8');
  assert.match(src, /portal\.webContents\.on\('will-attach-webview',event=>event\.preventDefault\(\)\);/);
  assert.match(src, /portal\.webContents\.on\('will-frame-navigate',\(details,url\)=>\{const target=typeof url==='string'\?url:details\?\.url;if\(!allowed\(target\)\)details\.preventDefault\(\);\}\);/);
});

test('main.cjs -> extensions.cjs -> program-agent-overlay.cjs propagates shared haloStore to detached program overlays', () => {
  const mainSrc = fs.readFileSync(require.resolve('../host/main.cjs'), 'utf8');
  const extSrc = fs.readFileSync(require.resolve('../host/extensions.cjs'), 'utf8');
  const ovSrc = fs.readFileSync(require.resolve('../host/program-agent-overlay.cjs'), 'utf8');

  assert.match(mainSrc, /createExtensions\(\{[^\n]*\bhalo:haloStore\b/);
  assert.match(extSrc, /function createExtensions\(\{[^\n]*\bhalo=null\b/);
  assert.match(extSrc, /programShellCall\(\{record,args,invoke,electron,config,registerDrop,halo\}\)/);
  assert.match(ovSrc, /async function programShellCall\(\{record,args,invoke,electron,config,registerDrop,halo=null\}\)/);
  assert.match(ovSrc, /halo:halo\|\|require\('\.\.\/\.\.\/\.\.\/Halo\/runtime\/settings\.cjs'\)\.createHaloStore\(config\)/);
});
