// 中枢 Agent / 外部接入者壳子接入桥（Core RPC + Desktop Module Registry + 模型池安全绑定）
// 直接对接在线或隔离的 Aieyra OS Core (/v1/rpc) 与 Electron 桌面宿主 (aieyra-module/1)，
// 默认在日常资料上执行读写安全护栏，避免误写用户日常上下文与配置。

import fs from 'node:fs';
import path from 'node:path';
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
    'model_diagnostics',
    'appearance_read',
    'os_appearance_read',
    'onboarding_status',
    'onboarding_catalog',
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
  if (READONLY_CORE_ACTIONS.has(action)) return true;
  if (action === 'settings' && args?.action === 'pool' && (args?.op === 'view' || !args?.op)) {
    return true;
  }
  const allowedSub = READONLY_SUBACTIONS[action];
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

export function isLiveResearchProfile(targetPath) {
  try {
    const liveDir = path.resolve(resolveResearchProfileDir()).toLowerCase();
    const resolved = path.resolve(targetPath).toLowerCase();
    return resolved === liveDir || resolved.startsWith(liveDir + path.sep);
  } catch {
    return false;
  }
}

export class CoreClient {
  constructor({ url, token, sessionId, pid, mode, discoveryFile, isLive = false, allowLiveWrite = false }) {
    this.url = url;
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
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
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
  const apiDirs = [...new Set(candidates)].filter(dir => fs.existsSync(dir));
  if (apiDirs.length === 0) {
    return { online: false, reason: 'matrix_api_dir_missing', apiDirs: candidates, client: null };
  }
  const files = apiDirs
    .flatMap(dir =>
      fs
        .readdirSync(dir)
        .filter(f => f.endsWith('.json'))
        .map(f => {
          const full = path.join(dir, f);
          return { file: full, mtimeMs: fs.statSync(full).mtimeMs };
        })
    )
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  const isLive = isLiveResearchProfile(profileDir);
  let staleCount = 0;

  for (const item of files) {
    let rec;
    try {
      rec = JSON.parse(fs.readFileSync(item.file, 'utf8'));
    } catch {
      staleCount++;
      continue;
    }
    if (!rec?.url || !rec?.token) {
      staleCount++;
      continue;
    }
    const client = new CoreClient({
      url: rec.url,
      token: rec.token,
      sessionId: rec.session_id || '',
      pid: rec.pid || null,
      mode: rec.mode || '',
      discoveryFile: item.file,
      isLive,
      allowLiveWrite,
    });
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
  const direct = path.join(profileDir, 'Config', 'settings.json');
  if (fs.existsSync(direct)) return direct;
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
  if (!allowLiveWrite && isLiveResearchProfile(configPath)) {
    throw new Error('安全护栏：修改在线日常配置需要显式传 --allow-live-write');
  }
  const origin = String(gatewayOrigin || '').replace(/\/+$/, '');
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
    throw new Error('external_brain_gateway_must_be_localhost');
  }

  const backupPath = configPath + '.external-brain-backup.json';
  const loaded = cfg.load(configPath);
  const settings = pool.migrate(loaded.settings);

  if (!fs.existsSync(backupPath)) {
    fs.writeFileSync(
      backupPath,
      JSON.stringify(
        {
          savedAt: new Date().toISOString(),
          active_profile: settings.active_profile || '',
          matrix_profile: settings.matrix_profile || '',
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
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
  if (!allowLiveWrite && isLiveResearchProfile(configPath)) {
    throw new Error('安全护栏：修改在线日常配置需要显式传 --allow-live-write');
  }
  const backupPath = configPath + '.external-brain-backup.json';
  const backup = fs.existsSync(backupPath) ? JSON.parse(fs.readFileSync(backupPath, 'utf8')) : null;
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
  if (fs.existsSync(backupPath)) fs.unlinkSync(backupPath);
  return {
    ok: true,
    configPath,
    restoredActiveProfile: settings.active_profile || null,
  };
}
