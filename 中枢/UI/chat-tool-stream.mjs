// <AI-CHAIN v1>
// Owner: 中枢/UI
// AI-NODE: ui.chat-stream | 共用物理聊天流与纯白零线工具涌现引擎 | createChatToolStream, classifyToolKind | appearance.halo, appearance.reduced, eyra.workflow
// Impact: node 中枢/AIDEBUG/hub.mjs impact ui.chat-stream
// Rules: Eyra 首页与所有联系人/新建 Agent 会话统一复用，不重复造轮子；遵循《07-Aieyra-OS-风格审美与动效协约.md》。
// </AI-CHAIN>

import {reconcilePresentation} from '../../核心/OS/Tool/presentation/retained-dom.mjs';
import {activityData} from '../../核心/OS/Tool/presentation/receipt.mjs';
import {createRoleRing,paintRoleRing,applyContactEffects} from './role-identity.mjs';

const ceilingOwners = new WeakMap();
function updateCeilingOwnership(body, token, locked) {
  if (!body?.dataset) return;
  let owners = ceilingOwners.get(body);
  if (!owners) {
    owners = new Set();
    ceilingOwners.set(body, owners);
  }
  if (locked) owners.add(token);
  else owners.delete(token);
  body.dataset.aieyraCeiling = owners.size > 0 ? 'locked' : 'free';
}

export const TOOL_ICON_GLYPHS = Object.freeze({
  operations: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7.5 15.5v-3m4.5 3v-7m4.5 7v-5"/>',
  settings: '<path d="M4.5 8.5H8m4 0h7.5M4.5 15.5H12m4 0h3.5"/><circle cx="10" cy="8.5" r="2"/><circle cx="14" cy="15.5" r="2"/>',
  read: '<path d="M6.5 4.5h7l4 4v11h-11z"/><path d="M13.5 4.5v4h4"/><path d="M9.5 12h5"/><path d="M9.5 15h3.5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5"/><path d="m14.5 14.5 4 4"/>',
  shell: '<path d="m6 8.5 4 3.5-4 3.5"/><path d="M12 15.5h6"/>',
  patch: '<path d="M7 4.5h7l4 4v11H7z"/><path d="M10.5 12.5h4"/><path d="M12.5 10.5v4"/>',
  image: '<rect x="4.5" y="5.5" width="15" height="13" rx="2"/><circle cx="9.2" cy="9.8" r="1.2"/><path d="m6 16 3.5-3.5 2.8 2.8 2.2-2.2 3.5 3.2"/>',
  web: '<circle cx="12" cy="12" r="7.5"/><path d="M4.8 12h14.4"/><path d="M12 4.5c2.2 2.2 2.2 12.8 0 15"/><path d="M12 4.5c-2.2 2.2-2.2 12.8 0 15"/>',
  plan: '<path d="M9 7.5h9"/><path d="M9 12h7.5"/><path d="M9 16.5h8.5"/><circle cx="5.8" cy="7.5" r="0.9"/><circle cx="5.8" cy="12" r="0.9"/><circle cx="5.8" cy="16.5" r="0.9"/>',
  ask: '<path d="M5 6.5h14v8.5H10l-3.8 3v-3H5z"/><path d="M9.5 10.8h5"/>',
  prompt: '<path d="M7 15.5a4 4 0 0 1 .4-8 5 5 0 0 1 9.5 1.5A3.5 3.5 0 0 1 17 16H7.5"/><path d="m11 12 2 2 4-4"/>',
  batch: '<rect x="5" y="5" width="6" height="6" rx="1.4"/><rect x="13" y="5" width="6" height="6" rx="1.4"/><rect x="5" y="13" width="6" height="6" rx="1.4"/><rect x="13" y="13" width="6" height="6" rx="1.4"/>',
  thought: '<path d="M9 17.5h6"/><path d="M10 20h4"/><path d="M8.5 14a5.5 5.5 0 1 1 7 0c-.9.7-1.4 1.3-1.4 2.2h-4.2c0-.9-.5-1.5-1.4-2.2Z"/>',
  prose: '<path d="M5.5 7.5h13"/><path d="M5.5 12h10.5"/><path d="M5.5 16.5h7.5"/>',
  doctor: '<path d="M4.5 12h3.5l2-5 3.5 10 2-5h4"/>',
  topology: '<circle cx="6.5" cy="7" r="2"/><circle cx="17.5" cy="7" r="2"/><circle cx="12" cy="17" r="2"/><path d="M8.3 8.1 10.9 15.2M15.7 8.1 13.1 15.2M8.5 7h7"/>',
  camera: '<path d="M4.5 8.5V6a1.5 1.5 0 0 1 1.5-1.5h2.5M15.5 4.5H18A1.5 1.5 0 0 1 19.5 6v2.5M19.5 15.5V18a1.5 1.5 0 0 1-1.5 1.5h-2.5M8.5 19.5H6A1.5 1.5 0 0 1 4.5 18v-2.5"/><circle cx="12" cy="12" r="2.2"/>',
  sandbox: '<path d="M12 4.5 18.5 8v8L12 19.5 5.5 16V8Z"/><path d="M12 12 18.5 8M12 12 5.5 8M12 12v7.5"/>',
  wire: '<path d="M5 8.5h14l-3-3M19 15.5H5l3 3"/>',
  link: '<path d="M10 14a3.5 3.5 0 0 0 5 0l2.2-2.2a3.5 3.5 0 0 0-5-5L11 8"/><path d="M14 10a3.5 3.5 0 0 0-5 0l-2.2 2.2a3.5 3.5 0 0 0 5 5L13 16"/>',
});

const DONE_STATES = new Set(['completed', 'exited', 'done']);
const FAIL_STATES = new Set(['failed', 'timed_out', 'interrupted', 'interrupted_unknown', 'error', 'rejected', 'nonzero_exit', 'cancelled', 'persistence_failed', 'blocked']);
const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
const ownerOf=op=>JSON.stringify([op.member||op.member_id||op.agent||op.actor_id||'',op.generation||0]);
const timeMs = value => {
  if (value == null || value === '') return 0;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return 0;
    return value > 1e14 ? value / 1000 : value;
  }
  const s = String(value).trim();
  if (!s) return 0;
  const n = Number(s);
  if (Number.isFinite(n) && n > 0) return n > 1e14 ? n / 1000 : n;
  const parsed = Date.parse(s);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};
function displayOperation(op){
  if(!op.preview)return op;
  const data=activityData(op);
  const preview=data.result&&typeof data.result==='object'?{...data,...data.result}:data;
  return preview===op.preview?op:{...op,preview};
}

export function isCompactionOperation(op) {
  if (!op || typeof op !== 'object') return false;
  const tool = String(op.tool || '').toLowerCase();
  const action = String(op.action || '').toLowerCase();
  const id = String(op.id || op.call_id || '').toLowerCase();
  return tool === 'compact' || (tool === 'memory' && action === 'compact') || id.startsWith('compaction:');
}

export function classifyToolKind(op = {}) {
  const tool = String(op.tool || '').toLowerCase();
  const action = String(op.action || '').toLowerCase();
  if (tool === 'settings') return 'settings';
  if (tool === 'operations_canvas') return 'operations';
  const cmd = String(op.command || op.input?.cmd || op.input?.command || '').trim();
  if (tool === 'center_doctor' || tool === 'center_observe_live') return 'doctor';
  if (tool === 'center_map_query' || tool === 'center_knowledge' || tool === 'center_plan_verify' || tool === 'knowledge_propose') return 'topology';
  if (tool === 'center_board_view') return 'camera';
  if (tool === 'sandbox_lifecycle' || tool === 'sandbox_interact' || tool === 'center_run_verify' || tool === 'center_diff_evidence') return 'sandbox';
  if (tool === 'wire_gateway_audit') return 'wire';
  if (tool === 'center_link_report' || tool === 'center_delegate' || tool === 'link' || tool === 'core_link' || tool === 'delegate_task' || tool === 'agents' || tool === 'team' || tool === 'link_query' || tool === 'link_replay') return 'link';
  if (tool === 'update_plan') return 'plan';
  if (tool === 'dynamic_prompt' || tool === 'edit_dynamic_prompt') return 'prompt';
  if (tool === 'apply_patch' || tool === 'edit_file') return 'patch';
  if (tool === 'read_file') return 'read';
  if (tool === 'grep_search' || tool === 'glob_files') return 'search';
  if (tool === 'view_image' || tool === 'image' || (tool === 'canvas' && action === 'view')) return 'image';
  if (tool === 'web_search' || tool === 'browser') return 'web';
  if (tool === 'ask_user' || tool === 'human') return 'ask';
  if (tool === 'project') {
    if (action === 'search') return 'search';
    if (action === 'read' || action === 'memory_read') return 'read';
    return 'read';
  }
  if (tool === 'exec_command' || tool === 'terminal' || tool === 'use_terminal' || tool === 'write_stdin' || tool === 'read_shell_output') {
    if (/^(rg|grep|findstr|select-string)\b/i.test(cmd)) return 'search';
    if (/^(cat|head|tail|get-content|gc|type)\b/i.test(cmd)) return 'read';
    return 'shell';
  }
  return 'shell';
}

function makeToolIcon(doc, kind) {
  const icon = doc.createElement('div');
  icon.className = 'aieyra-t-icon';
  icon.dataset.kind = kind;
  icon.innerHTML = `
    <svg class="t-ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle class="t-edge" cx="18" cy="18" r="15.5"/>
      <circle class="t-flow" cx="18" cy="18" r="15.5" pathLength="100"/>
    </svg>
    <svg class="t-glyph" viewBox="0 0 24 24" aria-hidden="true">
      ${TOOL_ICON_GLYPHS[kind] || TOOL_ICON_GLYPHS.shell}
    </svg>
  `;
  return icon;
}

function shortFileName(p) {
  const raw = String(p || '').trim();
  if (!raw) return '';
  const parts = raw.split(/[\\/]+/).filter(Boolean);
  return parts.length >= 2 ? `${parts[parts.length - 2]}/${parts[parts.length - 1]}` : (parts[0] || raw);
}

function imageTarget(op) {
  const data = op.preview?.result || op.preview || op.data || {};
  const paths = Array.isArray(data.paths) && data.paths.length ? data.paths : op.targets;
  if (Array.isArray(paths) && paths.length > 1) return String(paths.length) + ' 张';
  const raw = (Array.isArray(paths) && paths[0]) || data.path || data.file || op.path || op.file || op.safe_target;
  if (typeof raw !== 'string' || /^data:/i.test(raw.trim())) return '';
  const name = raw.split(/[\\/]/).pop().replace(/[\r\n\t]+/g,' ').trim();
  if (/^[a-f\d]{64}(?:\.[a-z0-9]+)?$/i.test(name)) return '';
  return truncateInline(name, 28);
}

const operationLabels=new Map(Object.entries({
 tool_guide:'查阅工具说明',read:'读取运营画布',add_project:'创建运营项目',update_project:'调整运营项目',add_widget:'添加画布区块',
 update_widget:'编辑画布区块',move_widget:'移动画布区块',remove_widget:'移除画布区块',
 read_rows:'读取区块记录',replace_rows:'更新区块数据',run_action:'执行区块操作',undo_module:'切回上个版本',
 publish_module:'发布项目区块',setup_server:'配置服务器状态面板'
}));
function operatorBrief(item){
 if(item.state==='completed'&&item.preview?.pending==='attach')return '关联服务器';
 if(item.state==='completed'&&item.preview?.pending==='sample')return '只读采样';
 return operationLabels.get(item.action)||'操作运营画布';
}
const PRIVACY_LOCKED_TOOLS = new Set(['settings', 'browser', 'operations_canvas']);
const INTERNAL_ACTIVITY_ID_RE = /^(?:[a-z][a-z0-9]*[-_])?[0-9a-f]{12,}$/i;
const RAW_TOOL_OR_NOISE_RE = /^(exec_command|apply_patch|edit_file|read_file|grep_search|glob_files|web_search|view_image|update_plan|project|project_map|terminal|use_terminal|write_stdin|read_shell_output|link|core_link|agents|delegate_task|team|toolbox|settings|browser|operations_canvas|ask_user|human|center_doctor|center_observe_live|center_map_query|center_board_view|center_knowledge|center_plan_verify|center_link_report|center_delegate|sandbox_lifecycle|sandbox_interact|center_run_verify|wire_gateway_audit|center_diff_evidence|knowledge_propose|dispatch|task_result|task_cancel|projects|inbox|status|wait|call|查看工位|正在操作|处理|运行|查看)$/i;

const linkLabels = new Map(Object.entries({
  dispatch: '委派执行者',
  task_result: '等待执行结果',
  task_cancel: '取消委派任务',
  projects: '核对项目与执行状态',
  inbox: '查看协作消息',
  send: '发送协作消息',
  plan: '核对共享计划',
  status: '查看工位状态',
  registry: '查看工位花名册',
  knowledge: '查阅项目共识与地图',
  post: '发布协作消息',
  join: '加入协作工位',
  begin: '申领工位范围',
  finish: '释放工位范围',
  list: '查看工位列表',
}));
const delegationLabels = new Map(Object.entries({
  program_send: '派工给程序专员',
  program_result: '等待程序专员结果',
  program_cancel: '停止程序委派',
  link_directory: '查看协作成员',
  link_invite: '邀请协作成员',
  link_send: '委派协作成员',
  link_read: '阅读协作消息',
  link_result: '等待成员结果',
  link_stop: '停止成员任务',
  link_release: '结束成员协作',
  create: '创建专项任务',
  status: '核对任务状态',
  result: '等待任务交付',
  wait: '等待任务进展',
  send: '补充任务指令',
  cancel: '取消任务',
  review: '验收任务成果',
  activity: '查看执行过程',
  events: '查看执行记录',
  list: '查看任务列表',
}));
const POLLING_ACTIONS = Object.freeze({
  link: new Set(['task_result', 'status', 'inbox', 'projects', 'registry', 'list', 'plan']),
  core_link: new Set(['program_result', 'link_result', 'link_read', 'status', 'result', 'wait']),
  agents: new Set(['program_result', 'status', 'result', 'wait', 'activity', 'events', 'list']),
  delegate_task: new Set(['program_result', 'status', 'result', 'wait']),
  team: new Set(['status', 'wait', 'list']),
  browser: new Set(['wait', 'wait_for', 'tabs', 'network_status']),
  image_gen: new Set(['status', 'list']),
  video_gen: new Set(['status', 'list']),
  server: new Set(['status', 'list']),
  center_observe_live: new Set(['overview', 'errors', 'logs', 'health', 'telemetry']),
});
const POLLING_TOOLS = new Set(['read_shell_output', 'wait']);

function cleanBriefCandidate(raw, action = '') {
  const text = String(raw || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (INTERNAL_ACTIVITY_ID_RE.test(text) || RAW_TOOL_OR_NOISE_RE.test(text)) return '';
  if (action && text.toLowerCase() === String(action).toLowerCase()) return '';
  return text.slice(0, 72);
}

function extractCustomBrief(item) {
  if (!item || typeof item !== 'object') return '';
  const tool = String(item.tool || '').toLowerCase();
  if (PRIVACY_LOCKED_TOOLS.has(tool)) return '';
  const action = String(item.action || '').trim();
  for (const field of [item.brief, item.title, item.summary, item.description]) {
    const cleaned = cleanBriefCandidate(field, action);
    if (cleaned) return cleaned;
  }
  return '';
}

function extractSafeStep(step) {
  if (!step || typeof step !== 'object') return null;
  const tool = String(step.tool || '').trim().slice(0, 48);
  if (!tool) return null;
  const out = {tool, state: String(step.state || '').trim().slice(0, 24)};
  const action = String(step.action || '').trim().slice(0, 48);
  if (action) out.action = action;
  if (!PRIVACY_LOCKED_TOOLS.has(tool.toLowerCase())) {
    const title = cleanBriefCandidate(step.title || step.brief || '', action);
    if (title) out.title = title;
  }
  return out;
}

function extractSafeProgress(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const worker = String(raw.worker || '').replace(/\s+/g, ' ').trim().slice(0, 48);
  const phase = String(raw.phase || '').replace(/\s+/g, ' ').trim().slice(0, 32);
  const state = String(raw.state || '').replace(/\s+/g, ' ').trim().slice(0, 32);
  const wait_hint = String(raw.wait_hint || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  const tool_count = Number.isFinite(Number(raw.tool_count)) ? Math.max(0, Math.floor(Number(raw.tool_count))) : 0;
  const requests = Number.isFinite(Number(raw.requests)) ? Math.max(0, Math.floor(Number(raw.requests))) : 0;
  const elapsed_s = Number.isFinite(Number(raw.elapsed_s)) ? Math.max(0, Math.floor(Number(raw.elapsed_s))) : 0;
  const current_step = extractSafeStep(raw.current_step);
  const last_step = extractSafeStep(raw.last_step);
  if (!worker && !phase && !wait_hint && !current_step && !last_step && !tool_count && !elapsed_s) return null;
  const out = {worker, state, phase, tool_count, requests, elapsed_s};
  if (wait_hint) out.wait_hint = wait_hint;
  if (current_step) out.current_step = current_step;
  if (last_step) out.last_step = last_step;
  return out;
}

function formatDurationShort(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (s <= 0) return '';
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60), rem = s % 60;
  return rem ? `${m} 分 ${rem} 秒` : `${m} 分钟`;
}

function phaseDisplayText(phase, state = '') {
  const p = String(phase || state || '').toLowerCase();
  return ({
    thinking: '思考构思中',
    reasoning: '思考构思中',
    body: '整理交付中',
    tool: '正在执行工具',
    waiting: '准备开工',
    queued: '准备开工',
    running: '正在处理',
    waiting_user: '等待你的确认',
    cancelling: '正在停止',
    completed: '已完成交付',
    done: '已完成交付',
    cancelled: '已停止',
    failed: '执行异常',
    timed_out: '执行超时',
  })[p] || (p ? '正在处理' : '');
}

function delegateHaloState(phase, normState, rawState, hasRunningStep) {
  if (!normState || normState === 'done') return 'idle';
  if (normState === 'failed') return 'error';
  if (rawState === 'waiting_user' || phase === 'waiting_user') return 'waiting_user';
  if (hasRunningStep || phase === 'tool') return 'tool';
  if (phase === 'body') return 'body';
  if (phase === 'thinking' || phase === 'reasoning') return 'thinking';
  return 'waiting';
}

export function isPollingOperation(op = {}) {
  const tool = String(op.tool || '').toLowerCase();
  const action = String(op.action || '').toLowerCase();
  if (POLLING_TOOLS.has(tool)) return true;
  const set = POLLING_ACTIONS[tool];
  if (set && (action ? set.has(action) : tool === 'center_observe_live')) return true;
  return false;
}

function summarizeBrief(op, kind) {
  if(kind==='operations'){
    // Only the projected target crosses the overlay boundary. Ignore raw brief and preview text.
    const label=operatorBrief(op),target=safeOperationTarget({targets:[op.safe_target]});
    return target&&!label.includes(target)?label+' · '+target:label;
  }
  const data = op.preview || op.data || {};
  const tool = String(op.tool || '').toLowerCase();
  const action = String(op.action || '').toLowerCase();
  const rawTarget = (Array.isArray(op.targets) && op.targets[0]) || data.path || data.file || op.path || op.file || '';
  const target = kind === 'image' ? imageTarget(op) : shortFileName(rawTarget);
  if (PRIVACY_LOCKED_TOOLS.has(tool)) {
    const vetted = String(op.brief || '').trim();
    if (vetted && !RAW_TOOL_OR_NOISE_RE.test(vetted)) return vetted.split(/\r?\n/)[0].slice(0, 72);
    if (tool === 'settings') return settingsLabels.get(action) || '处理设置';
    if (tool === 'browser') return browserLabels.get(action) || '操作网页';
    return operatorBrief(op);
  }
  const progress = op.progress || extractSafeProgress(data.progress || data.data?.progress);
  if (kind === 'link' && isPollingOperation(op) && progress?.worker) {
    const stepText = progress.current_step?.title || (progress.current_step ? (developmentLabels.get(progress.current_step.tool) || progress.current_step.tool) : '') || phaseDisplayText(progress.phase, progress.state);
    return stepText ? `等待 ${progress.worker} · ${stepText}` : `等待 ${progress.worker} 执行`;
  }
  const explicit = extractCustomBrief(op);
  if (explicit) {
    return explicit;
  }
  if (kind === 'doctor') {
    if (tool === 'center_observe_live') return `实时观测 · ${String(data.aspect || op.action || 'overview')}`;
    const c = data.counts;
    if (c && typeof c === 'object') {
      return `运行态体检 · ${c.critical || 0} 致命 / ${c.degraded || 0} 降级`;
    }
    return '运行态全维体检';
  }
  if (kind === 'topology') {
    if (tool === 'center_knowledge') return '查阅中枢共识与素材库';
    if (tool === 'center_plan_verify') return '规划最小验证集';
    if (tool === 'knowledge_propose') return target ? `修订知识文档 ${target}` : '起草知识库修订';
    const act = String(data.action || op.action || '').trim();
    return target ? `拓扑检索 ${target}${act ? ' · ' + act : ''}` : '查询中枢拓扑与只读源码';
  }
  if (kind === 'camera') {
    const act = String(data.action || op.action || 'focus');
    const firstNode = (Array.isArray(data.node_ids) && data.node_ids[0]) || target;
    return firstNode ? `画板控镜 · ${act} ${firstNode}` : `画板控镜 · ${act}`;
  }
  if (kind === 'sandbox') {
    if (tool === 'center_run_verify') return `隔离验证 · ${String(data.stage || op.action || 'unit')}`;
    if (tool === 'center_diff_evidence') return '生成变更证据报告';
    const sb = data.sandbox_id ? ` ${data.sandbox_id}` : '';
    return `${tool === 'sandbox_interact' ? '隔离沙箱交互' : '隔离沙箱控制'}${sb}`;
  }
  if (kind === 'wire') {
    return `协议线审 · ${String(data.action || op.action || 'audit')}`;
  }
  if (kind === 'link') {
    if (tool === 'center_delegate') return `委派 Vex 沙箱复现 · ${String(op.action || 'send')}`;
    if (tool === 'center_link_report') return data.status === 'relayed' ? '已汇报 Link 协作工位' : '起草 Link 问题报告';
    if (tool === 'link') return linkLabels.get(action) || '协作工位联动';
    if (tool === 'core_link' || tool === 'agents' || tool === 'delegate_task' || tool === 'team') {
      return delegationLabels.get(action) || '协作任务调度';
    }
    if (tool === 'link_query') return '查询协作信息';
    if (tool === 'link_replay') return '回放协作过程';
    return '协作工位联动';
  }
  if (kind === 'read') {
    const span = data.start_line && data.end_line ? `:${data.start_line}-${data.end_line}` : (data.total_lines ? ` (${data.total_lines}行)` : '');
    return target ? `翻看 ${target}${span}` : '读取文件内容';
  }
  if (kind === 'search') {
    const q = String(data.query || data.pattern || '').trim();
    const hits = Number.isFinite(data.total) ? ` · ${data.total} 处` : '';
    return q ? `定位「${q.slice(0, 28)}」${hits}` : '检索工作区文件';
  }
  if (kind === 'patch') {
    const delta = (data.added_lines || data.removed_lines) ? ` (+${data.added_lines || 0} -${data.removed_lines || 0})` : '';
    const syn = data.syntax_check;
    const synTag = syn && syn.checked ? (syn.ok ? ' · 语法通过' : ' · 语法异常') : '';
    return target ? `改写 ${target}${delta}${synTag}` : `写入代码修改${synTag}`;
  }
  if (kind === 'prompt') {
    const action = String(data.action || op.action || '').trim();
    return action === 'list' ? '检查流云提示词' : '调整流云提示词';
  }
  if (kind === 'image') return target ? `查看图片 ${target}` : '查看图片';
  const map = {
    shell: '执行终端命令',
    web: '联网检索信息',
    plan: '更新执行计划',
    ask: '等待你的确认',
    prompt: '调整流云提示词',
    doctor: '运行态体检',
    topology: '中枢拓扑检索',
    camera: '中枢画板控镜',
    sandbox: '隔离沙箱验证',
    wire: '协议网关审计',
    link: '协作工位联动',
  };
  return map[kind] || '正在执行操作';
}

function emotionReaction(op, normState, kind) {
  if (normState === 'running') return '';
  const data = op?.preview || op?.data || {};
  const rawState = String(data.status || op?.state || '').toLowerCase();
  const exitCode = op?.exit_code ?? data?.exit_code;
  const errText = String(op?.error || data?.error || data?.stderr || '').toLowerCase();
  if (rawState === 'timed_out'||rawState==='cancelled'||Number(exitCode)) return '';
  if (normState==='failed'&&/permission|denied|forbidden|拒绝/i.test(errText)) return '权限受限';
  if (kind === 'search' && Number(data?.total) === 0) return '无匹配项';
  return '';
}

// A batch renders these fields only. Cache the same projection that paints
// the list so secondary actions cannot go stale or retain full previews.
export function sameBatch(previous,batch) {
  if (!previous || previous.state!==batch.state || previous.brief!==batch.brief ||
      previous.reaction!==batch.reaction || previous.meta!==batch.meta || previous.rows.length!==batch.rows.length) return false;
  return batch.rows.every(({key,kind,state,label,meta},i)=>{
    const row=previous.rows[i];
    return row.key===key&&row.kind===kind&&row.state===state&&row.label===label&&row.meta===meta;
  });
}

function canvasReadBatch(ops) {
  return ops.length>1 && ops.every(op=>op.tool==='canvas' && op.action==='view');
}

export function projectBatch(ops) {
  let running=0,failed=0;
  const rows=ops.map(op=>{
    const kind=classifyToolKind(op);
    const state=normalizeState(op.state,op);
    if(state==='running')running++;
    if(state==='failed')failed++;
    return {key:op.call_id||op.id,kind,state,label:summarizeBrief(op,kind),meta:stateMetaText(op,state,kind)};
  });
  // A version digit can equal the batch size. The first image identifies
  // only its own detail row, never the outcome of the whole group.
  if(canvasReadBatch(ops)){
    const total=rows.length;
    return {rows,brief:'查看画布图片 · '+total+' 项',state:running?'running':failed?'failed':'done',
      reaction:'',meta:running?'已完成 '+(total-running)+'/'+total:'已读取 '+(total-failed)+'/'+total};
  }
  const explicit = ops.map(o => String(o.brief || '').trim()).find(b => b && !/^(exec_command|apply_patch|edit_file|read_file|grep_search|glob_files|web_search|view_image|update_plan)$/i.test(b));
  const files = [...new Set(ops.flatMap(o => {
    if (classifyToolKind(o) === 'image') return imageTarget(o);
    const d = o.preview || o.data || {};
    const list = Array.isArray(o.targets) && o.targets.length ? o.targets : [d.path || d.file || o.path || ''];
    return list.map(shortFileName).filter(Boolean);
  }))];
  const kinds = new Set(rows.map(row=>row.kind));
  let head = explicit ? explicit.split(/\r?\n/)[0].slice(0, 56) : '';
  if (!head) {
    if (kinds.size === 1 && kinds.has('read')) head = `并行读取 ${files.slice(0, 3).join('、') || ops.length + ' 份文件'}${files.length > 3 ? ` 等 ${files.length} 个文件` : ''}`;
    else if (kinds.size === 1 && kinds.has('search')) head = `并行检索 ${ops.length} 组关键词`;
    else if (kinds.size === 1 && kinds.has('patch')) head = `并行修改 ${files.slice(0, 3).join('、') || ops.length + ' 处代码'}`;
    else head = `并行推进 ${ops.length} 项操作${files.length ? ' · ' + files.slice(0, 2).join('、') : ''}`;
  } else if (ops.length > 1 && !head.includes(String(ops.length))) {
    head = `${head} · 并行 ${ops.length} 项`;
  }
  return {rows,brief:head,state:running?'running':failed?'failed':'done',
    reaction:!running&&failed?`${failed} 项异常`:'',
    meta:running?`${ops.length-running}/${ops.length}`:failed?'部分未通过':'完成'};
}

// 设置回执可能含连接参数、提示词和命令输出。聊天仅展示动作名和执行状态。
const settingsLabels=new Map(Object.entries({
 overview:'查看设置总览',schema:'查看可配置项',global:'核对全局设置',inspect:'读取当前设置',verify:'核对设置版本',
 validate:'预检设置变更',apply:'保存设置',restore:'还原设置',history:'查看修改记录',diagnostics:'诊断配置',
 models:'查看模型',roles:'查看角色配置',connections:'查看连接',requests:'查看请求记录'
}));
const mapLabels=new Map(Object.entries({survey:'扫描项目',board:'查看项目地图',impact:'分析文件影响',note:'记录调查依据',find:'查找项目入口',verify:'核对文件版本',probe:'检索项目',expand:'复读文件',ledger:'查看调查记录'}));
const developmentLabels=new Map(Object.entries({
 read_file:'读取文件',edit_file:'编辑文件',apply_patch:'修改文件',glob_files:'查找文件',grep_search:'检索内容',
 exec_command:'执行命令',terminal:'执行命令',write_stdin:'继续命令',read_shell_output:'读取输出',
 update_plan:'更新计划',work_computer:'检查工作环境',view_image:'查看图片'
}));
const browserLabels=new Map(Object.entries({
 tabs:'查看标签页',open:'打开网页',navigate:'访问网页',back:'返回上一页',forward:'前进一页',reload:'刷新页面',
 click:'点击页面元素',type:'填写网页',fill:'填写网页',input:'填写网页',press:'操作键盘',select:'选择选项',
 scroll:'滚动网页',drag:'拖动页面元素',hover:'查看页面元素',snapshot:'查看网页',read:'读取网页',find:'查找页面元素',
 screenshot:'查看页面截图',network:'检查网络请求',close:'关闭标签页',switch:'切换标签页',wait:'等待页面更新',
 inspect:'检查网页元素',point:'定位页面元素',double_click:'双击页面元素',key:'操作键盘',crop:'查看局部截图',
 network_start:'开始观察网络请求',network_status:'查看网络请求',network_stop:'停止观察网络请求',
 wait_for:'等待页面元素',activate:'切换标签页',handoff:'交还浏览器控制',focus:'聚焦页面元素',extract:'提取页面内容',
 resize:'调整浏览器窗口',history:'查看浏览记录',tab:'查看标签页',goto:'访问网页',search:'搜索网页'
}));
const programNames=new Map(Object.entries({
 settings:'设置',link:'Link',center:'中枢',browser:'浏览器',operations:'运营',workspace:'Workspace',executor:'Workspace',
 coding:'编程',servers:'服务器',contacts:'联系人'
}));
const otherLabels=new Map(Object.entries({
 ask_user:'等待回复',human:'等待回复',web_search:'搜索网页',image:'处理图片',project:'检查项目',
 use_terminal:'执行命令',link:'协作工位联动',core_link:'协作任务调度',agents:'专项协作',delegate_task:'委派专项任务',team:'团队协作',
 link_query:'查询协作信息',link_replay:'回放协作过程',
 operations:'检查运营数据',workspace:'检查工作区',dynamic_prompt:'查看角色提示',edit_dynamic_prompt:'更新角色提示'
}));

function safeOperationTarget(item){
 const data=item.preview?.result||item.preview||item.data||{};
 const raw=(Array.isArray(item.targets)&&item.targets[0])||data.widget_title||data.project_name||data.title||data.path||data.file||item.path||'';
 const cleaned=shortFileName(raw).replace(/[\r\n\t]+/g,' ').trim();
 return cleaned?cleaned.slice(0,28):'';
}
// A receipt may arrive again after its final response. Reconcile before
// grouping it or choosing the compact line, without mixing actors or turns.
function receiptStamp(op){
 const value=op.updated_at||op.finished_at||op.started_at||op.ts;
 if(!value)return 0;
 return timeMs(value)||(typeof value==='string'?Date.parse(value)||0:0);
}
function reconcileOperations(rows){
 const seen=new Map(),out=[];
 for(const op of rows){
  if(!op||op.hidden||isCompactionOperation(op))continue;
  const id=op.call_id||op.id;
  if(!id){out.push(op);continue;}
  const key=JSON.stringify([op.session_id||op.session||'',op.member||op.member_id||op.agent||op.actor_id||'',op.generation,id]);
  const slot=seen.get(key);
  if(slot===undefined){seen.set(key,out.length);out.push(op);continue;}
  const previous=out[slot],a=Number(previous.receipt_version),b=Number(op.receipt_version);
  if(Number.isSafeInteger(a)&&a>0&&Number.isSafeInteger(b)&&b>0&&a!==b){
   if(b>a)out[slot]=op;
   continue;
  }
  const before=normalizeState(previous.state,displayOperation(previous)),after=normalizeState(op.state,displayOperation(op));
  if(after==='running'&&before!=='running')continue;
  if(before!=='running'&&after!=='running'){
   const x=receiptStamp(previous),y=receiptStamp(op);
   if(x&&y&&y<x)continue;
   if(before==='failed'&&after==='done'&&!(x&&y>x))continue;
  }
  out[slot]=op;
 }
 return out;
}
export function summarizeToolTicker(ops=[]){
 const visible=reconcileOperations(Array.isArray(ops)?ops:[]).map(displayOperation);
 if(!visible.length)return null;
 const list=visible.map((op,index)=>{
  const member=op.member||op.member_id||op.agent||op.actor_id||'';
  const key=JSON.stringify([member,op.generation,op.call_id||op.id||index]);
  const kind=classifyToolKind(op);
  const state=normalizeState(op.state,op);
  const brief=summarizeBrief(op,kind);
  const meta=stateMetaText(op,state,kind);
  const ts=receiptStamp(op);
  return {
   id:String(op.call_id||op.id||key),
   key,kind,state,brief,meta,member,
   memberName:String(op.member_name||op.name||'').trim(),
   ts
  };
 });
 const failed=list.filter(r=>r.state==='failed');
 const running=list.filter(r=>r.state==='running');
 // Prefer active running call, then the most recent operation so completed
 // subsequent calls never strobe back to an old failure between tool rounds;
 // any earlier failure remains visible through the alert count suffix.
 const newest=rows=>rows.reduce((a,b)=>!a?b:(a.ts||0)>(b.ts||0)?a:b,null);
 const lead=newest(running)||newest(list);
 if(!lead)return null;
 // Annotate if the lead is part of a consecutive polling/repeat streak.
 const grouped=groupOperations(visible);
 let repeatCount=1,batch;
 const leadOp=visible[list.indexOf(lead)];
 for(const g of grouped){
  if(g.type==='batch'&&g.ops.includes(leadOp)&&canvasReadBatch(g.ops)){
   batch=projectBatch(g.ops);
   break;
  }
  if(g.type==='poll'&&g.ops.some(o=>String(o.call_id||o.id)===lead.id)){
   repeatCount=g.ops.length;
   break;
  }
 }
 const prefix=lead.memberName?lead.memberName+' · ':'';
 const repeatTag=repeatCount>=2?` · 第 ${repeatCount} 次`:'';
 const state=batch?.state??lead.state;
 const otherFailures=failed.length-(batch?.rows.filter(r=>r.state==='failed').length??0);
 const alertTag=otherFailures&&(batch||state!=='failed'||otherFailures>1)?` · ${otherFailures} 项异常`:'';
 const stateTag=batch?' · '+batch.meta:lead.state==='failed'?`（${lead.meta}）`:lead.state==='done'?` · ${lead.meta}`:'';
 const fullText=`${prefix}${batch?.brief??lead.brief}${repeatTag}${stateTag}${alertTag}`;
 const shortText=truncateInline(fullText,44);
 return {
  id:lead.id,
  key:JSON.stringify([lead.key,state,fullText]),
  state,
  kind:lead.kind,
  member:lead.member,
  alerts:failed.length,
  text:shortText,
  fullText
 };
}

// The program overlay receives only the recognized mode, never the raw
// observation, provider identity, OCR output or image payload.
const imageModeLabels = new Map([
  ['native_vision', '原图'],
  ['auxiliary_vision', '辅助识图'],
  ['ocr_fallback', '仅文字 OCR'],
]);

const canvasViewErrors = new Map([
  ['canvas_original_missing','未找到原图'],
  ['canvas_original_changed','原图已变化'],
]);
const projectCanvasLabels = new Map([
  ['list', '列出画布作品'],
  ['view', '查看画布图片'],
  ['status', '查询绘图进度'],
]);

// Use the same event shape as Eyra. Never feed raw browser inputs, prompts,
// command output or connection values to a program's execution rows.
export function programOperations({receipts,program,generation}){
 const result=new Map();
 if(!Array.isArray(receipts)||generation==null||!program||program==='home')return [];
 for(const item of reconcileOperations(receipts)){
  if(item.generation!==generation)continue;
  const {id,call_id,tool,action,state,tool_round_id}=item;
  if(!(id||call_id)||!tool||['load_tool','unload_tool','toolbox'].includes(tool)||['load_tool','unload_tool'].includes(action))continue;
  const member=item.member||item.member_id||item.agent||item.actor_id||'';
  const member_name=String(item.member_name||item.name||'').trim();
  const key=JSON.stringify([member,call_id||id]);
  const timing={};
  if(item.started_at!=null)timing.started_at=item.started_at;
  if(item.ts!=null)timing.ts=item.ts;
  for(const k of ['updated_at','finished_at']){
   const v=item[k];
   if((typeof v==='number'&&Number.isFinite(v))||(typeof v==='string'&&v.trim()&&Number.isFinite(Date.parse(v))))timing[k]=v;
  }
  if(typeof item.receipt_version==='number'&&Number.isFinite(item.receipt_version))timing.receipt_version=item.receipt_version;
  if(member_name)timing.member_name=member_name;
  if(program==='center'&&/^(center_|sandbox_|wire_|knowledge_propose$)/.test(tool)){
   result.set(key,{...item,member,...timing}); // Keep the existing structured diagnostics and board links.
   continue;
  }
  const safeTarget=tool==='view_image'||tool==='image'?imageTarget(item):safeOperationTarget(item);
  if(tool==='operations_canvas'&&program==='operations'){
   const row={id,call_id,tool,state,tool_round_id,generation,member,...timing,action:operationLabels.has(action)?action:''};
   if(['attach','sample'].includes(item.preview?.pending))row.preview={pending:item.preview.pending};
   if(safeTarget&&row.action&&row.action!=='tool_guide'&&!row.preview?.pending)row.safe_target=safeTarget;
   const baseBrief=operatorBrief(row);
   row.brief=row.safe_target&&!baseBrief.includes(row.safe_target)?baseBrief+' · '+row.safe_target:baseBrief;
   const data=item.preview?.result||item.preview||item.data||{};
   if(FAIL_STATES.has(data.status)&&!FAIL_STATES.has(state))row.state=data.status;
   if(data.ok===false||data.tool_ok===false||item.command_ok===false)row.command_ok=false;
   result.set(key,row);continue;
  }
  const customBrief=extractCustomBrief(item);
  const actKey=String(action||'').toLowerCase();
  const fallbackBrief=tool==='project_map'?(mapLabels.get(actKey)||'核对项目地图'):
   tool==='settings'?(settingsLabels.get(actKey)||'处理设置'):
   tool==='browser'?(browserLabels.get(actKey)||'操作网页'):
   tool==='link'?(linkLabels.get(actKey)||'协作工位联动'):
   (tool==='core_link'||tool==='agents'||tool==='delegate_task'||tool==='team')?(delegationLabels.get(actKey)||otherLabels.get(tool)||'协作任务调度'):
   developmentLabels.get(tool)||otherLabels.get(tool)||'执行'+(programNames.get(program)||'程序')+'工具';
  const baseBrief=customBrief||fallbackBrief;
  const brief=!customBrief&&safeTarget&&!PRIVACY_LOCKED_TOOLS.has(tool)&&!baseBrief.includes(safeTarget)?`${baseBrief} · ${safeTarget}`:baseBrief;
  const data=item.preview?.result||item.preview||item.data||{};
  const progress=!PRIVACY_LOCKED_TOOLS.has(tool)?extractSafeProgress(data.progress||item.preview?.data?.progress||item.progress):null;
  const row={id,call_id,tool,action:action||'',state,tool_round_id,generation,brief,member,...timing};
  if(safeTarget&&!PRIVACY_LOCKED_TOOLS.has(tool))row.safe_target=safeTarget;
  if((tool==='view_image'||tool==='image')&&imageModeLabels.has(data.mode))row.image_mode=data.mode;
  if(progress)row.progress=progress;
  if(FAIL_STATES.has(data.status)&&!FAIL_STATES.has(state))row.state=data.status;
  const code=item.exit_code??data.exit_code,ok=item.command_ok??data.command_ok;
  if(typeof ok==='boolean')row.command_ok=ok;
  if(data.ok===false||data.tool_ok===false)row.command_ok=false;
  if(Number.isInteger(code))row.exit_code=code;
  if(tool==='canvas'&&(program==='workspace'||program==='executor')&&projectCanvasLabels.has(actKey)){
   // A completed transport can contain a failed canvas call. Do not
   // attribute the requested version to a view that failed to read it.
   const facts=data.data??data;
   if([item.preview,data,facts].some(r=>r&&normalizeState(r.state,{preview:r})==='failed'))row.command_ok=false;
   delete row.safe_target;
   row.brief=projectCanvasLabels.get(actKey);
   const outcome=normalizeState(row.state,row);
   if(actKey==='view'&&outcome==='failed'&&canvasViewErrors.has(data.error?.code)){
    row.canvas_view_error=data.error.code;
   }
   if(actKey==='view'&&outcome==='done'){
    const {address,readFromCoord:coord,version_id:version}=facts;
    const locator=typeof address==='string'&&/^A-(?!0+$)[0-9]{3,12}$/.test(address)?address:
     typeof coord==='string'&&/^-?[A-Z]{1,7}-?[1-9][0-9]{0,7}$/.test(coord)?coord:'';
    if(locator){
     row.brief+=' · '+locator;
     if(typeof version==='string'&&/^v[1-9][0-9]{0,7}$/.test(version))row.brief+='·'+version;
    }
    if(imageModeLabels.has(facts.image_mode))row.image_mode=facts.image_mode;
   }
  }
  if(tool==='settings'){
   // Core keeps Sera's receipt under ToolboxResult.data. Publish only fixed
   // labels and a status tag, never settings, connection details or errors.
   const receipt=item.preview?.data??data;
   if([item.preview,receipt].some(r=>r?.ok===false||r?.tool_ok===false||r?.command_ok===false||FAIL_STATES.has(r?.state)||FAIL_STATES.has(r?.status)))row.command_ok=false;
   if(receipt?.ok===true&&receipt.version_matches===false&&normalizeState(row.state,row)==='done'){
    if(action==='verify'){
     row.brief='设置版本不一致';row.settings_notice='mismatch';
    }else if((action==='apply'||action==='restore')&&receipt.replayed===true&&receipt.saved===true){
     row.brief=action==='apply'?'此前已保存，当前版本已变化':'此前已还原，当前版本已变化';
     row.settings_notice='historical';
    }
   }
  }
  result.set(key,row);
 }
 return [...result.values()];
}

function repeatCollapseKey(op, kind) {
  // Equal basenames and contact-sheet counts do not identify the same image.
  if (kind === 'plan' || kind === 'ask' || kind === 'patch' || kind === 'image') return null;
  const owner = ownerOf(op);
  const tool = String(op.tool || '').toLowerCase();
  const action = String(op.action || '').toLowerCase();
  if (isPollingOperation(op)) {
    const sess = String(op.session_id ?? op.session ?? '');
    return {polling: true, key: JSON.stringify(['poll', owner, tool, action, sess])};
  }
  const brief = summarizeBrief(op, kind);
  const cmd = String(op.command || op.input?.cmd || op.input?.command || '').trim();
  const target = safeOperationTarget(op);
  const query = String(op.query || op.preview?.query || op.data?.query || '').trim();
  return {polling: false, key: JSON.stringify(['repeat', owner, tool, action, brief, cmd, target, query])};
}

export function samePoll(previous, poll) {
  if (!previous || previous.state !== poll.state || previous.brief !== poll.brief ||
      previous.reaction !== poll.reaction || previous.meta !== poll.meta ||
      previous.count !== poll.count || previous.waitHint !== poll.waitHint ||
      previous.stepLine !== poll.stepLine || previous.history.length !== poll.history.length) return false;
  return poll.history.every((item, i) => {
    const prev = previous.history[i];
    return prev.key === item.key && prev.state === item.state && prev.label === item.label && prev.meta === item.meta;
  });
}

export function projectPoll(ops, {polling = true} = {}) {
  const first = ops[0] || {}, last = ops[ops.length - 1] || first;
  const kind = classifyToolKind(last);
  const state = normalizeState(last.state, last);
  const count = ops.length;
  const lastData = last.preview || last.data || {};
  const progress = last.progress || extractSafeProgress(lastData.progress || lastData.data?.progress);
  const startMs = timeMs(first.started_at || first.ts);
  const endMs = timeMs(last.updated_at || last.finished_at || last.started_at || last.ts);
  const elapsedS = progress?.elapsed_s || (startMs && endMs && endMs >= startMs ? Math.floor((endMs - startMs) / 1000) : 0);
  const elapsedText = formatDurationShort(elapsedS);
  const brief = summarizeBrief(progress && !last.progress ? {...last, progress} : last, kind);
  const failedCount = ops.filter(o => normalizeState(o.state, o) === 'failed').length;
  const reaction = polling
    ? `已查询 ${count} 次${elapsedText ? ' · ' + elapsedText : ''}${failedCount && state !== 'failed' ? ` · ${failedCount} 次异常` : ''}`
    : `重复 ${count} 次${failedCount && state !== 'failed' ? ` · ${failedCount} 次异常` : ''}`;
  const meta = state === 'running'
    ? (polling ? '轮询中' : '进行中')
    : (state === 'done' && polling && elapsedText ? elapsedText : stateMetaText(last, state, kind));
  let stepLine = '';
  if (progress?.current_step) {
    const s = progress.current_step;
    stepLine = `当前步骤：${s.title || developmentLabels.get(s.tool) || s.tool}`;
  } else if (progress?.last_step) {
    const s = progress.last_step;
    stepLine = `最近步骤：${s.title || developmentLabels.get(s.tool) || s.tool}${progress.tool_count ? `（累计 ${progress.tool_count} 步）` : ''}`;
  } else if (progress?.worker) {
    stepLine = `${progress.worker} · ${phaseDisplayText(progress.phase, progress.state)}${progress.tool_count ? ` · 已执行 ${progress.tool_count} 步` : ''}`;
  }
  const waitHint = progress?.wait_hint || '';
  const history = ops.slice(-6).map((op, idx) => {
    const st = normalizeState(op.state, op);
    const num = ops.length - Math.min(6, ops.length) + idx + 1;
    const opProgress = op.progress || extractSafeProgress((op.preview || op.data || {}).progress);
    const label = opProgress?.current_step?.title || opProgress?.last_step?.title || summarizeBrief(op, kind);
    return {
      key: String(op.call_id || op.id || num),
      state: st,
      label: `#${num} ${label}`,
      meta: stateMetaText(op, st, kind),
    };
  });
  return {kind, state, count, brief, reaction, meta, stepLine, waitHint, polling, history};
}

export function groupOperations(ops) {
  const pass1 = [];
  let i = 0;
  while (i < ops.length) {
    const op = ops[i];
    const kind = classifyToolKind(op);
    const roundId = String(op.tool_round_id ?? '').trim();
    // Never merge update_plan or ask_user into a generic batch; they stay prominent standalone cards.
    if (kind === 'plan' || kind === 'ask') {
      pass1.push({type: 'single', op, kind});
      i++;
      continue;
    }
    if (roundId) {
      const group = [op];
      let j = i + 1;
      while (j < ops.length) {
        const nextKind = classifyToolKind(ops[j]);
        if (String(ops[j].tool_round_id ?? '').trim() === roundId && ownerOf(ops[j])===ownerOf(op) && nextKind === kind) {
          group.push(ops[j]);
          j++;
        } else break;
      }
      if (group.length >= 2) {
        pass1.push({type: 'batch', id: JSON.stringify(['batch',ownerOf(op),roundId,op.id||op.call_id||i]), ops: group});
        i = j;
        continue;
      }
    }
    pass1.push({type: 'single', op, kind});
    i++;
  }

  // Second pass: collapse consecutive identical polling/checking calls across
  // separate LLM turns so AI polling loops render as one live row instead of spam.
  const out = [];
  let k = 0;
  while (k < pass1.length) {
    const cur = pass1[k];
    if (cur.type !== 'single') {
      out.push(cur);
      k++;
      continue;
    }
    const sig = repeatCollapseKey(cur.op, cur.kind);
    if (!sig) {
      out.push(cur);
      k++;
      continue;
    }
    const streak = [cur.op];
    let m = k + 1;
    while (m < pass1.length && pass1[m].type === 'single') {
      const nextSig = repeatCollapseKey(pass1[m].op, pass1[m].kind);
      if (nextSig && nextSig.key === sig.key) {
        streak.push(pass1[m].op);
        m++;
      } else break;
    }
    if (streak.length >= 2) {
      out.push({
        type: 'poll',
        id: JSON.stringify(['poll', sig.key, streak[0].id || streak[0].call_id || k]),
        kind: cur.kind,
        polling: sig.polling,
        ops: streak,
      });
      k = m;
    } else {
      out.push(cur);
      k++;
    }
  }
  return out;
}

export function normalizeState(state, op = {}) {
  const data = op?.preview || op?.data || {};
  const s = String(state || '').toLowerCase(), detail=String(data.status||'').toLowerCase();
  const exitCode = op?.exit_code ?? data?.exit_code;
  // Successful transport cannot override a failed command or interruption.
  if (data.command_ok === false || op?.command_ok === false || data.ok===false || data.tool_ok===false) return 'failed';
  if (exitCode !== undefined && exitCode !== null && Number(exitCode) !== 0) return 'failed';
  if (FAIL_STATES.has(s)||FAIL_STATES.has(detail)) return 'failed';
  if (DONE_STATES.has(s)||DONE_STATES.has(detail)) return 'done';
  return 'running';
}

function observationLimit(op, data) {
  if (op.tool !== 'center_observe_live' || data.degraded_fallback !== true) return '';
  // Keep the card useful without echoing raw journal entries or bridge text.
  switch (data.degraded_reason) {
    case 'shared_host': return '首页和中枢共用窗口，查看全部错误再判断。';
    case 'journal_unavailable': return '暂时读不到错误记录，请稍后重试。';
    case 'surface_unavailable': return '请检查窗口状态，待目标页面可见后重试。';
    default: return '当前结果可能不完整，请稍后重试。';
  }
}

function extractDiagnosticSeverity(op = {}, normState = '') {
  if (normState === 'failed' || normState === 'running') return '';
  const data = op?.preview || op?.data || {};
  const sev = String(data.severity || data.board_hint?.severity || '').toLowerCase();
  if (sev === 'critical' || sev === 'degraded') return sev;
  if (observationLimit(op, data)) return 'degraded';
  return '';
}

function extractPlanSteps(op) {
  const data = op?.preview || op?.data || {};
  const state = data?.state || data?.plan || {};
  const mapStep = (s, phaseTitle = '') => {
    if (typeof s === 'string') return {state: 'pending', text: phaseTitle ? `${phaseTitle} · ${s}` : s};
    const st = String(s.status || s.state || 'pending').toLowerCase();
    const norm = st === 'completed' || st === 'done' ? 'done'
      : (st === 'in_progress' || st === 'running' || st === 'active' ? 'running'
        : (st === 'failed' || st === 'cancelled' || st === 'blocked' ? 'failed' : 'pending'));
    const body = String(s.step || s.text || s.title || '').trim();
    return {state: norm, text: body, phase: phaseTitle};
  };
  const rawPhases = state?.phases || data?.phases || op?.phases;
  if (Array.isArray(rawPhases) && rawPhases.length) {
    const out = [];
    for (const ph of rawPhases) {
      if (!ph || typeof ph !== 'object') continue;
      const pTitle = String(ph.title || ph.name || '').trim();
      const phSteps = Array.isArray(ph.steps) ? ph.steps : [];
      for (const s of phSteps) {
        const mapped = mapStep(s, pTitle);
        if (mapped.text) out.push(mapped);
      }
    }
    if (out.length) return out;
  }
  const raw = state?.steps || data?.steps || op?.steps || [];
  if (!Array.isArray(raw)) return [];
  return raw.map((s) => mapStep(s)).filter((s) => s.text);
}

function extractPatchLines(op) {
  const patch = op?.patch;
  if (patch && Array.isArray(patch.files) && patch.files.length) {
    const lines = [];
    for (const f of patch.files) {
      if (f.path) lines.push(`@@ ${f.path}${f.kind ? ' (' + f.kind + ')' : ''} @@`);
      for (const h of f.hunks || []) {
        if (h.header) lines.push(String(h.header));
        for (const l of h.lines || []) {
          const prefix = l.kind === 'add' ? '+' : l.kind === 'del' || l.kind === 'remove' ? '-' : ' ';
          lines.push(prefix + String(l.text ?? ''));
        }
      }
    }
    if (lines.length) return lines;
  }
  const data = op?.preview || op?.data || {};
  const diffText = String(data.diff || data.patch || op?.output || data.output || op?.detail || '').trim();
  return diffText ? diffText.split(/\r?\n/) : [];
}

function stateMetaText(op, normState, kind) {
  if(kind==='settings'&&normState==='done'){
    if(op.settings_notice==='historical')return '历史回执';
    if(op.settings_notice==='mismatch')return '已核对';
  }
  if(kind==='operations'&&normState==='done'&&['attach','sample'].includes(op.preview?.pending))return '已提交';
  const data = op.preview || op.data || {};
  const rawState = FAIL_STATES.has(op.state)?op.state:String(data.status || op.state || '').toLowerCase();
  const exitCode = op.exit_code ?? data.exit_code;
  if (normState === 'running') {
    const label={queued:'排队中',waiting_user:'等待回复',starting:'准备中',cancelling:'正在停止',waiting:'等待回执'}[op.state];
    if(label)return label;
    if (kind === 'shell' && (data.tty || op.tty)) return '交互终端';
    if (kind === 'shell' && (data.background || op.background)) return '后台运行';
    return '进行中';
  }
  // 进程异常结果绝对优先置顶展示，绝不因 transport ok:true 误导用户
  if (rawState === 'timed_out') return '已超时';
  if (rawState === 'cancelled') return '已取消';
  if (rawState === 'persistence_failed') return '保存失败';
  if (rawState === 'interrupted_unknown') return '结果待确认';
  if (rawState === 'interrupted') return '已中断';
  if (rawState === 'blocked') return '受阻';
  if (rawState === 'rejected') return '已拒绝';
  if (exitCode !== undefined && exitCode !== null && Number(exitCode) !== 0) return '未通过';
  if (normState === 'failed' && op.tool==='canvas' && op.action==='view') {
    return canvasViewErrors.get(op.canvas_view_error) ?? '未通过';
  }
  if (normState === 'failed') return '未通过';
  if (kind === 'plan') {
    const steps = extractPlanSteps(op);
    if (steps.length) {
      const done = steps.filter(s => s.state === 'done').length;
      return `${done}/${steps.length}`;
    }
  }
  if (kind === 'patch') {
    const syn = data.syntax_check;
    if (syn && syn.checked && !syn.ok) return '语法错';
    if (syn && syn.checked && syn.ok) return '语法✓';
  }
  if (kind === 'image') {
    const label = imageModeLabels.get(op.image_mode ?? data.result?.mode ?? data.mode);
    if (label) return label;
  }
  if (data.isolated_sandbox === true) {
    return normState === 'done' ? '隔离沙箱 · 完成' : '隔离沙箱';
  }
  if (observationLimit(op, data)) return '观测受限';
  if (data.build_gap && data.build_gap.aligned === false) return '在线旧版';
  if (kind === 'doctor') {
    const sev = String(data.severity || '').toLowerCase();
    if (sev === 'critical') return '发现致命';
    if (sev === 'degraded') return '发现降级';
    if (sev === 'healthy') return '健康';
  }
  if (exitCode !== undefined && exitCode !== null && Number(exitCode) === 0) return '通过';
  return kind === 'read' ? '已读' : kind === 'patch' ? '已写' : '完成';
}

function textFingerprint(value) {
  if (value == null) return '';
  const s = String(value);
  return s.length <= 4352 ? s : `${s.length}:${s.slice(0, 256)}:${s.slice(-4096)}`;
}
function previewFingerprint(data) {
  if (!data || typeof data !== 'object') return data;
  if (typeof data.output !== 'string' && typeof data.stdout !== 'string' && typeof data.diff !== 'string' && typeof data.patch !== 'string') return data;
  return {
    ...data,
    ...(typeof data.output === 'string' ? {output: textFingerprint(data.output)} : {}),
    ...(typeof data.stdout === 'string' ? {stdout: textFingerprint(data.stdout)} : {}),
    ...(typeof data.diff === 'string' ? {diff: textFingerprint(data.diff)} : {}),
    ...(typeof data.patch === 'string' ? {patch: textFingerprint(data.patch)} : {}),
  };
}

function truncateInline(value, maxChars = 110) {
  const s = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const chars = Array.from(s);
  return chars.length > maxChars ? `${chars.slice(0, maxChars - 1).join('')}…` : s;
}

function normalizeDisplayLines(rawText, {maxLineChars = 140, maxTotalLines = 40} = {}) {
  const raw = String(rawText ?? '').replace(/\r\n?/g, '\n');
  if (!raw) return {lines: [], omittedLeadingBlanks: 0, truncatedTail: 0};
  const all = raw.split('\n');
  // Display-only ConPTY leading blank-line folding (never alters raw receipt byte offsets).
  let lead = 0;
  while (lead < all.length && all[lead].trim() === '') lead++;
  const body = all.slice(lead).filter(l => l.trim() !== '');
  if (!body.length) return {lines: [], omittedLeadingBlanks: lead, truncatedTail: 0};
  const truncatedTail = Math.max(0, body.length - maxTotalLines);
  const kept = (truncatedTail > 0 ? body.slice(-maxTotalLines) : body).map(l => {
    const trimmed = l.replace(/\s+$/g, '');
    const chars = Array.from(trimmed);
    return chars.length > maxLineChars ? `${chars.slice(0, maxLineChars - 1).join('')}…` : trimmed;
  });
  return {lines: kept, omittedLeadingBlanks: lead >= 3 ? lead : 0, truncatedTail};
}

function appendFact(doc, parent, verb, codeText, dimText = '') {
  const fact = doc.createElement('div');
  fact.className = 'aieyra-t-fact';
  const v = doc.createElement('span');
  v.className = 'aieyra-t-verb';
  v.textContent = verb;
  const body = doc.createElement('div');
  body.className = 'aieyra-t-fact-body';
  if (codeText) {
    const c = doc.createElement('span');
    c.className = 'aieyra-t-code';
    c.textContent = truncateInline(codeText, 110);
    body.append(c);
  }
  if (dimText) {
    const d = doc.createElement('span');
    d.className = 'aieyra-t-dim';
    d.textContent = truncateInline(dimText, 64);
    body.append(d);
  }
  fact.append(v, body);
  parent.append(fact);
}

let detailSequence=0;
function buildClippedLines(doc, row, parent, lines, {isDiff = false, maxLines = 3, unit = '行', omittedLeadingBlanks = 0, truncatedTail = 0} = {}) {
  const clean = lines.filter(l => l !== undefined && l !== null && String(l).length > 0);
  if (!clean.length) return;
  const wrap = doc.createElement('div');
  wrap.className = 'aieyra-t-stream-wrap';
  const box = doc.createElement('div');
  box.className = 'aieyra-t-stream';
  if (omittedLeadingBlanks > 0) {
    const foldNote = doc.createElement('div');
    foldNote.className = 'aieyra-t-dim';
    foldNote.textContent = `已折叠前导 ${omittedLeadingBlanks} 行空行`;
    box.append(foldNote);
  }
  if (truncatedTail > 0) {
    const headNote = doc.createElement('div');
    headNote.className = 'aieyra-t-dim';
    headNote.textContent = `… 已省略前 ${truncatedTail} ${unit}`;
    box.append(headNote);
  }
  for (const raw of clean) {
    const line = String(raw);
    const el = doc.createElement('div');
    if (isDiff) {
      const cls = line.startsWith('@@') ? 'hunk' : line.startsWith('+') && !line.startsWith('+++') ? 'add' : line.startsWith('-') && !line.startsWith('---') ? 'del' : '';
      el.className = 'aieyra-t-diff-line' + (cls ? ' ' + cls : '');
    } else {
      el.className = 'aieyra-t-line';
    }
    el.textContent = line;
    box.append(el);
  }
  const expandableCount = Math.max(0, clean.length - maxLines);
  const expanded = row.dataset.expanded === 'true';
  box.dataset.clipped = expandableCount > 0 && !expanded ? 'true' : 'false';
  const collapsedHint = expandableCount > 0
    ? (truncatedTail > 0 ? `展开剩余 ${expandableCount} ${unit}（更早 ${truncatedTail} ${unit}已省略）` : `还有 ${expandableCount} ${unit}，点击查看`)
    : '';
  const hint = doc.createElement('button');
  hint.type = 'button';
  hint.className = 'aieyra-t-clip-hint';
  hint.hidden = expandableCount <= 0;
  hint.textContent = expanded ? '收起明细' : collapsedHint;
  hint.dataset.caption=collapsedHint;
  wrap.append(box, hint);
  parent.append(wrap);
  return box;
}

function appendNodePills(doc, parent, nodeIds, severity = 'info') {
  const unique = [...new Set((Array.isArray(nodeIds) ? nodeIds : []).map(v => String(v || '').trim()).filter(Boolean))].slice(0, 8);
  if (!unique.length) return;
  const bar = doc.createElement('div');
  bar.className = 'aieyra-t-node-pills';
  for (const id of unique) {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'aieyra-t-node-pill';
    btn.dataset.nodeId = id;
    btn.dataset.severity = severity || 'info';
    btn.title = `在中枢画板定位节点 ${id}`;
    btn.textContent = `↗ ${id}`;
    bar.append(btn);
  }
  parent.append(bar);
}

function renderOperationDetail(doc, row, detailEl, op, kind) {
  detailEl.replaceChildren();
  const data = op.preview || op.data || {};
  const target = (Array.isArray(op.targets) && op.targets[0]) || data.path || data.file || op.path || '';
  const cmd = String(op.command || data.cmd || data.command || '').trim();
  const outputText = String(op.output || data.output || data.stdout || op.detail || '').trim();

  if (kind === 'doctor') {
    if (data.build_gap && data.build_gap.aligned === false) {
      appendFact(doc, detailEl, '版本差', `在线 ${data.build_gap.online_build || '?'} ≠ 磁盘 ${data.build_gap.disk_build || '?'}`, '在线旧版');
    }
    const limit = observationLimit(op, data);
    if (limit && normalizeState(op.state, op) === 'done') appendFact(doc, detailEl, '提示', limit);
    const alerts = Array.isArray(data.top_alerts) ? data.top_alerts : Array.isArray(data.alerts) ? data.alerts : [];
    const pillNodes = [];
    for (const a of alerts.slice(0, 4)) {
      appendFact(doc, detailEl, a.severity === 'critical' ? '致命' : '告警', a.title || a.id || '', a.node_id || '');
      if (a.node_id) pillNodes.push(a.node_id);
    }
    if (Array.isArray(data.board_hint?.node_ids)) pillNodes.push(...data.board_hint.node_ids);
    if (data.counts && typeof data.counts === 'object' && !alerts.length) {
      appendFact(doc, detailEl, '摘要', `致命 ${data.counts.critical || 0} · 降级 ${data.counts.degraded || 0} · 盲区 ${data.counts.blind_spots || 0}`);
    }
    appendNodePills(doc, detailEl, pillNodes, data.severity || 'info');
    return;
  }

  if (kind === 'topology' || kind === 'camera') {
    const act = String(data.action || op.action || '').trim();
    const pillNodes = [
      ...(Array.isArray(data.board_hint?.node_ids) ? data.board_hint.node_ids : []),
      ...(Array.isArray(data.node_ids) ? data.node_ids : []),
      ...(Array.isArray(op.targets) ? op.targets.filter(t => /^[a-z0-9_-]+\.[a-z0-9_.-]+$/i.test(String(t))) : []),
    ];
    if (target) appendFact(doc, detailEl, kind === 'camera' ? '控镜' : (act || '定位'), target);
    else if (act) appendFact(doc, detailEl, kind === 'camera' ? '控镜' : '查询', act);
    appendNodePills(doc, detailEl, pillNodes, data.board_hint?.severity || 'info');
    const rawPreview = data.result?.preview ?? data.preview;
    const previewLines = Array.isArray(data.result?.lines) ? data.result.lines
      : Array.isArray(data.lines) ? data.lines
      : typeof rawPreview === 'string' && rawPreview.trim() ? rawPreview.split(/\r?\n/) : [];
    if (previewLines.length) {
      buildClippedLines(doc, row, detailEl, previewLines.map(l => typeof l === 'string' ? l : `${l.line || ''}: ${l.text || ''}`), { maxLines: 4, unit: '行源码' });
    }
    return;
  }

  if (kind === 'sandbox') {
    if (data.sandbox_id) appendFact(doc, detailEl, '沙箱', data.sandbox_id, data.isolated_sandbox ? '隔离沙箱' : '');
    if (data.sanitizerStats) {
      appendFact(doc, detailEl, '脱敏', `已脱敏 ${data.sanitizerStats.redacted_keys || 0} 项敏感凭据`, '零真实密钥');
    }
    if (data.deferred && data.reason) appendFact(doc, detailEl, '延后', data.reason);
    const out = String(data.output || outputText || '').trim();
    if (out) {
      const norm = normalizeDisplayLines(out, { maxLineChars: 130, maxTotalLines: 20 });
      if (norm.lines.length) buildClippedLines(doc, row, detailEl, norm.lines, { maxLines: 4, unit: '行输出', omittedLeadingBlanks: norm.omittedLeadingBlanks, truncatedTail: norm.truncatedTail });
    }
    return;
  }

  if (kind === 'wire') {
    const r = data.result || {};
    if (data.sandbox_id) appendFact(doc, detailEl, '网关', `${data.sandbox_id} · ${data.action || 'audit'}`, '隔离沙箱');
    const diffLines = [];
    if (Array.isArray(r.issues)) {
      for (const iss of r.issues.slice(0, 8)) diffLines.push(`- ${typeof iss === 'string' ? iss : (iss.message || iss.code || JSON.stringify(iss))}`);
    }
    if (Array.isArray(r.passed)) {
      for (const ok of r.passed.slice(0, 6)) diffLines.push(`+ ${typeof ok === 'string' ? ok : (ok.label || JSON.stringify(ok))}`);
    }
    if (diffLines.length) buildClippedLines(doc, row, detailEl, diffLines, { isDiff: true, maxLines: 5, unit: '条审计项' });
    return;
  }

  if (kind === 'link') {
    const progress = op.progress || extractSafeProgress(data.progress || data.data?.progress);
    if (progress?.worker) {
      const ph = phaseDisplayText(progress.phase, progress.state);
      const elapsed = formatDurationShort(progress.elapsed_s);
      appendFact(doc, detailEl, '专员', `${progress.worker} · ${ph}${elapsed ? ' · ' + elapsed : ''}`, progress.tool_count ? `已执行 ${progress.tool_count} 步` : '');
    }
    if (progress?.current_step) {
      appendFact(doc, detailEl, '正在', progress.current_step.title || developmentLabels.get(progress.current_step.tool) || progress.current_step.tool, progress.current_step.state || '');
    } else if (progress?.last_step) {
      appendFact(doc, detailEl, '最近', progress.last_step.title || developmentLabels.get(progress.last_step.tool) || progress.last_step.tool, progress.last_step.state || '');
    }
    if (progress?.wait_hint) appendFact(doc, detailEl, '说明', progress.wait_hint);
    if (data.status && !progress) appendFact(doc, detailEl, '状态', data.status, data.target_seat || data.program || '');
    if (data.draft?.title) appendFact(doc, detailEl, '草稿', data.draft.title, data.draft.severity || '');
    if (data.goal) appendFact(doc, detailEl, '委派', data.goal, data.generation ? `gen ${data.generation}` : '');
    return;
  }

  if (kind === 'plan') {
    const state = data?.state || data?.plan || {};
    const mode = String(state?.mode || data?.mode || 'plan').toLowerCase();
    const modeLabel = mode === 'goal' ? 'GOAL LOOP' : mode === 'todo' ? 'TODO' : 'PLAN';
    const planDoc = String(state?.plan_doc || data?.plan_doc || '').trim();
    const changes = Array.isArray(data?.changes) ? data.changes : Array.isArray(op?.changes) ? op.changes : [];
    const steps = extractPlanSteps(op);
    const done = steps.filter(s => s.state === 'done').length;
    const pct = steps.length ? Math.round((done / steps.length) * 100) : 0;

    const banner = doc.createElement('div');
    banner.className = 'aieyra-t-plan-banner';
    const modeBadge = doc.createElement('span');
    modeBadge.className = 'aieyra-t-plan-mode';
    modeBadge.dataset.mode = mode;
    modeBadge.textContent = modeLabel;
    banner.append(modeBadge);
    if (steps.length) {
      const bar = doc.createElement('span');
      bar.className = 'aieyra-t-plan-bar';
      const fill = doc.createElement('i');
      fill.style.width = `${pct}%`;
      bar.append(fill);
      const pctText = doc.createElement('span');
      pctText.className = 'aieyra-t-plan-pct';
      pctText.textContent = `${done}/${steps.length}`;
      banner.append(bar, pctText);
    }
    if (planDoc) {
      const docPill = doc.createElement('span');
      docPill.className = 'aieyra-t-plan-doc';
      docPill.textContent = shortFileName(planDoc);
      docPill.title = planDoc;
      banner.append(docPill);
    }
    detailEl.append(banner);

    const explanation = String(state?.objective || state?.explanation || data?.explanation || '').trim();
    if (explanation) appendFact(doc, detailEl, '目标', explanation);

    if (changes.length) {
      const changeRow = doc.createElement('div');
      changeRow.className = 'aieyra-t-plan-changes';
      for (const ch of changes.slice(0, 4)) {
        const tag = doc.createElement('span');
        tag.className = 'aieyra-t-plan-change-tag';
        const kindTag = String(ch.kind || ch.op || 'update');
        tag.dataset.change = kindTag;
        tag.textContent = ch.summary || ch.label || (kindTag === 'revise' ? '已调整计划' : kindTag === 'insert' ? '新增步骤' : kindTag === 'replace' ? '替换步骤' : '计划更新');
        changeRow.append(tag);
      }
      detailEl.append(changeRow);
    }

    if (!steps.length) return;
    const changedSet = new Set(changes.map(c => String(c.step_id || c.id || c.step || '')).filter(Boolean));
    const list = doc.createElement('div');
    list.className = 'aieyra-t-plan-list';
    let lastPhase = '';
    steps.forEach((step, idx) => {
      if (step.phase && step.phase !== lastPhase) {
        lastPhase = step.phase;
        const ph = doc.createElement('div');
        ph.className = 'aieyra-t-plan-phase';
        ph.textContent = step.phase;
        list.append(ph);
      }
      const s = doc.createElement('div');
      s.className = 'aieyra-t-plan-step';
      s.dataset.stepState = step.state || 'pending';
      if (changedSet.has(step.text)) s.dataset.changed = 'true';
      const idxEl = doc.createElement('span');
      idxEl.className = 'aieyra-t-plan-idx';
      const dot = doc.createElement('span');
      dot.className = 'aieyra-t-plan-dot';
      idxEl.append(dot, String(idx + 1).padStart(2, '0'));
      const txt = doc.createElement('span');
      txt.textContent = step.text;
      s.append(idxEl, txt);
      list.append(s);
    });
    detailEl.append(list);
    return;
  }

  if (kind === 'web') {
    const query = String(data.query || op.query || (Array.isArray(op.targets) && op.targets[0]) || cmd || '').trim();
    if (query) appendFact(doc, detailEl, '联网', query);
    const results = data.results || data.hits || data.items || op.results || [];
    if (Array.isArray(results) && results.length) {
      const list = doc.createElement('div');
      list.className = 'aieyra-t-web-list';
      for (const hit of results.slice(0, 4)) {
        const item = doc.createElement('div');
        item.className = 'aieyra-t-web-hit';
        const titleRow = doc.createElement('div');
        titleRow.className = 'aieyra-t-web-title';
        const title = doc.createElement('span');
        title.textContent = hit.title || hit.url || '';
        const site = doc.createElement('span');
        site.className = 'aieyra-t-web-site';
        let host = hit.site || hit.domain || '';
        if (!host && hit.url) { try { host = new URL(hit.url).hostname.replace(/^www\./, ''); } catch {} }
        site.textContent = host;
        titleRow.append(title, site);
        const snip = doc.createElement('div');
        snip.className = 'aieyra-t-web-snippet';
        snip.textContent = hit.snippet || hit.summary || hit.content || '';
        item.append(titleRow, snip);
        list.append(item);
      }
      detailEl.append(list);
    }
    return;
  }

  if (kind === 'patch') {
    const patchFiles = op.patch?.files?.map(f => f.path).filter(Boolean) || [];
    const primaryTarget = target || patchFiles[0] || '';
    const deltaText = (data.added_lines || data.removed_lines) ? `+${data.added_lines || 0} / -${data.removed_lines || 0} 行` : '';
    const syn = data.syntax_check;
    const synText = syn && syn.checked ? (syn.ok ? `${syn.tool || '语法检查'}通过` : `语法错误：${syn.error || ''}`) : '';
    const stats = [deltaText, data.stats || (patchFiles.length > 1 ? `共 ${patchFiles.length} 个文件` : ''), synText].filter(Boolean).join(' · ');
    if (primaryTarget) appendFact(doc, detailEl, '修改', primaryTarget, stats);
    else if (synText) appendFact(doc, detailEl, '校验', synText);
    const diffLines = extractPatchLines(op).slice(0, 60).map(l => truncateInline(l, 150));
    if (diffLines.length) buildClippedLines(doc, row, detailEl, diffLines, {isDiff: true, maxLines: 9, unit: '行变更'});
    return;
  }

  if (kind === 'read') {
    const allTargets = Array.isArray(op.targets) && op.targets.length ? op.targets : [target || cmd].filter(Boolean);
    const span = data.start_line && data.end_line ? `第 ${data.start_line}–${data.end_line} 行` : (data.total_lines ? `共 ${data.total_lines} 行` : (data.range || ''));
    if (allTargets.length > 1) {
      appendFact(doc, detailEl, '读取', allTargets.map(shortFileName).join('、'), span || `${allTargets.length} 个文件`);
    } else if (allTargets[0]) {
      appendFact(doc, detailEl, '读取', allTargets[0], span);
    }
    return;
  }

  if (kind === 'prompt') {
    const title = String(data.title || data.id || op.detail || '').trim();
    const scope = String(data.scope || '').trim();
    appendFact(doc, detailEl, '流云', title || '更新动态工作提示词', scope);
    return;
  }

  if (kind === 'search') {
    const q = String(data.query || data.pattern || cmd || target || '').trim();
    if (q) appendFact(doc, detailEl, '搜索', q, data.scope || '');
    if (outputText) {
      const norm = normalizeDisplayLines(outputText, {maxLineChars: 130, maxTotalLines: 20});
      if (norm.lines.length) buildClippedLines(doc, row, detailEl, norm.lines, {maxLines: 3, unit: '条命中', omittedLeadingBlanks: norm.omittedLeadingBlanks, truncatedTail: norm.truncatedTail});
    }
    return;
  }

  if (kind === 'image') {
    const dim = data.width && data.height ? `${data.width}×${data.height}` : (data.size || '');
    if (target) appendFact(doc, detailEl, '查看', target, dim);
    const rawSrc = String(data.data_url || data.src || '').trim();
    const src = /^data:image\/(?:png|jpeg|webp|gif|bmp);base64,[A-Za-z0-9+/=\s]+$/i.test(rawSrc) ? rawSrc : '';
    if (src) {
      const wrap = doc.createElement('div');
      wrap.className = 'aieyra-t-img-row';
      wrap.innerHTML = `<div class="aieyra-t-thumb"><img alt="" /><span class="aieyra-t-thumb-scan" aria-hidden="true"></span></div>`;
      wrap.querySelector('img').src = src;
      detailEl.append(wrap);
    }
    return;
  }

  if (kind === 'ask') {
    const ans = String(data.answer || '').trim();
    if (ans) {
      appendFact(doc, detailEl, '回答', ans);
      return;
    }
    const q = String(data.question || op.title || op.detail || '').trim();
    if (q) appendFact(doc, detailEl, '询问', q);
    return;
  }

  // shell / PTY / generic
  const shellVerb = (data.tty || op.tty) ? '交互' : (data.background || op.background) ? '后台' : '运行';
  const sessionNote = op.session_id ? `会话 #${op.session_id}` : '';
  if (cmd) appendFact(doc, detailEl, shellVerb, cmd, sessionNote);
  else if (target) appendFact(doc, detailEl, shellVerb, target, sessionNote);
  else if (sessionNote) appendFact(doc, detailEl, shellVerb, sessionNote);
  if (outputText) {
    const norm = normalizeDisplayLines(outputText, {maxLineChars: 140, maxTotalLines: 24});
    if (norm.lines.length) buildClippedLines(doc, row, detailEl, norm.lines, {maxLines: 3, unit: '行输出', omittedLeadingBlanks: norm.omittedLeadingBlanks, truncatedTail: norm.truncatedTail});
  }
}

/**
 * 挂载共用物理工具流容器（供 Eyra 首页与所有联系人智能体会话共享）。
 * - 真实物理空间利用：未满屏自然往下累积，满屏后平滑滚底，只有当 anchorNode 真实抵达视口顶部才踩实锁位；
 * - Plan 更新时按 revision 产生新条目在队列尾部再显；
 * - 工作结束自动平滑退场收束。
 */
export function createChatToolStream({
  scroller,
  anchorNode,
  mountAfter,
  doc = document,
  followOuter = true,
  following = () => true,
} = {}) {
  const win = doc.defaultView;
  const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
  const hidden=()=>doc.hidden||doc.body.dataset.visible==='false';
  const motion=()=>!hidden()&&!reduced.matches&&!doc.body.classList.contains('reduce-motion');
  const viewport = doc.createElement('section');
  viewport.className = 'aieyra-tool-stream';
  viewport.setAttribute('aria-label', '工具执行流');
  viewport.hidden = true;
  if (mountAfter) mountAfter.insertAdjacentElement('afterend', viewport);
  else if (scroller) scroller.append(viewport);

  const rowMap = new Map();
  const delegateMap = new Map();
  let ceilingLocked = false;
  let ceilingMotions = [];
  let anchoredNodes = [];
  let lastScope = '';
  let scrollRaf = 0;
  let scrollTarget = null;
  let fadeTimer = 0;
  let layoutRaf = 0;
  let delegateClockTimer = 0;
  let needsWakeSync = false;
  let closed = false;

  function cancelCeilingMotions() {
    for (const anim of ceilingMotions) {
      try { anim.cancel(); } catch {}
    }
    ceilingMotions = [];
  }
  function trackCeilingMotion(anim) {
    if (!anim) return;
    ceilingMotions.push(anim);
    const drop = () => {
      const idx = ceilingMotions.indexOf(anim);
      if (idx >= 0) ceilingMotions.splice(idx, 1);
    };
    if (anim.finished) anim.finished.then(drop, drop);
    else anim.onfinish = anim.oncancel = drop;
  }

  function resolveAnchors() {
    const raw = typeof anchorNode === 'function' ? anchorNode() : anchorNode;
    if (!raw) return [];
    const list = Array.isArray(raw) ? raw : [raw];
    return list.filter(n => n && n.isConnected);
  }
  function syncAnchorMarks(nodes) {
    for (const prev of anchoredNodes) {
      if (!nodes.includes(prev)) delete prev.dataset?.ceilingAnchor;
    }
    for (const next of nodes) {
      if (next.dataset) next.dataset.ceilingAnchor = 'true';
    }
    anchoredNodes = nodes;
  }

  function queueLayout(action){
    if(layoutRaf)win.cancelAnimationFrame(layoutRaf);
    layoutRaf=win.requestAnimationFrame(()=>{
      layoutRaf=0;
      if(!closed&&!hidden()&&!viewport.hidden&&!fadeTimer&&following())action();
    });
  }

  function hasOverflow(el) {
    return Boolean(el && el.scrollHeight > el.clientHeight + 2);
  }

  function smoothScrollToEnd(el, immediate = false) {
    if (!el || !following() || hidden() || closed) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 1) {
      if (el.scrollTop !== 0) el.scrollTop = 0;
      return;
    }
    if (immediate || !motion() || Math.abs(maxScroll - el.scrollTop) < 1.5) {
      el.scrollTop = maxScroll;
      if (!ceilingLocked && el === scroller) checkCeilingLock();
      return;
    }
    scrollTarget = el;
    if (scrollRaf) return;
    let lastTs = 0;
    const step = (ts) => {
      scrollRaf = 0;
      const target = scrollTarget;
      if (!target || !following() || closed || hidden() || fadeTimer) return;
      const dt = Math.min(0.032, lastTs ? (ts - lastTs) / 1000 : 1 / 60);
      lastTs = ts;
      const goal = Math.max(0, target.scrollHeight - target.clientHeight);
      const diff = goal - target.scrollTop;
      if (!motion()||Math.abs(diff) <= 0.6) {
        target.scrollTop = goal;
        if (!ceilingLocked && target === scroller) checkCeilingLock();
        return;
      }
      const prevTop = target.scrollTop;
      const stepDelta = diff * (1 - Math.exp(-14 * dt));
      target.scrollTop = prevTop + stepDelta;
      // 某些 DPI 缩放下微步长会被浏览器量化掉导致 scrollTop 原地停滞，此时直接贴底收尾避免空转 RAF。
      if (Math.abs(target.scrollTop - prevTop) < 0.05) {
        target.scrollTop = goal;
        if (!ceilingLocked && target === scroller) checkCeilingLock();
        return;
      }
      if (!ceilingLocked && target === scroller) checkCeilingLock();
      scrollRaf = win.requestAnimationFrame(step);
    };
    scrollRaf = win.requestAnimationFrame(step);
  }

  const ceilingToken = Symbol('aieyraCeiling');
  function setCeilingLocked(locked, seamless = true) {
    const anchors = locked ? resolveAnchors() : [];
    const anchor = anchors[0] || null;
    if (locked && !anchor) return;
    if (ceilingLocked === locked) {
      if (locked) syncAnchorMarks(anchors);
      return;
    }
    const animate=locked&&seamless&&motion();
    const beforeAnchorTop = animate&&anchor?.getBoundingClientRect?.().top;
    const beforeStreamTop = animate&&viewport.getBoundingClientRect().top;

    cancelCeilingMotions();
    ceilingLocked = locked;
    syncAnchorMarks(locked ? anchors : []);
    updateCeilingOwnership(doc.body, ceilingToken, locked);
    // 锁位后外层容器变为 overflow:hidden + flex 列，必须先将残余 scrollTop 归零，
    // 否则顶部 Eyra/程序光圈与状态栏会被残余滚动偏移永久裁切到视口上方。
    if (locked && scroller && scroller.scrollTop !== 0) {
      if (scrollRaf) { win.cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
      scroller.scrollTop = 0;
    }

    if (animate) {
      const afterAnchorTop = anchor?.getBoundingClientRect?.().top;
      const afterStreamTop = viewport.getBoundingClientRect().top;
      if (anchor && beforeAnchorTop !== undefined && afterAnchorTop !== undefined) {
        const dy = beforeAnchorTop - afterAnchorTop;
        if (Math.abs(dy) > 1 && Math.abs(dy) < 420) {
          trackCeilingMotion(anchor.animate?.([{transform: `translateY(${dy}px)`}, {transform: 'translateY(0)'}], {duration: 300, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'}));
        }
      }
      const stDy = beforeStreamTop - afterStreamTop;
      if (Math.abs(stDy) > 1 && Math.abs(stDy) < 420) {
        trackCeilingMotion(viewport.animate?.([{transform: `translateY(${stDy}px)`}, {transform: 'translateY(0)'}], {duration: 300, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'}));
      }
    }
    if (locked) queueLayout(() => smoothScrollToEnd(viewport, !seamless));
  }

  function checkCeilingLock() {
    if (closed || hidden() || fadeTimer || viewport.hidden || !scroller) return;
    if (!following()) {
      if (ceilingLocked) setCeilingLocked(false, false);
      return;
    }
    const anchors = resolveAnchors();
    const anchor = anchors[0];
    if (!anchor) return;
    if (ceilingLocked) {
      syncAnchorMarks(anchors);
      return;
    }
    if (!hasOverflow(scroller)) return;
    const scRect = scroller.getBoundingClientRect();
    const anRect = anchor.getBoundingClientRect();
    if (anRect.top <= scRect.top + 26) {
      setCeilingLocked(true, true);
    }
  }

  // Let users scrolling upward at the top of a locked tool stream break out
  // cleanly into full conversation history without jumping their reading anchor.
  const onViewportWheel = (event) => {
    if (!ceilingLocked || event.deltaY >= 0) return;
    if (viewport.scrollTop <= 1) {
      setCeilingLocked(false, false);
      viewport.dispatchEvent(new win.CustomEvent('aieyra:brief-reading', {bubbles: true}));
    }
  };
  const onViewportKeydown = (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') {
      const rowEl = event.target?.closest?.('.aieyra-t-row');
      if (rowEl && rowEl.dataset.expanded === 'true') {
        for (const entry of rowMap.values()) {
          if (entry.row === rowEl) {
            event.preventDefault();
            event.stopPropagation();
            clearEntryTimers(entry);
            rowEl.dataset.manual = 'true';
            detailState(entry, 'collapsed');
            entry.control?.focus?.({preventScroll: true});
            return;
          }
        }
      }
      return;
    }
    if (ceilingLocked && (event.key === 'PageUp' || event.key === 'Home') && viewport.scrollTop <= 1) {
      setCeilingLocked(false, false);
      viewport.dispatchEvent(new win.CustomEvent('aieyra:brief-reading', {bubbles: true}));
      return;
    }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && event.target?.classList?.contains?.('aieyra-t-brief-line')) {
      const headers = [...viewport.querySelectorAll('.aieyra-t-brief-line[role="button"]:not([aria-disabled="true"])')];
      const idx = headers.indexOf(event.target);
      if (idx < 0) return;
      if (event.key === 'ArrowUp' && idx === 0 && ceilingLocked && viewport.scrollTop <= 1) {
        event.preventDefault();
        setCeilingLocked(false, false);
        viewport.dispatchEvent(new win.CustomEvent('aieyra:brief-reading', {bubbles: true}));
        return;
      }
      const next = headers[idx + (event.key === 'ArrowDown' ? 1 : -1)];
      if (next) {
        event.preventDefault();
        next.focus({preventScroll: true});
        next.scrollIntoView?.({block: 'nearest'});
      }
    }
  };
  viewport.addEventListener('wheel', onViewportWheel, {passive: true});
  viewport.addEventListener('keydown', onViewportKeydown);

  function clearDelegateClock() {
    if (delegateClockTimer) { win.clearTimeout(delegateClockTimer); delegateClockTimer = 0; }
  }
  function formatDelegateStatus(rec) {
    const nowMs = Date.now();
    const startMs = rec.startMs || 0;
    const elapsedS = rec.active && startMs > 0 && nowMs >= startMs ? Math.floor((nowMs - startMs) / 1000) : 0;
    const elapsedText = formatDurationShort(elapsedS);
    const hasRunningStep = rec.hasRunningStep;
    const slow = Boolean(rec.active && !hasRunningStep && elapsedS >= 120);
    let text = '';
    if (rec.active) {
      const base = hasRunningStep
        ? (rec.runningStepLabel ? `正在执行 · ${rec.runningStepLabel}` : '正在执行工具')
        : (slow ? '深度生成耗时较长' : (elapsedS >= 45 ? '深度思考与编写中' : (phaseDisplayText(rec.phase, rec.rawState) || '思考构思中')));
      text = elapsedText ? `${base} · 已用 ${elapsedText}` : base;
    } else {
      text = phaseDisplayText(rec.rawState, rec.rawState) || (rec.state === 'failed' ? '已停止' : '已完成交付');
    }
    return {text, slow, elapsedS};
  }
  function isDelegationWaitOp(op) {
    if (!op || typeof op !== 'object') return false;
    const tool = String(op.tool || '').toLowerCase();
    const action = String(op.action || '').toLowerCase();
    return (
      (tool === 'link' && action === 'task_result') ||
      (tool === 'core_link' && (action === 'program_result' || action === 'link_result')) ||
      (tool === 'agents' && (action === 'program_result' || action === 'wait' || action === 'result')) ||
      (tool === 'delegate_task' && action === 'program_result') ||
      (tool === 'center_delegate' && action === 'result')
    );
  }
  function formatWaitSyncMeta(startMs) {
    const nowMs = Date.now();
    const elapsedS = startMs > 0 && nowMs >= startMs ? Math.floor((nowMs - startMs) / 1000) : 0;
    const text = formatDurationShort(elapsedS);
    return text ? `已等待 ${text}` : '同步等待中';
  }
  function paintDelegateClock() {
    let anyActive = false;
    for (const rec of delegateMap.values()) {
      if (!rec.active) continue;
      anyActive = true;
      const {text, slow, elapsedS} = formatDelegateStatus(rec);
      setText(rec.statusEl, text);
      if (rec.panel.dataset.slow !== String(slow)) rec.panel.dataset.slow = String(slow);
      if (rec.ring && typeof rec.ring.insertAdjacentHTML === 'function') {
        const hState = delegateHaloState(rec.phase, rec.state, rec.rawState, rec.hasRunningStep);
        paintRoleRing(rec.ring, rec.identity, hState, doc, {toolEffect: rec.toolEffect, recent: rec.recent, live: true});
      }
      if (rec.emptyEl && !rec.emptyEl.hidden) {
        const emptyText = elapsedS >= 45
          ? `正在深度构思与生成内容（已用 ${formatDurationShort(elapsedS)}）…`
          : '正在整理思路与准备工具…';
        setText(rec.emptyEl, emptyText);
      }
    }
    for (const entry of rowMap.values()) {
      if (!entry.waitSync) continue;
      anyActive = true;
      setText(entry.metaEl, formatWaitSyncMeta(entry.waitSync.startMs));
    }
    return anyActive;
  }
  function syncDelegateClock() {
    clearDelegateClock();
    if (closed || hidden() || viewport.hidden) return;
    let hasActive = false;
    for (const rec of delegateMap.values()) {
      if (rec.active && rec.startMs > 0) { hasActive = true; break; }
    }
    if (!hasActive) {
      for (const entry of rowMap.values()) {
        if (entry.waitSync) { hasActive = true; break; }
      }
    }
    if (!hasActive) return;
    delegateClockTimer = win.setTimeout(() => {
      delegateClockTimer = 0;
      if (closed || hidden() || viewport.hidden) return;
      if (paintDelegateClock()) syncDelegateClock();
    }, 1000);
  }

  function suspendBackgroundWork() {
    if (layoutRaf) { win.cancelAnimationFrame(layoutRaf); layoutRaf = 0; }
    if (scrollRaf) { win.cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
    clearDelegateClock();
    cancelCeilingMotions();
    for (const entry of rowMap.values()) {
      clearEntryTimers(entry);
    }
    if (fadeTimer) { win.clearTimeout(fadeTimer); fadeTimer = 0; clear(); }
  }
  function onVisibility() {
    if (closed) return;
    if (hidden()) {
      suspendBackgroundWork();
      return;
    }
    syncDelegateClock();
    if (needsWakeSync && !viewport.hidden && following()) {
      needsWakeSync = false;
      queueLayout(() => {
        if (ceilingLocked) smoothScrollToEnd(viewport, true);
        else if (followOuter && hasOverflow(scroller)) { smoothScrollToEnd(scroller, true); checkCeilingLock(); }
        else checkCeilingLock();
      });
    }
  }
  doc.addEventListener?.('visibilitychange', onVisibility);
  const bodyVisibilityObserver = doc.body && win?.MutationObserver ? new win.MutationObserver(onVisibility) : null;
  bodyVisibilityObserver?.observe(doc.body, {attributes: true, attributeFilter: ['data-visible']});

  function clearEntryTimers(entry) {
    if (!entry) return;
    if (entry.collapseTimer) { win.clearTimeout(entry.collapseTimer); entry.collapseTimer = 0; }
    if (entry.glanceRaf) { win.cancelAnimationFrame(entry.glanceRaf); entry.glanceRaf = 0; }
  }

  function runGlanceScroll(entry) {
    if (!entry || entry.row.dataset.manual === 'true'||!entry.row.isConnected||hidden()||!following()) return;
    if (entry.glanceRaf) { win.cancelAnimationFrame(entry.glanceRaf); entry.glanceRaf = 0; }
    const box = entry.detailEl.querySelector('.aieyra-t-stream');
    if (!box) return;
    if (!motion()) {
      box.scrollTop = box.scrollHeight;
      return;
    }
    const max = Math.max(0, box.scrollHeight - box.clientHeight);
    if (max <= 2) return;
    const startTop = box.scrollTop;
    const delta = max - startTop;
    if (delta <= 1) return;
    const duration = Math.min(1150, Math.max(380, delta * 9));
    let startTs = 0;
    const tick = (ts) => {
      entry.glanceRaf = 0;
      if (closed || hidden() || !entry.row.isConnected || entry.row.dataset.detailState !== 'glance'||!motion()||!following()) return;
      if (!startTs) startTs = ts;
      const p = Math.min(1, (ts - startTs) / duration);
      const eased = 1 - Math.pow(1 - p, 2);
      box.scrollTop = startTop + delta * eased;
      if (p < 1) entry.glanceRaf = win.requestAnimationFrame(tick);
    };
    entry.glanceRaf = win.requestAnimationFrame(tick);
  }

  function renderBatchDetail(detailEl, rows) {
    detailEl.replaceChildren();
    const list = doc.createElement('div');
    list.className = 'aieyra-t-batch-list';
    list.tabIndex=0;
    list.setAttribute('role','group');
    list.setAttribute('aria-label','本组执行详情，共 '+rows.length+' 项');
    for (const row of rows) {
      const item = doc.createElement('div');
      item.className = 'aieyra-t-batch-item';
      if(row.key)item.dataset.digestKey=row.key;
      item.dataset.state = row.state;
      item.dataset.kind = row.kind;
      const dot = doc.createElement('span');
      dot.className = 'aieyra-t-batch-dot';
      const label = doc.createElement('span');
      label.className = 'aieyra-t-batch-label';
      label.textContent = row.label;
      const meta = doc.createElement('span');
      meta.className = 'aieyra-t-batch-meta';
      meta.textContent = row.meta;
      item.append(dot, label, meta);
      list.append(item);
    }
    detailEl.append(list);
  }

  function detailState(entry,state){
    const {row,detailEl,control}=entry,open=state==='open',collapsed=state==='collapsed';
    if(row.dataset.detailState!==state)row.dataset.detailState=state;
    if(row.dataset.expanded!==String(open))row.dataset.expanded=String(open);
    if(detailEl.inert!==collapsed)detailEl.inert=collapsed;
    if(control.getAttribute('aria-expanded')!==String(open))control.setAttribute('aria-expanded',String(open));
    for(const hint of detailEl.querySelectorAll('.aieyra-t-clip-hint')){
      if(hint.hidden)continue;
      hint.previousElementSibling.dataset.clipped=String(!open);
      setText(hint,open?'收起明细':hint.dataset.caption);
    }
  }
  function queueGlance(entry){
    if(entry.glanceRaf)win.cancelAnimationFrame(entry.glanceRaf);
    if(hidden())return;
    entry.glanceRaf=win.requestAnimationFrame(()=>{entry.glanceRaf=0;runGlanceScroll(entry);});
  }
  function scheduleAutoCollapse(entry, normState, kind, isLatest = true) {
    if (!entry || entry.row.dataset.manual === 'true') return;
    if (entry.collapseTimer) { win.clearTimeout(entry.collapseTimer); entry.collapseTimer = 0; }
    if (normState === 'running') {
      detailState(entry,'glance');queueGlance(entry);
      return;
    }
    const hasDetail = entry.detailEl.childElementCount > 0;
    if (!hasDetail) {
      detailState(entry,'collapsed');
      return;
    }
    // Never prematurely collapse the latest tool when no next tool has arrived yet!
    // Keep it visible (running glance scroll once) until a subsequent tool supersedes it.
    // Parallel batches briefly sweep through their sub-items and then settle cleanly once done.
    if (isLatest && kind !== 'batch') {
      detailState(entry,'glance');queueGlance(entry);
      return;
    }
    if (kind === 'batch' && isLatest) {
      detailState(entry,'glance');queueGlance(entry);
      entry.collapseTimer = win.setTimeout(() => {
        entry.collapseTimer = 0;
        if (!entry.row.isConnected || entry.row.dataset.manual === 'true') return;
        detailState(entry,'collapsed');
      }, normState === 'failed' ? 2800 : 1400);
      return;
    }
    detailState(entry,'collapsed');
  }

  function renderPollDetail(detailEl, poll) {
    detailEl.replaceChildren();
    if (poll.stepLine) appendFact(doc, detailEl, '专员', poll.stepLine);
    if (poll.waitHint) appendFact(doc, detailEl, '说明', poll.waitHint);
    if (poll.history.length) {
      const list = doc.createElement('div');
      list.className = 'aieyra-t-batch-list';
      list.tabIndex = 0;
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', `累计 ${poll.count} 次查询，展示最近 ${poll.history.length} 次`);
      for (const row of poll.history) {
        const item = doc.createElement('div');
        item.className = 'aieyra-t-batch-item';
        if (row.key) item.dataset.digestKey = row.key;
        item.dataset.state = row.state;
        const dot = doc.createElement('span');
        dot.className = 'aieyra-t-batch-dot';
        const label = doc.createElement('span');
        label.className = 'aieyra-t-batch-label';
        label.textContent = row.label;
        const meta = doc.createElement('span');
        meta.className = 'aieyra-t-batch-meta';
        meta.textContent = row.meta;
        item.append(dot, label, meta);
        list.append(item);
      }
      detailEl.append(list);
    }
  }

  function ensureDelegatePanel(key) {
    let rec = delegateMap.get(key);
    if (rec) return {rec, created: false};
    const panel = doc.createElement('section');
    panel.className = 'aieyra-delegate-panel';
    panel.setAttribute('role', 'region');
    const avatarWrap = doc.createElement('div');
    avatarWrap.className = 'aieyra-delegate-avatar';
    const probe = doc.createElement('span');
    const ring = typeof probe.insertAdjacentHTML === 'function'
      ? createRoleRing({role: 'conversation', name: '', ring: 'orbit'}, {doc, state: 'idle', live: true})
      : (() => { const fallback = doc.createElement('span'); fallback.className = 'role-ring'; return fallback; })();
    avatarWrap.append(ring);

    const main = doc.createElement('div');
    main.className = 'aieyra-delegate-main';
    const head = doc.createElement('div');
    head.className = 'aieyra-delegate-head';
    const dot = doc.createElement('span');
    dot.className = 'aieyra-delegate-dot';
    const nameEl = doc.createElement('strong');
    nameEl.className = 'aieyra-delegate-name work-name';
    const roleEl = doc.createElement('span');
    roleEl.className = 'aieyra-delegate-role';
    const statusEl = doc.createElement('span');
    statusEl.className = 'aieyra-delegate-status';
    const countEl = doc.createElement('span');
    countEl.className = 'aieyra-delegate-count';
    head.append(dot, nameEl, roleEl, statusEl, countEl);

    const talkEl = doc.createElement('div');
    talkEl.className = 'aieyra-delegate-talk';
    talkEl.hidden = true;
    const stepsEl = doc.createElement('div');
    stepsEl.className = 'aieyra-delegate-steps';
    const emptyEl = doc.createElement('div');
    emptyEl.className = 'aieyra-delegate-empty';
    emptyEl.hidden = true;
    main.append(head, talkEl, stepsEl, emptyEl);
    panel.append(avatarWrap, main);
    viewport.append(panel);
    rec = {
      panel, avatarWrap, ring, main, head, dot, nameEl, roleEl, statusEl, countEl, talkEl, stepsEl, emptyEl,
      sig: '', active: false, startMs: 0, phase: '', rawState: '', state: 'done', hasRunningStep: false,
      runningStepLabel: '', identity: {role: 'conversation', name: '', ring: 'orbit'}, toolEffect: 'generic', recent: null,
    };
    delegateMap.set(key, rec);
    return {rec, created: true};
  }

  function paintDelegatePanel(rec, d) {
    const ops = reconcileOperations(Array.isArray(d.operations) ? d.operations : []).map(displayOperation);
    const grouped = groupOperations(ops);
    const steps = grouped.map((g, idx) => {
      if (g.type === 'batch') {
        const b = projectBatch(g.ops);
        return {key: g.id, kind: 'batch', state: b.state, label: b.brief, badge: `${g.ops.length} 项`, meta: b.meta};
      }
      if (g.type === 'poll') {
        const p = projectPoll(g.ops, {polling: g.polling});
        return {key: g.id, kind: p.kind, state: p.state, label: p.brief, badge: `×${p.count}`, meta: p.meta};
      }
      const st = normalizeState(g.op.state, g.op);
      return {
        key: String(g.op.call_id || g.op.id || idx),
        kind: g.kind,
        state: st,
        label: summarizeBrief(g.op, g.kind),
        badge: '',
        meta: stateMetaText(g.op, st, g.kind),
      };
    });
    const rawState = String(d.state || (d.active ? 'running' : 'completed')).toLowerCase();
    const active = Boolean(d.active);
    const normState = active ? 'running' : (FAIL_STATES.has(rawState) ? 'failed' : 'done');
    const runningStep = steps.findLast(s => s.state === 'running') || null;
    const hasRunningStep = Boolean(runningStep);
    const startMs = timeMs(d.started_at) || timeMs(ops[0]?.started_at || ops[0]?.ts) || 0;
    const roleLabel = String(d.role_label || d.roleLabel || '执行者').trim().slice(0, 24);
    const name = String(d.identity?.name || d.name || roleLabel).trim().slice(0, 48);
    const leaderName = String(d.leader_name || d.leaderName || 'Mira').trim().slice(0, 32);
    const phase = String(d.phase || '').trim();
    const stepCount = Number.isFinite(Number(d.tool_count)) && Number(d.tool_count) > 0 ? Number(d.tool_count) : ops.length;
    const rawId = d.identity && typeof d.identity === 'object' ? d.identity : {};
    const identity = {
      role: rawId.role || 'conversation',
      name,
      avatar: rawId.avatar || d.avatar || '',
      ring: rawId.ring || d.ring || 'orbit',
      inner: rawId.inner || '',
      innerColor: rawId.innerColor || '',
      effects: rawId.effects || d.effects || {},
      glyph: rawId.glyph || '',
    };
    const toolEffect = String(d.tool_effect || d.toolEffect || 'generic');
    const recent = d.recent || null;
    const handoff = String(d.handoff || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    const liveText = String(d.live_text || d.liveText || '').replace(/\s+/g, ' ').trim().slice(0, 110);

    rec.active = active;
    rec.startMs = startMs;
    rec.phase = phase;
    rec.rawState = rawState;
    rec.state = normState;
    rec.hasRunningStep = hasRunningStep;
    rec.runningStepLabel = runningStep ? truncateInline(runningStep.label, 22) : '';
    rec.identity = identity;
    rec.toolEffect = toolEffect;
    rec.recent = recent;

    const idSig = JSON.stringify([identity.name, identity.role, identity.ring, identity.inner, identity.innerColor, identity.effects, (identity.avatar || '').length]);
    const sig = JSON.stringify([name, roleLabel, leaderName, normState, active, phase, rawState, startMs, stepCount, idSig, toolEffect, recent, handoff, liveText, steps]);
    if (rec.sig === sig) return false;
    rec.sig = sig;
    rec.panel.dataset.state = normState;
    rec.panel.dataset.work = String(active);
    rec.panel.dataset.delegateId = String(d.id || '');
    rec.panel.setAttribute('aria-label', `${name} 执行进度`);
    applyContactEffects(rec.panel, identity.effects);
    const hState = delegateHaloState(phase, normState, rawState, hasRunningStep);
    if (typeof rec.ring.insertAdjacentHTML === 'function') {
      paintRoleRing(rec.ring, identity, hState, doc, {toolEffect, recent, live: active});
    } else {
      rec.ring.dataset.state = hState;
      rec.ring.dataset.ringEffect = identity.ring || 'orbit';
      rec.ring.setAttribute('aria-label', name);
    }

    setText(rec.nameEl, name);
    setText(rec.roleEl, roleLabel);
    rec.roleEl.hidden = !roleLabel || roleLabel === name;
    setText(rec.countEl, stepCount > 0 ? `${stepCount} 步` : '');
    rec.countEl.hidden = stepCount <= 0;

    const {text, slow, elapsedS} = formatDelegateStatus(rec);
    setText(rec.statusEl, text);
    rec.panel.dataset.slow = String(slow);

    // Concise, natural collaboration dialogue lines (only when purposeful).
    const talks = [];
    if (handoff) talks.push({speaker: leaderName, role: 'leader', text: handoff});
    if (active) {
      if (liveText) talks.push({speaker: name, role: 'worker', text: liveText});
      else if (steps.length === 0) talks.push({speaker: name, role: 'worker', text: '收到，已进入执行状态，请同步帮我观察。'});
    } else if (normState === 'done') {
      talks.push({speaker: name, role: 'worker', text: liveText || '已完成并整理好验证依据，交回给你复核。'});
    } else if (normState === 'failed') {
      talks.push({speaker: name, role: 'worker', text: rawState === 'cancelled' ? '已按指令停止当前执行。' : '执行过程中遇到异常，已交回现场记录。'});
    }
    const nextTalk = rec.talkEl.cloneNode(false);
    for (const line of talks) {
      const row = doc.createElement('div');
      row.className = 'aieyra-delegate-talk-line';
      row.dataset.speakerRole = line.role;
      const who = doc.createElement('span');
      who.className = 'aieyra-delegate-speaker';
      who.textContent = line.speaker;
      const body = doc.createElement('span');
      body.className = 'aieyra-delegate-quote';
      body.textContent = line.text;
      row.append(who, body);
      nextTalk.append(row);
    }
    reconcilePresentation(rec.talkEl, nextTalk, {force: true});
    rec.talkEl.hidden = talks.length === 0;

    const nextSteps = rec.stepsEl.cloneNode(false);
    for (const s of steps) {
      const item = doc.createElement('div');
      item.className = 'aieyra-delegate-step';
      item.dataset.digestKey = s.key;
      item.dataset.kind = s.kind;
      item.dataset.state = s.state;
      const glyph = doc.createElement('span');
      glyph.className = 'aieyra-delegate-step-glyph';
      glyph.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${TOOL_ICON_GLYPHS[s.kind] || TOOL_ICON_GLYPHS.shell}</svg>`;
      const label = doc.createElement('span');
      label.className = 'aieyra-delegate-step-label';
      label.textContent = s.label;
      item.append(glyph, label);
      if (s.badge) {
        const badge = doc.createElement('span');
        badge.className = 'aieyra-delegate-step-badge';
        badge.textContent = s.badge;
        item.append(badge);
      }
      const meta = doc.createElement('span');
      meta.className = 'aieyra-delegate-step-meta';
      meta.textContent = s.meta;
      item.append(meta);
      nextSteps.append(item);
    }
    reconcilePresentation(rec.stepsEl, nextSteps, {force: true});
    rec.stepsEl.hidden = steps.length === 0;
    const showEmpty = steps.length === 0 && active && elapsedS >= 45;
    rec.emptyEl.hidden = !showEmpty;
    if (showEmpty) {
      setText(rec.emptyEl, `正在深度构思与生成内容（已用 ${formatDurationShort(elapsedS)}）…`);
    }
    return true;
  }

  function clear() {
    needsWakeSync = false;
    clearDelegateClock();
    cancelCeilingMotions();
    win.cancelAnimationFrame(layoutRaf);layoutRaf=0;
    win.clearTimeout(fadeTimer);
    fadeTimer = 0;
    win.cancelAnimationFrame(scrollRaf);
    scrollRaf = 0;
    scrollTarget = null;
    for (const entry of rowMap.values()) clearEntryTimers(entry);
    viewport.style.transition = '';
    viewport.style.opacity = '';
    viewport.style.transform = '';
    viewport.replaceChildren();
    rowMap.clear();
    delegateMap.clear();
    viewport.hidden = true;
    setCeilingLocked(false, false);
  }

  function ensureEntry(key, kind, normState) {
    let entry = rowMap.get(key);
    if (entry&&entry.kind===kind) return {entry, created: false};
    if(entry){clearEntryTimers(entry);entry.row.remove();}
    const row = doc.createElement('div');
    row.className = 'aieyra-t-row';
    row.dataset.kind = kind;
    row.dataset.state = normState;
    row.dataset.expanded = 'false';
    row.dataset.manual = 'false';
    row.dataset.detailState = 'glance';

    const icon = makeToolIcon(doc, kind);
    const main = doc.createElement('div');
    main.className = 'aieyra-t-main';
    main.innerHTML = `<div class="aieyra-t-brief-line"><span class="aieyra-t-brief-text"></span><span class="aieyra-t-reaction" hidden></span><span class="aieyra-t-meta"></span></div><div class="aieyra-t-detail"></div>`;
    const briefEl = main.querySelector('.aieyra-t-brief-text');
    const reactionEl = main.querySelector('.aieyra-t-reaction');
    const metaEl = main.querySelector('.aieyra-t-meta');
    const detailEl = main.querySelector('.aieyra-t-detail');
    const control=main.querySelector('.aieyra-t-brief-line');
    entry = {row, briefEl, reactionEl, metaEl, detailEl, control, sig: '', kind, collapseTimer: 0, glanceRaf: 0};
    if(kind==='prose')control.removeAttribute('title');
    else{
      detailEl.id='tool-stream-detail-'+(++detailSequence);
      control.setAttribute('role','button');
      control.setAttribute('aria-controls',detailEl.id);
      control.setAttribute('aria-expanded','false');
      control.tabIndex=0;
      control.onkeydown=e=>{
        if(e.key!=='Enter'&&e.key!==' ')return;
        e.preventDefault();e.stopPropagation();if(!e.repeat)control.click();
      };
      control.onclick=toggle;
      detailEl.addEventListener('click',event=>{
        const pill=event.target.closest('.aieyra-t-node-pill');
        if(pill&&pill.dataset.nodeId){
          event.stopPropagation();
          row.dispatchEvent(new win.CustomEvent('aieyra:board-hint',{
            bubbles:true,
            detail:{
              schema:'aieyra.hub.board-hint/1',
              origin:'user_click',
              action:'open_node',
              node_ids:[pill.dataset.nodeId],
              severity:pill.dataset.severity||'info',
              auto_focus:true,
              respect_user_camera_ms:0,
              pulse_duration_ms:2000,
            },
          }));
          return;
        }
        if(!event.target.closest('.aieyra-t-clip-hint'))return;
        event.stopPropagation();control.focus({preventScroll:true});toggle();
      });
    }
    function toggle(){
      if(!detailEl.childElementCount)return;
      clearEntryTimers(entry);
      const opening=row.dataset.expanded!=='true';
      row.dataset.manual='true';
      detailState(entry,opening?'open':'collapsed');
      if(opening)row.dispatchEvent(new win.CustomEvent('aieyra:brief-reading',{bubbles:true}));
    }
    row.append(icon, main);
    viewport.append(row);
    rowMap.set(key, entry);
    return {entry, created: true};
  }

  function paintEntry(entry,state,title,reaction,meta,render){
    const {row,briefEl,reactionEl,metaEl,detailEl,control}=entry;
    if(row.dataset.state!==state)row.dataset.state=state;
    setText(briefEl,title);setText(reactionEl,reaction);setText(metaEl,meta);
    if(reactionEl.hidden!==!reaction)reactionEl.hidden=!reaction;
    const next=detailEl.cloneNode(false);
    render(next);
    // Preserve the selected output, expanded viewport and focus. The action
    // handler lives on the stable detail element, not in the candidate tree.
    reconcilePresentation(detailEl,next,{force:true});
    const hasDetail=detailEl.childElementCount>0;
    if(hasDetail!==entry.hasDetail){
      if (!hasDetail && entry.hasDetail) entry.row.dataset.manual = 'false';
      entry.hasDetail=hasDetail;control.tabIndex=hasDetail?0:-1;
      control.setAttribute('aria-disabled',String(!hasDetail));
      control.removeAttribute('title');
      control.setAttribute('aria-label',hasDetail?`${title}，点击展开或折叠详情`:title);
    }
    entry.dirtyCollapse=true;
  }

  function update({scope = '', active = false, operations = [], notes = [], delegates = []} = {}) {
    if(closed)return false;
    if (scope !== lastScope) {
      lastScope = scope;
      clear();
    }
    // 压缩记忆等后台维护动作不展示工具执行条（由光环动效与状态栏呈现）
    const visibleOps = reconcileOperations(Array.isArray(operations) ? operations : []).map(displayOperation);
    const visibleNotes = (Array.isArray(notes) ? notes : []).filter(n => n && n.kind !== 'thought' && n.id && n.text);
    const visibleDelegates = (Array.isArray(delegates) ? delegates : []).filter(d => d && d.id && (d.name || d.role_label || d.roleLabel));
    if (!active || (!visibleOps.length && !visibleNotes.length && !visibleDelegates.length)) {
      if(!motion()){if(!viewport.hidden)clear();return false;}
      if (!viewport.hidden && !fadeTimer) {
        const fadeScope = lastScope;
        viewport.style.transition = 'opacity 260ms ease, transform 260ms ease';
        viewport.style.opacity = '0';
        viewport.style.transform = 'translateY(6px)';
        fadeTimer = win.setTimeout(() => {
          fadeTimer = 0;
          if (closed || lastScope !== fadeScope) return;
          clear();
        }, 280);
      }
      return false;
    }

    if (fadeTimer) {
      win.clearTimeout(fadeTimer);
      fadeTimer = 0;
      viewport.style.transition = '';
      viewport.style.opacity = '';
      viewport.style.transform = '';
    }
    if(viewport.hidden)viewport.hidden = false;

    const grouped = groupOperations(visibleOps);
    // Keep interim prose and tool receipts in the order in which they arrived.
    const items = [
      ...visibleNotes.map((n, idx) => ({type: 'note', note: n, ts: timeMs(n.ts), order: idx})),
      ...grouped.map((g, idx) => {
        const first = (g.type === 'batch' || g.type === 'poll') ? g.ops[0] : g.op;
        const ts = timeMs(first?.started_at || first?.ts);
        return {...g, ts, order: 10000 + idx};
      }),
    ].sort((a, b) => {
      const aHas = a.ts > 0 ? 0 : 1;
      const bHas = b.ts > 0 ? 0 : 1;
      if (aHas !== bHas) return aHas - bHas;
      if (a.ts !== b.ts) return a.ts - b.ts;
      return a.order - b.order;
    });

    const keepKeys = new Set();
    const keepDelegates = new Set();
    const activeDelegate = visibleDelegates.find(d => d.active) || null;
    let addedNew = false;
    let changed = false;
    const toolEntries = [];

    for (const item of items) {
      if (item.type === 'note') {
        const n = item.note;
        const kind = 'prose';
        const key = `note:${n.id}`;
        keepKeys.add(key);
        const {entry, created} = ensureEntry(key, kind, 'done');
        if (created) addedNew = true;
        const sig = JSON.stringify([kind, n.text, n.meta || '']);
        if (entry.sig !== sig) {
          changed=true;
          entry.sig = sig;
          entry.row.dataset.state = 'done';
          entry.row.dataset.detailState = 'collapsed';
          entry.briefEl.textContent = n.text;
          entry.reactionEl.hidden = true;
          entry.metaEl.textContent = n.meta || '';
        }
        continue;
      }

      if (item.type === 'batch') {
        const ops = item.ops;
        const key = item.id;
        keepKeys.add(key);
        const batch=projectBatch(ops);
        const {state:normState,brief,reaction,meta:metaText,rows}=batch;
        const {entry, created} = ensureEntry(key, 'batch', normState);
        if (created) addedNew = true;
        toolEntries.push({entry, normState, kind: 'batch'});
        if (!sameBatch(entry.batch,batch)) {
          entry.batch = batch;
          changed=true;
          paintEntry(entry,normState,brief,reaction,metaText,next=>renderBatchDetail(next,rows));
        }
        continue;
      }

      if (item.type === 'poll') {
        const ops = item.ops;
        const key = item.id;
        keepKeys.add(key);
        const poll = projectPoll(ops, {polling: item.polling});
        const {entry, created} = ensureEntry(key, poll.kind, poll.state);
        if (created) addedNew = true;
        entry.row.dataset.poll = 'true';
        toolEntries.push({entry, normState: poll.state, kind: 'batch'});
        if (!samePoll(entry.poll, poll)) {
          entry.poll = poll;
          changed = true;
          paintEntry(entry, poll.state, poll.brief, poll.reaction, poll.meta, next => renderPollDetail(next, poll));
        }
        continue;
      }

      const op = item.op;
      const kind = item.kind;
      // Plan 每次修订号变化都作为队列尾部新条目再显，避免旧 Plan 被拱走后看不到最新进度
      const revision=kind==='plan'?op.revision||extractPlanSteps(op).map(s=>s.state).join(','):'';
      const key=JSON.stringify(['call',ownerOf(op),op.id||op.call_id||op.sequence||[kind,item.order],revision]);
      keepKeys.add(key);

      const normState = normalizeState(op.state, op);
      const diagSeverity = extractDiagnosticSeverity(op, normState);
      const isLiveWaitSync = Boolean(normState === 'running' && activeDelegate && isDelegationWaitOp(op));
      const waitStartMs = isLiveWaitSync ? (timeMs(op.started_at || op.ts) || timeMs(activeDelegate.started_at) || Date.now()) : 0;
      const baseBrief = summarizeBrief(op, kind);
      const briefText = isLiveWaitSync && !op.progress?.worker
        ? `同步等待 ${String(activeDelegate.identity?.name || activeDelegate.name || '执行者').trim().slice(0, 24)} 完成`
        : baseBrief;
      const reactionText = emotionReaction(op, normState, kind);
      const metaText = isLiveWaitSync ? formatWaitSyncMeta(waitStartMs) : stateMetaText(op, normState, kind);
      const sig = JSON.stringify([kind,normState,diagSeverity,briefText,reactionText,isLiveWaitSync?'wait_sync':metaText,op.command,textFingerprint(op.output),textFingerprint(op.detail),op.patch,previewFingerprint(op.preview||op.data),op.targets,op.query,op.results,op.path,op.changes,op.steps]);

      const {entry, created} = ensureEntry(key, kind, normState);
      entry.waitSync = isLiveWaitSync ? {startMs: waitStartMs} : null;
      if (created) {
        addedNew = true;
        entry.row.dataset.operationId = op.id || op.call_id || '';
      }
      if (diagSeverity) entry.row.dataset.severity = diagSeverity;
      else delete entry.row.dataset.severity;
      toolEntries.push({entry, normState, kind});

      if (entry.sig !== sig) {
        entry.sig = sig;
        changed=true;
        paintEntry(entry,normState,briefText,reactionText,metaText,next=>renderOperationDetail(doc,entry.row,next,op,kind));
      } else if (isLiveWaitSync) {
        setText(entry.metaEl, metaText);
      }
    }

    // Only collapse previous completed tools once a newer tool/batch has arrived.
    // The latest tool stays open until superseded so the user is never cut off mid-read.
    const lastIdx = toolEntries.length - 1;
    toolEntries.forEach(({entry, normState, kind}, idx) => {
      const isLatest = idx === lastIdx;
      if(!entry.dirtyCollapse&&entry.latest===isLatest)return;
      entry.latest=isLatest;entry.dirtyCollapse=false;
      if(entry.row.dataset.manual==='true')return;
      clearEntryTimers(entry);
      scheduleAutoCollapse(entry,normState,kind,isLatest);
    });

    for (const d of visibleDelegates) {
      const dKey = `delegate:${d.id}:${d.generation ?? 0}`;
      keepDelegates.add(dKey);
      const {rec, created} = ensureDelegatePanel(dKey);
      if (created) addedNew = true;
      if (paintDelegatePanel(rec, d)) changed = true;
    }

    for (const [key, entry] of rowMap.entries()) {
      if (!keepKeys.has(key)) {
        clearEntryTimers(entry);
        entry.row.remove();
        rowMap.delete(key);
        changed=true;
      }
    }
    for (const [dKey, rec] of delegateMap.entries()) {
      if (!keepDelegates.has(dKey)) {
        rec.panel.remove();
        delegateMap.delete(dKey);
        changed = true;
      }
    }

    let position=0;
    // Pin active specialist companion panels at the TOP of the tool stream (right under the
    // primary role's anchored header) so both roles form a top-aligned dual-halo hierarchy.
    for (const dKey of keepDelegates) {
      const panel = delegateMap.get(dKey).panel, at = viewport.children[position++];
      if (panel === at) continue;
      if (viewport.moveBefore) viewport.moveBefore(panel, at || null); else viewport.insertBefore(panel, at || null);
      changed = true;
    }
    for(const key of keepKeys){
      const row=rowMap.get(key).row,at=viewport.children[position++];
      if(row===at)continue;
      if(viewport.moveBefore)viewport.moveBefore(row,at||null);else viewport.insertBefore(row,at||null);
      changed=true;
    }
    syncDelegateClock();
    if(changed&&following()){
      if(hidden())needsWakeSync=true;
      else queueLayout(()=>{
        if(ceilingLocked)smoothScrollToEnd(viewport);
        else if(followOuter&&hasOverflow(scroller)){smoothScrollToEnd(scroller);checkCeilingLock();}
        else if(addedNew)checkCeilingLock();
      });
    }
    return true;
  }

  return {
    node: viewport,
    update,
    clear,
    checkCeilingLock,
    unlockCeiling() { setCeilingLocked(false, false); },
    get active() { return !viewport.hidden && (rowMap.size > 0 || delegateMap.size > 0); },
    get ceilingLocked() { return ceilingLocked; },
    close() {
      closed=true;
      clearDelegateClock();
      doc.removeEventListener?.('visibilitychange', onVisibility);
      bodyVisibilityObserver?.disconnect();
      viewport.removeEventListener('wheel', onViewportWheel);
      viewport.removeEventListener('keydown', onViewportKeydown);
      clear();
      viewport.remove();
    },
  };
}
