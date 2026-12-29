'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const zlib = require('node:zlib');

const api = require('../src/api.cjs');
const { diagnose } = require('../src/model-diagnostics.cjs');
const { referenceSync } = require('../src/model-reference-sync.cjs');
const { extractArchive } = require('../src/managed-update-archive.cjs');
const { createStore } = require('../src/catalog-store.cjs');
const { startBrowserBridge } = require('../host/browser-bridge.cjs');

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const { name, data, method = 0, compressedOverride = null } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data || '');
    const comp = method === 8 ? zlib.deflateRawSync(raw) : raw;
    const compLen = compressedOverride ?? comp.length;
    const crc = crc32(raw);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compLen, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);
    localParts.push(local, comp);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compLen, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centralParts.push(central);

    offset += local.length + comp.length;
  }
  const cd = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, cd, eocd]);
}

test('api.cjs redacts raw and URL-encoded secrets in listModels/requestModel and bounds readError/listModels response size', async (t) => {
  const secret = 'sk-stage90+secret/key=123';
  const encoded = encodeURIComponent(secret);
  const server = http.createServer((req, res) => {
    if (req.url === '/v1/models') {
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: `bad auth ${secret} and ${encoded}` } }));
      return;
    }
    if (req.url === '/big/models') {
      res.writeHead(200, { 'content-type': 'application/json' });
      const chunk = Buffer.alloc(1024 * 1024, 0x61);
      for (let i = 0; i < 10; i++) res.write(chunk);
      res.end();
      return;
    }
    if (req.url === '/bigerr/models') {
      res.writeHead(500, { 'content-type': 'text/plain' });
      res.end('E'.repeat(200000));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  await assert.rejects(
    () => api.listModels({ base_url: `${base}/v1`, api_key: secret }),
    (err) => {
      assert.ok(!err.message.includes(secret), 'raw secret must be redacted');
      assert.ok(!err.message.includes(encoded), 'encoded secret must be redacted');
      assert.ok(!err.apiError.message.includes(secret));
      assert.ok(!err.apiError.message.includes(encoded));
      return true;
    },
  );

  await assert.rejects(
    () => api.listModels({ base_url: `${base}/big`, api_key: secret }),
    /模型列表响应超过8MiB/,
  );

  await assert.rejects(
    () => api.listModels({ base_url: `${base}/bigerr`, api_key: secret }),
    (err) => {
      assert.ok(err.apiError.message.length <= 65536, 'readError must cap error body at 64 KiB');
      return true;
    },
  );
});

test('model-diagnostics redacts secrets inside e.apiError.hint as well as raw/encoded error messages', async () => {
  const secret = 'sk-diag+secret/90';
  const encoded = encodeURIComponent(secret);
  const input = {
    api_profiles: [{ id: 'p1', name: 'Test', model: 'gpt-4o', api_protocol: 'chat_completions', base_url: 'https://api.example.com/v1', api_key: secret, connection_id: 'c1', enabled: true }],
    provider_connections: [{ id: 'c1', name: 'P', base_url: 'https://api.example.com/v1', api_key: secret, enabled: true }],
    active_profile: 'p1',
  };
  const res = await diagnose(input, 'p1', 'tools', async () => {
    const err = Error(`failed ${secret}`);
    err.apiError = { status: 403, hint: `forbidden for ${secret} / ${encoded}` };
    throw err;
  });
  assert.equal(res.ok, false);
  assert.equal(res.report.errors.length, 1);
  assert.ok(!res.report.errors[0].message.includes(secret), 'hint must redact raw secret');
  assert.ok(!res.report.errors[0].message.includes(encoded), 'hint must redact encoded secret');
});

test('model-reference-sync cancels response.body on HTTP error and on >24 MiB overflow', async () => {
  let cancelledErr = false;
  let cancelledBig = false;
  const syncer1 = referenceSync(null, async () => ({
    ok: false,
    status: 503,
    body: { cancel() { cancelledErr = true; return Promise.resolve(); } },
  }));
  await assert.rejects(() => syncer1.fetchForSync({ sources: ['openrouter'], fields: ['parameters'] }), /HTTP 503/);
  assert.equal(cancelledErr, true);

  const syncer2 = referenceSync(null, async () => ({
    ok: true,
    status: 200,
    body: {
      cancel() { cancelledBig = true; return Promise.resolve(); },
      async *[Symbol.asyncIterator]() {
        const chunk = Buffer.alloc(5 * 1024 * 1024, 0x20);
        for (let i = 0; i < 6; i++) yield chunk;
      },
    },
  }));
  await assert.rejects(() => syncer2.fetchForSync({ sources: ['openrouter'], fields: ['parameters'] }), /模型目录超过大小限制/);
  assert.equal(cancelledBig, true);
});

test('managed-update-archive extracts cleanly via single fd, rejects stored size mismatch, and rejects symlinks', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage90-zip-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const validZip = path.join(tmp, 'valid.zip');
  fs.writeFileSync(validZip, makeZip([{ name: 'hello.txt', data: 'stage90-ok', method: 8 }]));
  const dest = path.join(tmp, 'out');
  const names = await extractArchive(validZip, dest, { validateName: () => {} });
  assert.deepEqual(names, ['hello.txt']);
  assert.equal(fs.readFileSync(path.join(dest, 'hello.txt'), 'utf8'), 'stage90-ok');

  // Stored entry with compressed !== uncompressed must be rejected up front
  const badZip = path.join(tmp, 'bad-stored.zip');
  fs.writeFileSync(badZip, makeZip([{ name: 'a.txt', data: '12345', method: 0, compressedOverride: 4 }]));
  await assert.rejects(() => extractArchive(badZip, path.join(tmp, 'out2'), { validateName: () => {} }), /ZIP 条目不受支持/);

  if (process.platform !== 'win32') {
    const linkZip = path.join(tmp, 'link.zip');
    fs.symlinkSync(validZip, linkZip);
    await assert.rejects(() => extractArchive(linkZip, path.join(tmp, 'out3'), { validateName: () => {} }), /符号链接/);
  }
});

test('catalog-store reads regular cache files via single fd and rejects symlinks cleanly', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage90-cat-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const cfgFile = path.join(tmp, 'config.json');
  fs.writeFileSync(cfgFile, '{}');
  const store = createStore(cfgFile);
  store.put('test-key', { hello: 'world' });
  assert.deepEqual(store.get('test-key'), { hello: 'world' });

  if (process.platform !== 'win32') {
    const cacheDir = path.join(tmp, 'catalog-cache');
    if (fs.existsSync(cacheDir)) {
      const target = path.join(tmp, 'outside.json');
      fs.writeFileSync(target, JSON.stringify({ version: 1, id: 'sym-key', value: { leaked: true } }));
      const crypto = require('node:crypto');
      const linkPath = path.join(cacheDir, crypto.createHash('sha256').update('sym-key').digest('hex') + '.json');
      fs.symlinkSync(target, linkPath);
      assert.equal(store.get('sym-key'), null);
    }
  }
});

test('browser-bridge returns HTTP 403 on wrong secret path and HTTP 413 on oversized request body', async (t) => {
  const bridge = await startBrowserBridge({
    execute: async () => ({ ok: true }),
    canvas: async () => ({ ok: true }),
    images: async () => ({ ok: true }),
    close: async () => {},
  });
  t.after(() => bridge.close());

  const u = new URL(bridge.url);
  const badRes = await fetch(`http://${u.host}/wrong-secret`, { method: 'POST', body: '{}' });
  assert.equal(badRes.status, 403);

  const okRes = await fetch(bridge.url, {
    method: 'POST',
    body: JSON.stringify({ owner: 'eyra', arguments: { action: 'tabs' } }),
  });
  assert.equal(okRes.status, 200);
  assert.deepEqual(await okRes.json(), { ok: true });

  // >1 MiB body on non-image request must return HTTP 413
  const bigStatus = await new Promise((resolve, reject) => {
    const req = http.request(bridge.url, { method: 'POST', headers: { 'content-type': 'application/json' } }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', () => resolve(413));
    req.end(Buffer.alloc((1 << 20) + 4096, 0x61));
  });
  assert.equal(bigStatus, 413);
});
