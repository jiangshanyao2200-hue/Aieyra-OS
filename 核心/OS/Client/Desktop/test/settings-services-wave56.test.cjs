'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const bailian = require('../src/bailian.cjs');
const systemSettings = require('../src/system-settings.cjs');
const { createService } = require('../src/service.cjs');
const cfg = require('../src/config.cjs');
const spec = require('../src/spec.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('bailian.matches aligns with Go VerifiedBailianEndpoint by rejecting empty query/fragment, backslash, and control chars', () => {
  assert.equal(bailian.matches('https://dashscope.aliyuncs.com/compatible-mode/v1'), true);
  assert.equal(bailian.matches('https://dashscope.aliyuncs.com/compatible-mode/v1/'), true);
  assert.equal(bailian.matches('https://ws-1.cn-beijing.maas.aliyuncs.com/compatible-mode/v1'), true);

  for (const bad of [
    'https://dashscope.aliyuncs.com/compatible-mode/v1?',
    'https://dashscope.aliyuncs.com/compatible-mode/v1#',
    'https://dashscope.aliyuncs.com\\compatible-mode/v1',
    'https://dashscope.aliyuncs.com/compatible-mode/v1\t',
    'https://dashscope.aliyuncs.com/compatible-mode/v1\x00',
    'https://dashscope.aliyuncs.com/compatible-mode/v1?x=1',
  ]) {
    assert.equal(bailian.matches(bad), false, `expected bailian.matches(${JSON.stringify(bad)}) === false`);
    assert.throws(() => bailian.assertEndpoint(bad), /百炼地址/);
  }
});

test('sera rejects unknown eyra_prompt section cleanly and blocks trailing ?/# in connection base_url', async (t) => {
  const root = makeTemp(t, 'sera-w56-');
  const cfgPath = path.join(root, 'Config', 'config.json');
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  const initial = {
    ...spec.defaults(),
    model_pool_version: 1,
    provider_connections: [
      { id: 'relay', name: 'Relay', provider: 'custom', base_url: 'https://relay.example.com', api_key: 'sk-relay-secret-1', api_key_history: ['sk-relay-secret-1'], request_timeout_seconds: 300 },
    ],
    api_profiles: [
      { id: 'm1', connection_id: 'relay', provider: 'custom', base_url: 'https://relay.example.com', adapter: 'openai', protocol: 'responses', model: 'gpt-test', context_window: 128000 },
    ],
  };
  const saved = cfg.save(cfgPath, initial, 'missing');
  const sys = systemSettings.createSystemSettings(cfgPath);

  // Unknown eyra_prompt section returns structured domain error, not uncaught TypeError.
  const badSection = await sys.call('sera', { action: 'inspect', scope: 'eyra_prompt', resource: 'nonexistent' });
  assert.equal(badSection.ok, false);
  assert.match(badSection.error, /self.*work.*boundary|未知提示词分区/);

  // Trailing ? or # on connection base_url must be rejected by sera connectionEdit.
  const badUrl = await sys.call('sera', {
    action: 'validate',
    scope: 'connection',
    resource: 'relay',
    expected_version: saved.version,
    patch: { base_url: 'https://relay.example.com/v1?' },
  });
  assert.equal(badUrl.ok, false);
  assert.match(badUrl.error, /新服务地址/);
});

test('system-settings rejects control-char probe keys, non-object update patch, non-file choices store, and cancels error response bodies', async (t) => {
  const root = makeTemp(t, 'sys-w56-');
  const cfgPath = path.join(root, 'Config', 'config.json');
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  const saved = cfg.save(cfgPath, spec.defaults(), 'missing');
  const sys = systemSettings.createSystemSettings(cfgPath);

  // Non-object patch in action='update' must fail with domain error.
  await assert.rejects(() => sys.call('update', { patch: ['bad'], expected_version: saved.version }), /patch 必须为对象/);
  await assert.rejects(() => sys.call('update', { patch: 'bad', expected_version: saved.version }), /patch 必须为对象/);

  // Control chars in probe api_key must be rejected before fetch.
  await assert.rejects(() => systemSettings.probe({ base_url: 'https://api.example.com/v1', api_key: 'sk-bad\x00key' }), /有效接口密钥/);

  // Directory standing in for choiceFile must be rejected cleanly instead of EISDIR.
  const choiceFile = cfgPath + '.choices.json';
  fs.mkdirSync(choiceFile);
  await assert.rejects(() => sys.choice('pending', {}), /配置文件路径异常|模型选择记录文件无效/);
  fs.rmdirSync(choiceFile);

  // Verify request() cancels non-OK response body instead of leaking socket.
  const origFetch = global.fetch;
  let cancelled = false;
  global.fetch = async () => ({
    ok: false,
    status: 502,
    body: { cancel: async () => { cancelled = true; } },
  });
  t.after(() => { global.fetch = origFetch; });
  const res = await systemSettings.probe({ base_url: 'https://api.example.com/v1', api_key: 'sk-valid-key' });
  assert.equal(res.ok, false);
  assert.equal(cancelled, true, 'non-OK probe response body must be cancelled');
});

test('service.cjs redacts nested connection/profile/history secrets across error handlers', async (t) => {
  const root = makeTemp(t, 'svc-w56-');
  const cfgPath = path.join(root, 'Config', 'config.json');
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  const connSecret = 'sk-nested-connection-secret-9999';
  const histSecret = 'sk-old-history-secret-8888';
  cfg.save(cfgPath, {
    ...spec.defaults(),
    model_pool_version: 1,
    provider_connections: [
      { id: 'c1', name: 'C1', provider: 'custom', base_url: 'https://api.example.com/v1', api_key: connSecret, api_key_history: [histSecret], request_timeout_seconds: 300 },
    ],
    api_profiles: [],
  }, 'missing');

  const svc = createService(cfgPath);
  t.after(() => svc.close());
  // Trigger a pool:test error whose message would contain secret if injected in error or id path; verify pool:edit error redaction.
  const res = await svc.call('system:settings', {
    action: 'update',
    arguments: { patch: { [connSecret]: 1, [histSecret]: 2 } },
  });
  assert.equal(res.ok, false);
  const combined = JSON.stringify(res);
  assert.equal(combined.includes(connSecret), false, 'nested provider_connections api_key must be redacted');
  assert.equal(combined.includes(histSecret), false, 'nested api_key_history must be redacted');
});
