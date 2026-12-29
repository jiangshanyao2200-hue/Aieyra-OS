// AI-NODE: link.feed | Link 只读项目动态投影 | buildProjectFeed | link.sharing
// Pure projection from public office snapshots to human-readable read-only feed items.
// Never fabricates speakers, handoffs or completion; never exposes private keys, receipts or checkpoints.
import {timestamp, communicationLabel, stationStatusDetail} from './station-status.mjs';

const DEFAULT_STATES = Object.freeze({
  working: '工作中',
  running: '工作中',
  waiting: '等待确认',
  waiting_user: '等待确认',
  paused: '已暂停',
  deferred: '待回报',
  expired: '联络过期',
  revoked: '已撤权',
  idle: '待命',
  lost: '暂时失联',
  stale: '暂时失联',
  offline: '连接已断开',
  checking: '核对中',
  sync: '核对中',
  error: '异常',
  unknown: '状态未知',
});

const ISSUE_KINDS = Object.freeze({
  connection: '连接',
  delivery: '消息',
  status: '状态',
  layout: '位置',
  conflict: '修改冲突',
  other: '其他',
});

const PRIVATE_KEYS = new Set([
  'native_session_id', 'challenge', 'receipt', 'token', 'secret',
  'checkpoint_body', 'private_body', 'credential', 'csrf',
  'other_task', 'other_brief', 'other_task_id', 'other_summary', 'private_task',
]);

function withSpace(subject, predicate) {
  if (!subject) return predicate || '';
  if (!predicate) return subject;
  return /[A-Za-z0-9]$/.test(subject) && !/^[，。、；：！？\s]/.test(predicate)
    ? `${subject} ${predicate}`
    : `${subject}${predicate}`;
}

function cleanText(value, maxLen = 240) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > maxLen ? text.slice(0, maxLen - 1) + '…' : text;
}

export function formatRelativeTime(value, now = Date.now()) {
  const t = timestamp(value);
  if (!Number.isFinite(t)) return '';
  const diff = now - t;
  if (diff >= -60000 && diff < 60000) return '刚刚';
  if (diff >= 60000 && diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
  const date = new Date(t);
  const current = new Date(now);
  const clock = date.toTimeString().slice(0, 5);
  if (date.toDateString() === current.toDateString()) return clock;
  return (date.getMonth() + 1) + '/' + date.getDate() + ' ' + clock;
}

export function formatClock(value, now = Date.now()) {
  const t = timestamp(value);
  if (!Number.isFinite(t)) return '';
  const date = new Date(t);
  const current = new Date(now);
  const clock = date.toTimeString().slice(0, 5);
  return date.toDateString() === current.toDateString()
    ? clock
    : (date.getMonth() + 1) + '/' + date.getDate() + ' ' + clock;
}

export function formatFeedTimeGroup(value, now = Date.now()) {
  const t = timestamp(value);
  if (!Number.isFinite(t) || t <= 0) return '';
  const date = new Date(t);
  const current = new Date(now);
  if (date.toDateString() === current.toDateString()) return '今天';
  const yesterday = new Date(current.getFullYear(), current.getMonth(), current.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return '昨天';
  if (date.getFullYear() === current.getFullYear()) return `${date.getMonth() + 1}月${date.getDate()}日`;
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

export function sanitizePublicRecord(record) {
  if (!record || typeof record !== 'object') return record;
  if (Array.isArray(record)) return record.map(sanitizePublicRecord);
  const out = {};
  for (const [k, v] of Object.entries(record)) {
    if (PRIVATE_KEYS.has(k)) continue;
    out[k] = v && typeof v === 'object' ? sanitizePublicRecord(v) : v;
  }
  return out;
}

// Transport can lapse after a deliberate pause or request for confirmation.
// Keep the last explicit decision visible without declaring live execution.
function previousDecision(detail) {
  return detail.contactKind==='expired'&&['waiting','paused'].includes(detail.executionKind)
    ? '上次回报为'+detail.executionText : '';
}
function memberStateOf(member, detail) {
  if(detail.contactKind==='expired')return detail.awaitingReport||previousDecision(detail)?detail.field:'expired';
  if(detail.contactKind==='revoked')return 'revoked';
  if(detail.contactKind==='disconnected')return 'offline';
  return member.state||'unknown';
}

/**
 * Derive honest, evidence-bound public visibility for "最后确认步骤" and "何时可接续".
 * Preserves the checkpoint 403 permission boundary: never guesses or leaks private checkpoint text.
 */
export function publicProgressMeta(station, now = Date.now(), { hasActiveTask = false } = {}) {
  const detail = stationStatusDetail(station, { now, hasActiveTask });
  const brief = station?.reported ? cleanText(station.brief, 240) : '';
  const lastStep = brief || '未知';
  const expected = (detail.executionKind==='expected_window'||detail.busy)&&timestamp(station?.expected_until)>now
    ? formatClock(station.expected_until, now) : '';
  let resumableAt = expected ? `预计 ${expected} 前回报` : '未知';
  const interruptionNote = detail.awaitingReport ? '' : detail.contactKind === 'expired'
    ? [detail.isOnDemand&&'按需收信','联络已过期',hasActiveTask&&'原单仍在办',previousDecision(detail)||'当前执行未知'].filter(Boolean).join('，')
    : detail.contactKind === 'revoked'
      ? '工位访问已撤权'
      : detail.contactKind === 'disconnected'
        ? detail.contactText
        : ['lost', 'stale'].includes(station?.state)
          ? '中断原因待核对'
          : station?.state === 'paused'
            ? '已暂停，恢复条件见执行工位内部记录'
            : '';
  if (!expected && interruptionNote) {
    resumableAt = `未知（${interruptionNote}）`;
  }
  return { lastStep, resumableAt, interruptionNote };
}

// The public counters cover different messages. A running station is not proof
// of work on a particular handoff, and a reminder is not a receipt.
const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
export function describeTrafficState(station) {
  const t = station?.traffic;
  if (!t) return '';
  return [
    count(t.unread) && t.unread + ' 条待签收',
    count(t.awaiting_action) && t.awaiting_action + ' 条已签收待接手',
    count(t.in_progress) && t.in_progress + ' 条已接手待交回',
  ].filter(Boolean).join(' · ');
}

function joinNames(list, limit = 2) {
  const names = [...new Set(list.filter(Boolean))];
  if (!names.length) return '';
  if (names.length <= limit) return names.join('、');
  return `${names.slice(0, limit).join('、')} 等成员`;
}

/**
 * Compose one calm, natural human-language status line without mechanical
 * "N 人在忙 · M 条已送到待查收" dashboard counters, while strictly preserving
 * honest ownership, on-demand delivery and interruption boundaries.
 */
export function composeHumanSummary({ members = [], issues = [], delivery = null, counts = {}, activeTaskActors = null, claims = [] } = {}) {
  const hasTask = m => Boolean(activeTaskActors && m.actor && activeTaskActors.has(m.actor));
  const detailed = members.map(m => ({ m, name: cleanText(m.name), detail: stationStatusDetail(m, { hasActiveTask: hasTask(m) }) }));
  const busyNames = detailed.filter(x => x.detail.executionKind === 'working').map(x => x.name).filter(Boolean);
  const waitingNames = detailed.filter(x => x.detail.executionKind === 'waiting').map(x => x.name).filter(Boolean);
  const expiredActiveNames = detailed.filter(x => x.detail.isExpiredWithActiveTask&&x.detail.executionKind==='unknown').map(x => x.name).filter(Boolean);
  const expiredOtherNames = detailed.filter(x => x.detail.executionKind==='unknown'&&x.detail.contactKind === 'expired' && !x.detail.isExpiredWithActiveTask && !x.detail.isRealFinish).map(x => x.name).filter(Boolean);
  const pausedNames = detailed.filter(x => x.detail.executionKind === 'paused').map(x => x.name).filter(Boolean);
  const disconnected = detailed.filter(x => x.detail.contactKind === 'disconnected');
  const revokedNames = detailed.filter(x => x.detail.contactKind === 'revoked').map(x => x.name).filter(Boolean);
  const lostNames = detailed.filter(x => x.detail.contactKind === 'lost').map(x => x.name).filter(Boolean);
  const unreadNames = members.filter(m => count(m.traffic?.unread)).map(m => cleanText(m.name)).filter(Boolean);
  const awaitingTakeNames = members.filter(m => count(m.traffic?.awaiting_action)).map(m => cleanText(m.name)).filter(Boolean);
  const returningNames = members.filter(m => count(m.traffic?.in_progress)).map(m => cleanText(m.name)).filter(Boolean);
  const hasUnassignedIssue = issues.some(i => !i.latest_note?.name);
  const hasUnknownOwner = (delivery?.unassigned || 0) > 0;

  const clauses = [];
  for (const {name,detail} of detailed){
    if(!name)continue;
    if(detail.contactKind==='binding_invalid')clauses.push(withSpace(name,'绑定已失效'));
    else if(detail.executionKind==='repurposed')clauses.push(withSpace(name,'正处理其他任务'));
    else if(detail.executionKind==='expected_window'){
      const eta=detail.expectedClock;
      clauses.push(withSpace(name,eta?(detail.awaitingReport?'待回报，':'')+`预计 ${eta} 前回报`:'待回报'));
    }
  }
  if (busyNames.length) {
    clauses.push(withSpace(joinNames(busyNames), '正在推进'));
  }
  if (waitingNames.length) {
    clauses.push(withSpace(joinNames(waitingNames), '等你确认'));
  }
  if (hasUnassignedIssue) {
    clauses.push('有事项尚未认领');
  } else if (hasUnknownOwner) {
    clauses.push('有事项归属待核对');
  }
  if (expiredActiveNames.length && clauses.length < 2) {
    clauses.push(withSpace(
      joinNames(expiredActiveNames),
      clauses.length === 0 ? '联络过期，原单在办，当前执行未知' : '联络过期，原单在办'
    ));
  }
  if (clauses.length < 2) {
    const pending = [
      [unreadNames, '待签收'], [awaitingTakeNames, '待接手'], [returningNames, '待交回'],
    ].filter(([names]) => names.length);
    const contacts = [...new Set(pending.flatMap(([names]) => names))];
    if (contacts.length === 1) clauses.push(withSpace(contacts[0], '有消息' + pending.map(([,state]) => state).join('、')));
    else if (contacts.length) clauses.push(withSpace(joinNames(contacts), '有消息待跟进'));
  }
  if (!busyNames.length && !waitingNames.length) {
    if (expiredOtherNames.length && clauses.length < 2) clauses.push(withSpace(joinNames(expiredOtherNames), '联络过期，当前执行未知'));
    if (pausedNames.length && clauses.length < 2) clauses.push(withSpace(joinNames(pausedNames), '已暂停'));
    if (revokedNames.length && clauses.length < 2) clauses.push(withSpace(joinNames(revokedNames), '已撤权'));
    for(const label of new Set(disconnected.map(x=>x.detail.contactText))){
      const names=disconnected.filter(x=>x.detail.contactText===label).map(x=>x.name).filter(Boolean);
      if(names.length&&clauses.length<2)clauses.push(withSpace(joinNames(names),label));
    }
    if (lostNames.length && clauses.length < 2) clauses.push(withSpace(joinNames(lostNames), '暂时失联'));
  }

  if (clauses.length) return clauses.slice(0, 2).join('，');
  if (claims.length) {
    const tasks = claims.filter(c => c.task).length, scopes = claims.length - tasks;
    return [tasks && tasks + ' 张工单在办', scopes && scopes + ' 项范围仍被认领'].filter(Boolean).join('，');
  }
  if (counts.totalMembers > 0) {
    const allRealFinished = detailed.length > 0 && detailed.every(x => x.detail.isRealFinish);
    const allTrulyStandby = detailed.length > 0 && detailed.every(x => x.detail.isRealFinish || x.detail.executionKind === 'idle' || x.detail.executionKind === 'idle_with_task');
    if (allRealFinished) return '当前成员已收工待命';
    if (allTrulyStandby) return '当前成员均已待命';
    return '当前成员状态待核对';
  }
  return '这里还没有公开动态';
}

function stateLabel(state, labels) {
  if (!state) return '状态未知';
  return labels?.[state] || DEFAULT_STATES[state] || '状态未知';
}

function stationTone(state) {
  if (state === 'working' || state === 'running') return 'working';
  if (state === 'waiting' || state === 'waiting_user') return 'waiting';
  if (state === 'paused' || state === 'deferred' || state === 'expired') return 'paused';
  if (state === 'revoked') return 'alert';
  if (state === 'lost' || state === 'stale' || state === 'offline') return 'lost';
  if (state === 'error') return 'alert';
  return 'idle';
}

function makeDetail({ fullText, source, owner, at, lastStep, resumableAt, ref, paths, note }) {
  const cleanFull = cleanText(fullText, 400);
  const cleanPaths = Array.isArray(paths) ? paths.filter(p => typeof p === 'string' && p.length) : [];
  if (!cleanFull && !ref && !cleanPaths.length && !note && lastStep === undefined && resumableAt === undefined) {
    return null;
  }
  return {
    fullText: cleanFull,
    source: source || '公开动态',
    owner: owner || '还不清楚谁在处理',
    at: Number.isFinite(timestamp(at)) ? timestamp(at) : null,
    lastStep: lastStep ?? '未知',
    resumableAt: resumableAt ?? '未知',
    ref: ref || '',
    paths: cleanPaths,
    note: cleanText(note, 240),
  };
}

// Plan feedback, ticket state and message receipts have separate lifecycles.
// The current owner preview may include longer plan documents. Only project
// metadata and the public per-version feedback roster belong in the feed.
function planRows(plans, pushItem) {
  if (!Array.isArray(plans?.items)) return;
  for (const p of plans.items) {
    if (!p || !cleanText(p.key) || !count(p.version)) continue;
    const blocked = p.state === 'blocked';
    const awaiting = p.global && Array.isArray(p.awaiting) ? p.awaiting : [];
    if (!blocked && !awaiting.length) continue;
    const author = cleanText(p.station) || '计划负责人待核对';
    const feedback = awaiting.map(row => {
      const name = cleanText(row?.station) || '工位待核对';
      return withSpace(name, row?.opened === true ? '已打开，待反馈'
        : row?.opened === false ? '尚未打开' : '待反馈');
    });
    const known = p.global && Number.isSafeInteger(p.confirmed) && p.confirmed >= 0
      && Number.isSafeInteger(p.recipients) && p.recipients >= p.confirmed;
    const progress = known ? '已反馈 ' + p.confirmed + '/' + p.recipients : '';
    const ref = cleanText(p.key) + ' · 第 ' + p.version + ' 版';
    const badge = blocked ? '计划受阻' : '计划待反馈';
    pushItem({
      id: 'plan:' + p.key + ':' + p.version, seq: 0, section: 'current', priority: blocked ? 1 : 2,
      standalone: true, kind: 'plan', icon: blocked ? 'alert' : 'waiting', tone: blocked ? 'alert' : 'waiting',
      actor: '', author, verb: badge, badge, headline: cleanText(p.title, 140) || ref,
      subline: [ref, progress, awaiting.length && awaiting.length + ' 个工位待反馈'].filter(Boolean).join(' · '),
      at: 0, timeText: '',
      details: makeDetail({source: p.global ? '全局计划' : '工位计划', owner: author, ref,
        lastStep: progress || '未知', note: feedback.join(' · ')}),
    });
  }
}

function handoffSummary(delivery, claims, fallback) {
  const tasks = count(delivery?.blocked_tasks) || claims.filter(c => c.task && c.status === 'blocked').length;
  const plans = count(delivery?.blocked), pending = count(delivery?.pending);
  const overlaps = count(delivery?.conflict_count);
  const parts = [
    tasks && tasks + ' 张工单受阻', plans && plans + ' 项计划受阻',
    overlaps && overlaps + ' 处范围重叠', pending && '待收 ' + pending + ' 份计划反馈',
  ].filter(Boolean);
  return parts.length ? parts.join('，') : fallback;
}

export function buildProjectFeed({
  project = '',
  projectName = '',
  data = null,
  roster = [],
  enabled = true,
  offline = false,
  readable = true,
  demo = false,
  labels = null,
  now = Date.now(),
} = {}) {
  const cleanData = data ? sanitizePublicRecord(data) : null;
  const claims = [...(cleanData?.claims || []), ...(cleanData?.task_claims || [])];
  const activeTaskActors = new Set(
    claims
      .filter(c => Boolean(c?.task) || (typeof c?.origin === 'string' && c.origin.startsWith('TASK-')))
      .map(c => c.actor)
      .filter(Boolean)
  );
  const received = Array.isArray(cleanData?.stations) ? cleanData.stations : (Array.isArray(roster) ? sanitizePublicRecord(roster) : []);
  const members = received.map(m=>{
    const row={...m,observationTime:now,frameOnline:!offline};
    const detail=stationStatusDetail(row,{hasActiveTask:activeTaskActors.has(m?.actor)});
    if(detail.busy||(detail.executionKind==='waiting'&&detail.contactKind!=='expired')||detail.executionKind==='idle_with_task'||detail.isRealFinish||detail.executionKind==='idle')return row;
    return {...row,state:detail.field,reported:false,brief:undefined};
  });
  const memberByActor = new Map(members.filter(m => m?.actor).map(m => [m.actor, m]));

  // Three explicit missing-data / error states (never claim "全部完成" when data is missing)
  if (!readable) {
    return {
      project,
      projectName: projectName || project,
      mode: demo ? 'demo' : 'live',
      banner: '',
      emptyState: '暂时读不到这个项目',
      summary: '暂时读不到这个项目',
      counts: { busy: 0, unassigned: 0, waiting: 0, paused: 0, lost: 0, totalMembers: 0 },
      items: [],
      members: [],
      build: null,
      latestSeq: 0,
      readOnly: true,
    };
  }

  const banner = offline
    ? '暂时连不上，显示上次的进展'
    : !enabled
      ? '项目板暂不可用'
      : '';

  const issues = Array.isArray(cleanData?.issues) ? cleanData.issues : [];
  const rawEvents = Array.isArray(cleanData?.events) ? cleanData.events : [];
  const plans = cleanData?.plans || null;
  const delivery = plans?.delivery || null;

  // Deduplicate events by seq and collapse consecutive identical status updates from the same actor
  const seenSeq = new Set();
  const dedupedEvents = [];
  for (const ev of rawEvents) {
    const seq = ev?.seq;
    if (seq !== undefined && seenSeq.has(seq)) continue;
    if (seq !== undefined) seenSeq.add(seq);
    dedupedEvents.push(ev);
  }

  const activeClaimSeqs = new Set(claims.filter(c => c?.seq !== undefined).map(c => c.seq));
  const openIssueSeqs = new Set(issues.filter(i => i?.seq !== undefined).map(i => i.seq));

  const items = [];
  const seenFeedKeys = new Set();
  const pushItem = item => {
    if (!item || seenFeedKeys.has(item.id)) return;
    seenFeedKeys.add(item.id);
    items.push(item);
  };

  // 1. Open issues (unassigned or being followed up) - high visibility, standalone
  for (const item of issues) {
    const diag = item.diagnostic || {};
    const targetName = cleanText(diag.name) || '相关工位';
    const kindName = ISSUE_KINDS[item.category] || '待处理';
    const note = item.latest_note;
    const hasFollower = Boolean(note?.name);
    // The current issue already shows this note. Older follow-ups still belong in history.
    if (hasFollower && note.seq && cleanText(note.brief)) openIssueSeqs.add(note.seq);
    const author = hasFollower ? cleanText(note.name) : '还没人接';
    const verb = hasFollower ? '已跟进' : '待处理';
    const brief = cleanText(item.brief, 140) || `${targetName}（${kindName}）需要核对`;
    const current = memberByActor.get(diag.actor);
    const meta = current ? publicProgressMeta(current, now) : { lastStep: '未知', resumableAt: '未知' };
    pushItem({
      id: `issue:${item.seq}`,
      seq: item.seq ?? 0,
      priority: 1,
      standalone: true,
      kind: hasFollower ? 'followup' : 'unassigned',
      icon: hasFollower ? 'waiting' : 'alert',
      tone: hasFollower ? 'waiting' : 'alert',
      actor: hasFollower ? (note.actor || '') : '',
      author,
      verb,
      headline: hasFollower ? `${cleanText(note.brief, 120) || brief}` : brief,
      badge: hasFollower ? '已跟进' : '还没人接',
      at: timestamp(note?.at || item.at) || 0,
      timeText: formatRelativeTime(note?.at || item.at, now),
      details: makeDetail({
        fullText: item.brief,
        source: '待处理问题',
        owner: hasFollower ? `${author}（已跟进，尚未确认解决）` : '无人认领',
        at: item.at,
        lastStep: meta.lastStep,
        resumableAt: meta.resumableAt,
        ref: item.seq ? `ISSUE-${item.seq}` : '',
        note: note ? `${cleanText(note.name)}：${cleanText(note.brief)}` : `对象：${targetName} · ${kindName}`,
      }),
    });
  }

  planRows(plans, pushItem);
  const claimRef = c => c.task ? 'TASK-' + c.task : c.seq ? 'SCOPE-' + c.seq : '';
  const refs = new Set(claims.map(claimRef));
  const unknown = new Set(Array.isArray(delivery?.unassigned_refs) ? delivery.unassigned_refs : []);
  const blockedRefs = new Set(Array.isArray(delivery?.blocked_refs) ? delivery.blocked_refs : []);
  const overlaps = new Map();
  for (const pair of Array.isArray(delivery?.conflicts) ? delivery.conflicts : []) {
    if (!Array.isArray(pair?.refs) || pair.refs.length !== 2) continue;
    const [a, b] = pair.refs.map(ref => cleanText(ref));
    if (!a || !b || a === b) continue;
    for (const [from, to] of [[a, b], [b, a]]) {
      if (!overlaps.has(from)) overlaps.set(from, new Set());
      overlaps.get(from).add(to);
    }
  }

  // Keep the real task or scope and its paths when ownership is missing.
  // Only an unmatched public reference needs a separate placeholder.
  if (delivery?.unassigned > 0 && Array.isArray(delivery.unassigned_refs)) {
    for (const ref of delivery.unassigned_refs.filter(ref => !refs.has(ref)).slice(0, 8)) {
      const refText = cleanText(String(ref), 60);
      pushItem({
        id: `unassigned:${refText}`,
        seq: 0,
        priority: 1,
        standalone: true,
        kind: 'unassigned',
        icon: 'alert',
        tone: 'alert',
        actor: '',
        author: '负责人待核对',
        verb: '待确认负责方',
        headline: refText || '暂无负责记录',
        badge: '归属未知',
        at: 0,
        timeText: '',
        details: makeDetail({
          fullText: '服务端未返回有效承接人字段，按规则标注为归属未知，不推定无人管或已指派。',
          source: '项目状态',
          owner: '还不清楚谁在处理',
          lastStep: '未知',
          resumableAt: '未知',
          ref: refText,
        }),
      });
    }
  }

  // 3. Active task & scope claims (named real work in progress)
  for (const claim of claims) {
    const actor = claim.actor || '';
    const member = memberByActor.get(actor);
    const ref = claimRef(claim);
    const blocked = Boolean(claim.task && (claim.status === 'blocked' || (!claim.status && blockedRefs.has(ref))));
    const peers = [...(overlaps.get(ref) || [])];
    const conflict = peers.length ? '与 ' + peers.slice(0, 2).join('、') + (peers.length > 2 ? ' 等' : '') + ' 范围重叠' : '';
    const missing = unknown.has(ref) || (claim.task && !member && claim.name === '工单');
    const author = missing ? '' : cleanText(claim.name || member?.name);
    const hasOwner = Boolean(author);
    const brief = cleanText(claim.brief, 140);
    // A station may own several tickets. Never import a different ticket's
    // checkpoint or ETA into the selected task, even when both are current.
    const target = claim.task || (typeof claim.origin === 'string' && claim.origin.startsWith('TASK-') ? claim.origin.slice(5) : '');
    const detail = member ? stationStatusDetail(member, {hasActiveTask: true, activeTaskId: target, activeTaskTitle: brief}) : null;
    const matching = Boolean(target && member?.reported_task === target);
    const meta = hasOwner && member && matching && !member.other_assignment
      ? publicProgressMeta(member, now, { hasActiveTask: true }) : { lastStep: '未知', resumableAt: '未知' };
    const memberState = member?.state;
    const isBindingInvalid = detail?.contactKind === 'binding_invalid';
    const isRepurposed = Boolean(target && (detail?.executionKind === 'repurposed' ||
      (member?.reported && member.reported_task && !matching)));
    const isExpectedWindow = detail?.executionKind === 'expected_window';
    const isExpired = detail?.contactKind === 'expired';
    const isRevoked = detail?.contactKind === 'revoked';
    const isOffline = detail?.contactKind === 'disconnected';
    const isLost = detail?.contactKind === 'lost';
    const isWorking = detail?.executionKind === 'working';
    const isWaiting = detail?.executionKind === 'waiting';
    const isPaused = detail?.executionKind === 'paused';
    const isError = detail?.executionKind === 'error' || memberState === 'error';
    const isDeferred = !isExpired && memberState === 'deferred';
    const icon = !hasOwner
      ? 'alert'
      : isWorking
        ? 'working'
        : isWaiting
          ? 'waiting'
          : (isError || isRevoked || isBindingInvalid)
            ? 'alert'
            : (isExpired || isPaused || isDeferred || isExpectedWindow || isRepurposed)
              ? 'paused'
              : (isLost || isOffline)
                ? 'lost'
                : 'idle';
    const key = claim.task ? `task:${claim.task}` : `scope:${claim.seq}`;
    const headlineText = brief || ref || '当前条目缺少公开说明';
    const ticket = claim.task && !blocked && claim.status !== 'doing' ? '工单状态未提供' : '';
    // Work remains assigned during a pause or disconnection. Keep ownership
    // on the badge and describe the station separately below the headline.
    let station = '';
    if (detail) {
      if (isBindingInvalid || isRevoked || isOffline || isLost) station = detail.contactText;
      else if (isRepurposed) station = '工位正处理其他任务';
      else if (detail.awaitingReport) station = '工位待回报，当前未连接，当前执行未知';
      else if (previousDecision(detail)) station = previousDecision(detail)+'，联络已过期';
      else if (isExpired) station = '联络过期，当前执行未知';
      else if ((isExpectedWindow && !matching) || (isDeferred && detail.executionKind === 'unknown')) station = '工位待回报，当前执行未知';
      else station = '工位' + detail.executionText;
    }
    const extra = [conflict, ticket, station].filter(Boolean).join(' · ');
    const alert = blocked || !hasOwner || peers.length > 0;
    const currentBadge = blocked ? '工单受阻' : !hasOwner ? '归属未知' : peers.length ? '范围重叠'
      : claim.task ? '工单在办' : '范围已认领';
    const detailNote = [detail?.channelText, peers.length ? '重叠范围关联 ' + peers.join('、') : '']
      .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
      .join(' · ');
    pushItem({
      id: key,
      seq: claim.seq ?? 0,
      section: 'current',
      priority: alert ? 1 : 2,
      standalone: alert || isLost || isOffline || isRevoked || isError || isBindingInvalid,
      kind: !alert && !ticket && isWorking && matching ? 'working' : 'status',
      icon: alert ? 'alert' : ticket ? 'info' : icon,
      tone: alert ? 'alert' : ticket ? 'idle' : icon,
      actor: hasOwner ? actor : '',
      author: hasOwner ? author : '负责人待核对',
      verb: currentBadge,
      headline: headlineText,
      concern: blocked || peers.length ? currentBadge : '',
      subline: extra,
      badge: currentBadge,
      at: timestamp(claim.at || member?.reported_at) || 0,
      timeText: formatRelativeTime(claim.at || member?.reported_at, now),
      details: makeDetail({
        fullText: claim.brief,
        source: claim.task ? (blocked ? '受阻工单' : '在办工单') : '认领范围',
        owner: hasOwner ? author : '未知',
        at: claim.at,
        lastStep: meta.lastStep,
        resumableAt: meta.resumableAt,
        ref,
        paths: claim.paths,
        note: detailNote,
      }),
    });
  }

  // 4. Recent public events (excluding active claims/issues already surfaced above)
  const historyEvents = dedupedEvents.filter(ev => !activeClaimSeqs.has(ev.seq) && !openIssueSeqs.has(ev.seq));
  let prevSig = '';
  for (const ev of historyEvents.slice().reverse()) {
    const actor = ev.actor || '';
    const author = cleanText(ev.name || memberByActor.get(actor)?.name) || '工位待核对';
    const brief = cleanText(ev.brief, 140);
    const sig = `${actor}|${ev.action}|${brief}`;
    if (sig === prevSig) continue; // collapse consecutive duplicate reports
    prevSig = sig;

    let kind = 'progress', icon = 'info', tone = 'idle', verb = '更新进展', badge = '已记录', source = '项目动态';
    if (ev.action === 'finish') {
      kind = 'handoff'; icon = 'done'; tone = 'done'; verb = '已交回，等复查'; badge = '等复查'; source = '交接记录';
    } else if (ev.action === 'resolve') {
      kind = 'resolved'; icon = 'done'; tone = 'done'; verb = '已核对'; badge = '已核对'; source = '问题核验';
    } else if (ev.action === 'note') {
      kind = 'followup'; icon = 'waiting'; tone = 'waiting'; verb = '已跟进'; badge = '已跟进'; source = '问题跟进';
    } else if (ev.action === 'begin') {
      kind = 'working'; icon = 'working'; tone = 'working'; verb = '开始处理'; badge = '已认领'; source = '范围认领';
    } else if (ev.action === 'issue') {
      kind = 'unassigned'; icon = 'alert'; tone = 'alert'; verb = '记录待处理项'; badge = '已记录'; source = '问题记录';
    } else if (ev.action === 'share') {
      kind = 'progress'; icon = 'info'; tone = 'idle'; verb = '公开进展'; badge = '已记录'; source = '公开简报';
    }

    const parent = ev.parent || (ev.ref ? (ev.action === 'finish' ? 'SCOPE-' : 'ISSUE-') + ev.ref : '');
    const member = memberByActor.get(actor);
    const meta = member ? publicProgressMeta(member, now) : { lastStep: brief || '未知', resumableAt: '未知' };
    pushItem({
      id: `event:${ev.seq}`,
      seq: ev.seq ?? 0,
      section: 'history',
      priority: 3,
      standalone: ev.action === 'issue' || ev.action === 'finish',
      kind,
      icon,
      tone,
      actor,
      author,
      verb,
      headline: brief || verb,
      badge,
      at: timestamp(ev.at) || 0,
      timeText: formatRelativeTime(ev.at, now),
      details: makeDetail({
        fullText: ev.brief,
        source,
        owner: author,
        at: ev.at,
        lastStep: meta.lastStep,
        resumableAt: meta.resumableAt,
        ref: [ev.key || (ev.seq ? `BOARD-${ev.seq}` : ''), parent ? `↳ ${parent}` : ''].filter(Boolean).join(' '),
        paths: ev.paths,
      }),
    });
  }

  // 5. Verified member statuses (always shown when a member has a public report, pending receipt, expiry/pause/loss/revocation, or when events are empty)
  const actorsWithLiveItem = new Set(items.filter(i => i.priority <= 2 && i.actor).map(i => i.actor));
  for (const m of members) {
    const actor = m.actor || '';
    const author = cleanText(m.name) || '还不清楚谁在处理';
    const hasActiveTask = activeTaskActors.has(actor);
    const detail = stationStatusDetail(m, { hasActiveTask });
    const meta = publicProgressMeta(m, now, { hasActiveTask });
    const trafficText = describeTrafficState(m);
    const effectiveState = memberStateOf(m, detail);
    const hasPendingDelivery = Boolean(trafficText);
    const hasNotableStatus = Boolean(
      (m.reported && cleanText(m.brief))
      || trafficText
      || ['running', 'working', 'waiting', 'waiting_user', 'paused', 'expired', 'revoked', 'lost', 'stale', 'error'].includes(effectiveState)
      || items.length === 0
    );
    if (!hasNotableStatus || (actorsWithLiveItem.has(actor) && !hasPendingDelivery)) {
      continue;
    }
    const etaClock = detail.expectedClock;
    const label = detail.contactKind === 'disconnected' ? detail.contactText
      : detail.contactKind === 'binding_invalid' ? '绑定失效'
      : detail.executionKind === 'repurposed'
        ? '窗口另用'
        : detail.executionKind === 'expected_window'
          ? (etaClock ? `预计 ${etaClock}` : '待回报')
          : detail.executionKind === 'finished'
            ? detail.executionText
            : stateLabel(effectiveState, labels);
    const tone = stationTone(effectiveState);
    const briefText = m.reported ? cleanText(m.brief, 140) : '';
    const headline = hasPendingDelivery && trafficText
      ? trafficText
      : previousDecision(detail) || briefText
        || (detail.contactKind === 'binding_invalid' ? '工位绑定已失效'
          : detail.executionKind === 'repurposed' ? '窗口正处理其他任务'
            : detail.executionKind === 'expected_window' ? (etaClock ? `预计 ${etaClock} 前回报` : '待回报')
              : detail.contactKind === 'expired' ? (hasActiveTask ? '原单仍在办，联络已过期' : '联络已过期，暂未收到新回报')
                : detail.contactKind === 'revoked' ? '工位已撤权'
                  : trafficText
                    || (detail.contactKind === 'disconnected' ? detail.contactText
                      : tone === 'lost' ? '暂时联系不上，中断原因待核对'
                        : effectiveState === 'deferred' ? '当前执行未知'
                        : tone === 'paused' ? '任务已暂停'
                          : tone === 'waiting' ? '正在等待你的确认'
                            : detail.isRealFinish ? '已收工待命，当前无在办原单'
                              : label));
    const subline = detail.contactKind === 'binding_invalid'
      ? (hasActiveTask ? '原单在办 · 不可沿旧会话续接' : '不可沿旧会话续接')
      : detail.executionKind === 'repurposed'
        ? (hasActiveTask ? '原单在办 · 暂未回报' : '')
        : detail.executionKind === 'expected_window'
          ? (detail.awaitingReport ? '待回报 · 当前未连接 · 当前执行未知' : detail.contactKind === 'expired' ? '联络已过期 · 当前执行未知' : '当前执行未知')
          : detail.contactKind === 'expired'
            ? [hasActiveTask&&'原单在办',previousDecision(detail)?'联络已过期':'当前执行未知'].filter(Boolean).join(' · ')
            : detail.contactKind === 'revoked'
              ? '不再接受该会话续接'
              : tone === 'paused' && meta.resumableAt && meta.resumableAt !== '未知'
                ? `可接续：${meta.resumableAt}`
                : '';
    const noteParts = [];
    for (const part of [detail.channelText, subline, meta.interruptionNote]) {
      const cleaned = cleanText(part, 120);
      if (cleaned && !noteParts.some(existing => existing === cleaned || existing.includes(cleaned))) {
        noteParts.push(cleaned);
      }
    }
    const hasDetails = Boolean(briefText) || Boolean(trafficText) || detail.contactKind === 'expired' || detail.contactKind === 'revoked' || detail.contactKind === 'disconnected' || detail.contactKind === 'binding_invalid' || tone === 'lost' || tone === 'paused';
    pushItem({
      id: `station:${actor || author}`,
      seq: 0,
      section: 'current',
      priority: hasPendingDelivery || tone === 'working' || tone === 'waiting' || tone === 'alert' ? 2 : 4,
      standalone: hasPendingDelivery || tone === 'alert' || tone === 'lost',
      kind: hasPendingDelivery ? 'mail' : 'status',
      icon: tone === 'working' ? 'working' : tone === 'waiting' ? 'waiting' : tone === 'paused' ? 'paused' : tone === 'lost' ? 'lost' : tone === 'alert' ? 'alert' : 'info',
      tone,
      actor,
      author,
      verb: label,
      headline,
      subline,
      badge: hasPendingDelivery ? '消息跟进' : label,
      at: timestamp(m.reported_at || m.last_seen) || 0,
      timeText: formatRelativeTime(m.reported_at || m.last_seen, now),
      details: hasDetails ? makeDetail({
        fullText: m.reported ? m.brief : '',
        source: '公开报工与工位实况',
        owner: author,
        at: m.reported_at || m.last_seen,
        lastStep: meta.lastStep,
        resumableAt: meta.resumableAt,
        note: noteParts.join(' · '),
      }) : null,
    });
  }

  // Sort: current items first (by priority, time desc), then history items cleanly separated below
  items.sort((a, b) => {
    const sa = a.section === 'history' ? 1 : 0;
    const sb = b.section === 'history' ? 1 : 0;
    if (sa !== sb) return sa - sb;
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (b.at !== a.at) return b.at - a.at;
    return (b.seq || 0) - (a.seq || 0);
  });

  // Group visually consecutive updates from the same person within the same section and time window
  for (let i = 0; i < items.length; i++) {
    const prev = items[i - 1];
    const curr = items[i];
    curr.timeGroup = curr.section === 'history' ? formatFeedTimeGroup(curr.at, now) : '';
    const closeInTime = !prev?.at || !curr.at || Math.abs(prev.at - curr.at) <= 30 * 60_000;
    curr.groupWithPrevious = Boolean(
      prev && !curr.standalone && !prev.standalone && curr.actor && prev.actor === curr.actor
      && (prev.section || 'current') === (curr.section || 'current')
      && (prev.timeGroup || '') === (curr.timeGroup || '')
      && closeInTime
    );
  }

  const memberDetails = members.map(m => stationStatusDetail(m, { hasActiveTask: activeTaskActors.has(m.actor) }));

  // Retain the full public projection for callers outside the compact panel.
  const counts = {
    busy: memberDetails.filter(d => d.executionKind === 'working').length,
    waiting: memberDetails.filter(d => d.executionKind === 'waiting').length,
    paused: memberDetails.filter(d => d.executionKind === 'paused').length,
    expired: memberDetails.filter(d => d.contactKind === 'expired').length,
    revoked: memberDetails.filter(d => d.contactKind === 'revoked').length,
    lost: memberDetails.filter(d => d.contactKind === 'lost').length,
    unassigned: issues.filter(i => !i.latest_note?.name).length + (delivery?.unassigned || 0),
    deliveredUnread: members.reduce((sum, m) => sum + count(m.traffic?.unread), 0),
    awaitingTake: members.reduce((sum, m) => sum + count(m.traffic?.awaiting_action), 0),
    awaitingReturn: members.reduce((sum, m) => sum + count(m.traffic?.in_progress), 0),
    totalMembers: members.length,
  };

  const summary = handoffSummary(delivery, claims,
    composeHumanSummary({ members, issues, delivery, counts, activeTaskActors, claims }));

  const emptyState = items.length === 0 ? '这里还没有公开动态' : '';

  const normalizedMembers = members.map((m, idx) => {
    const hasActiveTask = activeTaskActors.has(m.actor);
    const detail = memberDetails[idx];
    const meta = publicProgressMeta(m, now, { hasActiveTask });
    const commMode = m.communication || (m.receive_mode ? 'on_demand' : 'unknown');
    const effectiveState = memberStateOf(m, detail);
    const hasUnreadDelivery = (m.traffic?.unread || 0) > 0;
    return {
      actor: m.actor || '',
      name: cleanText(m.name) || '还不清楚谁在处理',
      initial: (cleanText(m.name) || '?').slice(0, 1).toUpperCase(),
      state: effectiveState,
      stateText: ['binding_invalid','disconnected'].includes(detail.contactKind)?detail.contactText:['finished','repurposed','expected_window'].includes(detail.executionKind)?detail.executionText:stateLabel(effectiveState, labels),
      tone: stationTone(effectiveState),
      busy: detail.busy,
      communication: commMode,
      isOnDemand: detail.isOnDemand,
      hasActiveTask,
      contactKind: detail.contactKind,
      executionKind: detail.executionKind,
      isRealFinish: detail.isRealFinish,
      statusDetail: detail,
      facts: detail.facts,
      summaryLine: detail.summaryLine,
      hasUnreadDelivery,
      channelText: detail.channelText || communicationLabel(m) || '收件方式未知',
      trafficText: describeTrafficState(m),
      lastStep: meta.lastStep,
      resumableAt: meta.resumableAt,
      reportedAtText: formatRelativeTime(m.reported_at || m.last_seen, now),
    };
  });

  return {
    project,
    projectName: projectName || project,
    mode: demo ? 'demo' : 'live',
    banner,
    emptyState,
    summary,
    counts,
    items,
    members: normalizedMembers,
    presence: normalizedMembers.slice(0, 8),
    build: cleanData?.build_queue || null,
    latestSeq: Math.max(0, ...dedupedEvents.map(e => Number(e.seq) || 0), ...items.map(i => Number(i.seq) || 0)),
    readOnly: true,
  };
}

// A historical "begin" is a record of a claim, never a live work signal.
// Keep only the public headline plus actionable exceptions such as conflicts.
export function feedActivity(item) {
  const history = item.section === 'history';
  const active = !history && (item.id.startsWith('station:') || item.kind === 'working');
  const kind = item.kind === 'mail' ? 'mail' : item.kind === 'handoff' ? 'released'
    : item.icon === 'working' && !active ? 'owned' : item.icon;
  const concern = item.kind === 'plan' ? item.badge : item.concern;
  return {
    id:item.id, section:history ? 'history' : 'current', kind,
    label:item.author, text:concern ? concern + ' · ' + item.headline : item.headline,
    action:history ? item.verb : item.badge,
  };
}
