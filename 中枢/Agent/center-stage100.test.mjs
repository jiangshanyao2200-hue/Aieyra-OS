import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { sanitizeConfigObject, assertNoSecretLeaks } from './config-sanitizer.mjs';
import { planSmartVerification } from '../AIDEBUG/subsystem-index.mjs';
import { ecosystemVerifyAsync } from './ecosystem.mjs';
import { BrainGateway, BrainGatewayClient } from './brain-gateway.mjs';
import { createCenterMcpServer } from './mcp-server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const require = createRequire(import.meta.url);
const { createCenterBridge } = require('../../核心/OS/Client/Desktop/host/center-bridge.cjs');

test('config-sanitizer scrubs deeply nested secrets, Google AIza/Basic/userinfo URLs, and blocks JSON-escaped leak bypass', () => {
  const escapedSecret = 'top"secret\\line\nvalue';
  const raw = {
    provider_connections: [{ id: 'c1', api_key: 'sk-real-conn-12345678', base_url: 'https://api.example.com/v1' }],
    mcp_servers: {
      remote: {
        url: 'https://alice:SuperPass99@mcp.internal.example/sse?api_key=AIzaSyDummyGoogleKey1234567890123456',
        headers: { Authorization: 'Basic dXNlcjpwYXNzMTIzNDU=' },
        secret_token: escapedSecret,
      },
    },
    extra_body: {
      nested_note: 'contains AIzaSy' + 'X'.repeat(33),
    },
  };

  const out = sanitizeConfigObject(raw, { gatewayOrigin: 'http://127.0.0.1:18080' });
  assert.equal(out.ok, true);
  assert.equal(out.stats.zeroLeakVerified, true);
  assert.equal(out.serialized.includes('SuperPass99'), false);
  assert.equal(out.serialized.includes('AIzaSy'), false);
  assert.equal(out.serialized.includes('dXNlcjpwYXNzMTIzNDU='), false);
  assert.equal(out.serialized.includes('mcp.internal.example'), false);

  // Direct test: assertNoSecretLeaks must catch JSON-escaped secrets containing quotes/backslashes/newlines
  const leakyObj = { payload: escapedSecret };
  assert.throws(
    () => assertNoSecretLeaks(JSON.stringify(leakyObj), [escapedSecret]),
    (err) => err && err.code === 'SANITIZER_LEAK_DETECTED'
  );
});

test('subsystem-index and ecosystemVerifyAsync block .. path traversal out of repo', async (t) => {
  const plan = planSmartVerification(['核心/OS/x/../../../outside/evil.go', '../outside/a.go', '/etc/passwd']);
  assert.deepEqual(plan.goPackages, []);

  const prevLocalAppData = process.env.LOCALAPPDATA;
  if (!prevLocalAppData) {
    const tmpLocal = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage100-local-'));
    process.env.LOCALAPPDATA = tmpLocal;
    t.after(() => {
      delete process.env.LOCALAPPDATA;
      fs.rmSync(tmpLocal, { recursive: true, force: true });
    });
  }

  const res = await ecosystemVerifyAsync(['核心/OS/x/../../../outside/evil.go'], { run: true, stage: 'syntax' });
  assert.equal(res.status, 'rejected');
  assert.equal(res.ok, false);
  assert.equal(res.results.length, 0);
  assert.deepEqual(res.rejectedTargets, ['核心/OS/x/../../../outside/evil.go']);
});

test('BrainGateway consumes queued script faults in auto mode and resumes auto replies cleanly', async (t) => {
  const gw = new BrainGateway({ mode: 'auto' });
  const info = await gw.start();
  t.after(() => gw.stop());

  const client = new BrainGatewayClient({ origin: info.origin, token: info.token });
  await client.setMode({
    mode: 'auto',
    script: [{ fault: { status: 503 } }],
    replace_script: true,
  });

  // First model turn must receive injected 503 fault
  const r1 = await fetch(`${info.origin}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer sk-test-dummy-1234' },
    body: JSON.stringify({ model: 'test-model', messages: [{ role: 'user', content: 'hi' }] }),
  });
  assert.equal(r1.status, 503);

  // Second turn must seamlessly fall back to auto 200 OK
  const r2 = await fetch(`${info.origin}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer sk-test-dummy-1234' },
    body: JSON.stringify({ model: 'test-model', messages: [{ role: 'user', content: 'hi again' }] }),
  });
  assert.equal(r2.status, 200);
});

test('center-bridge supports center_observe_live(aspect=modules) and mcp-server validates schemas & aligned center_diff_evidence', async (t) => {
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage100-prof-'));
  t.after(() => fs.rmSync(tmpProfile, { recursive: true, force: true }));

  const bridge = createCenterBridge({
    root: path.join(REPO_ROOT, '核心/OS'),
    config: path.join(tmpProfile, 'config.json'),
    edition: { can: () => true },
    authorizeSession: async () => true,
    programView: () => ({ modules: { home: { open: true } } }),
  });
  const modRes = await bridge.call('_center', { tool: 'center_observe_live', args: { aspect: 'modules' } }, 'test');
  assert.equal(modRes.ok, true);
  assert.equal(modRes.data.aspect, 'modules');
  assert.equal(modRes.data.degraded_fallback, false);
  assert.deepEqual(modRes.data.modules, { modules: { home: { open: true } } });

  const mcp = createCenterMcpServer({ profileDir: tmpProfile, enableSandbox: true, repoRoot: REPO_ROOT });
  t.after(() => mcp.close());

  // Aligned center_diff_evidence accepts current_run & baseline_run without schema rejection
  const diffResp = await mcp.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/call',
    params: { name: 'center_diff_evidence', arguments: { current_run: 'latest', reproduced: false } },
  });
  assert.ok(diffResp.result);
  assert.notEqual(diffResp.result.structuredContent?.code, 'INVALID_ARGUMENTS');

  // Invalid unknown property is rejected by callTool schema validation
  const badResp = await mcp.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'center_observe_live', arguments: { aspect: 'overview', unknown_param: 123 } },
  });
  assert.equal(badResp.result.isError, true);
  assert.equal(badResp.result.structuredContent.code, 'INVALID_ARGUMENTS');
});

test('center-worker caps rapid exit-75 upgrade loops instead of spinning infinitely', async () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, '核心/OS/Client/Desktop/host/center-worker.cjs'), 'utf8');
  assert.match(src, /upgradeRestarts/);
  assert.match(src, /upgrade-loop-75/);
});
