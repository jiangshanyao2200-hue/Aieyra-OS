// Local, read-only Link summary for the module inspector and the Hub CLI.
// Do not forward profile names, work briefs, paths or session identifiers.
import path from 'node:path';
import fs from 'node:fs';
import office from '../../核心/OS/Program/official/link/product/desktop/office-process.cjs';
import {stationChannel,channelPresence,linkStatus,receiveModeLabels} from '../../核心/OS/Program/official/link/product/office/web/station-status.mjs';
import {queueStatus} from './link-queue.mjs';
import {buildStatus} from '../../核心/OS/Program/official/link/product/office/web/build-status.mjs';

function versionSummary(profile){
 const product=new URL('../../Aieyra OS.exe.build.json',import.meta.url);
 const local=process.env.LOCALAPPDATA;
 if(!local||path.relative(path.join(local,'AieyraOS-PublicSource/CoreData'),profile))return;
 const read=file=>{try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return null;}};
 const snapshot=read(path.join(profile,'../AIDEBUG/desktop-network.json'));
 const launch=snapshot?.launch?.online;
 const disk=read(product)?.build?.build_id;
 const online=launch?launch.build?.build_id:snapshot?.lastLinkLaunch?.build;
 return {disk,online,observedAt:launch?.observedAt||snapshot?.lastLinkLaunch?.at,
  snapshot:snapshot?.buildId,passed:snapshot?.passed,failed:snapshot?.failed,pending:snapshot?.pending};
}
export function projectSummary(canvas,board,now=Date.now()){
 const states={},channels={},members=new Set(),working=new Set(),covered=new Set();
 for(const s of canvas.seats){
  if(!s.actor_id||s.project!=='os'||s.membership_state!=='active'||members.has(s.actor_id))continue;
  members.add(s.actor_id);
  const channel=stationChannel(s);
  const {state}=linkStatus({...s,presence:channelPresence(s,channel,now)},true,now,s.lifecycle);
  const communication=s.communication||s.link_test?.communication;
  // Work reports and successful sends alone do not prove inbound delivery.
  const mode=communication==='realtime'?'realtime':channel?.receive_mode||
   (communication==='on_demand'?'on_demand':'unspecified');
  states[state]=(states[state]||0)+1;
  channels[mode]=(channels[mode]||0)+1;
  if(state==='working')working.add(s.actor_id);
 }
 const tasks=(canvas.tasks||[]).filter(t=>t.project==='os'&&['doing','blocked'].includes(t.status));
 for(const task of tasks)covered.add(task.owner||task.assignee);
 if(board)for(const claim of board.claims)covered.add(claim.actor);
 return {members:members.size,states,channels,tasks:tasks.length,
  reservations:board?.claims.length??null,issues:board?.issues.length??null,
  unscoped:board?[...working].filter(a=>!covered.has(a)).length:null};
}

// Older offices have no board endpoint. Read only counts and the public
// reservation owner in the already verified local project, without ACKs.
function legacySummary(root){
 const file=path.join(root,'Link Shared/projects/os/station-board.sqlite3');
 if(!fs.existsSync(file)||path.relative(file,fs.realpathSync.native(file))||fs.statSync(file).nlink!==1)return null;
 const {DatabaseSync}=process.getBuiltinModule('node:sqlite');
 const db=new DatabaseSync(file,{readOnly:true});
 try{
  db.exec('PRAGMA busy_timeout=100; BEGIN');
  const open=db.prepare('SELECT actor FROM events e WHERE action=? AND NOT EXISTS (SELECT 1 FROM events WHERE ref=e.seq AND action=?)');
  return {claims:open.all('begin','finish'),issues:open.all('issue','resolve')};
 }finally{db.close();}
}

// AI-CHAIN: hub.engine -> link.sharing | 只读查询工位状态、写入范围和共享区问题统计 | link | link.sharing
export async function readLinkSummary(profile,{getHealth=office.health,queue=queueStatus,request=fetch}={}){
 const root=path.join(profile,'Programs/Link Office');
 const result={observedAt:new Date().toISOString(),office:'offline',board:'unavailable',versions:versionSummary(profile)};
 try{result.queue=queue();}catch{result.queue={state:'unavailable',jobs:[],recent:[]};}
 try{
  const live=await getHealth(root);
  if(!live)return result;
  const signal=AbortSignal.timeout(1800);
  const read=async route=>{
   const r=await request(live.origin+route,{redirect:'error',cache:'no-store',signal});
   if(!r.ok)throw Error('Link unavailable');
   return r.json();
  };
  const [canvas,guide]=await Promise.all([read('/api/local-stations?view=canvas'),read('/api/office/guide')]);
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
  return {...result,office:'online',...projectSummary(canvas,board)};
 }catch{return {...result,office:'unconfirmed',board:'unavailable'};}
}

export function linkFacts(data){
 const {queue,office,states={}}=data;
 const lines=[['构建与回放',buildStatus(queue).text]];
 const v=data.versions;
 if(v){
  const id=key=>key?.slice(0,10)||'待核对';
  const observed=v.observedAt?new Date(v.observedAt).toLocaleTimeString('zh-CN',{hour12:false}):'';
  lines.push(['磁盘构建',id(v.disk)],['在线实例',id(v.online)+(observed?' · '+observed:'')+
   (v.online&&v.disk&&v.online!==v.disk?' · 下次启动生效':'')]);
  lines.push(['实窗快照',v.snapshot?[id(v.snapshot),v.passed+' 通过',v.failed+' 失败',v.pending+' 待复验'].join(' · '):'待发布']);
 }
 for(const j of queue.jobs.filter(j=>j.started&&j.observation)){
  const detail=j.observation;
  lines.push([j.scene+' 范围',detail.build.slice(0,10)+' · '+detail.checks.length+' 项检查 · '+detail.scope.length+' 个入口文件']);
 }
 if(office!=='online')return [...lines,['Link 办公室',office==='offline'?'离线':'暂时无法确认']];
 const counts=[['working','工作'],['waiting','等待'],['deferred','待回报'],['lost','失联'],['offline','离线'],['idle','待命'],['error','异常'],['paused','暂停'],['sync','待同步']];
 lines.push(['OS 工位',[data.members+' 席',...counts.filter(([key])=>states[key]).map(([key,label])=>states[key]+' '+label)].join(' · ')]);
 const modes=Object.entries({realtime:'实时',on_demand:'按需',...receiveModeLabels}).filter(([key])=>data.channels?.[key]);
 if(modes.length)lines.push(['收取方式',modes.map(([key,label])=>data.channels[key]+' '+label).join(' · ')]);
 lines.push(['修改范围',data.tasks+' 份工单'+(data.reservations===null?' · 认领待核对':' · '+data.reservations+' 项认领')]);
 if(data.unscoped)lines.push(['需要核对',data.unscoped+' 个工作中的工位未登记范围']);
 lines.push(['工位问题',data.issues===null?'暂时无法核对':data.issues+' 个待处理']);
 return lines;
}
