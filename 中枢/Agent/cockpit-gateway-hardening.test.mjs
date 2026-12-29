import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BrainGateway } from './brain-gateway.mjs';
import { createCenterMcpServer } from './mcp-server.mjs';
import { createQuery } from '../AIDEBUG/cockpit-query.mjs';
import { REPO_ROOT } from './shell-client.mjs';

test('BrainGateway clamps NaN limit/timeout, returns 400 on malformed JSON, and drops aborted waiters cleanly', async t => {
  const gw = new BrainGateway({ mode: 'auto' });
  const snap = await gw.start();
  t.after(() => gw.stop());
  const hdr = { Authorization: `Bearer ${snap.token}` };

  // Seed 205 turns so we can distinguish capped (50 default) from uncapped slice(-NaN) returning all 205!
  for (let i = 0; i < 60; i++) {
    const res = await fetch(`${snap.origin}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'm', messages: [{ role: 'user', content: `hi ${i}` }] }),
    });
    assert.equal(res.status, 200);
  }
  const rLim = await fetch(`${snap.origin}/bridge/turns?limit=abc`, { headers: hdr });
  assert.equal(rLim.status, 200);
  const jLim = await rLim.json();
  assert.equal(jLim.turns.length, 50, 'NaN limit must fall back to default 50 instead of returning all turns');

  const rBad = await fetch(`${snap.origin}/bridge/mode`, {
    method: 'POST',
    headers: { ...hdr, 'Content-Type': 'application/json' },
    body: '{bad json',
  });
  assert.equal(rBad.status, 400);
  assert.equal((await rBad.json()).error, 'invalid_json');

  const rArr = await fetch(`${snap.origin}/bridge/mode`, {
    method: 'POST',
    headers: { ...hdr, 'Content-Type': 'application/json' },
    body: '[]',
  });
  assert.equal(rArr.status, 400);

  // Switch to interactive mode and verify aborted /bridge/turns/wait cleans up waiter without leaking.
  const rMode = await fetch(`${snap.origin}/bridge/mode`, {
    method: 'POST',
    headers: { ...hdr, 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'interactive' }),
  });
  assert.equal(rMode.status, 200);

  const ac = new AbortController();
  const waitPromise = fetch(`${snap.origin}/bridge/turns/wait?timeout=abc`, {
    headers: hdr,
    signal: ac.signal,
  }).catch(err => err);
  await new Promise(r => setTimeout(r, 80));
  // With NaN timeout fixed to 30_000ms (not immediate 1ms!), waiter must still be waiting after 80ms!
  assert.equal(gw.waiters.size, 1, 'NaN timeout must fall back to 30s instead of firing immediately');
  ac.abort();
  await waitPromise;
  await new Promise(r => setTimeout(r, 50));
  assert.equal(gw.waiters.size, 0, 'aborted HTTP client must remove its waiter cleanly');
});

test('MCP server silences all JSON-RPC notifications, rejects non-object arguments with -32602, and works without LOCALAPPDATA when profileDir is set', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-hardening-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const mcp = createCenterMcpServer({ enableSandbox: false, profileDir: tmp });
  t.after(() => mcp.close());

  // Any notification without id (even without notifications/ prefix) must return null.
  assert.equal(await mcp.handleMessage({ jsonrpc: '2.0', method: 'initialized' }), null);
  assert.equal(await mcp.handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);

  // Array/primitive arguments must be rejected with JSON-RPC -32602 Invalid params.
  for (const badArgs of [['arr'], 'str', null, 123]) {
    const res = await mcp.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'center_doctor', arguments: badArgs },
    });
    assert.equal(res.error?.code, -32602, `expected -32602 for arguments=${JSON.stringify(badArgs)}`);
  }

  // Valid call with extreme recent_days clamps cleanly and succeeds.
  const ok = await mcp.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: { name: 'center_doctor', arguments: { view: 'summary', recent_days: 999 } },
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.result?.isError, false);
  assert.equal(ok.result?.structuredContent?.tool_ok, true);
});

test('cockpit-query works without LOCALAPPDATA when profile is provided and clears worker timer on completion', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cq-hardening-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const query = createQuery({ exe: path.join(REPO_ROOT, 'Aieyra OS.exe'), profile: tmp });
  const res = await query({ action: 'source_preview', path: '中枢/AIDEBUG/hub.mjs', line: 1 });
  assert.equal(res.ok, true);
  assert.equal(res.data.schema, 'aieyra.center.source-preview/1');
});

test('BrainGateway blocks /bridge/export path overwrite, validates /bridge/mode upstream, and bounds _proxyTurn buffering & timeouts', async t => {
  const http = await import('node:http');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-stage75-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const allowedDir = path.join(tmp, 'exports');
  const outsideFile = path.join(tmp, 'pwned.json');

  // 1) Default exportDir=null disables server-side file writes completely.
  const gwNoExport = new BrainGateway({ mode: 'auto' });
  const snap0 = await gwNoExport.start();
  t.after(() => gwNoExport.stop());
  const hdr0 = { Authorization: `Bearer ${snap0.token}`, 'Content-Type': 'application/json' };
  const rDis = await fetch(`${snap0.origin}/bridge/export`, {
    method: 'POST', headers: hdr0, body: JSON.stringify({ path: outsideFile }),
  });
  assert.equal(rDis.status, 403);
  assert.equal((await rDis.json()).error, 'export_path_disabled');
  assert.equal(fs.existsSync(outsideFile), false);

  // 2) Configured exportDir blocks traversal, non-.json, and symlinks, while writing valid .json atomically.
  const gw = new BrainGateway({ mode: 'proxy', exportDir: allowedDir, turnTimeoutMs: 250 });
  const snap = await gw.start();
  t.after(() => gw.stop());
  const hdr = { Authorization: `Bearer ${snap.token}`, 'Content-Type': 'application/json' };

  for (const badPath of [outsideFile, '../pwned.json', 'notes.txt']) {
    const r = await fetch(`${snap.origin}/bridge/export`, {
      method: 'POST', headers: hdr, body: JSON.stringify({ path: badPath }),
    });
    assert.equal(r.status, 403, `expected 403 for export path ${badPath}`);
  }
  assert.equal(fs.existsSync(outsideFile), false);

  const rOk = await fetch(`${snap.origin}/bridge/export`, {
    method: 'POST', headers: hdr, body: JSON.stringify({ path: 'session.json' }),
  });
  assert.equal(rOk.status, 200);
  assert.equal(fs.existsSync(path.join(allowedDir, 'session.json')), true);

  // 3) /bridge/mode rejects non-HTTP and self-origin upstreams.
  for (const badUrl of ['file:///etc/passwd', 'not-a-url', snap.origin]) {
    const r = await fetch(`${snap.origin}/bridge/mode`, {
      method: 'POST', headers: hdr, body: JSON.stringify({ upstream: badUrl }),
    });
    assert.equal(r.status, 400, `expected 400 for upstream=${badUrl}`);
  }

  // 4) _proxyTurn caps preview bytes on large streams and aborts slow upstreams on timeout.
  let upstreamAborted = false;
  const upstream = http.createServer((req, res) => {
    if (req.url.includes('slow')) {
      req.once('close', () => { upstreamAborted = true; });
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write(': keepalive\n\n');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    const chunk = 'A'.repeat(65536);
    for (let i = 0; i < 32; i++) res.write(chunk); // 2 MiB response
    res.end();
  });
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve));
  t.after(() => upstream.close());
  const upOrigin = `http://127.0.0.1:${upstream.address().port}`;
  assert.equal((await fetch(`${snap.origin}/bridge/mode`, {
    method: 'POST', headers: hdr, body: JSON.stringify({ mode: 'proxy', upstream: upOrigin }),
  })).status, 200);

  const bigRes = await fetch(`${snap.origin}/v1/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'm', messages: [{ role: 'user', content: 'big' }] }),
  });
  assert.equal(bigRes.status, 200);
  const bigText = await bigRes.text();
  assert.equal(bigText.length, 65536 * 32);
  assert.ok(gw.turns.at(-1).reply.bodyPreview.length <= 4000, 'bodyPreview must be bounded');

  // Slow upstream hits turnTimeoutMs (250ms) cleanly instead of hanging forever.
  const slowRes = await fetch(`${snap.origin}/v1/chat/completions?slow=1`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'm', messages: [{ role: 'user', content: 'slow' }] }),
  }).then(r => r.text()).catch(() => 'aborted');
  await new Promise(r => setTimeout(r, 80));
  assert.ok(slowRes !== undefined);
  assert.equal(upstreamAborted, true, 'timed-out proxy turn must abort upstream request');
});

test('MCP server resolves unified user-data Config/config.json and supports center_map_query(action=module)', async t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-unified-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.mkdirSync(path.join(tmp, 'Config'), { recursive: true });
  fs.writeFileSync(path.join(tmp, '.aieyra-userdata.json'), JSON.stringify({
    schema: 'aieyra.user-data/1',
    id: '0123456789abcdef0123456789abcdef',
    state: 'ready',
    config: 'Config/config.json',
  }), 'utf8');
  fs.writeFileSync(path.join(tmp, 'Config', 'config.json'), JSON.stringify({ active_profile: '' }), 'utf8');

  const mcp = createCenterMcpServer({ enableSandbox: false, profileDir: tmp });
  t.after(() => mcp.close());

  // 1) Bridge tool using paths.dataDir(config) must NOT throw configuration identity mismatch on unified profile.
  const linkRes = await mcp.handleMessage({
    jsonrpc: '2.0',
    id: 10,
    method: 'tools/call',
    params: { name: 'center_link_report', arguments: { action: 'status' } },
  });
  assert.equal(linkRes.error, undefined);
  const linkErr = JSON.stringify(linkRes.result || {});
  assert.doesNotMatch(linkErr, /configuration identity does not match/i);

  // 2) Advertised center_map_query(action='module') must NOT crash with getDesktopHub is not a function.
  const modRes = await mcp.handleMessage({
    jsonrpc: '2.0',
    id: 11,
    method: 'tools/call',
    params: { name: 'center_map_query', arguments: { action: 'module', node_id: 'hub.engine' } },
  });
  assert.equal(modRes.error, undefined);
  assert.equal(modRes.result?.isError, false, `center_map_query(module) failed: ${JSON.stringify(modRes.result)}`);
  assert.equal(modRes.result?.structuredContent?.result?.node?.id, 'hub.engine');
});
