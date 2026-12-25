// AI-NODE: hub.mcp-server | 中枢零依赖 stdio MCP 2025/2026 服务（同一套 Center 能力对外暴露） | 中枢/Agent/mcp-server.mjs | center.map
// AI-CHAIN: hub.mcp-server -> hub.ecosystem | 复用 runtime-health、cockpit-query、ecosystem 与 center-bridge 同一套契约 | center | center.map
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildGraph } from '../AIDEBUG/hub.mjs';
import { diagnoseRuntimeHealth, formatDoctorView, buildBoardHint } from '../AIDEBUG/runtime-health.mjs';
import { createQuery } from '../AIDEBUG/cockpit-query.mjs';
import { buildSubsystemCatalog } from '../AIDEBUG/subsystem-index.mjs';
import { ecosystemManifest, ecosystemDoctor } from './ecosystem.mjs';
import { REPO_ROOT, resolveResearchProfileDir, connectDesktop } from './shell-client.mjs';

const require = createRequire(import.meta.url);

export const MCP_PROTOCOL_VERSION = '2025-06-18';
export const MCP_SERVER_INFO = Object.freeze({
  name: 'aieyra-center',
  version: '3.0.0',
});

const NOVA_TOOL_SPECS = Object.freeze([
  {
    name: 'center_doctor',
    title: 'Runtime Health Doctor',
    description: 'Run read-only full runtime diagnosis (logs, dumps, config hygiene, blind spots, build gap) with progressive views.',
    annotations: { title: '运行态全维体检', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        view: { type: 'string', enum: ['summary', 'alerts', 'config', 'blindspots', 'hygiene'], default: 'summary' },
        recent_days: { type: 'integer', minimum: 1, maximum: 30, default: 7 },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['schema', 'tool_ok', 'view', 'severity', 'summary'],
      properties: {
        schema: { type: 'string' },
        tool_ok: { type: 'boolean' },
        view: { type: 'string' },
        severity: { type: 'string' },
        summary: { type: 'string' },
      },
    },
  },
  {
    name: 'center_observe_live',
    title: 'Observe Live Runtime',
    description: 'Observe live read-only OS surfaces, console error statistics, and build alignment.',
    annotations: { title: '在线壳子只读观测', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        aspect: { type: 'string', enum: ['overview', 'dom', 'errors', 'usage', 'modules'], default: 'overview' },
        surface: { type: 'string', enum: ['home', 'hub', 'all'], default: 'all' },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['schema', 'tool_ok', 'aspect'],
      properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' }, aspect: { type: 'string' } },
    },
  },
  {
    name: 'center_map_query',
    title: 'Query Topology & Source Preview',
    description: 'Query Center topology graph (find/trace/impact/module/city/context/subsystems) or safe read-only source_preview (<=80 lines).',
    annotations: { title: '拓扑与只读源码查询', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['find', 'trace', 'impact', 'module', 'subsystems', 'city', 'context', 'source_preview'] },
        query: { type: 'string' },
        node_id: { type: 'string' },
        targets: { type: 'array', items: { type: 'string' } },
        path: { type: 'string' },
        line: { type: 'integer', minimum: 1 },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['schema', 'tool_ok', 'action'],
      properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' }, action: { type: 'string' } },
    },
  },
  {
    name: 'center_board_view',
    title: 'Center Board Camera Hint',
    description: 'Navigate the 2D map. Supply node_ids from center_map_query for all actions except reset. Check delivered before claiming success.',
    annotations: { title: '中枢画板控镜', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['focus', 'open_node', 'trace', 'pulse', 'highlight_alerts', 'reset'] },
        node_ids: { type: 'array', maxItems: 6, items: { type: 'string' } },
        auto_focus: { type: 'boolean' },
        severity: { type: 'string', enum: ['info', 'degraded', 'advisory', 'warning', 'critical'] },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['schema', 'tool_ok', 'board_hint'],
      properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' }, board_hint: { type: 'object' } },
    },
  },
  {
    name: 'center_knowledge',
    title: 'Query Knowledge & UI Registry',
    description: 'Read current user priorities and the maintainer’s reasoning with action=consensus, query="接手" or "接手 Iris". Also search consensus, module docs (with SHA-256 revision) or UI registry.',
    annotations: { title: '共识与素材库检索', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['consensus', 'library', 'module_doc'] },
        query: { type: 'string' },
        category: { type: 'string' },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['schema', 'tool_ok', 'action'],
      properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' }, action: { type: 'string' } },
    },
  },
  {
    name: 'center_plan_verify',
    title: 'Plan Minimal Verification',
    description: 'Compute minimal Go/Desktop/Node/Replay verification set from changed files or node IDs.',
    annotations: { title: '最小验证集规划', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        targets: { type: 'array', items: { type: 'string' } },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['schema', 'tool_ok', 'plan'],
      properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' }, plan: { type: 'object' } },
    },
  },
  {
    name: 'center_link_report',
    title: 'Link Issue Draft & Status',
    description: 'Query Link Office status or draft an evidence-backed issue report (actual relay requires confirmed=true).',
    annotations: { title: 'Link 协作回报与起草', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['status', 'draft_issue', 'relay'] },
        target_seat: { type: 'string' },
        title: { type: 'string' },
        evidence_summary: { type: 'string' },
        node_ids: { type: 'array', items: { type: 'string' } },
        severity: { type: 'string', enum: ['info', 'degraded', 'critical'] },
        confirmed: { type: 'boolean', default: false },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['schema', 'tool_ok'],
      properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' } },
    },
  },
]);

const VEX_TOOL_SPECS = Object.freeze([
  {
    name: 'sandbox_lifecycle',
    title: 'Isolated Sandbox Lifecycle',
    description: 'Start, inspect, switch protocol, or stop an isolated sandbox shell (optional sanitized config clone, never touches daily profile).',
    annotations: { title: '隔离沙箱生命周期', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['start', 'status', 'switch_protocol', 'stop'] },
        sandbox_id: { type: 'string' },
        protocol: { type: 'string', enum: ['responses', 'google_generate', 'chat_completions', 'anthropic_messages'] },
        clone_sanitized_profile: { type: 'boolean', default: false },
        realistic_models: { type: 'boolean', default: true },
        mode: { type: 'string', enum: ['auto', 'interactive', 'proxy'], default: 'auto' },
      },
    },
    outputSchema: { type: 'object', required: ['schema', 'tool_ok'], properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' } } },
  },
  {
    name: 'sandbox_interact',
    title: 'Isolated Sandbox Interaction',
    description: 'Drive UI actions, Core RPC, module actions, or silent captures inside an active isolated sandbox.',
    annotations: { title: '隔离沙箱交互', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['sandbox_id', 'action'],
      properties: {
        sandbox_id: { type: 'string' },
        action: { type: 'string', enum: ['ui_act', 'rpc', 'module_action', 'capture'] },
        rpc_action: { type: 'string' },
        module: { type: 'string' },
        params: { type: 'object' },
      },
    },
    outputSchema: { type: 'object', required: ['schema', 'tool_ok'], properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' } } },
  },
  {
    name: 'center_run_verify',
    title: 'Run Minimal Verification',
    description: 'Run silent syntax, unit, or isolated replay verification (checks Link build queue before replay).',
    annotations: { title: '静默增量验证', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['stage'],
      properties: {
        stage: { type: 'string', enum: ['syntax', 'unit', 'replay'] },
        targets: { type: 'array', items: { type: 'string' } },
        scene: { type: 'string' },
      },
    },
    outputSchema: { type: 'object', required: ['schema', 'tool_ok'], properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' } } },
  },
  {
    name: 'wire_gateway_audit',
    title: '4-Protocol Wire & Cache Audit',
    description: 'Audit 4-protocol wire requests, cache hits, turns, or inject faults on the sandbox BrainGateway.',
    annotations: { title: '四协议线审与故障注入', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['sandbox_id', 'action'],
      properties: {
        sandbox_id: { type: 'string' },
        action: { type: 'string', enum: ['audit', 'turns', 'set_mode', 'inject_fault'] },
        limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
        mode: { type: 'string', enum: ['auto', 'interactive', 'proxy'] },
        status: { type: 'integer', minimum: 400, maximum: 599 },
        sse: { type: 'boolean' },
        delay_ms: { type: 'integer', minimum: 0, maximum: 30000 },
      },
    },
    outputSchema: { type: 'object', required: ['schema', 'tool_ok'], properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' } } },
  },
  {
    name: 'center_diff_evidence',
    title: 'Diff & Evidence Bundle',
    description: 'Generate compact diff and evidence summary for uncommitted workspace changes.',
    annotations: { title: '变更证据打包', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        targets: { type: 'array', items: { type: 'string' } },
      },
    },
    outputSchema: { type: 'object', required: ['schema', 'tool_ok'], properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' } } },
  },
  {
    name: 'knowledge_propose',
    title: 'Propose Knowledge Doc Update',
    description: 'Draft or commit (with confirmed=true + base_revision) an update strictly inside 中枢/AIDEBUG/知识库/.',
    annotations: { title: '知识库文档修订提案', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['doc_path', 'patch_summary', 'content'],
      properties: {
        doc_path: { type: 'string' },
        base_revision: { type: 'string' },
        patch_summary: { type: 'string' },
        content: { type: 'string' },
        confirmed: { type: 'boolean', default: false },
      },
    },
    outputSchema: { type: 'object', required: ['schema', 'tool_ok'], properties: { schema: { type: 'string' }, tool_ok: { type: 'boolean' } } },
  },
]);

const RESOURCES = Object.freeze([
  {
    uri: 'aieyra://center/manifest',
    name: 'Center Ecosystem Manifest',
    description: 'Ultra-compact (<2KB) Aieyra OS - Center - Agent - Link operating contract and command map.',
    mimeType: 'application/json',
  },
  {
    uri: 'aieyra://center/doctor/summary',
    name: 'Center Runtime Health Summary',
    description: 'Bounded read-only runtime health summary with top alerts, blind spots, and board_hint.',
    mimeType: 'application/json',
  },
  {
    uri: 'aieyra://center/subsystems',
    name: 'Center Subsystem Catalog',
    description: 'Complete Center file & subsystem ownership catalog.',
    mimeType: 'application/json',
  },
]);

export function createCenterMcpServer({
  enableSandbox = false,
  profileDir = resolveResearchProfileDir(),
  repoRoot = REPO_ROOT,
  onNotification = () => {},
  sendBoardHint = () => false,
} = {}) {
  const osRoot = path.join(repoRoot, '核心/OS');
  const configPath = path.join(profileDir, 'config.json');
  const { createCenterBridge, NOVA_HOST_TOOLS, VEX_HOST_TOOLS } = require(
    path.join(osRoot, 'Client/Desktop/host/center-bridge.cjs'),
  );
  const hubQuery = createQuery({
    exe: path.join(repoRoot, 'Aieyra OS.exe'),
    profile: profileDir,
    isolated: false,
  });
  const bridge = createCenterBridge({
    root: osRoot,
    config: configPath,
    initial: { executable: path.join(repoRoot, 'Aieyra OS.exe'), build: null },
    edition: { can: cap => cap === 'hub.rpc' },
    journal: null,
    hubQuery,
    uiObserve: async () => {
      const desk = await connectDesktop(profileDir).catch(() => ({ online: false }));
      if (!desk?.online) return { surfaces: [] };
      try { return await desk.uiObserve(); } finally { desk.close(); }
    },
    programView: () => null,
    coreCall: null,
    sendBoardHint,
    authorizeSession: null,
  });

  const activeTools = enableSandbox
    ? [...NOVA_TOOL_SPECS, ...VEX_TOOL_SPECS]
    : [...NOVA_TOOL_SPECS];
  const toolMap = new Map(activeTools.map(t => [t.name, t]));

  function emitProgress(token, progress, total, message) {
    if (token === undefined || token === null) return;
    onNotification({
      jsonrpc: '2.0',
      method: 'notifications/progress',
      params: { progressToken: token, progress, total, message },
    });
  }

  async function readResource(uri) {
    if (uri === 'aieyra://center/manifest') {
      return {
        contents: [{
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(ecosystemManifest(), null, 2),
        }],
      };
    }
    if (uri === 'aieyra://center/doctor/summary') {
      const diag = diagnoseRuntimeHealth({ profileDir, graph: buildGraph() });
      const view = formatDoctorView(diag, { view: 'summary' });
      return {
        contents: [{
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(view, null, 2),
        }],
      };
    }
    if (uri === 'aieyra://center/subsystems') {
      const cat = buildSubsystemCatalog();
      const compact = {
        schema: 'aieyra.center.subsystems/1',
        totalFiles: cat.totalFiles,
        totalKB: cat.totalKB,
        unclassified: cat.unclassified.length,
        subsystems: cat.subsystems.map(s => ({ id: s.id, label: s.label, files: s.fileCount, kb: s.kb })),
      };
      return {
        contents: [{
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(compact, null, 2),
        }],
      };
    }
    const err = new Error(`Resource not found: ${uri}`);
    err.code = -32002;
    throw err;
  }

  async function callTool(name, args = {}, meta = {}) {
    const spec = toolMap.get(name);
    if (!spec) {
      const gated = VEX_TOOL_SPECS.some(t => t.name === name);
      const errObj = {
        ok: false,
        tool_ok: false,
        code: gated ? 'SANDBOX_MODE_REQUIRED' : 'UNKNOWN_TOOL',
        error: gated
          ? `工具 ${name} 属于隔离沙箱验证能力，请使用 --enable-sandbox 启动 MCP 服务`
          : `未知中枢工具：${name}`,
      };
      return {
        isError: true,
        content: [{ type: 'text', text: JSON.stringify(errObj, null, 2) }],
        structuredContent: errObj,
      };
    }
    const progressToken = meta?.progressToken;
    const isLong = ['center_doctor', 'center_run_verify', 'sandbox_lifecycle', 'center_diff_evidence', 'wire_gateway_audit'].includes(name);
    if (isLong) emitProgress(progressToken, 1, 3, `Starting ${name}`);
    const channel = NOVA_HOST_TOOLS.has(name) ? '_center' : (VEX_HOST_TOOLS.has(name) ? '_center_lab' : '');
    let res;
    if (name === 'center_doctor') {
      const diag = await ecosystemDoctor({ profileDir }).catch(() => diagnoseRuntimeHealth({ profileDir, graph: buildGraph(), recentDays: Number(args.recent_days || 7) }));
      if (isLong) emitProgress(progressToken, 2, 3, 'Formatting progressive doctor view');
      const view = formatDoctorView(diag, { view: args.view || 'summary' });
      if (view.board_hint) sendBoardHint(view.board_hint);
      res = { ok: true, data: view };
    } else {
      if (isLong) emitProgress(progressToken, 2, 3, `Executing ${name}`);
      res = await bridge.call(channel, { tool: name, args }, 'mcp-stdio');
    }
    if (isLong) emitProgress(progressToken, 3, 3, `Completed ${name}`);
    const ok = res?.ok !== false;
    const structured = ok ? (res?.data ?? res) : res;
    return {
      isError: !ok,
      content: [{ type: 'text', text: JSON.stringify(structured, null, 2) }],
      structuredContent: structured,
    };
  }

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const { id, method, params = {} } = msg;
    // Notifications have no id and expect no response.
    if (id === undefined && String(method || '').startsWith('notifications/')) {
      return null;
    }
    try {
      if (method === 'initialize') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
            },
            serverInfo: MCP_SERVER_INFO,
            instructions: 'Aieyra OS Center MCP Server. Default mode exposes 7 read-only Nova tools; pass --enable-sandbox for Vex isolated-sandbox tools. Start with aieyra://center/manifest or center_doctor(view="summary").',
          },
        };
      }
      if (method === 'ping') {
        return { jsonrpc: '2.0', id, result: {} };
      }
      if (method === 'tools/list') {
        return {
          jsonrpc: '2.0',
          id,
          result: { tools: activeTools },
        };
      }
      if (method === 'tools/call') {
        const result = await callTool(String(params?.name || ''), params?.arguments || {}, params?._meta || {});
        return { jsonrpc: '2.0', id, result };
      }
      if (method === 'resources/list') {
        return {
          jsonrpc: '2.0',
          id,
          result: { resources: RESOURCES },
        };
      }
      if (method === 'resources/read') {
        const result = await readResource(String(params?.uri || ''));
        return { jsonrpc: '2.0', id, result };
      }
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: Number(err?.code) || -32603, message: String(err?.message || err) },
      };
    }
  }

  return {
    handleMessage,
    listTools: () => activeTools,
    listResources: () => RESOURCES,
    close: () => bridge.close(),
  };
}

export async function runStdioMcpServer({
  enableSandbox = false,
  profileDir = resolveResearchProfileDir(),
  input = process.stdin,
  output = process.stdout,
} = {}) {
  const write = obj => {
    if (!obj) return;
    output.write(JSON.stringify(obj) + '\n');
  };
  const server = createCenterMcpServer({
    enableSandbox,
    profileDir,
    onNotification: write,
  });
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const rawLine of rl) {
    const line = rawLine.trim();
    if (!line) continue;
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch {
      write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      continue;
    }
    const response = await server.handleMessage(parsed);
    if (response) write(response);
  }
  await server.close();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const enableSandbox = process.argv.includes('--enable-sandbox');
  runStdioMcpServer({ enableSandbox }).catch(err => {
    process.stderr.write(String(err?.stack || err) + '\n');
    process.exitCode = 1;
  });
}
