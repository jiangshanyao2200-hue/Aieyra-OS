'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');

const BROWSER_SVC = path.resolve(__dirname, '../../../Program/official/browser/service');
const { createBrowserExternalAccess } = require(path.join(BROWSER_SVC, 'browser-external-access.cjs'));
const { createTimeline, describe } = require(path.join(BROWSER_SVC, 'browser-observation.cjs'));
const { permissionKeys } = require(path.join(BROWSER_SVC, 'browser-permissions.cjs'));
const { dropListURL, readDropList } = require(path.join(BROWSER_SVC, 'browser-proxy-reputation.cjs'));

function postJSON(url, token, body) {
  const u = new URL(url);
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(typeof body === 'string' ? body : JSON.stringify(body));
  });
}

test('browser-external-access enforces canonical depth limit, preserves pending cap across timed-out hung jobs, and reclaims expired server cleanly', async t => {
  let releases = [];
  const access = createBrowserExternalAccess({
    lifetimeMs: 60,
    operationTimeoutMs: 30,
    describe: () => ({ tabs: 1 }),
    execute: () => new Promise(resolve => { releases.push(() => resolve({ ok: true })); }),
  });
  t.after(() => {
    for (const r of releases) r();
    access.close();
  });
  const info = await access.start();

  // 1) Deeply nested JSON arguments (>32 levels) rejected cleanly with 400 (no stack overflow!)
  let deep = 'leaf';
  for (let i = 0; i < 40; i++) deep = [deep];
  const rDeep = await postJSON(info.base_url + '/api/browser/v1/execute', info.token, {
    request_id: 'deep-1',
    arguments: { action: 'tabs', extra: deep },
  });
  assert.equal(rDeep.status, 400);

  // 2) Deeply nested valid-key argument (>32 levels) also rejected by canonical depth cap
  const rDeepValid = await postJSON(info.base_url + '/api/browser/v1/execute', info.token, {
    request_id: 'deep-2',
    arguments: { action: 'find', text: deep },
  });
  assert.equal(rDeepValid.status, 400);
  assert.match(rDeepValid.body, /arguments_too_deep/);

  // 3) 4 hung requests that time out STILL hold pending slots until actually settled -> 5th returns 429!
  const access2 = createBrowserExternalAccess({
    lifetimeMs: 30000,
    operationTimeoutMs: 25,
    describe: () => ({ tabs: 1 }),
    execute: () => new Promise(resolve => { releases.push(() => resolve({ ok: true })); }),
  });
  t.after(() => access2.close());
  const info2 = await access2.start();
  for (let i = 0; i < 4; i++) {
    const r = await postJSON(info2.base_url + '/api/browser/v1/execute', info2.token, {
      request_id: `hung-${i}`,
      arguments: { action: 'tabs' },
    });
    assert.equal(r.status, 200);
    assert.equal(JSON.parse(r.body).state, 'unknown');
  }
  const r5 = await postJSON(info2.base_url + '/api/browser/v1/execute', info2.token, {
    request_id: 'hung-5',
    arguments: { action: 'tabs' },
  });
  assert.equal(r5.status, 429);
  assert.match(r5.body, /browser_access_busy/);
});

test('browser-observation prevents NaN duration_ms and guards isContentEditable ancestors', () => {
  const tl = createTimeline({ origin: 'https://example.com', frame: 'f1', task: 't1' });
  tl.event('Network.requestWillBeSent', {
    requestId: 'req-1', frameId: 'f1', type: 'Fetch', timestamp: 10,
    request: { url: 'https://example.com/api', method: 'GET' },
  });
  // Missing/non-finite timestamp on loadingFinished must not emit NaN duration_ms
  tl.event('Network.loadingFinished', { requestId: 'req-1', timestamp: undefined, encodedDataLength: 100 });
  const ev = tl.read().events[0];
  assert.equal(ev.state, 'finished');
  assert.equal('duration_ms' in ev, false);

  const src = describe.toString();
  assert.match(src, /isContentEditable/);
  assert.match(src, /closest\?\.\('\[contenteditable\]'\)/);
});

test('browser-permissions handles null details and isolates grants by embeddingOrigin', () => {
  assert.doesNotThrow(() => permissionKeys('main', 'notifications', 'https://trusted.test', null));
  assert.equal(permissionKeys('main', 'notifications', 'https://trusted.test', null).length, 1);

  const topKeys = permissionKeys('main', 'media', 'https://trusted.test', { mediaType: 'audio' });
  const embeddedKeys = permissionKeys('main', 'media', 'https://trusted.test', {
    mediaType: 'audio',
    embeddingOrigin: 'https://third-party.test',
  });
  assert.equal(topKeys.length, 1);
  assert.equal(embeddedKeys.length, 1);
  assert.notEqual(topKeys[0], embeddedKeys[0], 'embedded iframe must not inherit top-level origin grant');

  // Invalid embeddingOrigin fails closed
  assert.deepEqual(
    permissionKeys('main', 'media', 'https://trusted.test', { mediaType: 'audio', embeddingOrigin: 'javascript:alert(1)' }),
    [],
  );
});

test('browser-proxy-reputation unmaps IPv4-mapped IPv6 exit IPs into DROPv4', () => {
  assert.equal(dropListURL('::ffff:198.51.100.42'), 'https://www.spamhaus.org/drop/drop_v4.json');
  assert.equal(dropListURL('::ffff:c633:642a'), 'https://www.spamhaus.org/drop/drop_v4.json');
  const now = Math.floor(Date.now() / 1000);
  const body = `${JSON.stringify({ cidr: '198.51.100.0/24' })}\n${JSON.stringify({ type: 'metadata', records: 1, timestamp: now })}`;
  const list = readDropList(body, 4);
  assert.equal(list.has('::ffff:198.51.100.42'), true);
  assert.equal(list.has('::ffff:c633:642a'), true);
  assert.equal(list.has('::ffff:203.0.113.5'), false);
});
