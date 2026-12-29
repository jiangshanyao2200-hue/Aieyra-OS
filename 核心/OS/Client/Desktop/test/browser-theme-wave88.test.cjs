'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const {once, EventEmitter} = require('node:events');

const {startSocksProxy} = require('../../../Program/official/browser/service/browser-socks-proxy.cjs');
const {targetPoint, keyTarget} = require('../../../Program/official/browser/service/browser-actions.cjs');
const {observe} = require('../../../Program/official/browser/service/browser-semantics.cjs');
const {collect} = require('../../../Program/official/browser/service/browser-plugins.cjs');
const {installThemeRecovery} = require('../../../Theme/runtime/recovery.cjs');

test('Wave 88 browser-socks-proxy: isolates HTTP upstream sockets across proxies (agent:false) without globalAgent cross-reuse', async t => {
  // Two distinct origin backends representing Profile A's exit vs Profile B's exit
  const serverA = http.createServer((req, res) => { res.writeHead(200); res.end('EXIT_A'); });
  const serverB = http.createServer((req, res) => { res.writeHead(200); res.end('EXIT_B'); });
  serverA.listen(0, '127.0.0.1');
  serverB.listen(0, '127.0.0.1');
  await Promise.all([once(serverA, 'listening'), once(serverB, 'listening')]);
  const portA = serverA.address().port;
  const portB = serverB.address().port;

  let dialsA = 0, dialsB = 0;
  const bridgeA = await startSocksProxy(
    {proxy: 'socks5://127.0.0.1:1080', proxy_auth: {username: 'uA', password: 'pA'}},
    async () => {
      dialsA++;
      const socket = net.connect(portA, '127.0.0.1');
      await once(socket, 'connect');
      return {socket};
    }
  );
  const bridgeB = await startSocksProxy(
    {proxy: 'socks5://127.0.0.1:1081', proxy_auth: {username: 'uB', password: 'pB'}},
    async () => {
      dialsB++;
      const socket = net.connect(portB, '127.0.0.1');
      await once(socket, 'connect');
      return {socket};
    }
  );
  t.after(async () => {
    bridgeA.close();
    bridgeB.close();
    await Promise.all([
      new Promise(r => serverA.close(r)),
      new Promise(r => serverB.close(r)),
    ]);
  });

  function sendProxyGet(bridge, targetUrl) {
    const auth = 'Basic ' + Buffer.from(bridge.auth.username + ':' + bridge.auth.password).toString('base64');
    return new Promise((resolve, reject) => {
      const req = http.request({
        host: '127.0.0.1',
        port: bridge.port,
        path: targetUrl,
        method: 'GET',
        agent: false,
        headers: {'Proxy-Authorization': auth, Host: 'shared-dest.example'},
      }, res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve({status: res.statusCode, body: Buffer.concat(chunks).toString('utf8')}));
      });
      req.once('error', reject);
      req.end();
    });
  }

  // Request IDENTICAL host:port through Profile A then Profile B!
  // Without agent:false, Node's globalAgent keep-alive pool would reuse Profile A's socket for Profile B!
  const resA = await sendProxyGet(bridgeA, 'http://shared-dest.example:80/check');
  const resB = await sendProxyGet(bridgeB, 'http://shared-dest.example:80/check');
  assert.equal(resA.status, 200);
  assert.equal(resA.body, 'EXIT_A');
  assert.equal(resB.status, 200);
  assert.equal(resB.body, 'EXIT_B', 'Profile B MUST route through Proxy B, never reuse Profile A globalAgent socket');
  assert.equal(dialsA, 1);
  assert.equal(dialsB, 1);
});

test('Wave 88 browser-actions & browser-semantics: check name AND id independently and block shadow-DOM sensitive crop', () => {
  // Minimal DOM mock for targetPoint, keyTarget, and observe
  const makeEl = ({tag = 'INPUT', name = '', id = '', type = 'text', value = '', autocomplete = '', children = [], shadowChildren = null} = {}) => {
    const el = {
      tagName: tag,
      name,
      id,
      type,
      value,
      readOnly: false,
      isConnected: true,
      isContentEditable: false,
      hidden: false,
      scrollHeight: 20,
      clientHeight: 20,
      scrollWidth: 100,
      clientWidth: 100,
      parentElement: null,
      children,
      shadowRoot: shadowChildren ? {
        children: shadowChildren,
        querySelectorAll: () => shadowChildren,
        activeElement: null,
        elementFromPoint: () => null,
        host: null,
      } : null,
      getAttribute: k => (k === 'autocomplete' ? autocomplete : null),
      hasAttribute: () => false,
      getRootNode: () => ({getElementById: () => null, activeElement: el, host: null}),
      getBoundingClientRect: () => ({left: 10, top: 10, right: 110, bottom: 30, width: 100, height: 20}),
      getClientRects: () => [{width: 100, height: 20}],
      closest: () => null,
      contains: other => other === el,
      querySelector: () => null,
      querySelectorAll: () => children,
      matches(sel) {
        if (sel.includes('input[type=password]') && tag === 'INPUT' && type === 'password') return true;
        if (sel.includes('[autocomplete*=password]') && autocomplete.includes('password')) return true;
        if (sel.includes('input:not([type])') && tag === 'INPUT') return true;
        if (sel.includes(',input,') && tag === 'INPUT') return true;
        return false;
      },
    };
    if (el.shadowRoot) el.shadowRoot.host = el;
    return el;
  };

  const prev = {
    validate: globalThis.__aieyraValidate,
    handoff: globalThis.__aieyraHandoff,
    hit: globalThis.__aieyraHit,
    innerWidth: globalThis.innerWidth,
    innerHeight: globalThis.innerHeight,
    document: globalThis.document,
    window: globalThis.window,
    location: globalThis.location,
    getComputedStyle: globalThis.getComputedStyle,
    watching: globalThis.__aieyraWatchingEdits,
  };
  try {
    globalThis.innerWidth = 1000;
    globalThis.innerHeight = 800;
    globalThis.__aieyraHandoff = () => undefined;
    globalThis.__aieyraHit = () => true;
    globalThis.window = {focus() {}};
    globalThis.location = {href: 'https://example.test/'};
    globalThis.getComputedStyle = () => ({display: 'block', visibility: 'visible', overflowX: 'visible', overflowY: 'visible'});

    // Bypass attempt: benign name="field1", sensitive id="api_key"
    const apiKeyInput = makeEl({name: 'field1', id: 'api_key', value: 'sk-live-secret'});
    globalThis.__aieyraValidate = () => apiKeyInput;
    assert.throws(() => targetPoint({element_id: 0, revision: 1}), /Sensitive field/);

    // keyTarget must also reject name="field1", id="api_key"
    globalThis.document = {
      title: 'Test',
      activeElement: apiKeyInput,
      body: {innerText: ''},
      addEventListener() {},
      querySelectorAll: () => [apiKeyInput],
    };
    assert.throws(() => keyTarget(), /Sensitive field/);

    // observe() must redact value to '[password]' and flag login handoff even when name="field1", id="api_key"
    const obs = observe({navi: true, revision: 2, offset: 0, limit: 10, text_offset: 0, text_limit: 100});
    assert.equal(obs.elements.length, 1);
    assert.equal(obs.elements[0].value, '[password]');
    assert.equal(obs.elements[0].needs_user, 'login');

    // crop must reject container holding sensitive input inside an open shadow root
    globalThis.__aieyraHit = () => true;
    const shadowSecret = makeEl({name: 'f2', id: 'user_password', value: 'pw'});
    const container = makeEl({tag: 'DIV', shadowChildren: [shadowSecret]});
    globalThis.__aieyraValidate = () => container;
    assert.throws(() => targetPoint({element_id: 0, revision: 1, crop: true}), /Protected content in region/);

    // Positive counterexample: ordinary benign container crop succeeds
    const benignChild = makeEl({name: 'search', id: 'query', value: 'hello'});
    const cleanBox = makeEl({tag: 'DIV', children: [benignChild]});
    globalThis.__aieyraValidate = () => cleanBox;
    const rect = targetPoint({element_id: 0, revision: 1, crop: true});
    assert.deepEqual(rect, {x: 10, y: 10, width: 100, height: 20});
  } finally {
    globalThis.__aieyraValidate = prev.validate;
    globalThis.__aieyraHandoff = prev.handoff;
    globalThis.__aieyraHit = prev.hit;
    globalThis.innerWidth = prev.innerWidth;
    globalThis.innerHeight = prev.innerHeight;
    globalThis.document = prev.document;
    globalThis.window = prev.window;
    globalThis.location = prev.location;
    globalThis.getComputedStyle = prev.getComputedStyle;
    globalThis.__aieyraWatchingEdits = prev.watching;
  }
});

test('Wave 88 browser-plugins: finally restore never masks primary error or aborts already-completed read at deadline', async () => {
  const code = {
    schema: 'aieyra.browser.plugin/1',
    id: 'navi.test',
    version: '1.0.0',
    origin: 'https://fixture.invalid',
    table: 'T',
    columns: ['k', 'v'],
    maxRows: 100,
    tools: [{op: 'count', column: null, groupBy: null}],
  };

  // Case 1: primary error (row_identity_changed) occurs, and clock crosses 15s deadline BEFORE finally restore
  let clock = 0;
  let step = 0;
  let nowCalls = 0;
  const ops = [];
  await assert.rejects(
    collect(code, async ({op}) => {
      ops.push(op);
      if (op === 'next') return {changed: true};
      step++;
      if (step === 1) return {range: '0', rows: [{id: 1, cells: ['a', '1']}], total: 2, original: 5, bottom: false};
      return {range: '1', rows: [{id: 1, cells: ['a', 'CHANGED']}], total: 2, original: 5, bottom: true};
    }, () => {}, () => {
      nowCalls++;
      // Calls 1..7 happen during init + step 1 read/next + step 2 read (before row_identity_changed throws);
      // call 8 happens inside finally!
      return nowCalls >= 8 ? 15000 : clock;
    }),
    /row_identity_changed/,
    'primary error must NOT be masked by timeout in finally restore'
  );
  assert.ok(!ops.includes('restore'), 'must not run restore once deadline exceeded on error');

  // Case 2: complete read finishes right as clock hits 15s before finally restore -> completed result survives
  let nowCalls2 = 0;
  const res = await collect(code, async ({op}) => {
    if (op === 'read') {
      return {range: '0', rows: [{id: 1, cells: ['a', '1']}], total: 1, original: 5, bottom: true};
    }
    return {restored: true};
  }, () => {}, () => {
    nowCalls2++;
    // Calls 1..3 cover init + read before/after; call 4 is inside finally restore!
    return nowCalls2 >= 4 ? 15000 : 0;
  });
  assert.equal(res.coverage, 'complete');
  assert.equal(res.rows_read, 1);
});

test('Wave 88 Theme recovery: ignores untrusted http/https webContents and catches store.update errors safely', () => {
  const app = new EventEmitter();
  let updates = 0;
  let throwOnUpdate = false;
  const store = {
    read: () => ({ok: true, version: 'v1', settings: {layout_theme: 'custom', theme_css: 'body{}'}}),
    update: () => {
      updates++;
      if (throwOnUpdate) throw Error('lock_busy');
    },
  };
  const detach = installThemeRecovery(app, store);
  try {
    const f12 = {type: 'keyDown', key: 'F12', control: true, shift: true, alt: false, meta: false};

    // Untrusted web page must NEVER trigger global theme reset
    const webTab = Object.assign(new EventEmitter(), {getURL: () => 'https://untrusted.example/', isOffscreen: () => false});
    app.emit('web-contents-created', null, webTab);
    let prevented = false;
    webTab.emit('before-input-event', {preventDefault: () => { prevented = true; }}, f12);
    assert.equal(updates, 0);
    assert.equal(prevented, false);

    // Offscreen rasterizer must NEVER trigger global theme reset
    const offscreen = Object.assign(new EventEmitter(), {getURL: () => 'file:///E:/OS/ui.html', isOffscreen: () => true});
    app.emit('web-contents-created', null, offscreen);
    offscreen.emit('before-input-event', {preventDefault: () => {}}, f12);
    assert.equal(updates, 0);

    // Trusted local OS file:// page triggers reset cleanly
    const osPage = Object.assign(new EventEmitter(), {getURL: () => 'file:///E:/OS/index.html', isOffscreen: () => false});
    app.emit('web-contents-created', null, osPage);
    let osPrevented = false;
    osPage.emit('before-input-event', {preventDefault: () => { osPrevented = true; }}, f12);
    assert.equal(osPrevented, true);
    assert.equal(updates, 1);

    // Store throw inside before-input-event must NOT crash Electron main process
    throwOnUpdate = true;
    assert.doesNotThrow(() => {
      osPage.emit('before-input-event', {preventDefault: () => {}}, f12);
    });
    assert.equal(updates, 2);
  } finally {
    detach();
  }
});
