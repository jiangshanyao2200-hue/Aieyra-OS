'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

const { createHandlers } = require('../host/module-dock.cjs');
const { createCenterBridge } = require('../host/center-bridge.cjs');
const { createResources } = require('../host/resources.cjs');
const { publishOffice } = require('../../../Program/official/link/product/desktop/public-office.cjs');

test('Wave 123 (L-2): module-dock enforces isolatedSandbox read-only fence on settings, mutating ui_walk, and destructive module_action while keeping launcher open/detach', () => {
  const calls = [];
  const baseOpts = {
    runtimeState: () => ({ catalog: [{ id: 'hub', title: 'Hub' }, { id: 'settings', title: 'Settings' }, { id: 'browser', title: 'Browser' }] }),
    runtimeAction: (p) => { calls.push(['module_action', p]); return { ok: true }; },
    uiWalk: (p) => { calls.push(['ui_walk', p]); return { ok: true }; },
    navigate: (m) => { calls.push(['navigate', m]); return { ok: true }; },
    uiAct: (p) => { calls.push(['ui_act', p]); return { ok: true }; },
    diagnostics: () => ({ ok: true }),
    uiObserve: () => ({ ok: true }),
    identity: () => ({ ok: true }),
    programCheck: () => ({ ok: true }),
    programCapture: () => ({ ok: true }),
    presence: () => ({}),
    hubQuery: () => ({ ok: true }),
  };

  const daily = createHandlers({ ...baseOpts, isolatedSandbox: false });
  assert.throws(() => daily.settings(), /只读观察/);
  assert.throws(() => daily.ui_walk({ action: 'navigation' }), /只读观察/);
  assert.throws(() => daily.ui_walk({ action: 'hub-profile' }), /只读观察/);
  assert.throws(() => daily.module_action({ module: 'browser', action: 'close' }), /只读观察/);
  assert.throws(() => daily.module_action({ module: 'browser', action: 'restart' }), /只读观察/);
  assert.throws(() => daily.module_action({ module: 'browser', action: 'dock' }), /只读观察/);

  // Counterexamples on daily instance: inventory ui_walk + launcher open/detach stay allowed.
  assert.deepEqual(daily.ui_walk({ action: 'inventory' }), { ok: true });
  assert.deepEqual(daily.module_action({ module: 'browser', action: 'open' }), { ok: true });
  assert.deepEqual(daily.module_action({ module: 'browser', action: 'detach' }), { ok: true });
  assert.deepEqual(daily.describe().ui_walk, ['inventory']);
  assert.deepEqual(daily.describe().module_action, ['open', 'detach']);

  // Counterexample on isolated sandbox: all actions allowed.
  const sandbox = createHandlers({ ...baseOpts, isolatedSandbox: true });
  assert.deepEqual(sandbox.settings(), { ok: true });
  assert.deepEqual(sandbox.ui_walk({ action: 'navigation' }), { ok: true });
  assert.deepEqual(sandbox.module_action({ module: 'browser', action: 'close' }), { ok: true });
});

test('Wave 123 (L-1): center-bridge blocks host-affecting sandbox RPCs and rejects hardlinked/oversized KB docs', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w123-cb-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const agentDir = path.join(tmp, '中枢', 'Agent');
  const kbDir = path.join(tmp, '中枢', 'AIDEBUG', '知识库');
  fs.mkdirSync(agentDir, { recursive: true });
  fs.mkdirSync(kbDir, { recursive: true });

  const runner = path.join(agentDir, 'sandbox-runner.mjs');
  fs.writeFileSync(runner, 'let sb; export function install(s){sb=s} export async function launchIsolatedShell(){return sb}');
  const mod = await import(pathToFileURL(runner).href);
  const rpcLog = [];
  mod.install({
    profileDir: tmp,
    desktop: { online: true },
    core: { call: async (action, params, opts) => { rpcLog.push({ action, params, opts }); return { ok: true, action }; } },
    close: async () => {},
  });

  // Hardlinked KB file must be rejected by readBoundedDoc in module_doc.
  const decoy = path.join(tmp, 'secret.md');
  const hardKb = path.join(kbDir, 'hardlinked.md');
  fs.writeFileSync(decoy, 'top secret');
  fs.linkSync(decoy, hardKb);
  const okKb = path.join(kbDir, 'normal.md');
  fs.writeFileSync(okKb, '# Normal doc\nSafe content');

  const bridge = createCenterBridge({
    root: path.join(tmp, '核心', 'OS'),
    edition: { can: () => true },
    coreCall: async () => [
      { program: 'center', program_session: { id: 'nova', state: 'running' } },
      { program: 'center_lab', program_session: { id: 'vex', state: 'running' } },
    ],
  });
  t.after(() => bridge.close());

  const start = await bridge.call('_center_lab', { tool: 'sandbox_lifecycle', args: { action: 'start' } }, 'vex');
  assert.equal(start.ok, true);
  const sid = start.data.sandbox_id;

  // Host-affecting RPCs MUST be blocked
  for (const blocked of ['workspace.computer', 'workspace.browser_bridge', 'workspace.community_bridge', 'tool_factory']) {
    const res = await bridge.call('_center_lab', { tool: 'sandbox_interact', args: { sandbox_id: sid, action: 'rpc', rpc_action: blocked } }, 'vex');
    assert.equal(res.ok, false);
    assert.equal(res.code, 'SANDBOX_RPC_BLOCKED');
  }
  // Mutating settings RPC MUST be blocked
  const mutSettings = await bridge.call('_center_lab', { tool: 'sandbox_interact', args: { sandbox_id: sid, action: 'rpc', rpc_action: 'settings', params: { action: 'save' } } }, 'vex');
  assert.equal(mutSettings.ok, false);
  assert.equal(mutSettings.code, 'SANDBOX_RPC_BLOCKED');

  // Counterexample: read-only health RPC succeeds with allowWrite=false
  const okRpc = await bridge.call('_center_lab', { tool: 'sandbox_interact', args: { sandbox_id: sid, action: 'rpc', rpc_action: 'health' } }, 'vex');
  assert.equal(okRpc.ok, true);
  assert.equal(rpcLog.length, 1);
  assert.equal(rpcLog[0].opts.allowWrite, false);

  // Hardlinked KB doc rejected, normal doc readable
  await assert.rejects(
    () => bridge.call('_center', { tool: 'center_knowledge', args: { action: 'module_doc', query: 'hardlinked.md' } }, 'nova'),
    /异常|上限/
  );
  const normalDoc = await bridge.call('_center', { tool: 'center_knowledge', args: { action: 'module_doc', query: 'normal.md' } }, 'nova');
  assert.equal(normalDoc.ok, true);
  assert.match(normalDoc.data.excerpt, /Safe content/);
});

test('Wave 123 (L-4): resources.cjs center_install rolls back registered tool_factory and staged files if registry persist fails', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w123-res-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const bundleObj = {
    schema: 'aieyra-bundle/1',
    kind: 'tool',
    tool: { name: 'demo', code: 'return 1;', presentation: { kind: 'text' } },
  };
  const bundleBytes = Buffer.from(JSON.stringify(bundleObj), 'utf8');
  const sha = crypto.createHash('sha256').update(bundleBytes).digest('hex');
  const m = {
    schema: 'aieyra-resource/1',
    id: 'demo.tool',
    version: '1.0.0',
    kind: 'tool',
    permissions: [],
    visual: { kind: 'text' },
    artifact: { name: 'demo.aieyra', size: bundleBytes.length, sha256: sha },
  };

  // Pre-seed archive so acquire() uses verified local file
  const dlDir = path.join(dir, 'downloads');
  fs.mkdirSync(dlDir, { recursive: true });
  fs.writeFileSync(path.join(dlDir, `${m.id}-${m.version}-${sha}.aieyra`), bundleBytes);

  // Sabotage installed.json as a hardlink so atomic(registryFile, state) fails AFTER tool_factory register
  const regDecoy = path.join(dir, 'reg-decoy.json');
  fs.writeFileSync(regDecoy, JSON.stringify({ schema: 1, items: {} }));
  // Wait: registry() reads installed.json before register; instead inject failure via renameSync!
  const coreOps = [];
  const resources = createResources({
    directory: dir,
    client: { call: async () => ({ item: { manifest: m } }) },
    core: async (action, p) => {
      coreOps.push({ action, sub: p.action, id: p.id });
      if (action === 'tool_factory' && p.action === 'register') return { ok: true, id: 'tf-rollback-1' };
      if (action === 'tool_factory' && p.action === 'remove') return { ok: true };
      return { ok: true };
    },
  });

  const origRename = fs.renameSync;
  fs.renameSync = function (src, dst) {
    if (String(dst).endsWith('installed.json')) throw Object.assign(Error('disk full'), { code: 'ENOSPC' });
    return origRename.call(this, src, dst);
  };
  t.after(() => { fs.renameSync = origRename; });

  await assert.rejects(
    () => resources.call({ action: 'center_install', id: 'demo.tool', expected_sha256: sha, confirmed: true }),
    /disk full/
  );
  assert.deepEqual(coreOps, [
    { action: 'tool_factory', sub: 'register', id: undefined },
    { action: 'tool_factory', sub: 'remove', id: 'tf-rollback-1' },
  ]);
  assert.equal(fs.existsSync(path.join(dir, 'installed', 'demo.tool', '1.0.0', 'bundle.json')), false, 'staged bundle.json must be rolled back');
});

test('Wave 123 (I-5): public-office rejects private HTTPS SSRF target, malformed Bearer key, and oversized responses', async (t) => {
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w123-po-'));
  t.after(() => fs.rmSync(dataRoot, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dataRoot, 'config'), { recursive: true });
  fs.mkdirSync(path.join(dataRoot, 'runtime'), { recursive: true });

  const keyFile = path.join(dataRoot, 'config', 'key.txt');
  fs.writeFileSync(keyFile, 'valid-secret-token\n');

  // 1. Private HTTPS IP (SSRF) must be rejected
  fs.writeFileSync(
    path.join(dataRoot, 'config', 'public-office.json'),
    JSON.stringify({ endpoint: 'https://169.254.169.254/api/v1/together/office', keyFile })
  );
  const ssrfErr = await new Promise((resolve) => {
    const stop = publishOffice({ dataRoot, origin: 'http://127.0.0.1:1', report: (err) => { stop(); resolve(err); } });
  });
  assert.match(ssrfErr.message, /公开工位地址无效/);

  // 2. Malformed Bearer token containing space/control char rejected
  fs.writeFileSync(keyFile, 'bad token with spaces');
  fs.writeFileSync(
    path.join(dataRoot, 'config', 'public-office.json'),
    JSON.stringify({ endpoint: 'http://127.0.0.1:1/api/v1/together/office', keyFile })
  );
  const keyErr = await new Promise((resolve) => {
    const stop = publishOffice({ dataRoot, origin: 'http://127.0.0.1:1', report: (err) => { stop(); resolve(err); } });
  });
  assert.match(keyErr.message, /密钥/);

  // 3. Oversized (>512 KiB) response rejected cleanly without OOM
  const srv = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"pad":"' + 'x'.repeat(600 * 1024) + '"}');
  });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  t.after(() => srv.close());
  const port = srv.address().port;
  fs.writeFileSync(keyFile, 'valid-token-123');
  fs.writeFileSync(
    path.join(dataRoot, 'config', 'public-office.json'),
    JSON.stringify({ endpoint: `http://127.0.0.1:${port}/api/v1/together/office`, keyFile, enabled: false })
  );
  const sizeErr = await new Promise((resolve) => {
    const stop = publishOffice({ dataRoot, origin: `http://127.0.0.1:${port}`, report: (err) => { stop(); resolve(err); } });
  });
  assert.match(sizeErr.message, /超过大小限制/);
});
