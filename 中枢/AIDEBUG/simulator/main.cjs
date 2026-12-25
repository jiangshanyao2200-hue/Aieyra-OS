'use strict';
// AI-SPEC: aidebug.research-mode-host | 研发模式定向实验宿主：直载真实 OS index.html 与 preload.cjs，仅保留当前研发范围（OS 首页聊天/工具流 + 真实历史面板），严格对齐 history.mjs 分页与 segment 协议避免历史错乱 | 知识库/06-Eyra默认状态对话与工具涌现设计规范.md

const {app, BrowserWindow, ipcMain, protocol, nativeTheme, clipboard, screen} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {pathToFileURL} = require('node:url');

app.commandLine.appendSwitch('disable-background-networking');
if (process.platform === 'win32') {
  const existing = typeof app.commandLine.getSwitchValue === 'function' ? app.commandLine.getSwitchValue('disable-features') : '';
  app.commandLine.appendSwitch('disable-features', [existing, 'CalculateNativeWinOcclusion'].filter(Boolean).join(','));
}

protocol.registerSchemesAsPrivileged([
  {scheme: 'aieyra-resource', privileges: {standard: true, secure: true, supportFetchAPI: true}},
  {scheme: 'aieyra-theme', privileges: {standard: true, secure: true, corsEnabled: true}},
  {scheme: 'iiimage-asset', privileges: {standard: true, secure: true, supportFetchAPI: true, corsEnabled: true}},
]);

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const OS_ROOT = path.join(REPO_ROOT, '核心', 'OS');
const DESKTOP_HOST = path.join(OS_ROOT, 'Client', 'Desktop', 'host');
const DESKTOP_UI = path.join(OS_ROOT, 'Client', 'Desktop', 'ui');
const REAL_INDEX_HTML = path.join(DESKTOP_UI, 'index.html');
const REAL_PRELOAD = path.join(DESKTOP_HOST, 'preload.cjs');
const RESEARCH_CONFIG_DIR = path.join(process.env.LOCALAPPDATA || '', 'AieyraOS-PublicSource', 'CoreData', 'Config');
const RESEARCH_CONFIG_FILE = path.join(RESEARCH_CONFIG_DIR, 'config.json');

function readArg(prefix) {
  const hit = process.argv.find(a => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : '';
}
const CAPTURE_DIR = readArg('--capture-dir=');
const AUTO_SCENARIO = readArg('--scenario=');
const OFFSCREEN = !!CAPTURE_DIR || process.env.AIEYRA_SIM_OFFSCREEN === '1';

const LAB_DATA_DIR = CAPTURE_DIR
  ? path.join(CAPTURE_DIR, '.userdata')
  : path.join(process.env.LOCALAPPDATA || '', 'AieyraOS-PublicSource', 'AIDEBUG', 'ResearchMode');

try {
  fs.mkdirSync(LAB_DATA_DIR, {recursive: true});
  app.setPath('userData', LAB_DATA_DIR);
} catch {}

// 只读借用用户外观与头像配置（永不回写正式目录）
let realProfileStore = null;
let realAppearanceStore = null;
let realHaloStore = null;
let identityPalette = [
  {id: 'frost', name: '霜白', color: '#e6e9f0'},
  {id: 'ice', name: '冰蓝', color: '#a9c0ec'},
  {id: 'amber', name: '暖琥珀', color: '#f3d39a'},
  {id: 'jade', name: '玉青', color: '#9ee7ca'},
];
let releaseFeatures = {os_first_ring: true, chat_only: false};

try {
  const storageProfile = require(path.join(OS_ROOT, 'Contracts', 'storage', 'profile.cjs'));
  if (typeof storageProfile.use === 'function') storageProfile.use(RESEARCH_CONFIG_FILE);
} catch {}
try {
  const profileMod = require(path.join(DESKTOP_HOST, 'profile.cjs'));
  realProfileStore = profileMod.createProfileStore(RESEARCH_CONFIG_FILE);
  if (typeof profileMod.identityPalette === 'function') identityPalette = profileMod.identityPalette();
} catch {}
try {
  const appearanceMod = require(path.join(OS_ROOT, 'Theme', 'runtime', 'settings.cjs'));
  realAppearanceStore = appearanceMod.createAppearanceStore(RESEARCH_CONFIG_FILE);
} catch {}
try {
  const haloMod = require(path.join(OS_ROOT, 'Halo', 'runtime', 'settings.cjs'));
  realHaloStore = haloMod.createHaloStore(RESEARCH_CONFIG_FILE, {});
} catch {}
try {
  const resMod = require(path.join(OS_ROOT, 'Client', 'Desktop', 'src', 'resources.cjs'));
  if (typeof resMod.releaseStage === 'function') releaseFeatures = resMod.releaseStage();
} catch {}

function readProfile() {
  try {
    const p = realProfileStore?.read?.();
    if (p && typeof p === 'object') return p;
  } catch {}
  return {
    version: 'research-default',
    name: 'Ryo',
    avatar: '',
    eyraName: 'Eyra',
    eyraAvatar: '',
    userRingColor: identityPalette[0]?.color || '#e6e9f0',
    roles: {matrix: {name: 'Eyra', avatar: '', ring: 'pulse'}},
    background: '',
    backgroundBlur: 0,
    backgroundOpacity: 0.24,
    chatBlur: 8,
    chatOpacity: 0.16,
    chatLayout: {},
    initialized: true,
  };
}

function readAppearance() {
  try {
    const a = realAppearanceStore?.read?.();
    if (a && a.ok !== false && a.settings && a.fields) return a;
  } catch {}
  return {ok: true, settings: {ui_scale: 'standard', regions: {}}, fields: {}};
}

function readHalo() {
  try {
    const h = realHaloStore?.public?.();
    if (h) return h;
  } catch {}
  return {ok: true, version: 1, selection: {id: 'official/default', kind: 'official'}};
}

// ── 研发模式内存会话与稳定历史账本（固定 history_segment，彻底杜绝历史面板错乱） ──
const SIM_SESSION_ID = 'a1e7a051ab5000000000000000000001';
const SIM_AGENT_ID = 'matrix-eyra-research';
const CORE_EPOCH = 'research-epoch-1';
const STABLE_HISTORY_SEGMENT = 'research-seg-stable';

function initialGreeting() {
  return '你好，这里是 **Eyra 默认状态 · 研发模式**。\n你可以直接在底部发消息，体验「发送上拱 → 旧光圈收缩归静 → 新光圈萌发扩展 → 工具自然上拱并锁顶工作 → 完工全退场」的完整动效；**双击我的头像**可在历史面板中查阅每一轮思考与工具原始回执。';
}

const t0 = Date.now();
const simState = {
  revision: 1,
  cursor: 1,
  generation: 1,
  roleState: 'idle',
  phase: 'settled',
  modelName: '研发模式 · Eyra 默认状态',
  activities: [],
  activitySeq: 1,
  live: {
    revision: 1,
    phase: 'settled',
    thought: '',
    thought_at: 0,
    text: '',
    body_id: '',
    body_at: 0,
    body_updated_at: 0,
    new_body: false,
    turn_id: '',
    generation: 1,
    reasoning_history: [],
  },
  // 前台对话维持干净自然底流：开场问候由 Eyra 留在底部
  messages: [
    {
      id: 'res-greet-1',
      from: 'matrix',
      to: 'user',
      role: 'matrix',
      generation: 1,
      state: 'completed',
      at: new Date(t0 - 8000).toISOString(),
      text: initialGreeting(),
    },
  ],
  historySeq: 10,
  historyEntries: [
    {
      id: 'hx-seed-user-1',
      sort_key: '000001',
      kind: 'message',
      role: 'user',
      title: 'user',
      at: new Date(t0 - 300000).toISOString(),
      text: '帮我确认一下默认状态下的光圈过渡与工具调用策略。',
    },
    {
      id: 'hx-seed-think-1',
      sort_key: '000002',
      kind: 'thinking',
      role: 'matrix',
      title: 'matrix',
      at: new Date(t0 - 296000).toISOString(),
      text: '全屏同一时刻只保留一个活体光圈。发送消息时先把旧光圈往上拱并收缩归静，再在用户消息下方萌发扩展新的光圈；调用工具时先自然向上拱，顶到顶部边界后平滑锁顶进入工作态，工作正文在顶部原地替换，下方工具在有界区域内滚动绝不逾越 Eyra。',
    },
    {
      id: 'hx-seed-tool-1',
      sort_key: '000003',
      kind: 'tool',
      role: 'matrix',
      agent_id: SIM_AGENT_ID,
      generation: 1,
      call_id: 'call-seed-read-1',
      title: 'exec_command',
      summary: '读取 核心/OS/Client/Desktop/ui/forms.css 核对光圈与聊天列轴线',
      state: 'completed',
      at: new Date(t0 - 292000).toISOString(),
    },
    {
      id: 'hx-seed-eyra-1',
      sort_key: '000004',
      kind: 'message',
      role: 'matrix',
      title: 'matrix',
      at: new Date(t0 - 285000).toISOString(),
      text: '已确认默认状态规范：所有工具去掉英文工具名，统一为光圈系动态微图标 + 简洁 Brief + 人类可读的文件/关键词/图片路径明细；工作结束后中间过程全部收起，完整轨迹留存在此处历史面板。',
    },
  ],
  receipts: new Map([
    [
      'call-seed-read-1',
      {
        input: 'read_file("核心/OS/Client/Desktop/ui/forms.css", lines="20-96")',
        output: 'L20: --eyra-avatar:80px; --user-avatar:44px; --chat-axis:max(var(--eyra-avatar),var(--user-avatar));\nL76: #screen #conversation #emergence { grid-template-columns: var(--chat-axis) minmax(0,1fr); }\n[ok · 18ms]',
        state: 'completed',
      },
    ],
  ]),
  usage: {
    samples: 2,
    reported: 2,
    estimated: 0,
    unknown: 0,
    complete: true,
    input_tokens: 18400,
    output_tokens: 2650,
    cached_known: true,
    cached_tokens: 12200,
    cache_input_tokens: 18400,
    cache_reported: 2,
    reasoning_reported: 1,
    reasoning_tokens: 340,
    reasoning_known: true,
  },
};

function nextSortKey() {
  simState.historySeq += 1;
  return String(simState.historySeq).padStart(6, '0');
}

function appendHistoryEntry(entry, receiptData = null) {
  const id = entry.id || ('hx-' + Date.now() + '-' + simState.historySeq);
  const full = {
    id,
    sort_key: nextSortKey(),
    at: entry.at || new Date().toISOString(),
    ...entry,
  };
  simState.historyEntries.push(full);
  if (receiptData && full.call_id) {
    simState.receipts.set(full.call_id, {
      input: String(receiptData.input || ''),
      output: String(receiptData.output || ''),
      state: full.state || 'completed',
    });
  }
  return full;
}

function bumpState() {
  simState.revision += 1;
  simState.cursor += 1;
  simState.live.revision = simState.revision;
}

function buildSnapshot(req = {}) {
  const unchanged = Number(req.revision) === simState.revision && Number(req.cursor) === simState.cursor && Number(req.revision) > 0;
  const active = ['queued', 'running', 'cancelling', 'waiting_user'].includes(simState.roleState);
  return {
    version: 1,
    ok: true,
    ready: true,
    core_epoch: CORE_EPOCH,
    session_id: SIM_SESSION_ID,
    root_id: SIM_SESSION_ID,
    title: 'Eyra · 研发模式',
    workdir: REPO_ROOT,
    revision: simState.revision,
    cursor: simState.cursor,
    history_segment: STABLE_HISTORY_SEGMENT,
    model_name: simState.modelName,
    theme: {scale: 1, reduced_motion: false},
    identity: {phase: 'settled'},
    context: {tokens: 21050, target: 128000, model_window: 200000, window: 200000},
    tasks: [{id: SIM_SESSION_ID, title: 'Eyra', state: simState.roleState}],
    roles: [
      {
        id: SIM_AGENT_ID,
        role: 'matrix',
        name: readProfile().eyraName || 'Eyra',
        state: simState.roleState,
        generation: simState.generation,
        execution_started: false,
        activity: {cursor: simState.cursor, items: []},
        human_requests: [],
        usage: simState.usage,
      },
    ],
    live: {
      matrix: {...simState.live, generation: simState.generation},
    },
    messages_unchanged: unchanged,
    messages: unchanged ? [] : simState.messages.map(m => ({...m})),
    ask_requests: [],
    team_talk: [],
    events: [],
    greeting: {revision: 1},
    greeting_usage: null,
    active,
  };
}

let win = null;

function startNewUserTurn(request_id, text) {
  const nowIso = new Date().toISOString();
  simState.generation += 1;
  simState.activities = [];
  // 保留近期完整对话流（最多 9 条）再追加本轮用户消息：有空间就自然往下排，满屏再向上滚
  const kept = simState.messages.slice(-9).map(m => ({...m, state: 'completed'}));
  simState.messages = [
    ...kept,
    {
      id: request_id,
      from: 'user',
      to: 'matrix',
      role: 'user',
      generation: simState.generation,
      state: 'completed',
      at: nowIso,
      text,
    },
  ];
  appendHistoryEntry({
    id: request_id,
    kind: 'message',
    role: 'user',
    title: 'user',
    at: nowIso,
    text,
  });
  simState.roleState = 'running';
  simState.phase = 'thinking';
  simState.live = {
    revision: simState.revision + 1,
    phase: 'thinking',
    thought: '',
    thought_at: Date.now(),
    text: '',
    body_id: 'res-body-' + simState.generation,
    body_at: Date.now() * 1000,
    body_updated_at: Date.now(),
    new_body: true,
    turn_id: request_id,
    generation: simState.generation,
    reasoning_history: [],
  };
  bumpState();
}

function applySimSync(patch) {
  if (!patch || typeof patch !== 'object') return;
  if (patch.op === 'reset') {
    simState.generation += 1;
    simState.roleState = 'idle';
    simState.phase = 'settled';
    simState.activities = [];
    simState.live = {
      revision: simState.revision + 1,
      phase: 'settled',
      thought: '',
      thought_at: 0,
      text: '',
      body_id: '',
      body_at: 0,
      body_updated_at: 0,
      new_body: false,
      turn_id: '',
      generation: simState.generation,
      reasoning_history: [],
    };
    simState.messages = patch.empty
      ? []
      : [
          {
            id: 'res-greet-' + Date.now(),
            from: 'matrix',
            to: 'user',
            role: 'matrix',
            generation: simState.generation,
            state: 'completed',
            at: new Date().toISOString(),
            text: patch.greeting || initialGreeting(),
          },
        ];
    bumpState();
    return;
  }
  if (patch.op === 'push_user') {
    startNewUserTurn(patch.id || crypto.randomUUID(), String(patch.text || ''));
    return;
  }
  if (patch.op === 'clear_activities') {
    simState.activities = [];
    bumpState();
    return;
  }
  if (patch.op === 'prune_previous_eyra') {
    // 保留充足的近期对话（最多 10 条 = 5 轮），确保自顶向下自然累积，不中途突兀清空引发跳位
    if (simState.messages.length > 10) {
      simState.messages = simState.messages.slice(-10);
      bumpState();
    }
    return;
  }
  if (patch.op === 'tool_activity') {
    // 驱动真实 Eyra 光圈工具特效（terminal / reader / search / editor / browser / generic）
    const id = String(patch.id || ('act-' + simState.activitySeq));
    const state = patch.state || 'running';
    const existing = simState.activities.find(a => a.id === id);
    if (existing) {
      existing.state = state;
      if (patch.title) existing.title = String(patch.title);
      if (patch.command) existing.command = String(patch.command);
    } else {
      simState.activitySeq += 1;
      simState.activities.push({
        id,
        call_id: id,
        role: 'matrix',
        agent: SIM_AGENT_ID,
        generation: simState.generation,
        turn_id: simState.live.turn_id,
        sequence: simState.activitySeq,
        tool: String(patch.tool || 'exec_command'),
        action: String(patch.action || ''),
        command: String(patch.command || ''),
        title: String(patch.title || ''),
        state,
        started_at: Date.now() * 1000,
        presentation: patch.presentationKind ? {kind: String(patch.presentationKind)} : undefined,
      });
    }
    if (state === 'running') {
      simState.roleState = 'running';
      simState.phase = 'tool';
      simState.live = {
        ...simState.live,
        phase: 'tool',
        body_updated_at: Date.now(),
        generation: simState.generation,
      };
    }
    bumpState();
    return;
  }
  if (patch.op === 'record_thinking') {
    appendHistoryEntry({
      kind: 'thinking',
      role: 'matrix',
      title: 'matrix',
      text: String(patch.text || ''),
    });
    return;
  }
  if (patch.op === 'record_tool') {
    const callId = patch.callId || ('call-' + Date.now() + '-' + simState.historySeq);
    appendHistoryEntry(
      {
        kind: 'tool',
        role: 'matrix',
        agent_id: SIM_AGENT_ID,
        generation: simState.generation,
        call_id: callId,
        title: String(patch.tool || 'exec_command'),
        summary: String(patch.summary || ''),
        state: patch.state || 'completed',
      },
      {
        input: patch.input || '',
        output: patch.output || '',
      },
    );
    return;
  }
  if (patch.op === 'stream') {
    simState.roleState = patch.roleState || 'running';
    simState.phase = patch.phase || 'body';
    const nextLive = {
      ...simState.live,
      phase: patch.phase || 'body',
      thought: patch.thought ?? simState.live.thought,
      thought_at: patch.phase === 'thinking' ? Date.now() : simState.live.thought_at,
      text: patch.text ?? simState.live.text,
      body_updated_at: Date.now(),
      new_body: patch.newBody === true,
      generation: simState.generation,
    };
    if (patch.phase === 'body' && nextLive.text) {
      nextLive.body_at = Date.now() * 1000;
    }
    simState.live = nextLive;
    bumpState();
    return;
  }
  if (patch.op === 'commit_eyra') {
    const id = patch.id || ('res-eyra-' + Date.now());
    const text = String(patch.text || '');
    const nowIso = new Date().toISOString();
    simState.activities = [];
    const kept = simState.messages.slice(-9);
    simState.messages = [
      ...kept,
      {
        id,
        from: 'matrix',
        to: 'user',
        role: 'matrix',
        generation: simState.generation,
        state: 'completed',
        at: nowIso,
        text,
      },
    ];
    appendHistoryEntry({
      id,
      kind: 'message',
      role: 'matrix',
      title: 'matrix',
      at: nowIso,
      text,
    });
    simState.roleState = 'idle';
    simState.phase = 'settled';
    simState.live = {
      ...simState.live,
      phase: 'settled',
      thought: '',
      text: '',
      new_body: false,
      generation: simState.generation,
    };
    simState.usage.output_tokens += Math.max(90, Math.round(text.length * 1.4));
    simState.usage.samples += 1;
    simState.usage.reported += 1;
    bumpState();
  }
}

function registerResearchIPC() {
  const expose = (method, handler) => {
    ipcMain.handle('workspace:' + method, async (event, args = {}) => {
      try {
        return await handler(args || {}, event);
      } catch (error) {
        return {ok: false, error: String(error?.message || error)};
      }
    });
  };

  expose('bootstrap', async () => ({
    ok: true,
    features: {...releaseFeatures, os_first_ring: true},
    identityPalette,
    snapshot: buildSnapshot({}),
    composer_draft: null,
    composer_draft_error: '',
    profile: readProfile(),
    appearance: readAppearance(),
    attachment_reference_token: 'res-ref-token',
    account: {signedIn: false},
  }));

  expose('snapshot', (p) => buildSnapshot(p));
  expose('profile', () => ({ok: true, profile: readProfile()}));
  expose('appearance', () => readAppearance());
  expose('halo', () => readHalo());
  expose('account', (p) => (p.action === 'status' ? {signedIn: false} : {ok: true, signedIn: false}));
  expose('apps', (p) => (p.action === 'list' ? {ok: true, apps: [], legacyLinkRetired: true} : {ok: true}));
  expose('moduleState', () => ({
    ok: true,
    main_open: true,
    modules: {home: {id: 'home', title: 'Eyra', detached: false, visible: true}},
    order: ['home'],
  }));
  expose('moduleOrder', () => ({ok: true, order: ['home']}));
  expose('moduleAction', () => ({ok: true, modules: {home: {id: 'home', title: 'Eyra', detached: false, visible: true}}, order: ['home']}));
  expose('moduleDetach', () => ({ok: true}));
  expose('moduleDragPreview', () => ({ok: true}));
  expose('moduleMenu', () => '');
  expose('moduleExit', () => ({ok: true}));
  expose('extensionState', () => ({ok: true, windows: []}));
  expose('extensionCatalog', () => ({ok: true}));
  expose('extensionContext', () => ({ok: true}));
  expose('extensionSurface', () => ({ok: true, skipped: true}));
  expose('extensionOpen', () => ({ok: true, placement: 'attached'}));
  expose('extensionDetach', () => ({ok: true}));
  expose('extensionDock', () => ({ok: true}));
  expose('chatLayerPreference', () => ({ok: true, open: true}));
  expose('homeInboxReading', () => ({ok: true, reading: {}}));
  expose('desktopMode', () => ({ok: true, mode: 'home', embedded: true}));
  expose('pagesReady', () => ({ok: true}));
  expose('workspaceShift', () => ({ok: true}));
  expose('foldedSurface', () => ({ok: true}));
  expose('saveComposerDraft', () => ({ok: true}));
  expose('groupDraft', () => ({ok: true, draft: null}));
  expose('composerCloseReady', () => ({ok: true, accepted: true}));
  expose('attachmentReferences', () => ({ok: true}));
  expose('updateReady', () => ({ok: true, ready: false}));
  expose('updateAcknowledge', () => ({ok: true}));
  expose('systemBell', (p) => (p.action === 'count' ? {total: 0, unread: 0} : {ok: true}));
  expose('systemNoticeSurface', () => ({ok: true}));
  expose('systemMessage', () => ({ok: true}));
  expose('tip', () => ({ok: true}));
  expose('settingsObserved', () => ({ok: true}));
  expose('openHome', () => ({ok: true}));
  expose('openEyra', () => ({ok: true}));
  expose('collapseEyra', () => ({ok: true}));
  expose('copyText', (p) => {
    clipboard.writeText(String(p.text || ''));
    return {ok: true};
  });
  expose('messages', () => ({ok: true, messages: simState.messages, has_more: false}));

  // ── 完整、稳定对齐 history.mjs & HistoryPages 协议（支持 before 游标、page 分页、query 搜索、locate_id 定位） ──
  expose('history', (p) => {
    const query = typeof p.query === 'string' ? p.query.trim().toLowerCase() : '';
    let rows = simState.historyEntries;
    if (query) {
      rows = rows.filter(r =>
        String(r.text || '').toLowerCase().includes(query) ||
        String(r.summary || '').toLowerCase().includes(query) ||
        String(r.title || '').toLowerCase().includes(query)
      );
    }
    const limit = Math.max(1, Number(p.limit) || 30);

    // 1) 按 locate_id 定位
    if (p.locate_id) {
      const idx = rows.findIndex(r => r.id === p.locate_id);
      if (idx < 0) return {ok: true, entries: [], total: rows.length, page: 1, pages: 1, located: false, indexing: false};
      const pages = Math.max(1, Math.ceil(rows.length / limit));
      const page = Math.floor(idx / limit) + 1;
      const start = (page - 1) * limit;
      return {
        ok: true,
        entries: rows.slice(start, start + limit),
        total: rows.length,
        page,
        pages,
        has_more: page > 1,
        before: rows[start]?.sort_key || '',
        located: true,
        indexing: false,
      };
    }

    // 2) 按 before 游标向前翻页
    if (p.before) {
      const older = rows.filter(r => r.sort_key < String(p.before));
      const slice = older.slice(-limit);
      return {
        ok: true,
        entries: slice,
        total: rows.length,
        page: 1,
        pages: Math.max(1, Math.ceil(rows.length / limit)),
        has_more: older.length > slice.length,
        before: slice[0]?.sort_key || '',
        indexing: false,
      };
    }

    // 3) 按页码或默认最新页
    const total = rows.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Number.isSafeInteger(p.page) && p.page > 0 ? Math.min(pages, p.page) : pages;
    const start = (page - 1) * limit;
    const slice = rows.slice(start, start + limit);
    return {
      ok: true,
      entries: slice,
      total,
      page,
      pages,
      has_more: page > 1,
      before: slice[0]?.sort_key || '',
      indexing: false,
    };
  });

  // ── 完整、稳定对齐 receipt-reader.mjs 分页偏移协议（支持任意 input_offset/output_offset，避免偏移校验报错） ──
  expose('receipt', (p) => {
    const rec = simState.receipts.get(String(p.id || '')) || {
      input: '(工具调用参数)',
      output: '(已完成，无附加输出)',
      state: 'completed',
    };
    const inBuf = Buffer.from(rec.input, 'utf8');
    const outBuf = Buffer.from(rec.output, 'utf8');
    const inOff = Math.min(inBuf.length, Math.max(0, Number(p.input_offset) || 0));
    const outOff = Math.min(outBuf.length, Math.max(0, Number(p.output_offset) || 0));
    return {
      ok: true,
      input: inBuf.subarray(inOff).toString('utf8'),
      output: outBuf.subarray(outOff).toString('utf8'),
      input_size: inBuf.length,
      output_size: outBuf.length,
      next_input: 0,
      next_output: 0,
      state: rec.state || 'completed',
      receipt_version: 'res-v1',
    };
  });

  expose('sessions', () => ({ok: true, tasks: [{id: SIM_SESSION_ID, title: 'Eyra', state: simState.roleState}]}));
  expose('openSession', () => buildSnapshot({}));
  expose('conversation', (p) => {
    if (p.action === 'contacts' || p.action === 'programs' || p.action === 'groups') return [];
    if (p.action === 'session_usage') return {ok: true, sessions: []};
    if (p.action === 'models') return {ok: true, models: [{id: 'res-eyra', name: simState.modelName, model: simState.modelName}]};
    return {ok: true};
  });
  expose('onboard', (p) => (p.action === 'pool' ? {ok: true, models: [], connections: [], roles: {}} : {ok: true, ready: true}));

  expose('send', async (p) => {
    const request_id = typeof p.request_id === 'string' && p.request_id ? p.request_id : crypto.randomUUID();
    const text = String(p.message || '').trim();
    if (!text) return {ok: false, error: '消息不能为空', send_rejection: {code: 'not_admitted', task_id: SIM_SESSION_ID, request_id}};
    startNewUserTurn(request_id, text);
    if (win && !win.isDestroyed()) {
      const payload = JSON.stringify({requestId: request_id, text, generation: simState.generation});
      win.webContents.executeJavaScript(`window.__eyraSim?.onRealUserSend?.(${payload})`).catch(() => {});
    }
    return {ok: true, accepted: true, request_id, id: request_id, task_id: SIM_SESSION_ID, generation: simState.generation};
  });

  expose('sendReceipt', (p) => ({
    ok: true,
    accepted: simState.messages.some(m => m.id === p.request_id) || simState.historyEntries.some(e => e.id === p.request_id),
    request_id: String(p.request_id || ''),
  }));

  expose('cancel', async () => {
    simState.roleState = 'idle';
    simState.phase = 'settled';
    simState.live.phase = 'settled';
    bumpState();
    if (win && !win.isDestroyed()) {
      win.webContents.executeJavaScript(`window.__eyraSim?.stopSimulation?.()`).catch(() => {});
    }
    return {ok: true};
  });

  expose('minimizeWindow', () => {
    win?.minimize();
    return {ok: true};
  });
  expose('toggleMaximize', () => {
    if (!win) return {ok: true, maximized: false};
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return {ok: true, maximized: win.isMaximized()};
  });
  expose('closeWindow', () => {
    win?.close();
    return {ok: true};
  });
  expose('reload', () => {
    win?.webContents.reload();
    return {ok: true};
  });

  expose('notice', (p) => {
    if (p && p.id === '__eyra_sim_sync__') {
      try {
        applySimSync(JSON.parse(String(p.text || '{}')));
      } catch {}
    }
    return {ok: true};
  });

  const noopChannels = [
    'hub', 'sessionModel', 'sessionModelMenu', 'context', 'runtimePrompts', 'builtinRole',
    'appsMenu', 'deskPreview', 'programProjection', 'openLinkApp', 'linkDeviceCode', 'openOfficeCanvas',
    'remoteLink', 'feedback', 'saveProfile', 'chooseAvatar', 'chooseBackground', 'themeLibrary',
    'chooseAttachments', 'stageAttachmentPaths', 'stageAttachmentBytes', 'stageFileBytes', 'imageLibrary',
    'attachmentMedia', 'greet', 'document', 'diary', 'documentState', 'terminals',
    'terminalRead', 'terminalInput', 'terminalResize', 'toolImage', 'artifact', 'browserReference',
    'browserStatus', 'browserSurface', 'browserUser', 'humanReply', 'askReply', 'withdraw', 'retryChat',
    'prompts', 'savePrompt', 'restorePrompt', 'restoreAllPrompts', 'undoPrompt', 'selfcheck',
    'pickProject', 'activity', 'acknowledge', 'control', 'controlStatus', 'controlSurface', 'linkStatus',
    'openLink', 'conversationAttachment', 'conversationOpen', 'conversationMenu',
  ];
  for (const ch of noopChannels) {
    expose(ch, () => ({ok: true}));
  }
}

function registerProtocols() {
  for (const scheme of ['aieyra-theme', 'aieyra-resource', 'iiimage-asset']) {
    try {
      protocol.handle(scheme, () => new Response('', {status: 404}));
    } catch {}
  }
}

async function injectResearchUI(targetWin) {
  const cssPath = path.join(__dirname, 'eyra-tool-stream.css');
  const jsPath = path.join(__dirname, 'eyra-tool-stream.mjs');
  await targetWin.webContents.insertCSS(fs.readFileSync(cssPath, 'utf8'));
  const jsUrl = pathToFileURL(jsPath).href;
  await targetWin.webContents.executeJavaScript(`
    (async () => {
      for (let i = 0; i < 80; i++) {
        const anchor = document.getElementById('status-anchor');
        const eyra = document.getElementById('eyra-trigger');
        const msg = document.getElementById('message');
        if (anchor?.dataset.ready === 'true' && eyra && msg && !msg.disabled) break;
        await new Promise(r => setTimeout(r, 100));
      }
      const mod = await import(${JSON.stringify(jsUrl)});
      if (typeof mod.mountEyraToolStreamLab === 'function') {
        window.__eyraSim = mod.mountEyraToolStreamLab({
          autoScenario: ${JSON.stringify(AUTO_SCENARIO)},
          captureMode: ${JSON.stringify(Boolean(CAPTURE_DIR))},
        });
      }
    })();
  `);
}

async function runAutomatedCapture(targetWin) {
  fs.mkdirSync(CAPTURE_DIR, {recursive: true});
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const snap = async (filename) => {
    await sleep(360);
    const img = await targetWin.webContents.capturePage();
    fs.writeFileSync(path.join(CAPTURE_DIR, filename), img.toPNG());
  };

  await sleep(650);
  // 1. 单条消息自然居顶（验证顶部空间充分利用，不被硬推到底部）
  const chatBaseline = await targetWin.webContents.executeJavaScript(`
    (() => {
      const topbar = document.getElementById('status-anchor')?.getBoundingClientRect();
      const conv = document.getElementById('conversation')?.getBoundingClientRect();
      const em = document.getElementById('emergence')?.getBoundingClientRect();
      const eyra = document.getElementById('eyra-trigger')?.getBoundingClientRect();
      const statusEl = document.getElementById('eyra-work-status');
      const nameStyle = getComputedStyle(document.getElementById('eyra-name'));
      const voiceStyle = getComputedStyle(document.getElementById('voice'));
      return {
        eyraSizeInChat: eyra ? Math.round(eyra.width) : 0,
        eyraNameFontSizeInChat: nameStyle.fontSize,
        assistantFontFamily: voiceStyle.fontFamily,
        singleTopOffsetFromTopbar: (eyra && topbar) ? Math.round(eyra.top - topbar.bottom) : -1,
        singleMessageAtTop: Boolean(em && conv && (em.top - conv.top) <= 32),
        homeStatusText: statusEl ? statusEl.textContent : '',
      };
    })();
  `);
  await snap('01-single-message-at-top.png');

  // 2. 第二条消息自然往下累积 + 纤细纯白流式光标（有空间不拱走第一条）
  await targetWin.webContents.executeJavaScript(`window.__eyraSim?.runSnapshotScene?.('streaming-caret')`);
  await sleep(650);
  const accumMetrics = await targetWin.webContents.executeJavaScript(`
    (() => {
      const conv = document.getElementById('conversation');
      const firstEntry = document.querySelector('#conversation-content .chat-entry');
      const voice = document.getElementById('voice');
      return {
        scrollTopWithSpareRoom: conv ? Math.round(conv.scrollTop) : -1,
        firstEntryVisibleInViewport: Boolean(firstEntry && conv && firstEntry.getBoundingClientRect().top >= conv.getBoundingClientRect().top),
        voiceHasTypingClass: Boolean(voice && voice.classList.contains('typing')),
      };
    })();
  `);
  await snap('02-natural-accumulate-and-caret.png');

  // 3. 最高顶边锁位工作态（验证 Eyra 头像贴近最高顶边 + 正文字体完全统一 + WebSearch + Plan 再显 + 多行截断 + 零线条）
  await targetWin.webContents.executeJavaScript(`window.__eyraSim?.runSnapshotScene?.('ceiling-locked-work')`);
  await sleep(750);
  await snap('03-ceiling-locked-all-tools.png');

  const workMetrics = await targetWin.webContents.executeJavaScript(`
    (() => {
      const topbar = document.getElementById('status-anchor')?.getBoundingClientRect();
      const eyra = document.getElementById('eyra-trigger')?.getBoundingClientRect();
      const emergence = document.getElementById('emergence')?.getBoundingClientRect();
      const presence = document.getElementById('presence');
      const toolBox = document.getElementById('eyra-stream-viewport')?.getBoundingClientRect();
      const nameStyle = getComputedStyle(document.getElementById('eyra-name'));
      const briefEl = document.querySelector('.eyra-t-brief-text');
      const codeEl = document.querySelector('.eyra-t-code');
      const streamEl = document.querySelector('.eyra-t-stream');
      const icons = [...document.querySelectorAll('.eyra-t-icon')];
      const iconCxList = icons.map(n => Math.round(n.getBoundingClientRect().left + n.getBoundingClientRect().width / 2));
      const eyraCx = eyra ? Math.round(eyra.left + eyra.width / 2) : null;
      const factBodies = [...document.querySelectorAll('.eyra-t-fact-body')].map(n => Math.round(n.getBoundingClientRect().left));
      const factLeftDrift = factBodies.length ? Math.max(...factBodies) - Math.min(...factBodies) : 0;
      const clippedStreams = [...document.querySelectorAll('.eyra-t-stream[data-clipped="true"]')].length;
      const expandHints = [...document.querySelectorAll('.eyra-t-clip-hint:not([hidden])')].length;
      return {
        ceilingLocked: document.body.dataset.eyraCeiling === 'locked',
        eyraSizeInWork: eyra ? Math.round(eyra.width) : 0,
        eyraNameFontSizeInWork: nameStyle.fontSize,
        eyraGapFromTopbarInWork: (eyra && topbar) ? Math.round(eyra.top - topbar.bottom) : -1,
        streamTopBelowEyra: Boolean(toolBox && emergence && toolBox.top >= emergence.bottom - 2),
        toolRowsCount: document.querySelectorAll('.eyra-t-row').length,
        hasWebSearchTool: Boolean(document.querySelector('.eyra-t-row[data-kind="web"]')),
        hasPlanTool: Boolean(document.querySelector('.eyra-t-row[data-kind="plan"]')),
        clippedStreams,
        expandHints,
        toolBriefFontFamily: briefEl ? getComputedStyle(briefEl).fontFamily : '',
        toolCodeFontFamily: codeEl ? getComputedStyle(codeEl).fontFamily : '',
        toolStreamFontFamily: streamEl ? getComputedStyle(streamEl).fontFamily : '',
        presenceStateInShell: presence?.dataset.state || '',
        presenceEffectInShell: presence?.dataset.effect || '',
        maxAxisDelta: (eyraCx != null && iconCxList.length) ? Math.max(...iconCxList.map(cx => Math.abs(cx - eyraCx))) : 0,
        factLeftDrift,
        hasHairlineOrGuide: Boolean(document.querySelector('.eyra-t-hairline')),
        toolBorders: [...document.querySelectorAll('.eyra-t-row, .eyra-t-main, .eyra-t-detail')].filter(el => {
          const cs = getComputedStyle(el);
          return parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0 || parseFloat(cs.borderRightWidth) > 0;
        }).length,
      };
    })();
  `);
  workMetrics.eyraSizeUnchanged = workMetrics.eyraSizeInWork === chatBaseline.eyraSizeInChat;
  workMetrics.eyraNameSizeUnchanged = workMetrics.eyraNameFontSizeInWork === chatBaseline.eyraNameFontSizeInChat;
  workMetrics.toolFontMatchesAssistant =
    workMetrics.toolBriefFontFamily === chatBaseline.assistantFontFamily &&
    workMetrics.toolCodeFontFamily === chatBaseline.assistantFontFamily &&
    workMetrics.toolStreamFontFamily === chatBaseline.assistantFontFamily;

  // 4. 完工退场 + 双击头像打开稳定历史面板
  await targetWin.webContents.executeJavaScript(`window.__eyraSim?.runSnapshotScene?.('settled-final')`);
  await sleep(600);
  await snap('04-settled-clean-chat.png');

  await targetWin.webContents.executeJavaScript(`
    (() => {
      document.getElementById('eyra-trigger')?.dispatchEvent(new MouseEvent('dblclick', {bubbles: true, cancelable: true, detail: 2}));
    })();
  `);
  await sleep(800);
  await snap('05-stable-history-panel.png');

  const historyMetrics = await targetWin.webContents.executeJavaScript(`
    (() => {
      const panel = document.getElementById('panel');
      return {
        panelOpen: Boolean(panel && !panel.hidden),
        historyTurns: document.querySelectorAll('#panel-content .hx-turn').length,
        historySteps: document.querySelectorAll('#panel-content .hx-step').length,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
        consoleErrors: window.__eyraSimErrors || [],
      };
    })();
  `);

  fs.writeFileSync(
    path.join(CAPTURE_DIR, 'sim-audit.json'),
    JSON.stringify({chatBaseline, accumMetrics, workMetrics, historyMetrics}, null, 2),
    'utf8',
  );
  app.quit();
}

function createWindow() {
  nativeTheme.themeSource = 'dark';
  const available = screen.getPrimaryDisplay().workAreaSize;
  const startWidth = Math.round(Math.min(available.width * 0.9, (available.height * 0.9 * 16) / 9, Math.max(1280, available.width * 0.6)));
  const minWidth = Math.min(960, available.width);
  const minHeight = Math.min(600, available.height);

  win = new BrowserWindow({
    width: CAPTURE_DIR ? 1320 : Math.max(minWidth, startWidth),
    height: CAPTURE_DIR ? 840 : Math.max(minHeight, Math.round((startWidth * 9) / 16)),
    minWidth,
    minHeight,
    resizable: true,
    show: false,
    title: 'Aieyra OS · 研发模式（Eyra 默认状态实验台）',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    icon: path.join(OS_ROOT, 'Client', 'Desktop', 'assets', 'programs', 'home.ico'),
    titleBarStyle: 'hidden',
    frame: false,
    webPreferences: {
      preload: REAL_PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      offscreen: OFFSCREEN,
    },
  });

  win.webContents.setWindowOpenHandler(() => ({action: 'deny'}));
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  win.webContents.once('did-finish-load', async () => {
    try {
      await win.webContents.executeJavaScript(`window.__eyraSimErrors = []; window.addEventListener('error', e => window.__eyraSimErrors.push(e.message)); window.addEventListener('unhandledrejection', e => window.__eyraSimErrors.push(String(e.reason)));`);
      await injectResearchUI(win);
      if (!OFFSCREEN) {
        win.show();
        win.focus();
      }
      if (CAPTURE_DIR) {
        await runAutomatedCapture(win);
      }
    } catch (err) {
      process.stderr.write('Research mode init error: ' + (err?.stack || err) + '\n');
      if (CAPTURE_DIR) {
        fs.mkdirSync(CAPTURE_DIR, {recursive: true});
        fs.writeFileSync(path.join(CAPTURE_DIR, 'sim-error.txt'), String(err?.stack || err), 'utf8');
        app.exit(1);
      }
    }
  });

  win.loadURL(pathToFileURL(REAL_INDEX_HTML).href);
}

app.whenReady().then(() => {
  registerProtocols();
  registerResearchIPC();
  createWindow();
});

app.on('window-all-closed', () => app.quit());
