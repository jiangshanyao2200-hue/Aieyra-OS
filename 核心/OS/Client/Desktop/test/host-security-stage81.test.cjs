'use strict';
// Stage 81 regression tests: Desktop host security & durability hardening.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { createCommunityClient, startCommunityBridge, desktopAuthorization } = require('../host/community.cjs');
const { createToolOperations } = require('../host/tool-operations.cjs');
const { createSoftwareAPI } = require('../host/software-api.cjs');
const { themePresetFile } = require('../host/theme-preset-files.cjs');
const { createConnection } = require('../host/connection.cjs');
const { account: ACCOUNT } = require('../../../Contracts/official-services.json');

async function makeSignedInClient(t, { origin = 'https://cloud.invalid/', onRoute } = {}) {
 let time = 1_000_000;
 const token = 't'.repeat(43);
 const seen = [];
 const client = createCommunityClient({
  origin,
  now: () => time,
  fetchImpl: async (url, init) => {
   const u = new URL(url);
   seen.push({ href: url, pathname: u.pathname, method: init?.method, hasBody: init?.body !== undefined });
   if (u.pathname === '/api/v1/auth/start') {
    return Response.json({ flow: 'f1', authorizationUrl: ACCOUNT + '/aieyra/os/authorize?flow=f1' });
   }
   if (u.pathname === '/api/v1/auth/exchange') {
    return Response.json({ user: { id: 'user-81' }, accessToken: token, expiresAt: time + 600_000, growth: 1 });
   }
   if (u.pathname === '/api/v1/auth/logout') return Response.json({ ok: true });
   if (onRoute) return onRoute(u, init);
   return Response.json({ ok: true });
  }
 });
 t.after(() => client.close());
 const normOrigin = new URL(origin).origin;
 await client.connect({ id: 'user-81' }, {
  fetch: async () => Response.json({ callbackUrl: normOrigin + '/auth/desktop-callback?state=f1&code=c1' })
 });
 return { client, seen, normOrigin };
}

test('community client normalizes trailing-slash origin, rejects credential URLs, revokes on training 401, and tolerates omitted signal in reportIssue', async t => {
 let trainingStatus = 200;
 const { client, seen, normOrigin } = await makeSignedInClient(t, {
  origin: 'https://cloud.invalid/',
  onRoute(u) {
   if (u.pathname === '/api/v1/center/training/permissions') {
    if (trainingStatus === 401) return Response.json({ error: 'revoked' }, { status: 401 });
    return Response.json({ ok: true, permissions: [] });
   }
   if (u.pathname === '/api/v1/releases/stable') return Response.json({ ok: true, version: '1.0' });
   if (u.pathname === '/api/v1/matrix/together/feedback') return Response.json({ ok: true, accepted: true });
   return Response.json({ ok: true });
  }
 });

 // Trailing slash origin must normalize cleanly for themeOrigin, authorizedFetch, and desktopAuthorization.
 assert.equal(client.themeOrigin, normOrigin);
 const authCb = await desktopAuthorization(
  { fetch: async () => Response.json({ callbackUrl: normOrigin + '/auth/desktop-callback?state=flow2&code=ok' }) },
  ACCOUNT + '/aieyra/os/authorize?flow=flow2',
  'https://cloud.invalid/'
 );
 assert.equal(authCb.origin, normOrigin);

 // authorizedFetch must accept valid origin, strip body from GET, and reject user:pass@ credential URLs.
 const relRes = await client.authorizedFetch(normOrigin + '/api/v1/releases/stable', { body: 'should-be-stripped' });
 assert.equal(relRes.status, 200);
 const relCall = seen.find(s => s.pathname === '/api/v1/releases/stable');
 assert.equal(relCall.hasBody, false);

 await assert.rejects(
  () => client.authorizedFetch('https://user:pass@cloud.invalid/api/v1/releases/stable'),
  /更新地址无效/
 );

 // reportIssue without optional signal must NOT throw TypeError.
 const ownerHash = crypto.createHash('sha256').update('user-81').digest('hex');
 const feedback = await client.reportIssue(ownerHash, { summary: 'test' });
 assert.equal(feedback.ok, true);

 // training() 401 must clear credential just like other authenticated methods.
 assert.equal((await client.training('permissions', null, 'user-81')).ok, true);
 assert.equal(client.status().signedIn, true);
 trainingStatus = 401;
 await assert.rejects(() => client.training('permissions', null, 'user-81'), { status: 401 });
 assert.equal(client.status().signedIn, false);
});

test('startCommunityBridge returns HTTP 413 on oversized body and rejects wrong secret paths', async t => {
 const bridge = await startCommunityBridge({
  call: async p => ({ ok: true, echo: p.action }),
  close() {}
 });
 t.after(() => bridge.close());

 const good = await fetch(bridge.url, { method: 'POST', body: JSON.stringify({ action: 'status' }) });
 assert.equal(good.status, 200);
 assert.deepEqual(await good.json(), { ok: true, echo: 'status' });

 // Wrong secret path -> 403
 const wrongUrl = bridge.url.slice(0, -1) + (bridge.url.endsWith('a') ? 'b' : 'a');
 const bad = await fetch(wrongUrl, { method: 'POST', body: '{}' });
 assert.equal(bad.status, 403);

 // Oversized (> 65536 bytes) -> 413 with structured error
 const bigBody = JSON.stringify({ action: 'status', pad: 'x'.repeat(70000) });
 const over = await fetch(bridge.url, { method: 'POST', body: bigBody });
 assert.equal(over.status, 413);
 const overJson = await over.json();
 assert.equal(overJson.ok, false);
 assert.equal(overJson.code, 'payload_too_large');
});

test('tool-operations isolates concurrent callers and rejects symlinked receipt/archive files', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage81-tool-ops-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

 const file = path.join(dir, 'ops.json');
 const ops = createToolOperations({ file, scope: 'sess-1' });
 let release;
 const gate = new Promise(r => { release = r; });
 let executions = 0;
 const work = async () => {
  executions++;
  await gate;
  return { ok: true, nested: { value: 1 } };
 };
 const p1 = ops.execute('req-concurrent', { action: 'open' }, work);
 const p2 = ops.execute('req-concurrent', { action: 'open' }, work);
 release();
 const [r1, r2] = await Promise.all([p1, p2]);
 assert.equal(executions, 1);
 r1.nested.value = 999;
 assert.equal(r2.nested.value, 1, 'concurrent callers must receive independent cloned receipts');

 // Symlink rejection on Linux/POSIX (or Windows when symlink privilege is available)
 const target = path.join(dir, 'secret.json');
 fs.writeFileSync(target, JSON.stringify({ schema: 1, scope: 'sess-sym', rows: [] }));
 const linkPath = path.join(dir, 'linked.json');
 let symlinked = false;
 try {
  fs.symlinkSync(target, linkPath);
  symlinked = true;
 } catch {}
 if (symlinked) {
  const symOps = createToolOperations({ file: linkPath, scope: 'sess-sym' });
  assert.throws(() => symOps.query('any-id'), err => err.code === 'RECEIPT_STORE_UNAVAILABLE');
 }
});

test('software-api receiptSessions tolerates dangling symlinks and rejects symlinked prior sessions', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage81-sw-api-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

 const file = path.join(dir, 'cur-session.json');
 // Place a directory named like a session json file (triggers non-regular file skip on ALL OSes)
 fs.mkdirSync(path.join(dir, 'fake-dir-session.json'));
 // Also create a dangling symlink if platform allows
 let danglingCreated = false;
 try {
  fs.symlinkSync(path.join(dir, 'does-not-exist.json'), path.join(dir, 'dangling-session.json'));
  danglingCreated = true;
 } catch {}

 const api = createSoftwareAPI({
  sessionId: 'cur-session',
  file,
  runtime: () => ({ mainOpen: true, state: () => ({ main_open: true, modules: {} }), action: async () => {} }),
  observe: async () => ({ active_page: 'home', modules: {} }),
  order: { read: () => ['home'], write: () => {} },
  navigate: async () => {}
 });

 const snap = await api.snapshot('cur-session');
 assert.equal(snap.ok, true);
 assert.ok(!snap.receipt_sessions.includes('fake-dir-session'));
 if (danglingCreated) {
  assert.ok(!snap.receipt_sessions.includes('dangling-session'));
 }

 // Querying non-regular session receipt must fail cleanly.
 await assert.rejects(
  () => api.call({ action: 'receipt', request_id: 'r1', operation_session: 'fake-dir-session' }, 'cur-session'),
  err => err.code === 'INVALID_OPERATION_SESSION'
 );
});

test('themePresetFile rejects array command, directories, and symlinks on import', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage81-preset-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

 const core = async (_tool, cmd) => {
  if (cmd.action === 'os_appearance_read') return { ok: true, version: 'v1', settings: { theme_presets: {} } };
  return { ok: true };
 };

 // Array command rejected immediately
 await assert.rejects(() => themePresetFile({ core, dialog: {}, parent: null }, []), /无效预设文件操作/);

 // Directory chosen as import target rejected before open()
 const subdir = path.join(dir, 'not-a-file');
 fs.mkdirSync(subdir);
 await assert.rejects(
  () => themePresetFile(
   { core, dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [subdir] }) }, parent: null },
   { action: 'os_theme_preset_import', id: 'preset-1', expected_version: 'v1' }
  ),
  /链接|非普通文件/
 );

 // Symlink chosen as import target rejected
 const realFile = path.join(dir, 'real.json');
 fs.writeFileSync(realFile, '{}');
 const symFile = path.join(dir, 'sym.json');
 let symCreated = false;
 try {
  fs.symlinkSync(realFile, symFile);
  symCreated = true;
 } catch {}
 if (symCreated) {
  await assert.rejects(
   () => themePresetFile(
    { core, dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [symFile] }) }, parent: null },
    { action: 'os_theme_preset_import', id: 'preset-1', expected_version: 'v1' }
   ),
   /链接/
  );
 }
});

test('connection.cjs redacts AIEYRA_RUNTIME_API_KEY in error responses and rejects control characters in api_key', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage81-conn-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

 const cfgFile = path.join(dir, 'config.json');
 fs.writeFileSync(cfgFile, JSON.stringify({ api_profiles: [], provider_connections: [] }));

 // Stub api.requestModel so response_test triggers catch(e) echoing both keys
 const apiMod = require('../src/api.cjs');
 const origRequestModel = apiMod.requestModel;
 const runtimeSecret = 'rt-super-secret-token-987654321';
 const userSecret = 'sk-user-secret-123456789';

 const { identity } = require('../src/runtime-credential.cjs');
 const conn = createConnection(cfgFile, () => ({}), () => ({ ok: true }), null);

 const profile = {
  id: 'prof-test-1',
  connection_id: 'conn-1',
  model: 'deepseek-chat',
  base_url: 'https://api.deepseek.com',
  provider: 'deepseek',
  adapter: 'deepseek',
  api_protocol: 'chat_completions',
  enabled: true,
  parameters: {}
 };
 const state = {
  active_profile: profile.id,
  api_profiles: [profile],
  provider_connections: [{ id: 'conn-1', base_url: 'https://api.deepseek.com', api_key: userSecret }]
 };
 const expectedIdentity = identity({
  base_url: profile.base_url,
  api_protocol: profile.api_protocol,
  model: profile.model,
  adapter: profile.adapter,
  active_profile: profile.id,
  api_profiles: [profile]
 });

 const prevProfile = process.env.AIEYRA_RUNTIME_PROFILE;
 const prevIdentity = process.env.AIEYRA_RUNTIME_PROVIDER_IDENTITY;
 const prevKey = process.env.AIEYRA_RUNTIME_API_KEY;
 process.env.AIEYRA_RUNTIME_PROFILE = profile.id;
 process.env.AIEYRA_RUNTIME_PROVIDER_IDENTITY = expectedIdentity;
 process.env.AIEYRA_RUNTIME_API_KEY = runtimeSecret;
 apiMod.requestModel = async () => {
  const err = Error(`upstream rejected ${runtimeSecret} and ${userSecret}`);
  err.apiError = { status: 401, code: 'auth_failed', hint: '鉴权失败', message: `invalid key ${runtimeSecret} / ${userSecret}` };
  throw err;
 };
 t.after(() => {
  apiMod.requestModel = origRequestModel;
  if (prevProfile === undefined) delete process.env.AIEYRA_RUNTIME_PROFILE; else process.env.AIEYRA_RUNTIME_PROFILE = prevProfile;
  if (prevIdentity === undefined) delete process.env.AIEYRA_RUNTIME_PROVIDER_IDENTITY; else process.env.AIEYRA_RUNTIME_PROVIDER_IDENTITY = prevIdentity;
  if (prevKey === undefined) delete process.env.AIEYRA_RUNTIME_API_KEY; else process.env.AIEYRA_RUNTIME_API_KEY = prevKey;
 });

 const res = await conn('response_test', { profile_id: profile.id, base_url: profile.base_url, model: profile.model, api_protocol: profile.api_protocol, api_key: userSecret }, 'sess-1', state);
 assert.equal(res.ok, false);
 const joined = res.errors.join(' ');
 assert.ok(!joined.includes(runtimeSecret), `runtime secret leaked in error: ${joined}`);
 assert.ok(!joined.includes(userSecret), `user secret leaked in error: ${joined}`);
 assert.ok(joined.includes('[redacted]'));

 // Control characters (e.g. NUL or TAB) in api_key must be rejected
 await assert.rejects(
  () => conn('response_test', { base_url: profile.base_url, model: profile.model, api_key: 'sk-bad\x00key' }, 'sess-1', state),
  /有效密钥/
 );
});
