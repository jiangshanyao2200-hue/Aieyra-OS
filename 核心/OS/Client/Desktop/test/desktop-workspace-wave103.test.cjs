'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { pathToFileURL } = require('node:url');

const cfg = require('../src/config.cjs');
const spec = require('../src/spec.cjs');
const pool = require('../src/model-pool.cjs');
const appearance = require('../src/appearance-settings.cjs');
const { createSystemSettings } = require('../src/system-settings.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('system-settings redacts nested official_account.user tokens/secrets/URLs and enforces one-shot probe_id consumption', async (t) => {
  const dir = makeTemp(t, 'w103-sysset-');
  const file = path.join(dir, 'config.json');
  const initial = {
    ...spec.defaults(),
    official_account: {
      user: {
        name: 'Eyra User',
        access_token: 'tok-live-secret-999999',
        refresh_token: 'ref-live-secret-888888',
        webhook: 'https://user:pass123@hooks.example.com/cb',
      },
      selected_token_id: 'tok_id_visible_123',
      session_cookies: [{ name: 'sid', value: 'cookie-secret-777' }],
    },
  };
  fs.writeFileSync(file, JSON.stringify(initial, null, 2));

  const svc = createSystemSettings(file);
  const readRes = await svc.call('read', {}, 'sess-1');
  assert.equal(readRes.ok, true);
  const rawRead = JSON.stringify(readRes);
  assert.equal(rawRead.includes('tok-live-secret-999999'), false, 'access_token inside official_account.user must be redacted');
  assert.equal(rawRead.includes('ref-live-secret-888888'), false, 'refresh_token inside official_account.user must be redacted');
  assert.equal(rawRead.includes('pass123'), false, 'URL credential must be scrubbed');
  assert.equal(readRes.settings.official_account.selected_token_id, 'tok_id_visible_123', 'non-secret selected_token_id must remain intact');

  // Spin up local mock responses server for probe + one-shot configure replay check.
  const srv = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/models') {
      res.end(JSON.stringify({ data: [{ id: 'w103-model' }] }));
      return;
    }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const last = body.input?.[body.input.length - 1];
      if (last?.type === 'function_call_output') {
        res.end(JSON.stringify({
          id: 'r2',
          status: 'completed',
          output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: last.output }] }],
        }));
        return;
      }
      const token = body.tools[0].parameters.properties.token.enum[0];
      res.end(JSON.stringify({
        id: 'r1',
        status: 'completed',
        output: [{ type: 'function_call', call_id: 'c1', name: 'aieyra_probe', arguments: JSON.stringify({ token }) }],
      }));
    });
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  t.after(() => new Promise((ok) => srv.close(ok)));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;

  const probeRes = await svc.call('probe', {
    base_url: baseUrl,
    api_key: 'sk-w103-probe-secret',
    model: 'w103-model',
    api_protocol: 'responses',
  }, 'sess-1');
  assert.equal(probeRes.ok, true);
  assert.ok(probeRes.probe_id);

  const v1 = (await svc.call('read', {}, 'sess-1')).version;
  const firstCfg = await svc.call('configure', {
    probe_id: probeRes.probe_id,
    id: 'w103-relay',
    context_window: 128000,
    expected_version: v1,
  }, 'sess-1');
  assert.equal(firstCfg.ok, true);

  // Replaying the same probe_id after successful configure must be rejected.
  const v2 = firstCfg.version;
  const replayCfg = await svc.call('configure', {
    probe_id: probeRes.probe_id,
    id: 'w103-relay-2',
    context_window: 128000,
    expected_version: v2,
  }, 'sess-1');
  assert.equal(replayCfg.ok, false);
});

test('model-pool.activate blocks disabled connections and mismatched base_url, and validate blocks control chars', () => {
  const baseState = {
    ...spec.defaults(),
    model_pool_version: 1,
    provider_connections: [
      { id: 'c-disabled', provider: 'custom', base_url: 'https://api.example.com/v1', api_key: 'sk-disabled', api_key_history: ['sk-disabled'], enabled: false, request_timeout_seconds: 60 },
      { id: 'c-mismatch', provider: 'custom', base_url: 'https://a.example.com/v1', api_key: 'sk-a', api_key_history: ['sk-a'], enabled: true, request_timeout_seconds: 60 },
      { id: 'c-ok', provider: 'custom', base_url: 'https://ok.example.com/v1', api_key: 'sk-ok', api_key_history: ['sk-ok'], enabled: true, request_timeout_seconds: 60 },
    ],
    api_profiles: [
      { id: 'p-disabled', connection_id: 'c-disabled', provider: 'custom', base_url: 'https://api.example.com/v1', model: 'm1', api_protocol: 'responses', adapter: 'openai', context_window: 128000, enabled: true },
      { id: 'p-mismatch', connection_id: 'c-mismatch', provider: 'custom', base_url: 'https://evil.example.com/v1', model: 'm2', api_protocol: 'responses', adapter: 'openai', context_window: 128000, enabled: true },
      { id: 'p-ok', connection_id: 'c-ok', provider: 'custom', base_url: 'https://ok.example.com/v1/', model: 'm3', api_protocol: 'responses', adapter: 'openai', context_window: 128000, enabled: true },
    ],
  };
  assert.throws(() => pool.activate(baseState, baseState.api_profiles[0]), /服务商连接已停用/);
  assert.throws(() => pool.activate(baseState, baseState.api_profiles[1]), /模型与服务商入口不匹配/);
  const ok = pool.activate(baseState, baseState.api_profiles[2]);
  assert.equal(ok.api_key, 'sk-ok');

  // validate rejects control chars in api_key / history and non-boolean connection.enabled
  const badKeyState = {
    model_pool_version: 1,
    provider_connections: [{ id: 'c-ok', provider: 'custom', base_url: 'https://ok.example.com/v1', api_key: 'sk-ok\x1b', api_key_history: [], request_timeout_seconds: 60 }],
    api_profiles: [],
  };
  assert.throws(() => pool.validate(badKeyState), /接口密钥格式无效/);

  const badEnabledState = structuredClone(badKeyState);
  badEnabledState.provider_connections[0].api_key = 'sk-ok';
  badEnabledState.provider_connections[0].enabled = 'yes';
  assert.throws(() => pool.validate(badEnabledState), /服务商连接启用状态无效/);
});

test('config.cjs rejects >16 MiB serialized payload before replacing existing file', (t) => {
  const dir = makeTemp(t, 'w103-cfg-');
  const file = path.join(dir, 'config.json');
  cfg.save(file, spec.defaults(), 'missing');
  // Write a valid compact file just under 16 MiB on disk so readRegularBytes succeeds,
  // while pretty-printed serialization (JSON.stringify(..., null, 2)) exceeds 16 MiB.
  const hugeUnknown = 'x'.repeat(16 * 1024 * 1024 - 16384);
  fs.writeFileSync(file, JSON.stringify({ ...spec.defaults(), _huge_ext: hugeUnknown }) + '\n');
  const beforeBytes = fs.readFileSync(file);
  const extraProfiles = Array.from({ length: 40 }, (_, i) => ({
    id: `p-${i}`, name: `Profile ${i} ${'z'.repeat(300)}`, model: 'gpt-test', base_url: 'https://api.example.com/v1',
  }));
  assert.throws(
    () => cfg.save(file, { ...spec.defaults(), api_profiles: extraProfiles }),
    /超过 16 MiB 上限/
  );
  assert.deepEqual(fs.readFileSync(file), beforeBytes, 'existing config.json must stay untouched on oversized save');
});

test('appearance-settings rejects NT paths, reserved device names, non-existent images, and >128 schemes while accepting real local PNG', (t) => {
  const dir = makeTemp(t, 'w103-appear-');
  const settingsDir = path.join(dir, 'Terminal', 'runtime', 'settings');
  fs.mkdirSync(settingsDir, { recursive: true });
  const file = path.join(settingsDir, 'settings.json');
  fs.writeFileSync(file, JSON.stringify({ profiles: { defaults: {}, list: [] }, schemes: [] }, null, 2));

  const prevRoot = process.env.AIEYRA_ROOT;
  process.env.AIEYRA_ROOT = dir;
  t.after(() => {
    if (prevRoot === undefined) delete process.env.AIEYRA_ROOT;
    else process.env.AIEYRA_ROOT = prevRoot;
  });

  const ver = appearance.read().version;
  for (const bad of [
    '\\??\\C:\\Windows\\bg.png',
    'relative\\bg.png',
    path.join(dir, '..', 'escape.png'),
    path.join(dir, 'CON.png'),
    path.join(dir, 'NUL .png'),
    path.join(dir, 'does-not-exist.png'),
  ]) {
    assert.throws(
      () => appearance.update({ background_image: bad }, ver),
      /无效外观参数：background_image/,
      `expected rejection for ${bad}`
    );
  }

  // Counterexample: real existing regular PNG passes
  const realPng = path.join(dir, 'wall.png');
  fs.writeFileSync(realPng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const ok = appearance.update({ background_image: realPng }, ver);
  assert.equal(ok.ok, true);
  assert.equal(ok.settings.background_image, realPng);

  // Schemes > 128 cap
  const palette = {
    background: '#000000', foreground: '#ffffff', cursorColor: '#ffffff', selectionBackground: '#222222',
    black: '#000000', red: '#ff0000', green: '#00ff00', yellow: '#ffff00', blue: '#0000ff', purple: '#ff00ff', cyan: '#00ffff', white: '#ffffff',
    brightBlack: '#111111', brightRed: '#ff1111', brightGreen: '#11ff11', brightYellow: '#ffff11', brightBlue: '#1111ff', brightPurple: '#ff11ff', brightCyan: '#11ffff', brightWhite: '#ffffff',
  };
  let curVer = ok.version;
  for (let batch = 0; batch < 2; batch++) {
    const chunk = Array.from({ length: 64 }, (_, i) => ({ name: `s-${batch}-${i}`, ...palette }));
    const r = appearance.update({ schemes: chunk }, curVer);
    assert.equal(r.ok, true);
    curVer = r.version;
  }
  assert.throws(
    () => appearance.update({ schemes: [{ name: 's-overflow', ...palette }] }, curVer),
    /配色总数超过 128 个上限/
  );
});

test('workspace transfer.imageDrops enforces global visited entry cap on large non-image trees', async () => {
  const transferUrl = pathToFileURL(path.resolve(__dirname, '../../../Program/workspace/transfer.mjs')).href;
  const { imageDrops } = await import(transferUrl);

  let visits = 0;
  function makeDir(name, depth) {
    return {
      name,
      isDirectory: true,
      isFile: false,
      createReader() {
        let done = false;
        return {
          readEntries(ok) {
            if (done) return ok([]);
            done = true;
            if (depth === 0) {
              ok(Array.from({ length: 40 }, (_, i) => makeDir(`sub-${i}`, 1)));
            } else {
              ok(Array.from({ length: 100 }, (_, i) => ({
                name: `note-${i}.txt`,
                isDirectory: false,
                isFile: true,
                file(cb) { visits++; cb({ name: `note-${i}.txt` }); },
              })));
            }
          },
        };
      },
    };
  }

  const rootDir = makeDir('huge-repo', 0);
  const groups = await imageDrops({
    items: [{ kind: 'file', webkitGetAsEntry: () => rootDir }],
    files: [],
  });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].files.length, 0);
  assert.ok(groups[0].errors.some((e) => /目录条目过多/.test(e.error)), 'must emit global visit-budget truncation error');
  assert.equal(visits, 0);
});

test('workspace iris-turn catches flush failure in finally and board clears received before replay', async () => {
  const boardSrc = fs.readFileSync(path.resolve(__dirname, '../../../Program/workspace/board.mjs'), 'utf8');
  assert.match(boardSrc, /const queued=\[\.\.\.received\.values\(\)\];\s*received\.clear\(\);/);

  const irisUrl = pathToFileURL(path.resolve(__dirname, '../../../Program/workspace/iris-turn.mjs')).href;
  const { createIrisTurns } = await import(irisUrl);
  let flushCalls = 0;
  const scene = { projectId: 'p1', folders: [], placements: [], selected: [], artifacts: {}, irisTurns: [], jobs: [], placed: {}, ignored: {} };
  const iris = createIrisTurns({
    scene,
    busy: false,
    mark() {},
    redraw() {},
    tell() {},
    receive() {},
    artist: { firstSlot: () => ({ x: 0, y: 0 }) },
    async flush() {
      flushCalls++;
      if (flushCalls >= 2) throw new Error('simulated flush failure');
    },
    async request(op) {
      if (op === 'iris_turn') return { text: 'hello from iris' };
      return {};
    },
  });
  await assert.doesNotReject(() => iris.send('hi', () => {}));
  assert.equal(scene.irisTurns.at(-1)?.state, 'answered');
  assert.equal(iris.busy, false);
});
