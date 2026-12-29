'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const catalog = require('../src/model-catalog.cjs');
const providerUrl = require('../src/provider-url.cjs');
const roleMedia = require('../src/role-media.cjs');
const GATEWAY = require('../../../Contracts/official-services.json').gateway;

test('model-catalog museKind and nativeReference ignore Object.prototype keys', () => {
  for (const key of ['toString', 'constructor', 'valueOf', '__proto__']) {
    assert.equal(catalog.museKind({ base_url: GATEWAY, model: key }), '');
    assert.equal(catalog.nativeReference(key + '/gpt-4o'), undefined);
  }
  assert.equal(catalog.museKind({ base_url: GATEWAY, model: 'muse-video' }), 'video');
  assert.equal(catalog.museKind({ base_url: GATEWAY, model: 'muse-image' }), 'image');
  assert.equal(catalog.museKind({ base_url: GATEWAY, model: 'muse-spark' }), 'chat');
});

test('model-catalog apply preserves reasoning_effort on invalid reasoning_budget and handles adaptive always_thinking & empty wire_path', () => {
  // Find a real reviewed model rule or verify behavior against a reviewed catalog profile.
  const claudeAdaptive = {
    id: 'p1',
    provider: 'aieyra-gateway',
    base_url: GATEWAY,
    model: 'claude-opus-4-6',
    api_protocol: 'anthropic_messages',
  };
  const r = catalog.rule(claudeAdaptive);
  if (r && r.parameter_specs?.some(f => f.key === 'reasoning_budget') && r.parameter_specs?.some(f => f.key === 'reasoning_effort')) {
    const body = { stream: true };
    const applied = catalog.apply({
      active_profile: 'p1',
      api_profiles: [claudeAdaptive],
      model_options: { reasoning_effort: 'high', reasoning_budget: -999 },
    }, body);
    assert.equal(applied, true);
    // Invalid negative reasoning_budget must NOT wipe out valid reasoning_effort.
    assert.equal(body.output_config?.effort ?? body.reasoning_effort ?? body.reasoning?.effort, 'high');
  }
  // Verify empty wire_path guard and adaptive always_thinking parity directly in apply() source & contract.
  const src = fs.readFileSync(require.resolve('../src/model-catalog.cjs'), 'utf8');
  assert.match(src, /let budgetProvided=false,thinkingModeSpec=null;/);
  assert.match(src, /if\(budgetProvided&&!r\.ignore_budget\)delete opts\.reasoning_effort;/);
  assert.match(src, /Array\.isArray\(f\.wire_path\)&&f\.wire_path\.length/);
  assert.match(src, /!thinkingModeSpec\.values\?\.includes\('enabled'\)&&thinkingModeSpec\.values\?\.includes\('adaptive'\)\?'adaptive':'enabled'/);
});

test('provider-url baseURL and isLoopbackURL reject ASCII control characters while accepting clean URLs', () => {
  for (const bad of [
    'https://api.example.com/v1\x00',
    'https://api.example.com/v1\x07',
    'https://api.example.com/v1\x1f',
    'https://api.example.com/v1\x7f',
    'http://127.0.0.1:8080/v1\x00',
  ]) {
    assert.throws(() => providerUrl.baseURL(bad), /HTTPS/);
    assert.equal(providerUrl.isLoopbackURL(bad), false);
  }
  assert.equal(providerUrl.baseURL('https://api.example.com/v1/responses'), 'https://api.example.com/v1');
  assert.equal(providerUrl.isLoopbackURL('http://127.0.0.1:8080/v1'), true);
});

test('role-media contacts skips oversized contact files and selections ignores prototype keys', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w46-rolemedia-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const configFile = path.join(dir, 'config.json');
  const contactsDir = path.join(require('../src/paths.cjs').privatePath(configFile, 'conversations'), 'contacts');
  fs.mkdirSync(contactsDir, { recursive: true });
  const goodId = 'a'.repeat(32);
  const bigId = 'b'.repeat(32);
  fs.writeFileSync(path.join(contactsDir, `${goodId}.json`), JSON.stringify({ name: 'GoodContact', program: '' }));
  fs.writeFileSync(path.join(contactsDir, `${bigId}.json`), 'x'.repeat(1024 * 1024 + 16));

  const rows = roleMedia.contacts(configFile);
  assert.ok(rows.some(r => r.id === goodId && r.name === 'GoodContact'));
  assert.ok(!rows.some(r => r.id === bigId), 'oversized contact file was not skipped');

  const protoSel = roleMedia.selections({ role_media: {} }, { id: 'toString' });
  assert.deepEqual(protoSel, { image: null, video: null });
});
