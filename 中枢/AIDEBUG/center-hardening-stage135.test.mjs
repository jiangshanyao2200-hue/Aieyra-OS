import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import {
  isReadOnlyRpc,
  isLiveResearchProfile,
  bindExternalBrain,
} from '../Agent/shell-client.mjs';
import { sanitizeConfigObject } from '../Agent/config-sanitizer.mjs';
import { openCultivation } from './cultivation-store.mjs';
import {
  scrubText,
  inspectRuntimeLogs,
  inspectPromptResources,
  inspectConfigHealth,
} from './runtime-health.mjs';
import { readLinkSummary } from './link-status.mjs';

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('Stage 135: shell-client blocks onboarding_catalog/model_diagnostics on live profile and normalizes NT prefixes', (t) => {
  // P0: onboarding_catalog triggers outbound SSRF & live profile writes; model_diagnostics triggers billable LLM calls.
  assert.equal(isReadOnlyRpc('settings', { action: 'onboarding_catalog' }), false);
  assert.equal(isReadOnlyRpc('settings', { action: 'model_diagnostics' }), false);
  // Genuine read-only settings subactions remain allowed.
  assert.equal(isReadOnlyRpc('settings', { action: 'onboarding_status' }), true);
  assert.equal(isReadOnlyRpc('settings', { action: 'read' }), true);
  assert.equal(isReadOnlyRpc('settings', { action: 'models' }), true);

  // Extended / NT device prefixes cannot bypass isLiveResearchProfile.
  assert.equal(isLiveResearchProfile('\\??\\C:\\Users\\demo\\AppData\\Local\\AieyraOS-PublicSource\\CoreData'), true);
  assert.equal(isLiveResearchProfile('\\\\?\\unc\\localhost\\c$\\Users\\demo\\AppData\\Local\\AieyraOS-PublicSource\\CoreData'), true);

  // bindExternalBrain rejects UNC/control configPath and symlinked backup path.
  assert.throws(
    () => bindExternalBrain({ configPath: '\\\\server\\share\\config.json', gatewayOrigin: 'http://127.0.0.1:18080' }),
    /配置文件路径无效/
  );
  const dir = makeTemp(t, 'stage135-shell-');
  const cfgPath = path.join(dir, 'config.json');
  fs.writeFileSync(cfgPath, JSON.stringify({ api_profiles: [], provider_connections: [] }));
  const target = path.join(dir, 'outside.json');
  fs.writeFileSync(target, '{}');
  if (process.platform !== 'win32') {
    fs.symlinkSync(target, cfgPath + '.external-brain-backup.json');
    assert.throws(
      () => bindExternalBrain({ configPath: cfgPath, gatewayOrigin: 'http://127.0.0.1:18080' }),
      /符号链接/
    );
  }
});

test('Stage 135: config-sanitizer scrubs camelCase secret keys, non-string api_key, extra proxies/headers, and non-gateway loopback URLs', () => {
  const dirty = {
    openaiApiKey: 'custom-camel-openai-secret-9999',
    signingKey: 'custom-signing-key-value-8888',
    passphrase: 'vault-passphrase-7777',
    credential: 'plain-credential-6666',
    'Proxy-Authorization': 'Basic dXNlcjpwYXNzOTk5OQ==',
    all_proxy: 'socks5://proxy-user:ProxyPass88@127.0.0.1:1080',
    httpsProxy: 'http://127.0.0.1:7890',
    socks5_proxy: 'socks5://127.0.0.1:1081',
    extra_headers: {
      'X-Auth': 'custom-header-auth-5555',
      'X-Origin': 'http://127.0.0.1:17936/api/local-stations',
      'X-Safe': 'ok',
    },
    provider_connections: [
      {
        id: 'c1',
        api_key: { value: 'nested-object-api-secret-4444' },
        base_url: 'http://127.0.0.1:17936/api',
        HTTP_PROXY: 'http://127.0.0.1:7890',
      },
    ],
    mcp_servers: {
      link: {
        url: 'http://127.0.0.1:17936/api/local-stations',
        endpoint: 'https://user:BrokenEndpointPass33@[bad',
        malformed_url: 'https://user:BrokenUrlPass33@[bad',
      },
      self: {
        url: 'http://127.0.0.1:18080/v1',
      },
    },
  };

  const out = sanitizeConfigObject(dirty, { gatewayOrigin: 'http://127.0.0.1:18080' });
  assert.equal(out.ok, true);
  assert.equal(out.stats.zeroLeakVerified, true);
  assert.equal(out.config.openaiApiKey, undefined);
  assert.equal(out.config.signingKey, undefined);
  assert.equal(out.config.passphrase, undefined);
  assert.equal(out.config.credential, undefined);
  assert.equal(out.config['Proxy-Authorization'], undefined);
  assert.equal(out.config.all_proxy, undefined);
  assert.equal(out.config.httpsProxy, undefined);
  assert.equal(out.config.socks5_proxy, undefined);
  assert.deepEqual(out.config.extra_headers, { 'X-Safe': 'ok' });
  assert.equal(out.config.provider_connections[0].api_key, 'sk-sandbox-sanitized-1');
  assert.equal(out.config.provider_connections[0].HTTP_PROXY, undefined);
  assert.equal(out.config.mcp_servers.link.url, 'http://127.0.0.1:18080');
  assert.equal(out.config.mcp_servers.link.endpoint, 'http://127.0.0.1:18080');
  assert.equal(out.config.mcp_servers.link.malformed_url, '[REDACTED]');
  assert.equal(out.config.mcp_servers.self.url, 'http://127.0.0.1:18080/v1');

  for (const leak of [
    'custom-camel-openai-secret-9999',
    'custom-signing-key-value-8888',
    'vault-passphrase-7777',
    'plain-credential-6666',
    'ProxyPass88',
    'custom-header-auth-5555',
    'nested-object-api-secret-4444',
    'BrokenEndpointPass33',
    'BrokenUrlPass33',
    '17936',
    '7890',
  ]) {
    assert.equal(out.serialized.includes(leak), false, `expected ${leak} to be absent`);
  }

  // Non-loopback gatewayOrigin must be rejected even when calling sanitizeConfigObject directly.
  assert.throws(
    () => sanitizeConfigObject({ a: 1 }, { gatewayOrigin: 'https://evil.example' }),
    /回环地址/
  );
});

test('Stage 135: cultivation-store enforces node check ownership and canonicalizes verdict timestamp against replay', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage135-cult-'));
  const digest = (v) => createHash('sha256').update(String(v)).digest('hex');
  const net = {
    nodes: [
      { id: 'os.home', module: 'home', checkIds: ['check.home'] },
      { id: 'link.canvas', module: 'link', checkIds: ['check.link'] },
    ],
  };
  let clock = 10_000_000;
  const db = openCultivation(dir, { network: net, ledger: () => [], now: () => clock });
  t.after(() => {
    try { db.close(); } catch {}
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const secret = digest('secret-135');
  const sup = db.agent({
    project: 'os',
    op: 'register',
    provider: 'test',
    model: 'm1',
    version: 'v1',
    agent: 'a1',
    secret,
  });
  const agent = (op, extra = {}) => db.agent({ project: 'os', sid: sup.id, secret, op, ...extra });
  const owner = (op, extra = {}, ev) => db.owner({ project: 'os', sid: sup.id, op, confirmed: true, ...extra }, ev);
  owner('status', { state: 'active' });
  owner('limit', { domain: 'engineering', cap: 4 });

  const makeProposal = (n) => {
    const r = agent('claim', { node: 'os.home', request: `req-${n}`, input: 100, output: 200 }).id;
    const proof = digest(`proof-${n}`);
    const p = agent('nominate', { node: 'os.home', domain: 'engineering', kind: 'signal', proof, receipt: r });
    return { id: p.id, proof };
  };

  const p1 = makeProposal(1);
  const p2 = makeProposal(2);

  // 1. Check belonging to another node (check.link) must be rejected for os.home.
  assert.throws(
    () =>
      owner(
        'verdict',
        { id: p1.id, proof: p1.proof, check: 'check.link', attested: true, verdict: 'accepted' },
        {
          node: 'os.home',
          build: 'b135',
          checks: [{ id: 'check.link', state: 'pass', finished: '1970-01-01T02:46:40.001Z' }],
        }
      ),
    /未绑定到目标节点/
  );

  // 2. Accept p1 with UTC timestamp '1970-01-01T02:46:40.001Z' (10000001 ms).
  owner(
    'verdict',
    { id: p1.id, proof: p1.proof, check: 'check.home', attested: true, verdict: 'accepted' },
    {
      node: 'os.home',
      build: 'b135',
      checks: [{ id: 'check.home', state: 'pass', finished: '1970-01-01T02:46:40.001Z' }],
    }
  );

  // 3. Replaying the exact same instant using a timezone offset (+08:00) must be rejected!
  assert.throws(
    () =>
      owner(
        'verdict',
        { id: p2.id, proof: p2.proof, check: 'check.home', attested: true, verdict: 'accepted' },
        {
          node: 'os.home',
          build: 'b135',
          checks: [{ id: 'check.home', state: 'pass', finished: '1970-01-01T10:46:40.001+08:00' }],
        }
      ),
    /不能重复计分/
  );
});

test('Stage 135: runtime-health blocks # fragment traversal, hardlinked failure dumps, and unsafe hygiene/config symlinks', (t) => {
  // scrubText hides socks5/redis username-only credential URLs too.
  assert.equal(scrubText('socks5://tokSecret9999@127.0.0.1:1080').includes('tokSecret9999'), false);

  const root = makeTemp(t, 'stage135-prompts-');
  fs.mkdirSync(path.join(root, 'Config'), { recursive: true });
  fs.mkdirSync(path.join(root, 'Agent', 'program'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'Config', '提示词索引.json'),
    JSON.stringify({
      resources: [
        { file: '..#sec', path: 'Agent/base.md', legacy_sha256: 'a'.repeat(64) },
        { file: 'a/..#sec', path: 'Agent/base.md', legacy_sha256: 'a'.repeat(64) },
        { file: 'ok#s1#s2', path: 'Agent/base.md', legacy_sha256: 'a'.repeat(64) },
      ],
    })
  );
  fs.writeFileSync(path.join(root, 'Agent', 'base.md'), '# Base\n## sec\nok\n');
  fs.writeFileSync(path.join(root, 'Agent', 'program', 'catalog.json'), '[]');
  const promptRes = inspectPromptResources(root);
  const badPathIssues = promptRes.issues.filter((i) => i.reason === '非法资源路径');
  assert.equal(badPathIssues.length, 3);

  const profile = makeTemp(t, 'stage135-profile-');
  const failDir = path.join(profile, 'Logs', 'reports', 'os', 'failures');
  fs.mkdirSync(failDir, { recursive: true });
  const origFail = path.join(profile, 'orig-fail.json');
  fs.writeFileSync(origFail, JSON.stringify({ error: 'boom' }));
  fs.linkSync(origFail, path.join(failDir, 'hardlinked.json'));
  // Non-directory file at Runtime/matrix-api should not crash hygiene check.
  fs.mkdirSync(path.join(profile, 'Runtime'), { recursive: true });
  fs.writeFileSync(path.join(profile, 'Runtime', 'matrix-api'), 'not-a-dir');

  const logRes = inspectRuntimeLogs(profile);
  assert.equal(logRes.totalFailureDumps, 0, 'hardlinked failure dump must not be counted');
  assert.equal(logRes.hygiene.matrixApiFiles, 0);

  // inspectConfigHealth rejects internal symlinked Config/config.json on POSIX.
  if (process.platform !== 'win32') {
    fs.mkdirSync(path.join(profile, 'Config'), { recursive: true });
    fs.writeFileSync(path.join(profile, '.aieyra-userdata.json'), JSON.stringify({ config: 'Config/config.json' }));
    fs.writeFileSync(path.join(profile, 'real-cfg.json'), JSON.stringify({ api_profiles: [] }));
    fs.symlinkSync(path.join(profile, 'real-cfg.json'), path.join(profile, 'Config', 'config.json'));
    const cfgHealth = inspectConfigHealth(profile);
    assert.equal(cfgHealth.available, false);
    assert.equal(cfgHealth.reason, 'invalid_marker_config');
  }
});

test('Stage 135: link-status rejects non-loopback or credentialed live.origin before issuing HTTP requests', async (t) => {
  const dir = makeTemp(t, 'stage135-link-');
  let called = 0;
  for (const badOrigin of [
    'https://evil.example',
    'http://169.254.169.254',
    'http://user:pass@127.0.0.1:17936',
    'http://127.0.0.1:17936/extra',
  ]) {
    const res = await readLinkSummary(dir, {
      getHealth: async () => ({ origin: badOrigin, runtime_id: 'rt', office_id: 'of' }),
      queue: () => ({ state: 'idle', jobs: [], recent: [] }),
      request: async () => {
        called++;
        return new Response('{}', { status: 200 });
      },
    });
    assert.equal(res.office, 'unconfirmed');
  }
  assert.equal(called, 0, 'request() must never be invoked for invalid or non-loopback origin');
});
