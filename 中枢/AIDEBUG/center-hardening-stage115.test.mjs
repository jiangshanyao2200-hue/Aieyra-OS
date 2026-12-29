import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { BrainGateway, validateUpstreamUrl } from '../Agent/brain-gateway.mjs';
import { isLiveResearchProfile } from '../Agent/shell-client.mjs';
import { sanitizeConfigObject } from '../Agent/config-sanitizer.mjs';
import { buildCoreStatusModel } from './insights.mjs';
import { summarizeToolTicker } from '../UI/chat-tool-stream.mjs';

test('Stage115: BrainGateway validates upstream in constructor/mode and blocks 302 SSRF redirect', async () => {
  assert.throws(() => new BrainGateway({ mode: 'proxy', upstream: 'file:///etc/passwd' }), /invalid_upstream_protocol/);
  assert.throws(() => new BrainGateway({ mode: 'proxy', upstream: 'http://user:pass@example.com' }), /upstream_credentials_forbidden/);

  // Internal target server that must never receive a redirected request.
  let internalHits = 0;
  const internalServer = http.createServer((req, res) => {
    internalHits++;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ secret: 'internal-admin' }));
  });
  await new Promise(resolve => internalServer.listen(0, '127.0.0.1', resolve));
  const internalPort = internalServer.address().port;

  // Malicious upstream returning 302 redirect to internalServer.
  const redirectUpstream = http.createServer((req, res) => {
    res.writeHead(302, { Location: `http://127.0.0.1:${internalPort}/admin` });
    res.end();
  });
  await new Promise(resolve => redirectUpstream.listen(0, '127.0.0.1', resolve));
  const upPort = redirectUpstream.address().port;

  const gw = new BrainGateway({ mode: 'proxy', upstream: `http://127.0.0.1:${upPort}` });
  const state = await gw.start();
  try {
    // Self-loop aliases on gateway's own port must be rejected via /bridge/mode and validateUpstreamUrl.
    for (const loopUrl of [
      `http://127.0.0.2:${state.port}`,
      `http://0.0.0.0:${state.port}`,
      `http://[::ffff:127.0.0.1]:${state.port}`,
      `http://sub.localhost:${state.port}`,
    ]) {
      assert.throws(() => validateUpstreamUrl(loopUrl, { origin: state.origin, port: state.port }), /upstream_self_loop_forbidden/);
      const r = await fetch(`${state.origin}/bridge/mode`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${state.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ upstream: loopUrl }),
      });
      assert.equal(r.status, 400, `expected 400 for self-loop ${loopUrl}`);
    }

    // Proxy turn hitting 302 redirect must fail closed without contacting internalServer.
    const proxied = await fetch(`${state.origin}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'sk-secret-do-not-forward',
      },
      body: JSON.stringify({ model: 'gpt-test', messages: [{ role: 'user', content: 'hi' }] }),
    });
    assert.equal(proxied.status, 502);
    assert.equal(internalHits, 0, '302 redirect must not be followed to internal server');
  } finally {
    await gw.stop();
    await new Promise(resolve => redirectUpstream.close(resolve));
    await new Promise(resolve => internalServer.close(resolve));
  }
});

test('Stage115: isLiveResearchProfile stays fail-safe when LOCALAPPDATA is unset', () => {
  const saved = process.env.LOCALAPPDATA;
  try {
    delete process.env.LOCALAPPDATA;
    assert.equal(
      isLiveResearchProfile('/mnt/c/Users/test/AppData/Local/AieyraOS-PublicSource/CoreData/Config/config.json'),
      true
    );
    assert.equal(
      isLiveResearchProfile('/tmp/aieyra-agent-sandbox-123/profile/Config/config.json'),
      false
    );
  } finally {
    if (saved === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = saved;
  }
});

test('Stage115: config-sanitizer keeps benign UI hotkey fields and scrubs short/long secret *_key fields', () => {
  const { config: sanitized } = sanitizeConfigObject(
    {
      hotkey: 'Ctrl+Shift+Space',
      shortcut_key: 'Alt+Shift+K',
      private_key: 'sec123',
      signing_key: 'k999',
      encryption_key: 'very-long-secret-encryption-material',
      models: {
        demo: {
          provider: 'openai',
          api_key: 'sk-real-secret-value-123456',
          base_url: 'https://api.example.com/v1',
        },
      },
    },
    { gatewayOrigin: 'http://127.0.0.1:43210' }
  );
  assert.equal(sanitized.hotkey, 'Ctrl+Shift+Space');
  assert.equal(sanitized.shortcut_key, 'Alt+Shift+K');
  assert.equal('private_key' in sanitized, false);
  assert.equal('signing_key' in sanitized, false);
  assert.equal('encryption_key' in sanitized, false);
});

test('Stage115: insights surfaces host telemetry fail and failed static nodes even when sensing is paused', () => {
  const now = Date.now();
  const model = buildCoreStatusModel({
    now,
    quality: {
      nodes: {
        'os.home': { id: 'os.home', label: 'Home', state: 'fail', next: 'check.home' },
      },
      evidence: {
        'check.home': { at: now - 5000 },
      },
    },
    senseState: { enabled: false },
    hostTelemetry: {
      schema: 'aieyra.hub.host-resource-telemetry/1',
      sampledAt: now - 5000,
      freshness: 'fresh',
      state: 'fail',
      storage: { diskUsedPercent: 99 },
    },
  });
  const byId = new Map(model.layers.map(l => [l.id, l]));
  assert.equal(byId.get('storage')?.status, 'alert');
  assert.equal(byId.get('programs')?.status, 'alert');
  assert.equal(model.state, 'alert');
});

test('Stage115: summarizeToolTicker keeps newer timestamped op over untimestamped op', () => {
  const ticker = summarizeToolTicker([
    { id: 'a', tool: 'read_file', state: 'done', updated_at: '2026-12-27T01:00:00Z', args: { path: 'new.js' } },
    { id: 'b', tool: 'read_file', state: 'done', args: { path: 'untimestamped.js' } },
  ]);
  assert.ok(ticker);
  assert.equal(ticker.id, 'a');
});

test('Stage115: desktop-status runSerialized never triggers unhandledRejection', async () => {
  const modPath = path.resolve(import.meta.dirname, './desktop-status.mjs');
  const src = fs.readFileSync(modPath, 'utf8');
  assert.ok(!src.includes('next.finally('), 'runSerialized must use next.then(cleanup, cleanup) instead of detached next.finally()');

  let unhandled = 0;
  const onUnhandled = () => { unhandled++; };
  process.on('unhandledRejection', onUnhandled);
  try {
    const map = new Map();
    const runSerialized = (m, k, fn) => {
      const prev = m.get(k) || Promise.resolve();
      const next = prev.catch(() => {}).then(fn);
      m.set(k, next);
      const cleanup = () => { if (m.get(k) === next) m.delete(k); };
      next.then(cleanup, cleanup);
      return next;
    };
    await assert.rejects(() => runSerialized(map, 'k', async () => { throw new Error('boom'); }), /boom/);
    await new Promise(r => setImmediate(r));
    assert.equal(unhandled, 0);
    assert.equal(map.size, 0);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

test('Stage115: stage-edition checks hasRedirectedAncestor for roots and runtimeBundles', () => {
  const src = fs.readFileSync(path.resolve(import.meta.dirname, '../Core/tools/stage-edition.mjs'), 'utf8');
  const matches = src.match(/hasRedirectedAncestor\(baseRoot, from\)/g) || [];
  assert.ok(matches.length >= 3, `expected >=3 hasRedirectedAncestor checks (roots, files, runtimeBundles), got ${matches.length}`);
});
