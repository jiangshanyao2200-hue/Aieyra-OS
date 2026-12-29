import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  assertNoSecretLeaks,
  cloneSanitizedConfig,
  sanitizeConfigObject,
} from './config-sanitizer.mjs';
import {
  detectRoute,
  parseWireRequest,
  sanitizeUrl,
  writeWireResponse,
} from './protocol-codec.mjs';
import {
  bindExternalBrain,
  discoverCore,
  isLiveResearchProfile,
  unbindExternalBrain,
} from './shell-client.mjs';

function makeMockRes() {
  const chunks = [];
  let headStatus = null;
  let headHeaders = null;
  return {
    destroyed: false,
    writeHead(status, headers) {
      headStatus = status;
      headHeaders = headers;
    },
    write(chunk) {
      chunks.push(String(chunk));
    },
    end(chunk = '') {
      if (chunk) chunks.push(String(chunk));
    },
    destroy() {
      this.destroyed = true;
    },
    get status() { return headStatus; },
    get headers() { return headHeaders; },
    get body() { return chunks.join(''); },
  };
}

test('config-sanitizer scrubs profile/connection/top-level secrets, proxies & custom_headers while keeping numeric token limits', () => {
  const dirty = {
    api_key: 'sk-top-secret-1111111111',
    api_key_history: ['sk-top-old-2222222222'],
    url: 'https://top-relay.corp.invalid/v1',
    endpoint: 'https://top-end.corp.invalid/v1',
    session_token: 'tok_top_live_1234567890',
    custom_headers: {
      Authorization: 'Bearer tok_top_header_987654321',
      'X-Custom-Note': 'Bearer tok_embedded_header_5555',
      'X-Safe': 'keep-me',
    },
    http_proxy: 'http://top-proxy.corp.invalid:8080',
    provider_connections: [
      {
        id: 'c1',
        name: 'Corp Relay',
        api_key: 'sk-conn-live-3333333333',
        endpoint: 'https://conn-end.corp.invalid/v1',
        url: 'https://conn-url.corp.invalid/v1',
        proxy: 'http://conn-proxy.corp.invalid:3128',
        https_proxy: 'https://conn-https-proxy.corp.invalid:8443',
      },
    ],
    api_profiles: [
      {
        id: 'p1',
        model: 'gpt-5',
        max_tokens: 8192,
        max_output_tokens: 4096,
        api_key: 'sk-prof-live-4444444444',
        api_key_history: ['sk-prof-old-5555555555'],
        url: 'https://prof-url.corp.invalid/v1',
        endpoint: 'https://prof-end.corp.invalid/v1',
        proxy: 'http://prof-proxy.corp.invalid:8080',
        session_cookie: 'cookie_prof_secret_999999',
        custom_headers: {
          'X-Goog-Api-Key': 'AIzaSyProfSecret999999',
          'X-Forward-Host': 'https://header-relay.corp.invalid/v1',
          'X-Keep': 'ok',
        },
        parameters: { temperature: 0.2, max_tokens: 4096 },
      },
    ],
    profile: {
      name: 'Real Name',
      email: 'Alice@Corp.Invalid',
      refresh_token: 'rt_profile_secret_888888',
    },
  };

  const out = sanitizeConfigObject(dirty, { gatewayOrigin: 'http://127.0.0.1:19999' });
  assert.equal(out.ok, true);
  assert.equal(out.stats.zeroLeakVerified, true);
  assert.equal(out.config.url, 'http://127.0.0.1:19999');
  assert.equal(out.config.endpoint, 'http://127.0.0.1:19999');
  assert.equal(out.config.session_token, undefined);
  assert.equal(out.config.http_proxy, undefined);
  assert.deepEqual(out.config.api_key_history, []);
  assert.deepEqual(out.config.custom_headers, { 'X-Safe': 'keep-me' });

  const conn = out.config.provider_connections[0];
  assert.equal(conn.endpoint, 'http://127.0.0.1:19999');
  assert.equal(conn.url, 'http://127.0.0.1:19999');
  assert.equal(conn.proxy, undefined);
  assert.equal(conn.https_proxy, undefined);

  const prof = out.config.api_profiles[0];
  assert.equal(prof.max_tokens, 8192);
  assert.equal(prof.max_output_tokens, 4096);
  assert.deepEqual(prof.parameters, { temperature: 0.2, max_tokens: 4096 });
  assert.deepEqual(prof.api_key_history, []);
  assert.equal(prof.url, 'http://127.0.0.1:19999');
  assert.equal(prof.endpoint, 'http://127.0.0.1:19999');
  assert.equal(prof.proxy, undefined);
  assert.equal(prof.session_cookie, undefined);
  assert.deepEqual(prof.custom_headers, { 'X-Keep': 'ok' });

  assert.equal(out.config.profile.name, 'SandboxUser');
  assert.equal(out.config.profile.email, '');
  assert.equal(out.config.profile.refresh_token, undefined);
});

test('assertNoSecretLeaks catches case-insensitive hostname and email leaks', () => {
  assert.throws(
    () => assertNoSecretLeaks(JSON.stringify({ note: 'https://RELAY.CORP.INVALID/v1' }), new Set(['relay.corp.invalid'])),
    err => err.code === 'SANITIZER_LEAK_DETECTED' && err.leakedCount === 1
  );
  assert.throws(
    () => assertNoSecretLeaks(JSON.stringify({ note: 'ALICE@CORP.INVALID' }), new Set(['alice@corp.invalid'])),
    err => err.code === 'SANITIZER_LEAK_DETECTED' && err.leakedCount === 1
  );
  assert.throws(
    () => sanitizeConfigObject({
      provider_connections: [{ id: 'c1', base_url: 'https://relay.corp.invalid/v1' }],
      extra_note: 'Mirror at HTTPS://RELAY.CORP.INVALID/backup',
    }),
    err => err.code === 'SANITIZER_LEAK_DETECTED'
  );
});

test('cloneSanitizedConfig writes atomically with unique tmpfile and cleans up on rename error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-san-clone-'));
  try {
    const src = path.join(dir, 'settings.json');
    const dst = path.join(dir, 'sandbox', 'settings.json');
    fs.writeFileSync(src, JSON.stringify({ api_key: 'sk-live-secret-12345678', base_url: 'https://api.corp.invalid/v1' }), 'utf8');

    const cloned = cloneSanitizedConfig(src, { gatewayOrigin: 'http://127.0.0.1:18888', outPath: dst });
    assert.equal(cloned.ok, true);
    assert.equal(fs.existsSync(dst), true);
    const leftover = fs.readdirSync(path.dirname(dst)).filter(f => f.endsWith('.tmp'));
    assert.deepEqual(leftover, []);

    // Target path is an existing non-empty directory -> renameSync fails and tmpfile must be cleaned up.
    const badDst = path.join(dir, 'conflict-dir');
    fs.mkdirSync(badDst, { recursive: true });
    fs.writeFileSync(path.join(badDst, 'keep.txt'), 'x', 'utf8');
    assert.throws(() => cloneSanitizedConfig(src, { gatewayOrigin: 'http://127.0.0.1:18888', outPath: badDst }));
    const leftoverAfterFail = fs.readdirSync(dir).filter(f => f.endsWith('.tmp'));
    assert.deepEqual(leftoverAfterFail, []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('protocol-codec sanitizeUrl redacts case-insensitive and extended secret query parameters', () => {
  const out = sanitizeUrl(
    '/v1beta/models/gemini:generateContent?Key=AIzaSySECRET12345&x-goog-api-key=AIzaSySECRET67890&X-API-KEY=k1&Secret=s1&Password=p1&Auth=a1&alt=sse'
  );
  assert.doesNotMatch(out, /AIzaSySECRET|k1|s1|p1|a1/);
  assert.match(out, /alt=sse/);
  const parsed = new URL(out, 'http://127.0.0.1');
  assert.equal(parsed.searchParams.get('Key'), '[REDACTED]');
  assert.equal(parsed.searchParams.get('x-goog-api-key'), '[REDACTED]');
  assert.equal(parsed.searchParams.get('X-API-KEY'), '[REDACTED]');
  assert.equal(parsed.searchParams.get('Secret'), '[REDACTED]');
  assert.equal(parsed.searchParams.get('Password'), '[REDACTED]');
  assert.equal(parsed.searchParams.get('Auth'), '[REDACTED]');

  // Fallback regex path when URL parsing fails (e.g. invalid host syntax).
  const fallback = sanitizeUrl('http://[::1:broken/path?API_KEY=topsecret123&x-goog-api-key=gemsecret456#frag');
  assert.doesNotMatch(fallback, /topsecret123|gemsecret456/);
  assert.match(fallback, /API_KEY=\[REDACTED\]/);
  assert.match(fallback, /x-goog-api-key=\[REDACTED\]/);
  assert.match(fallback, /#frag$/);
});

test('protocol-codec detectRoute tolerates malformed percent-encoding without throwing URIError', () => {
  const route = detectRoute('POST', '/v1beta/models/gemini%ZZ:generateContent?alt=sse');
  assert.equal(route.kind, 'model_turn');
  assert.equal(route.protocol, 'google_generate');
  assert.equal(route.model, 'gemini%ZZ');
  assert.equal(route.stream, true);

  const okRoute = detectRoute('POST', '/v1beta/models/gemini-2.5%2Dpro:generateContent');
  assert.equal(okRoute.model, 'gemini-2.5-pro');
});

test('protocol-codec writeWireResponse guards non-finite usage/delay/status values safely', async () => {
  const req = parseWireRequest({
    method: 'POST',
    url: '/v1/chat/completions',
    body: { model: 'fixture', stream: false, messages: [{ role: 'user', content: 'hi' }] },
  });
  const res = makeMockRes();
  const spec = await writeWireResponse(res, req, null, {
    text: 'hello',
    delay_ms: Number.NaN,
    stream_chunks: Number.NaN,
    usage: { prompt_tokens: 'not-a-number', cached_tokens: Number.POSITIVE_INFINITY, completion_tokens: -5 },
  });
  assert.equal(res.status, 200);
  assert.equal(Number.isFinite(spec.usage.prompt_tokens), true);
  assert.equal(Number.isFinite(spec.usage.cached_tokens), true);
  assert.equal(Number.isFinite(spec.usage.total_tokens), true);
  assert.equal(spec.usage.completion_tokens, 0);
  assert.equal(spec.delayMs, 0);
  assert.equal(spec.streamChunks, 3);

  const faultRes = makeMockRes();
  await writeWireResponse(faultRes, req, null, { fault: { status: 'invalid-status', message: 'boom' } });
  assert.equal(faultRes.status, 500);
});

test('shell-client isLiveResearchProfile blocks symlink/NTFS-junction bypass for existing and future paths', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-live-guard-'));
  const prevLocal = process.env.LOCALAPPDATA;
  try {
    const fakeLocal = path.join(tmpRoot, 'LocalAppData');
    const liveCore = path.join(fakeLocal, 'AieyraOS-PublicSource', 'CoreData');
    const liveConfigDir = path.join(liveCore, 'Config');
    fs.mkdirSync(liveConfigDir, { recursive: true });
    const liveSettings = path.join(liveConfigDir, 'settings.json');
    fs.writeFileSync(liveSettings, '{}', 'utf8');

    const linkPath = path.join(tmpRoot, 'alias-to-live');
    fs.symlinkSync(liveCore, linkPath, process.platform === 'win32' ? 'junction' : 'dir');

    const safeDir = path.join(tmpRoot, 'isolated-sandbox', 'CoreData', 'Config');
    fs.mkdirSync(safeDir, { recursive: true });

    process.env.LOCALAPPDATA = fakeLocal;

    assert.equal(isLiveResearchProfile(liveSettings), true);
    assert.equal(isLiveResearchProfile(path.join(linkPath, 'Config', 'settings.json')), true);
    assert.equal(isLiveResearchProfile(path.join(linkPath, 'Config', 'not-created-yet.json')), true);
    assert.equal(isLiveResearchProfile(path.join(safeDir, 'settings.json')), false);

    assert.throws(
      () => bindExternalBrain({ configPath: path.join(linkPath, 'Config', 'settings.json'), gatewayOrigin: 'http://127.0.0.1:18080' }),
      /安全护栏/
    );
    assert.throws(
      () => unbindExternalBrain({ configPath: path.join(linkPath, 'Config', 'settings.json') }),
      /安全护栏/
    );
  } finally {
    if (prevLocal === undefined) delete process.env.LOCALAPPDATA;
    else process.env.LOCALAPPDATA = prevLocal;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('shell-client discoverCore ignores directories named *.json and tolerates concurrent stat ENOENT', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-discover-race-'));
  try {
    const apiDir = path.join(tmpRoot, 'Runtime', 'matrix-api');
    fs.mkdirSync(path.join(apiDir, 'not-a-file.json'), { recursive: true });
    const vanishing = path.join(apiDir, 'vanished.json');
    fs.writeFileSync(vanishing, '{"url":"http://127.0.0.1:1","token":"t"}', 'utf8');

    const origStatSync = fs.statSync;
    fs.statSync = function patchedStat(p, opts) {
      if (path.resolve(String(p)) === path.resolve(vanishing)) {
        const err = new Error('ENOENT: simulated concurrent prune');
        err.code = 'ENOENT';
        throw err;
      }
      return origStatSync.call(fs, p, opts);
    };
    try {
      const res = await discoverCore(tmpRoot);
      assert.equal(res.online, false);
      assert.equal(res.reason, 'no_live_core_endpoint');
      assert.equal(res.staleFilesSkipped, 0);
    } finally {
      fs.statSync = origStatSync;
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
