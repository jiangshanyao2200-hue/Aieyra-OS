// 中枢 Agent / 外部接入者壳子接入桥（Core RPC + Desktop Module Registry + 模型池安全绑定）
// 直接对接在线或隔离的 Aieyra OS Core (/v1/rpc) 与 Electron 桌面宿主 (aieyra-module/1)，
// 默认在日常资料上执行读写安全护栏，避免误写用户日常上下文与配置。

import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..', '..');
export const OS_ROOT = path.join(REPO_ROOT, '核心', 'OS');

const registry = require(path.join(OS_ROOT, 'Client', 'Desktop', 'host', 'modules', 'registry.cjs'));
const storage = require(path.join(OS_ROOT, 'Contracts', 'storage', 'profile.cjs'));
const storagePaths = require(path.join(OS_ROOT, 'Contracts', 'storage', 'paths.cjs'));
const cfg = require(path.join(OS_ROOT, 'Client', 'Desktop', 'src', 'config.cjs'));
const pool = require(path.join(OS_ROOT, 'Client', 'Desktop', 'src', 'model-pool.cjs'));
const { draftProfile } = require(path.join(OS_ROOT, 'Client', 'Desktop', 'host', 'connection.cjs'));

export const EXTERNAL_BRAIN_CONNECTION_ID = 'aieyra-external-agent-bridge';
export const EXTERNAL_BRAIN_SPECS = Object.freeze([
  {
    id: 'external-eyra-gpt',
    label: 'External Agent · Eyra (GPT Responses)',
    model: 'external-eyra-gpt',
    protocol: 'responses',
    contextWindow: 200000,
    outputLimit: 16384,
  },
  {
    id: 'external-eyra-gemini',
    label: 'External Agent · Eyra (Gemini Native)',
    model: 'external-eyra-gemini',
    protocol: 'google_generate',
    contextWindow: 1000000,
    outputLimit: 16384,
  },
  {
    id: 'external-eyra-chat',
    label: 'External Agent · Eyra (Chat Completions)',
    model: 'external-eyra-chat',
    protocol: 'chat_completions',
    contextWindow: 128000,
    outputLimit: 8192,
  },
  {
    id: 'external-eyra-claude',
    label: 'External Agent · Eyra (Anthropic Messages)',
    model: 'external-eyra-claude',
    protocol: 'anthropic_messages',
    contextWindow: 200000,
    outputLimit: 16384,
  },
]);

const READONLY_CORE_ACTIONS = new Set([
  'describe',
  'workspace.snapshot',
  'workspace.turn_usage',
  'workspace.messages',
  'workspace.history',
  'workspace.receipt',
  'workspace.send_receipt',
  'workspace.tasks',
  'workspace.sessions',
  'workspace.workflow',
  'workspace.system_error_records',
  'workspace.document',
  'workspace.document_state',
  'workspace.artifact',
  'matrix.status',
  'matrix.events',
  'agents.list',
  'agents.status',
  'agents.activity',
  'agents.models',
  'agents.events',
  'humans.list',
  'humans.status',
]);

const READONLY_SUBACTIONS = {
  settings: new Set([
    'read',
    'models',
    'connections',
    'catalog',
    'matrix',
    'appearance_read',
    'os_appearance_read',
    'onboarding_status',
    'schema',
    'inspect',
    'diagnostics',
  ]),
  'workspace.context': new Set(['', 'view', 'status', 'packets', 'packet', 'original', 'snapshot', 'history']),
  'workspace.conversation': new Set(['list', 'session_usage', 'read', 'status', 'contacts', 'groups']),
  'workspace.computer': new Set(['list', 'status', 'read']),
  'workspace.terminals': new Set(['list', 'status']),
  'workspace.terminal_read': new Set(['', 'read']),
  'workspace.dynamic_prompt': new Set(['list', 'read', 'status']),
};

export function isReadOnlyRpc(action, args = {}) {
  if (args !== undefined && args !== null && (typeof args !== 'object' || Array.isArray(args))) {
    return false;
  }
  if (args && typeof args === 'object') {
    // Reject case-colliding control keys (e.g. {"Action":"reset"}) that Go's
    // case-insensitive encoding/json would bind while JS checks args.action.
    for (const k of Object.keys(args)) {
      const lk = k.toLowerCase();
      if ((lk === 'action' && k !== 'action') || (lk === 'op' && k !== 'op') || (lk === 'refresh' && k !== 'refresh')) {
        return false;
      }
    }
    if (Object.hasOwn(args, 'action') && typeof args.action !== 'string') {
      return false;
    }
  }
  if (READONLY_CORE_ACTIONS.has(action)) return true;
  if (action === 'settings' && args?.action === 'pool') {
    return args?.op === undefined || args?.op === '' || args?.op === 'view';
  }
  if (action === 'settings' && args?.action === 'catalog' && args?.refresh === true) {
    return false;
  }
  const allowedSub = Object.hasOwn(READONLY_SUBACTIONS, action) ? READONLY_SUBACTIONS[action] : null;
  if (allowedSub) {
    const sub = typeof args?.action === 'string' ? args.action : '';
    return allowedSub.has(sub);
  }
  return false;
}

export function resolveResearchProfileDir() {
  const localAppData = process.env.LOCALAPPDATA;
  const profileJson = path.join(REPO_ROOT, '中枢', 'Core', 'profile.json');
  if (fs.existsSync(profileJson) && localAppData) {
    try {
      const meta = JSON.parse(fs.readFileSync(profileJson, 'utf8'));
      const installation = meta?.installation || meta?.profile?.installation;
      if (installation) {
        return path.join(localAppData, installation, 'CoreData');
      }
    } catch {}
  }
  if (localAppData) {
    return path.join(localAppData, 'AieyraOS-PublicSource', 'CoreData');
  }
  throw new Error('无法解析 Aieyra OS 资料目录（请在 Windows Node 下运行或显式传入 --profile-dir）');
}

function stripWinExtendedPrefix(p) {
  if (typeof p !== 'string') return '';
  if (/^[\\/]{2}\?[\\/]unc[\\/]/i.test(p)) return '\\\\' + p.slice(8);
  if (/^[\\/]{2}[?.][\\/]/.test(p)) return p.slice(4);
  if (/^[\\/]\?\?[\\/]/.test(p)) return p.slice(4);
  return p;
}

function isSafeLocalDir(dir) {
  if (typeof dir !== 'string' || !dir || /[\x00-\x1f\x7f]/.test(dir)) return false;
  try {
    const st = fs.lstatSync(dir, { bigint: true });
    return !st.isSymbolicLink() && st.isDirectory();
  } catch {
    return false;
  }
}

function assertSafeLocalFilePath(filePath, label = '配置文件路径') {
  if (typeof filePath !== 'string' || !filePath || /[\x00-\x1f\x7f]/.test(filePath) || /^[\\/]{2}/.test(filePath) || /^[\\/]\?\?[\\/]/.test(filePath)) {
    throw new Error(`${label}无效`);
  }
  const resolved = path.resolve(filePath);
  const { root } = path.parse(resolved);
  let cur = root;
  const parts = resolved.slice(root.length).split(/[\\/]+/).filter(Boolean);
  for (let i = 0; i < parts.length; i++) {
    cur = path.join(cur, parts[i]);
    const isLeaf = i === parts.length - 1;
    try {
      const st = fs.lstatSync(cur, { bigint: true });
      if (st.isSymbolicLink()) throw new Error(`${label}不可包含符号链接`);
      if (isLeaf && (!st.isFile() || st.nlink > 1n)) throw new Error(`${label}不可为非常规文件或硬链接`);
      if (!isLeaf && !st.isDirectory()) throw new Error(`${label}父目录无效`);
    } catch (err) {
      if (err?.code === 'ENOENT') break;
      throw err;
    }
  }
}

function canonicalPathForGuard(targetPath) {
  let cur = path.resolve(String(targetPath || ''));
  for (let hops = 0; hops < 8; hops++) {
    const trailing = [];
    let probe = cur;
    let redirected = false;
    while (true) {
      try {
        const real = fs.realpathSync(probe);
        return path.join(stripWinExtendedPrefix(real), ...trailing.reverse());
      } catch {
        try {
          const st = fs.lstatSync(probe);
          if (st.isSymbolicLink()) {
            const rawTarget = stripWinExtendedPrefix(fs.readlinkSync(probe));
            const resolvedTarget = path.resolve(path.dirname(probe), rawTarget);
            cur = path.join(resolvedTarget, ...trailing.reverse());
            redirected = true;
            break;
          }
        } catch {}
        const parent = path.dirname(probe);
        if (parent === probe) {
          return path.join(stripWinExtendedPrefix(probe), ...trailing.reverse());
        }
        trailing.push(path.basename(probe));
        probe = parent;
      }
    }
    if (!redirected) break;
  }
  return stripWinExtendedPrefix(cur);
}

function resolveInstallationName() {
  const profileJson = path.join(REPO_ROOT, '中枢', 'Core', 'profile.json');
  if (fs.existsSync(profileJson)) {
    try {
      const meta = JSON.parse(fs.readFileSync(profileJson, 'utf8'));
      const installation = meta?.installation || meta?.profile?.installation;
      if (typeof installation === 'string' && installation.trim()) {
        return installation.trim();
      }
    } catch {}
  }
  return 'AieyraOS-PublicSource';
}

export function isLiveResearchProfile(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return false;
  const normalize = p => canonicalPathForGuard(p).replace(/[\\/]+$/, '').toLowerCase();
  const resolved = normalize(targetPath);
  try {
    const liveDir = normalize(resolveResearchProfileDir());
    if (resolved === liveDir || resolved.startsWith(liveDir + path.sep)) return true;
  } catch {
    // When LOCALAPPDATA is unset (e.g. WSL Linux Node or sanitized subprocesses),
    // never fail open: match the canonical installation CoreData path segment.
  }
  const slashPath = resolved.replaceAll('\\', '/');
  const installation = resolveInstallationName().toLowerCase().replaceAll('\\', '/');
  const marker = `/${installation}/coredata`;
  const idx = slashPath.indexOf(marker);
  if (idx >= 0) {
    const after = slashPath[idx + marker.length];
    if (after === undefined || after === '/') return true;
  }
  return false;
}

function assertLoopbackCoreUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('Core RPC 地址缺失');
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Core RPC 地址格式无效');
  }
  if (parsed.protocol !== 'http:' || parsed.username || parsed.password) {
    throw new Error('Core RPC 地址必须为无凭据的本地 http:// 回环地址');
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost' && host !== '::1' && host !== '[::1]') {
    throw new Error(`安全护栏：已拦截非本机回环 Core RPC 地址 (${host})`);
  }
  return parsed.href;
}

export class CoreClient {
  constructor({ url, token, sessionId, pid, mode, discoveryFile, isLive = false, allowLiveWrite = false }) {
    this.url = assertLoopbackCoreUrl(url);
    this.token = token;
    this.sessionId = sessionId;
    this.pid = pid;
    this.mode = mode;
    this.discoveryFile = discoveryFile;
    this.isLive = isLive;
    this.allowLiveWrite = allowLiveWrite;
  }

  publicInfo() {
    return {
      url: this.url,
      sessionId: this.sessionId,
      pid: this.pid,
      mode: this.mode,
      discoveryFile: this.discoveryFile,
      isLive: this.isLive,
    };
  }

  async call(action, args = {}, { timeoutMs = 55_000, allowWrite = false } = {}) {
    if (this.isLive && !this.allowLiveWrite && !allowWrite && !isReadOnlyRpc(action, args)) {
      throw new Error(
        `安全护栏：已拦截对在线日常 Core 的写入 RPC (${action})；如需写入请显式传 allowLiveWrite/--allow-live-write，或改用隔离沙箱。`
      );
    }
    const res = await fetch(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.token}`,
      },
      body: JSON.stringify({ action, arguments: args ?? {} }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const MAX_RPC_RESPONSE_BYTES = 16 * 1024 * 1024;
    let text = '';
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks = [];
      let total = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const buf = Buffer.isBuffer(value) ? value : Buffer.from(value);
          total += buf.length;
          if (total > MAX_RPC_RESPONSE_BYTES) {
            await reader.cancel?.().catch?.(() => {});
            throw new Error(`core_rpc_response_too_large_${res.status}`);
          }
          chunks.push(buf);
        }
      } catch (err) {
        await reader.cancel?.().catch?.(() => {});
        throw err;
      }
      text = Buffer.concat(chunks, total).toString('utf8');
    } else {
      text = await res.text();
      if (Buffer.byteLength(text, 'utf8') > MAX_RPC_RESPONSE_BYTES) {
        throw new Error(`core_rpc_response_too_large_${res.status}`);
      }
    }
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`core_rpc_invalid_json_${res.status}: ${text.slice(0, 200)}`);
    }
    if (!res.ok || payload?.ok === false) {
      const err = new Error(payload?.error || `core_rpc_http_${res.status}`);
      err.response = payload;
      throw err;
    }
    return payload.data;
  }

  describe(args = {}) { return this.call('describe', args); }
  snapshot(args = {}) { return this.call('workspace.snapshot', args); }
  turnUsage(args = {}) { return this.call('workspace.turn_usage', args); }
  messages(args = {}) { return this.call('workspace.messages', args); }
  history(args = {}) { return this.call('workspace.history', args); }
  receipt(args = {}) { return this.call('workspace.receipt', args); }
  events(cursor = 0, limit = 50) { return this.call('matrix.events', { cursor, limit }); }
  tasks() { return this.call('workspace.tasks', {}); }
  send(message, { requestId = `ext-${Date.now()}`, attachments = [] } = {}, opts = {}) {
    return this.call('workspace.send', { request_id: requestId, message, ...(attachments.length ? { attachments } : {}) }, opts);
  }
  askReply(args, opts = {}) { return this.call('workspace.ask_reply', args, opts); }
  cancel(opts = {}) { return this.call('workspace.cancel', {}, opts); }
  conversation(args = {}, opts = {}) { return this.call('workspace.conversation', args, opts); }
  context(args = {}, opts = {}) { return this.call('workspace.context', args, opts); }
  settings(action, args = {}, opts = {}) { return this.call('settings', { action, ...args }, opts); }
  computer(args = {}, opts = {}) { return this.call('workspace.computer', args, opts); }
  terminals(args = {}, opts = {}) { return this.call('workspace.terminals', args, opts); }
  dynamicPrompt(args = {}, opts = {}) { return this.call('workspace.dynamic_prompt', args, opts); }
  agents(subAction, args = {}, opts = {}) { return this.call(`agents.${subAction}`, args, opts); }
}

export async function discoverCore(profileDir = resolveResearchProfileDir(), { allowLiveWrite = false } = {}) {
  const candidates = [];
  try {
    const marker = storage.readMarker(profileDir);
    if (marker?.state === 'ready' && marker.config) {
      storage.bind(path.join(profileDir, marker.config));
    }
  } catch {}
  try {
    candidates.push(storagePaths.root(profileDir, 'matrix_api'));
  } catch {}
  candidates.push(path.join(profileDir, 'Runtime', 'matrix-api'));
  candidates.push(path.join(profileDir, 'matrix-api'));
  const apiDirs = [...new Set(candidates)].filter(isSafeLocalDir);
  if (apiDirs.length === 0) {
    return { online: false, reason: 'matrix_api_dir_missing', apiDirs: candidates, client: null };
  }
  const files = apiDirs
    .flatMap(dir => {
      let entries;
      try {
        entries = fs.readdirSync(dir);
      } catch {
        return [];
      }
      const out = [];
      for (const f of entries) {
        if (!f.endsWith('.json')) continue;
        const full = path.join(dir, f);
        try {
          const st = fs.lstatSync(full, { bigint: true });
          if (!st.isSymbolicLink() && st.isFile() && st.nlink <= 1n && st.size <= 64n * 1024n) {
            out.push({ file: full, mtimeMs: Number(st.mtimeMs) });
          }
        } catch {
          // Core may concurrently prune a stale discovery file between readdir and lstat.
        }
      }
      return out;
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  const isLive = isLiveResearchProfile(profileDir);
  let staleCount = 0;

  for (const item of files) {
    let rec;
    try {
      rec = readBoundedLocalJson(item.file, 64 * 1024);
    } catch {
      staleCount++;
      continue;
    }
    if (!rec?.url || !rec?.token) {
      staleCount++;
      continue;
    }
    let client;
    try {
      client = new CoreClient({
        url: rec.url,
        token: rec.token,
        sessionId: rec.session_id || '',
        pid: rec.pid || null,
        mode: rec.mode || '',
        discoveryFile: item.file,
        isLive,
        allowLiveWrite,
      });
    } catch {
      staleCount++;
      continue;
    }
    try {
      let desc;
      try {
        desc = await client.describe({ compact: true });
      } catch {
        desc = await client.describe({});
      }
      return {
        online: true,
        client,
        info: client.publicInfo(),
        describe: desc,
        staleFilesSkipped: staleCount,
      };
    } catch {
      staleCount++;
    }
  }

  return {
    online: false,
    reason: 'no_live_core_endpoint',
    apiDirs,
    staleFilesSkipped: staleCount,
    client: null,
  };
}

export async function connectDesktop(profileDir = resolveResearchProfileDir(), { allowCapture = false } = {}) {
  try {
    const marker = storage.readMarker(profileDir);
    if (marker?.state === 'ready' && marker.config) {
      storage.bind(path.join(profileDir, marker.config));
    }
  } catch {}

  const peer = await registry.connect(profileDir, 'os', { timeout: 2000, allowCapture });
  if (!peer) {
    return { online: false, reason: 'desktop_module_offline', peer: null };
  }
  return {
    online: true,
    peer,
    info: peer.info,
    describe: () => peer.request('describe', {}),
    state: () => peer.request('state', {}),
    uiWalk: params => peer.request('ui_walk', params, { timeout: 60_000 }),
    // Only the isolated office bootstrap waits for two status samples,
    // the runner's 32s readiness budget and the first page load. Never resend.
    moduleAction: (params, options) => peer.request('module_action', params, {
      timeout: options?.isolatedLinkStart === true && params?.module === 'link' && params.action === 'open' ? 60_000 : 30_000,
    }),
    uiAct: params => peer.request('ui_act', params, { timeout: 30_000 }),
    hubQuery: params => peer.request('hub_query', params, { timeout: 30_000 }),
    identity: () => peer.request('identity', {}),
    uiObserve: () => peer.request('ui_observe', {}),
    programCheck: params => peer.request('program_check', params, { timeout: 30_000 }),
    programCapture: moduleName => peer.request('program_capture', { module: moduleName }, { timeout: 25_000 }),
    close: () => peer.close(),
  };
}

export async function inspectShell(profileDir = resolveResearchProfileDir()) {
  const [coreResult, desktopResult] = await Promise.all([
    discoverCore(profileDir),
    connectDesktop(profileDir),
  ]);

  const report = {
    schema: 'aieyra.shell-inspection/1',
    observedAt: new Date().toISOString(),
    profileDir,
    isLiveResearchProfile: isLiveResearchProfile(profileDir),
    core: {
      online: coreResult.online,
      ...(coreResult.online
        ? {
            info: coreResult.info,
            actions: coreResult.describe?.actions || [],
            staleFilesSkipped: coreResult.staleFilesSkipped,
          }
        : { reason: coreResult.reason, staleFilesSkipped: coreResult.staleFilesSkipped }),
    },
    desktop: {
      online: desktopResult.online,
      ...(desktopResult.online ? { info: desktopResult.info } : { reason: desktopResult.reason }),
    },
    snapshot: null,
    models: null,
    surfaces: null,
  };

  if (coreResult.online) {
    try {
      const snap = await coreResult.client.snapshot({});
      report.snapshot = {
        session_id: snap?.session_id ?? null,
        revision: snap?.revision ?? null,
        core_epoch: snap?.core_epoch ?? null,
        message_count: snap?.messages?.length ?? 0,
        roles: (snap?.roles || []).map(r => ({
          role: r.role,
          id: r.id,
          state: r.state,
          model: r.request_model || r.model_id || null,
        })),
        active_model: snap?.model || snap?.active_model || null,
      };
    } catch (err) {
      report.snapshot = { error: err.message };
    }
    try {
      const poolView = await coreResult.client.settings('pool', { op: 'view' });
      report.models = {
        active_profile: poolView?.active_profile ?? null,
        matrix_profile: poolView?.roles?.matrix_profile ?? null,
        connections: (poolView?.connections || []).map(c => ({
          id: c.id,
          name: c.name,
          provider: c.provider,
          base_url: c.base_url,
          enabled: c.enabled,
          has_key: c.has_key,
        })),
        models: (poolView?.models || []).map(m => ({
          id: m.id,
          name: m.name,
          model: m.model,
          protocol: m.api_protocol,
          connection_id: m.connection_id,
          enabled: m.enabled,
          tool_calls: m.tool_calls,
        })),
      };
    } catch (err) {
      report.models = { error: err.message };
    }
  }

  if (desktopResult.online) {
    try {
      const [identity, ui] = await Promise.all([desktopResult.identity(), desktopResult.uiObserve()]);
      report.desktop.identity = {
        hostPid: identity.hostPid,
        corePid: identity.corePid,
        version: identity.version,
        build: identity.build,
        capabilities: identity.capabilities,
        coreCapabilities: identity.coreCapabilities,
      };
      report.surfaces = (ui?.surfaces || []).map(s => ({
        id: s.id,
        page: s.page,
        visible: s.visible,
        view: s.view || null,
        program: s.program || null,
        viewport: s.viewport || null,
        overflow: s.overflow ?? null,
      }));
    } catch (err) {
      report.desktop.error = err.message;
    } finally {
      desktopResult.close();
    }
  }

  return report;
}

export function resolveConfigPath(profileDir) {
  try {
    const marker = storage.readMarker(profileDir);
    if (marker?.config) return path.join(profileDir, marker.config);
  } catch {}
  for (const rel of [['Config', 'config.json'], ['config.json'], ['Config', 'settings.json']]) {
    const candidate = path.join(profileDir, ...rel);
    if (fs.existsSync(candidate)) return candidate;
  }
  return path.join(profileDir, 'settings.json');
}

export function bindExternalBrain({
  configPath,
  gatewayOrigin,
  protocols = ['responses', 'google_generate', 'chat_completions', 'anthropic_messages'],
  activateProtocol = 'responses',
  stream = true,
  realisticModels = false,
  modelIds = {},
  allowLiveWrite = false,
}) {
  if (!configPath) throw new Error('configPath_required');
  assertSafeLocalFilePath(configPath, '配置文件路径');
  if (!allowLiveWrite && isLiveResearchProfile(configPath)) {
    throw new Error('安全护栏：修改在线日常配置需要显式传 --allow-live-write');
  }
  const origin = String(gatewayOrigin || '').replace(/\/+$/, '');
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
    throw new Error('external_brain_gateway_must_be_localhost');
  }

  const backupPath = configPath + '.external-brain-backup.json';
  assertSafeLocalFilePath(backupPath, '备份文件路径');
  const loaded = cfg.load(configPath);
  const settings = pool.migrate(loaded.settings);

  if (!backupExists(backupPath)) {
    writePrivateJsonExclusive(backupPath, {
      savedAt: new Date().toISOString(),
      active_profile: settings.active_profile || '',
      matrix_profile: settings.matrix_profile || '',
    });
  }

  const connection = {
    id: EXTERNAL_BRAIN_CONNECTION_ID,
    name: 'External Agent Brain Bridge (Local)',
    provider: 'custom',
    base_url: `${origin}/v1`,
    api_key: 'aieyra-external-agent-local',
    request_timeout_seconds: 240,
  };

  const presets = realisticModels ? {
    responses: ['gpt-6.3-astra', 'gpt-5.4'],
    google_generate: ['gemini-3.1-pro'],
    chat_completions: ['gemini-3-pro'],
  } : {};
  const selectedSpecs = EXTERNAL_BRAIN_SPECS.filter(s => protocols.includes(s.protocol)).flatMap(spec => {
    const value = modelIds[spec.protocol] ?? presets[spec.protocol] ?? spec.model;
    const names = [...new Set(Array.isArray(value) ? value : [value])];
    if (!names.length || names.length > 16 || names.some(model => typeof model !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(model))) {
      throw new Error('请指定有效的本地模型名称');
    }
    return names.map(model => model === spec.model ? spec : { ...spec, model, label: 'External Agent · ' + model });
  });
  if (!selectedSpecs.length) throw new Error('没有匹配的协议');
  const createdProfiles = selectedSpecs.map(spec => {
    const profile = draftProfile(
      {
        ...connection,
        connection_id: connection.id,
        model: spec.model,
        api_protocol: spec.protocol,
      },
      {
        name: spec.label,
        context_window: spec.contextWindow,
        output_limit: spec.outputLimit,
        tool_calls: true,
      }
    );
    profile.api_protocol = spec.protocol;
    profile.tool_calls = true;
    profile.tool_validation = 'verified';
    profile.response_verified = true;
    profile.parameters = { ...(profile.parameters || {}), stream };
    return profile;
  });

  const bridgeIds = new Set(createdProfiles.map(p => p.id));
  settings.provider_connections = [
    ...(settings.provider_connections || []).filter(c => c.id !== EXTERNAL_BRAIN_CONNECTION_ID),
    connection,
  ];
  settings.api_profiles = [
    ...(settings.api_profiles || []).filter(
      p => p.connection_id !== EXTERNAL_BRAIN_CONNECTION_ID && !bridgeIds.has(p.id)
    ),
    ...createdProfiles,
  ];

  const active =
    createdProfiles.find(p => p.api_protocol === activateProtocol) || createdProfiles[0];
  if (active) {
    settings.active_profile = active.id;
    settings.matrix_profile = active.id;
  }

  cfg.save(configPath, pool.synchronize(settings), loaded.version);
  return {
    ok: true,
    configPath,
    backupPath,
    connectionId: connection.id,
    activeProfileId: active?.id || null,
    activeProtocol: active?.api_protocol || null,
    profiles: createdProfiles.map(p => ({ id: p.id, model: p.model, protocol: p.api_protocol, name: p.name })),
  };
}

export function unbindExternalBrain({ configPath, allowLiveWrite = false }) {
  if (!configPath) throw new Error('configPath_required');
  assertSafeLocalFilePath(configPath, '配置文件路径');
  if (!allowLiveWrite && isLiveResearchProfile(configPath)) {
    throw new Error('安全护栏：修改在线日常配置需要显式传 --allow-live-write');
  }
  const backupPath = configPath + '.external-brain-backup.json';
  assertSafeLocalFilePath(backupPath, '备份文件路径');
  const backup = backupExists(backupPath) ? readBoundedLocalJson(backupPath, 256 * 1024) : null;
  const loaded = cfg.load(configPath);
  const settings = pool.migrate(loaded.settings);

  settings.provider_connections = (settings.provider_connections || []).filter(
    c => c.id !== EXTERNAL_BRAIN_CONNECTION_ID
  );
  settings.api_profiles = (settings.api_profiles || []).filter(
    p => p.connection_id !== EXTERNAL_BRAIN_CONNECTION_ID
  );

  if (backup) {
    settings.active_profile = backup.active_profile || '';
    settings.matrix_profile = backup.matrix_profile || '';
  }
  cfg.save(configPath, pool.synchronize(settings), loaded.version);
  if (backupExists(backupPath)) {
    const st = fs.lstatSync(backupPath, { bigint: true });
    if (!st.isSymbolicLink() && st.isFile() && st.nlink <= 1n) fs.unlinkSync(backupPath);
  }
  return {
    ok: true,
    configPath,
    restoredActiveProfile: settings.active_profile || null,
  };
}

function backupExists(filePath) {
  try {
    const st = fs.lstatSync(filePath, { bigint: true });
    if (st.isSymbolicLink() || !st.isFile() || st.nlink > 1n) {
      throw new Error('备份文件路径不可为符号链接或硬链接');
    }
    return true;
  } catch (err) {
    if (err?.code === 'ENOENT') return false;
    throw err;
  }
}

function readBoundedLocalJson(filePath, maxBytes = 64 * 1024) {
  const lst = fs.lstatSync(filePath, { bigint: true });
  if (lst.isSymbolicLink() || !lst.isFile() || lst.nlink > 1n || lst.size > BigInt(maxBytes)) {
    throw new Error('本地 JSON 文件无效或超限');
  }
  const fd = fs.openSync(filePath, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
  try {
    const fst = fs.fstatSync(fd, { bigint: true });
    if (!fst.isFile() || fst.nlink > 1n || fst.dev !== lst.dev || fst.ino !== lst.ino || fst.size > BigInt(maxBytes)) {
      throw new Error('本地 JSON 文件身份变化');
    }
    const chunks = [];
    const buf = Buffer.allocUnsafe(Math.min(65536, Number(fst.size) + 1));
    let total = 0;
    for (;;) {
      const n = fs.readSync(fd, buf, 0, Math.min(buf.length, maxBytes + 1 - total), null);
      if (n <= 0) break;
      total += n;
      if (total > maxBytes) throw new Error('本地 JSON 文件超过大小限制');
      chunks.push(Buffer.from(buf.subarray(0, n)));
    }
    return JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
  } finally {
    fs.closeSync(fd);
  }
}

function writePrivateJsonExclusive(filePath, value) {
  let fd = null;
  let created = false;
  let wrote = false;
  try {
    fd = fs.openSync(filePath, 'wx', 0o600);
    created = true;
    fs.writeFileSync(fd, JSON.stringify(value, null, 2) + '\n', 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    wrote = true;
  } catch (err) {
    if (err?.code === 'EEXIST') {
      // Another writer already created the backup; verify it is an ordinary file.
      backupExists(filePath);
      return;
    }
    throw err;
  } finally {
    if (fd !== null) { try { fs.closeSync(fd); } catch {} }
    if (created && !wrote) { try { fs.unlinkSync(filePath); } catch {} }
  }
}

function writePrivateJsonAtomic(filePath, value) {
  const tmp = `${filePath}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
  let fd = null;
  let renamed = false;
  try {
    fd = fs.openSync(tmp, 'wx', 0o600);
    fs.writeFileSync(fd, JSON.stringify(value, null, 2) + '\n', 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmp, filePath);
    renamed = true;
  } finally {
    if (fd !== null) { try { fs.closeSync(fd); } catch {} }
    if (!renamed) { try { fs.unlinkSync(tmp); } catch {} }
  }
}
