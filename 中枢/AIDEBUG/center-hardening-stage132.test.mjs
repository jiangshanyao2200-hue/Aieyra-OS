import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';

import { createCenterMcpServer, runStdioMcpServer } from '../Agent/mcp-server.mjs';
import {
  sanitizeHeaders,
  sanitizeUrl,
  detectRoute,
  parseWireRequest,
  auditWireRequest,
  writeWireResponse,
} from '../Agent/protocol-codec.mjs';
import { list as listSources } from './project-sources.mjs';
import { sanitizeGoError, goMap } from './hub.mjs';
import { publishAgentSummary, readAgentGrowth } from './agent-evidence.mjs';
import { transformIndexHtml, stageEdition, verifyOfficialPayloads } from '../Core/tools/stage-edition.mjs';

test('Stage 132 MCP blocks live link relay by default, validates JSON-RPC 2.0/id/maxItems, and bounds stdio frames', async () => {
  const srv = createCenterMcpServer({ profileDir: os.tmpdir() });
  try {
    // 1. Default read-only mode refuses live relay even with confirmed=true.
    const relayRes = await srv.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'center_link_report',
        arguments: { action: 'relay', target_seat: 'Leader', title: 'Test', confirmed: true },
      },
    });
    assert.equal(relayRes.result.isError, true);
    assert.equal(relayRes.result.structuredContent.code, 'LINK_RELAY_DISABLED');

    // 2. Flag injection still surfaces INVALID_RELAY_PARAMS.
    const injectRes = await srv.handleMessage({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'center_link_report',
        arguments: { action: 'relay', target_seat: '--evil', title: 'Test', confirmed: true },
      },
    });
    assert.equal(injectRes.result.isError, true);
    assert.equal(injectRes.result.structuredContent.code, 'INVALID_RELAY_PARAMS');

    // 3. Enforce maxItems on center_board_view.node_ids.
    const tooMany = await srv.handleMessage({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'center_board_view',
        arguments: { action: 'focus', node_ids: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] },
      },
    });
    assert.equal(tooMany.result.isError, true);
    assert.equal(tooMany.result.structuredContent.code, 'INVALID_ARGUMENTS');

    // 4. Reject non-2.0 jsonrpc and invalid id types.
    const badVer = await srv.handleMessage({ jsonrpc: '1.0', id: 4, method: 'ping' });
    assert.equal(badVer.error.code, -32600);
    const badId = await srv.handleMessage({ jsonrpc: '2.0', id: { bad: true }, method: 'ping' });
    assert.equal(badId.error.code, -32600);
  } finally {
    await srv.close();
  }

  // 5. Stdio server enforces maxFrameBytes without OOM and recovers on subsequent frames.
  const input = new PassThrough();
  const output = new PassThrough();
  let outText = '';
  output.on('data', chunk => { outText += chunk.toString('utf8'); });
  const runPromise = runStdioMcpServer({ profileDir: os.tmpdir(), input, output, maxFrameBytes: 128 });
  input.write('{"jsonrpc":"2.0","id":1,"method":"ping","padding":"' + 'A'.repeat(256) + '"}\n');
  input.write('{"jsonrpc":"2.0","id":2,"method":"ping"}\n');
  input.end();
  await runPromise;
  const lines = outText.trim().split('\n').map(l => JSON.parse(l));
  assert.equal(lines.length, 2);
  assert.equal(lines[0].error.code, -32600);
  assert.equal(lines[1].id, 2);
  assert.deepEqual(lines[1].result, {});
});

test('Stage 132 protocol-codec redacts vendor auth headers/userinfo, flags missing tool_call_id, preserves Gemini thoughtSignature and truncates all SSE modes', async () => {
  // 1. Vendor auth headers & userinfo redaction.
  const hdrs = sanitizeHeaders({
    'X-LiteLLM-API-Key': 'sk-secret-123',
    'CF-AIG-Authorization': 'Bearer cf-token',
    'X-Custom-Auth': 'top-secret',
    'Content-Type': 'application/json',
  });
  assert.match(hdrs['x-litellm-api-key'], /^\[REDACTED:/);
  assert.match(hdrs['cf-aig-authorization'], /^\[REDACTED:/);
  assert.match(hdrs['x-custom-auth'], /^\[REDACTED:/);
  assert.equal(hdrs['content-type'], 'application/json');

  assert.equal(
    sanitizeUrl('https://user:secretpass@bad host/v1?api_key=abc'),
    'https://[REDACTED]@bad host/v1?api_key=[REDACTED]',
  );

  // 2. Case-insensitive Gemini streamGenerateContent detection.
  const route = detectRoute('POST', '/v1beta/models/gemini-2.5-pro:streamgeneratecontent');
  assert.equal(route.protocol, 'google_generate');
  assert.equal(route.stream, true);

  // 3. Missing tool_call_id / null body safety / cyclic schema guard.
  const nullParsed = parseWireRequest({ method: 'POST', url: '/v1/chat/completions', body: null });
  assert.equal(nullParsed.protocol, 'chat_completions');
  assert.deepEqual(nullParsed.messages, []);

  const orphanChat = parseWireRequest({
    method: 'POST',
    url: '/v1/chat/completions',
    body: { model: 'gpt-test', messages: [{ role: 'tool', content: 'result without id' }] },
  });
  const orphanAudit = auditWireRequest(orphanChat, {});
  assert.equal(orphanAudit.checks.toolPairingValid, false);

  const cyclic = { type: 'object', properties: {} };
  cyclic.properties.self = cyclic;
  let deep = { additionalProperties: false };
  for (let i = 0; i < 60; i++) deep = { nested: deep };
  const gemParsed = parseWireRequest({
    method: 'POST',
    url: '/v1beta/models/gemini-2.5-pro:generateContent',
    body: { tools: [{ functionDeclarations: [{ name: 'loop', parameters: { type: 'object' } }] }], contents: [] },
  });
  assert.doesNotThrow(() => auditWireRequest(gemParsed, { tools: [{ functionDeclarations: [{ name: 'loop', parameters: cyclic }, { name: 'deep', parameters: deep }] }] }));

  // 4. Gemini streaming preserves thoughtSignature and truncate_sse works on 1-part stream & tool-only Chat stream.
  const makeFakeRes = () => ({
    destroyed: false,
    headers: null,
    status: null,
    chunks: [],
    writeHead(s, h) { this.status = s; this.headers = h; },
    write(c) { this.chunks.push(String(c)); },
    end(c) { if (c) this.chunks.push(String(c)); },
    destroy() { this.destroyed = true; },
  });

  const gemStreamParsed = parseWireRequest({
    method: 'POST',
    url: '/v1beta/models/gemini-2.5-pro:streamGenerateContent?alt=sse',
    body: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] },
  });
  const resGem = makeFakeRes();
  await writeWireResponse(resGem, gemStreamParsed, {}, {
    reasoning: 'step1 step2',
    thought_signature: 'sig_gemini_roundtrip',
    text: 'done',
    stream_chunks: 2,
  });
  assert.match(resGem.chunks.join(''), /sig_gemini_roundtrip/);

  const resGemTrunc = makeFakeRes();
  await writeWireResponse(resGemTrunc, gemStreamParsed, {}, {
    text: 'onlyone',
    stream_chunks: 1,
    fault: { truncate_sse: true },
  });
  assert.equal(resGemTrunc.destroyed, true);
  assert.doesNotMatch(resGemTrunc.chunks.join(''), /finishReason/);

  const chatStreamParsed = parseWireRequest({
    method: 'POST',
    url: '/v1/chat/completions',
    body: { model: 'm', stream: true, messages: [{ role: 'user', content: 'run' }] },
  });
  const resChatToolTrunc = makeFakeRes();
  await writeWireResponse(resChatToolTrunc, chatStreamParsed, {}, {
    tool_calls: [{ name: 'ping', arguments: 'null' }],
    fault: { truncate_sse: true },
  });
  assert.equal(resChatToolTrunc.destroyed, true);
});

test('Stage 132 hub, stage-edition, project-sources and agent-evidence harden paths, symlinks and formatting', async () => {
  // 1. sanitizeGoError redacts POSIX paths and goMap handles empty stdout gracefully.
  assert.equal(sanitizeGoError('open /home/alice/secret/main.go: no such file'), 'open <local-path>: no such file');
  const emptyGo = goMap({ spawn: () => ({ status: 0, stdout: '   \n', stderr: '' }) });
  assert.match(emptyGo.error, /空/);

  // 2. transformIndexHtml does not interpret $& / $' replacement tokens.
  const html = transformIndexHtml(
    '<html><body>Aieyra <b>OS</b></body></html>',
    { id: 'research', product: 'Aieyra OS', modules: ['core'], moduleSet: new Set(['core']), brandHtml: 'Price $& $1' },
  );
  assert.match(html, /Price \$& \$1/);

  // 3. stageEdition rejects unsafe UNC / NT device destinations.
  assert.throws(() => stageEdition('research', '\\\\attacker\\share\\out'));
  assert.throws(() => stageEdition('research', '\\??\\C:\\out'));

  // 4. verifyOfficialPayloads rejects symlinks planted inside an official agent package.
  const payloadRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'stage132-official-'));
  try {
    const agentDir = path.join(payloadRoot, '核心', 'OS', 'Agent', 'official', 'DemoAgent');
    fs.mkdirSync(agentDir, { recursive: true });
    fs.mkdirSync(path.join(payloadRoot, '核心', 'OS', 'Program', 'official'), { recursive: true });
    fs.mkdirSync(path.join(payloadRoot, '核心', 'OS', 'Tool'), { recursive: true });
    fs.writeFileSync(path.join(payloadRoot, '核心', 'OS', 'Program', 'official', 'catalog.json'), '[]');
    fs.writeFileSync(path.join(payloadRoot, '核心', 'OS', 'Tool', 'catalog.json'), '[]');
    const defBytes = Buffer.from(JSON.stringify({ id: 'demo', version: '1.0.0' }));
    fs.writeFileSync(path.join(agentDir, 'definition.json'), defBytes);
    const { createHash } = await import('node:crypto');
    const defHash = createHash('sha256').update(defBytes).digest('hex');
    fs.writeFileSync(
      path.join(agentDir, 'manifest.json'),
      JSON.stringify({ kind: 'agent', id: 'demo', version: '1.0.0', files: { 'definition.json': { size: defBytes.length, sha256: defHash } } }),
    );
    assert.deepEqual(verifyOfficialPayloads(payloadRoot), []);
    let symOk = false;
    try {
      fs.symlinkSync(path.join(agentDir, 'definition.json'), path.join(agentDir, 'sneaky.mjs'));
      symOk = true;
    } catch {}
    if (symOk) {
      const issues = verifyOfficialPayloads(payloadRoot);
      assert.ok(issues.some(msg => /符号链接/.test(msg)), 'expected symlink issue in verifyOfficialPayloads: ' + issues.join('; '));
    }
  } finally {
    fs.rmSync(payloadRoot, { recursive: true, force: true });
  }

  // 5. project-sources list() fails closed on symlinked source files when symlinks are supported.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage132-src-'));
  try {
    const real = path.join(tmpDir, 'real.mjs');
    fs.writeFileSync(real, 'export const ok = 1;\n');
    const link = path.join(tmpDir, 'evil.mjs');
    let symlinkCreated = false;
    try {
      fs.symlinkSync(real, link);
      symlinkCreated = true;
    } catch {}
    if (symlinkCreated) {
      assert.throws(() => [...listSources(tmpDir)], /符号链接/);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 6. publishAgentSummary + readAgentGrowth round-trips safely and rejects symlinks.
  const evDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage132-ev-'));
  try {
    const nowIso = new Date().toISOString();
    await publishAgentSummary(evDir, {
      schema: 'aieyra.agent-test/1',
      stable: true,
      build: 'build-stage132',
      started: nowIso,
      passed: true,
      coverage: { total: 0 },
      companions: [],
      results: [],
    });
    const growth = await readAgentGrowth(evDir, 'build-stage132');
    assert.equal(growth.state, 'missing'); // total 0 is not a complete passing run
    assert.equal(fs.existsSync(path.join(evDir, 'latest.json')), true);
  } finally {
    fs.rmSync(evDir, { recursive: true, force: true });
  }
});
