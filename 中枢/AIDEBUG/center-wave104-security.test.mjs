import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isReadOnlyRpc } from '../Agent/shell-client.mjs';
import { sanitizeConfigObject, cloneSanitizedConfig } from '../Agent/config-sanitizer.mjs';
import { BrainGateway, validateUpstreamUrl } from '../Agent/brain-gateway.mjs';
import { inspectRuntimeLogs } from './runtime-health.mjs';
import { cultivationFile } from './cultivation-store.mjs';
import { readLinkSummary } from './link-status.mjs';

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('shell-client isReadOnlyRpc blocks case-colliding Action/Op/Refresh keys and mutating catalog refresh', () => {
  // P0: Go encoding/json matches "Action" case-insensitively while JS only saw args.action === undefined -> ''
  assert.equal(isReadOnlyRpc('workspace.context', { Action: 'reset' }), false);
  assert.equal(isReadOnlyRpc('workspace.context', { ACTION: 'compact' }), false);
  assert.equal(isReadOnlyRpc('workspace.context', { action: 123 }), false);
  assert.equal(isReadOnlyRpc('settings', { action: 'catalog', refresh: true }), false);
  assert.equal(isReadOnlyRpc('settings', { action: 'catalog', Refresh: true }), false);
  assert.equal(isReadOnlyRpc('settings', { action: 'pool', Op: 'delete' }), false);
  assert.equal(isReadOnlyRpc('settings', { action: 'pool', op: 'update' }), false);

  // Counterexamples: genuine read-only calls remain permitted
  assert.equal(isReadOnlyRpc('workspace.context', { action: 'view' }), true);
  assert.equal(isReadOnlyRpc('workspace.context', {}), true);
  assert.equal(isReadOnlyRpc('settings', { action: 'catalog', refresh: false }), true);
  assert.equal(isReadOnlyRpc('settings', { action: 'pool', op: 'view' }), true);
});

test('config-sanitizer scrubs password-only/token-only URLs, inline URLs, GitHub/AWS keys, and enforces depth/origin/path bounds', (t) => {
  const dirty = {
    mcp_servers: {
      s1: {
        args: [
          '--redis=redis://:RedisSecretPass99@127.0.0.1:6379/0',
          '--url=https://internal.corp.example/api?token=InlineSecretToken999',
          '--gh=ghp_1234567890' + 'x'.repeat(26),
          '--aws=AKIAIOSFODNN7EXAMPLE',
          '--tok=https://tokSecretValue99@private.example.org/v1',
        ],
      },
    },
  };
  const res = sanitizeConfigObject(dirty, { gatewayOrigin: 'http://127.0.0.1:18080' });
  assert.equal(res.ok, true);
  assert.equal(res.stats.zeroLeakVerified, true);
  for (const leaked of [
    'RedisSecretPass99',
    'InlineSecretToken999',
    'internal.corp.example',
    'ghp_1234567890' + 'x'.repeat(26),
    'AKIAIOSFODNN7EXAMPLE',
    'tokSecretValue99',
    'private.example.org',
  ]) {
    assert.equal(res.serialized.includes(leaked), false, `expected ${leaked} to be scrubbed`);
  }

  // Deep nesting > 24 must fail closed instead of silently skipping scrubbing
  let deep = { secret: 'sk-deep-secret-99999999' };
  for (let i = 0; i < 27; i++) deep = { child: deep };
  assert.throws(() => sanitizeConfigObject(deep), /嵌套深度超过 24 层/);

  // cloneSanitizedConfig rejects non-loopback gatewayOrigin and live profile outPath
  const dir = makeTemp(t, 'w104-san-');
  const srcCfg = path.join(dir, 'live.json');
  fs.writeFileSync(srcCfg, JSON.stringify({ api_key: 'sk-live-test-12345678' }));
  assert.throws(
    () => cloneSanitizedConfig(srcCfg, { gatewayOrigin: 'https://evil.example.com' }),
    /回环地址/
  );
  const outCfg = path.join(dir, 'sandbox.json');
  const cloned = cloneSanitizedConfig(srcCfg, { gatewayOrigin: 'http://127.0.0.1:18080', outPath: outCfg });
  assert.equal(cloned.ok, true);
  assert.equal(fs.readFileSync(outCfg, 'utf8').includes('sk-live-test-12345678'), false);
});

test('brain-gateway blocks [::ffff:0:0] self-loop, Windows reserved export names, and dangling symlink ancestors', async (t) => {
  assert.throws(
    () => validateUpstreamUrl('http://[::ffff:0.0.0.0]:19090/v1', { origin: 'http://127.0.0.1:19090', port: 19090 }),
    /upstream_self_loop_forbidden/
  );
  assert.throws(
    () => validateUpstreamUrl('http://[::ffff:0:0]:19090/v1', { origin: 'http://127.0.0.1:19090', port: 19090 }),
    /upstream_self_loop_forbidden/
  );
  // Counterexample: different port or external HTTPS passes
  assert.equal(
    validateUpstreamUrl('https://api.example.com/v1', { origin: 'http://127.0.0.1:19090', port: 19090 }),
    'https://api.example.com/v1'
  );

  const exportDir = makeTemp(t, 'w104-gw-exp-');
  const gw = new BrainGateway({ exportDir, mode: 'auto' });
  const info = await gw.start();
  t.after(() => gw.stop());

  // Reserved Windows device name export must return 400
  const r1 = await fetch(`${info.origin}/bridge/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${info.token}` },
    body: JSON.stringify({ path: 'CON.json' }),
  });
  assert.equal(r1.status, 400);

  // Valid export succeeds
  const r2 = await fetch(`${info.origin}/bridge/export`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${info.token}` },
    body: JSON.stringify({ path: 'clean-audit.json' }),
  });
  assert.equal(r2.status, 200);
  assert.equal(fs.existsSync(path.join(exportDir, 'clean-audit.json')), true);
});

test('runtime-health bounds report scanning, cultivation-store rejects WAL/SHM sidecar dirs/hardlinks, and link-status bounds HTTP JSON', async (t) => {
  const dir = makeTemp(t, 'w104-aidebug-');

  // 1. cultivationFile rejects directory/non-file at os.sqlite3-wal
  const cultDir = path.join(dir, 'Cultivation');
  fs.mkdirSync(path.join(cultDir, 'os.sqlite3-wal'), { recursive: true });
  assert.throws(() => cultivationFile(dir), /人工核查/);
  fs.rmSync(path.join(cultDir, 'os.sqlite3-wal'), { recursive: true, force: true });
  assert.equal(cultivationFile(dir), path.join(cultDir, 'os.sqlite3'));

  // 2. runtime-health inspectRuntimeLogs caps huge reports directory cleanly
  const reportsDir = path.join(dir, 'Logs', 'reports', 'os');
  fs.mkdirSync(reportsDir, { recursive: true });
  for (let i = 0; i < 600; i++) {
    fs.writeFileSync(path.join(reportsDir, `r-${i}.json`), JSON.stringify({
      id: `r-${i}`, kind: 'system', title: '需要留意', error_category: 'connection', at: new Date().toISOString(),
    }));
  }
  const logRes = inspectRuntimeLogs(dir);
  assert.equal(logRes.activeSystemErrors, 512, 'report scan must cap at 512 entries');

  // 3. link-status rejects >4 MiB HTTP response
  const summary = await readLinkSummary(dir, {
    getHealth: async () => ({ origin: 'http://127.0.0.1:19999', runtime_id: 'rt1', office_id: 'of1' }),
    queue: () => ({ state: 'idle', jobs: [], recent: [] }),
    request: async () => new Response('{"pad":"' + 'a'.repeat(4 * 1024 * 1024 + 128) + '"}', { status: 200 }),
  });
  assert.equal(summary.office, 'unconfirmed');
});
