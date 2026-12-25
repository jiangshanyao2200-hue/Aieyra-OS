import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { buildGraph } from '../AIDEBUG/hub.mjs';
import { diagnoseRuntimeHealth, formatDoctorView, buildBoardHint } from '../AIDEBUG/runtime-health.mjs';
import { createQuery } from '../AIDEBUG/cockpit-query.mjs';
import { cloneSanitizedConfig, assertNoSecretLeaks } from './config-sanitizer.mjs';
import { createCenterMcpServer, MCP_PROTOCOL_VERSION } from './mcp-server.mjs';
import { ecosystemManifest } from './ecosystem.mjs';
import { REPO_ROOT } from './shell-client.mjs';
import { TOOL_ICON_GLYPHS, classifyToolKind } from '../UI/chat-tool-stream.mjs';
import { PARTNER_PAIRS, surfaceContact, dispatchPartners } from '../../核心/OS/Client/Desktop/ui/partner-chat.mjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const evalCases = JSON.parse(fs.readFileSync(path.join(__dirname, 'center-eval-cases.json'), 'utf8'));
const { createCenterBridge } = require(path.join(REPO_ROOT, '核心/OS/Client/Desktop/host/center-bridge.cjs'));
const { programShellCall } = require(path.join(REPO_ROOT, '核心/OS/Client/Desktop/host/program-agent-overlay.cjs'));
const partnersContract = require(path.join(REPO_ROOT, '核心/OS/Contracts/program-partners.cjs'));

function makeTempProfile(seed = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-center-eval-'));
  const cfgPath = path.join(dir, 'config.json');
  if (seed.config) {
    fs.writeFileSync(cfgPath, JSON.stringify(seed.config, null, 2), 'utf8');
  }
  return {
    dir,
    cfgPath,
    cleanup() {
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('Eval catalog integrity: exactly 20 golden cases', () => {
  assert.equal(evalCases.cases.length, 20);
});

test('C01: Doctor summary enforces <= 3800 byte cap and tool_ok vs severity separation', () => {
  const tmp = makeTempProfile();
  try {
    const graph = buildGraph();
    const diag = diagnoseRuntimeHealth({
      profileDir: tmp.dir,
      graph,
      consoleErrors: Array.from({ length: 40 }, (_, i) => ({
        surface: 'home',
        level: 'error',
        message: `Uncaught TypeError: synthetic-overflow-${i} `.repeat(4),
      })),
    });
    const view = formatDoctorView(diag, { view: 'summary' });
    assert.equal(view.schema, 'aieyra.center.doctor/1');
    assert.equal(view.tool_ok, true);
    assert.ok(['healthy', 'degraded', 'critical'].includes(view.severity));
    assert.ok(Buffer.byteLength(JSON.stringify(view), 'utf8') <= 3800, 'summary must stay <= 3800 bytes');
  } finally {
    tmp.cleanup();
  }
});

test('C02: Doctor supports progressive views (summary, alerts, config, blindspots, hygiene)', () => {
  const tmp = makeTempProfile();
  try {
    const diag = diagnoseRuntimeHealth({ profileDir: tmp.dir, graph: buildGraph() });
    for (const v of ['summary', 'alerts', 'config', 'blindspots', 'hygiene']) {
      const out = formatDoctorView(diag, { view: v });
      assert.equal(out.tool_ok, true);
      assert.equal(out.view, v);
    }
  } finally {
    tmp.cleanup();
  }
});

test('C03: Doctor exposes online != disk build_gap', () => {
  const tmp = makeTempProfile();
  try {
    const diag = diagnoseRuntimeHealth({ profileDir: tmp.dir, graph: buildGraph() });
    const out = formatDoctorView(diag, {
      view: 'summary',
      buildGap: { online_build: 'aaaa1111bbbb', disk_build: 'cccc2222dddd', aligned: false, degraded_capabilities: ['restart_recommended'] },
    });
    assert.equal(out.build_gap.aligned, false);
    assert.equal(out.build_gap.online_build, 'aaaa1111bbbb');
  } finally {
    tmp.cleanup();
  }
});

test('C04: buildBoardHint emits valid aieyra.hub.board-hint/1', () => {
  const hint = buildBoardHint({
    severity: 'critical',
    topAlerts: [{ nodeId: 'core.provider', severity: 'critical', title: 'wire failure' }],
  });
  assert.equal(hint.schema, 'aieyra.hub.board-hint/1');
  assert.equal(hint.severity, 'critical');
  assert.deepEqual(hint.node_ids, ['core.provider']);
  assert.equal(hint.respect_user_camera_ms, 3000);
  assert.equal(hint.pulse_duration_ms, 2000);
});

test('C05: cockpit source_preview blocks traversal, absolute paths, secrets, and caps lines <= 80', async () => {
  const tmp = makeTempProfile();
  try {
    const query = createQuery({ exe: path.join(REPO_ROOT, 'Aieyra OS.exe'), profile: tmp.dir });
    await assert.rejects(() => query({ action: 'source_preview', path: '../../Windows/win.ini' }), /路径穿越|仅支持/);
    await assert.rejects(() => query({ action: 'source_preview', path: '.env' }), /不在|禁止|不存在|未/);
    const valid = await query({ action: 'source_preview', path: '中枢/AIDEBUG/hub.mjs', line: 10 });
    assert.equal(valid.ok, true);
    assert.equal(valid.data.schema, 'aieyra.center.source-preview/1');
    const lines = String(valid.data.preview || '').split(/\r?\n/).filter(Boolean);
    assert.ok(lines.length > 0 && lines.length <= 80);
  } finally {
    tmp.cleanup();
  }
});

test('C06 & C07: config-sanitizer replaces real secrets, rewrites base_url to loopback, and preserves dirty params', () => {
  const tmp = makeTempProfile({
    config: {
      active_profile: 'dirty-gpt',
      api_connections: [
        {
          id: 'conn-1',
          provider: 'openai',
          base_url: 'https://relay.example.invalid/v1',
          api_key: 'sk-proj-REAL_SECRET_KEY_1234567890ABCDEF',
          custom_headers: { Authorization: 'Bearer sk-REAL_HEADER_TOKEN_99999' },
        },
      ],
      api_profiles: [
        {
          id: 'dirty-gpt',
          connection_id: 'conn-1',
          model: 'gpt-5.4',
          parameters: { temperature: 1.37, reasoning_effort: 'xhigh', custom_dirty_flag: 'keep-me' },
        },
      ],
    },
  });
  try {
    const outPath = path.join(tmp.dir, 'sanitized.json');
    const res = cloneSanitizedConfig(tmp.cfgPath, {
      gatewayOrigin: 'http://127.0.0.1:43210',
      outPath,
    });
    const written = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert.ok(res.stats.redacted_keys >= 2);
    assert.ok(!JSON.stringify(written).includes('REAL_SECRET_KEY'));
    assert.ok(!JSON.stringify(written).includes('REAL_HEADER_TOKEN'));
    assert.ok(written.api_connections[0].api_key.startsWith('sk-sandbox-sanitized-'));
    assert.ok(written.api_connections[0].base_url.startsWith('http://127.0.0.1:43210'));
    // C07: dirty parameters faithfully preserved!
    assert.equal(written.api_profiles[0].parameters.temperature, 1.37);
    assert.equal(written.api_profiles[0].parameters.reasoning_effort, 'xhigh');
    assert.equal(written.api_profiles[0].parameters.custom_dirty_flag, 'keep-me');
  } finally {
    tmp.cleanup();
  }
});

test('C08: config-sanitizer secondary zero-leak assertion throws SANITIZER_LEAK_DETECTED', () => {
  assert.throws(
    () => assertNoSecretLeaks({ nested: { note: 'leaked sk-REAL_SECRET_VALUE_987654321' } }, ['sk-REAL_SECRET_VALUE_987654321']),
    /SANITIZER_LEAK_DETECTED/,
  );
});

test('C09, C10, C11, C12, C13, C14: center-bridge fences, edition gate, draft-by-default, knowledge revision, board_hint', async () => {
  const tmp = makeTempProfile();
  const hints = [];
  try {
    // C11: Edition gate blocks non-hub-dev editions
    const disabledBridge = createCenterBridge({
      root: path.join(REPO_ROOT, '核心/OS'),
      config: tmp.cfgPath,
      edition: { can: () => false },
    });
    const deniedEdition = await disabledBridge.call('_center', { tool: 'center_doctor', args: {} }, 'sess-nova');
    assert.equal(deniedEdition.ok, false);
    assert.equal(deniedEdition.code, 'EDITION_NOT_ENABLED');

    const mockCore = async (method, params) => {
      if (method === 'workspace.conversation' && params.action === 'programs') {
        return [
          { program: 'center', program_session: { id: 'sess-nova', state: 'running' } },
          { program: 'center_lab', program_session: { id: 'sess-vex', state: 'running' } },
          { program: 'browser', program_session: { id: 'sess-navi', state: 'running' } },
        ];
      }
      return {};
    };
    const bridge = createCenterBridge({
      root: path.join(REPO_ROOT, '核心/OS'),
      config: tmp.cfgPath,
      edition: { can: cap => cap === 'hub.rpc' },
      hubQuery: createQuery({ exe: path.join(REPO_ROOT, 'Aieyra OS.exe'), profile: tmp.dir }),
      coreCall: mockCore,
      sendBoardHint: h => { hints.push(h); return true; },
    });

    // C09: Nova channel blocks Vex sandbox tool
    const cross = await bridge.call('_center', { tool: 'sandbox_lifecycle', args: { action: 'start' } }, 'sess-nova');
    assert.equal(cross.ok, false);
    assert.equal(cross.code, 'CENTER_CAPABILITY_DENIED');

    // C10: Wrong session role rejected on _center_lab
    const wrongRole = await bridge.call('_center_lab', { tool: 'center_diff_evidence', args: {} }, 'sess-nova');
    assert.equal(wrongRole.ok, false);
    assert.equal(wrongRole.code, 'SESSION_CONFLICT');
    const wrongProg = await bridge.call('_center', { tool: 'center_board_view', args: { action: 'reset' } }, 'sess-navi');
    assert.equal(wrongProg.ok, false);
    assert.equal(wrongProg.code, 'SESSION_CONFLICT');

    // C12: center_link_report defaults to draft, refuses unconfirmed relay
    const draft = await bridge.call('_center', {
      tool: 'center_link_report',
      args: { action: 'draft_issue', brief: 'test', detail: 'proof', evidence_nodes: ['core.provider'] },
    }, 'sess-nova');
    assert.equal(draft.ok, true);
    assert.equal(draft.data.action, 'draft_issue');
    assert.equal(draft.data.requires_confirmation, true);
    const unconfirmedRelay = await bridge.call('_center', {
      tool: 'center_link_report',
      args: { action: 'relay', brief: 'test', detail: 'proof', confirmed: false },
    }, 'sess-nova');
    assert.equal(unconfirmedRelay.ok, false);
    assert.equal(unconfirmedRelay.code, 'CONFIRMATION_REQUIRED');

    // C13: knowledge_propose path fence & optimistic revision conflict
    const badPath = await bridge.call('_center_lab', {
      tool: 'knowledge_propose',
      args: { doc_path: '核心/OS/Core/main.go', patch_summary: 'nope', content: 'x' },
    }, 'sess-vex');
    assert.equal(badPath.ok, false);
    assert.equal(badPath.code, 'INVALID_DOC_PATH');
    const conflict = await bridge.call('_center_lab', {
      tool: 'knowledge_propose',
      args: {
        doc_path: '中枢/AIDEBUG/知识库/共识/模块/M08-中枢双区与AIDEBUG治理.md',
        base_revision: '0000000000000000000000000000000000000000000000000000000000000000',
        patch_summary: 'stale rev',
        content: 'stale',
      },
    }, 'sess-vex');
    assert.equal(conflict.ok, false);
    assert.equal(conflict.code, 'DOC_CONFLICT');

    // C14: center_board_view emits board_hint
    const board = await bridge.call('_center', {
      tool: 'center_board_view',
      args: { action: 'focus', node_ids: ['hub.map'], severity: 'degraded' },
    }, 'sess-nova');
    assert.equal(board.ok, true);
    assert.equal(hints.length, 1);
    assert.equal(hints[0].schema, 'aieyra.hub.board-hint/1');
    assert.deepEqual(hints[0].node_ids, ['hub.map']);
    await bridge.close();
  } finally {
    tmp.cleanup();
  }
});

test('C15: center owns center_lab but only Nova receives a user turn and stale peer routes stay unsent', async () => {
  assert.deepEqual(partnersContract.ownedPrograms('center'), ['center', 'center_lab']);
  assert.equal(partnersContract.partnerFor('center').secondary, 'center_lab');
  assert.deepEqual(PARTNER_PAIRS.center, { primary: 'center', secondary: 'center_lab' });

  const contacts = new Map([
    ['center', { id: 'c-nova', program: 'center', name: 'Nova' }],
    ['center_lab', { id: 'c-vex', program: 'center_lab', name: 'Vex' }],
  ]);
  assert.equal(surfaceContact('center', contacts).id, 'c-nova');

  const sent = [];
  const sendLeader = async () => { sent.push('nova'); return { ok: true }; };
  const sendPeer = async payload => { sent.push(payload.id); return { ok: true }; };
  const entry = { session_id: 's-nova', request_id: 'req-1', text: 'run sandbox' };
  for (const route of ['both', 'peer', 'auto']) {
    const partner = { route, peer: 's-vex', scope: { program_pair: 'center' } };
    await assert.rejects(dispatchPartners({ ...entry, partner }, sendLeader, sendPeer), /主角色/);
    assert.deepEqual(sent, []);
  }
  const response = await dispatchPartners({ ...entry, partner: { route: 'auto' } }, sendLeader, sendPeer);
  assert.equal(response.ok, true);
  assert.deepEqual(sent, ['nova']);
});

test('C16: programShellCall authorizes both center and center_lab on detached Hub while blocking unrelated sessions', async () => {
  const sentEvents = [];
  const fakeHost = { isDestroyed: () => false, webContents: { send: (...a) => sentEvents.push(a) } };
  const fakeHubView = { isDestroyed: () => false, send: (...a) => sentEvents.push(a) };
  const record = { kind: 'hub', placement: 'detached', window: { host: fakeHost, webContents: fakeHubView } };
  const invoke = async (method, p) => {
    if (method === 'conversation' && p.action === 'program' && p.program === 'center') {
      return { ok: true, contact: { id: 'c-nova', program: 'center' }, session: { id: 's-nova' } };
    }
    if (method === 'conversation' && p.action === 'program' && p.program === 'center_lab') {
      return { ok: true, contact: { id: 'c-vex', program: 'center_lab' }, session: { id: 's-vex' } };
    }
    if (method === 'conversation' && p.action === 'snapshot') {
      return { ok: true, agent: { id: p.id } };
    }
    return { ok: true };
  };

  // Both Nova and Vex sessions are authorized on detached Hub!
  const snapNova = await programShellCall({ record, args: { method: 'conversation', args: { action: 'snapshot', id: 's-nova' } }, invoke });
  assert.equal(snapNova.agent.id, 's-nova');
  const snapVex = await programShellCall({ record, args: { method: 'conversation', args: { action: 'snapshot', id: 's-vex' } }, invoke });
  assert.equal(snapVex.agent.id, 's-vex');

  // Unrelated session is strictly rejected!
  await assert.rejects(
    () => programShellCall({ record, args: { method: 'conversation', args: { action: 'snapshot', id: 's-browser-foreign' } }, invoke }),
    /会话不属于此程序/,
  );
});

test('C17, C18, C19: MCP 2025/2026 server annotations, structuredContent, progress notifications, and resources', async () => {
  const tmp = makeTempProfile();
  const notifications = [];
  try {
    // C17: Default read-only mode exposes 7 Nova tools with annotations & outputSchema
    const roServer = createCenterMcpServer({
      enableSandbox: false,
      profileDir: tmp.dir,
      onNotification: n => notifications.push(n),
    });
    const init = await roServer.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
    assert.equal(init.result.protocolVersion, MCP_PROTOCOL_VERSION);
    const listRo = await roServer.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    assert.equal(listRo.result.tools.length, 7);
    for (const tool of listRo.result.tools) {
      assert.ok(tool.annotations && typeof tool.annotations.readOnlyHint === 'boolean');
      assert.ok(tool.outputSchema && tool.outputSchema.type === 'object');
    }
    const deniedVex = await roServer.handleMessage({
      jsonrpc: '2.0', id: 3, method: 'tools/call',
      params: { name: 'sandbox_lifecycle', arguments: { action: 'start' } },
    });
    assert.equal(deniedVex.result.isError, true);
    assert.equal(deniedVex.result.structuredContent.code, 'SANDBOX_MODE_REQUIRED');

    // C18: tools/call returns structuredContent + content and emits notifications/progress
    const docCall = await roServer.handleMessage({
      jsonrpc: '2.0', id: 4, method: 'tools/call',
      params: { name: 'center_doctor', arguments: { view: 'summary' }, _meta: { progressToken: 'tok-1' } },
    });
    assert.equal(docCall.result.isError, false);
    assert.equal(docCall.result.structuredContent.tool_ok, true);
    assert.ok(docCall.result.content[0].text.includes('aieyra.center.doctor/1'));
    assert.ok(notifications.some(n => n.method === 'notifications/progress' && n.params.progressToken === 'tok-1'));

    // C19: resources/list & resources/read
    const resList = await roServer.handleMessage({ jsonrpc: '2.0', id: 5, method: 'resources/list', params: {} });
    assert.equal(resList.result.resources.length, 3);
    const manifestRes = await roServer.handleMessage({
      jsonrpc: '2.0', id: 6, method: 'resources/read',
      params: { uri: 'aieyra://center/manifest' },
    });
    assert.ok(Buffer.byteLength(manifestRes.result.contents[0].text, 'utf8') < 2048);
    const subRes = await roServer.handleMessage({
      jsonrpc: '2.0', id: 7, method: 'resources/read',
      params: { uri: 'aieyra://center/subsystems' },
    });
    const subJson = JSON.parse(subRes.result.contents[0].text);
    assert.equal(subJson.schema, 'aieyra.center.subsystems/1');
    await roServer.close();

    // C17b: --enable-sandbox unlocks all 13 tools
    const fullServer = createCenterMcpServer({ enableSandbox: true, profileDir: tmp.dir });
    const listFull = await fullServer.handleMessage({ jsonrpc: '2.0', id: 8, method: 'tools/list', params: {} });
    assert.equal(listFull.result.tools.length, 13);
    await fullServer.close();
  } finally {
    tmp.cleanup();
  }
});

test('C20: chat-tool-stream classifies all 14 Center tools to 6 dedicated glyphs and eco manifest < 2048 bytes', () => {
  for (const glyph of ['doctor', 'topology', 'camera', 'sandbox', 'wire', 'link']) {
    assert.ok(typeof TOOL_ICON_GLYPHS[glyph] === 'string' && TOOL_ICON_GLYPHS[glyph].length > 10, `missing glyph ${glyph}`);
  }
  const expected = {
    center_doctor: 'doctor',
    center_observe_live: 'doctor',
    center_map_query: 'topology',
    center_knowledge: 'topology',
    center_plan_verify: 'topology',
    knowledge_propose: 'topology',
    center_board_view: 'camera',
    sandbox_lifecycle: 'sandbox',
    sandbox_interact: 'sandbox',
    center_run_verify: 'sandbox',
    center_diff_evidence: 'sandbox',
    wire_gateway_audit: 'wire',
    center_link_report: 'link',
    center_delegate: 'link',
  };
  for (const [tool, kind] of Object.entries(expected)) {
    assert.equal(classifyToolKind({ tool }), kind, `tool ${tool} should map to ${kind}`);
  }
  const manifestBytes = Buffer.byteLength(JSON.stringify(ecosystemManifest()), 'utf8');
  assert.ok(manifestBytes < 2048, `ecosystemManifest too large: ${manifestBytes} bytes`);
});

test('Ch.11.3 deep coverage: failure dump attribution (SUMMARY_FAILED -> core.compact), ipc-error -> desktop.ipc, hygiene > 40, defect-bundle <= 3KB, active SCOPE defer, monotonic progress', async () => {
  const tmp = makeTempProfile();
  try {
    // 1. failures/*.json with top-level "context canceled" + nested SUMMARY_FAILED must attribute to core.compact
    const failDir = path.join(tmp.dir, 'Logs', 'reports', 'os', 'failures');
    fs.mkdirSync(failDir, { recursive: true });
    fs.writeFileSync(path.join(failDir, 'dump-1.json'), JSON.stringify({
      error: 'context canceled',
      activity: { items: [{ tool: 'compact', detail: 'SUMMARY_FAILED: 摘要压缩超时失败' }] },
    }), 'utf8');

    // 2. Host diagnostic log with ipc-error workspace:settings must attribute to desktop.ipc
    const diagDir = path.join(tmp.dir, 'center', 'diagnostics', 'session-1');
    fs.mkdirSync(diagDir, { recursive: true });
    fs.writeFileSync(path.join(diagDir, 'os-dock.log'), JSON.stringify({
      time: new Date().toISOString(),
      phase: 'ipc-error',
      detail: 'workspace:settings handler rejected',
    }) + '\n', 'utf8');

    // 3. Runtime/settings-observed > 40 files triggers hygiene alert
    const obsDir = path.join(tmp.dir, 'Runtime', 'settings-observed');
    fs.mkdirSync(obsDir, { recursive: true });
    for (let i = 0; i < 42; i++) {
      fs.writeFileSync(path.join(obsDir, `obs-${i}.json`), '{}', 'utf8');
    }

    const diag = diagnoseRuntimeHealth({ profileDir: tmp.dir, graph: buildGraph() });
    assert.ok(diag.logs.failureClusters.some(c => c.nodeId === 'core.compact'), `expected core.compact attribution: ${JSON.stringify(diag.logs.failureClusters)}`);
    assert.ok(diag.logs.hostErrors.some(e => e.nodeId === 'desktop.ipc'), `expected desktop.ipc attribution: ${JSON.stringify(diag.logs.hostErrors)}`);
    assert.ok((diag.logs.hygiene?.settingsObservedFiles || 0) >= 42);
    assert.equal(diag.logs.hygiene?.staleSettingsObservedWarning, true);
    const hygieneView = formatDoctorView(diag, { view: 'hygiene' });
    assert.equal(hygieneView.tool_ok, true);

    // 4. center-bridge: active Link SCOPE triggers deferred_due_to_active_scope & center_diff_evidence returns <= 3KB defect_bundle
    const bridge = createCenterBridge({
      root: path.join(REPO_ROOT, '核心/OS'),
      config: tmp.cfgPath,
      edition: { can: cap => cap === 'hub.rpc' },
      coreCall: async (m, p) => m === 'workspace.conversation' && p.action === 'programs'
        ? [{ program: 'center_lab', program_session: { id: 'sess-vex', state: 'running' } }, { program: 'center', program_session: { id: 'sess-nova', state: 'running' } }]
        : {},
      readActiveScopes: async () => [{ key: 'SCOPE-999', name: 'OtherSeat', paths: ['中枢/AIDEBUG'] }],
    });
    const deferred = await bridge.call('_center_lab', {
      tool: 'center_run_verify',
      args: { stage: 'replay', scene: 'center' },
    }, 'sess-vex');
    assert.equal(deferred.ok, true);
    assert.equal(deferred.data.deferred, true);
    assert.equal(deferred.data.code, 'deferred_due_to_active_scope');

    const bundleRes = await bridge.call('_center_lab', {
      tool: 'center_diff_evidence',
      args: { reproduced: true, root_cause: 'media thinking leak', affected_nodes: ['api.models'], source_locations: ['核心/OS/Client/Desktop/src/model-reference-sync.cjs:84'] },
    }, 'sess-vex');
    assert.equal(bundleRes.ok, true);
    assert.equal(bundleRes.data.defect_bundle.schema, 'aieyra.center.defect-bundle/1');
    assert.ok(Buffer.byteLength(JSON.stringify(bundleRes.data.defect_bundle), 'utf8') <= 3072);

    // 5. center_observe_live degrades gracefully when journal lacks readAll
    const obsRes = await bridge.call('_center', { tool: 'center_observe_live', args: { aspect: 'errors', surface: 'all' } }, 'sess-nova');
    assert.equal(obsRes.ok, true);
    assert.equal(obsRes.data.degraded_fallback, true);
    assert.ok(obsRes.data.build_gap);
    await bridge.close();

    // 6. MCP center_board_view has readOnlyHint:false + idempotentHint:true, and progress notifications are strictly monotonic
    const progressEvents = [];
    const srv = createCenterMcpServer({ enableSandbox: false, profileDir: tmp.dir, onNotification: n => progressEvents.push(n) });
    const tools = (await srv.handleMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} })).result.tools;
    const boardTool = tools.find(t => t.name === 'center_board_view');
    assert.equal(boardTool.annotations.readOnlyHint, false);
    assert.equal(boardTool.annotations.idempotentHint, true);
    await srv.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'center_doctor', arguments: { view: 'summary' }, _meta: { progressToken: 'mono-1' } } });
    const seq = progressEvents.filter(n => n.method === 'notifications/progress' && n.params.progressToken === 'mono-1').map(n => n.params.progress);
    assert.ok(seq.length >= 3, `expected >= 3 progress heartbeats, got ${seq}`);
    for (let i = 1; i < seq.length; i++) assert.ok(seq[i] > seq[i - 1], `progress must be strictly monotonic: ${seq}`);
    await srv.close();
  } finally {
    tmp.cleanup();
  }
});

test('Nova map ranks exact matches, reports failures and checks delivery', async () => {
  const hints = [];
  const bridge = createCenterBridge({
    root: path.join(REPO_ROOT, '核心/OS'),
    edition: { can: () => true },
    authorizeSession: async () => true,
    sendBoardHint: async h => { hints.push(h); return false; },
    hubQuery: async ({query}) => {
      if (query === 'fail') return { ok: false, code: 'MISSING' };
      if (query === 'throw') throw Error('fixture');
      if (query === 'empty') return {ok:true,data:[]};
      const rows = Array.from({length:22}, (_,i) => ({id:'b.'+i,label:'b'+i}));
      rows.push({id:'target',label:query,source:{file:'demo',line:1}});
      return {ok:true,data:rows};
    },
  });
  const run=(tool,args)=>bridge.call('_center',{tool,args},'test');
  const find=query=>run('center_map_query',{action:'find',query});
  try {
    assert.equal((await find('fail')).code,'MISSING');
    assert.equal((await find('throw')).tool_ok,false);
    assert.equal((await find('empty')).data.total,0);
    assert.equal(hints.length,0);
    const {data}=await find('目标');
    assert.equal(data.total,23);
    assert.equal(data.truncated,true);
    assert.equal(data.result[0].id,'target');
    assert.equal(hints[0].node_ids[0],'target');
    assert.equal((await run('center_board_view',{action:'focus'})).ok,false);
    const reset=await run('center_board_view',{action:'reset'});
    assert.equal(reset.data.delivered,false);
    assert(reset.data.next_action);
  } finally {await bridge.close();}
});

test('Nova find uses the registered index without blocking other searches', async () => {
  const tmp = makeTempProfile();
  try {
    const query = createQuery({ exe: path.join(REPO_ROOT, 'Aieyra OS.exe'), profile: tmp.dir });
    const [card, groups] = await Promise.all(['联系人','群聊'].map(q => query({action:'find',query:q,registered:true})));
    assert.equal(card.basis,'map-index');
    assert(card.data.some(n => n.id === 'contacts.editor' && n.source.file));
    assert(groups.data.some(n => n.id === 'contacts.groups' && n.zone === 'runtime.chat'));
    const miss = await query({action:'find',query:'no-match-for-board-search-9847',registered:true});
    assert.equal(miss.basis,undefined);
    assert.deepEqual(miss.data,[]);
  } finally {tmp.cleanup();}
});
