'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');

const BROWSER_SVC = path.resolve(__dirname, '../../../Program/official/browser/service');
const { createBrowserExternalAccess } = require(path.join(BROWSER_SVC, 'browser-external-access.cjs'));
const { readDropList, dropListURL } = require(path.join(BROWSER_SVC, 'browser-proxy-reputation.cjs'));
const { createTimeline, describe } = require(path.join(BROWSER_SVC, 'browser-observation.cjs'));
const { tableStep } = require(path.join(BROWSER_SVC, 'browser-table.cjs'));
const { development } = require(path.join(BROWSER_SVC, 'browser-development.cjs'));

function postRaw(url, { headers = {}, body = '' } = {}) {
  const u = new URL(url);
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname + u.search,
      method: 'POST',
      headers,
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('browser-external-access handles timeout rejection without unhandledRejection, undefined execute results, and blocks browser fetch/referer headers', async t => {
  const unhandled = [];
  const onUnhandled = err => unhandled.push(err);
  process.on('unhandledRejection', onUnhandled);
  t.after(() => process.off('unhandledRejection', onUnhandled));

  let mode = 'undefined';
  const access = createBrowserExternalAccess({
    operationTimeoutMs: 40,
    describe: () => ({ tabs: 1 }),
    execute: async () => {
      if (mode === 'undefined') return undefined;
      if (mode === 'late_reject') {
        await new Promise(r => setTimeout(r, 90));
        throw new Error('late_boom');
      }
      return { ok: true };
    },
  });
  t.after(() => access.close());
  const info = await access.start();

  // 1) Reject browser Sec-Fetch-Mode / Sec-Fetch-Dest / Referer headers with 403
  for (const extra of [{ 'Sec-Fetch-Mode': 'cors' }, { 'Sec-Fetch-Dest': 'empty' }, { Referer: 'https://evil.example/' }]) {
    const res = await postRaw(info.base_url + '/api/browser/v1/execute', {
      headers: {
        Authorization: 'Bearer ' + info.token,
        'Content-Type': 'application/json',
        ...extra,
      },
      body: JSON.stringify({ request_id: 'r-hdr', arguments: { action: 'tabs' } }),
    });
    assert.equal(res.status, 403);
  }

  // 2) undefined execute() return completes cleanly as null instead of throwing TypeError
  const rUndef = await postRaw(info.base_url + '/api/browser/v1/execute', {
    headers: { Authorization: 'Bearer ' + info.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ request_id: 'r-undef', arguments: { action: 'tabs' } }),
  });
  assert.equal(rUndef.status, 200);
  const parsedUndef = JSON.parse(rUndef.body);
  assert.equal(parsedUndef.state, 'completed');
  assert.equal(parsedUndef.result, null);

  // 3) Late rejection after timeout MUST NOT trigger process unhandledRejection
  mode = 'late_reject';
  const rLate = await postRaw(info.base_url + '/api/browser/v1/execute', {
    headers: { Authorization: 'Bearer ' + info.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ request_id: 'r-late', arguments: { action: 'tabs' } }),
  });
  assert.equal(rLate.status, 200);
  assert.equal(JSON.parse(rLate.body).state, 'unknown');
  await new Promise(r => setTimeout(r, 120));
  assert.equal(unhandled.length, 0, `unexpected unhandledRejection: ${unhandled.join('; ')}`);
});

test('browser-proxy-reputation bounds drop list size, version, JSON errors, and CIDR prefix range', () => {
  const now = Math.floor(Date.now() / 1000);
  const meta = JSON.stringify({ type: 'metadata', records: 1, timestamp: now });

  // /0 CIDR must be rejected (would blackhole entire IPv4 space)
  assert.throws(() => readDropList(`${JSON.stringify({ cidr: '0.0.0.0/0' })}\n${meta}`, 4), /Invalid list network/);
  // /33 IPv4 CIDR must be rejected cleanly with domain error
  assert.throws(() => readDropList(`${JSON.stringify({ cidr: '192.0.2.0/33' })}\n${meta}`, 4), /Invalid list network/);
  // /129 IPv6 CIDR must be rejected cleanly
  assert.throws(() => readDropList(`${JSON.stringify({ cidr: '2001:db8::/129' })}\n${meta}`, 6), /Invalid list network/);
  // Invalid version rejected
  assert.throws(() => readDropList(meta, 5), /Invalid proxy exit IP version/);
  // Oversized body rejected before splitting
  assert.throws(() => readDropList('x'.repeat(4 * 1024 * 1024 + 10), 4), /size limit/);
  // Valid IPv4 DROP list works
  const list = readDropList(`${JSON.stringify({ cidr: '198.51.100.0/24' })}\n${meta}`, 4);
  assert.equal(list.has('198.51.100.42'), true);
  assert.equal(list.has('203.0.113.5'), false);
  assert.equal(dropListURL('198.51.100.42'), 'https://www.spamhaus.org/drop/drop_v4.json');
});

test('browser-observation tolerates missing CDP request payload and guards select/dialog form leaks', () => {
  const tl = createTimeline({ origin: 'https://example.com', frame: 'f1', task: 't1' });
  // Malformed CDP event missing request object must not throw TypeError
  assert.doesNotThrow(() => tl.event('Network.requestWillBeSent', { requestId: '1', frameId: 'f1', type: 'Fetch', timestamp: 1 }));
  assert.doesNotThrow(() => tl.event('Network.requestWillBeSent', { requestId: '2', frameId: 'f1', type: 'Fetch', timestamp: 2, request: {} }));
  assert.equal(tl.read().seen, 0);
  // Source contract: describe guards select descendants and form-containing headings/messages
  const src = describe.toString();
  assert.match(src, /querySelector(?:\?\.)?\('input,textarea,select,\[contenteditable\]'\)/);
  assert.match(src, /roots\.length<256/);
});

test('browser-table guards invalid args, missing columns array, and ragged short rows', async () => {
  assert.deepEqual(await tableStep(null), { error: 'invalid_args' });
  assert.deepEqual(await tableStep({}), { error: 'invalid_args' });
  const src = tableStep.toString();
  assert.match(src, /if\(!cell\|\|!visible\(cell\)/);
  assert.match(src, /!Array\.isArray\(a\.columns\)/);
});

test('browser-development reads browser-sizing.css safely and validates source_patch payload', () => {
  const dev = development();
  const st = dev.status();
  assert.equal(st.file, 'ui/browser-sizing.css');
  dev.approve(st.id);
  assert.throws(() => dev.apply('source_patch', 12345), /expected JSON patch/);
  assert.throws(() => dev.apply('source_patch', '[]'), /stale, ambiguous or invalid patch/);
  assert.throws(() => dev.apply('source_patch', 'x'.repeat(5000)), /expected JSON patch/);
  dev.release();
});
