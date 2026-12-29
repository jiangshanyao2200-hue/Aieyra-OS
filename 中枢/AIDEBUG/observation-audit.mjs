// Pure projection. No raw log entries, work titles, identities, form content, tokens or prompt text.
import {sameBuild} from './launch-status.mjs';
import {agendaObservation} from './live.mjs';
import {leaderRequired} from './agent-handoff.mjs';
import {dailyApplies,dailySummary,safeDaily,noDaily} from './daily-evidence.mjs';
import {hostProblem} from './daily-probe.mjs';
import {ratingRequirements} from './node-quality.mjs';
const amount=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const distinct=list=>[...new Set(list)];
const ref=row=>{
 const file=row?.source?.file;
 return typeof file==='string'&&file.length<330&&!file.startsWith('/')&&!file.includes('..')&&!/[\\:\x00-\x1f]/.test(file)?
  {file,line:amount(row.source.line)}:null;
};
function tally(rows){
 const counts=Object.create(null);
 for(const {state} of rows)counts[state]=(counts[state]||0)+1;
 return counts;
}
const known=(value,options)=>options.includes(value)?value:'unknown';
const build=id=>typeof id==='string'&&/^[a-f0-9]{32}$/i.test(id)?id:null;
const evidence=value=>known(value,['pass','fail','blocked','unknown','expired','pending','partial','unverified','na','missing','skipped','unavailable']);
export function collectObservation({graph,quality,data,buildId,checkRows,live,link,daily:rawDaily,stable=true,now=Date.now()}){
 const disk=build(buildId),online=live?.online?build(live.build?.build_id):null;
 const built=Array.isArray(data.rows)&&['map.disk-build','map.core-build','map.runtime-build']
  .every(id=>data.rows.find(r=>r.id===id)?.status==='pass');
 const offline=live?.code&&live.code!=='instance-offline'?'unavailable':'offline';
 const reason=!stable?'unstable':!disk?'disk-unknown':!live?.online?offline:!online?'host-unknown':
  online!==disk||!sameBuild(live.build,data.build)?'host-mismatch':hostProblem(live)|| (data.resources?.state==='mismatch'?'workspace-mismatch':
  data.resources?.state!=='match'?'workspace-unknown':!built?'build-unverified':'matched');
 const matched=reason==='matched';
 const daily=matched?safeDaily(rawDaily,{now,buildId:disk,runtime:data.build.runtime_digest}):
  noDaily(['offline','unavailable','pending','unstable'].includes(reason)?reason:'mismatch');
 const ids=distinct([...Object.keys(graph.checks),...Object.keys(quality.evidence),...Object.keys(checkRows)]);
 const checks=ids.map(id=>{
  const item=graph.checks[id];
  const row=quality.evidence[id]??checkRows[id];
  return {id,scene:item?.scene??null,state:evidence(row?.state),source:ref(item)};
 });
 const edges=graph.edges.map(row=>({from:row.from,to:row.to,checks:row.checks??[],source:ref(row)}));
 const nodes=Object.values(graph.nodes).map(row=>{
  const q=quality.nodes[row.id];
  const tests=distinct([...(row.checks??[]),...Object.keys(q?.evidence||{})]);
  return {id:row.id,label:row.label,module:q?.module??null,source:ref(row),checks:tests,daily:daily.operations.filter(op=>dailyApplies(row.id,op))
    .map(({node,kind,result,at})=>({node,kind,result,at})),state:evidence(q?.state),
   credibility:known(q?.credibility,['verified','partial','failed','unmeasured']),
   scenes:amount(q?.scenes),confidence:amount(q?.confidence),
   measured:amount(q?.measured),missing:amount(q?.missing),failed:amount(q?.failedChecks),
   critical:q?.critical===true,attention:q?.alert===true};
 });
 const verified=n=>n.state==='pass'&&n.credibility==='verified'&&n.missing===0&&n.failed===0&&!n.attention&&!n.critical&&
  n.scenes>=ratingRequirements.scenes&&n.confidence>=ratingRequirements.coverage;
 const verifiedNodes=nodes.filter(verified).length;
 const modules=quality.modules.map(({id,label})=>{
  const rows=nodes.filter(n=>n.module===id);
  return {id,label,nodes:rows.length,dailyObservedNodes:rows.filter(n=>n.daily.length).length,states:tally(rows),needsEvidence:rows.length-rows.filter(verified).length};
 });
 const runtime=live?.runtimeHealth,growth=live?.identity?.growth,feed=growth?.agenda;
 const p=link?.perception;
 const published=amount(feed?.published);
 const waiting=live?.online===true&&!['invalid-live-identity','live-executable-mismatch'].includes(live.code)&&
  leaderRequired(agendaObservation(growth,now),link,now);
 return {schema:'aieyra.observation/1',observedAt:new Date(now).toISOString(),
  daily,version:{disk,online,matched,reason,stable,workspace:known(data.resources?.state,['match','mismatch'])},
  totals:{nodes:nodes.length,modules:modules.length,edges:edges.length,checks:checks.length,
   files:graph.reachable.length,imports:graph.imports.length,unresolved:graph.unresolved.length,problems:graph.problems.length,
   // An operation describes one control. No receipt here covers an entire node's contract.
   verifiedNodes,liveVerifiedNodes:matched?0:null,dailyObservedNodes:nodes.filter(n=>n.daily.length).length,
   dailyAlerts:daily.alerts??null,checkStates:tally(checks),nodeStates:tally(nodes)},
  runtime:{online:!!live?.online,errors:amount(runtime?.currentHostErrors),notices:amount(runtime?.activeSystemErrors),
   service:known(growth?.service,['live','offline','disabled','signedOut','connecting']),
   agenda:waiting?'leader_required':known(feed?.phase,['idle','office','board','login','local','binding','catalog','publishing','current','restricted']),
   latestPublication:published&&published<=now?new Date(published).toISOString():null},
  office:{online:amount(p?.online),working:amount(p?.active),scopes:amount(p?.inFlight?.scopes),
   tasks:amount(p?.inFlight?.tasks),awaitingAck:amount(p?.awaitingAck?.messages),lost:amount(p?.lost?.seats),
   delayedAck:amount(p?.awaitingAck?.delayed),over600Seats:amount(p?.awaitingAck?.over600Seats),
   degraded:amount(p?.inbound?.degraded),nativeUnconfirmed:amount(p?.inbound?.nativeUnconfirmed)},
  modules,nodes,edges,checks};
}
export function describeObservation(r){
 const {nodes,edges,checks,modules,checkStates,verifiedNodes}=r.totals;
 const reason={matched:'一致',pending:'等待交接或重载完成',unstable:'采集期间版本或源码发生变化',offline:'未连接到运行中的宿主',
  unavailable:'运行中的宿主采样暂不可用','build-unverified':'构建检查尚未全部通过',
  'disk-unknown':'磁盘构建未知','host-unknown':'运行中的宿主版本未知','host-mismatch':'运行中的宿主与磁盘版本不同',
  'workspace-mismatch':'工作区与磁盘版本不同','workspace-unknown':'工作区版本待核对'};
 return ['中枢观察  '+modules+' 个模块  '+nodes+' 个节点  '+edges+' 条连线  '+checks+' 项检查',
  '工作区、磁盘和宿主  '+(reason[r.version.reason]??'待核对'),
  '具备工程评级条件  '+verifiedNodes+'/'+nodes+' 个节点',
  dailySummary(r.daily)+'  ·  涉及 '+r.totals.dailyObservedNodes+' 个节点，单项操作不代表整条流程通过',
  '检查记录  '+Object.entries(checkStates).map(([k,v])=>k+' '+v).join('  '),
  '共创服务  '+r.runtime.service+'  议程同步  '+(r.runtime.agenda==='leader_required'?
   '公开议程暂留本机，请当前 OS 项目领导在原会话核对绑定与公开确认':r.runtime.agenda),
  'Link 收件  实时降级 '+(r.office.degraded??'—')+' 席  原窗口接收未确认 '+(r.office.nativeUnconfirmed??'—')+
   ' 席  待签收 '+(r.office.awaitingAck??'—')+' 条  采样延迟 60 至 600 秒 '+(r.office.delayedAck??'—')+
   ' 条  最早未读超过 600 秒 '+(r.office.over600Seats??'—')+' 席',
  'Link 工位  在线 '+(r.office.online??'—')+'  工作中 '+(r.office.working??'—')+'  在办范围 '+(r.office.scopes??'—')].join('\n');
}
