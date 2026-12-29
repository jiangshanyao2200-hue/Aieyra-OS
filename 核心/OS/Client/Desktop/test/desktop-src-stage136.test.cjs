'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const Module = require('node:module');

const { localRelease } = require('../src/release-check.cjs');
const paths = require('../src/paths.cjs');
const jsonc = require('../src/jsonc.cjs');
const { observe, observeUsage } = require('../src/model-observation.cjs');
const { diagnose } = require('../src/model-diagnostics.cjs');
const matrixProfile = require('../src/matrix-window-profile.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('Stage 136: release-check blocks symlink/hardlink executable & receipt and normalizes build_id case', async (t) => {
  const dir = makeTemp(t, 'stage136-rel-');
  const exe = path.join(dir, 'app.bin');
  fs.writeFileSync(exe, 'payload-v1');
  const sha = crypto.createHash('sha256').update('payload-v1').digest('hex');
  const buildId = 'a'.repeat(32);
  fs.writeFileSync(exe + '.build.json', JSON.stringify({ build: { build_id: buildId.toUpperCase() }, binarySHA: sha.toUpperCase() }));

  // Case-insensitive build_id & binarySHA matching succeeds.
  const rel = localRelease({ executable: exe, build: { build_id: buildId } });
  const ok = await rel.verify();
  assert.equal(ok.state, 'current');

  // Hardlinked executable must fail closed (state: unknown).
  fs.linkSync(exe, path.join(dir, 'exe-hardlink.bin'));
  const linked = await localRelease({ executable: exe, build: { build_id: buildId } }).verify();
  assert.equal(linked.state, 'unknown');

  // Symlinked executable or receipt on POSIX must fail closed.
  if (process.platform !== 'win32') {
    const exe2 = path.join(dir, 'real.bin');
    const sym = path.join(dir, 'sym.bin');
    fs.writeFileSync(exe2, 'payload-v2');
    fs.symlinkSync(exe2, sym);
    fs.writeFileSync(sym + '.build.json', JSON.stringify({
      build: { build_id: buildId },
      binarySHA: crypto.createHash('sha256').update('payload-v2').digest('hex'),
    }));
    const symRes = await localRelease({ executable: sym, build: { build_id: buildId } }).verify();
    assert.equal(symRes.state, 'unknown');
  }
});

test('Stage 136: paths rejects UNC, NT device and control chars in resolveConfigPath/resolvePromptDir', () => {
  assert.throws(() => paths.resolveConfigPath('\\\\server\\share\\config.json'));
  assert.throws(() => paths.resolveConfigPath('\\??\\C:\\config.json'));
  assert.throws(() => paths.resolveConfigPath('C:\\bad\r\npath\\config.json'));
  assert.throws(() => paths.resolvePromptDir('\\\\server\\share\\prompts'));
  assert.throws(() => paths.resolvePromptDir('/tmp/bad\x00dir'));
});

test('Stage 136: jsonc strips comments and trailing commas in linear O(N) time on large payloads', () => {
  // Verify exact semantics with strings containing URLs, escaped quotes, and commas.
  const parsed = jsonc.parse(`{
    // comment with https://example.com
    "url": "https://example.com/a/*not-comment*/,]", /* block */
    "arr": [1, 2, 3, ],
  }`);
  assert.deepEqual(parsed, { url: 'https://example.com/a/*not-comment*/,]', arr: [1, 2, 3] });

  // Performance regression test: 40,000 trailing/inner commas must finish well under 1s (previously quadratic!).
  const items = Array.from({ length: 40000 }, (_, i) => i).join(',');
  const big = `[${items}, ]`;
  const t0 = Date.now();
  const out = jsonc.parse(big);
  const elapsed = Date.now() - t0;
  assert.equal(out.length, 40000);
  assert.ok(elapsed < 2000, `expected linear parse (<2000ms), got ${elapsed}ms`);
});

test('Stage 136: model-observation guards null/malformed payloads, rejects negative/NaN usage, and supports array chat content', () => {
  assert.deepEqual(observeUsage('chat_completions', null), {
    input_tokens: null,
    output_tokens: null,
    cache_read_tokens: null,
    reasoning_tokens: null,
  });
  assert.deepEqual(
    observeUsage('chat_completions', {
      usage: { prompt_tokens: -5, completion_tokens: NaN, prompt_tokens_details: { cached_tokens: '10' } },
    }),
    { input_tokens: null, output_tokens: null, cache_read_tokens: null, reasoning_tokens: null }
  );

  // OpenAI array-of-parts chat content must contribute to reply_chars instead of returning 0.
  const obs = observe('chat_completions', {
    choices: [{ finish_reason: 'stop', message: { content: [{ type: 'text', text: 'hello ' }, { type: 'text', text: 'world' }] } }],
    usage: { prompt_tokens: 12, completion_tokens: 5 },
  });
  assert.equal(obs.completed, true);
  assert.equal(obs.reply_chars, 11);
  assert.equal(obs.input_tokens, 12);
  assert.equal(obs.output_tokens, 5);

  // Malformed non-array fields across all protocols never throw TypeError.
  for (const proto of ['responses', 'anthropic_messages', 'google_generate', 'chat_completions']) {
    const res = observe(proto, { output: 'bad', content: 42, candidates: 'bad', choices: 'bad' });
    assert.equal(res.completed, false);
    assert.equal(res.reply_chars, 0);
  }
});

test('Stage 136: model-diagnostics handles malformed tool arguments and array chat replies cleanly without crashing', async () => {
  const input = {
    provider_connections: [{ id: 'c1', name: 'P', provider: 'custom', base_url: 'https://api.example.com/v1', api_key: 'sk-test-secret-123456', enabled: true }],
    api_profiles: [{ id: 'p1', name: 'Test', connection_id: 'c1', model: 'gpt-4o', api_protocol: 'chat_completions', base_url: 'https://api.example.com/v1', api_key: 'sk-test-secret-123456', enabled: true }],
    active_profile: 'p1',
  };
  let callCount = 0;
  let capturedNonce = '';
  const res = await diagnose(input, 'p1', 'tools', async (_s, body) => {
    callCount++;
    if (callCount === 1) {
      const userMsg = (body.messages || []).find((m) => m.role === 'user');
      const m = String(userMsg?.content || '').match(/nonce ([a-f0-9]+)/);
      capturedNonce = m[1];
      return {
        choices: [{
          finish_reason: 'tool_calls',
          message: {
            role: 'assistant',
            tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'verify_matrix', arguments: JSON.stringify({ nonce: capturedNonce }) } }],
          },
        }],
      };
    }
    const challenge = body.messages[body.messages.length - 1].content;
    return {
      choices: [{ finish_reason: 'stop', message: { content: [{ type: 'text', text: challenge }] } }],
    };
  });
  assert.deepEqual(res.report.errors, []);
  assert.equal(res.ok, true);
  assert.equal(res.report.tools.ok, true);

  // Malformed non-JSON tool arguments fail gracefully in report.errors instead of crashing with uncaught TypeError.
  const bad = await diagnose(input, 'p1', 'tools', async () => ({
    choices: [{ finish_reason: 'tool_calls', message: { tool_calls: [{ id: 'c1', function: { name: 'verify_matrix', arguments: null } }] } }],
  }));
  assert.equal(bad.ok, false);
  assert.match(bad.report.errors[0].message, /工具参数验证失败/);
});

test('Stage 136: matrix-window-profile blocks UNC/control config paths and null objects in confirm()', () => {
  const app = { setPath() {} };
  const base = { port: 21201, token: 'a'.repeat(64), task_id: '', session_id: '' };
  assert.throws(() => matrixProfile.prepare(app, null));
  assert.throws(() => matrixProfile.prepare(app, { ...base, config: '\\\\server\\share\\config.json' }));
  assert.throws(() => matrixProfile.prepare(app, { ...base, config: '\\??\\C:\\config.json' }));
  assert.throws(() => matrixProfile.confirm(base, null), /owner/);
  assert.throws(() => matrixProfile.confirm(base, Object.create({ config: 'x', session_id: '', task_id: '' })), /owner/);
});

test('Stage 136: preload.cjs blocks prototype-key actions and non-function listeners', async (t) => {
  let exposed = null;
  const invoked = [];
  const origLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (request === 'electron') {
      return {
        contextBridge: { exposeInMainWorld: (_name, api) => { exposed = api; } },
        ipcRenderer: {
          invoke: (ch, payload) => { invoked.push(ch); return Promise.resolve({ ch, payload }); },
          on: () => {},
          removeListener: () => {},
        },
      };
    }
    return origLoad.apply(this, arguments);
  };
  const preloadPath = require.resolve('../src/preload.cjs');
  delete require.cache[preloadPath];
  t.after(() => {
    Module._load = origLoad;
    delete require.cache[preloadPath];
  });
  require(preloadPath);
  assert.ok(exposed);

  await assert.rejects(() => exposed.providerAction('toString', {}, '1'), /Unsupported provider action/);
  await assert.rejects(() => exposed.providerAction('constructor', {}, '1'), /Unsupported provider action/);
  await assert.rejects(() => exposed.poolAction('__proto__', {}, '1'), /Unsupported pool action/);
  assert.deepEqual(invoked, []);

  const ok = await exposed.providerAction('select', {}, '1');
  assert.equal(ok.ch, 'provider:select');
  assert.throws(() => exposed.onCloseRequested('not-a-fn'), TypeError);
  assert.throws(() => exposed.onExternalChange(null), TypeError);
});
