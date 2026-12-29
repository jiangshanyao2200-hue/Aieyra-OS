// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: center, program
// Regions: createCenterBridge
// Rules: Runs inside Electron main process via communityBridge (_center / _center_lab). Enforces strict Nova read-only vs Vex isolated-sandbox fences, never touches daily profile writes.
// </AI-CHAIN>

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { pathToFileURL } = require('node:url');

const execFileAsync = promisify(execFile);

const NOVA_HOST_TOOLS = new Set([
  'center_doctor',
  'center_observe_live',
  'center_map_query',
  'center_board_view',
  'center_knowledge',
  'center_plan_verify',
  'center_link_report',
]);

const VEX_HOST_TOOLS = new Set([
  'sandbox_lifecycle',
  'sandbox_interact',
  'center_run_verify',
  'wire_gateway_audit',
  'center_diff_evidence',
  'knowledge_propose',
]);

function actionableError(code, error, nextAction, validValues) {
  return {
    ok: false,
    tool_ok: false,
    code,
    error,
    ...(nextAction ? { next_action: nextAction } : {}),
    ...(Array.isArray(validValues) ? { valid_values: validValues } : {}),
  };
}

function createCenterBridge({
  programEvidence,
  root,
  config,
  initial,
  edition,
  journal,
  hubQuery,
  uiObserve,
  programView,
  coreCall,
  sendBoardHint,
  authorizeSession,
  readActiveScopes,
}) {
  const repoRoot = path.resolve(root, '../..');
  const sandboxes = new Map();
  const launchingSandboxes = new Set();
  const kbLocks = new Map();
  let sandboxSeq = 0;
  let captureSeq = 0;
  let closed = false;
  let startingSandboxes = 0;

  const ALLOWED_VERIFY_STAGES = new Set(['unit', 'syntax', 'replay']);
  const WIN_RESERVED_SEGMENT = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i;
  const LOOPBACK_ORIGIN = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):\d{1,5}$/i;
  const KB_MAX_BYTES = 256 * 1024;
  const SAFE_SUBPROCESS_ENV_KEYS = new Set([
    'SYSTEMROOT', 'COMSPEC', 'WINDIR', 'PATH', 'PATHEXT', 'TEMP', 'TMP',
    'LOCALAPPDATA', 'APPDATA', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'HOME',
    'OS', 'PROCESSOR_ARCHITECTURE', 'NUMBER_OF_PROCESSORS',
    'PROGRAMFILES', 'PROGRAMFILES(X86)', 'COMMONPROGRAMFILES', 'SYSTEMDRIVE',
    'LANG', 'LC_ALL', 'TZ', 'SSL_CERT_FILE', 'SSL_CERT_DIR',
    'AIEYRA_ROOT', 'AIEYRA_APP_ROOT', 'AIEYRA_EDITION',
  ]);
  const SANDBOX_ALLOWED_RPC_ACTIONS = new Set([
    'health', 'status', 'info',
    'workspace.status', 'workspace.context', 'workspace.packages',
    'conversation.list', 'conversation.history', 'conversation.read',
    'settings',
  ]);
  const SANDBOX_SETTINGS_READONLY_SUBACTIONS = new Set([
    '', 'read', 'status', 'pool', 'os_appearance_read', 'summary', 'view',
  ]);

  function safeSubprocessEnv(extra = {}) {
    const out = {};
    for (const [k, v] of Object.entries(process.env)) {
      if (typeof v !== 'string') continue;
      if (SAFE_SUBPROCESS_ENV_KEYS.has(k.toUpperCase())) out[k] = v;
    }
    for (const [k, v] of Object.entries(extra)) {
      if (typeof v === 'string') out[k] = v;
    }
    return out;
  }

  async function readBoundedResponseJson(response, maxBytes = 512 * 1024) {
    if (!response?.body?.getReader) {
      const text = await response.text();
      if (Buffer.byteLength(text, 'utf8') > maxBytes) throw Error('响应体超过大小上限');
      return JSON.parse(text);
    }
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          throw Error('响应体超过大小上限');
        }
        chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
      }
    } finally {
      reader.releaseLock();
    }
    return JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
  }

  function readBoundedDoc(file, maxBytes = KB_MAX_BYTES) {
    const pre = fs.lstatSync(file, { bigint: true });
    if (pre.isSymbolicLink() || !pre.isFile() || pre.nlink > 1n || pre.size > BigInt(maxBytes)) {
      throw Error('目标知识库文档异常或超过大小上限');
    }
    const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
    try {
      const fst = fs.fstatSync(fd, { bigint: true });
      if (!fst.isFile() || fst.nlink > 1n || fst.size > BigInt(maxBytes) || (pre.ino && fst.ino && (fst.dev !== pre.dev || fst.ino !== pre.ino))) {
        throw Error('目标知识库文档异常或超过大小上限');
      }
      const expected = Number(fst.size);
      const buf = Buffer.allocUnsafe(Math.min(maxBytes, expected) + 1);
      let total = 0;
      for (;;) {
        const n = fs.readSync(fd, buf, total, buf.length - total, null);
        if (n <= 0) break;
        total += n;
        if (total > maxBytes) throw Error('目标知识库文档超过大小上限');
      }
      return buf.subarray(0, total).toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
  }

  function withKbLock(key, fn) {
    const prev = kbLocks.get(key) || Promise.resolve();
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    const tail = prev.then(() => gate, () => gate);
    kbLocks.set(key, tail);
    return prev.then(() => Promise.resolve().then(fn), () => Promise.resolve().then(fn)).finally(() => {
      release();
      if (kbLocks.get(key) === tail) kbLocks.delete(key);
    });
  }

  const importEsm = rel => import(pathToFileURL(path.join(repoRoot, rel)).href);
  const profileDir = () => require('../src/paths.cjs').dataDir(config);

  async function computeBuildGap() {
    try {
      const { diskBuild, sameBuild } = await importEsm('中枢/AIDEBUG/launch-status.mjs');
      const exe = initial?.executable || path.join(repoRoot, 'Aieyra OS.exe');
      const disk = diskBuild(exe);
      const onlineId = initial?.build?.build_id || '';
      const diskId = disk?.build?.build_id || '';
      const aligned = Boolean(onlineId && diskId && sameBuild(initial?.build, disk?.build));
      return {
        online_build: onlineId ? onlineId.slice(0, 12) : 'unknown',
        disk_build: diskId ? diskId.slice(0, 12) : 'unknown',
        aligned,
        degraded_capabilities: aligned ? [] : ['restart_recommended_for_latest_disk_build'],
      };
    } catch {
      return {
        online_build: (initial?.build?.build_id || 'unknown').slice(0, 12),
        disk_build: 'unknown',
        aligned: true,
        degraded_capabilities: [],
      };
    }
  }

  async function queryKnowledge(args = {}) {
    const action = String(args.action || 'consensus');
    const query = String(args.query || '').trim().toLowerCase();
    const kbDir = path.join(repoRoot, '中枢/AIDEBUG/知识库');
    if (action === 'library') {
      const regFile = path.join(kbDir, '素材库/registry.json');
      const reg = JSON.parse(readBoundedDoc(regFile, 2 * 1024 * 1024));
      const cat = String(args.category || '').trim().toLowerCase();
      const matched = (reg.components || []).filter(c => {
        if (cat && String(c.category || '').toLowerCase() !== cat) return false;
        if (!query) return true;
        return [c.id, c.name, c.category, c.source, c.reuse_rule, ...(c.exports || [])]
          .some(s => String(s || '').toLowerCase().includes(query));
      });
      return {
        schema: 'aieyra.center.knowledge/1',
        tool_ok: true,
        action: 'library',
        total: (reg.components || []).length,
        matched: matched.length,
        items: matched.slice(0, 12).map(c => ({
          id: c.id, name: c.name, category: c.category, source: c.source,
          exports: (c.exports || []).slice(0, 6),
          reuse_rule: String(c.reuse_rule || '').slice(0, 180),
        })),
      };
    }
    const docs = [];
    const walk = dir => {
      let dirSt;
      try { dirSt = fs.lstatSync(dir); } catch { return; }
      if (!dirSt.isDirectory() || dirSt.isSymbolicLink()) return;
      for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        if (e.isSymbolicLink()) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.isFile() && e.name.endsWith('.md')) {
          docs.push({ rel: path.relative(repoRoot, full).replaceAll('\\', '/'), full });
        }
      }
    };
    walk(kbDir);
    if (action === 'module_doc') {
      const hit = docs.find(d => query && d.rel.toLowerCase().includes(query));
      if (!hit) {
        return actionableError('DOC_NOT_FOUND', `未找到匹配「${args.query || ''}」的知识文档`, '请先用 center_knowledge(action="consensus") 检索文档列表');
      }
      const raw = readBoundedDoc(hit.full);
      const revision = crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
      return {
        schema: 'aieyra.center.knowledge/1',
        tool_ok: true,
        action: 'module_doc',
        path: hit.rel,
        revision,
        excerpt: raw.slice(0, 2800),
        truncated: raw.length > 2800,
      };
    }
    const { queryConsensus } = await importEsm('中枢/AIDEBUG/knowledge-links.mjs');
    const indexed = new Map(docs.map(d => [d.rel, d.full]));
    const result = queryConsensus([...indexed.keys()], file => {
      try { return readBoundedDoc(indexed.get(file)); } catch { return ''; }
    }, query);
    const matches = result.matches.slice(0, 8).map(hit => hit.excerpt.length <= 600 ? hit :
      { ...hit, excerpt: hit.excerpt.slice(0, 600), truncated: true });
    return {
      schema: 'aieyra.center.knowledge/1',
      tool_ok: true,
      action: 'consensus',
      ...result,
      matched: result.matches.length,
      matches,
    };
  }

  async function handleNovaTool(tool, args = {}) {
    if (tool === 'center_doctor') {
      const view = args.view || 'summary';
      const recentDays = Number(args.recent_days || 7);
      const [{ diagnoseRuntimeHealth, formatDoctorView }, { buildGraph }, { readSystemErrorPage }, buildGap] = await Promise.all([
        importEsm('中枢/AIDEBUG/runtime-health.mjs'),
        importEsm('中枢/AIDEBUG/hub.mjs'),
        importEsm('中枢/AIDEBUG/system-error-records.mjs'),
        computeBuildGap(),
      ]);
      const consoleErrors = journal?.readAll ? journal.readAll(30) : [];
      const { records: coreErrors, counts: coreErrorPage } = await readSystemErrorPage(coreCall);
      const full = diagnoseRuntimeHealth({ profileDir: profileDir(), graph: buildGraph(), consoleErrors, coreErrors, coreErrorPage, recentDays });
      const data = formatDoctorView(full, { view, buildGap });
      if (data.board_hint && data.board_hint.node_ids?.length) {
        sendBoardHint?.({ ...data.board_hint, origin: 'tool_receipt' });
      }
      return { ok: true, data };
    }

    if (tool === 'center_observe_live') {
      const aspect = String(args.aspect || 'overview');
      const limit = Math.max(1, Math.min(50, Number(args.limit || 20)));
      const buildGap = await computeBuildGap();
      if (aspect === 'errors') {
        let errors = [];
        let degradedReason = '';
        let stats = null;
        const requestedSurface = String(args.surface || 'all');
        if (journal?.readAll) {
          try {
            // The journal stores at most 100 entries and accepts only a limit.
            // Filter by the recorded page before newer, unrelated errors can
            // displace a matching entry. A shared WebContents ID is ambiguous.
            if (requestedSurface === 'all') {
              errors = journal.readAll(limit);
              stats = journal.stats?.() || null;
            } else {
              const recorded = journal.readAll(100);
              errors = recorded.filter(row => row.page === requestedSurface).slice(-limit);
              // The home label belongs to the host, even when the docked hub
              // was active. Today's DOM cannot tell us which view logged it.
              if (recorded.some(row => row.page === 'home')) degradedReason = 'shared_host';
            }
          } catch {
            degradedReason = 'journal_unavailable';
          }
        } else {
          degradedReason = 'journal_unavailable';
        }
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.observe/1',
            tool_ok: true,
            aspect,
            surface: requestedSurface,
            degraded_fallback: Boolean(degradedReason),
            ...(degradedReason && {
              degraded_reason: degradedReason,
              next_action: degradedReason === 'shared_host'
                ? '首页和内嵌中枢共用宿主，home 记录无法确定事发视图。请查 errors 的 surface=all，不能据空列表判断无异常。'
                : '错误记录暂不可读，请查看 windows 并稍后重试。',
            }),
            build_gap: buildGap,
            stats,
            errors,
          },
        };
      }
      if (aspect === 'modules') {
        const snapshot = typeof programView === 'function' ? await Promise.resolve(programView()).catch(() => null) : null;
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.observe/1',
            tool_ok: true,
            aspect,
            build_gap: buildGap,
            degraded_fallback: !snapshot,
            ...(snapshot ? { modules: snapshot } : { degraded_reason: 'modules_unavailable' }),
          },
        };
      }
      if (aspect === 'windows') {
        const obs = uiObserve ? await uiObserve() : { surfaces: [] };
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.observe/1',
            tool_ok: true,
            aspect,
            build_gap: buildGap,
            surfaces: (obs?.surfaces || []).slice(0, 16),
          },
        };
      }
      if (aspect === 'usage') {
        // Sources are independent. A transport error must neither masquerade
        // as usage nor leak a raw error or erase the other two observations.
        let usage = null;
        try {
          const page = await coreCall?.('workspace.turn_usage', { limit });
          if (page?.ok !== false && Array.isArray(page?.turns)) usage = page;
        } catch {
          usage = null;
        }
        let telemetry = null;
        if (config) {
          try {
            const prof = profileDir();
            if (prof) {
              const mod = await importEsm('中枢/AIDEBUG/runtime-telemetry.mjs')
                .catch(() => import(pathToFileURL(path.resolve(__dirname, '../../../../../中枢/AIDEBUG/runtime-telemetry.mjs')).href));
              telemetry = mod.readCenterTelemetry(prof, { force: true });
            }
          } catch {
            telemetry = null;
          }
        }
        let operations = null;
        try {
          operations = programEvidence?.snapshot(limit);
        } catch {
          operations = null;
        }
        const missing = [];
        if (!usage) missing.push('usage');
        if (!telemetry) missing.push('telemetry');
        if (!operations) missing.push('program_operations');
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.observe/1',
            tool_ok: true,
            aspect,
            build_gap: buildGap,
            degraded_fallback: missing.length > 0,
            unavailable_sources: missing,
            ...(operations ? {program_operations:operations} : {}),
            usage,
            telemetry,
          },
        };
      }
      if (aspect === 'dom') {
        const obs = uiObserve ? await uiObserve() : { surfaces: [] };
        const surface = args.surface || 'all';
        // Home and the docked hub share a document. Its active view identifies
        // which layout was actually measured.
        const rows = (obs?.surfaces || []).filter(row => surface === 'all' ||
          (row.visible !== false && !row.loading && !row.crashed && !row.unavailable &&
            ((surface === 'home' && row.view === 'home') ||
             (surface === 'hub' && ['hub-view', 'hub'].includes(row.view)))));
        const unavailable = surface !== 'all' && !rows.length;
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.observe/1',
            tool_ok: true,
            aspect,
            surface,
            build_gap: buildGap,
            degraded_fallback: unavailable,
            ...(unavailable && {
              degraded_reason: 'surface_unavailable',
              next_action: '目标视图暂不可测，请查 windows 的可见、加载和崩溃状态，待目标页面可见后重试。',
            }),
            surfaces: rows.map(s => ({ id: s.id, page: s.page, visible: s.visible, view: s.view, overflow: s.overflow,
              crashed: s.crashed, loading: s.loading, unavailable: s.unavailable })),
          },
        };
      }
      // overview
      const obs = uiObserve ? await uiObserve() : { surfaces: [] };
      return {
        ok: true,
        data: {
          schema: 'aieyra.center.observe/1',
          tool_ok: true,
          aspect: 'overview',
          build_gap: buildGap,
          error_stats: journal?.stats ? journal.stats() : null,
          visible_surfaces: (obs?.surfaces || []).filter(s => s.visible).map(s => ({ id: s.id, page: s.page, view: s.view })),
        },
      };
    }

    if (tool === 'center_map_query') {
      const action = String(args.action || '');
      const req = {
        action,
        query: args.query,
        registered: action === 'find',
        nodeId: args.node_id,
        targets: args.targets,
        path: args.path,
        line: args.line,
        view: args.view,
        windowHours: args.window_hours ?? args.windowHours,
        maxRows: args.max_rows ?? args.maxRows,
        limit: args.limit,
      };
      let res;
      try {
        res = await hubQuery(req);
      } catch (error) {
        return actionableError('CENTER_QUERY_FAILED', error?.message || '中枢查询失败',
          '请核对节点或关键字。若已有查询运行，请等待它完成后再试。');
      }
      const payload = res?.data ?? res;
      const failed = [res, payload].find(r => r?.ok === false || r?.tool_ok === false);
      if (!payload || failed) {
        return actionableError(failed?.code || 'CENTER_QUERY_FAILED', failed?.error || '中枢没有返回可用的查询结果',
          failed?.next_action || '请缩小范围，通过 find 重新确认节点。');
      }
      // Rank direct node matches before broad module/file matches. Keep the
      // first page concise and use exactly that order for navigation.
      let compact = payload;
      if (Array.isArray(payload)) {
        compact = payload;
        if (action === 'find') {
          const query = String(args.query || '').trim().toLowerCase();
          const score = n => {
            const id = String(n.id || '').toLowerCase(), label = String(n.label || '').toLowerCase();
            if (id === query || label === query) return 0;
            return label.includes(query) ? 1 : id.includes(query) ? 2 : 3;
          };
          compact = payload.slice().sort((a, b) => score(a) - score(b)).slice(0, 20)
            .map(({ id, label, zone, module, moduleTitle, target, source }) =>
              ({ id, label, zone, module, moduleTitle, target, source: source && { file: source.file, line: source.line } }));
        } else compact = payload.slice(0, 20);
      }
      let boardHint = null;
      if (action === 'find' && Array.isArray(payload) && payload.length) {
        boardHint = {
          schema: 'aieyra.hub.board-hint/1',
          origin: 'tool_receipt',
          action: 'focus',
          node_ids: compact.slice(0, 6).map(n => n.id),
          edges: [],
          severity: 'info',
          auto_focus: true,
          respect_user_camera_ms: 3000,
          pulse_duration_ms: 2000,
        };
      } else if ((action === 'trace' || action === 'impact' || action === 'module') && args.node_id) {
        boardHint = {
          schema: 'aieyra.hub.board-hint/1',
          origin: 'tool_receipt',
          action: action === 'module' ? 'open_node' : 'trace',
          node_ids: [args.node_id],
          edges: Array.isArray(payload?.edges) ? payload.edges.slice(0, 12).map(e => ({ from: e.from, to: e.to, kind: 'signal' })) : [],
          severity: 'info',
          auto_focus: true,
          respect_user_camera_ms: 3000,
          pulse_duration_ms: 2000,
        };
      } else if (action === 'heal_plan' && req.view !== 'summary' && Array.isArray(payload?.items) && payload.items.length) {
        const hi = [...new Set(payload.items
          .filter(i => i?.nodeId && i.nodeId !== 'hub.audit' && (i.priority === 'P0' || i.priority === 'P1'))
          .map(i => i.nodeId))].slice(0, 6);
        if (hi.length) {
          boardHint = {
            schema: 'aieyra.hub.board-hint/1',
            origin: 'tool_receipt',
            action: 'highlight_alerts',
            node_ids: hi,
            edges: [],
            severity: payload.counts?.p0 > 0 ? 'critical' : 'warning',
            auto_focus: true,
            respect_user_camera_ms: 3000,
            pulse_duration_ms: 2000,
          };
        }
      }
      if (boardHint) sendBoardHint?.(boardHint);
      return {
        ok: true,
        data: {
          schema: 'aieyra.center.map-query/1',
          tool_ok: true,
          action,
          result: compact,
          ...(action === 'find' ? { basis: res.basis || 'live-graph' } : {}),
          ...(Array.isArray(payload) ? { total: payload.length, truncated: payload.length > compact.length } : {}),
          ...(boardHint ? { board_hint: boardHint } : {}),
        },
      };
    }

    if (tool === 'center_board_view') {
      const action = String(args.action || '').trim();
      const actions = ['focus', 'open_node', 'trace', 'pulse', 'highlight_alerts', 'reset'];
      if (!actions.includes(action)) return actionableError('INVALID_ACTION', '请选择二维地图操作', '使用列出的动作', actions);
      const ids = Array.isArray(args.node_ids)
        ? [...new Set(args.node_ids.filter(id => typeof id === 'string').map(id => id.trim()).filter(Boolean))] : [];
      if (action !== 'reset' && (!ids.length || ids.length > 6)) {
        return actionableError('INVALID_NODE_IDS', '请提供 1 到 6 个有效节点', '使用 center_map_query 的 find 结果里的 id');
      }
      const hint = {
        schema: 'aieyra.hub.board-hint/1',
        origin: 'tool_receipt',
        action,
        node_ids: action === 'reset' ? [] : ids,
        edges: [],
        severity: String(args.severity || 'info'),
        auto_focus: args.auto_focus !== false,
        respect_user_camera_ms: 3000,
        pulse_duration_ms: 2000,
      };
      const delivered = Boolean(await sendBoardHint?.(hint));
      return {
        ok: true,
        data: {
          schema: 'aieyra.center.board-view/1',
          tool_ok: true,
          delivered,
          ...(delivered ? {} : { next_action: '尚未送达，请先打开中枢地图。' }),
          board_hint: hint,
        },
      };
    }

    if (tool === 'center_knowledge') {
      const res = await queryKnowledge(args);
      return res.tool_ok === false ? res : { ok: true, data: res };
    }

    if (tool === 'center_plan_verify') {
      const res = await hubQuery({ action: 'plan_verify', targets: Array.isArray(args.targets) ? args.targets : [] });
      return {
        ok: true,
        data: {
          schema: 'aieyra.center.plan-verify/1',
          tool_ok: true,
          plan: res?.data ?? res,
        },
      };
    }

    if (tool === 'center_link_report') {
      const action = String(args.action || 'sync');
      const { readLinkSummary } = await importEsm('中枢/AIDEBUG/link-status.mjs');
      const summary = await readLinkSummary(profileDir());
      if (action === 'sync' || action === 'status') {
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.link/1',
            tool_ok: true,
            action,
            summary,
          },
        };
      }
      const toSeat = String(args.to_seat ?? args.target_seat ?? '').trim();
      const brief = String(args.brief ?? args.title ?? '').trim();
      const detail = String(args.detail ?? args.evidence_summary ?? '').trim();
      const evidenceNodes = Array.isArray(args.evidence_nodes)
        ? args.evidence_nodes
        : (Array.isArray(args.node_ids) ? args.node_ids : []);
      if (action === 'draft_issue') {
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.link/1',
            tool_ok: true,
            action: 'draft_issue',
            requires_confirmation: true,
            draft: {
              to_seat: toSeat || 'Aieyra OS开发',
              brief: brief.slice(0, 120),
              detail: detail.slice(0, 2000),
              evidence_nodes: evidenceNodes.slice(0, 8),
            },
            active_build_queue: summary?.queue?.state || 'unknown',
          },
        };
      }
      if (action === 'relay') {
        if (args.confirmed !== true) {
          return actionableError('CONFIRMATION_REQUIRED', '发送跨工位 relay 需用户确认后传 confirmed=true', '请先用 draft_issue 展示给用户确认');
        }
        const requestId = String(args.request_id || `center-relay-${crypto.randomBytes(6).toString('hex')}`).trim();
        const textVal = (detail || brief).slice(0, 4000);
        if (!toSeat || !brief || toSeat.startsWith('-') || brief.startsWith('-') || requestId.startsWith('-') ||
            [toSeat, brief, textVal, requestId].some(v => v.includes('\0'))) {
          return actionableError('INVALID_RELAY_PARAMS', 'relay 需要有效的非空 target_seat/to_seat、title/brief 且不可为命令行选项或包含空字符', '请提供明确的接收工位与简述');
        }
        const linkDir = path.join(repoRoot, '核心/OS/Program/official/link');
        const py = path.join(linkDir, 'product/runtime/python/python.exe');
        const script = path.join(linkDir, 'product/office/scripts/link-office.py');
        const officeProfile = path.join(profileDir(), 'Programs', 'Link Office');
        const env = safeSubprocessEnv({
          AIEYRA_RESEARCH_LINK_PROJECT: repoRoot,
          AIEYRA_RESEARCH_LINK_PORT: '17936',
          AIEYRA_RESEARCH_LINK_PROFILE: officeProfile,
        });
        // Use inline --flag=value syntax so values starting with '-' (e.g. markdown bullets in detail)
        // can never be parsed as Python argparse CLI options.
        const { stdout } = await execFileAsync(py, [
          '-B', '-X', 'utf8', script, 'relay',
          '--host=generic', '--project=os',
          `--to=${toSeat}`,
          `--brief=${brief.slice(0, 120)}`,
          `--text=${textVal}`,
          `--request-id=${requestId}`,
        ], { cwd: linkDir, env, windowsHide: true, timeout: 15000, encoding: 'utf8' });
        let parsed = null;
        try { parsed = JSON.parse(stdout.trim()); } catch { parsed = { raw: stdout.trim().slice(0, 300) }; }
        return { ok: true, data: { schema: 'aieyra.center.link/1', tool_ok: true, action: 'relay', receipt: parsed } };
      }
      return actionableError('INVALID_ACTION', `未知 Link 报告动作：${action}`, '可选 status | sync | draft_issue | relay');
    }

    return actionableError('UNKNOWN_CENTER_TOOL', `未支持的中枢工具：${tool}`);
  }

  async function handleVexTool(tool, args = {}) {
    if (tool === 'sandbox_lifecycle') {
      const action = String(args.action || '');
      if (action === 'start') {
        if (closed) {
          return actionableError('BRIDGE_CLOSED', '中枢桥接已关闭，不再启动新沙箱');
        }
        if (sandboxes.size + startingSandboxes >= 2) {
          return actionableError('SANDBOX_LIMIT', '最多同时保持 2 个隔离沙箱实例', '请先调用 sandbox_lifecycle(action="stop", sandbox_id=...) 回收闲置沙箱');
        }
        const cloneSanitized = Boolean(args.clone_sanitized_profile ?? args.clone_sanitized_config);
        const gatewayMode = typeof args.mode === 'string' && args.mode.trim() ? args.mode.trim() : 'auto';
        startingSandboxes++;
        let sb;
        const launchPromise = (async () => {
          const { launchIsolatedShell } = await importEsm('中枢/Agent/sandbox-runner.mjs');
          return launchIsolatedShell({
            activateProtocol: String(args.protocol || 'responses'),
            realisticModels: args.realistic_models !== false,
            stream: true,
            visible: false,
            gatewayOptions: { mode: gatewayMode },
            cloneSanitizedFrom: cloneSanitized ? config : null,
          });
        })();
        launchingSandboxes.add(launchPromise);
        try {
          sb = await launchPromise;
        } finally {
          launchingSandboxes.delete(launchPromise);
          startingSandboxes--;
        }
        if (closed) {
          await sb.close().catch(() => {});
          return actionableError('BRIDGE_CLOSED', '中枢桥接已关闭，在途沙箱已立即回收');
        }
        const id = `sb-${++sandboxSeq}-${Date.now().toString(36)}`;
        sandboxes.set(id, { id, sb, startedAt: new Date().toISOString(), clonedSanitized: cloneSanitized });
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.sandbox/1',
            tool_ok: true,
            action: 'start',
            sandbox_id: id,
            isolated_sandbox: true,
            pid: sb.pid,
            cloned_sanitized_config: cloneSanitized,
            sanitizer_stats: sb.sanitizerStats || null,
            desktop_online: Boolean(sb.desktop?.online),
            gateway_port: sb.gatewayState?.port || null,
          },
        };
      }
      const entry = sandboxes.get(String(args.sandbox_id || ''));
      if (!entry) {
        return actionableError('SANDBOX_NOT_FOUND', `未找到隔离沙箱：${args.sandbox_id || ''}`, '请先调用 sandbox_lifecycle(action="start") 启动新沙箱', [...sandboxes.keys()]);
      }
      if (action === 'status') {
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.sandbox/1',
            tool_ok: true,
            action: 'status',
            sandbox_id: entry.id,
            isolated_sandbox: true,
            pid: entry.sb.pid,
            started_at: entry.startedAt,
            desktop_online: Boolean(entry.sb.desktop?.online),
            gateway_port: entry.sb.gatewayState?.port || null,
          },
        };
      }
      if (action === 'switch_protocol') {
        if (typeof entry.sb.switchProtocol !== 'function') {
          return actionableError('SANDBOX_UNSUPPORTED', '当前隔离沙箱未提供协议切换能力');
        }
        const switched = await entry.sb.switchProtocol(String(args.protocol || 'responses'), args.model);
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.sandbox/1',
            tool_ok: true,
            action: 'switch_protocol',
            sandbox_id: entry.id,
            isolated_sandbox: true,
            protocol: switched?.profile?.protocol || String(args.protocol || 'responses'),
            profile_id: switched?.profile?.id || null,
          },
        };
      }
      if (action === 'stop') {
        sandboxes.delete(entry.id);
        await entry.sb.close().catch(() => {});
        return {
          ok: true,
          data: { schema: 'aieyra.center.sandbox/1', tool_ok: true, action: 'stop', sandbox_id: entry.id, stopped: true },
        };
      }
      return actionableError('INVALID_ACTION', `未知隔离沙箱生命周期动作：${action}`, '可选 start | status | switch_protocol | stop');
    }

    if (tool === 'sandbox_interact') {
      const entry = sandboxes.get(String(args.sandbox_id || ''));
      const action = String(args.action || '');
      const params = (args.params && typeof args.params === 'object') ? args.params : {};
      if (!entry) {
        return actionableError('SANDBOX_OFFLINE', '目标隔离沙箱不存在（严禁回退到日常资料）', '请先调用 sandbox_lifecycle(action="start") 启动隔离沙箱');
      }
      if (action === 'rpc') {
        const rpcAction = String(args.rpc_action || '').trim();
        if (!rpcAction) {
          return actionableError('INVALID_ACTION', 'sandbox_interact(action="rpc") 需要提供 rpc_action');
        }
        if (!SANDBOX_ALLOWED_RPC_ACTIONS.has(rpcAction)) {
          return actionableError('SANDBOX_RPC_BLOCKED', `隔离沙箱 RPC 不允许调用动作：${rpcAction}`, '仅允许只读诊断类 Core RPC');
        }
        if (rpcAction === 'settings' && !SANDBOX_SETTINGS_READONLY_SUBACTIONS.has(String(params.action || '').trim())) {
          return actionableError('SANDBOX_RPC_BLOCKED', `隔离沙箱 RPC 不允许修改设置动作：${String(params.action || '')}`, '仅允许只读 settings 查询');
        }
        if (!entry.sb.core?.call) {
          return actionableError('SANDBOX_OFFLINE', '目标隔离沙箱 Core RPC 未在线');
        }
        const result = await entry.sb.core.call(rpcAction, params, { allowWrite: false });
        return { ok: true, data: { schema: 'aieyra.center.sandbox-interact/1', tool_ok: true, isolated_sandbox: true, sandbox_id: entry.id, action, rpc_action: rpcAction, result } };
      }
      if (!entry.sb.desktop?.online) {
        return actionableError('SANDBOX_OFFLINE', '目标隔离沙箱不存在或 Desktop 未在线（严禁回退到日常资料）', '请先调用 sandbox_lifecycle(action="start") 确认 desktop_online=true');
      }
      const desk = entry.sb.desktop;
      let result;
      if (action === 'ui_act') result = await desk.uiAct(params);
      else if (action === 'module_action') result = await desk.moduleAction({ module: args.module || params.module || 'hub', ...params });
      else if (action === 'console_errors') result = await desk.uiAct({ action: 'console_errors', surface: params.surface || 'all' });
      else if (action === 'state') result = await desk.state();
      else if (action === 'capture') {
        const cap = await desk.programCapture(args.module || 'hub');
        const { png, ...meta } = cap || {};
        const bytes = typeof png === 'string' ? Buffer.from(png, 'base64') : null;
        if (!bytes?.length) {
          return actionableError('SANDBOX_CAPTURE_EMPTY', '隔离沙箱未返回可保存的截图', '请确认沙箱中的目标程序已显示并重试截图');
        }
        const profStat = fs.lstatSync(entry.sb.profileDir);
        if (profStat.isSymbolicLink() || !profStat.isDirectory()) {
          return actionableError('SANDBOX_CAPTURE_INVALID_DIR', '隔离沙箱截图目录异常');
        }
        let outFile = '';
        for (let attempt = 0; attempt < 5; attempt++) {
          const candidate = path.join(entry.sb.profileDir, `capture-${Date.now()}${String(++captureSeq).padStart(4, '0')}.png`);
          try {
            const fd = fs.openSync(candidate, 'wx', 0o600);
            try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
            outFile = candidate;
            break;
          } catch (err) {
            if (err?.code !== 'EEXIST' || attempt === 4) throw err;
          }
        }
        result = { ...meta, saved_path: outFile, bytes: bytes.length };
      } else {
        return actionableError('INVALID_ACTION', `未知隔离交互动作：${action}`);
      }
      return { ok: true, data: { schema: 'aieyra.center.sandbox-interact/1', tool_ok: true, isolated_sandbox: true, sandbox_id: entry.id, action, result } };
    }

    if (tool === 'wire_gateway_audit') {
      const entry = sandboxes.get(String(args.sandbox_id || ''));
      const gwState = entry?.sb?.gatewayState;
      if (!gwState || (!gwState.stateFile && (!gwState.origin || !gwState.token))) {
        return actionableError('SANDBOX_GATEWAY_MISSING', '目标隔离沙箱未挂载本地协议网关', '请通过 sandbox_lifecycle(action="start") 启动隔离沙箱');
      }
      const { BrainGatewayClient } = await importEsm('中枢/Agent/brain-gateway.mjs');
      const client = gwState.stateFile
        ? BrainGatewayClient.fromStateFile(gwState.stateFile)
        : new BrainGatewayClient({ origin: gwState.origin, token: gwState.token });
      const action = String(args.action || 'audit');
      let result;
      if (action === 'audit') result = await client.audit();
      else if (action === 'turns') result = await client.turns({ limit: Math.min(50, Number(args.limit || 20)), raw: false });
      else if (action === 'set_mode') result = await client.setMode({ mode: String(args.mode || 'auto') });
      else if (action === 'inject_fault') {
        result = await client.setMode({
          mode: 'auto',
          script: [{ fault: { status: Number(args.status || 503), sse: Boolean(args.sse), delay_ms: Number(args.delay_ms || 0) } }],
          replace_script: true,
        });
      } else {
        return actionableError('INVALID_ACTION', `未知协议网关审计动作：${action}`, '可选 audit | turns | set_mode | inject_fault');
      }
      return { ok: true, data: { schema: 'aieyra.center.wire-audit/1', tool_ok: true, isolated_sandbox: true, sandbox_id: entry.id, action, result } };
    }

    if (tool === 'center_run_verify') {
      const stage = String(args.stage || 'unit').trim();
      if (!ALLOWED_VERIFY_STAGES.has(stage)) {
        return actionableError('INVALID_STAGE', `无效的验证阶段：${stage || '(空)'}`, '可选 unit | syntax | replay', [...ALLOWED_VERIFY_STAGES]);
      }
      const rawTargets = Array.isArray(args.targets) ? args.targets : [];
      if (rawTargets.length > 32) {
        return actionableError('INVALID_TARGETS', '单次验证目标数不可超过 32 个');
      }
      const targets = [];
      for (const item of rawTargets) {
        if (typeof item !== 'string') {
          return actionableError('INVALID_TARGETS', '验证目标路径必须为字符串');
        }
        const cleaned = item.replaceAll('\\', '/').replace(/^\.\//, '');
        if (!cleaned || /[\x00-\x1f\x7f]/.test(cleaned) || cleaned.startsWith('/') || /^[a-zA-Z]:/.test(cleaned) ||
            cleaned.split('/').some(seg => seg === '..' || seg === '')) {
          return actionableError('INVALID_TARGETS', `验证目标路径不合法：${cleaned.slice(0, 80)}`);
        }
        targets.push(cleaned);
      }
      const scene = String(args.scene || '');
      // Check active Link Office SCOPE claims to avoid overlapping another station's live edits.
      const detectScopeConflict = async () => {
        let claims = [];
        if (typeof readActiveScopes === 'function') {
          claims = await Promise.resolve(readActiveScopes()).catch(() => []);
        } else {
          try {
            const officeProc = require('../../../Program/official/link/product/desktop/office-process.cjs');
            const live = await officeProc.health(path.join(profileDir(), 'Programs', 'Link Office'));
            if (typeof live?.origin === 'string' && LOOPBACK_ORIGIN.test(live.origin)) {
              const r = await fetch(live.origin + '/api/station-board?project=os', { redirect: 'error', signal: AbortSignal.timeout(1200) });
              if (r.ok) {
                const board = await readBoundedResponseJson(r, 512 * 1024);
                claims = Array.isArray(board?.claims) ? board.claims : [];
              }
            }
          } catch {}
        }
        if (!Array.isArray(claims) || !claims.length) return [];
        const scenePrefixes = {
          center: ['中枢/AIDEBUG', '中枢/UI', '中枢/Agent'],
          workspace: ['核心/OS/Program/workspace', '核心/OS/Core/project_'],
          link: ['核心/OS/Program/official/link'],
          settings: ['核心/OS/Client/Desktop/ui/settings', '核心/OS/Core/settings'],
          eyra: ['核心/OS/Core', '核心/OS/Client/Desktop/ui/companion'],
        };
        const checkPaths = [
          ...targets.map(t => String(t || '').replaceAll('\\', '/').replace(/^\.\//, '')).filter(Boolean),
          ...(scene && scenePrefixes[scene] ? scenePrefixes[scene] : []),
        ];
        if (!checkPaths.length) return [];
        const hits = [];
        for (const claim of claims) {
          const claimPaths = Array.isArray(claim?.paths) ? claim.paths.map(p => String(p || '').replaceAll('\\', '/')) : [];
          const overlap = claimPaths.filter(cp => checkPaths.some(tp => tp === cp || tp.startsWith(cp + '/') || cp.startsWith(tp + '/')));
          if (overlap.length) {
            hits.push({ key: claim.key || '', owner: claim.name || claim.actor || 'unknown', paths: overlap.slice(0, 4) });
          }
        }
        return hits;
      };

      const scopeConflicts = await detectScopeConflict();
      if (scopeConflicts.length) {
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.verify/1',
            tool_ok: true,
            deferred: true,
            code: 'deferred_due_to_active_scope',
            reason: `目标范围正被其他 Link 工位占用（${scopeConflicts.map(c => `${c.key || c.owner}:${c.paths[0]}`).join('、')}），已自动退让避免冲突`,
            conflicting_scopes: scopeConflicts,
          },
        };
      }

      if (stage === 'replay') {
        if (!/^[a-z][a-z0-9-]{0,40}$/.test(scene)) {
          return actionableError('INVALID_SCENE', `无效的回放场景名：${scene || '(空)'}`, '请提供合法场景 ID，例如 center / settings / eyra');
        }
        const { readLinkSummary } = await importEsm('中枢/AIDEBUG/link-status.mjs');
        const link = await readLinkSummary(profileDir()).catch(() => null);
        if (link?.queue?.state && link.queue.state !== 'idle' && link.queue.state !== 'unavailable') {
          return {
            ok: true,
            data: {
              schema: 'aieyra.center.verify/1',
              tool_ok: true,
              deferred: true,
              code: 'deferred_due_to_active_scope',
              reason: `Link 构建回放队列正忙（${link.queue.state}），已避免冲突白跑回放`,
            },
          };
        }
        const { stdout, stderr } = await execFileAsync(process.execPath, [
          path.join(repoRoot, '中枢/AIDEBUG/hub.mjs'), 'replay', scene, '--isolated',
        ], {
          cwd: repoRoot,
          windowsHide: true,
          timeout: 300000,
          encoding: 'utf8',
          env: safeSubprocessEnv({ ELECTRON_RUN_AS_NODE: '1' }),
        });
        return {
          ok: true,
          data: {
            schema: 'aieyra.center.verify/1',
            tool_ok: true,
            isolated_sandbox: true,
            stage: 'replay',
            scene,
            output: (stdout + '\n' + stderr).trim().slice(-2400),
          },
        };
      }
      const { ecosystemVerifyAsync } = await importEsm('中枢/Agent/ecosystem.mjs');
      const res = await ecosystemVerifyAsync(targets, { run: true, stage });
      return {
        ok: true,
        data: {
          schema: 'aieyra.center.verify/1',
          tool_ok: true,
          stage,
          ok: res.ok,
          results: (res.results || []).map(r => ({ stage: r.stage, cwd: r.cwd, ok: r.ok, exitCode: r.exitCode, durationMs: r.durationMs, output: String(r.output || '').slice(-800) })),
          deferred_stages: res.deferredStages || [],
        },
      };
    }

    if (tool === 'center_diff_evidence') {
      const prof = profileDir();
      const siblingRuns = path.basename(prof).toLowerCase() === 'coredata'
        ? path.join(path.dirname(prof), 'AIDEBUG', 'runs')
        : null;
      const runsDir = siblingRuns && fs.existsSync(siblingRuns)
        ? siblingRuns
        : path.join(prof, 'AIDEBUG', 'runs');
      const buildDefectBundle = (current, baseline) => {
        const failedChecks = (current?.checks || []).filter(c => c.status && c.status !== 'pass' && c.status !== 'passed');
        const bundle = {
          schema: 'aieyra.center.defect-bundle/1',
          reproduced: failedChecks.length > 0 || Boolean(args.reproduced),
          root_cause: String(args.root_cause || failedChecks[0]?.detail || (current?.passed ? '未复现异常，所有检查通过' : '详见隔离回放收据')).slice(0, 320),
          affected_nodes: (Array.isArray(args.affected_nodes) ? args.affected_nodes : failedChecks.map(c => c.id)).slice(0, 8),
          source_locations: (Array.isArray(args.source_locations) ? args.source_locations : []).slice(0, 8),
          wire_divergence: args.wire_divergence || null,
          replay_receipt: current?.run ? `runs/${current.run}/observation.json` : null,
          screenshot_refs: (Array.isArray(args.screenshot_refs) ? args.screenshot_refs : []).slice(0, 6),
          recommended_owner_seat: String(args.recommended_owner_seat || 'Aieyra OS开发').slice(0, 64),
          suggested_verify_cmd: String(args.suggested_verify_cmd || (current?.scene ? `node ./中枢/AIDEBUG/hub.mjs replay ${current.scene} --isolated` : 'node ./中枢/Agent/cli.mjs eco verify --run')).slice(0, 180),
          baseline_run: baseline?.run || null,
        };
        if (Buffer.byteLength(JSON.stringify(bundle), 'utf8') > 3072) {
          bundle.root_cause = bundle.root_cause.slice(0, 160);
          bundle.affected_nodes = bundle.affected_nodes.slice(0, 4);
          bundle.source_locations = bundle.source_locations.slice(0, 4);
        }
        return bundle;
      };
      if (!fs.existsSync(runsDir)) {
        const defect_bundle = buildDefectBundle(null, null);
        return { ok: true, data: { schema: 'aieyra.center.diff-evidence/1', tool_ok: true, available: false, reason: '尚无历史隔离回放收据目录', defect_bundle } };
      }
      const dirs = fs.readdirSync(runsDir, { withFileTypes: true }).filter(e => e.isDirectory() && !e.isSymbolicLink()).map(e => e.name).sort();
      const pick = name => {
        const target = name === 'latest' ? dirs.at(-1) : name;
        if (!target || !dirs.includes(target)) return null;
        const folder = path.join(runsDir, target);
        const readJ = f => { try { return JSON.parse(readBoundedDoc(path.join(folder, f), 2 * 1024 * 1024)); } catch { return null; } };
        const id = readJ('identity.json');
        const obs = readJ('observation.json');
        const checks = (obs?.report?.replays || []).flatMap(r => r.checks || []).map(c => ({ id: c.id, status: c.status, detail: String(c.detail || '').slice(0, 120) }));
        return { run: target, scene: id?.scene || null, build_id: id?.build?.build_id?.slice(0, 12) || null, frozen: Boolean(id?.frozen), passed: Boolean(obs?.passed), checks };
      };
      const current = pick(String(args.current_run || 'latest'));
      const baseline = args.baseline_run ? pick(String(args.baseline_run)) : null;
      const defect_bundle = buildDefectBundle(current, baseline);
      return { ok: true, data: { schema: 'aieyra.center.diff-evidence/1', tool_ok: true, available: Boolean(current), current, baseline, defect_bundle } };
    }

    if (tool === 'knowledge_propose') {
      const rel = String(args.doc_path || '').replaceAll('\\', '/');
      if (!rel.startsWith('中枢/AIDEBUG/知识库/') || rel.includes('..') || /[\x00-\x1f\x7f]/.test(rel) || !/\.md$/i.test(rel)) {
        return actionableError('INVALID_DOC_PATH', '仅允许修订 中枢/AIDEBUG/知识库/ 下的 .md 活文档');
      }
      const subRel = rel.slice('中枢/AIDEBUG/知识库/'.length);
      if (!subRel || subRel.split('/').some(seg => !seg || seg === '.' || seg === '..' || WIN_RESERVED_SEGMENT.test(seg))) {
        return actionableError('INVALID_DOC_PATH', '目标知识库文档路径包含保留名称或非法段');
      }
      const kbRoot = fs.realpathSync(path.resolve(repoRoot, '中枢/AIDEBUG/知识库'));
      const full = path.resolve(kbRoot, subRel);
      const isInsideKb = (candidate, allowRoot = false) => {
        const r = path.relative(kbRoot, candidate);
        if (r === '') return allowRoot;
        return !path.isAbsolute(r) && r !== '..' && !r.startsWith('..' + path.sep);
      };
      if (!isInsideKb(full, false)) {
        return actionableError('INVALID_DOC_PATH', '目标路径超出知识库目录边界');
      }
      return withKbLock(full, () => {
        // Verify every existing ancestor directory under kbRoot is a real directory (not a symlink escape).
        const parentChain = [];
        for (let cur = path.dirname(full); isInsideKb(cur, true); cur = path.dirname(cur)) {
          parentChain.push(cur);
          if (cur === kbRoot) break;
        }
        for (const ancestor of parentChain.reverse()) {
          const ast = fs.lstatSync(ancestor, { throwIfNoEntry: false });
          if (!ast) break;
          if (ast.isSymbolicLink() || !ast.isDirectory() || !isInsideKb(fs.realpathSync(ancestor), true)) {
            return actionableError('INVALID_DOC_PATH', '知识库目标父目录存在符号链接越界，已拦截');
          }
        }
        const existingStat = fs.lstatSync(full, { throwIfNoEntry: false, bigint: true });
        if (existingStat) {
          if (existingStat.isSymbolicLink() || !existingStat.isFile() || existingStat.nlink > 1n) {
            return actionableError('INVALID_DOC_PATH', '目标知识库文档不可为符号链接、硬链接或目录');
          }
          const realFull = fs.realpathSync(full);
          if (!isInsideKb(realFull, false)) {
            return actionableError('INVALID_DOC_PATH', '目标知识库文档真实路径越界');
          }
        }
        const runUpdate = () => {
          let existing = '';
          const liveStat = fs.lstatSync(full, { throwIfNoEntry: false, bigint: true });
          if (liveStat) {
            if (liveStat.isSymbolicLink() || !liveStat.isFile() || liveStat.nlink > 1n) {
              return actionableError('INVALID_DOC_PATH', '目标知识库文档不可为符号链接、硬链接或目录');
            }
            try {
              existing = readBoundedDoc(full);
            } catch {
              return actionableError('INVALID_DOC_PATH', '目标知识库文档异常或超过 256 KiB 上限');
            }
          }
          const currentRev = crypto.createHash('sha256').update(existing, 'utf8').digest('hex');
          if (args.confirmed === true && liveStat && !args.base_revision) {
            return actionableError('BASE_REVISION_REQUIRED', '覆盖已有知识库文档必须提供 base_revision 以防止并发覆盖', '请先调用 center_knowledge(action="module_doc") 获取当前 revision');
          }
          if (args.base_revision && args.base_revision !== currentRev) {
            return actionableError('DOC_CONFLICT', '知识库文档修订号冲突，已被其他变更更新', '请先调用 center_knowledge(action="module_doc") 刷新最新 revision');
          }
          const nextContent = String(args.content || '').slice(0, 65536);
          if (args.confirmed !== true) {
            return {
              ok: true,
              data: {
                schema: 'aieyra.center.knowledge-propose/1',
                tool_ok: true,
                status: 'draft_pending_confirmation',
                doc_path: rel,
                base_revision: currentRev,
                patch_summary: String(args.patch_summary || ''),
                previous_bytes: Buffer.byteLength(existing, 'utf8'),
                proposed_bytes: Buffer.byteLength(nextContent, 'utf8'),
              },
            };
          }
          fs.mkdirSync(path.dirname(full), { recursive: true });
          if (!isInsideKb(fs.realpathSync(path.dirname(full)), true)) {
            return actionableError('INVALID_DOC_PATH', '目标知识库父目录真实路径越界');
          }
          const tmp = `${full}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
          try {
            const tfd = fs.openSync(tmp, 'wx', 0o600);
            try { fs.writeFileSync(tfd, nextContent, 'utf8'); fs.fsyncSync(tfd); } finally { fs.closeSync(tfd); }
            fs.renameSync(tmp, full);
          } catch (writeErr) {
            try { fs.unlinkSync(tmp); } catch {}
            throw writeErr;
          }
          const nextRev = crypto.createHash('sha256').update(nextContent, 'utf8').digest('hex');
          return {
            ok: true,
            data: {
              schema: 'aieyra.center.knowledge-propose/1',
              tool_ok: true,
              status: 'committed',
              doc_path: rel,
              revision: nextRev,
              bytes: Buffer.byteLength(nextContent, 'utf8'),
            },
          };
        };
        if (args.confirmed !== true) return runUpdate();
        fs.mkdirSync(path.dirname(full), { recursive: true });
        if (!isInsideKb(fs.realpathSync(path.dirname(full)), true)) {
          return actionableError('INVALID_DOC_PATH', '目标知识库父目录真实路径越界');
        }
        return require('../src/config.cjs').withWriteLock(full, undefined, runUpdate);
      });
    }

    return actionableError('UNKNOWN_VEX_TOOL', `未支持的沙箱工具：${tool}`);
  }

  return {
    async call(channel, payload, sessionId) {
      if (!edition?.can?.('hub.rpc')) {
        return actionableError('EDITION_NOT_ENABLED', '当前发行版未启用研发中枢（hub-dev）');
      }
      const expectedProgram = channel === '_center_lab' ? 'center_lab' : (channel === '_center' ? 'center' : '');
      if (!expectedProgram) {
        return actionableError('UNKNOWN_CHANNEL', `未知中枢通道：${channel}`);
      }
      if (typeof sessionId !== 'string' || !sessionId.trim()) {
        return actionableError('SESSION_CONFLICT', '中枢通道拒绝空或无效的会话标识');
      }
      if (coreCall) {
        const rows = await coreCall('workspace.conversation', { action: 'programs' }).catch(() => null);
        const running = row => row?.id === sessionId && row.state === 'running' && !row.deletion_pending;
        const matched = Array.isArray(rows) && rows.some(
          row => row.program === expectedProgram && !row.deleted && (running(row.program_session) || row.sessions?.some(running)),
        );
        if (!matched) {
          return actionableError('SESSION_CONFLICT', `中枢通道 ${channel} 仅接受正在运行的 ${expectedProgram} 专员会话`);
        }
      } else if (authorizeSession) {
        const ok = await authorizeSession(sessionId, { action: channel, program: expectedProgram });
        if (!ok) {
          return actionableError('SESSION_CONFLICT', '中枢工具仅接受当前已绑定的中枢专员会话');
        }
      } else {
        return actionableError('SESSION_CONFLICT', '中枢桥接未配置会话鉴权回调，已默认拒绝');
      }
      const tool = String(payload?.tool || '');
      const args = (payload?.args && typeof payload.args === 'object') ? payload.args : {};
      if (channel === '_center') {
        if (!NOVA_HOST_TOOLS.has(tool)) {
          return actionableError('CENTER_CAPABILITY_DENIED', `Nova 通道拒绝非只读工具：${tool}`);
        }
        return handleNovaTool(tool, args);
      }
      if (!VEX_HOST_TOOLS.has(tool)) {
        return actionableError('CENTER_CAPABILITY_DENIED', `Vex 沙箱通道拒绝未知工具：${tool}`);
      }
      return handleVexTool(tool, args);
    },
    async close() {
      closed = true;
      if (launchingSandboxes.size) {
        await Promise.allSettled([...launchingSandboxes]);
      }
      for (const entry of sandboxes.values()) {
        await entry.sb.close().catch(() => {});
      }
      sandboxes.clear();
    },
  };
}

module.exports = { createCenterBridge, NOVA_HOST_TOOLS, VEX_HOST_TOOLS };
