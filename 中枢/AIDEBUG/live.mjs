import fs from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {profileDir} from './desktop-status.mjs';
import {samePath,sameBuild,validBuild,reloadReady,settledHandoff} from './launch-status.mjs';
import {inspectConfigHealth,inspectRuntimeLogs} from './runtime-health.mjs';
import registry from '../../核心/OS/Client/Desktop/host/modules/registry.cjs';
import storage from '../../核心/OS/Contracts/storage/profile.cjs';

export function summarizeLiveRuntimeHealth(logs,cfg){
 const findings=[];
 for(const c of (logs?.systemClusters||[]).slice(0,5)){
  const preBuild=Number.isFinite(c.priorCount)&&c.priorCount>0&&c.currentCount===0?' · 早于当前构建':'';
  findings.push({code:'runtime-system-error',level:'告警',label:`${c.headline}（未关闭 ${c.count} 条 / 未读 ${c.unread} 条${preBuild}）`,page:c.nodeId,id:0});
 }
 let priorHostErrors=0,currentHostErrors=0,cancelledHostErrors=0;
 for(const h of logs?.hostErrors||[]){
  const prior=Number.isFinite(h.priorCount)?h.priorCount:0;
  const current=Number.isFinite(h.currentCount)?h.currentCount:Math.max(0,(h.count||0)-prior);
  priorHostErrors+=prior;
  if(h.benignCancel)cancelledHostErrors+=current;
  else currentHostErrors+=current;
 }
 for(const h of (logs?.hostErrors||[]).filter(e=>!e.benignCancel&&(Number.isFinite(e.currentCount)?e.currentCount:e.count)>0).slice(0,3)){
  const count=Number.isFinite(h.currentCount)?h.currentCount:h.count;
  findings.push({code:'host-error',level:'告警',label:`宿主异常 ${h.phase}${h.detail?' · '+h.detail:''} (${count} 次)`,page:h.nodeId,id:0});
 }
 for(const issue of (cfg?.issues||[]).filter(i=>i.severity==='error').slice(0,3)){
  findings.push({code:'config-error',level:'告警',label:issue.detail,page:issue.nodeId,id:0});
 }
 return {
  findings,
  runtimeHealth:{
   activeSystemErrors:logs?.activeSystemErrors||0,
   unreadSystemErrors:logs?.unreadSystemErrors||0,
   recentFailureDumps:logs?.recentFailureDumps||0,
   hostErrorCount:logs?.hostErrorCount||0,
   currentHostErrors,
   cancelledHostErrors,
   priorHostErrors,
   configErrors:cfg?.stats?.errorIssues||0,
   configWarnings:cfg?.stats?.warningIssues||0,
  },
 };
}
// A local office and its cloud agenda can have different availability.
// Keep only known failure categories observed during identity lookup.
export function agendaFailure(growth,at){
 const c=growth?.connection;
 if(growth?.account!==true||growth.service!=='offline')return null;
 if(c?.reason==='cloud_unavailable'||c?.reason==='cloud_response_invalid')return {reason:c.reason,at};
 if(c?.reason!=='cloud_http'||!Number.isSafeInteger(c.http)||c.http<400||c.http>599)return null;
 return {http:c.http,at};
}
// Account availability and the latest publication are independent. The host's
// "confirmed" is a consent flag. Only a successful reply advances "published".
export function agendaObservation(growth,at){
 if(!Number.isSafeInteger(at)||at<=0||!growth)return null;
 const a=growth.agenda,phase=a?.phase;
 const recent=(value,age)=>Number.isSafeInteger(value)&&value>0&&value<=at&&at-value<age;
 // Local board reads can continue while signed out. Discard prior account
 // publications, HTTP failures and consent data at this boundary.
 if(growth.account===false&&growth.service==='signedOut'){
  const local=phase==='login'&&recent(a.attempt,20000)&&recent(a.lastRead,35000)&&a.lastRead>=a.attempt;
  return {at,stage:'signedOut',...(local?{lastRead:a.lastRead}:{})};
 }
 if(growth.account!==true)return null;
 if(typeof phase==='string'&&recent(a.attempt,20000)&&/^(login|binding|catalog|publishing)-(failed|offline)$/.test(phase)){
  const stage=phase.split('-')[0];
  if(Number.isSafeInteger(a.http)&&a.http>=400&&a.http<=599)return {stage,http:a.http,at:a.attempt};
  if(phase.endsWith('-offline'))return {stage,reason:'cloud_unavailable',at:a.attempt};
 }
 const outage=agendaFailure(growth,at);
 if(outage)return outage;
 if(growth.service!=='live')return null;
 const read=a?.http===0&&recent(a.attempt,20000)&&recent(a.lastRead,35000);
 // A current receipt may be the empty snapshot sent on withdrawal. Preserve
 // that timestamp, but let a fresh OS board establish whether work is blocked.
 const missing=read&&a.leaderConnected===false&&['current','local','leader_required'].includes(phase)
  ?{leaderConnected:false,lastRead:a.lastRead}:{};
 if(read&&a.lastRead>=a.attempt&&phase==='current'&&recent(a.published,80000)){
  return {at,stage:'current',published:a.published,lastRead:a.lastRead,...missing};
 }
 return {at,stage:'connected',...missing};
}
export async function liveSession(exe,osRoot,{operation,expected,lightweight=false,signal,includeAgenda=false}={}){
 const unavailable=(state,code,reason)=>({online:false,state,code,reason,source:'desktop-instance-registry',observedAt:new Date().toISOString()});
 let client;
 const close=()=>{client?.close();client=null;};
 try{
  signal?.throwIfAborted();
  const dir=profileDir(),marker=storage.readMarker(dir);
  if(marker?.state!=='ready')return unavailable('unknown','profile-pending','未发现就绪的研发资料');
  storage.bind(path.join(dir,marker.config));
  client=await registry.connect(dir,'os');
  if(!client)return unavailable('unknown','instance-offline','没有在线的研发实例');
  signal?.throwIfAborted();
  signal?.addEventListener('abort',close,{once:true});
  const identity=await client.request('identity');
  const base={online:true,state:'pass',source:'running-instance',pid:client.info.pid,version:identity.version,build:identity.build,
   identity,observedAt:new Date().toISOString(),findings:[],surfaces:[]};
  if(identity.hostPid!==client.info.pid||!samePath(identity.root,osRoot)||!validBuild(identity.build)){
   return {...base,state:'fail',code:'invalid-live-identity',reason:'在线实例的宿主、工程或构建身份无法核对'};
  }
  if(!samePath(identity.core?.path,exe)){
   return {...base,state:'fail',code:'live-executable-mismatch',reason:'在线实例由另一份 EXE 启动'};
  }
  if(expected&&(identity.hostPid!==expected.pid||identity.startedAt!==expected.identity?.startedAt||!sameBuild(identity.build,expected.build)))
   throw Error('检查期间实例已切换。');
  if(operation==='sense'){
   const report=await client.request('ui_sense',{},{timeout:3500});
   if(report?.schema!=='aieyra.hub.sense/1')throw Error('未提供实时态势');
   // The start time comes from the verified instance on this connection.
   // Never substitute the executable build time or the sampling callback.
   // For a bound daily sample, recheck on the same connection after reading the renderer.
   if(expected){
    const after=await client.request('identity');
    if(after.hostPid!==identity.hostPid||after.corePid!==identity.corePid||after.startedAt!==identity.startedAt||
       !sameBuild(after.build,identity.build)||!samePath(after.core?.path,exe)||!samePath(after.root,osRoot)||
       !settledHandoff(after.handoff)||after.handoff!==identity.handoff||after.handoff!==expected.identity.handoff||
       after.corePid!==expected.identity.corePid||!reloadReady(after.reload)||after.reload.sequence!==expected.identity.reload?.sequence)
     throw Error('采集期间实例或资源已切换');
   }
   const started=typeof identity.startedAt==='string'?Date.parse(identity.startedAt):NaN;
   return {online:true,observedAt:new Date().toISOString(),build:base.build,hostPid:base.pid,report,
    ...(started>0&&started<=Date.parse(base.observedAt)?{hostStartedAt:started}:{}),
    ...(includeAgenda?{agenda:agendaObservation(identity.growth,Date.parse(base.observedAt))}:{})};
  }
  if(operation){
   const report=operation==='sol-response'?await client.request('program_check',{module:'settings',operation},{timeout:75000}):await client.request('ui_walk',{action:operation},{timeout:35000});
   const after=await client.request('identity');
   if(after.hostPid!==identity.hostPid||after.startedAt!==identity.startedAt||!sameBuild(after.build,identity.build))throw Error('操作期间实例已切换。');
   return {...base,observedAt:new Date().toISOString(),report};
  }
  let surfaces;
  try{({surfaces}=await client.request('ui_observe'));}
  catch{return {...base,state:'blocked',code:'window-observation-failed',reason:'已核对在线身份，窗口状态暂不可读取'};}
  const findings=surfaces.flatMap(s=>[['crashed','阻断','渲染进程崩溃'],['unavailable','待核','现场未能读取'],['loading','观察','页面正在加载'],['shellPending','待核','桌面界面尚未挂载'],['overflow','待核','页面存在横向溢出']].filter(([k])=>s[k]&&(s.visible||k==='crashed')).map(([code,level,label])=>({code,level,label,page:s.page,id:s.id})));
  const state=findings.some(f=>f.code==='crashed')?'fail':surfaces.some(s=>s.visible&&!s.loading&&!s.unavailable&&!s.shellPending)?'pass':'unknown';
  // Continuous observation samples only the registered instance. Avoid rescanning historical logs per frame.
  if(lightweight)return {...base,state,findings,surfaces};
  const builtAt=Date.parse(identity.build?.built_at||'');
  const logs=inspectRuntimeLogs(dir,{builtAt});
  const cfg=inspectConfigHealth(dir);
  const {findings:logFindings,runtimeHealth}=summarizeLiveRuntimeHealth(logs,cfg);
  findings.push(...logFindings);
  return {...base,state,findings,surfaces,runtimeHealth};
 }catch(error){
  if(operation==='sense')return unavailable('blocked','sense-unavailable','当前实例未提供态势或未就绪');
  if(operation)throw error;
  return unavailable('blocked','instance-probe-failed','在线实例读取失败（'+(error.code||error.name)+'）');
 }finally{signal?.removeEventListener('abort',close);close();}
}
export async function screenShot(live,file){
 if(fs.existsSync(file))throw Error('截图路径已存在，不覆盖原文件。');
 const windows=[...new Set(live.surfaces.filter(s=>s.visible&&s.handle).map(s=>s.handle))];
 if(!windows.length)throw Error('当前实例没有可见窗口，未截图。');
 const helper=fileURLToPath(new URL('./screen.py',import.meta.url));
 try{
  const {stdout}=await promisify(execFile)('python',['-B','-X','utf8',helper,String(live.pid),windows.join(','),file],{windowsHide:true,timeout:12000,encoding:'utf8'});
  return {...JSON.parse(stdout),source:'foreground-screen',build:live.build.build_id,file};
 }catch(error){throw Error(error.stderr?.trim()||'实屏采集不可用，未改用后台画面。');}
}

// Keep paths, source names, configuration, DOM content and error text out of the watch stream.
const number=value=>Number.isSafeInteger(value)&&value>=0?value:0;
const choice=(value,allowed)=>allowed.includes(value)?value:'unknown';
const instant=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;
const kinds=['styles','services','renderer','office','office-service','office-host','host','core','mixed'];
const states=['applied','failed','waiting','reopen','restart','mixed'];
const linkStates=['ready','offline','waiting','reloading','closed','failed','paused','stale'];
function reloadSummary(value){
 if(value?.schema!=='aieyra.reload/1')return null;
 const {latest,link}=value;
 return {schema:value.schema,enabled:value.enabled===true,sequence:number(value.sequence),pending:number(value.pending),
  latest:latest?{kind:choice(latest.kind,kinds),generation:number(latest.generation),state:choice(latest.state,states),
   fileCount:Math.max(number(latest.fileCount),Array.isArray(latest.files)?latest.files.length:0),applied:number(latest.applied),failed:number(latest.failed),at:instant(latest.at)}:null,
  link:link?{state:choice(link.state,linkStates),
   ...(link.transport?{transport:choice(link.transport,linkStates),update:['waiting','reloading','failed'].includes(link.update)?link.update:null}:{}),
   visible:typeof link.visible==='boolean'?link.visible:null,
   revision:typeof link.revision==='string'&&/^(?:r|v)?[0-9a-f]{1,64}$/i.test(link.revision)?link.revision:null}:null};
}
function reloadLine(reload){
 if(!reload)return '';
 const {enabled,sequence,pending,latest,link}=reload;
 return '热重载 '+(enabled?'已启用':'已关闭')+' #'+sequence+' · 待处理 '+pending+
  (latest?' · '+latest.kind+' '+latest.state+' · '+latest.fileCount+' 个文件 · 应用 '+latest.applied+' · 失败 '+latest.failed:'')+
  (link?' · Link '+link.state+(link.update&&link.update!==link.state?' / '+link.update:'')+(link.visible===null?'':link.visible?' 可见':' 隐藏')+(link.revision?' @'+link.revision:''):'');
}
export const describeReload=value=>reloadLine(reloadSummary(value));

const surfaceStates=['crashed','unavailable','loading','shellPending','overflow'];
const knownViews=['home','settings','onboarding','panel','hub-view','conversation-view','group-view','growth-room-view','sessions-view',
 'workspace-module-view','code-module-view','studio-view','browser-view','plan-view','control-view','settings-view','link-view','link-module-view','operations-module-view'];
function watchSummary(live){
 const surfaces=(live.surfaces||[]).map(s=>({id:number(s.id),visible:s.visible===true,view:choice(s.view,knownViews),
  viewport:Array.isArray(s.viewport)?s.viewport.slice(0,2).map(number):null,dialogs:Array.isArray(s.dialogs)?s.dialogs.length:0,
  flags:surfaceStates.filter(k=>s[k]&&(s.visible||k==='crashed'))})).sort((a,b)=>a.id-b.id);
 return {online:live.online,state:live.state,code:live.code,pid:live.pid,startedAt:instant(live.identity?.startedAt),
  build:validBuild(live.build)?live.build.build_id:null,surfaces,reload:live.code==='invalid-live-identity'||live.code==='live-executable-mismatch'?null:reloadSummary(live.identity?.reload)};
}
function watchLine(row){
 const active=row.surfaces.filter(s=>s.visible||s.flags.length).map(s=>s.view+' #'+s.id+
  (s.viewport?' '+s.viewport.join('×'):'')+(s.dialogs?' 弹窗 '+s.dialogs:'')+(s.flags.length?' '+s.flags.join(','):''));
 return [row.observedAt,row.online?'PID '+row.pid+' '+row.state:'离线，等待重连',row.code,active.join(' / '),reloadLine(row.reload)].filter(Boolean).join(' · ');
}

// Each poll owns a short-lived connection. Never overlap requests or certify a running instance as a replay.
export async function watchLive(exe,osRoot,{interval=1000,count=Infinity,isJson=false,probe=liveSession,emit=console.log,events=process}={}){
 const controller=new AbortController(),{signal}=controller,stop=()=>controller.abort();
 let previous,last;
 events.once('SIGINT',stop);events.once('SIGTERM',stop);
 try{
  for(let sample=1;sample<=count&&!signal.aborted;sample++){
   const live=await probe(exe,osRoot,{lightweight:true,signal});
   if(signal.aborted)break;
   last=watchSummary(live);
   const key=JSON.stringify(last);
   if(key!==previous){
    const row={schema:'aieyra.live-watch/1',sample,observedAt:instant(live.observedAt)||new Date().toISOString(),...last};
    emit(isJson?JSON.stringify(row):watchLine(row));
    previous=key;
   }
   if(sample<count)await wait(interval,undefined,{signal});
  }
 }catch(error){if(!signal.aborted||error.name!=='AbortError')throw error;}
 finally{events.off('SIGINT',stop);events.off('SIGTERM',stop);}
 return signal.aborted?null:last;
}
