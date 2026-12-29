// Local, read-only Link summary for the module inspector and the Hub CLI.
// Do not forward profile names, work briefs, paths or session identifiers.
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import office from '../../核心/OS/Program/official/link/product/desktop/office-process.cjs';
import {stationChannel,channelPresence,linkStatus,stationStatusDetail,receiveModeLabels,timestamp} from '../../核心/OS/Program/official/link/product/office/web/station-status.mjs';
import {queueStatus} from './link-queue.mjs';
import {buildStatus} from '../../核心/OS/Program/official/link/product/office/web/build-status.mjs';

const LOOPBACK_HOSTS=new Set(['127.0.0.1','localhost','::1','[::1]']);
function assertLoopbackHttpOrigin(raw){
 if(typeof raw!=='string'||!raw.trim())throw Error('Invalid Link origin');
 let u;
 try{u=new URL(raw);}catch{throw Error('Invalid Link origin');}
 if(u.protocol!=='http:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!LOOPBACK_HOSTS.has(u.hostname.toLowerCase())){
  throw Error('Non-loopback Link origin rejected');
 }
 return u.origin;
}
function readRegularJsonSafe(filePath,maxBytes=2*1024*1024){
 let fd=null;
 try{
  const lst=fs.lstatSync(filePath,{bigint:true});
  if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n||lst.size>BigInt(maxBytes))return null;
  fd=fs.openSync(filePath,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
  const st=fs.fstatSync(fd,{bigint:true});
  if(!st.isFile()||st.nlink>1n||st.size>BigInt(maxBytes))return null;
  if(lst.ino&&st.ino&&(lst.ino!==st.ino||lst.dev!==st.dev))return null;
  const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
  let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>maxBytes)return null;
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
 }catch{return null;}
 finally{if(fd!==null){try{fs.closeSync(fd);}catch{}}}
}
function versionSummary(profile,liveBuild=null){
 const product=new URL('../../Aieyra OS.exe.build.json',import.meta.url);
 const local=process.env.LOCALAPPDATA;
 if(!local)return;
 const expected=path.resolve(path.join(local,'AieyraOS-PublicSource/CoreData'));
 const actual=path.resolve(String(profile||''));
 const same=process.platform==='win32'?expected.toLowerCase()===actual.toLowerCase():expected===actual;
 if(!same)return;
 const read=file=>readRegularJsonSafe(file instanceof URL?fileURLToPath(file):file);
 const snapshot=read(path.join(profile,'../AIDEBUG/desktop-network.json'));
 const launch=snapshot?.launch?.online;
 const identity=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value)?value:null;
 // Both launch records are persisted observations. Office health cannot attest
 // that the desktop instance which wrote them is still running. Only a live
 // attested desktop identity passed via liveBuild populates versions.online.
 const lastObservedBuild=identity(launch?launch.build?.build_id:snapshot?.lastLinkLaunch?.build);
 const at=Date.parse(launch?launch.observedAt:snapshot?.lastLinkLaunch?.at);
 return {disk:identity(read(product)?.build?.build_id),online:identity(liveBuild),lastObservedBuild,
  observedAt:lastObservedBuild&&Number.isFinite(at)?new Date(at).toISOString():null,
  snapshot:identity(snapshot?.buildId),passed:count(snapshot?.passed),failed:count(snapshot?.failed),pending:count(snapshot?.pending)};
}
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
function sampledAck(observation,members,now){
 const pending=observation?.awaiting_ack,age=now-observation?.sampled*1000;
 if(observation?.current!==true||!Number.isFinite(observation.sampled)||age<0||age>=90000||
    !pending||typeof pending!=='object'||Array.isArray(pending))return null;
 let total=0;
 for(const [actor,n] of Object.entries(pending))if(members.has(actor)){
  if(count(n)===null)return null;
  total+=n;
 }
 return total;
}
// Claiming a task requires every declared dependency to be accepted.
// Only count visible cross-seat edges. Older accepted tasks can be omitted
// from canvas_work, so a missing target cannot prove a dependency is open.
function crossSeatDependencies(tasks,members){
 if(!Array.isArray(tasks))return null;
 const rows=new Map(),degree=new Map(),next=new Map(),depth=new Map();
 for(const task of tasks){
  if(task?.project!=='os')continue;
  if(!task.id||rows.has(task.id))return null;
  rows.set(task.id,task);
 }
 let links=0,longest=0,partial=false;
 for(const task of rows.values()){
  const actor=task.owner||task.assignee;
  if(!members.has(actor)||!['planned','blocked'].includes(task.status))continue;
  if(!Array.isArray(task.depends_on)){partial=true;continue;}
  for(const id of new Set(task.depends_on)){
   const prior=rows.get(id);
   if(!prior){partial=true;continue;}
   const owner=prior.owner||prior.assignee;
   if(!members.has(owner)||owner===actor||!['planned','doing','blocked','delivered'].includes(prior.status))continue;
   if(!next.has(id))next.set(id,[]);
   next.get(id).push(task.id);
   degree.set(task.id,(degree.get(task.id)||0)+1);
   links++;
  }
 }
 // Compute longest dependency depth without recursing through large boards.
 const ready=[...next.keys()].filter(id=>!degree.has(id));
 let traversed=0;
 for(const id of ready)for(const target of next.get(id)||[]){
  const value=Math.max(depth.get(target)||0,(depth.get(id)||0)+1);
  depth.set(target,value);longest=Math.max(longest,value);
  degree.set(target,degree.get(target)-1);
  if(!degree.get(target))ready.push(target);
  traversed++;
 }
 if(traversed!==links||partial&&!links)return null;
 return {waitingTasks:degree.size,links,longest,...(partial?{partial:true}:{})};
}
// Resolve the same execution evidence as Link's stationMap. A reservation
// covers a write scope, but is not itself a ticket assigned to a station.
function seatObservation(s,tickets,now){
 const channel=stationChannel(s),presence=channelPresence(s,channel,now);
 const raw=linkStatus({...s,presence},true,now,s.lifecycle).state;
 const reported=s.runtime?.work_report?.task;
 const activeTaskId=tickets?.has(reported)?reported:tickets?.values().next().value;
 const detail=stationStatusDetail({...s,channel,presence,state:raw},
  {now,online:true,hasActiveTask:!!tickets,activeTaskId});
 const state=channel||detail.contactKind==='binding_invalid'?detail.field:raw;
 return {s,channel,state,contact:detail.contactKind,invalid:!!presence?.binding_invalid};
}
function seatRank({s,state,invalid}){
 const valid=invalid?0:1;
 const version=Number.isSafeInteger(s.station_binding?.version)?s.station_binding.version:0;
 const session=s.runtime?.session_state||'';
 const connected=valid&&(s.connected===true||session==='connected')&&!['expired','disconnected','closed','revoked','invalidated'].includes(session)?1:0;
 const live=['working','waiting','idle','paused','deferred'].includes(state)?1:0;
 const at=Math.max(...[s.runtime?.runtime_reported_at,s.runtime?.observed_at,s.presence?.at,s.last_seen]
  .map(value=>timestamp(value)||0));
 return [valid,connected,live,version,at];
}
function betterSeat(a,b){
 const ra=seatRank(a),rb=seatRank(b);
 for(let i=0;i<ra.length;i++)if(ra[i]!==rb[i])return ra[i]>rb[i];
 return false;
}
function receiveMode({s,channel,invalid},row){
 // Canvas seats can omit communication. Only an explicit route on the
 // matching roster row fills that gap. Delivery receipts alone prove none.
 let mode=s.communication||s.link_test?.communication;
 let method=channel?.receive_mode||s.receive_mode;
 if(!mode&&!method&&!invalid&&row&&!row.binding_invalid){
  mode=row.communication;
  method=row.receive_mode;
 }
 if(mode==='realtime')return mode;
 if(typeof method==='string'&&Object.hasOwn(receiveModeLabels,method))return method;
 return mode==='on_demand'?'on_demand':'unspecified';
}
// An empty leader is explicit only on a supported board. Count public rows,
// never use actor names, heartbeats or the presence of a local scope as consent.
function agendaBinding(board){
 if(board?.project!=='os'||board.agenda_policy!=='os-agenda/2'||!Array.isArray(board.development))return;
 const leader=board.co_creation_leader;
 if(leader!==null&&(leader?.role!=='leader'||![leader.worker,leader.consent].every(
  k=>typeof k==='string'&&/^[a-f0-9]{12}$/.test(k))))return;
 return {state:leader?'leader_bound':'leader_required',
  publicEntries:board.development.filter(r=>r?.sharing==='public'&&Array.isArray(r.paths)).length};
}
// Use the newest roster if available. A successful receipt supersedes an
// earlier timeout. An intentional inbox route needs no realtime recovery.
function receiveHealth({s,invalid},row){
 if(invalid||s.binding_invalid||row===null||row?.binding_invalid)return;
 const test=s.link_test,route=row?.inbound??test?.inbound??s.inbound;
 if(typeof route!=='string'||!route)return;
 const reason=(row?.inbound===route?row.receive_reason:undefined)??(test?.inbound===route?test.reason:undefined)??
  (s.inbound===route?s.receive_reason:undefined);
 const pending=['degraded','unknown','unconfirmed'].includes(route);
 const unconfirmed=pending&&reason==='office_native_acceptance_unconfirmed';
 return {degraded:route==='degraded',unconfirmed,missingReason:pending&&reason===undefined};
}
export function projectSummary(canvas,board,now=Date.now()){
 const states={},channels={},selected=new Map(),working=new Set(),assigned=new Map();
 const tasks=(canvas.tasks||[]).filter(t=>t.project==='os'&&['doing','blocked'].includes(t.status));
 const doingTasks=tasks.filter(t=>t.status==='doing').length;
 const blockedTasks=tasks.length-doingTasks;
 for(const task of tasks)for(const actor of [task.owner,task.assignee])if(actor){
  if(!assigned.has(actor))assigned.set(actor,new Set());
  assigned.get(actor).add(task.id);
 }
 const covered=new Set(assigned.keys());
 let duplicateSeats=0;
 for(const s of canvas.seats||[]){
  if(!s?.actor_id||s.project!=='os'||s.membership_state!=='active')continue;
  const current=seatObservation(s,assigned.get(s.actor_id),now),prior=selected.get(s.actor_id);
  if(prior)duplicateSeats++;
  if(!prior||betterSeat(current,prior))selected.set(s.actor_id,current);
 }
 if(board){
  for(const claim of board.claims||[])if(claim?.actor)covered.add(claim.actor);
  for(const claim of board.task_claims||[])if(claim?.actor)covered.add(claim.actor);
 }
 const roster=new Map();
 if(Array.isArray(board?.stations))for(const row of board.stations){
  if(row&&selected.has(row.actor))roster.set(row.actor,roster.has(row.actor)?null:row);
 }
 const coCreation=agendaBinding(board);
 let online=0,bindingInvalid=0,expiredWithWork=0;
 const inbound={observed:0,degraded:0,nativeUnconfirmed:0,affected:0};
 for(const [actorId,observation] of selected){
  const {state,contact}=observation;
  const row=roster.get(actorId),mode=receiveMode(observation,row);
  const health=receiveHealth(observation,row);
  if(health){
   inbound.observed++;
   if(health.degraded)inbound.degraded++;
   if(health.missingReason)inbound.reasonIncomplete=true;
   if(health.unconfirmed)inbound.nativeUnconfirmed++;
   if(health.degraded||health.unconfirmed)inbound.affected++;
  }
  states[state]=(states[state]||0)+1;
  channels[mode]=(channels[mode]||0)+1;
  if(state==='working')working.add(actorId);
  if(contact==='connected')online++;
  if(contact==='binding_invalid')bindingInvalid++;
  if((state==='lost'||state==='expired'||state==='revoked'||state==='offline')&&covered.has(actorId))expiredWithWork++;
 }
 const {deferred=0,expired=0,revoked=0,offline=0,lost=0}=states;
 const active=working.size,lostSeats=lost+expired+revoked;
 const members=selected;
 const values=Array.from(roster.values(),row=>row?.traffic);
 const hasTraffic=values.length>0&&values.length===members.size&&values.every(t=>t&&typeof t==='object'&&!Array.isArray(t));
 const obsAck=sampledAck(board?.observation,members,now);
 let awaitingAck=null,read=null,followups=null;
 if(hasTraffic){
  const total=key=>values.every(t=>count(t[key])!==null)?values.reduce((n,t)=>n+t[key],0):null;
  const unread=total('unread'),action=total('awaiting_action'),day=total('read_day');
  if(unread!==null){
   const waiting=values.filter(t=>t.unread>0);
   // The board exposes one oldest timestamp per recipient in Unix seconds,
   // not the number of messages older than 600 seconds.
   const known=waiting.every(t=>Number.isFinite(t.oldest_unread)&&t.oldest_unread>0&&t.oldest_unread*1000<=now);
   const over600Seats=known?waiting.filter(t=>now-t.oldest_unread*1000>600000).length:null;
   awaitingAck={messages:unread,seats:waiting.length,delayed:obsAck,over600Seats};
  }
  if(action!==null||day!==null)read={messagesDay:day,awaitingAction:action,
   seatsAwaitingAction:action===null?null:values.filter(t=>t.awaiting_action>0).length};
  followups=total('in_progress');
 }
 const unscoped=board?[...working].filter(a=>!covered.has(a)).length:null;
 const issues=board?.issues?.length??null;
 const reservations=board?.claims?.length??null;
 const dependencies=crossSeatDependencies(canvas.tasks,members);
 if(inbound.reasonIncomplete&&!inbound.nativeUnconfirmed)inbound.nativeUnconfirmed=null;
 const perception={
  ...(coCreation?{coCreation}:{}),
  ...(inbound.observed?{inbound}:{}),
  online,
  active,
  awaitingAck,
  read,
  inFlight:{seats:active+deferred,deferred,scopes:reservations,tasks:doingTasks,followups},
  lost:{seats:lostSeats,bindingInvalid,expired,revoked,offline},
  blocking:{tasks:blockedTasks,issues,unscoped,staleAck:obsAck,expiredWithWork,dependencies},
  duplicateSeats,
 };
 return {members:members.size,states,channels,tasks:tasks.length,
  reservations,issues,unscoped,perception};
}

// Older offices have no board endpoint. Read only counts and the public
// reservation owner in the already verified local project, without ACKs.
function legacySummary(root){
 const file=path.join(root,'Link Shared/projects/os/station-board.sqlite3');
 let st;
 try{st=fs.lstatSync(file,{bigint:true,throwIfNoEntry:false});}catch{return null;}
 if(!st||st.isSymbolicLink()||!st.isFile()||st.nlink!==1n)return null;
 let real;
 try{real=fs.realpathSync.native(file);}catch{return null;}
 const same=process.platform==='win32'?path.resolve(file).toLowerCase()===path.resolve(real).toLowerCase():!path.relative(file,real);
 if(!same)return null;
 for(const suffix of ['-wal','-shm','-journal']){
  let sst;
  try{sst=fs.lstatSync(file+suffix,{bigint:true,throwIfNoEntry:false});}catch{return null;}
  if(sst&&(sst.isSymbolicLink()||!sst.isFile()||sst.nlink!==1n))return null;
 }
 const {DatabaseSync}=process.getBuiltinModule('node:sqlite');
 const db=new DatabaseSync(file,{readOnly:true,enableDoubleQuotedStringLiterals:false});
 try{
  db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=100; BEGIN');
  const open=db.prepare('SELECT actor FROM events e WHERE action=? AND NOT EXISTS (SELECT 1 FROM events WHERE ref=e.seq AND action=?)');
  return {claims:open.all('begin','finish'),issues:open.all('issue','resolve')};
 }finally{db.close();}
}

// AI-CHAIN: hub.engine -> link.sharing | 只读查询工位状态、写入范围和共享区问题统计 | link | link.sharing
// The local queue retains only its last four completions in this view.
// These are execution outcomes, independent of acceptance or publication.
function recentOutcomes(queue,now){
 if(queue?.state==='unavailable'||!Array.isArray(queue?.recent))return null;
 const seen=new Set(),sample={total:0,passed:0,failed:0,expired:0,cancelled:0,interrupted:0};
 for(const row of queue.recent.slice(0,4)){
  if(!Number.isSafeInteger(row?.seq)||row.seq<1||seen.has(row.seq)||!['build','replay'].includes(row.kind)||
     !['passed','failed','expired','cancelled','interrupted'].includes(row.result)||!Number.isSafeInteger(row.ended)||
     row.ended>now||now-row.ended>=86400000)continue;
  seen.add(row.seq);sample.total++;sample[row.result]++;
 }
 return sample.total?sample:null;
}

export async function readLinkSummary(profile,{getHealth=office.health,queue=queueStatus,request=fetch,now,liveBuild=null,diagnose=false}={}){
 const root=path.join(profile,'Programs/Link Office');
 const result={observedAt:new Date(now??Date.now()).toISOString(),office:'offline',board:'unavailable',versions:versionSummary(profile,liveBuild)};
 try{result.queue=queue();}catch{result.queue={state:'unavailable',jobs:[],recent:[]};}
 result.recentExecutions=recentOutcomes(result.queue,now??Date.now());
 try{
  const live=await getHealth(root);
  if(!live)return result;
  const origin=assertLoopbackHttpOrigin(live.origin);
  // The roster and guide must prove office identity before reading the board.
  // Each stage gets its own bounded read. A busy roster must not consume the
  // board's deadline and erase the very backlog being diagnosed.
  const read=async route=>{
   const signal=AbortSignal.timeout(1800);
   const r=await request(origin+route,{redirect:'error',cache:'no-store',signal});
   if(!r.ok)throw Error('Link unavailable');
   const MAX_LINK_JSON_BYTES=4*1024*1024;
   if(r.body&&typeof r.body.getReader==='function'){
    const reader=r.body.getReader();
    const chunks=[];let total=0;
    try{
     for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      const buf=Buffer.isBuffer(value)?value:Buffer.from(value);
      total+=buf.length;
      if(total>MAX_LINK_JSON_BYTES){await reader.cancel?.().catch?.(()=>{});throw Error('Link response oversized');}
      chunks.push(buf);
     }
    }catch(err){
     await reader.cancel?.().catch?.(()=>{});
     throw err;
    }
    return JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
   }
   if(typeof r.text==='function'){
    const raw=await r.text();
    if(Buffer.byteLength(raw,'utf8')>MAX_LINK_JSON_BYTES)throw Error('Link response oversized');
    return JSON.parse(raw);
   }
   if(typeof r.json==='function'){
    return await r.json();
   }
   throw Error('Link response unreadable');
  };
  // Only a full diagnosis needs the Link test reason. Keep the canvas poll
  // lightweight and the same three bounded, read-only requests in either case.
  const [canvas,guide]=await Promise.all([read(diagnose?'/api/local-stations':'/api/local-stations?view=canvas'),read('/api/office/guide')]);
  if(canvas.runtime_id!==live.runtime_id||canvas.office_id!==live.office_id||guide.origin!==live.origin)throw Error('Link changed');
  let board;
  try{
   if(guide.project_board){
    const view=await read('/api/station-board?project=os');
    if(view.project==='os'){board=view;result.board='office';}
   }else if(guide.shared_office?.root&&!path.relative(path.join(root,'Link Shared'),guide.shared_office.root)){
    board=legacySummary(root);
    if(board)result.board='shared_folder';
   }
  }catch{/* Missing counts must stay unknown. */}
  // The board may have taken a fresh sample during the HTTP request.
  const sampledAt=now??Date.now();
  return {...result,observedAt:new Date(sampledAt).toISOString(),office:'online',...projectSummary(canvas,board,sampledAt)};
 }catch{return {...result,office:'unconfirmed',board:'unavailable'};}
}

export function linkFacts(data){
 const {queue,office,states={}}=data;
 const lines=[['构建与回放',buildStatus(queue).text]];
 const r=data.recentExecutions;
 if(r){
  const counts=[['通过',r.passed],['失败',r.failed],['过期',r.expired],['取消',r.cancelled],['中断',r.interrupted]];
  lines.push(['近 24 小时最近 '+r.total+' 次本机构建与回放',counts.filter(([,n])=>n).map(([label,n])=>n+' '+label).join(' · ')]);
 }
 const v=data.versions;
 if(v){
  const id=key=>key?.slice(0,10)||'待核对';
  const observed=v.observedAt?new Date(v.observedAt).toLocaleString('zh-CN',{hour12:false}):'';
  lines.push(['磁盘构建',id(v.disk)],...(v.online?[['在线构建',id(v.online)+(v.disk&&v.online===v.disk?' · 与磁盘一致':' · 与磁盘不一致')]]:[]),['上次观察的构建',id(v.lastObservedBuild)+(observed?' · '+observed:'')]);
  const counts=[['通过',v.passed],['失败',v.failed],['待复验',v.pending]].filter(([,n])=>n!=null);
  lines.push(['登记检查快照',v.snapshot?[id(v.snapshot),...counts.map(([label,n])=>n+' '+label)].join(' · '):'待发布']);
 }
 for(const j of queue.jobs.filter(j=>j.started&&j.observation)){
  const detail=j.observation;
  lines.push([j.scene+' 范围',detail.build.slice(0,10)+' · '+detail.checks.length+' 项检查 · '+detail.scope.length+' 个入口文件']);
 }
 if(office!=='online')return [...lines,['Link 办公室',office==='offline'?'离线':'暂时无法确认']];
 const counts=[['working','工作'],['waiting','等待'],['deferred','待回报'],['expired','过期'],['lost','失联'],['revoked','撤权'],['offline','离线'],['idle','待命'],['error','异常'],['paused','暂停'],['sync','待同步']];
 lines.push(['OS 工位',[data.members+' 席',...counts.filter(([key])=>states[key]).map(([key,label])=>states[key]+' '+label)].join(' · ')]);
 const p=data.perception;
 if(p){
  const posture=[p.online+' 在线',p.active+' 活跃',p.inFlight?.deferred?p.inFlight.deferred+' 在途待回报':'',
   p.lost?.seats+' 失联',p.lost?.offline?p.lost.offline+' 离线':''].filter(Boolean);
  lines.push(['协作感知',posture.join(' · ')]);
  if(p.awaitingAck||p.read||p.inFlight?.followups!=null){
   const mail=[
    p.awaitingAck?p.awaitingAck.messages+' 待签收':'',
    p.awaitingAck?.over600Seats?p.awaitingAck.over600Seats+' 席最早未读已超 600 秒':'',
    p.read?.awaitingAction!=null?p.read.awaitingAction+' 已读待接手':'',
    p.inFlight?.followups!=null?p.inFlight.followups+' 接手在途':'',
    p.read?.messagesDay!=null?p.read.messagesDay+' 近 24 小时已读':'',
   ].filter(Boolean);
   lines.push(['消息签收',mail.join(' · ')]);
  }
  if(p.coCreation?.publicEntries&&p.coCreation.state==='leader_required')
   lines.push(['共创议程',p.coCreation.publicEntries+' 条公开议程待项目领导核对绑定与公开确认，云端展示未核验']);
  if(p.inbound?.affected)lines.push(['实时接收',[
   p.inbound.degraded?p.inbound.degraded+' 席降级':'',
   p.inbound.nativeUnconfirmed?p.inbound.nativeUnconfirmed+' 席原窗口接收未确认':'',
   '请原席核对收件箱与回执'].filter(Boolean).join(' · ')]);
  const blockParts=[
   p.blocking?.tasks?p.blocking.tasks+' 阻塞工单':'',
   p.blocking?.expiredWithWork?p.blocking.expiredWithWork+' 失联/离线持活任务':'',
   p.awaitingAck?.over600Seats?p.awaitingAck.over600Seats+' 席最早未读已超 600 秒':'',
   p.blocking?.staleAck?'采样时 '+p.blocking.staleAck+' 条待签收 60 至 600 秒':'',
  ].filter(Boolean);
  if(blockParts.length)lines.push(['待核对事项',blockParts.join(' · ')]);
  const d=p.blocking?.dependencies;
  if(d?.links)lines.push(['跨工位依赖',(d.partial?'已确认部分 · ':'')+d.waitingTasks+' 份工单待前项验收 · '+d.links+' 条依赖 · 最长 '+d.longest+' 级']);
 }
 const modes=Object.entries({realtime:'实时',on_demand:'按需',...receiveModeLabels}).filter(([key])=>data.channels?.[key]);
 if(modes.length)lines.push(['收取方式',modes.map(([key,label])=>data.channels[key]+' '+label).join(' · ')]);
 lines.push(['修改范围',data.tasks+' 份工单'+(data.reservations===null?' · 认领待核对':' · '+data.reservations+' 项认领')]);
 if(data.unscoped)lines.push(['需要核对',data.unscoped+' 个工作中的工位未登记范围']);
 lines.push(['工位问题',data.issues===null?'暂时无法核对':data.issues+' 个待处理']);
 return lines;
}
