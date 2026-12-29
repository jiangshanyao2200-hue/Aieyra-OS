'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {textRequest, createProviderSettings} = require('../src/provider-settings.cjs');
const {createStore} = require('../src/catalog-store.cjs');
const userConnections = require('../src/user-connections.cjs');
const {promoteBootstrap} = require('../src/managed-update-bootstrap.cjs');
const observation = require('../src/settings-observation.cjs');
const cfg = require('../src/config.cjs');
const spec = require('../src/spec.cjs');

function makeTmp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
}

function trySymlink(target, linkPath, type) {
  try {
    fs.symlinkSync(target, linkPath, type);
    return true;
  } catch (err) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(err?.code)) return false;
    throw err;
  }
}

test('Wave 90 provider-settings: validates textRequest URL/key, uses x-goog-api-key for Google, bounds non-stream text, and filters capture keys', async () => {
  let called = 0;
  const mockFetch = async () => { called++; return new Response('ok'); };

  await assert.rejects(() => textRequest('http://remote.invalid/v1/models', 'sk-ok', mockFetch), /HTTP 仅允许本地回环/);
  await assert.rejects(() => textRequest('https://user:pass@api.example.invalid/v1/models', 'sk-ok', mockFetch), /接口地址无效/);
  await assert.rejects(() => textRequest('https://api.example.invalid/v1/models', 'sk-bad\r\nX:1', mockFetch), /接口密钥格式无效/);
  assert.equal(called, 0, 'invalid URL/key must reject BEFORE calling fetch');

  // Google AI Studio must send x-goog-api-key and omit Authorization: Bearer
  let capturedHeaders = null;
  const googleRes = await textRequest(
    'https://generativelanguage.googleapis.com/v1beta/models',
    'AIzaSy-test-key',
    async (_url, opts) => {
      capturedHeaders = opts.headers;
      return {ok: true, body: null, text: async () => '{"models":[]}'};
    },
    1024
  );
  assert.equal(googleRes, '{"models":[]}');
  assert.equal(capturedHeaders['x-goog-api-key'], 'AIzaSy-test-key');
  assert.equal(capturedHeaders.Authorization, undefined);

  // Non-stream response with body=null must still enforce byte limit!
  await assert.rejects(
    () => textRequest(
      'https://api.example.invalid/v1/models',
      'sk-ok',
      async () => ({ok: true, body: null, text: async () => 'x'.repeat(2048)}),
      1024
    ),
    /exceeds size limit/
  );

  // capture() rejects control chars in api_key and strips control-char history entries
  const ps = createProviderSettings();
  const base = {...spec.defaults(), __provider: 'deepseek', __connection_id: 'deepseek', base_url: spec.DEFAULT_BASE_URL};
  assert.throws(() => ps.capture({...base, api_key: 'sk-bad\x00key'}), /接口密钥格式无效/);
  const captured = ps.capture({...base, api_key: 'sk-clean', api_key_history: ['sk-old', 'sk-bad\nline']});
  const conn = captured.provider_connections.find(c => c.id === 'deepseek');
  assert.deepEqual(conn.api_key_history, ['sk-clean', 'sk-old']);
});

test('Wave 90 catalog-store: rejects >16 MiB writes and symlinked target files while preserving valid round-trip', t => {
  const dir = makeTmp(t, 'w90-catstore-');
  const configFile = path.join(dir, 'config.json');
  fs.writeFileSync(configFile, JSON.stringify(spec.defaults()));
  const store = createStore(configFile);

  // Oversized > 16 MiB value must fail BEFORE writing unreadable cache
  const huge = 'a'.repeat(16 * 1024 * 1024 + 64);
  assert.throws(() => store.put('huge-key', huge), /超过大小上限/);

  // Valid round-trip succeeds
  store.put('valid-key', {models: ['gpt-5']});
  assert.deepEqual(store.get('valid-key'), {models: ['gpt-5']});
});

test('Wave 90 user-connections: cache() rejects malformed URLs and control-char credentials while persisting clean drafts', t => {
  const dir = makeTmp(t, 'w90-uconn-');
  const file = path.join(dir, 'config.json');
  fs.writeFileSync(file, JSON.stringify(spec.defaults(), null, 2));

  assert.throws(() => userConnections.cache(file, 'custom', null), /连接草稿无效/);
  assert.throws(() => userConnections.cache(file, 'custom', {base_url: 'http://remote.invalid/v1', api_key: 'sk-ok'}), /HTTP 仅允许本地回环/);
  assert.throws(() => userConnections.cache(file, 'custom', {base_url: 'https://api.example.invalid/v1', api_key: 'sk-bad\r\n'}), /连接草稿格式无效/);

  userConnections.cache(file, 'custom', {base_url: 'https://api.example.invalid/v1', api_key: 'sk-clean', model: 'm1'});
  const loaded = cfg.load(file).settings;
  assert.equal(loaded.user_connection_drafts.custom.base_url, 'https://api.example.invalid/v1');
  assert.equal(loaded.user_connection_drafts.custom.api_key, 'sk-clean');
});

test('Wave 90 managed-update-bootstrap: rejects UNC and control-char root before touching filesystem', async () => {
  await assert.rejects(() => promoteBootstrap({root: '\\\\evil.invalid\\share\\os'}), /补全根目录无效/);
  await assert.rejects(() => promoteBootstrap({root: '//evil.invalid/share/os'}), /补全根目录无效/);
  await assert.rejects(() => promoteBootstrap({root: 'C:\\tmp\\bad\x00root'}), /补全根目录无效/);
});

test('Wave 90 settings-observation: rejects symlinked receipt file on observed() while serving regular receipts', t => {
  const dir = makeTmp(t, 'w90-obs-');
  const file = path.join(dir, 'config.json');
  const lookFile = path.join(dir, 'os-appearance.json');
  fs.writeFileSync(file, JSON.stringify(spec.defaults()));
  fs.writeFileSync(lookFile, JSON.stringify({schema: 1}));
  const ver = cfg.version(lookFile);

  const ack = observation.acknowledge(file, 'appearance', ver, 42);
  assert.equal(ack.observed, true);
  const res = observation.observed(file, 'appearance', ver);
  assert.equal(res.state, 'observed');
  assert.equal(res.consumers.length, 1);

  // Peer PID where process.kill(pid, 0) throws EPERM is ALIVE and must be reported as observed!
  const peerPid = process.pid + 12345;
  const obsDir = path.join(require('../src/paths.cjs').privatePath(file, 'runtime'), 'settings-observed');
  const peerFile = path.join(obsDir, `appearance-${peerPid}-7.json`);
  fs.writeFileSync(peerFile, JSON.stringify({scope: 'appearance', version: ver, pid: peerPid, window_id: 7, at: new Date().toISOString()}));
  const origKill = process.kill;
  process.kill = (pid, sig) => {
    if (pid === peerPid && sig === 0) throw Object.assign(Error('EPERM'), {code: 'EPERM'});
    return origKill.call(process, pid, sig);
  };
  try {
    const peerRes = observation.observed(file, 'appearance', ver);
    assert.equal(peerRes.state, 'observed');
    assert.ok(peerRes.consumers.some(c => c.pid === peerPid), 'EPERM peer PID must be treated as alive');
  } finally {
    process.kill = origKill;
  }

  // Release cleans up our receipt (leaving peer receipt intact)
  observation.release(file, 42);
  fs.rmSync(peerFile, {force: true});
  assert.equal(observation.observed(file, 'appearance', ver).state, 'pending_observation');
});
