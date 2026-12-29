// AI-NODE: hub.mcp-server | 中枢零依赖 stdio MCP 2025/2026 服务（同一套 Center 能力对外暴露） | 中枢/Agent/mcp-server.mjs | center.map
// AI-CHAIN: hub.mcp-server -> hub.ecosystem | 复用 runtime-health、cockpit-query、ecosystem 与 center-bridge 同一套契约 | center | center.map
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildGraph } from '../AIDEBUG/hub.mjs';
import { diagnoseRuntimeHealth, formatDoctorView, buildBoardHint } from '../AIDEBUG/runtime-health.mjs';
import { readCenterTelemetry } from '../AIDEBUG/runtime-telemetry.mjs';
import { createQuery } from '../AIDEBUG/cockpit-query.mjs';
import { buildSubsystemCatalog } from '../AIDEBUG/subsystem-index.mjs';
import {
  ecosystemManifest,
  ecosystemDoctor,
  ecosystemEvidencePlan,
  ecosystemGrowthStatus,
  ecosystemHealPlan,
  ecosystemReviewDigest,
} from './ecosystem.mjs';
import { REPO_ROOT, resolveConfigPath, resolveResearchProfileDir, connectDesktop } from './shell-client.mjs';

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
        aspect: { type: 'string', enum: ['overview', 'dom', 'errors', 'usage', 'windows', 'modules'], default: 'overview' },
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
    description: 'Query Center topology graph (find/trace/impact/module/city/context/subsystems/telemetry/evidence_plan/heal_plan/review_digest/growth_status) or safe read-only source_preview (<=80 lines). On explicit development tasks, use heal_plan with view=summary for initial triage. Omit view for full verification. Inspect result.handoff for deduplicated proposals, watch items and independent rechecks. Full result.assurance includes trace, trends, history, coverage and agent-initiated repair guidance. Do not poll or auto-submit.',
    annotations: { title: '拓扑与只读源码查询', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['find', 'trace', 'impact', 'module', 'subsystems', 'city', 'context', 'source_preview', 'telemetry', 'evidence_plan', 'heal_plan', 'review_digest', 'growth_status'] },
        query: { type: 'string' },
        node_id: { type: 'string' },
        targets: { type: 'array', items: { type: 'string' } },
        path: { type: 'string' },
        line: { type: 'integer', minimum: 1 },
        view: { type: 'string', enum: ['all', 'requests', 'host', 'summary'] },
        window_hours: { type: 'integer', minimum: 1, maximum: 168 },
        max_rows: { type: 'integer', minimum: 1, maximum: 2000 },
        limit: { type: 'integer', minimum: 1, maximum: 50 },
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
        action: { type: 'string', enum: ['status', 'sync', 'draft_issue', 'relay'] },
        target_seat: { type: 'string' },
        title: { type: 'string' },
        evidence_summary: { type: 'string' },
        node_ids: { type: 'array', items: { type: 'string' } },
        request_id: { type: 'string' },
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
        action: { type: 'string', enum: ['ui_act', 'rpc', 'module_action', 'console_errors', 'state', 'capture'] },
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
    description: 'Compare isolated AIDEBUG replay receipts and synthesize a bounded defect-bundle.',
    annotations: { title: '变更证据打包', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        current_run: { type: 'string' },
        baseline_run: { type: 'string' },
        reproduced: { type: 'boolean' },
        root_cause: { type: 'string' },
        affected_nodes: { type: 'array', items: { type: 'string' } },
        source_locations: { type: 'array', items: { type: 'string' } },
        wire_divergence: { type: ['object', 'string', 'null'] },
        screenshot_refs: { type: 'array', items: { type: 'string' } },
        recommended_owner_seat: { type: 'string' },
        suggested_verify_cmd: { type: 'string' },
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
  {
    uri: 'aieyra://center/telemetry',
    name: 'Center Request & Host Telemetry',
    description: 'Read-only Core model request TTFT/outcomes/usage and Desktop host resource telemetry with inferred cross-signal correlations.',
    mimeType: 'application/json',
  },
  {
    uri: 'aieyra://center/evidence-plan',
    name: 'Center Evidence Refresh Plan',
    description: 'Greedy set-cover minimal isolated replay plan enriched with cross-build empirical-Bayes risk advisory (planner only, never forges passes).',
    mimeType: 'application/json',
  },
  {
    uri: 'aieyra://center/heal-plan',
    name: 'Center Self-Heal Work Plan',
    description: 'On-demand read-only diagnosis. Inspect handoff.proposals, watch, recovered and improvements. Use draft_issue for a reviewed proposal and obtain explicit confirmation before relay.',
    mimeType: 'application/json',
  },
  {
    uri: 'aieyra://center/review-digest',
    name: 'Center Cultivation Review Digest',
    description: 'Read-only summary of pending cultivation suppliers, items, ready-to-verify counts and top blockers (human TTY required for write verdicts).',
    mimeType: 'application/json',
  },
  {
    uri: 'aieyra://center/growth',
    name: 'Aieyra OS Growth Panorama',
    description: 'Unified read-only OS growth status fusing metered/claimed cultivation receipts, review blockers, local subconscious calibration, evidence coverage, and program tests.',
    mimeType: 'application/json',
  },
]);

export function createCenterMcpServer({
  enableSandbox = false,
  allowLinkRelay = false,
  profileDir = resolveResearchProfileDir(),
  repoRoot = REPO_ROOT,
  onNotification = () => {},
  sendBoardHint = () => false,
} = {}) {
  const osRoot = path.join(repoRoot, '核心/OS');
  const configPath = resolveConfigPath(profileDir);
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
    authorizeSession: async sessionId => typeof sessionId === 'string' && sessionId.trim().length > 0,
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
    if (uri === 'aieyra://center/telemetry') {
      const telemetry = readCenterTelemetry(profileDir, { force: true });
      return {
        contents: [{
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(telemetry, null, 2),
        }],
      };
    }
    if (uri === 'aieyra://center/evidence-plan') {
      const plan = ecosystemEvidencePlan({ profileDir, exe: path.join(repoRoot, 'Aieyra OS.exe'), limit: 12 });
      return {
        contents: [{
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(plan, null, 2),
        }],
      };
    }
    if (uri === 'aieyra://center/heal-plan') {
      const plan = await ecosystemHealPlan({ profileDir, exe: path.join(repoRoot, 'Aieyra OS.exe'), limit: 16 });
      return {
        contents: [{
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(plan, null, 2),
        }],
      };
    }
    if (uri === 'aieyra://center/review-digest') {
      const digest = ecosystemReviewDigest({ profileDir, exe: path.join(repoRoot, 'Aieyra OS.exe') });
      return {
        contents: [{
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(digest, null, 2),
        }],
      };
    }
    if (uri === 'aieyra://center/growth') {
      const status = await ecosystemGrowthStatus({ profileDir, exe: path.join(repoRoot, 'Aieyra OS.exe') });
      return {
        contents: [{
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(status, null, 2),
        }],
      };
    }
    const err = new Error(`Resource not found: ${uri}`);
    err.code = -32002;
    throw err;
  }

  function validateToolArgs(schema, args) {
    if (!schema || typeof schema !== 'object') return null;
    if (!args || typeof args !== 'object' || Array.isArray(args)) {
      return '工具参数必须为 JSON 对象';
    }
    const props = schema.properties || {};
    if (Array.isArray(schema.required)) {
      for (const req of schema.required) {
        if (!Object.hasOwn(args, req) || args[req] === undefined) {
          return `缺少必填参数：${req}`;
        }
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(args)) {
        if (!Object.hasOwn(props, key)) {
          return `不支持的工具参数：${key}`;
        }
      }
    }
    for (const [key, value] of Object.entries(args)) {
      if (value === undefined) continue;
      const rule = props[key];
      if (!rule) continue;
      if (Array.isArray(rule.enum) && !rule.enum.includes(value)) {
        return `参数 ${key} 取值不在允许范围内`;
      }
      const types = Array.isArray(rule.type) ? rule.type : (rule.type ? [rule.type] : []);
      if (types.length) {
        const matches = types.some(t =>
          (t === 'null' && value === null) ||
          (t === 'string' && typeof value === 'string') ||
          (t === 'boolean' && typeof value === 'boolean') ||
          (t === 'integer' && Number.isInteger(value)) ||
          (t === 'number' && typeof value === 'number' && Number.isFinite(value)) ||
          (t === 'array' && Array.isArray(value)) ||
          (t === 'object' && value !== null && typeof value === 'object' && !Array.isArray(value))
        );
        if (!matches) return `参数 ${key} 类型不匹配`;
      }
      if (typeof value === 'string' && value.length > 65536) {
        return `参数 ${key} 字符串长度超过 64 KiB 上限`;
      }
      if (typeof value === 'number') {
        if (rule.minimum !== undefined && value < rule.minimum) return `参数 ${key} 低于最小值 ${rule.minimum}`;
        if (rule.maximum !== undefined && value > rule.maximum) return `参数 ${key} 超过最大值 ${rule.maximum}`;
      }
      if (Array.isArray(value)) {
        if (rule.maxItems !== undefined && value.length > rule.maxItems) {
          return `参数 ${key} 数组长度超过上限 ${rule.maxItems}`;
        }
        if (rule.items?.type === 'string' && value.some(item => typeof item !== 'string' || item.length > 65536)) {
          return `参数 ${key} 数组元素必须为合法字符串`;
        }
      }
    }
    return null;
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
    const validationError = validateToolArgs(spec.inputSchema, args);
    if (validationError) {
      const errObj = { ok: false, tool_ok: false, code: 'INVALID_ARGUMENTS', error: validationError };
      return {
        isError: true,
        content: [{ type: 'text', text: JSON.stringify(errObj, null, 2) }],
        structuredContent: errObj,
      };
    }
    if (name === 'center_link_report' && args.action === 'relay' && !allowLinkRelay) {
      const badField = [args.target_seat, args.title, args.request_id].some(
        v => typeof v === 'string' && (/^\s*-/.test(v) || /[\x00-\x1f\x7f]/.test(v)),
      );
      const errObj = badField
        ? { ok: false, tool_ok: false, code: 'INVALID_RELAY_PARAMS', error: 'Link 转发参数包含非法标志前缀或控制字符' }
        : {
            ok: false,
            tool_ok: false,
            code: 'LINK_RELAY_DISABLED',
            error: '默认只读 MCP 模式禁止实时执行 Link 转发，请显式启用 --allow-link-relay',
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
      const rawDays = args.recent_days === undefined ? 7 : Number(args.recent_days);
      const recentDays = Number.isFinite(rawDays) ? Math.max(1, Math.min(30, Math.floor(rawDays))) : 7;
      let doctorDegraded = false;
      const diag = await ecosystemDoctor({ profileDir, recentDays }).catch(() => {
        doctorDegraded = true;
        return diagnoseRuntimeHealth({ profileDir, graph: buildGraph(), recentDays });
      });
      if (isLong) emitProgress(progressToken, 2, 3, 'Formatting progressive doctor view');
      const view = formatDoctorView(diag, { view: args.view || 'summary' });
      if (doctorDegraded && view && typeof view === 'object') {
        view.degraded = true;
        view.degraded_reason = 'ecosystem_doctor_unavailable';
      }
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

  function scrubErrorMessage(raw) {
    return String(raw || 'Internal error')
      .replace(/[A-Za-z]:[\\/][^\s)"'<>|]+/g, '<local-path>')
      .replace(/\\\\[^\s)"'<>|]+/g, '<local-path>')
      .replace(/\/(?:home|Users|mnt|tmp|var|opt)\/[^\s)"'<>|]+/g, '<local-path>')
      .slice(0, 400);
  }

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const { jsonrpc, id, method, params = {} } = msg;
    // Per JSON-RPC 2.0 / MCP, any notification (absent id) must never produce a response.
    if (id === undefined) {
      return null;
    }
    const validId = id === null || typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id));
    if (!validId) {
      return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request: id must be string, number, or null' } };
    }
    if (jsonrpc !== '2.0') {
      return { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request: jsonrpc must be "2.0"' } };
    }
    if (typeof method !== 'string' || !method) {
      return { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request' } };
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
        if (!params || typeof params !== 'object' || Array.isArray(params) || typeof params.name !== 'string' || !params.name) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: tools/call requires object params with string name' } };
        }
        const toolArgs = params.arguments === undefined ? {} : params.arguments;
        if (!toolArgs || typeof toolArgs !== 'object' || Array.isArray(toolArgs)) {
          return { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: arguments must be a JSON object' } };
        }
        const result = await callTool(params.name, toolArgs, params._meta || {});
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
        error: { code: Number(err?.code) || -32603, message: scrubErrorMessage(err?.message || err) },
      };
    }
  }

  return {
    handleMessage,
    listTools: () => activeTools,
    listResources: () => RESOURCES,
    close: () => {
      hubQuery.close?.();
      return bridge.close();
    },
  };
}

const MAX_STDIO_FRAME_BYTES = 1024 * 1024;

export async function runStdioMcpServer({
  enableSandbox = false,
  allowLinkRelay = false,
  profileDir = resolveResearchProfileDir(),
  input = process.stdin,
  output = process.stdout,
  maxFrameBytes = MAX_STDIO_FRAME_BYTES,
} = {}) {
  const write = obj => {
    if (!obj) return;
    output.write(JSON.stringify(obj) + '\n');
  };
  const server = createCenterMcpServer({
    enableSandbox,
    allowLinkRelay,
    profileDir,
    onNotification: write,
  });
  const limit = Number.isFinite(maxFrameBytes) && maxFrameBytes > 0 ? Math.floor(maxFrameBytes) : MAX_STDIO_FRAME_BYTES;
  let chunks = [];
  let bufferedBytes = 0;
  let discarding = false;

  const processLine = async buf => {
    const line = buf.toString('utf8').trim();
    if (!line) return;
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch {
      write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
      return;
    }
    const response = await server.handleMessage(parsed);
    if (response) write(response);
  };

  try {
    for await (const rawChunk of input) {
      const chunk = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(String(rawChunk), 'utf8');
      let start = 0;
      while (start < chunk.length) {
        const nl = chunk.indexOf(0x0a, start);
        if (nl === -1) {
          if (!discarding) {
            const slice = chunk.subarray(start);
            if (bufferedBytes + slice.length > limit) {
              chunks = [];
              bufferedBytes = 0;
              discarding = true;
              write({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Frame exceeds maximum allowed size' } });
            } else {
              chunks.push(Buffer.from(slice));
              bufferedBytes += slice.length;
            }
          }
          break;
        }
        const slice = chunk.subarray(start, nl);
        start = nl + 1;
        if (discarding) {
          discarding = false;
          continue;
        }
        if (bufferedBytes + slice.length > limit) {
          chunks = [];
          bufferedBytes = 0;
          write({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Frame exceeds maximum allowed size' } });
          continue;
        }
        if (slice.length > 0) chunks.push(Buffer.from(slice));
        const full = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
        chunks = [];
        bufferedBytes = 0;
        await processLine(full);
      }
    }
    if (!discarding && bufferedBytes > 0) {
      const full = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
      chunks = [];
      bufferedBytes = 0;
      await processLine(full);
    }
  } finally {
    await server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const enableSandbox = process.argv.includes('--enable-sandbox');
  runStdioMcpServer({ enableSandbox }).catch(err => {
    process.stderr.write(String(err?.stack || err) + '\n');
    process.exitCode = 1;
  });
}
