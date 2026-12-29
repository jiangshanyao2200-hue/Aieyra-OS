'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const runtimeCred = require('../src/runtime-credential.cjs');
const { promoteBootstrap } = require('../src/managed-update-bootstrap.cjs');
const { createManagedUpdates } = require('../src/managed-updates.cjs');
const { createRecovery } = require('../src/settings-recovery.cjs');
const settingsRuntime = require('../src/settings-runtime.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('runtime-credential.keyFor matches Go parity (adapter, normalized base_url, non-empty profile, control-char guard)', () => {
  const baseSettings = {
    active_profile: 'p1',
    adapter: 'openai',
    model: 'gpt-test',
    base_url: 'https://api.example.com/v1/',
    api_protocol: 'responses',
    api_key: 'sk-stored',
    api_profiles: [
      { id: 'p1', enabled: true, adapter: 'openai', model: 'gpt-test', base_url: 'https://api.example.com/v1', api_protocol: 'responses' },
    ],
  };
  const id = runtimeCred.identity(baseSettings);
  const env = {
    AIEYRA_RUNTIME_PROFILE: 'p1',
    AIEYRA_RUNTIME_PROVIDER_IDENTITY: id,
    AIEYRA_RUNTIME_API_KEY: 'sk-temp-runtime',
  };
  // Trailing slash normalization matches Go NormalizeBaseURL.
  assert.equal(runtimeCred.keyFor(baseSettings, env), 'sk-temp-runtime');

  // Adapter mismatch must NOT inject runtime credential.
  const wrongAdapter = { ...baseSettings, adapter: 'deepseek' };
  assert.equal(runtimeCred.keyFor(wrongAdapter, { ...env, AIEYRA_RUNTIME_PROVIDER_IDENTITY: runtimeCred.identity(wrongAdapter) }), 'sk-stored');

  // Control characters (e.g. NUL or TAB) in runtime key must be rejected.
  assert.equal(runtimeCred.keyFor(baseSettings, { ...env, AIEYRA_RUNTIME_API_KEY: 'sk-bad\x00key' }), 'sk-stored');
  assert.equal(runtimeCred.keyFor(baseSettings, { ...env, AIEYRA_RUNTIME_API_KEY: 'sk-bad\x1fkey' }), 'sk-stored');

  // Empty active_profile must never match an empty-id malformed profile.
  const emptyProf = {
    ...baseSettings,
    active_profile: '',
    api_profiles: [{ id: '', enabled: true, adapter: 'openai', model: 'gpt-test', base_url: 'https://api.example.com/v1', api_protocol: 'responses' }],
  };
  assert.equal(
    runtimeCred.keyFor(emptyProf, {
      AIEYRA_RUNTIME_PROFILE: '',
      AIEYRA_RUNTIME_PROVIDER_IDENTITY: runtimeCred.identity(emptyProf),
      AIEYRA_RUNTIME_API_KEY: 'sk-temp-runtime',
    }),
    'sk-stored'
  );
});

test('managed-update-bootstrap uses diskFS and handles null transaction.json without TypeError', async (t) => {
  const src = fs.readFileSync(path.resolve(__dirname, '../src/managed-update-bootstrap.cjs'), 'utf8');
  assert.equal(src.includes("require('node:fs')"), false, 'bootstrap must use managed-update-files.diskFS');

  const root = makeTemp(t, 'boot-w54-');
  const cfgDir = path.join(root, 'Config');
  const updDir = path.join(root, '.aieyra-updates');
  fs.mkdirSync(cfgDir, { recursive: true });
  fs.mkdirSync(updDir, { recursive: true });

  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const pubPem = publicKey.export({ type: 'spki', format: 'pem' });
  fs.writeFileSync(path.join(cfgDir, 'release.pub.pem'), pubPem);

  // Populate every entry of files.BOOTSTRAP cleanly so verifySigned succeeds.
  const muf = require('../src/managed-update-files.cjs');
  const filesMap = {};
  const bootstrapRows = [];
  for (const [source, destination] of Object.entries(muf.BOOTSTRAP)) {
    const srcFile = path.join(root, ...source.split('/'));
    fs.mkdirSync(path.dirname(srcFile), { recursive: true });
    const srcBytes = Buffer.from(`payload:${source}`);
    fs.writeFileSync(srcFile, srcBytes);
    const srcHash = crypto.createHash('sha256').update(srcBytes).digest('hex');
    filesMap[source] = { sha256: srcHash, size: srcBytes.length };
    bootstrapRows.push({ source, destination, sha256: srcHash, size: srcBytes.length });
  }

  const payload = Buffer.from(JSON.stringify({
    schema: 'aieyra-os-baseline-v1',
    product: 'aieyra-os',
    sequence: 2,
    version: '1.0.2',
    files: filesMap,
    bootstrap: bootstrapRows,
  }));
  const env = {
    algorithm: 'Ed25519',
    payload: payload.toString('base64'),
    signature: crypto.sign(null, payload, privateKey).toString('base64'),
  };
  fs.writeFileSync(path.join(cfgDir, 'official-baseline.json'), JSON.stringify(env));
  // Plant JSON null in transaction.json; committed() must return false -> deferred (NOT TypeError crash!).
  fs.writeFileSync(path.join(updDir, 'transaction.json'), 'null');

  const res = await promoteBootstrap({ root, publicKey: pubPem });
  assert.equal(res.phase, 'deferred');
  assert.equal(res.reason, 'awaiting_committed_update');
});

test('managed-updates survives null state.json and cancels response bodies on HTTP error or size overflow', async (t) => {
  const root = makeTemp(t, 'mupd-w54-');
  const cfgDir = path.join(root, 'Config');
  const updDir = path.join(root, '.aieyra-updates');
  fs.mkdirSync(cfgDir, { recursive: true });
  fs.mkdirSync(updDir, { recursive: true });
  const { publicKey } = crypto.generateKeyPairSync('ed25519');
  const pubPem = publicKey.export({ type: 'spki', format: 'pem' });
  fs.writeFileSync(path.join(cfgDir, 'release.pub.pem'), pubPem);
  fs.writeFileSync(path.join(updDir, 'state.json'), 'null');

  let errorBodyCancelled = false;
  let overflowBodyCancelled = false;
  let mode = 'http500';
  const updater = createManagedUpdates({
    root,
    publicKey: pubPem,
    signedIn: () => true,
    fetchImpl: async () => {
      if (mode === 'http500') {
        return {
          ok: false,
          status: 503,
          body: { cancel: async () => { errorBodyCancelled = true; } },
        };
      }
      return {
        ok: true,
        status: 200,
        body: {
          cancel: async () => { overflowBodyCancelled = true; },
          async *[Symbol.asyncIterator]() {
            yield Buffer.alloc(7 * 1024 * 1024);
          },
        },
      };
    },
  });
  t.after(() => updater.close());

  assert.equal(updater.status().phase, 'idle');
  await assert.rejects(() => updater.call({ action: 'check' }), /503/);
  assert.equal(errorBodyCancelled, true, 'non-OK response body must be cancelled');

  mode = 'overflow';
  await assert.rejects(() => updater.call({ action: 'check' }), /响应过大/);
  assert.equal(overflowBodyCancelled, true, 'oversized response body must be cancelled');
});

test('settings-recovery rejects array before.settings and settings-runtime blocks control chars and blank palette names', (t) => {
  const dir = makeTemp(t, 'rec-w54-');
  const rec = createRecovery(dir);
  const id = crypto.randomUUID();
  fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify({
    schema: 1,
    id,
    scope: 'config',
    fields: ['x'],
    before: { settings: [] },
  }));
  assert.throws(() => rec.read(id), /不完整/);

  const validBase = {
    schema_version: 1,
    product_name: 'Aieyra OS',
    release_stage: { team_collaboration: true },
    toolbox_capabilities: ['settings'],
    official_updates_enabled: true,
    identity_palette: [{ name: 'Blue', color: '#112233' }],
    control_port: 17936,
    prompt_layout_version: 1,
    settings_reload: 'request_boundary',
    prompt_reload: 'request_boundary',
    startup_reopen: { window_seconds: 10, message: 'ok' },
    desktop_extensions: { width: 400, height: 300, min_width: 200, min_height: 200, titlebar_height: 40, orb_size: 48, tool_orb_size: 32, orb_gap: 8 },
  };
  assert.throws(() => settingsRuntime.merge(null, {}), /类型应为 object/);
  assert.throws(() => settingsRuntime.merge(validBase, { product_name: 'Bad\nName' }), /产品名称不能为空/);
  assert.throws(() => settingsRuntime.merge(validBase, { identity_palette: [{ name: '   ', color: '#112233' }] }), /光圈配色/);
  assert.throws(() => settingsRuntime.merge(validBase, { identity_palette: [{ name: 'Bad\rName', color: '#112233' }] }), /光圈配色/);
});
