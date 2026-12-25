import {stationPriority} from './station-priority.mjs';
import {channelPresence, communicationCurrent, fresh, linkStatus, stationChannel, stationStatusDetail, timestamp} from './station-status.mjs';

export const roles = {core: '核心领导', leader: '项目领导', deputy: '副手', member: '成员'};
const tier = {core: 0, leader: 1, deputy: 2, member: 3};
const recentWindow = 5 * 60_000;
const taskPriority = {blocked:0, doing:1, planned:2, delivered:3};
const pairKey = (a,b) => JSON.stringify([a,b].sort());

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

function overlap(first, second) {
  const paths = task => task.write_paths?.length ? task.write_paths :
    task.scope && task.scope !== '*' ? [task.scope] : [];
  for (const a of paths(first)) for (const b of paths(second)) {
    if (a === b || a.startsWith(b + '/') || b.startsWith(a + '/')) return a.length >= b.length ? a : b;
  }
  return '';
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

export function stationMap(data, reachable = true, now = Date.now(), onDuty = false) {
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
  const seats = visible.map(seat => {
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
      if (!occupant && (hosted || slot.actor)) continue;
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
  const edges = [], history = [], contacts = new Map();
  const primary = primaryStations(seats);
  for(const contact of data.contacts || []) {
    const at = timestamp(contact.at);
    if(!contact.reason || !Number.isFinite(at) || at > now+60000) continue;
    const key = pairKey(contact.source, contact.target);
    if (!contacts.has(key) || contacts.get(key).at < at) contacts.set(key,{at,reason:contact.reason});
  }
  for (let i = 0; i < seats.length; i++) {
    const a = seats[i];
    for (const b of seats.slice(i + 1)) {
      if (!a.actor_id || !b.actor_id || a.actor_id === b.actor_id) continue;
      const contact = primary.get(a.actor_id)===a && primary.get(b.actor_id)===b
        ? contacts.get(pairKey(a.actor_id,b.actor_id)) : undefined;
      if (contact) history.push({a:a.id,b:b.id,kind:'contact',at:contact.at});
      const reasons = new Set();
      let at = contact?.at || 0;
      for (const t of a.activeWork) for (const u of b.activeWork) {
        let reason;
        if (t.id===u.id) reason='共同任务 · '+t.title;
        else if (t.depends_on?.includes(u.id) || u.depends_on?.includes(t.id)) reason='任务依赖 · '+t.title+' / '+u.title;
        else if (t.project===u.project) {
          const path=overlap(t,u);
          if (path) reason='工作范围交集 · '+path;
        }
        if (reason) {
          reasons.add(reason);
          for (const [seat,task] of [[a,t],[b,u]]) {
            const report = seat.runtime?.work_report;
            at = Math.max(at, timestamp(task.activity_at || task.updated || task.created) || 0,
              report?.task === task.id ? timestamp(report.at) || 0 : 0);
          }
        }
      }
      if (!reasons.size && (!contact || Math.max(a.started,b.started)>at)) continue;
      if (contact?.reason) reasons.add(contact.reason);
      edges.push({a:a.id,b:b.id,at,kind:at && now-at<recentWindow ? 'work' : 'contact',
        reasons:[...reasons]});
    }
  }
  return {seats, edges, history};
}

function collaborationOrder(ids, edges, previous) {
  const members = new Set(ids);
  const order = [...(previous?.order || []).filter(id=>members.has(id))];
  for (const id of ids) if (!order.includes(id)) order.push(id);
  const weights = new Map();
  for (const {a,b,kind} of edges) {
    if (a===b || !members.has(a) || !members.has(b)) continue;
    const key = pairKey(a,b);
    weights.set(key,(weights.get(key) || 0) + (kind==='work' ? 8 : 1));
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
export function stationScope(s){
 const project=s.project_id||s.project;
 if(!project)return null;
 return JSON.stringify([s.team?'team':s.permanent&&!s.nativeSeat?'permanent':'desk',project,s.branch_id||'']);
}
export function stationSlots(seats,points,scope){
 return seats.filter(s=>scope&&stationScope(s)===scope&&points.has(s.id))
  .sort((a,b)=>points.get(a.id).y-points.get(b.id).y||points.get(a.id).x-points.get(b.id).x)
  .map(s=>s.id);
}
export function applyStationOrder(seats,points,orders){
 for(const [scope,order] of orders){
  if(!Array.isArray(order)||order.length>2048)continue;
  const ids=stationSlots(seats,points,scope),known=new Set(ids),valid=[...new Set(order.filter(id=>known.has(id)))];
  if(valid.length<2)continue;
  // Keep new seats in their own slots. Only permute surviving known slots.
  const selected=new Set(valid),slots=ids.filter(id=>selected.has(id)).map(id=>points.get(id));
  valid.forEach((id,i)=>points.set(id,slots[i]));
 }
 return points;
}
function groupPositions(seats, width) {
  // A role determines the reading order, not a row break. Each native desk
  // occupies 192 px and needs a 16 px gap before the next desk.
  const columns=Math.max(1,Math.floor((width+16)/208));
  const rank=s=>s.permanent==='core' ? -3 : s.permanent==='maintainer' ? -2 : s.permanent ? -1 : tier[s.role]??tier.member;
  const ordered=[...seats].sort((a,b)=>rank(a)-rank(b) ||
    (timestamp(a.created)||0)-(timestamp(b.created)||0) || (a.nativeSeat||a.id).localeCompare(b.nativeSeat||b.id) ||
    a.id.localeCompare(b.id));
  const positions=new Map();
  ordered.forEach((seat,i)=>{
    const row=Math.floor(i/columns), count=Math.min(columns,ordered.length-row*columns);
    positions.set(seat.id,{x:(i%columns-(count-1)/2)*208,y:row*171});
  });
  return positions;
}

// One footprint for the team layout, hit areas and overlap tests.
export const teamFootprint=Object.freeze({width:154,height:166});
const halfDesk=teamFootprint.height/2, sectionGap=24;
// Same-row quadratic routes start 38 px above center and bend up to 188 px.
// Budget the midpoint of the longest possible arc even after desk reordering.
function rowRise(span){
  return Math.max(halfDesk,Math.ceil(19+Math.min(94,45+span*.065)));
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
export function teamGrid(total,viewport){
 const width=viewport?.width||1100;
 const threeAcross=width>=415||(width>=360&&viewport?.height<490);
 const capacity=width>=1030?9:width>=530?4:threeAcross?3:2;
 const rows=Math.ceil(total/capacity)||1,cols=Math.ceil(total/rows)||1;
 const stride=Math.min(cols>4?198:188,Math.max(teamFootprint.width+6,width/cols));
 const pitch=194,span=cols*stride;
 return {rows,cols,pitch,span,point(i){
  const row=Math.floor(i/cols),count=Math.min(cols,total-row*cols);
  return {x:(i%cols-(count-1)/2)*stride,y:row*pitch};
 }};
}
// A public office is a measured block, never a synthetic identity in the
// local roster. Always compose from fresh world coordinates, not old offsets.
export function layout({seats, edges}, projects, viewport, organizations = [], previous = new Map(), office = null) {
  // Internal identities have their own roster, independent of repository
  // configuration, the external duty roster and public display names.
  const team=seats.filter(s=>s.team);
  if(team.length||office) {
    const priority=['browser','link','core','executor','iris','center','settings','workspace','workstation'];
    const rank=s=>priority.includes(s.program)?priority.indexOf(s.program):priority.length;
    team.sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
    const rest=seats.filter(s=>!s.team), own=new Set(rest.map(s=>s.id));
    const external=layout({seats:rest,edges:edges.filter(e=>own.has(e.a)&&own.has(e.b))},projects,viewport,organizations,previous);
    const {positions,zones,regions}=external;
    const {rows,pitch,span,point}=teamGrid(team.length,viewport);
    const id='eyra-team',name='艾拉 AI 团队',x=0,y=-(rows-1)*pitch/2;
    const publicTop=team.length ? -y+halfDesk+sectionGap : 0;
    if(office){
      const half=office.width/2;
      external.publicBounds={left:x-half,right:x+half,top:publicTop,bottom:publicTop+office.height};
    }
    const nextTop=office?external.publicBounds.bottom+sectionGap:publicTop;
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
  const domainLinks = edges.map(e=>({...e,a:projectOf.get(e.a),b:projectOf.get(e.b)}));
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
      const points=groupPositions(branches.get(branch),boardWidth);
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
export function deskGroups(regions, seats, all = false) {
  const byID = new Map(seats.map(row => [row.id, row]));
  const entries = all ? [{id:'link', name:'Link', members:[...byID.keys()]}] : regions;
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
      rows, whole: all, team: !all && group.id === 'eyra-team'}];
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

// Route adjacent desks on the right, longer jumps on the left. The side
// stays fixed when the sender and recipient swap. Keep the vertical run
// outside the 192 px card, even when it passes other desks in this column.
export function deskRoute(a,b,kind) {
  const span=Math.abs(b.y-a.y);
  if(Math.abs(a.x-b.x)<.5 && span>=120) {
    const side=span<250?1:-1, dir=Math.sign(b.y-a.y);
    const x=a.x+side*36, end=b.x+side*36, rail=a.x+side*100;
    const top=a.y-38, bottom=b.y-38, turn=dir*38;
    return 'M'+x+','+top+' Q'+rail+','+top+' '+rail+','+(top+turn)
      +' L'+rail+','+(bottom-turn)+' Q'+rail+','+bottom+' '+end+','+bottom;
  }
  if(Math.abs(a.y-b.y)<.5) {
    const bend = Math.min(94,45+Math.abs(b.x-a.x)*.065);
    const inset=Math.sign(b.x-a.x)*Math.min(34,Math.abs(b.x-a.x)/4);
    return 'M'+(a.x+inset)+','+(a.y-38)+' Q'+((a.x+b.x)/2)+','+(a.y-bend*2)+' '+(b.x-inset)+','+(b.y-38);
  }
  const dir=Math.sign(b.y-a.y), y1=a.y+dir*(dir>0?76:38), y2=b.y-dir*(dir>0?38:76);
  const mid=(y1+y2)/2, offset = kind==='work'?8:0;
  return 'M'+(a.x+offset)+','+y1+' C'+(a.x+offset)+','+mid+' '+(b.x+offset)+','+mid+' '+(b.x+offset)+','+y2;
}
