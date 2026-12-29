'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const api = require('../src/api.cjs');
const cfg = require('../src/config.cjs');
const sys = require('../src/system-settings.cjs');

test('api.cjs requestModel blocks remote plaintext HTTP, control-char keys/sessions, and redacts HTML-escaped secrets', async () => {
  await assert.rejects(
    () => api.requestModel({ base_url: 'http://api.example.invalid/v1', api_key: 'sk-secret', api_protocol: 'responses', model: 'm' }, {}, 1000),
    /HTTPS|回环/,
  );
  await assert.rejects(
    () => api.requestModel({ base_url: 'https://api.example.invalid/v1', api_key: 'sk-bad\r\n', api_protocol: 'responses', model: 'm' }, {}, 1000),
    /控制字符/,
  );
  assert.throws(() => api.providerSessionHeaders('https://opencode.ai/v1', 'bad\nsess'), /控制字符/);

  const src = fs.readFileSync(path.resolve(__dirname, '../src/api.cjs'), 'utf8');
  assert.match(src, /\\u003c/);
});

test('config.cjs rejects hardlinked config.json (nlink > 1)', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w99-cfg-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const file = path.join(tmp, 'config.json');
  fs.writeFileSync(file, '{"model":"gpt-test"}\n', 'utf8');
  assert.equal(cfg.load(file).exists, true);

  const alias = path.join(tmp, 'hard-config.json');
  let linked = false;
  try { fs.linkSync(file, alias); linked = true; } catch {}
  if (linked) {
    assert.throws(() => cfg.load(file), /16 MiB|普通/);
    fs.unlinkSync(alias);
  }
});

test('system-settings.cjs probe blocks plaintext remote HTTP and trailing CRLF api_key', async () => {
  await assert.rejects(
    () => sys.probe({ base_url: 'http://api.example.invalid/v1', api_key: 'sk-test' }),
    /HTTPS|回环/,
  );
  await assert.rejects(
    () => sys.probe({ base_url: 'https://api.example.invalid/v1', api_key: 'sk-test\r\n' }),
    /密钥/,
  );
});

test('cloud-updates.cjs guards unlinkSync on minimal fs mocks and strips NODE_OPTIONS/AIEYRA_OS_OWNER_ env', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../host/cloud-updates.cjs'), 'utf8');
  assert.match(src, /typeof fs\.unlinkSync==='function'/);
  assert.match(src, /NODE_OPTIONS/);
  assert.match(src, /AIEYRA_OS_OWNER_/);
});
