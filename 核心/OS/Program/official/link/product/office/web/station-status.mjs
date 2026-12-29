const text = v => typeof v === 'string' ? v : '';
export function timestamp(value) {
  if (value === null || value === undefined || value === '') return NaN;
  const date =
    typeof value === 'number' ? new Date(value < 1e12 ? value * 1000 : value) : new Date(value);
  return date.getTime();
}
export const palette = [
  '#b5c788',
  '#91bed6',
  '#d4a28d',
  '#b6a3d5',
  '#81c6b3',
  '#d1bd7f',
  '#d698b4',
  '#92b29d',
  '#93a6d8',
  '#c2af98',
  '#a8ccbb',
  '#b4c5d0',
];
export function stationColor(id) {
  let hash = 0;
  for (const c of id) hash = (hash * 31 + c.codePointAt(0)) >>> 0;
  return palette[hash % palette.length];
}

export const fresh = (at, now = Date.now(), age = 180000) =>
  Number.isFinite(timestamp(at)) && now - timestamp(at) <= age && timestamp(at) - now <= 60000;

export function communicationCurrent(runtime, now = Date.now()) {
  if (runtime.bound !== true || runtime.stale === true) return false;
  if (runtime.session_state !== undefined && runtime.session_state !== 'connected') return false;
  // Native adapters may have independent execution evidence and no transport lease.
  if (runtime.lease_until !== undefined) {
    const lease = timestamp(runtime.lease_until);
    if (!Number.isFinite(lease) || lease <= now) return false;
  }
  return true;
}

// Execution evidence and transport leases have different lifetimes. A missing
// transport heartbeat says nothing about whether the native agent is working.
export function executionReportedAt(runtime = {}) {
  if (Object.hasOwn(runtime, 'runtime_reported_at')) return runtime.runtime_reported_at;
  // Older bridge snapshots used their transport heartbeat as last_activity_at.
  if (runtime.adapter === 'aieyra-agent/1') return null;
  return runtime.last_activity_at || runtime.observed_at;
}

export function presence(agent = {}, reachable = true, now = Date.now()) {
  const runtime = agent.runtime || {},
    at = executionReportedAt(runtime);
  if (reachable && communicationCurrent(runtime, now) && fresh(at, now)) {
    if (['running', 'busy'].includes(runtime.state))
      return { state: 'running', tone: 'active', at, source: runtime.evidence || 'agent_report' };
    if (['idle', 'paused', 'waiting_user', 'stopped'].includes(runtime.state))
      return {
        state: runtime.state,
        tone: runtime.state === 'waiting_user' ? 'attention' : 'quiet',
        at,
        source: runtime.evidence || 'agent_report',
      };
  }
  if (reachable && fresh(agent.last_seen, now))
    return { state: 'recent', tone: 'active', at: agent.last_seen, source: 'recorded_activity' };
  return { state: 'sync', tone: 'quiet', at: at || agent.last_seen, source: 'unconfirmed' };
}

// Link 方案 4.6：45 秒内收到过上报才算在线；主动下线才是「离线」，原因不明的沉默是「失联」。
export const REPORT_WINDOW_MS = 45000;
export const receiveModeLabels=Object.freeze({turn_end:'回合后收取',manual:'手动查收',send_only:'仅主动发送'});
export function communicationLabel(actor){
  const mode=actor.communication||actor.link_test?.communication;
  if(mode==='realtime')return '实时沟通';
  const label=receiveModeLabels[actor.receive_mode||actor.channel?.receive_mode];
  if(mode==='on_demand'||label)return label||'消息存入收件箱';
  return label;
}
// Older resident offices only publish the generic identity and a failed
// instant probe. Use explicit, bound reports for known inbox-only clients.
export function stationChannel(seat){
  const mode=seat.channel?.receive_mode;
  if(mode)return seat.channel;
  if(seat.identity?.host!=='generic'||!['station_inbox','agent_report'].includes(seat.presence?.source)||
    seat.link_test&&seat.link_test.inbound!=='needs_adapter')return;
  const name=seat.identity.engineer?.trim().toLowerCase();
  if(['antigravity','agy','gemini'].includes(name))
    return {client:name==='gemini'?'gemini':'agy',receive_mode:name==='gemini'?'manual':'turn_end'};
}
function bindingMismatch(actor) {
  if (invalidBinding(actor)) return true;
  const r = actor.runtime || {};
  const bound = actor.station_binding?.native_session_id;
  if (bound && r.native_session_id && bound !== r.native_session_id) return true;
  if (r.seat_id && actor.id && r.seat_id !== actor.id && !actor.operator && !actor.fixed) return true;
  return false;
}

function declaredExpectedWindow(seat, now) {
  const r = seat.runtime || {}, report = r.work_report || seat.last_work_report || {};
  if (seat.lifecycle?.state === 'offline' || seat.other_assignment) return null;
  if (r.last_reported_state !== 'running') return null;
  const reportedAt = timestamp(r.runtime_reported_at ?? seat.reported_at);
  const workAt = timestamp(report.at);
  const until = timestamp(seat.expected_until ?? seat.presence?.expected_until ?? report.expected_until);
  if (!Number.isFinite(reportedAt) || !Number.isFinite(workAt) || !Number.isFinite(until)) return null;
  if (Math.abs(workAt - reportedAt) >= 1) return null;
  if (!(reportedAt > 0 && reportedAt <= now && until > now && until - reportedAt <= 14400000)) return null;
  const checkpoint = timestamp(seat.checkpoint_updated ?? seat.checkpoint?.updated ?? r.task_activity?.at);
  if (Number.isFinite(checkpoint) && checkpoint > reportedAt) return null;
  return until;
}

// Canvas responses may omit the private receive mode. Require the exact
// local report and binding before keeping a desk past transport expiry.
export function awaitingLocalReport(seat,now){
  const r=seat.runtime, binding=seat.station_binding, report=r?.work_report;
  if(r?.session_state!=='expired'||seat.membership_state!=='active'||!report?.summary||
     !binding?.native_session_id||r.native_session_id!==binding.native_session_id||
     r.seat_id!==seat.id||bindingMismatch(seat)||
     (r.binding_version!==undefined&&r.binding_version!==binding.version)||
     ['removed','retired','archived','revoked'].includes(seat.desired_state)||
     (seat.presence?.state&&seat.presence.state!=='deferred'))return false;
  const until=declaredExpectedWindow(seat,now);
  return until!==null&&until===timestamp(report.expected_until);
}

export function channelPresence(seat,channel,now){
  const r=seat.runtime||{},session=r.session_state;
  const boundMatches=Boolean(seat.station_binding?.native_session_id&&
    r.native_session_id===seat.station_binding.native_session_id&&r.seat_id===seat.id);
  const at=r.runtime_reported_at,source='station_channel';
  if(bindingMismatch(seat))return {source,at:at||seat.presence?.at,state:'stale',binding_invalid:true};
  if(channel&&boundMatches&&seat.presence?.source==='station_channel'){
    if(['revoked','invalidated'].includes(session))return {source,at:at||seat.presence.at,state:'revoked'};
    if(['disconnected','closed'].includes(session))return {source,at:at||seat.presence.at,state:'offline'};
    if(session==='expired'){
      const explicit=seat.presence.state;
      if(['idle','waiting_user','paused'].includes(explicit)||explicit==='deferred'&&seat.presence.expected_until)return seat.presence;
      const until=declaredExpectedWindow(seat,now);
      if(until!==null)return {source,at:at||seat.presence.at,state:'deferred',expected_until:until};
      return {source,at:at||r.observed_at||seat.presence.at,state:'expired'};
    }
    return seat.presence;
  }
  if(!channel||seat.presence?.source!=='station_inbox')return seat.presence;
  if(!boundMatches)return seat.presence;
  if(['revoked','invalidated'].includes(session))return {source,at,state:'revoked'};
  if(['disconnected','closed'].includes(session))return {source,at,state:'offline'};
  if(!['connected','expired'].includes(session))return seat.presence;
  if(timestamp(at)>0&&timestamp(at)<=now+60000&&['idle','waiting_user','paused'].includes(r.last_reported_state))
    return {source,at,state:r.last_reported_state};
  if(session==='connected'&&communicationCurrent(r,now)&&fresh(at,now)&&
    ['running','idle','paused','waiting_user'].includes(r.last_reported_state))
    return {source,at,state:r.last_reported_state};
  if(session==='expired'){
    const until=declaredExpectedWindow(seat,now);
    if(until!==null)return {source,at:at||r.observed_at,state:'deferred',expected_until:until};
    return {source,at:at||r.observed_at,state:'expired'};
  }
  if(fresh(at,now,900000)||fresh(r.observed_at,now,900000))
    return {source,at,state:'deferred'};
  return seat.presence;
}

function invalidBinding(actor) {
  const probe = actor.presence || actor;
  return actor.binding_invalid || actor.runtime?.binding_invalid || probe.binding_invalid ||
    (probe.source === 'native_host' &&
      ['native_identity_mismatch','native_binding_configuration_changed'].includes(probe.reason));
}

// A failed native observation does not invalidate a recent report from the
// same bound station. Neither a probe timestamp nor a heartbeat is a report.
function nativeContact(agent, now, lifecycle) {
  const r = agent.runtime;
  if (agent.connected !== true || invalidBinding(agent) || (lifecycle || agent.lifecycle)?.state === 'offline')
    return false;
  // Older project rosters expose the verified binding flag and report time,
  // but never the native session ID. Keep these checks off the canvas path.
  if (!r) return agent.source === 'native_host' && agent.transport === 'connected' &&
    fresh(agent.reported_at, now, REPORT_WINDOW_MS);
  return agent.presence?.source === 'native_host' && r.session_state === 'connected' &&
    !!agent.id && r.seat_id === agent.id && !!r.native_session_id &&
    r.native_session_id === agent.station_binding?.native_session_id &&
    communicationCurrent(r, now) && fresh(r.runtime_reported_at, now, REPORT_WINDOW_MS);
}

export function linkStatus(agent = {}, reachable = true, now = Date.now(), lifecycle = null) {
  if (!reachable) return { state: 'sync', tone: 'quiet' };
  const r = agent.runtime || {};
  const viaPresence = presenceStatus(agent.presence);
  if (['revoked', 'invalidated'].includes(r.session_state) || agent.presence?.state === 'revoked') {
    return { state: 'revoked', tone: 'dim', at: agent.presence?.at || r.observed_at || agent.last_seen };
  }
  if (bindingMismatch(agent)) {
    return { state: 'lost', tone: 'dim', bindingInvalid: true, at: agent.presence?.at || r.observed_at || agent.last_seen };
  }
  if(agent.runtime && agent.presence?.state === 'stale' && nativeContact(agent, now, lifecycle))
    return {state:'deferred',tone:'quiet',at:r.runtime_reported_at};
  if(agent.presence?.source==='station_channel'){
    const {state,at}=agent.presence;
    if(['disconnected','closed'].includes(r.session_state))return {state:'offline',at:at||r.observed_at,tone:'dim'};
    if(r.session_state==='expired'){
      if(['idle','paused'].includes(state))return {state,at,tone:'quiet'};
      if(state==='waiting_user')return linkRuntime(state,at);
      if(state==='deferred'&&stationStatusDetail({...agent,state},{now}).awaitingReport)
        return {state,at,tone:'quiet'};
      return {state:'expired',at:at||r.observed_at,tone:'quiet'};
    }
    if(['expired','deferred','paused','offline','idle'].includes(state))return {state,at,tone:state==='offline'?'dim':'quiet'};
    if(state==='waiting_user')return linkRuntime(state,at);
    if(viaPresence&&fresh(at,now))return viaPresence;
    return {state:'lost',tone:'dim'};
  }
  if (typeof agent.work_report_current === 'boolean') {
    if (agent.presence?.state === 'checking') return { state: 'sync', tone: 'quiet' };
    if (r.session_state === 'expired') {
      if (['idle', 'paused'].includes(agent.presence?.state)) return { state: agent.presence.state, at: agent.presence.at, tone: 'quiet' };
      if (agent.presence?.state === 'waiting_user') return linkRuntime('waiting_user', agent.presence.at);
      return { state: 'expired', tone: 'quiet', at: agent.presence?.at || r.observed_at || agent.last_seen };
    }
    if (['disconnected', 'closed'].includes(r.session_state)) return { state: 'offline', tone: 'dim', at: r.observed_at || agent.last_seen };
    if (viaPresence && fresh(viaPresence.at, now, REPORT_WINDOW_MS)) return viaPresence;
    if (agent.presence || agent.runtime?.native_session_id) return { state: 'lost', tone: 'dim' };
  }
  const observed = timestamp(r.observed_at),
    lease = timestamp(r.lease_until),
    heard = Number.isFinite(observed) && now - observed <= REPORT_WINDOW_MS && observed - now <= 60000;
  if (lifecycle?.state === 'offline') return { state: 'offline', tone: 'dim', at: lifecycle.last_activity_at };
  if (agent.presence?.source === 'native_host' && viaPresence && timestamp(agent.presence.at) >= now - REPORT_WINDOW_MS)
    return viaPresence;
  if (r.session_state === undefined && r.bound === true && r.stale === false) {
    // 原生观测（没有传输租约）：沿用它自己的新鲜度。
    const p = presence(agent, reachable, now);
    if (p.state !== 'sync' && p.state !== 'recent') return linkRuntime(p.state, p.at);
  }
  if (r.session_state === 'connected' && heard && !(Number.isFinite(lease) && lease <= now)) {
    if (lifecycle?.state === 'error') return { state: 'error', tone: 'alert', at: lifecycle.last_error_at };
    if (r.state === 'unknown') return { state: 'sync', tone: 'quiet', at: r.observed_at };
    return linkRuntime(r.state || r.last_reported_state, r.observed_at);
  }
  // 传输租约断了不等于人走了：站点客户端每次调用完就断开，看原生会话本身（native_presence）。
  if (viaPresence) return viaPresence;
  if (r.session_state === 'expired')
    return { state: 'expired', tone: 'quiet', at: r.observed_at || agent.last_seen };
  if (['disconnected', 'closed'].includes(r.session_state) || !r.session_state)
    return { state: 'offline', tone: 'dim', at: r.observed_at || agent.last_seen };
  return { state: 'lost', tone: 'dim', at: r.observed_at || agent.last_seen };
}
function presenceStatus(p) {
  if (!p || typeof p !== 'object') return null;
  if (p.state === 'running') return { state: 'working', tone: 'active', at: p.at };
  if (p.state === 'idle') return { state: 'idle', tone: 'quiet', at: p.at };
  if (p.state === 'error') return { state: 'error', tone: 'alert', at: p.at };
  if (p.state === 'waiting_user') return { state: 'waiting', tone: 'attention', at: p.at };
  if (p.state === 'expired') return { state: 'expired', tone: 'quiet', at: p.at };
  if (p.state === 'revoked') return { state: 'revoked', tone: 'dim', at: p.at };
  if (p.state === 'unknown') return { state: 'sync', tone: 'quiet', at: p.at };
  if (p.state === 'stale') return { state: 'lost', tone: 'dim', at: p.at };
  if (p.state === 'offline') return { state: 'offline', tone: 'dim', at: p.at };
  return null;
}

// Resolve time and assignment before projecting anything on the map or the feed.
// An ETA is never a lease or a fresh work report. Keep the observation time
// attached to a frame so a static replay is independent of the wall clock.
export function stationStatusDetail(actor={}, {
  now=actor.observationTime??Date.now(), online=actor.frameOnline!==false,
  hasActiveTask=false, activeTaskId='', activeTaskTitle='',
}={}){
  const runtime=actor.runtime||{}, presence=actor.presence||{};
  const session=String(actor.transport||runtime.session_state||'').trim().toLowerCase();
  const observed=String(actor.state||actor.runtime_state||'').trim().toLowerCase();
  const state=online&&observed==='stale'&&nativeContact(actor,now)?'deferred':observed;
  const mode=actor.communication||actor.link_test?.communication;
  const method=actor.receive_mode||actor.channel?.receive_mode;
  const isOnDemand=mode==='on_demand'||!!method;
  const channelText=isOnDemand?(receiveModeLabels[method]||'按需收信'):mode==='realtime'?'实时沟通':'';
  const report=runtime.work_report||actor.last_work_report||{};
  const workAt=timestamp(report.at);
  const reportedAt=timestamp(runtime.runtime_reported_at??actor.reported_at??presence.at??report.at);
  const checkpoint=timestamp(actor.checkpoint_updated??actor.checkpoint?.updated??runtime.task_activity?.at);
  const newer=Number.isFinite(checkpoint)&&(!Number.isFinite(reportedAt)||checkpoint>reportedAt);
  const until=timestamp(actor.expected_until??presence.expected_until??report.expected_until);
  // An expired transport can carry a pending inbox turn, but never borrow
  // an ETA from an older work report. Public rosters omit the private report.
  const deferredTurn=state==='deferred'&&((isOnDemand&&mode!=='realtime')||
    (!mode&&!method&&awaitingLocalReport(actor,now)))&&
    actor.lifecycle?.state!=='offline'&&!actor.other_assignment&&
    (actor.runtime?runtime.runtime_reported_at!=null&&presence.source==='station_channel'&&presence.state==='deferred'&&
      timestamp(presence.expected_until)===until&&runtime.last_reported_state==='running'&&
      workAt===reportedAt&&timestamp(report.expected_until)===until:
      actor.reported_at!=null&&actor.expected_until!=null);
  const declared=reportedAt>0&&reportedAt<=now&&until>now&&until-reportedAt<=14400000&&!newer&&
    (session!=='expired'||deferredTurn);
  const bound=actor.station_binding?.native_session_id;
  const mismatch=invalidBinding(actor)||
    (bound&&runtime.native_session_id&&bound!==runtime.native_session_id)||
    (runtime.seat_id&&actor.id&&runtime.seat_id!==actor.id&&!actor.operator&&!actor.fixed);
  const wasRunning=['working','running'].includes(state);
  const timed=isOnDemand||!!session||actor.reported_at!=null||runtime.runtime_reported_at!=null;
  const stale=timed&&!fresh(reportedAt,now);
  const missing=actor.work_report_current===false||actor.reported===false;
  const taskId=report.task||actor.reported_task;
  const otherwise=taskId&&activeTaskId&&taskId!==activeTaskId;
  const separate=hasActiveTask&&!stale&&!newer&&(actor.other_assignment===true||(wasRunning&&otherwise&&!missing));
  const idleReceipt=(!runtime.last_reported_state||runtime.last_reported_state==='idle')&&
    presence.reason!=='codex_window_listener_unavailable'&&
    (!presence.turn_started_at||timestamp(presence.turn_started_at)<=workAt)&&Number.isFinite(workAt)&&workAt>0&&workAt<=now+60000&&
    (report.state?report.state==='idle':!!report.summary)&&
    (!Number.isFinite(reportedAt)||workAt>=reportedAt)&&!newer;
  let contactKind='unknown';
  if(['revoked','invalidated'].includes(session)||state==='revoked')contactKind='revoked';
  else if(mismatch)contactKind='binding_invalid';
  else if(['disconnected','closed'].includes(session)||state==='offline'&&session!=='expired')contactKind='disconnected';
  else if(session==='expired'||state==='expired')contactKind='expired';
  else if(!online||['lost','stale'].includes(state)||(wasRunning&&stale&&!declared))contactKind='lost';
  else if(session==='connected'||['working','running','waiting','waiting_user','paused','idle','deferred'].includes(state))contactKind='connected';
  let executionKind='unknown';
  if(contactKind==='revoked')executionKind='revoked';
  else if(contactKind==='disconnected')executionKind='offline';
  else if(online&&!['binding_invalid','lost'].includes(contactKind)){
    if(state==='paused'||newer&&['paused','blocked'].includes(runtime.task_activity?.checkpoint))executionKind='paused';
    else if(!newer&&['waiting','waiting_user'].includes(state))executionKind='waiting';
    else if(separate&&contactKind==='connected')executionKind='repurposed';
    else if(wasRunning&&contactKind==='connected'&&!stale&&!newer&&!missing)executionKind='working';
    else if(declared&&['running','working','deferred','expired'].includes(state))executionKind='expected_window';
    else if(state==='idle'&&!newer&&idleReceipt&&!hasActiveTask)executionKind='finished';
    else if(state==='idle'&&!newer&&contactKind!=='expired')executionKind=hasActiveTask?'idle_with_task':'idle';
    else if(state==='error')executionKind='error';
  }
  const explicit=session==='closed'||actor.disconnect_reason==='explicit';
  const limited=(actor.inbound||actor.link_test?.inbound)==='degraded';
  const awaitingReport=contactKind==='expired'&&session==='expired'&&executionKind==='expected_window';
  const contactText={connected:limited?'实时收信受限':'联络正常',expired:awaitingReport?'当前未连接':'联络过期',revoked:'已撤权',lost:'暂时失联',
    binding_invalid:'绑定已失效',disconnected:explicit?'主动断开':'连接已断开'}[contactKind]||'联络未知';
  const expectedClock=executionKind==='expected_window'?new Date(until).toTimeString().slice(0,5):'';
  const executionText={working:'工作中',waiting:'等待确认',paused:'已暂停',finished:'已收工',idle:'待命',
    idle_with_task:'待命中',error:'异常',revoked:'已撤权',offline:'已离线',repurposed:'窗口另用中',
    expected_window:expectedClock?'预计 '+expectedClock+' 前回报（当前执行未知）':''}[executionKind]||'当前执行未知';
  const taskText=hasActiveTask?'原单在办':'', busy=executionKind==='working';
  const isExpiredWithActiveTask=contactKind==='expired'&&hasActiveTask;
  const isRealFinish=executionKind==='finished';
  const facts=[isOnDemand?'按需收信':limited?'':channelText];
  if(awaitingReport)facts.push('待回报');
  if(contactKind==='connected'?limited:contactKind!=='unknown')facts.push(contactText);
  if(contactKind==='connected'&&state==='deferred'&&executionKind==='unknown')facts.push('待回报');
  if(hasActiveTask&&!busy)facts.push(contactKind==='revoked'?'原单待交接':contactKind==='disconnected'?'原单未交回':taskText);
  if(!['revoked','disconnected','binding_invalid'].includes(contactKind))facts.push(executionText);
  const field={binding_invalid:'lost',lost:'lost',revoked:'revoked',disconnected:'offline'}[contactKind]||
    ({working:'working',waiting:'waiting',paused:'paused',error:'error',finished:'idle',idle:'idle',idle_with_task:'idle'}[executionKind])||
    (contactKind==='expired'&&!awaitingReport?'expired':contactKind==='unknown'&&(!state||state==='unknown')?'unknown':'deferred');
  return {channelText,isOnDemand,contactKind,contactText,executionKind,executionText,awaitingReport,expectedClock,
    hasActiveTask:Boolean(hasActiveTask),activeTaskTitle:text(activeTaskTitle),taskText,
    isRealFinish,isExpiredWithActiveTask,busy,field,facts:facts.filter(Boolean),summaryLine:facts.filter(Boolean).join(' · ')};
}
function linkRuntime(state, at) {
  if (['running', 'busy'].includes(state)) return { state: 'working', tone: 'active', at };
  if (state === 'waiting_user') return { state: 'waiting', tone: 'attention', at };
  if (['error', 'failed', 'blocked'].includes(state)) return { state: 'error', tone: 'alert', at };
  return { state: state === 'idle' ? 'idle' : 'sync', tone: 'quiet', at };
}
// 设备（用户 2026-10-16）：Windows 电脑、Linux 服务器、手机（Termux）三种，各有自己的立体工位图。
// 工位上报了平台就按平台；没有时按名字里的字样判断；都没有时是这台 Windows 电脑。
export function deviceKind(agent = {}, name = '') {
  const platform = text(agent?.runtime?.platform || agent?.platform || '').toLowerCase(),
    value = text(name).toLowerCase();
  if (/android|termux/.test(platform) || /phone|手机|android|termux/.test(value)) return 'phone';
  if (/linux|darwin/.test(platform) || /server|服务器|linux|ubuntu|debian|cloud|云端|vps/.test(value)) return 'server';
  return 'pc';
}

