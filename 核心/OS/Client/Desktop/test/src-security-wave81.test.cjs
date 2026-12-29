'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const agentConnections = require('../src/agent-connections.cjs');
const appearance = require('../src/appearance-settings.cjs');
const api = require('../src/api.cjs');
const zoom = require('../src/interface-zoom.cjs');
const { createProgramRuntime } = require('../../../Program/runtime/desktop.cjs');

test('system-settings blocks connection_id base_url hijack in probe and cross-origin overwrite in configure (P0 F82-1)', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/system-settings.cjs'), 'utf8');
  assert.match(src, /指定已有连接时不能修改接口地址/);
  assert.match(src, /previousConnection\.base_url!==profile\.base_url\|\|previousConnection\.provider!==profile\.provider/);
});

test('agent-connections strips prior origin keys on cross-origin base_url change and validates history/name (P0 F82-2)', () => {
  const state = {
    provider_connections: [
      {
        id: 'conn-1',
        name: 'Origin A',
        provider: 'custom',
        base_url: 'https://a.example.com/v1',
        api_key: 'sk-old-secret',
        api_key_history: ['sk-old-secret', 'sk-older-secret'],
        request_timeout_seconds: 300,
      },
    ],
    api_profiles: [],
  };

  // Cross-origin URL update must NOT carry over sk-old-secret into api_key_history
  const next = agentConnections.update(
    state,
    {
      connection_id: 'conn-1',
      patch: { base_url: 'https://b.example.com/v1', api_key: 'sk-new-secret' },
    },
    false
  );
  const conn = next.provider_connections.find((c) => c.id === 'conn-1');
  assert.equal(conn.base_url, 'https://b.example.com/v1');
  assert.deepEqual(conn.api_key_history, ['sk-new-secret']);

  // Explicit api_key_history smuggling old-origin secret across origins must be rejected
  assert.throws(
    () =>
      agentConnections.update(
        state,
        {
          connection_id: 'conn-1',
          patch: {
            base_url: 'https://b.example.com/v1',
            api_key: 'sk-new-secret',
            api_key_history: ['sk-new-secret', 'sk-old-secret'],
          },
        },
        false
      ),
    /不能沿用旧站点密钥/
  );

  // Control characters in name or history must be rejected
  assert.throws(
    () =>
      agentConnections.update(
        state,
        { connection_id: 'conn-1', patch: { name: 'bad\x07name' } },
        false
      ),
    /名称需为/
  );
  assert.throws(
    () =>
      agentConnections.update(
        state,
        { connection_id: 'conn-1', patch: { api_key_history: ['sk-ok', 'sk-bad\r\n'] } },
        false
      ),
    /有效历史密钥/
  );
});

test('appearance-settings blocks UNC/URI background_image, non-object patch, and >64 font_axes (P0 F82-3)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w81-appear-'));
  const prevRoot = process.env.AIEYRA_ROOT;
  try {
    const settingsDir = path.join(dir, 'Terminal', 'runtime', 'settings');
    fs.mkdirSync(settingsDir, { recursive: true });
    const file = path.join(settingsDir, 'settings.json');
    const initial = JSON.stringify({ profiles: { defaults: {}, list: [] }, schemes: [] }, null, 2);
    fs.writeFileSync(file, initial);
    process.env.AIEYRA_ROOT = dir;

    const ver = appearance.read().version;
    assert.throws(() => appearance.update(['not-object'], ver), /外观修改内容须为对象/);
    assert.throws(
      () => appearance.update({ background_image: '\\\\attacker.test\\share\\bg.png' }, ver),
      /无效外观参数：background_image/
    );
    assert.throws(
      () => appearance.update({ background_image: 'https://evil.test/bg.png' }, ver),
      /无效外观参数：background_image/
    );
    assert.throws(
      () => appearance.update({ background_image: 'file:///C:/bg.png' }, ver),
      /无效外观参数：background_image/
    );
    const tooManyAxes = Object.fromEntries(Array.from({ length: 65 }, (_, i) => [String(1000 + i), 1]));
    assert.throws(
      () => appearance.update({ font_axes: tooManyAxes }, ver),
      /无效外观参数：font_axes/
    );
    // desktopWallpaper keyword remains allowed
    const updated = appearance.update({ background_image: 'desktopWallpaper' }, ver);
    assert.equal(updated.ok, true);
    assert.equal(updated.settings.background_image, 'desktopWallpaper');
  } finally {
    if (prevRoot === undefined) delete process.env.AIEYRA_ROOT;
    else process.env.AIEYRA_ROOT = prevRoot;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('api.cjs listModels rejects plaintext non-loopback HTTP, credentials in URL, and uses x-goog-api-key for Google (F82-4)', async () => {
  const origFetch = global.fetch;
  let calls = [];
  global.fetch = async (url, opts) => {
    calls.push({ url, opts });
    return new Response(JSON.stringify({ data: [{ id: 'gemini-2.5-pro' }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  try {
    await assert.rejects(() => api.listModels({ base_url: 'http://example.com/v1', api_key: 'sk-test' }));
    await assert.rejects(() => api.listModels({ base_url: 'https://user:pass@example.com/v1', api_key: 'sk-test' }));
    await assert.rejects(() => api.listModels({ base_url: 'https://example.com/v1', api_key: 'sk-bad\r\nkey' }));
    assert.equal(calls.length, 0);

    const models = await api.listModels({
      base_url: 'https://generativelanguage.googleapis.com/v1beta/openai',
      api_key: 'AIzaSyFakeKey',
    });
    assert.equal(models.length, 1);
    assert.equal(calls[0].opts.headers['x-goog-api-key'], 'AIzaSyFakeKey');
    assert.equal(calls[0].opts.headers.Authorization, undefined);
  } finally {
    global.fetch = origFetch;
  }
});

test('interface-zoom backs up corrupt JSON before recovering and enforces size/symlink limits (F82-5)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w81-zoom-'));
  try {
    const file = path.join(dir, 'interface-preferences.json');
    const broken = '{"theme":"dark", broken';
    fs.writeFileSync(file, broken);
    zoom.writePreference(file, 1.25);
    // Clean recovery so zoom isn't permanently locked out (stage92 contract)
    assert.equal(zoom.readPreference(file), 1.25);
    // Original corrupt bytes must be preserved in an exclusive .corrupt.*.bak sibling file
    const backups = fs.readdirSync(dir).filter(name => name.startsWith('interface-preferences.json.corrupt.') && name.endsWith('.bak'));
    assert.equal(backups.length, 1);
    assert.equal(fs.readFileSync(path.join(dir, backups[0]), 'utf8'), broken);

    // Oversized preference file must still fail closed on both read and write
    const bigFile = path.join(dir, 'big.json');
    fs.writeFileSync(bigFile, '{"zoom":1,"pad":"' + 'a'.repeat(70000) + '"}');
    assert.throws(() => zoom.readPreference(bigFile), /Invalid interface preferences/);
    assert.throws(() => zoom.writePreference(bigFile, 1.1), /Invalid interface preferences/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Program/runtime/desktop.cjs blocks non-string/oversized executeJavaScript receipt bypass and fixes will-frame-navigate details.url (P0 F80-5)', async () => {
  const listeners = new Map();
  let nextExecResult = 'null';
  class FakeBrowserWindow {
    constructor() {
      this._destroyed = false;
      this.webContents = {
        session: {
          protocol: {
            isProtocolHandled: async () => false,
            handle: () => {},
            unhandle: async () => {},
          },
          setPermissionRequestHandler: () => {},
          setPermissionCheckHandler: () => {},
          on: () => {},
          removeListener: () => {},
        },
        setWindowOpenHandler: () => {},
        on: (ev, fn) => listeners.set(ev, fn),
        executeJavaScript: async () => nextExecResult,
      };
    }
    on() {}
    isDestroyed() { return this._destroyed; }
    destroy() { this._destroyed = true; }
    show() {}
    async loadURL() {}
  }

  const runtime = createProgramRuntime({
    BrowserWindow: FakeBrowserWindow,
    session: { fromPartition: () => ({}) },
    storageRoot: path.join(os.tmpdir(), 'w81-progrt-' + crypto.randomUUID()),
    offscreen: true,
  });
  try {
    await runtime.open({
      id: 'acme.app',
      name: 'TestApp',
      digest: 'd'.repeat(64),
      entry: 'index.html',
      mode: 'hybrid',
      operations: [{ id: 'ping' }],
      files: { 'index.html': Buffer.from('<h1>hi</h1>') },
      network: [],
    });

    // Electron 44 will-frame-navigate passes details object with details.url
    const frameGuard = listeners.get('will-frame-navigate');
    let preventedSame = false;
    frameGuard({ url: 'aieyra-resource://acme.app/sub.html', preventDefault: () => { preventedSame = true; } });
    assert.equal(preventedSame, false);

    let preventedCross = false;
    frameGuard({ url: 'https://evil.example/', preventDefault: () => { preventedCross = true; } });
    assert.equal(preventedCross, true);

    // Non-string array receipt bypass (overridden JSON.stringify returning [hugeString]) must fail
    nextExecResult = ['{"big":"' + 'A'.repeat(300000) + '"}'];
    const r1 = await runtime.invoke('acme.app', 'ping', {});
    assert.equal(r1.ok, false);

    // Multi-byte UTF-8 > 262144 bytes (even if JS UTF-16 .length <= 262144) must fail
    nextExecResult = JSON.stringify('中'.repeat(100000));
    const r2 = await runtime.invoke('acme.app', 'ping', {});
    assert.equal(r2.ok, false);

    // Normal valid receipt succeeds
    nextExecResult = JSON.stringify({ pong: true });
    const r3 = await runtime.invoke('acme.app', 'ping', {});
    assert.equal(r3.ok, true);
    assert.deepEqual(r3.result, { pong: true });
  } finally {
    runtime.shutdown();
  }
});
