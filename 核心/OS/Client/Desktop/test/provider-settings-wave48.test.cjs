'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const prov = require('../src/provider-settings.cjs');
const gw = require('../src/gateway-reference.cjs');
const probe = require('../src/capability-probe.cjs');

test('provider-settings textRequest cancels body on HTTP error and size overflow, and tolerates null body', async () => {
  let errCancelled = false;
  await assert.rejects(
    prov.textRequest('https://api.example.test/v1/models', 'k', async () => ({
      ok: false,
      status: 503,
      body: { cancel: async () => { errCancelled = true; } },
    })),
    /HTTP 503/,
  );
  assert.equal(errCancelled, true, 'HTTP error response body stream was not cancelled');

  let overflowCancelled = false;
  await assert.rejects(
    prov.textRequest('https://api.example.test/v1/models', 'k', async () => ({
      ok: true,
      status: 200,
      body: {
        async *[Symbol.asyncIterator]() { yield Buffer.alloc(100); yield Buffer.alloc(100); },
        cancel: async () => { overflowCancelled = true; },
      },
    }), 50),
    /size limit/,
  );
  assert.equal(overflowCancelled, true, 'oversized response body stream was not cancelled');

  const fallbackText = await prov.textRequest('https://api.example.test/v1/models', 'k', async () => ({
    ok: true,
    status: 200,
    body: null,
    text: async () => '{"data":[]}',
  }));
  assert.equal(fallbackText, '{"data":[]}');
});

test('provider-settings normalizeCatalog bounds >5000 items upfront and gatewayMetadata guards stale rejection race', async t => {
  const huge = { data: Array.from({ length: 5001 }, (_, i) => ({ id: 'm-' + i })) };
  assert.throws(() => prov.normalizeCatalog('openrouter', huge), /Invalid model catalog/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-w48-gwmeta-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const cfg = path.join(dir, 'config.json');

  let rejectFirst;
  let callCount = 0;
  const fetcher = async () => {
    callCount++;
    if (callCount === 1) {
      return new Promise((_res, rej) => { rejectFirst = rej; });
    }
    return {
      ok: true,
      status: 200,
      body: null,
      text: async () => JSON.stringify({ success: true, data: [{ model_name: 'gpt-5', billing_mode: 'standard', quota_type: 0, model_ratio: 1 }] }),
    };
  };
  const ps = prov.createProviderSettings(fetcher, cfg);
  const p1 = ps.gatewayMetadata(false);
  const p2 = ps.gatewayMetadata(true);
  const res2 = await p2;
  assert.equal(res2.records.length, 1);
  // Stale p1 fails AFTER p2 succeeded -> must NOT wipe out p2's cached sharedMetadata!
  rejectFirst(new Error('stale timeout'));
  await assert.rejects(p1, /stale timeout/);
  const p3 = await ps.gatewayMetadata(false);
  assert.equal(p3.records[0].id, 'gpt-5');
  assert.equal(callCount, 2, 'stale rejection cleared newer sharedMetadata cache');
});

test('gateway-reference rejects prototype-key pricing/routes, oversized catalogs, traversal paths, and long billing expressions', () => {
  const res = gw.normalizeGateway({
    success: true,
    supported_endpoint: { openai: { path: '/v1/chat/completions' }, bad: { path: '/v1/../admin' } },
    data: [
      {
        model_name: 'model-a',
        billing_mode: 'tiered_expr',
        billing_expr: 'tier("bad", constructor*2 + toString*3)',
        supported_endpoint_types: ['toString', 'openai', 'bad'],
      },
      {
        model_name: 'model-long',
        billing_mode: 'tiered_expr',
        billing_expr: 'len <= 1000 ? tier("a", p*1) : ' + 'x'.repeat(600),
      },
    ],
  });
  assert.equal(res.length, 2);
  assert.deepEqual(res[0].pricing, { unit: 'dynamic' });
  const protoRoute = res[0].parameters.routes.find(r => r.type === 'toString');
  assert.equal(protoRoute.protocol, '');
  assert.equal(protoRoute.path, undefined);
  const badRoute = res[0].parameters.routes.find(r => r.type === 'bad');
  assert.equal(badRoute.path, undefined, 'traversal route path was accepted');
  const goodRoute = res[0].parameters.routes.find(r => r.type === 'openai');
  assert.equal(goodRoute.protocol, 'chat_completions');
  assert.equal(goodRoute.path, '/v1/chat/completions');
  assert.deepEqual(res[1].pricing, { unit: 'dynamic' });

  assert.throws(
    () => gw.normalizeGateway({ success: true, data: Array.from({ length: 5001 }, (_, i) => ({ model_name: 'm' + i })) }),
    /目录不可用/,
  );
});

test('capability-probe clamps reasoning_budget sample to f.max when f.max < 1024', async () => {
  const seen = [];
  const profile = {
    id: 'p1',
    connection_id: 'c1',
    provider: 'custom',
    model: 'small-budget-model',
    base_url: 'https://relay.example.test/v1',
    api_protocol: 'anthropic_messages',
    adapter: 'openai',
    enabled: true,
    output_limit: 2048,
    parameter_specs: [
      { key: 'stream', type: 'boolean' },
      { key: 'max_tokens', type: 'integer', min: 1, max: 2048 },
      { key: 'reasoning_budget', type: 'integer', min: 128, max: 512 },
    ],
    parameters: { max_tokens: 1024, stream: true, thinking_type: 'disabled', response_format: 'text', model_options: {} },
  };
  const out = await probe.probe(
    { api_profiles: [profile], provider_connections: [{ id: 'c1', provider: 'custom', base_url: profile.base_url, api_key: 'k' }], active_profile: 'p1' },
    profile,
    ['reasoning_budget'],
    async s => { seen.push(s.model_options?.reasoning_budget); return { elapsedMs: 5 }; },
  );
  assert.equal(out.ok, true);
  assert.equal(out.results[0].state, 'request_accepted');
  assert.equal(out.results[0].sample, 512);
  assert.ok(seen.includes(512));
});
