import {pairEvents, publicSpeaker, stationPriority} from './station-priority.mjs';
import {awaitingLocalReport, channelPresence, communicationCurrent, fresh, linkStatus, stationChannel, stationStatusDetail, timestamp} from './station-status.mjs';

export const roles = {core: '核心领导', leader: '项目领导', deputy: '副手', member: '成员'};
const tier = {core: 0, leader: 1, deputy: 2, member: 3};
const recentWindow = 5 * 60_000;
const taskPriority = {blocked:0, doing:1, planned:2, delivered:3};
const pairKey = (a,b) => JSON.stringify([a,b].sort());

// Older offices mixed inferred task relations and connectivity probes in
// contacts. Only their explicit message / handoff labels prove interaction.
const legacyMessages=new Set(['群聊提及','群聊回复','定向消息','原生投递']);
const interactionKinds=new Set(['delivery','handoff','群聊提及','群聊回复','定向消息']);
function interactionTime(row){
  if(row.check||row.is_check||row.status_check||row.priority==='silent')return NaN;
  if(Object.hasOwn(row,'interactionAt')||Object.hasOwn(row,'kind')){
    if(!interactionKinds.has(row.kind)||!['number','string'].includes(typeof row.interactionAt))return NaN;
    return timestamp(row.interactionAt);
  }
  return legacyMessages.has(row.reason)||/^工单交接 · \S/u.test(row.reason)?timestamp(row.at):NaN;
}

// A live receipt and the historical projection must agree about the occupants.
export function currentInteraction(from,to,at,now=Date.now()){
  return !!(from&&to&&from.id!==to.id&&from.actor_id&&to.actor_id&&from.actor_id!==to.actor_id&&
    !from.binding_invalid&&!to.binding_invalid&&Number.isFinite(at)&&at>0&&at<=now+60000&&
    at>=Math.max(from.started||0,to.started||0));
}

// One path per pair. A receipt has priority over a concurrent speech
// highlight. Without a recent public event the historical path is static.
export function stationRoutes(routes,signals){
  const byPair=new Map(routes.map(row=>[pairKey(row.a,row.b),row]));
  for(const {a,b,phase,at} of signals){
    if(!a||!b||a===b)continue;
    const key=pairKey(a,b),row=byPair.get(key);
    if(row?.phase&&phase==='speech')continue;
    byPair.set(key,{...row,a:row?.a??a,b:row?.b??b,kind:'work',
      interactionAt:Math.max(at,row?.interactionAt||0),phase});
  }
  return [...byPair.values()];
}

// Ordinary actor messages use the core desk when one person also holds the Link duty.
export function primaryStations(stations) {
  const byActor = new Map();
  for (const station of stations) {
    if (station.actor_id && (station.permanent === 'core' || !byActor.has(station.actor_id))) {
      byActor.set(station.actor_id, station);
    }
  }
  return byActor;
}

// Match project_board.task_paths / overlaps. Preserve spelling for display.
function pathKey(path) {
  return path.toLowerCase().replaceAll('ß','ss').replaceAll('ς','σ');
}
function taskPaths(task) {
  const paths=Array.isArray(task?.write_paths)&&task.write_paths.length ? task.write_paths : [task?.scope];
  const entries=new Map(), descendants=new Map();
  for(const raw of paths){
    if(typeof raw!=='string')continue;
    const path=raw.normalize('NFC').replaceAll('\\','/').replace(/\/+$/,'');
    const key=pathKey(path);
    if(!key||entries.has(key))continue;
    const row={key,path,parents:[]};
    entries.set(key,row);
    // Index segment boundaries once per ticket. A large change list should
    // not require comparing every filename with every other filename.
    for(let i=key.indexOf('/');i!==-1;i=key.indexOf('/',i+1)){
      const parent=key.slice(0,i);
      row.parents.push(parent);
      if(!descendants.has(parent))descendants.set(parent,[]);
      descendants.get(parent).push(row);
    }
  }
  return {entries,descendants};
}
function intersections(first,second,result) {
  let matched=false;
  function add(row){
    if(!result.has(row.key))result.set(row.key,row.path);
    matched=true;
  }
  if(!first.entries.size||!second.entries.size)return false;
  for(const row of first.entries.values()){
    if(second.entries.has('*')||second.entries.has(row.key)||row.parents.some(p=>second.entries.has(p)))add(row);
    const nested=row.key==='*'?second.entries.values():second.descendants.get(row.key);
    if(nested)for(const child of nested)add(child);
  }
  return matched;
}
// Reuse one index per immutable project snapshot. An intersection of declared
// ranges alone is not evidence that either worker has a reservation.
export function sharedPaths(first,second,index=new Map()) {
  if(!index.has(first))index.set(first,taskPaths(first));
  if(!index.has(second))index.set(second,taskPaths(second));
  const result=new Map();
  intersections(index.get(first),index.get(second),result);
  return [...result.values()];
}

// AI-NODE: link.presence | Link 工位状态与报工 | stationMap | link.presence
// AI-CHAIN: link.canvas -> link.presence | 工位绑定、原生探测与签收状态 | link | link.presence
// Only the official IDs can share a desk. A guest may have the same name.
export function teamStations(raw,now=Date.now()){
  const fixed=new Set(['core','workstation','executor','workspace','iris','browser','settings','center','center_lab','link','operations']);
  const ids=new Set();
  raw=raw.filter(d=>{
    if(!d||typeof d.id!=='string'||ids.has(d.id))return false;
    if(d.source==='internal_link'?fixed.has(d.id):!fixed.has(d.id))return false;
    ids.add(d.id);return true;
  });
  const profiles=new Map(raw.filter(d=>d.source!=='internal_link').map(d=>[d.id,d]));
  const pairings=new Map([['core','workstation'],['executor','workspace']]);
  const second=new Set([...pairings].filter(([a,b])=>profiles.has(a)&&profiles.has(b)).map(([,b])=>b));
  const rank=m=>stationPriority(m,now);
  return raw.flatMap(m=>{
    if(m.source==='internal_link')return [m];
    if(second.has(m.id))return [];
    const partner=profiles.get(pairings.get(m.id));
    if(!partner)return [m];
    const members=[m,partner];
    const first=rank(m),secondRank=rank(partner);
    const preferPeer=secondRank>first||first===4&&secondRank===4&&timestamp(partner.lastCompletion?.at)>timestamp(m.lastCompletion?.at)||
      first===0&&secondRank===0&&partner.state==='lost';
    const lead=preferPeer?partner:m,priority=Math.max(first,secondRank);
    const delivered=members.map(v=>v.lastCompletion).filter(v=>v&&timestamp(v.at)<=now).sort((a,b)=>timestamp(b.at)-timestamp(a.at))[0];
    const focus=priority>=3?lead.id:'';
    const notice=priority===6?'需决定':priority===5?(lead.state==='error'?'受阻':''):priority===4?'已交付':'';
    const report=priority===4?lead.lastCompletion?.title:lead.summary||lead.assignment;
    const detail=report&&report!==notice?report:lead.areas?.length?'绘图专家 @'+lead.areas[0].coord+' '+lead.areas[0].state:notice;
    const parallel=priority===3&&members.every(person=>rank(person)===3);
    const headline=detail&&detail!==notice?[lead.name,detail].join(' '):parallel?'两人并行':focus?lead.name:'';
    return [{...m,members,name:members.map(v=>v.name).join(' · '),label:m.id==='core'?'系统协同':'Code 项目',
      state:priority===3||priority===4&&members.some(p=>rank(p)===3)?'working':lead.state,actor:m.actor||partner.actor,notice,focus,
      lastCompletion:delivered,assignment:priority===3||priority===6?lead.assignment||'':'',summary:headline}];
  });
}

// Older servers and cached frames can still include the entire registry.
// Match the local archive projection without treating a missed poll as expiry.
function waitingForReview(seat,now) {
  const {runtime,presence}=seat;
  if(!seat.actor_id || seat.connected || runtime?.bound || seat.binding_invalid ||
     (presence?.source==='native_host' && presence.state==='running'))return false;
  if(seat.membership_state==='standby')return true;
  if(runtime?.adapter!=='aieyra-agent/1' || runtime.seat_id && runtime.seat_id!==seat.id)return false;
  const native=seat.station_binding?.native_session_id;
  if(native && native!==runtime.native_session_id)return false;
  if(awaitingLocalReport(seat,now))return false;
  return ['expired','disconnected','closed','revoked','invalidated','offline'].includes(runtime.session_state);
}

// The local registry stays intact. Only collapse a redundant rendering of
// the very same binding. Never infer a window from its label, host or avatar.
function uniqueDesks(seats) {
  const primary=new Map();
  const key=s=>{
    const native=s.station_binding?.native_session_id;
    if(!native || !s.actor_id || s.binding_invalid || s.permanent || s.pending_operation ||
       s.role!=='member' || s.assignedWork.length || s.activeWork.length)return;
    return JSON.stringify([s.project,s.branch_id,s.platform,native]);
  };
  const rank=s=>s.connected===true&&s.runtime?.bound&&s.runtime.native_session_id===s.station_binding.native_session_id?2:
    s.connected===false&&s.runtime?.session_state==='expired'?0:1;
  for(const seat of seats){
    const id=key(seat);
    if(!id)continue;
    const first=primary.get(id);
    if(!first || rank(seat)>rank(first))primary.set(id,seat);
  }
  return seats.filter(seat=>{
    const kept=primary.get(key(seat));
    return !kept || kept===seat || (kept.actor_id!==seat.actor_id && !(rank(kept)===2&&rank(seat)===0));
  });
}

const projectRank=s=>s.permanent==='core'||s.role==='core'?0:s.role==='leader'?1:s.role==='deputy'?2:3;
function markTree(seats,memberRoot){
  // Membership and the viewer's directory card are independent of worker
  // leases. Never promote a worker on a heartbeat or persist a visual role.
  const joined=seats.filter(s=>s.project==='os' && s.co_creation===true && s.actor_id &&
    !s.binding_invalid && !s.retainedDesk && s.membership_state==='active');
  joined.sort((a,b)=>projectRank(a)-projectRank(b));
  for(const [i,seat] of joined.entries())seat.treeRole=memberRoot||i?'child':'root';
}

export function stationMap(data, reachable = true, now = Date.now(), onDuty = false, _legacyAway = false, includeVacant = true, memberRoot = false, includePlanned = false) {
  const grants = new Map(data.governance.filter(g => g.active).map(g => [g.actor_id, g]));
  const tasks = new Map(data.tasks.map(t => [t.id, t]));
  const assignments = new Map();
  for (const task of tasks.values()) {
    for (const actor of new Set([task.owner, task.assignee].filter(Boolean))) {
      if (!assignments.has(actor)) assignments.set(actor, []);
      assignments.get(actor).push(task);
    }
  }
  const roster = onDuty && Array.isArray(data.duty_roster) ? new Set(data.duty_roster.map(s => s.actor_id)) : null;
  const visible = data.seats.filter(seat => seat.project!=='eyra-team' && seat.project_id!=='eyra-team' &&
    !/^(program:|team-)/.test(seat.id) && !String(seat.actor_id).startsWith('team-') && !['removed','archived','retired'].includes(seat.desired_state) &&
    !['removed','archived','retired'].includes(seat.membership_state) &&
    (!onDuty || (seat.membership_state!=='standby' && (!roster || roster.has(seat.actor_id)))));
  let awayCount = 0, retainedCount = 0;
  let seats = visible.filter(seat=>{
    if(!waitingForReview(seat,now))return true;
    awayCount++;
    if(seat.canvas_clear===false)retainedCount++;
    return false;
  }).map(seat => {
    const grant = grants.get(seat.actor_id);
    const scopes = grant?.projects || [];
    const global = scopes.includes('*');
    const role = global || scopes.includes(seat.project) ? grant.role : 'member';
    const channel=stationChannel(seat), presence=channelPresence(seat,channel,now);
    const runtime = seat.runtime || {}, agent = {runtime, presence, platform: seat.platform,
      work_report_current: seat.work_report_current};
    // Verify the seat, native binding and live transport before interpreting
    // a stale execution probe. Keep the compact agent used by the renderer.
    const raw = linkStatus({...seat, runtime, presence}, reachable, now, seat.lifecycle).state;
    const report = runtime.work_report;
    const work = [...(assignments.get(seat.actor_id) || [])];
    const tickets=work.filter(t=>['doing','blocked'].includes(t.status));
    const open=tickets.find(t=>t.id===report?.task)||tickets[0];
    const proof=stationStatusDetail({...seat,channel,presence,state:raw},{now,online:reachable,
      hasActiveTask:!!open,activeTaskId:open?.id});
    const state=reachable&&(channel||proof.contactKind==='binding_invalid')?proof.field:raw;
    const reportedTask = tasks.get(report?.task);
    const native = seat.station_binding?.native_session_id;
    const ownsReport = runtime.seat_id === seat.id && (!native || runtime.native_session_id === native);
    const nativeWorking = seat.presence?.source === 'native_host' && seat.presence.state === 'running' &&
      fresh(seat.presence.at, now);
    const hasReport = ownsReport && reachable && (!channel||proof.busy||proof.executionKind==='waiting') && (presence!==seat.presence ?
      fresh(report?.at,now)&&['working','waiting'].includes(state) : seat.work_report_current === undefined ?
      (fresh(report?.at, now) && (communicationCurrent(runtime, now) || nativeWorking)) :
      seat.work_report_current && ['working','waiting'].includes(state));
    const needsReport = Boolean(native || runtime.adapter === 'aieyra-agent/1');
    if (hasReport && reportedTask?.project === seat.project && !work.includes(reportedTask)) work.push(reportedTask);
    const current = work.filter(task => !task.status || task.status in taskPriority).sort((a,b) =>
      (taskPriority[a.status] ?? 2) - (taskPriority[b.status] ?? 2) ||
      (b.activity_at || b.updated || 0)-(a.activity_at || a.updated || 0));
    const task = hasReport ? current.find(t=>t === reportedTask) : !needsReport ? current[0] : undefined;
    const supervised = role==='leader' ? data.tasks.filter(t=>t.creator===seat.actor_id &&
      (global || scopes.includes(t.project)) && (t.status in taskPriority || t.completion)).sort((a,b)=>
      (taskPriority[a.status] ?? 4)-(taskPriority[b.status] ?? 4) ||
      (b.activity_at || b.updated || 0)-(a.activity_at || a.updated || 0)) : [];
    const overseeing = !needsReport && !hasReport && !task && supervised.find(t=>['planned','doing','blocked'].includes(t.status));
    const started = Math.max(timestamp(data.last_task_start?.[seat.actor_id]) || 0,
      ...current.map(t => timestamp(t.created) || 0));
    const activeWork = needsReport || hasReport ? (task ? [task] : []) :
      current.filter(t=>t===task || t.status==='doing' || t.status==='blocked');
    const summary = hasReport ? report?.summary?.trim() || '' : '';
    const shortTitle = hasReport ? report?.public_title?.trim() || '' : '';
    const assignedWork = work.filter(task=>(task.assignee===seat.actor_id||task.owner===seat.actor_id) && ['planned','doing','blocked'].includes(task.status));
    return {...seat, agent, channel, presence, state, liveDetail:proof, other_assignment:proof.executionKind==='repurposed', observationTime:now,frameOnline:reachable,role: global && role === 'leader' ? 'core' : role,
      work, activeWork, assignedWork, task, overseeing, supervised, started, grantScopes: scopes, summary, shortTitle};
  }).sort((a,b) => (timestamp(a.created)||0)-(timestamp(b.created)||0)||a.id.localeCompare(b.id));
  const duties = data.fixed_stations || [];
  if (Array.isArray(data.fixed_stations) || data.permanent_stations) {
    const manager = duties.find(d=>d.id==='maintainer') ||
      {id:'maintainer',name:'Link 负责人',section:'问题与改进',pending:0,total:0,version:0};
    const hosted = Array.isArray(data.os_seats);
    const center=duties.find(d=>d.id==='center');
    const slots=data.permanent_stations || [
      {id:'core',name:'总负责人',actor:manager.core || seats.find(s=>s.role==='core')?.actor_id},
      {id:'maintainer',name:manager.name,actor:manager.assigned || manager.actor},
      ...(center ? [{id:'center',name:center.name||'中枢负责人',actor:center.assigned||center.actor}] : [])
    ];
    // One card per occupied station. A role may move without its operator's
    // binding changing. Keep every title for search, arrival and accessibility.
    const occupants = new Map(seats.map(s=>[s.actor_id,s]));
    const assigned = new Map();
    for (const id of ['core','maintainer','center']) {
      const slot = slots.find(s=>s.id===id);
      if (!slot) continue;
      const occupant = slot.actor && occupants.get(slot.actor);
      if (!occupant && (!includeVacant || hosted || slot.actor)) continue;
      const key = occupant || id;
      if (!assigned.has(key)) assigned.set(key,[]);
      assigned.get(key).push(slot);
    }
    for (const positions of assigned.values()) {
      const [slot]=positions;
      const occupant=occupants.get(slot.actor);
      const empty={state:'vacant',actor_id:null,runtime:{},agent:{},work:[],activeWork:[],grantScopes:[],summary:''};
      const fixed=positions.some(s=>s.id==='maintainer') ? manager : positions.some(s=>s.id==='center') ? center : undefined;
      const seat={...(occupant || empty),id:'fixed:'+slot.id,permanent:slot.id,positions,
        name:slot.name,occupantName:occupant?.name,nativeSeat:occupant?.id,
        project_id:slot.project_id ?? occupant?.project_id,branch_id:slot.branch_id ?? null,
        project:slot.id==='core'?occupant?.project||'os':'os',role:slot.id==='core'?'core':'leader'};
      if (fixed) seat.fixed=fixed;
      if (occupant?.role_art?.[slot.id]) seat.pixel_avatar=occupant.role_art[slot.id];
      if (positions.length>1) {
        const extra=positions.filter(p=>p.id!=='core').map(p=>p.id==='maintainer'?'Link':'中枢');
        seat.duty=(slot.id==='core'&&seat.occupantName===seat.name?'兼管 ':'')+extra.join(' · ');
      }
      const index=seats.indexOf(occupant);
      if(index===-1)seats.push(seat);
      else seats.splice(index,1,seat);
    }
  }
  if(onDuty){
    seats=uniqueDesks(seats);
    markTree(seats,memberRoot);
  }
  for(const live of teamStations(data.os_seats||[],now)){
    const item=reachable?live:{...live,notice:'',members:live.members?.map(m=>({...m,state:'lost',running:0,areas:[],assignment:'',summary:''}))};
    const guest=item.source==='internal_link';
    if(guest&&!item.actor)continue;
    const done=item.lastCompletion;
    // Program assignments describe the current turn. Unlike an office
    // ticket they are not pending work once that turn has finished.
    const active=reachable&&['working','waiting'].includes(item.state);
    seats.push({id:guest?item.id:'program:'+item.id, actor_id:item.actor||null, osSeat:item,
      name:guest?item.label:item.name||item.label, duty:guest?'':item.label, team:!guest,
      program:guest?'':item.id, project:guest?'内部协作':'eyra-team',project_id:guest?'internal-link':'eyra-team',role:'member',
      state:reachable?item.state:'sync', agent:{}, runtime:{}, grantScopes:[], activeWork:[],
      task:active&&item.assignment?{title:item.assignment,status:'doing'}:undefined,
      summary:active||item.notice?item.summary||item.assignment||'':'',
      work:done?[{id:item.id+'-last',title:done.title,status:'completed',updated:done.at}]:[]});
  }
  const edges = [], routes = [], history = [], contacts = new Map();
  // A reported task and an assigned ticket can be the same object. Extend
  // only the relationship graph, never the worker's reported task or state.
  const ranges = new Map(), relationWork = new Map();
  for(const seat of seats){
    const work=new Set(seat.activeWork);
    if(includePlanned)for(const task of seat.assignedWork||[]){
      if((task.owner||task.assignee)===seat.actor_id)work.add(task);
    }
    relationWork.set(seat,work);
    for(const task of work)if(!ranges.has(task))ranges.set(task,taskPaths(task));
  }
  const primary = primaryStations(seats);
  // Aggregate evidence independently of the latest layout hint. A newer
  // path overlap must neither create a line nor overwrite a real delivery.
  const interactions=new Map();
  function observe(from,to,at){
    if(!currentInteraction(from,to,at,now))return;
    if(at<=(interactions.get(from)?.get(to)||0))return;
    if(!interactions.has(from))interactions.set(from,new Map());
    if(!interactions.has(to))interactions.set(to,new Map());
    interactions.get(from).set(to,at);
    interactions.get(to).set(from,at);
  }
  for(const contact of data.contacts || []) {
    if(!contact||contact.source===contact.target)continue;
    observe(primary.get(contact.source),primary.get(contact.target),interactionTime(contact));
    const at = timestamp(contact.at);
    if(!contact.reason || !Number.isFinite(at) || at > now+60000) continue;
    const key = pairKey(contact.source, contact.target);
    if (!contacts.has(key) || contacts.get(key).at < at) contacts.set(key,{at,reason:contact.reason});
  }
  // The host publishes short, attributed events. Map both members of a
  // shared desk through the same identity rules as the speech overlay.
  if(reachable&&data.os_seats?.length){
    for(const event of pairEvents(data.os_seats,seats)){
      const from=primary.get(event.actor);
      if(!from?.osSeat||!publicSpeaker(from,event))continue;
      for(const id of event.targets){
        const to=primary.get(id);
        if(to?.osSeat&&publicSpeaker(to,{}))observe(from,to,timestamp(event.at));
      }
    }
  }
  for (let i = 0; i < seats.length; i++) {
    const a = seats[i];
    for (const b of seats.slice(i + 1)) {
      if (!a.actor_id || !b.actor_id || a.actor_id === b.actor_id) continue;
      const contact = primary.get(a.actor_id)===a && primary.get(b.actor_id)===b
        ? contacts.get(pairKey(a.actor_id,b.actor_id)) : undefined;
      if (contact) history.push({a:a.id,b:b.id,kind:'contact',at:contact.at});
      const tree=a.treeRole && b.treeRole && a.treeRole!==b.treeRole;
      const first=tree&&b.treeRole==='root'?b:a,second=first===a?b:a;
      const interactionAt=interactions.get(a)?.get(b);
      // Membership is a layout anchor only, including when the account is visible.
      if(interactionAt)routes.push({a:first.id,b:second.id,interactionAt,
        kind:now-interactionAt<recentWindow?'work':'contact'});
      const firstWork=relationWork.get(a),secondWork=relationWork.get(b);
      if(!tree&&!contact&&(!firstWork.size||!secondWork.size))continue;
      const reasons = new Set(), paths = new Map(), dependencies = new Map(), sharedTasks = new Set();
      let at = contact?.at || 0;
      for (const t of firstWork) for (const u of secondWork) {
        if(t.id===u.id){
          sharedTasks.add(t.id);
          reasons.add('共同任务 · '+(t.title||t.id));
        }else{
          const shared=t.project && t.project===u.project && intersections(ranges.get(t),ranges.get(u),paths);
          let dependent=false;
          for(const [task,source] of [[t,u],[u,t]]){
            if(!Array.isArray(task.depends_on)||!task.depends_on.includes(source.id))continue;
            dependent=true;
            dependencies.set(JSON.stringify([task.id,source.id]),{task:task.id,dependsOn:source.id});
            reasons.add('任务依赖 · '+(task.title||task.id)+' ← '+(source.title||source.id));
          }
          if(!shared&&!dependent)continue;
        }
        // A ticket update alone cannot make a new scope line look active.
        if(includePlanned&&(!a.activeWork.includes(t)||!b.activeWork.includes(u)||
          t.status==='planned'||u.status==='planned'))continue;
        for (const [seat,task] of [[a,t],[b,u]]) {
          const report = seat.runtime?.work_report;
          at = Math.max(at, timestamp(task.activity_at || task.updated || task.created) || 0,
            report?.task === task.id ? timestamp(report.at) || 0 : 0);
        }
      }
      if (!tree && !paths.size && !reasons.size && (!contact || Math.max(a.started,b.started)>at)) continue;
      for(const path of paths.values())reasons.add('工作范围交集 · '+path);
      if (contact?.reason) reasons.add(contact.reason);
      edges.push({a:first.id,b:second.id,at,kind:tree?'co-creation':at && now-at<recentWindow ? 'work' : 'contact',
        reasons:[...reasons],paths:[...paths.values()],dependencies:[...dependencies.values()],sharedTasks:[...sharedTasks]});
    }
  }
  return {seats, edges, routes, history, awayCount, retainedCount};
}

function collaborationOrder(ids, edges, previous) {
  const members = new Set(ids);
  const order = [...(previous?.order || []).filter(id=>members.has(id))];
  for (const id of ids) if (!order.includes(id)) order.push(id);
  const weights = new Map();
  for (const {a,b,kind,weight} of edges) {
    if (a===b || !members.has(a) || !members.has(b)) continue;
    const key = pairKey(a,b);
    weights.set(key,(weights.get(key) || 0) + (weight ?? (kind==='work' ? 8 : 1)));
  }
  const gained = [...weights].some(([key,value]) => value > (previous?.weights.get(key) || 0));
  if (gained || order.length !== previous?.order.length) {
    const links = [...weights].map(([key,weight]) => [...JSON.parse(key),weight]);
    // Move a linked station alongside its peer only if total weighted distance decreases.
    const cost = sequence => {
      const rank = new Map(sequence.map((id,i)=>[id,i]));
      return links.reduce((sum,[a,b,w])=>sum+w*Math.abs(rank.get(a)-rank.get(b)),0);
    };
    let score = cost(order);
    for (const [a,b] of links.sort((x,y)=>y[2]-x[2])) {
      if (Math.abs(order.indexOf(a)-order.indexOf(b))<=1) continue;
      let best;
      for (const [moving,anchor] of [[b,a],[a,b]]) for (const side of [1,0]) {
        const candidate = order.filter(id=>id!==moving);
        candidate.splice(candidate.indexOf(anchor)+side,0,moving);
        const next = cost(candidate);
        if (next<score) {score=next;best=candidate;}
      }
      if (best) order.splice(0,order.length,...best);
    }
  }
  return {order,weights};
}

// A visual preference cannot assign roles or move a seat into another project.
function orderScope(s){
 const project=s.project_id||s.project;
 if(!project)return null;
 return JSON.stringify([s.team?'team':s.permanent&&!s.nativeSeat?'permanent':'desk',project,s.branch_id||'']);
}
export function stationScope(s){
 if(s.treeRole==='root'||s.retainedDesk)return null;
 const key=orderScope(s);
 return s.treeRole==='child'&&key?'tree:'+key:key;
}
export function stationSlots(seats,points,scope){
 return seats.filter(s=>scope&&stationScope(s)===scope&&points.has(s.id))
  .sort((a,b)=>points.get(a.id).y-points.get(b.id).y||points.get(a.id).x-points.get(b.id).x)
  .map(s=>s.id);
}
export function applyStationOrder(seats,points,orders){
 // Reuse a previous manual order among surviving branch members only.
 const active=new Map(orders);
 for(const s of seats)if(s.treeRole==='child'&&!active.has(stationScope(s))&&orders.has(orderScope(s))){
  active.set(stationScope(s),orders.get(orderScope(s)));
 }
 for(const [scope,order] of active){
  if(!Array.isArray(order)||order.length>2048)continue;
  const ids=stationSlots(seats,points,scope),known=new Set(ids),valid=[...new Set(order.filter(id=>known.has(id)))];
  if(valid.length<2)continue;
  // Keep new seats in their own slots. Only permute surviving known slots.
  const selected=new Set(valid),slots=ids.filter(id=>selected.has(id)).map(id=>points.get(id));
  valid.forEach((id,i)=>points.set(id,slots[i]));
 }
 return points;
}
function deskOrder(seats) {
  const rank=s=>s.permanent==='core' ? -3 : s.permanent==='maintainer' ? -2 : s.permanent ? -1 : tier[s.role]??tier.member;
  return [...seats].sort((a,b)=>Number(!!a.retainedDesk)-Number(!!b.retainedDesk) || rank(a)-rank(b) ||
    (timestamp(a.created)||0)-(timestamp(b.created)||0) || (a.nativeSeat||a.id).localeCompare(b.nativeSeat||b.id) ||
    a.id.localeCompare(b.id));
}
function groupPositions(seats, width) {
  // A role determines the reading order, not a row break. Each native desk
  // occupies 192 px and needs a 16 px gap before the next desk.
  const columns=Math.max(1,Math.floor((width+16)/208));
  const ordered=deskOrder(seats);
  const positions=new Map();
  const active=ordered.filter(s=>!s.retainedDesk);
  const retained=ordered.slice(active.length);
  function place(group,start){
    group.forEach((seat,i)=>{
      const row=Math.floor(i/columns),count=Math.min(columns,group.length-row*columns);
      positions.set(seat.id,{x:(i%columns-(count-1)/2)*208,y:start+row*171});
    });
  }
  place(active,0);
  place(retained,Math.ceil(active.length/columns)*171);
  return positions;
}

// The geometry depends on relationships, never the message clock or the
// worker's presence. One busy pair does not gain weight by repeating a path.
function relationWeight(edge) {
  return (edge.paths?.length?12:0)+(edge.dependencies?.length?8:0)+(edge.sharedTasks?.length?4:0);
}

// Fill from the centre outwards. Straight columns leave a clear channel for
// long routes, and the narrowest view still fits three desks at canvas scale.
function projectSlots(count,width) {
  if(!count)return [];
  const radius=Math.min(Math.ceil((Math.sqrt(count)-1)/2),Math.max(1,Math.floor((width-212)/448)));
  const rows=Math.ceil((count/(2*radius+1)-1)/2);
  const points=[];
  for(let y=-rows;y<=rows;y++)for(let x=-radius;x<=radius;x++){
    points.push({x:x*224,y:y*212});
  }
  const distance=p=>(p.x/224)**2+(p.y/212)**2;
  points.sort((a,b)=>distance(a)-distance(b)||Math.abs(a.y)-Math.abs(b.y)||a.y-b.y||a.x-b.x);
  const slots=points.slice(0,count);
  const top=Math.min(...slots.map(p=>p.y));
  return slots.map(p=>({x:p.x,y:p.y-top}));
}

// Start with the most connected station, then place close collaborators
// nearest to their already placed peers. Previous slots settle ties and
// survive the disappearance of a link. Manual order is still applied last.
function placeCollaborators(ids,slots,edges,previous,ordering,key,root) {
  const old=previous.get(key);
  const members=new Map(ids.map(id=>[id,{id,links:[],degree:0,pull:0,x:0,y:0}]));
  const weights=new Map();
  for(const edge of edges){
    const a=members.get(edge.a),b=members.get(edge.b),weight=relationWeight(edge);
    if(!weight||edge.a===edge.b||(!a&&edge.a!==root)||(!b&&edge.b!==root))continue;
    weights.set(pairKey(edge.a,edge.b),weight);
    if(a)a.degree+=weight;
    if(b)b.degree+=weight;
    if(a&&b){a.links.push([b,weight]);b.links.push([a,weight]);}
  }
  const gained=[...weights].some(([pair,w])=>w>(old?.weights.get(pair)||0));
  const order=Array(ids.length);
  if(!gained){
    // Keep surviving slots in place, including when a new worker fills a gap.
    for(const [i,id] of (old?.order||[]).slice(0,ids.length).entries()){
      if(members.delete(id))order[i]=id;
    }
    const remaining=members.keys();
    for(let i=0;i<ids.length;i++)if(order[i]===undefined)order[i]=remaining.next().value;
  }else{
    const oldSlot=new Map(old?.order.map((id,i)=>[id,i]));
    while(members.size){
      let next;
      for(const item of members.values()){
        if(!next||item.pull>next.pull||item.pull===next.pull&&item.degree>next.degree)next=item;
      }
      let best=-1,cost=Infinity;
      for(let i=0;i<slots.length;i++){
        if(order[i]!==undefined)continue;
        const p=slots[i];
        const distance=next.pull?(p.x-next.x/next.pull)**2+(p.y-next.y/next.pull)**2:i;
        const score=distance-(oldSlot.get(next.id)===i&&next.pull?96**2:0);
        if(score<cost){cost=score;best=i;}
      }
      order[best]=next.id;
      members.delete(next.id);
      for(const [peer,w] of next.links){
        peer.pull+=w;
        peer.x+=slots[best].x*w;
        peer.y+=slots[best].y*w;
      }
    }
  }
  ordering.set(key,{order,weights});
  return new Map(order.map((id,i)=>[id,slots[i]]));
}

function projectPositions(seats,width,edges,previous,ordering,key) {
  const active=deskOrder(seats.filter(s=>!s.retainedDesk)).map(s=>s.id);
  const slots=projectSlots(active.length,width);
  const points=placeCollaborators(active,slots,edges,previous,ordering,key);
  const below=slots.length?Math.max(...slots.map(p=>p.y))+212:0;
  for(const [id,p] of groupPositions(seats.filter(s=>s.retainedDesk),width)){
    points.set(id,{x:p.x,y:p.y+below});
  }
  return points;
}

// One footprint for the team layout, hit areas and overlap tests.
export const teamFootprint=Object.freeze({width:154,height:166});
const halfDesk=teamFootprint.height/2, sectionGap=24;
// Same-row quadratic routes start 38 px above center and bend up to 188 px.
// Budget the midpoint of the longest possible arc even after desk reordering.
function rowBend(span){
  return Math.min(94,45+span*.065+Math.max(0,span-240)*.12);
}
function rowRise(span){
  return Math.max(halfDesk,Math.ceil(19+rowBend(span)));
}
function labelRoom(name,width){
  // Two 18px dividers and two 14px gaps flank the title in link.css.
  const columns=Math.max(1,Math.floor((width-64)/14));
  return 17*Math.max(1,Math.ceil(Array.from(String(name||'')).length/columns))+12;
}
// The grid is in world coordinates. At fit scale the canvas may have room
// for several columns even when a 1:1 viewport would fit only one desk.
export function officeViewport(width,height,desks){
  if(width<=0||height<=0||desks<2)return {width,height};
  const aspect=width/height;
  const cell=208*194;
  // Budget two cells per local desk for team headings, public rows and
  // project spacing. Bound the virtual row at the nine-column team layout.
  const span=Math.ceil(Math.sqrt(2*cell*desks*aspect));
  return {width:Math.max(width,Math.min(span,9*208)),height};
}
// The public directory routes peers by point rather than by station ID.
// Retain the points placed by that layout, not other pages or prior grids.
const gridPeers=new WeakMap();
export function teamGrid(total,viewport,scale=1){
 const placed=new Map();
 const width=viewport?.width||1100;
 const threeAcross=width>=415||(width>=360&&viewport?.height<490);
 const capacity=width>=1030?9:width>=530?4:threeAcross?3:2;
 const rows=Math.ceil(total/capacity)||1,cols=Math.ceil(total/rows)||1;
 const stride=Math.min(cols>4?198:188,Math.max(Math.ceil(teamFootprint.width*scale)+6,width/cols));
 const pitch=Math.max(194,Math.ceil(teamFootprint.height*scale)+24),span=cols*stride;
 return {rows,cols,pitch,span,point(i){
  const row=Math.floor(i/cols),count=Math.min(cols,total-row*cols);
  const p={x:(i%cols-(count-1)/2)*stride,y:row*pitch};
  placed.set(i,p);
  gridPeers.set(p,placed);
  return p;
 }};
}
// Reserve space between the existing common heading and the public member
// directory. The private desks keep their original DOM, IDs and detail panes.
// Both renderers use these coordinates. The account stays in the public
// directory and has no private actor ID, route, assignment or drop target.
export function communityTree(children,viewport,account=false){
  // Reserve the centre for the owner. Use the two closest seats first,
  // then grow outwards in pairs before starting any additional rows.
  const pairs=Math.min(4,Math.ceil(children/2),Math.max(1,Math.floor(((viewport?.width||1248)-232)/416)));
  const flank=Math.min(children,pairs*2),more=children-flank;
  const rows=Math.ceil(more/(2*pairs+1)),cols=Math.ceil(more/(rows||1));
  const half=account?Math.ceil(halfDesk*1.14):halfDesk;
  const rail=pairs*208+114;
  const root={x:0,y:76+half,rail,half};
  return {root,width:2*rail+12,height:76+2*half+28+rows*214,
    point(i){
      if(i<flank)return {x:(i%2?1:-1)*(Math.floor(i/2)+1)*208,y:root.y};
      const index=i-flank,row=Math.floor(index/cols),count=Math.min(cols,more-row*cols);
      return {x:(index%cols-(count-1)/2)*208,y:root.y+half-halfDesk+(row+1)*214};
    }};
}
function positionTree(tree,positions,viewport,top,account,collaboration){
  const root=tree.find(s=>s.treeRole==='root');
  if(!tree.length||!root&&!account)return {width:0,height:0};
  const children=tree.filter(s=>s!==root).sort((a,b)=>projectRank(a)-projectRank(b));
  const layout=communityTree(children.length,viewport,account);
  const point={...layout.root,y:top+layout.root.y};
  if(root)positions.set(root.id,point);
  // The public directory measures this block separately. Reuse exactly its
  // slots, with the closest collaborators beside the real or visual root.
  const slots=children.map((_,i)=>layout.point(i));
  if(collaboration){
    const {edges,previous,ordering}=collaboration;
    slots.sort((a,b)=>a.y-b.y||Math.abs(a.x)-Math.abs(b.x)||a.x-b.x);
    const points=placeCollaborators(children.map(s=>s.id),slots,edges,previous,ordering,'collaboration:community',root?.id);
    for(const [id,p] of points)positions.set(id,{x:p.x,y:top+p.y});
  }else{
    children.forEach((s,i)=>positions.set(s.id,{x:slots[i].x,y:top+slots[i].y}));
  }
  return {width:layout.width,height:layout.height,accountPoint:account?point:null};
}


// A public office is a measured block, never a synthetic identity in the
// local roster. Always compose from fresh world coordinates, not old offsets.
export function layout({seats, edges}, projects, viewport, organizations = [], previous = new Map(), office = null, mode = 'grid') {
  const collaborative=mode==='collaboration';
  // Internal identities have their own roster, independent of repository
  // configuration, the external duty roster and public display names.
  const team=seats.filter(s=>s.team);
  if(team.length||office) {
    const priority=['browser','link','core','executor','iris','center','settings','workspace','workstation'];
    const rank=s=>priority.includes(s.program)?priority.indexOf(s.program):priority.length;
    team.sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
    const tree=office?seats.filter(s=>s.treeRole):[];
    const rest=seats.filter(s=>!s.team&&(!office||!s.treeRole)), own=new Set(rest.map(s=>s.id));
    const external=layout({seats:rest,edges:edges.filter(e=>own.has(e.a)&&own.has(e.b))},projects,viewport,organizations,previous,null,mode);
    const {positions,zones,regions}=external;
    const {rows,pitch,span,point}=teamGrid(team.length,viewport);
    const id='eyra-team',name='艾拉 AI 团队',x=0,y=-(rows-1)*pitch/2;
    // The directory is last. Loading another public page must not displace
    // the user's active project or its branch headings.
    const nextTop=team.length ? -y+halfDesk+sectionGap : 0;
    let publicTop=nextTop;
    if(positions.size){
      const bounds=[...positions.values()];
      const left=Math.min(...bounds.map(p=>p.x-96),...zones.map(z=>z.left));
      const right=Math.max(...bounds.map(p=>p.x+96),...zones.map(z=>z.left+z.width));
      const first=Math.min(...bounds.map(p=>p.y));
      const xs=bounds.filter(p=>p.y===first).map(p=>p.x);
      const top=Math.min(first-rowRise(Math.max(...xs)-Math.min(...xs)),...zones.map(z=>z.top));
      const dx=-(left+right)/2,dy=nextTop-top;
      for(const point of bounds){point.x+=dx;point.y+=dy;}
      for(const z of zones){z.left+=dx;z.top+=dy;}
      publicTop=Math.max(...bounds.map(p=>p.y))+halfDesk+sectionGap;
      if(tree.length&&office?.accountRoot)publicTop+=24;
    }
    if(office){
      const branch=positionTree(tree,positions,viewport,publicTop,!!office.accountRoot,
        collaborative?{edges,previous,ordering:external.ordering}:null);
      const half=Math.max(office.width,branch.width)/2;
      const top=branch.accountPoint?publicTop:publicTop+branch.height;
      external.publicBounds={left:x-half,right:x+half,top,bottom:top+office.height};
      if(tree.length){
        external.publicBounds.treeTop=publicTop;
        if(branch.accountPoint)external.publicBounds.accountPoint=branch.accountPoint;
        const desks=tree.map(s=>s.id);
        regions.push({id:'link:community',name:'Aieyra OS 共创',community:true,desks,members:[...desks]});
      }
    }
    if(!team.length)return external;
    team.forEach((s,i)=>{
      const p=point(i);
      positions.set(s.id,{x:x+p.x,y:y+p.y});
    });
    zones.unshift({id,name,team:true,left:x-span/2+12,top:y-132,width:span-24});
    const desks=team.map(s=>s.id);
    regions.unshift({id,name,desks,members:[...desks]});
    return external;
  }
  const ordering = new Map();
  function orderFor(group) {
    return (role,ids,links) => {
      const key = JSON.stringify([group,role]);
      const result = collaborationOrder(ids,links,previous.get(key));
      ordering.set(key,result);
      return result.order;
    };
  }
  // Vacant and organization-level slots stay separate. An occupied project
  // duty keeps its identity but shares the row with its project colleagues.
  const core = seats.filter(seat => (seat.permanent || seat.role==='core') &&
    (!seat.nativeSeat || organizations.some(g=>g.id===seat.project_id)))
    .sort((a,b)=>(a.permanent==='core'?0:a.permanent==='maintainer'?1:2)-(b.permanent==='core'?0:b.permanent==='maintainer'?1:2));
  const leadColumns = Math.max(1,Math.min(6,Math.floor(((viewport?.width || 1248)+16)/208)));
  const positions = new Map(core.map((seat,i)=>[seat.id,{
    x:(i%leadColumns-(Math.min(leadColumns,core.length-Math.floor(i/leadColumns)*leadColumns)-1)/2)*208,
    y:Math.floor(i/leadColumns)*171}]));
  const zones = [];
  for (const group of organizations) {
    const lead=core.find(s=>s.role==='core' && s.actor_id===group.core_actor);
    if(!lead)continue;
    const leads=core.filter(s=>s===lead || s.permanent==='maintainer' || s.permanent==='center');
    const xs=leads.map(s=>positions.get(s.id).x);
    const width=Math.max(...xs)-Math.min(...xs)+200;
    zones.push({id:group.id,organization:true,name:group.name,left:Math.min(...xs)-100,
      top:-rowRise((Math.min(leadColumns,core.length)-1)*208)-labelRoom(group.name,width),width});
  }
  const members = new Map(), names = new Map(projects.map(project => [project.id, project.name]));
  const parents=new Map(organizations.flatMap(g=>g.domains.map(d=>[d.project,g.id])));
  const groupOf=s=>s.project_id || parents.get(s.project) || s.project;
  for(const group of organizations)names.set(group.id,group.name);
  for (const seat of seats) {
    if (positions.has(seat.id)) continue;
    const id=groupOf(seat);
    if (!members.has(id)) members.set(id, []);
    members.get(id).push(seat);
  }
  const projectOf = new Map(seats.filter(s=>!positions.has(s.id)).map(s=>[s.id,groupOf(s)]));
  const domainLinks = edges.map(e=>({a:projectOf.get(e.a),b:projectOf.get(e.b),kind:e.kind,
    weight:collaborative?relationWeight(e):undefined})).filter(e=>e.weight!==0);
  const defaultOrder = [...members.keys()].sort((a,b) => {
    if (a === 'os') return -1;
    if (b === 'os') return 1;
    return (names.get(a) || a).localeCompare(names.get(b) || b, 'zh-CN') || a.localeCompare(b);
  });
  // Large rosters are laid out in world units. Wrapping them at the raw
  // viewport width creates a single column that can exceed the zoom floor.
  const width=viewport?.width||1248;
  const aspect=width/Math.max(1,viewport?.height||720);
  const columns=Math.ceil(Math.sqrt(seats.length*aspect*171/208));
  const boardWidth=seats.length>=20 ? Math.max(width,columns*208-16) : width;
  const groups = orderFor(null)('domains',defaultOrder,domainLinks).map(id => {
    const group = members.get(id);
    const branches=new Map();
    for(const seat of group){
      const branch=seat.branch_id ?? '';
      if(!branches.has(branch))branches.set(branch,[]);
      branches.get(branch).push(seat);
    }
    // Resolve the horizontal span before placing any branch headings.
    const parts=[];
    let minX=Infinity,maxX=-Infinity;
    for(const branch of [...branches.keys()].sort((a,b)=>a.localeCompare(b,'zh-CN'))){
      const desks=branches.get(branch);
      const points=collaborative?
        projectPositions(desks,boardWidth,edges,previous,ordering,JSON.stringify(['collaboration',id,branch])):
        groupPositions(desks,boardWidth);
      for(const point of points.values()){
        minX=Math.min(minX,point.x);
        maxX=Math.max(maxX,point.x);
      }
      parts.push({branch,points});
    }
    const hasTitle=zones.some(z=>z.organization && z.id===id);
    return {id,name:names.get(id)||id,parts,hasTitle,minX,width:Math.max(212,maxX-minX+212)};
  });
  const regions = [];
  const gap = 76;
  let top = core.length ? Math.max(...[...positions.values()].map(point => point.y))+halfDesk+sectionGap : 0;
  for (let start = 0; start < groups.length;) {
    const row=[groups[start++]];
    let width=row[0].width;
    while(start<groups.length && row.length<3 && width+gap+groups[start].width<=boardWidth){
      width+=gap+groups[start].width;
      row.push(groups[start++]);
    }
    let left = -width/2, bottom=top;
    const rise=rowRise(width-212);
    const heading=Math.max(...row.map(g=>g.hasTitle?0:labelRoom(g.name,g.width)));
    for (const group of row) {
      if(!group.hasTitle)zones.push({id:group.id, name:group.name, left, top, width:group.width});
      let cursor=top+(group.hasTitle?0:heading);
      const desks=[];
      for(const {branch,points} of group.parts){
        if(branch){
          const name=names.get(branch)||branch;
          zones.push({id:JSON.stringify([group.id,branch]),name,branch:true,left,top:cursor,width:group.width});
          cursor+=labelRoom(name,group.width);
        }
        const firstY=cursor+rise;
        for(const [id,point] of points){
          const y=firstY+point.y;
          positions.set(id,{x:left+106+point.x-group.minX,y});
          desks.push(id);
          cursor=Math.max(cursor,y+halfDesk);
        }
        bottom=Math.max(bottom,cursor);
        cursor+=sectionGap;
      }
      regions.push({id:group.id,name:group.name,desks,members:[...desks]});
      left += group.width + gap;
    }
    top=bottom+sectionGap;
  }
  const byRegion = new Map(regions.map(region=>[region.id,region]));
  const teamAreas = new Set(byRegion.keys());
  for (const seat of core) {
    const id = groupOf(seat);
    if (!id) continue;
    if (!byRegion.has(id)) {
      const region = {id,name:names.get(id) || id,desks:[],members:[]};
      regions.push(region);
      byRegion.set(id,region);
    }
    const region=byRegion.get(id);
    region.members.push(seat.id);
    if (!teamAreas.has(id)) region.desks.push(seat.id);
  }
  return {positions, zones, regions, ordering};
}

// Keep the project order stable while the camera crosses the level boundaries.
// Aggregate exclusively from the visible seats. Retired assignments never add a desk.
export function deskGroups(regions, seats, all = false, community = []) {
  const byID = new Map(seats.map(row => [row.id, row]));
  const members = [];
  for(const row of community) {
    if(!row?.id||byID.has(row.id))continue;
    members.push(row.id);byID.set(row.id,row);
  }
  const joined=regions.some(g=>g.community);
  const entries = all ? [{id:'link', name:'Link', members:[...byID.keys()]}] :
    joined ? regions.map(g=>g.community?{...g,members:[...g.members,...members]}:g) :
    members.length ? [...regions,{id:'link:community',name:'OS 共创',members,community:true}] : regions;
  return entries.flatMap(group => {
    const rows = [...new Set(group.members)].map(id => byID.get(id)).filter(Boolean);
    if (!rows.length) return [];
    const active = rows.filter(s => s.state === 'working');
    const alert = rows.filter(s => ['error','waiting'].includes(s.state));
    const expired = rows.filter(s => s.state==='expired').length;
    const paused = rows.filter(s => s.state==='paused').length;
    const revoked = rows.filter(s => s.state==='revoked').length;
    const lost = rows.filter(s => s.state==='lost').length;
    const deferred = rows.filter(s => s.state==='deferred').length;
    const offline = rows.filter(s => s.state==='offline').length;
    const closed = rows.filter(s => s.state==='offline'&&s.runtime?.session_state==='closed').length;
    const count = rows.length;
    return [{id: group.id, name: group.name, count, active: active.length, alert: alert.length,expired,paused,revoked,lost,deferred,offline,closed,
      state: alert.length ? 'waiting' : active.length ? 'working' : revoked===count ? 'revoked' : lost===count ? 'lost' :
        offline===count ? 'offline' : expired===count ? 'expired' : paused===count ? 'paused' :
        expired ? 'expired' : paused ? 'paused' : deferred ? 'deferred' : 'idle',
      rows, whole: all, ...(group.community?{community:true}:{}), team: !all && group.id === 'eyra-team'}];
  });
}

export function groupStatus(group){
  const disconnected=(group.offline||0)-(group.closed||0);
  return [
    group.alert&&group.alert+' 需关注',
    group.active&&group.active+' 工作中',
    group.expired&&group.expired+' 联络过期',
    group.paused&&group.paused+' 已暂停',
    group.deferred&&group.deferred+' 待回报',
    group.revoked&&group.revoked+' 已撤权',
    group.lost&&group.lost+' 失联',
    group.closed&&group.closed+' 主动断开',
    disconnected>0&&disconnected+' 连接已断开',
  ].filter(Boolean).join(' · ')||'待命';
}

// Keep both overview levels below the fitted view, even when several rows
// have to share a short window. Preserve the normal desktop thresholds at 1:1.
export function overviewLevels(fitted, minimum) {
  const span = Math.max(0,Math.min(1,fitted)-minimum)/(1-minimum);
  const at = scale => minimum+(scale-minimum)*span;
  return [[at(.23),at(.27)],[at(.64),at(.70)]];
}

export function groupGrid(count, width, height, whole = false) {
  if (!count) return [];
  const w = Math.max(1,width-48), h = Math.max(1,height-128);
  const cols = Math.min(count, Math.max(1, Math.ceil(Math.sqrt(count * w / h * .82))));
  const rows = Math.ceil(count/cols);
  const size = Math.min(whole ? 370 : count===1 ? 292 : 218, w / cols, h / rows * .93);
  return Array.from({length: count}, (_, i) => {
    const row = Math.floor(i/cols), n = Math.min(cols,count-row*cols);
    return {dx:(i%cols-(n-1)/2)*size,dy:(row-(rows-1)/2)*size*1.06,size};
  });
}

// Curves are expressed in world pixels. The portrait is 112–118 by 92;
// reserve its breathing room and the first two lines of desk text. The
// signed-in public account has a larger footprint than ordinary desks.
function obstacle(p){
  const w=p.half>halfDesk?86:76,h=p.half>halfDesk?116:103;
  const l=p.x-w,r=p.x+w,t=p.y-h,b=p.y+63;
  return {p,l,r,t,b,corners:[{x:l,y:t},{x:r,y:t},{x:l,y:b},{x:r,y:b}]};
}
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const point=p=>Math.round(p.x*100)/100+' '+Math.round(p.y*100)/100;

// First open rectangle hit by a segment. Tangents along an outside edge
// are legal, which lets adjacent detours reuse the same corridor.
function blocker(a,b,boxes){
  let first=1,hit;
  for(const box of boxes){
    const {l,r,t,b:bottom}=box;
    if(a.x<=l&&b.x<=l||a.x>=r&&b.x>=r||a.y<=t&&b.y<=t||a.y>=bottom&&b.y>=bottom)continue;
    const dx=b.x-a.x,dy=b.y-a.y;
    const enter=Math.max(0,dx?((dx>0?l:r)-a.x)/dx:0,dy?((dy>0?t:bottom)-a.y)/dy:0);
    const exit=Math.min(first,dx?((dx>0?r:l)-a.x)/dx:1,dy?((dy>0?bottom:t)-a.y)/dy:1);
    if(enter<exit){first=enter;hit=box;}
  }
  return hit;
}

// A ray to the destination exposes only the corners that can improve
// this path. Reuse corners by identity; never construct an all-pairs graph.
function detour(start,end,boxes){
  const open=[{p:start,cost:0,score:0}],best=new Map();
  while(open.length){
    let next=0;
    for(let i=1;i<open.length;i++)if(open[i].score<open[next].score)next=i;
    const step=open.splice(next,1)[0];
    if(best.get(step.p)<step.cost)continue;
    const box=blocker(step.p,end,boxes);
    if(!box){
      const route=[end];
      for(let s=step;s;s=s.prev)route.push(s.p);
      route.reverse();
      // Remove redundant corners before rounding the remaining turns.
      for(let i=0;i<route.length-2;i++){
        let j=route.length-1;
        while(j>i+1&&blocker(route[i],route[j],boxes))j--;
        route.splice(i+1,j-i-1);
      }
      return route;
    }
    for(const p of box.corners){
      const cost=step.cost+distance(step.p,p);
      if(p===step.p||best.get(p)<=cost||blocker(step.p,p,boxes))continue;
      best.set(p,cost);
      open.push({p,prev:step,cost,score:cost+distance(p,end)});
    }
  }
  // Overlapping portraits while swapping desks can leave no safe exit.
  return [];
}

function trimPortrait(p,q){
  const t=Math.min(64/Math.abs(q.x-p.x),(q.y<p.y?54:108)/Math.abs(q.y-p.y));
  return mix(p,q,Math.min(1,t));
}
function roundedRoute(path,guards){
  if(path.length<2)return '';
  const last=path.length-1;
  path[0]=trimPortrait(path[0],path[1]);
  path[last]=trimPortrait(path[last],path[last-1]);
  let d='M'+point(path[0]);
  if(last===1){
    const [a,b]=path,mid=mix(a,b,.5);
    const bend=Math.min(.18,8/distance(a,b));
    const control={x:mid.x+(b.y-a.y)*bend,y:mid.y-(b.x-a.x)*bend};
    if(curveBlocked([a,control,b],guards))return '';
    return d+' Q'+point(control)+' '+point(b);
  }
  let previous=path[0];
  for(let i=1;i<last;i++){
    const p=path[i],a=path[i-1],b=path[i+1],inset=distance(p,a),out=distance(p,b);
    if(!inset||!out)continue;
    // For a quadratic fillet the maximum cut is half this radius. It
    // stays within the 12px safety margin even at a full reversal.
    const turn=Math.min(22,inset/2,out/2);
    const entry=mix(p,a,turn/inset),exit=mix(p,b,turn/out);
    if(blocker(previous,entry,guards)||curveBlocked([entry,p,exit],guards))return '';
    d+=' L'+point(entry)+' Q'+point(p)+' '+point(exit);
    previous=exit;
  }
  return blocker(previous,path[last],guards)?'':d+' L'+point(path[last]);
}

function directCurve(a,b,railOffset=112){
  const dx=b.x-a.x,dy=b.y-a.y;
  if(Math.abs(dy)<.5){
    const bend=rowBend(Math.abs(dx)),shift=Math.sign(dx)*64;
    return [{x:a.x+shift,y:a.y-38},{x:(a.x+b.x)/2,y:(a.y+b.y)/2-bend*2},{x:b.x-shift,y:b.y-38}];
  }
  if(Math.abs(dx)<144){
    const side=(Math.abs(dy)<250?1:-1)*Math.sign(railOffset),rail=side*Math.abs(railOffset);
    return [{x:a.x+side*64,y:a.y-38},{x:a.x+rail,y:a.y-38},
      {x:b.x+rail,y:b.y-38},{x:b.x+side*64,y:b.y-38}];
  }
  const center=(a.x+b.x)/2,inset=Math.sign(dx)*64;
  return [{x:a.x+inset,y:a.y-38},{x:center,y:a.y-38},
    {x:center,y:b.y-38},{x:b.x-inset,y:b.y-38}];
}

// Subdivide only when an obstacle overlaps the curve's control hull.
// A conservative rejection takes the rounded detour instead of clipping.
function curveBlocked(curve,boxes,depth=0){
  const xs=curve.map(p=>p.x),ys=curve.map(p=>p.y);
  const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
  const nearby=boxes.filter(o=>l<o.r&&r>o.l&&t<o.b&&b>o.t);
  if(!nearby.length)return false;
  if(depth===5)return true;
  const left=[],right=[];
  for(let row=curve;row.length;row=row.slice(1).map((p,i)=>mix(row[i],p,.5))){
    left.push(row[0]);right.unshift(row.at(-1));
  }
  return curveBlocked(left,nearby,depth+1)||curveBlocked(right,nearby,depth+1);
}

// Static routes are cached only for this layout. Zoom and pan transform
// the shared world. A receipt and a mention never request different lanes.
export function createDeskRouter(positions,extra=[]){
  const obstacles=[...positions.values(),...extra].map(obstacle),account=extra.find(p=>p.rail);
  const cache=new Map();
  return (from,to)=>{
    const key=pairKey(from,to);
    if(cache.has(key))return cache.get(key);
    let a=positions.get(from),b=positions.get(to);
    if(!a||!b||Math.abs(a.x-b.x)<128&&Math.abs(a.y-b.y)<108)return '';
    if(a.x>b.x||a.x===b.x&&a.y>b.y)[a,b]=[b,a];
    const d=deskRoute(a,b,null,account,obstacles);
    cache.set(key,d);
    return d;
  };
}

// Keep cross-project conversations out of the heading, portrait and
// activity lines. Use the same curve in reverse for actual delivery flow.
function crossAccountRoute(a,b,account,others){
  const down=a.y<b.y,upper=down?a:b,lower=down?b:a;
  const start={x:upper.x,y:upper.y+(upper.half||halfDesk)};
  const end={x:lower.x,y:lower.y-halfDesk-9};
  const side=Math.sign(lower.x)||Math.sign(upper.x)||1;
  const top=account.y-account.half-76;
  const bottom=lower.y-halfDesk-14;
  const outer=lower.y>account.y+.5;
  // With just the section title between the desks, leave room for the
  // title without making a detour around the whole width of the office.
  const titleOnly=upper.y===account.y&&lower.y-upper.y<2*194;
  const lane=side*(titleOnly?Math.max(86,Math.abs(lower.x)):
    outer?Math.max(192,account.rail+2):192+Math.min(42,Math.abs(lower.x)/10));
  const shoulder=Math.max(start.y+18,top-10);
  const turn=Math.min(72,Math.max(0,(bottom-shoulder)/2));
  const points=[start,{x:start.x,y:shoulder+8},{x:lane,y:shoulder-10},
    {x:lane,y:shoulder+turn},{x:lane,y:bottom-turn},
    {x:lane,y:bottom+10},{x:end.x,y:bottom-8},end];
  if(curveBlocked(points.slice(0,4),others)||blocker(points[3],points[4],others)||
     curveBlocked(points.slice(4),others))return '';
  if(!down)points.reverse();
  const [p,c1,c2,entry,exit,c3,c4,q]=points.map(p=>p.x+' '+p.y);
  return 'M'+p+' C'+c1+' '+c2+' '+entry+(entry===exit?'':' L'+exit)+' C'+c3+' '+c4+' '+q;
}

// The public directory and the local graph share one curve generator.
// Kind and transport mode never influence geometry.
export function deskRoute(a,b,_kind,account,obstacles) {
  const span=Math.abs(b.y-a.y);
  if(span<.5&&Math.abs(a.x-b.x)<.5)return '';
  if(!obstacles){
    const grid=gridPeers.get(a)||gridPeers.get(b);
    obstacles=grid?Array.from(grid.values(),obstacle):[];
    if(account&&account!==a&&account!==b)obstacles.push(obstacle(account));
  }
  const others=obstacles.filter(box=>box.p!==a&&box.p!==b);
  const anchor=account||(a.rail?a:b.rail?b:null);
  if(anchor){
    const first=Math.min(a.y,b.y),last=Math.max(a.y,b.y);
    if(first<anchor.y&&last>=anchor.y||Math.abs(first-anchor.y)<.5&&span>250){
      const crossing=crossAccountRoute(a,b,anchor,others);
      if(crossing)return crossing;
    }
  }
  const ends=[a,b].map(p=>({l:p.x-62,r:p.x+62,t:p.y-91,b:p.y+18}));
  const guards=others.concat(ends);
  // In a tight column or staggered row the usual lane can run into
  // a neighbour. Try both shoulders before a longer rounded detour.
  const shifts=Math.abs(a.x-b.x)<144?[112,84,-112,-84]:[112];
  for(const shift of shifts){
    const curve=directCurve(a,b,shift);
    if(!curveBlocked(curve,guards))
      return 'M'+point(curve[0])+(curve.length===3?' Q':' C')+curve.slice(1).map(point).join(' ');
  }
  return roundedRoute(detour({x:a.x,y:a.y-38},{x:b.x,y:b.y-38},others),ends);
}
