import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

import { BrainGateway, BrainGatewayClient, defaultGatewayStateFile } from '../Agent/brain-gateway.mjs';
import { DEFAULT_GATEWAY_STATE } from '../Agent/ecosystem.mjs';
import { createChatToolStream, programOperations } from '../UI/chat-tool-stream.mjs';
import { readHostResourceTelemetry } from './runtime-telemetry.mjs';

function httpPostChunked(agent, urlStr, bodyStr, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname + u.search,
      method: 'POST',
      agent,
      headers: {
        'Content-Type': 'application/json',
        'Transfer-Encoding': 'chunked',
        ...extraHeaders,
      },
    }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    req.on('error', reject);
    req.write(bodyStr.slice(0, Math.floor(bodyStr.length / 2)));
    req.write(bodyStr.slice(Math.floor(bodyStr.length / 2)));
    req.end();
  });
}

test('Stage 123: BrainGateway proxy strips stale gzip Content-Length and hop-by-hop headers without keep-alive desync', async () => {
  const seenHeaders = [];
  const bigPayload = JSON.stringify({
    id: 'resp_stage123',
    object: 'response',
    status: 'completed',
    output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'A'.repeat(2400) }] }],
  });
  const gzipped = zlib.gzipSync(Buffer.from(bigPayload, 'utf8'));
  assert.ok(gzipped.length < 300 && bigPayload.length > 2400);

  const upstream = http.createServer((req, res) => {
    seenHeaders.push({ ...req.headers });
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Content-Encoding': 'gzip',
        'Content-Length': String(gzipped.length),
        'Connection': 'keep-alive, X-Upstream-Hop',
        'X-Upstream-Hop': 'must-be-stripped',
        'X-Safe-Header': 'kept',
      });
      res.end(gzipped);
    });
  });
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve));
  const upstreamPort = upstream.address().port;

  const gw = new BrainGateway({
    port: 0,
    mode: 'proxy',
    upstream: `http://127.0.0.1:${upstreamPort}`,
  });
  await gw.start();
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  try {
    const reqBody = JSON.stringify({ model: 'gpt-5', input: 'hello chunked' });
    // Send TWO consecutive chunked requests over the SAME keep-alive TCP socket.
    for (let i = 0; i < 2; i++) {
      const resp = await httpPostChunked(agent, `${gw.origin}/v1/responses`, reqBody, {
        'Connection': 'keep-alive, X-Client-Hop',
        'X-Client-Hop': 'strip-me',
      });
      assert.equal(resp.status, 200, `request ${i + 1} failed with status ${resp.status}: ${resp.body}`);
      assert.equal(resp.headers['x-upstream-hop'], undefined);
      assert.equal(resp.headers['x-safe-header'], 'kept');
      assert.equal(resp.headers['content-encoding'], undefined);
      // Must receive the FULL uncompressed payload (never truncated to gzipped.length).
      const parsed = JSON.parse(resp.body);
      assert.equal(parsed.output[0].content[0].text.length, 2400);
    }
    assert.equal(seenHeaders.length, 2);
    assert.equal(seenHeaders[0]['x-client-hop'], undefined);
  } finally {
    agent.destroy();
    await gw.stop();
    await new Promise(resolve => upstream.close(resolve));
  }
});

test('Stage 123: BrainGateway default state file avoids shared tmpdir and rejects oversized/symlink state files', async () => {
  const def = defaultGatewayStateFile();
  assert.equal(DEFAULT_GATEWAY_STATE, def);
  assert.notEqual(path.resolve(path.dirname(def)), path.resolve(os.tmpdir()));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage123-gw-state-'));
  try {
    const statePath = path.join(dir, 'gw.json');
    const gw = new BrainGateway({ port: 0, stateFile: statePath });
    await gw.start();
    try {
      const client = BrainGatewayClient.fromStateFile(statePath);
      const health = await client.health();
      assert.equal(health.ok, true);
    } finally {
      await gw.stop();
    }
    assert.equal(fs.existsSync(statePath), false);

    // Oversized state file (> 64 KiB) must be rejected before JSON.parse.
    const bigPath = path.join(dir, 'big.json');
    fs.writeFileSync(bigPath, '{"origin":"http://127.0.0.1:9999","pad":"' + 'x'.repeat(70 * 1024) + '"}');
    assert.throws(() => BrainGatewayClient.fromStateFile(bigPath), /oversized|unsafe/);

    // Control char / UNC state file path must be rejected.
    assert.throws(() => BrainGatewayClient.fromStateFile('\\\\127.0.0.1\\c$\\state.json'), /invalid_state_file_path/);

    if (process.platform !== 'win32') {
      const target = path.join(dir, 'real.json');
      fs.writeFileSync(target, JSON.stringify({ origin: 'http://127.0.0.1:1234', token: 'abc' }));
      const link = path.join(dir, 'link.json');
      fs.symlinkSync(target, link);
      assert.throws(() => BrainGatewayClient.fromStateFile(link), /unsafe/);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Stage 123: sandbox-runner handles async ChildProcess spawn ENOENT cleanly without uncaught error crash', async () => {
  const src = fs.readFileSync(new URL('../Agent/sandbox-runner.mjs', import.meta.url), 'utf8');
  assert.match(src, /child\.once\('error',\s*err\s*=>/);
  assert.match(src, /if\s*\(spawnError\)\s*throw/);
  assert.match(src, /!exited\s*&&\s*!spawnError\s*&&\s*child\.stdin\?\.writable/);
});

test('Stage 123: chat-tool-stream preserves ISO timestamps in programOperations and sorts mixed timestamp/untimestamped items transitively', () => {
  const projected = programOperations({
    program: 'code',
    generation: 1,
    receipts: [{
      id: 'op1',
      call_id: 'call_1',
      tool: 'read_file',
      state: 'completed',
      generation: 1,
      started_at: '2026-12-27T04:00:01Z',
      updated_at: '2026-12-27T04:00:02Z',
      finished_at: '2026-12-27T04:00:03Z',
      receipt_version: 2,
    }],
  });
  assert.equal(projected.length, 1);
  assert.equal(projected[0].updated_at, '2026-12-27T04:00:02Z');
  assert.equal(projected[0].finished_at, '2026-12-27T04:00:03Z');
  assert.equal(projected[0].receipt_version, 2);

  // Minimal fake DOM to exercise createChatToolStream().update() sorting directly.
  function makeEl(tag) {
    const el = {
      tagName: String(tag).toUpperCase(),
      className: '',
      hidden: false,
      style: {},
      dataset: {},
      attributes: {},
      children: [],
      get childNodes() { return this.children; },
      textContent: '',
      classList: {
        _set: new Set(),
        add(...xs) { xs.forEach(x => this._set.add(x)); },
        remove(...xs) { xs.forEach(x => this._set.delete(x)); },
        toggle(x, on) { if (on) this._set.add(x); else this._set.delete(x); },
        contains(x) { return this._set.has(x); },
      },
      set innerHTML(html) {
        this.children = [];
        for (const m of String(html).matchAll(/class="([^"]+)"/g)) {
          const ch = makeEl('div');
          ch.className = m[1];
          this.appendChild(ch);
        }
      },
      get innerHTML() { return ''; },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      removeAttribute(k) { delete this.attributes[k]; },
      getAttribute(k) { return this.attributes[k] ?? null; },
      append(...nodes) { for (const n of nodes) { if (n && typeof n === 'object') { n.parentNode = this; this.children.push(n); } } },
      appendChild(n) { n.parentNode = this; this.children.push(n); return n; },
      replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
      cloneNode() { const c = makeEl(this.tagName); c.className = this.className; c.id = this.id; return c; },
      replaceWith(n) { if (this.parentNode) { const i = this.parentNode.children.indexOf(this); if (i >= 0) { n.parentNode = this.parentNode; this.parentNode.children[i] = n; this.parentNode = null; } } },
      contains(n) { if (n === this) return true; return this.children.some(c => c.contains?.(n)); },
      remove() { if (this.parentNode) { const i = this.parentNode.children.indexOf(this); if (i >= 0) this.parentNode.children.splice(i, 1); this.parentNode = null; } },
      addEventListener() {},
      removeEventListener() {},
      querySelector(sel) {
        const cls = String(sel || '').startsWith('.') ? sel.slice(1) : null;
        const walk = node => {
          for (const ch of node.children) {
            if (cls && String(ch.className || '').split(/\s+/).includes(cls)) return ch;
            const nested = walk(ch);
            if (nested) return nested;
          }
          return null;
        };
        return walk(this);
      },
      querySelectorAll() { return []; },
      get isConnected() { return true; },
    };
    return el;
  }
  const fakeWin = {
    setTimeout: () => 1,
    clearTimeout() {},
    requestAnimationFrame: cb => { cb(); return 1; },
    cancelAnimationFrame() {},
    matchMedia: () => ({ matches: true }),
    getComputedStyle: () => ({}),
  };
  const fakeDoc = {
    hidden: false,
    defaultView: fakeWin,
    createElement: makeEl,
    body: makeEl('body'),
  };
  fakeWin.document = fakeDoc;
  const scroller = makeEl('div');
  const stream = createChatToolStream({ scroller, doc: fakeDoc });
  try {
    stream.update({
      scope: 's1',
      active: true,
      notes: [
        { id: 'n_late', text: 'Late note at 04:00:05Z', ts: '2026-12-27T04:00:05Z' },
      ],
      operations: [
        { id: 'op_notime', call_id: 'op_notime', tool: 'grep_search', state: 'running', brief: 'No timestamp op' },
        { id: 'op_early', call_id: 'op_early', tool: 'read_file', state: 'completed', brief: 'Early op at 04:00:01Z', started_at: '2026-12-27T04:00:01Z' },
      ],
    });
    const viewport = scroller.children[0];
    // Collect rendered row texts in DOM order inside viewport.
    const rowTexts = [];
    const walk = node => {
      if (!node || typeof node !== 'object') return;
      if (node.dataset?.state) rowTexts.push(JSON.stringify(node.children.map(c => c.textContent)));
      for (const ch of (node.children || [])) walk(ch);
    };
    walk(viewport);
    const flat = viewport.children.flatMap(n => n.children || []);
    const allText = [];
    const collect = n => {
      if (n.textContent) allText.push(n.textContent);
      for (const ch of (n.children || [])) collect(ch);
    };
    collect(viewport);
    const joined = allText.join(' | ');
    const earlyPos = joined.indexOf('Early op at 04:00:01Z');
    const lateNotePos = joined.indexOf('Late note at 04:00:05Z');
    const noTimePos = joined.indexOf('No timestamp op');
    assert.ok(earlyPos >= 0 && lateNotePos >= 0 && noTimePos >= 0, `unexpected rendered stream text: ${joined} (flat=${flat.length})`);
    assert.ok(earlyPos < lateNotePos, `expected 04:00:01Z tool before 04:00:05Z note, got: ${joined}`);
    assert.ok(lateNotePos < noTimePos, `expected timestamped items before untimestamped items, got: ${joined}`);
  } finally {
    stream.close();
  }
});

test('Stage 123: insights live update(true) refreshes activity feed and respects scroll/forceModel', () => {
  const src = fs.readFileSync(new URL('./insights.mjs', import.meta.url), 'utf8');
  assert.match(src, /function paintFeed\(model,state\)/);
  assert.match(src, /if\(forceModel\)paintFeed\(model,state\);/);
  // When scrolled down and forceModel=true, status bar updates without touching scrolled feed.
  assert.match(src, /if\(readingScroll\)\{\s*pending=true;\s*if\(!forceModel\)return;/);
});

test('Stage 123: readHostResourceTelemetry rejects oversized telemetry and symlinked center dir', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage123-host-tel-'));
  try {
    const centerDir = path.join(dir, 'center');
    fs.mkdirSync(centerDir, { recursive: true });
    const telPath = path.join(centerDir, 'telemetry.json');
    fs.writeFileSync(telPath, JSON.stringify({
      observedAt: new Date().toISOString(),
      hardware: {
        cpu: { utilizationPercent: 12, logicalCores: 8 },
        memory: { totalBytes: 4096, freeBytes: 2048, usedPercent: 50 },
      },
    }));
    const ok = readHostResourceTelemetry(dir, { force: true });
    assert.equal(ok.freshness, 'fresh');
    assert.equal(ok.resources.cpuPercent, 12);

    // Oversized (> 2 MiB) telemetry file must fail closed.
    fs.writeFileSync(telPath, '{"pad":"' + 'a'.repeat(2 * 1024 * 1024 + 64) + '"}');
    const big = readHostResourceTelemetry(dir, { force: true });
    assert.equal(big.freshness, 'unavailable');

    if (process.platform !== 'win32') {
      const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'stage123-outside-'));
      try {
        fs.writeFileSync(path.join(outside, 'telemetry.json'), JSON.stringify({
          observedAt: new Date().toISOString(),
          hardware: { cpu: { utilizationPercent: 12 } },
        }));
        const symProfile = fs.mkdtempSync(path.join(os.tmpdir(), 'stage123-symprof-'));
        try {
          fs.symlinkSync(outside, path.join(symProfile, 'center'));
          const blocked = readHostResourceTelemetry(symProfile, { force: true });
          assert.equal(blocked.freshness, 'unavailable');
        } finally {
          fs.rmSync(symProfile, { recursive: true, force: true });
        }
      } finally {
        fs.rmSync(outside, { recursive: true, force: true });
      }
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
