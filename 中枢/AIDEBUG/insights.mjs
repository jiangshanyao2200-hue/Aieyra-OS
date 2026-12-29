import {deliveryView} from './order-telemetry.mjs';
import {chipNames,shortMetric,readings,measurementSnapshot,outcomeGuide,outcomeTitles,outcomeText} from './situation.mjs';
import {outcomeAge} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {assessQuality,staticOnly} from './node-quality.mjs';
import {domains,levels,kinds,planNextWork} from './cultivation-policy.mjs';
import {createHealthMonitor} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {operationFlow} from '../../核心/OS/Client/Desktop/ui/operation-evidence.mjs';

const grade=n=>n.failedNodes||n.failedChecks||n.state==='fail'?'有失败':
 n.score==null?'未测':n.credibility==='partial'?(n.total!=null?'待补证据':'局部 '+n.score):n.grade+'  '+n.score;
const learningText=r=>r.accepted<8?'学习 '+r.accepted+'/8':r.median==null?'基线待核对':'基线 '+fmt(r.median);
const status={pass:'通过',fail:'失败',unknown:'待测',blocked:'受阻',expired:'过期',na:'不适用',steady:'正常',recovered:'已恢复',learning:'学习中',watch:'观察',alert:'异常',rising:'上升',stale:'已过期',insufficient:'缺测',paused:'已暂停',active:'已确认',pending:'待复核',revoked:'已撤销',held:'已隔离',accepted:'已验收',reverted:'已回退',rejected:'已拒绝',metered:'系统实报',estimated:'估算',claimed:'外部自报'};
const shapeOf={alert:'▲',fail:'▲',watch:'◆',rising:'◆',blocked:'◆',recovered:'↺',steady:'●',pass:'●',learning:'◌',stale:'◷',insufficient:'○',paused:'○',unknown:'○'};
const severityRank={alert:6,fail:6,watch:5,rising:4,recovered:3,learning:2,steady:1,stale:0,insufficient:0,paused:0};
const FRESH_MS=900000;
const PROTOCOL_LABELS=Object.freeze({responses:'GPT Responses',google_generate:'Gemini',chat_completions:'Chat Completions',anthropic_messages:'Anthropic'});
const ALLOWED_TELEMETRY_FIELDS=new Set(['originator','user-agent','x-codex-*','client_metadata','additionalProperties','system','tools','history','tool_output','store']);
const NODE_ALIASES=Object.freeze({'code.entry':'code.canvas','workspace.entry':'workspace.canvas','browser.entry':'browser.surface','link.entry':'link.canvas','hub.entry':'hub.map','operations.entry':'operations.canvas','runtime.shell':'ui.entry'});
const MODEL_TELEMETRY_NODES=new Set(['api.models','api.providers','api.records','core.provider','core.codec','core.protocol','core.sanitizer','core.usage','topbar.usage','hub.agent-bridge','desktop.records']);
const HOST_TELEMETRY_NODES=new Set(['hub.desktop-host','desktop.shell','core.storage','hub.sensing']);
const MAX_FUTURE_SKEW_MS=60000;
const HOST_ANOMALY_CODE_LABELS=Object.freeze({
 disk_critical:'磁盘告急',disk_low:'磁盘偏低',disk_high:'磁盘偏高',disk_unavailable:'磁盘不可测',
 network_offline:'外网离线',loopback_unavailable:'本机回环不可用',network_unavailable:'网络不可测',
 memory_critical:'内存告急',memory_high:'内存偏高',
 cpu_high:'CPU 偏高',process_rss_high:'进程内存偏高',process_count_high:'进程数偏高'
});
const HOST_ANOMALY_CATEGORY_LABELS=Object.freeze({
 storage:'存储异常',network:'网络异常',resource:'资源异常'
});
const fmt=n=>n==null?'—':Number(n).toLocaleString('zh-CN');
const date=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):'—';
const shortTime=t=>t?new Date(t).toLocaleTimeString('zh-CN',{hour12:false}):'—';
const toneForStatus=st=>st==='alert'||st==='fail'?'bad':st==='watch'||st==='rising'||st==='blocked'?'watch':st==='recovered'?'recovered':st==='steady'||st==='pass'?'good':st==='stale'||st==='expired'?'stale':'quiet';
const ageLabel=ms=>{
 if(ms<60000)return Math.max(1,Math.round(ms/1000))+' 秒前';
 if(ms<3600000)return Math.round(ms/60000)+' 分钟前';
 if(ms<86400000)return Math.round(ms/3600000)+' 小时前';
 return Math.round(ms/86400000)+' 天前';
};
export function formatFreshness(observedAt,now=Date.now(),{stale=false,paused=false,loading=false,invalid=false,basis='none'}={}){
 if(invalid)return '记录不可读';
 if(paused)return '观察已暂停';
 if(loading)return '读取中';
 if(!Number.isSafeInteger(observedAt)||observedAt<=0)return basis==='check'?'无检查时间':'暂无有效采样';
 const age=now-observedAt;
 if(age<0)return '时间异常（已忽略）';
 const stamp=shortTime(observedAt)+'（'+ageLabel(age)+'）';
 return stale||age>=FRESH_MS?'已过期 · '+stamp:stamp;
}

const CORE_SYSTEMS=[
 {id:'sensing',name:'感知与免疫',desc:'实时采样、本地基线与异常告警',
  nodes:['hub.sensing','runtime.immune','hub.runtime-health','hub.live','hub.audit','hub.replays','hub.coverage','hub.local','development.situation']},
 {id:'models',name:'模型与请求',desc:'连接、解码、思考流与请求计量',
  nodes:['api.models','api.providers','api.records','settings.model-editor','desktop.records','core.codec','core.provider','core.protocol','core.sanitizer','core.usage','topbar.usage','lib.model-tip','lib.thought','hub.agent-bridge']},
 {id:'programs',name:'程序交互',desc:'首页、画布、运营、浏览器与设置窗口',
  nodes:['os.home','os.desktop','workspace.canvas','workspace.entry','workspace.artist','workspace.receipt','workspace.original','operations.canvas','operations.entry','browser.surface','browser.entry','settings.main','settings.look','settings.profile','hub.map','hub.entry','contacts.session','contacts.groups','contacts.drawer','contacts.editor','eyra.pages','eyra.chat-column','eyra.send','eyra.history','eyra.search','eyra.selection']},
 {id:'tasks',name:'任务与 Link',desc:'工位协同、通道签收、矩阵与栽培',
  nodes:['link.canvas','link.entry','link.channel','link.adapter','link.sharing','link.presence','link.lino','link.feed','link.retirement','os.matrix','os.tasks','matrix.computer','matrix.library','hub.cultivation','hub.ecosystem','executor.entry']},
 {id:'storage',name:'存储与资源',desc:'配置、资料定位、服务器、堆内存与长任务',
  nodes:['core.storage','core.config','core.desktop','core.launch','core.history','core.compact','core.rpc','core.image-service','os.servers','os.matrix-library'],metrics:['heap','busy']}
];

function systemIdForNode(nodeId,moduleId,explicitMap){
 if(explicitMap.has(nodeId))return explicitMap.get(nodeId);
 if(nodeId==='runtime.immune'||nodeId==='dev.aidebug')return 'sensing';
 if(nodeId==='runtime.settings')return 'models';
 if(nodeId==='runtime.core')return 'storage';
 if(nodeId.startsWith('link.')||nodeId.startsWith('matrix.')||nodeId.startsWith('executor.')||moduleId==='link'||moduleId==='executor')return 'tasks';
 if(nodeId.startsWith('api.')||moduleId==='api')return 'models';
 if(nodeId.startsWith('core.')||moduleId==='core')return 'storage';
 if(nodeId.startsWith('hub.')||moduleId==='hub-dev'||moduleId==='development')return 'sensing';
 return 'programs';
}

function parseTimestamp(value){
 if(Number.isSafeInteger(value)&&value>0)return value;
 if(typeof value==='string'&&value.trim()){
  const ms=Date.parse(value);
  if(Number.isFinite(ms)&&ms>0)return ms;
 }
 return null;
}

function safeTelemetryView(telemetry,now){
 if(!telemetry||typeof telemetry!=='object'||telemetry.schema!=='aieyra.hub.runtime-telemetry/1')return null;
 const latest=telemetry.latest;
 const at=parseTimestamp(latest?.at);
 const protoKey=typeof latest?.protocol==='string'&&Object.hasOwn(PROTOCOL_LABELS,latest.protocol)?latest.protocol:null;
 if(at===null||!protoKey)return null;
 if(at>now)return {invalidTime:true,at:null};
 const protoLabel=PROTOCOL_LABELS[protoKey];
 const group=telemetry.byProtocol?.[protoKey];
 const turns=count(group?.turns)??1;
 const passed=Math.min(turns,count(group?.passed)??(latest.passed===true?1:0));
 const failed=Math.min(turns,count(group?.failed)??(latest.failed===true?1:0));
 const retries=Array.isArray(telemetry.retries)?telemetry.retries.slice(0,64).filter(r=>r&&Number.isSafeInteger(r.status)&&r.status>=400&&r.status<600):[];
 const cachePercent=Number.isFinite(telemetry.cachePercent)&&telemetry.cachePercent>=0&&telemetry.cachePercent<=100?telemetry.cachePercent:null;
 const httpStatus=count(latest.status)??0;
 const fields=Array.isArray(latest.fields)?latest.fields.filter(f=>typeof f==='string'&&ALLOWED_TELEMETRY_FIELDS.has(f)).slice(0,6):[];
 const stale=now-at>=FRESH_MS;
 const state=telemetry.state==='fail'||latest.failed===true?'fail':telemetry.state==='pass'||latest.passed===true?'pass':'unknown';
 const priorIssues=Math.max(failed,retries.length);
 const recovered=!stale&&state==='pass'&&priorIssues>0;
 const nodeIds=Array.isArray(telemetry.nodeIds)?telemetry.nodeIds.filter(id=>typeof id==='string').slice(0,32):[];
 const parts=[protoLabel+' '+passed+'/'+turns+' 通过'];
 if(cachePercent!==null)parts.push((latest.estimated?'估算缓存 ':'缓存 ')+cachePercent+'%');
 if(state==='fail'){
  if(httpStatus>=400)parts.push((latest.streamError?'流内错误 ':'HTTP ')+httpStatus);
  if(fields.length)parts.push(fields.slice(0,3).join('/'));
 }else if(recovered){
  parts.push('前期 '+priorIssues+' 次异常/重试后恢复');
 }
 return {at,stale,state,recovered,priorIssues,protoLabel,turns,passed,failed,retries:retries.length,cachePercent,httpStatus,fields,nodeIds,summary:parts.join(' · ')};
}

function safeRequestTelemetryView(requestTelemetry,now){
 if(!requestTelemetry||typeof requestTelemetry!=='object'||requestTelemetry.schema!=='aieyra.hub.core-request-telemetry/1')return null;
 if(requestTelemetry.freshness==='empty')return {empty:true};
 if(requestTelemetry.freshness==='unavailable')return {invalidTime:true,at:null};
 const at=parseTimestamp(requestTelemetry.latestAt??requestTelemetry.observedAt);
 if(at===null||at>now+MAX_FUTURE_SKEW_MS)return {invalidTime:true,at:null};
 const stale=requestTelemetry.freshness==='stale';
 const state=['pass','watch','fail','unknown'].includes(requestTelemetry.state)?requestTelemetry.state:'unknown';
 const total=count(requestTelemetry.sampleCount)??count(requestTelemetry.totalRequests)??0;
 const failed=count(requestTelemetry.outcomes?.failed)??0;
 const streamErr=count(requestTelemetry.outcomes?.stream_error)??0;
 const cancelled=count(requestTelemetry.outcomes?.cancelled)??0;
 const retried=count(requestTelemetry.retries?.attempts)??count(requestTelemetry.retries?.total)??count(requestTelemetry.outcomes?.retried)??0;
 const partialOutputs=count(requestTelemetry.errors?.partialOutputs)??0;
 const rep=count(requestTelemetry.usage?.reportedCount)??0;
 const est=count(requestTelemetry.usage?.estimatedCount)??0;
 const unk=count(requestTelemetry.usage?.unknownCount)??0;
 const ttft=count(requestTelemetry.ttft?.firstEventMs?.p50)??count(requestTelemetry.ttft?.firstByteMs?.p50);
 const recovered=!stale&&requestTelemetry.recovery?.recovered===true;
 const nodeIds=Array.isArray(requestTelemetry.nodeIds)?requestTelemetry.nodeIds.filter(id=>typeof id==='string').slice(0,32):[...MODEL_TELEMETRY_NODES];
 const parts=[];
 if(total>0)parts.push(total+' 次请求');
 const faults=[];
 if(failed>0)faults.push('失败 '+failed);
 if(streamErr>0)faults.push('断流 '+streamErr);
 if(cancelled>0)faults.push('取消 '+cancelled);
 if(retried>0)faults.push('重传 '+retried);
 if(faults.length)parts.push(faults.join(' / '));
 if(partialOutputs>0)parts.push('部分输出 '+partialOutputs);
 if(ttft!==null)parts.push('首字 P50 '+ttft+'ms');
 if(est>0||unk>0)parts.push([rep?'实报 '+rep:'',est?'估算 '+est:'',unk?'未知 '+unk:''].filter(Boolean).join(' / '));
 if(recovered)parts.push('失败后已恢复');
 return {at,stale,state,recovered,total,failed,streamErr,cancelled,retried,partialOutputs,nodeIds,summary:parts.join(' · ')||(state==='unknown'?'本机模型请求结果未知':'本机模型请求正常')};
}

function safeHostTelemetryView(hostTelemetry,now){
 if(!hostTelemetry||typeof hostTelemetry!=='object'||hostTelemetry.schema!=='aieyra.hub.host-resource-telemetry/1')return null;
 if(hostTelemetry.freshness==='empty')return {empty:true};
 if(hostTelemetry.freshness==='unavailable')return {invalidTime:true,at:null};
 const at=parseTimestamp(hostTelemetry.sampledAt??hostTelemetry.observedAt);
 if(at===null||at>now+MAX_FUTURE_SKEW_MS)return {invalidTime:true,at:null};
 const stale=hostTelemetry.freshness==='stale';
 const state=['pass','watch','fail','unknown'].includes(hostTelemetry.state)?hostTelemetry.state:'unknown';
 const diskPct=Number.isFinite(hostTelemetry.storage?.diskUsedPercent)?Math.round(hostTelemetry.storage.diskUsedPercent):null;
 const memPct=Number.isFinite(hostTelemetry.resources?.memoryUsedPercent)?Math.round(hostTelemetry.resources.memoryUsedPercent):null;
 const cpuPct=Number.isFinite(hostTelemetry.resources?.cpuPercent)?Math.round(hostTelemetry.resources.cpuPercent):null;
 const netState=hostTelemetry.network?.state;
 const anomalyLabels=[];
 if(Array.isArray(hostTelemetry.anomalies)){
  for(const item of hostTelemetry.anomalies.slice(0,6)){
   const label=HOST_ANOMALY_CODE_LABELS[item?.code]||HOST_ANOMALY_CATEGORY_LABELS[item?.category];
   if(label&&!anomalyLabels.includes(label))anomalyLabels.push(label);
  }
 }
 const nodeIds=Array.isArray(hostTelemetry.nodeIds)?hostTelemetry.nodeIds.filter(id=>typeof id==='string').slice(0,32):[...HOST_TELEMETRY_NODES];
 const parts=[];
 if(diskPct!==null)parts.push('磁盘 '+diskPct+'%');
 if(memPct!==null)parts.push('内存 '+memPct+'%');
 if(cpuPct!==null)parts.push('CPU '+cpuPct+'%');
 if(netState==='watch'||netState==='fail')parts.push('网络异常');
 else if(netState==='pass')parts.push('网络在线');
 if(anomalyLabels.length)parts.push(anomalyLabels.slice(0,3).join(' / '));
 return {at,stale,state,nodeIds,summary:parts.join(' · ')||(state==='unknown'?'宿主资源状态未知':'宿主资源正常')};
}

function safeLedgerView(ledger,now){
 if(!ledger||typeof ledger!=='object')return null;
 const total=count(ledger.total);
 if(total===null)return null;
 const unread=count(ledger.unread)??0;
 let lastAt=null;
 const clusters=Array.isArray(ledger.clusters)?ledger.clusters.slice(0,64):[];
 for(const c of clusters){
  const t=parseTimestamp(c?.lastAt);
  if(t!==null&&t<=now&&(lastAt===null||t>lastAt))lastAt=t;
 }
 const byNode={};
 if(ledger.byNode&&typeof ledger.byNode==='object'){
  let n=0;
  for(const [k,v] of Object.entries(ledger.byNode)){
   if(++n>64)break;
   const c=count(v);
   if(c!==null&&c>0)byNode[k]=c;
  }
 }
 return {total,unread,lastAt,byNode};
}

function safeLinkView(activity,now){
 if(!activity||typeof activity!=='object')return null;
 const link=activity.link&&typeof activity.link==='object'?activity.link:null;
 const service=activity.service&&typeof activity.service==='object'?activity.service:null;
 const tasks=activity.tasks&&typeof activity.tasks==='object'?activity.tasks:null;
 const running=typeof activity.running==='boolean'?activity.running:null;
 const seats=Array.isArray(link?.seats)?link.seats.slice(0,128):[];
 const linkAt=parseTimestamp(link?.observedAt)??parseTimestamp(activity.linkObservedAt);
 const taskAt=parseTimestamp(activity.taskSampledAt);
 const validLinkAt=linkAt!==null&&linkAt<=now?linkAt:null;
 const validTaskAt=taskAt!==null&&taskAt<=now?taskAt:null;
 const observedAt=validLinkAt!==null&&validTaskAt!==null?Math.max(validLinkAt,validTaskAt):(validLinkAt??validTaskAt);
 const linkStale=activity.stale===true||(linkAt!==null&&(linkAt>now||now-linkAt>=FRESH_MS));
 const taskStale=activity.stale===true||(taskAt!==null&&(taskAt>now||now-taskAt>=FRESH_MS));
 const working=seats.filter(s=>s?.state==='working').length;
 const waiting=seats.filter(s=>s?.state==='waiting').length;
 const lost=seats.filter(s=>s?.state==='lost'||s?.state==='expired'||s?.state==='revoked').length;
 const errors=seats.filter(s=>s?.state==='error').length;
 const idle=seats.filter(s=>s?.state==='idle').length;
 const p=link?.perception&&typeof link.perception==='object'?link.perception:null;
 const blockedTasks=count(p?.blocking?.tasks)??0;
 const expiredWithWork=count(p?.blocking?.expiredWithWork)??0;
 const staleAck=count(p?.blocking?.staleAck)??0;
 const issues=count(p?.blocking?.issues)??0;
 const busyTasks=count(tasks?.running)??0;
 const queuedTasks=count(tasks?.queued)??0;
 const cancellingTasks=count(tasks?.cancelling)??0;
 const office=link?.office==='online'||link?.office==='offline'||link?.office==='unconfirmed'?link.office:null;
 const hasLink=!!(office||seats.length||service?.state);
 const hasTasks=!!(tasks||running!==null);
 return {
  loading:activity.loading===true,stale:activity.stale===true,
  hasLink,hasTasks,office,serviceState:service?.state||null,
  seats,working,waiting,lost,errors,idle,
  blockedTasks,expiredWithWork,staleAck,issues,
  busyTasks,queuedTasks,cancellingTasks,running,
  linkAt:validLinkAt,taskAt:validTaskAt,observedAt,
  linkStale,taskStale
 };
}

function buildAnomalyMap(senseState,now){
 const map=new Map();
 if(!senseState||senseState.enabled!==true||senseState.invalid||!Array.isArray(senseState.rows))return map;
 for(const r of senseState.rows.slice(0,96)){
  if(!r||typeof r.node!=='string'||typeof r.kind!=='string')continue;
  const la=r.latestAnomaly;
  if(Number.isSafeInteger(la)&&la>0&&la<=now){
   const key=r.node+'/'+r.kind;
   const prev=map.get(key);
   if(prev===undefined||la>prev)map.set(key,la);
  }
 }
 return map;
}

function rowRecovered(r,now,anomalyMap){
 const la=Number.isSafeInteger(r?.latestAnomaly)?r.latestAnomaly:anomalyMap?.get(r?.node+'/'+r?.kind);
 return r?.status==='steady'&&Number.isSafeInteger(la)&&la>0&&
  Number.isSafeInteger(r.at)&&r.at>la&&now-la<FRESH_MS?la:null;
}

function outcomeRecovered(r,now){
 return r?.status==='ok'&&Number.isSafeInteger(r.failedAt)&&r.failedAt>0&&
  Number.isSafeInteger(r.at)&&r.at>r.failedAt&&now-r.at<FRESH_MS;
}

function maxValidAt(...values){
 let best=null;
 for(const v of values){
  if(Number.isSafeInteger(v)&&v>0&&(best===null||v>best))best=v;
 }
 return best;
}

// Build real-data-only global system status model for central core click.
// Never fabricates health, heartbeats, timestamps, or events when fresh samples are absent.
export function buildCoreStatusModel({quality,senseState,activity=null,telemetry=null,requestTelemetry=null,hostTelemetry=null,checkedAt=null,now=Date.now()}={}){
 return statusModel(quality,senseState,measurementSnapshot(senseState,now),now,{activity,telemetry,requestTelemetry,hostTelemetry,checkedAt});
}
function statusModel(quality,senseState,observations,now,extras={}){
 const {activity=null,telemetry=null,requestTelemetry=null,hostTelemetry=null,checkedAt=null}=extras||{};
 const {history,current:rows,summary:liveSummary,trends}=observations;
 const trendMap=new Map(trends.map(t=>[t.node+'/'+t.kind,t]));
 const allNodes=quality?.nodes||{};
 const evidenceMap=quality?.evidence||{};
 const explicitNodeToSys=new Map();
 for(const sys of CORE_SYSTEMS)for(const id of sys.nodes)explicitNodeToSys.set(id,sys.id);

 const sysNodeIds=new Map(CORE_SYSTEMS.map(s=>[s.id,[]]));
 const assigned=new Set();
 for(const sys of CORE_SYSTEMS){
  for(const id of sys.nodes){
   if(allNodes[id]&&!assigned.has(id)){sysNodeIds.get(sys.id).push(id);assigned.add(id);}
  }
 }
 for(const n of Object.values(allNodes)){
  if(assigned.has(n.id))continue;
  const sid=systemIdForNode(n.id,n.module||'',explicitNodeToSys);
  sysNodeIds.get(sid).push(n.id);assigned.add(n.id);
 }

 const nodeToSys=new Map();
 for(const [sid,ids] of sysNodeIds)for(const id of ids)nodeToSys.set(id,sid);
 const owner=r=>CORE_SYSTEMS.find(sys=>sys.metrics?.includes(r.kind))?.id||
  nodeToSys.get(r.node)||systemIdForNode(r.node,'',explicitNodeToSys);
 const latestBySeries=new Map(rows.map(r=>[r.node+'/'+r.kind,r]));
 const telView=safeTelemetryView(telemetry,now);
 const reqView=safeRequestTelemetryView(requestTelemetry,now);
 const hostView=safeHostTelemetryView(hostTelemetry,now);
 const ledgerView=safeLedgerView(activity?.ledger,now);
 const linkView=safeLinkView(activity,now);
 const anomalyMap=buildAnomalyMap(senseState,now);
 const parsedCheckedAt=parseTimestamp(checkedAt);
 const validCheckedAt=parsedCheckedAt!==null&&parsedCheckedAt<=now?parsedCheckedAt:null;

 const latestForNode=new Map();
 for(const r of rows){
  if(r.status==='stale'||owner(r)!==nodeToSys.get(r.node))continue;
  const old=latestForNode.get(r.node);
  if(!old||severityRank[r.status]>severityRank[old.status])latestForNode.set(r.node,r);
 }
 const latestOutcomeForNode=new Map();
 for(const r of liveSummary.outcomes){
  if(owner(r)!==nodeToSys.get(r.node))continue;
  const old=latestOutcomeForNode.get(r.node);
  const rank=x=>x.status==='alert'?4:outcomeRecovered(x,now)?3:x.status==='ok'?2:x.status==='unknown'?1:0;
  if(!old||rank(r)>rank(old)||(rank(r)===rank(old)&&r.at>old.at))latestOutcomeForNode.set(r.node,r);
 }

 const layers=CORE_SYSTEMS.map(sys=>{
  const memberIds=sysNodeIds.get(sys.id)||[];
  const memberNodes=memberIds.map(id=>allNodes[id]).filter(Boolean);
  // A long task has one resource owner. Its source remains visible in
  // the event, without counting the same sample as two failing systems.
  const sysRows=rows.filter(r=>owner(r)===sys.id);
  const freshRows=sysRows.filter(r=>!['stale','paused'].includes(r.status)&&Number.isSafeInteger(r.at)&&r.at<=now&&now-r.at<FRESH_MS);
  const staleRows=sysRows.filter(r=>r.status==='stale'||(Number.isSafeInteger(r.at)&&now-r.at>=FRESH_MS));
  const sysOutcomes=liveSummary.outcomes.filter(r=>owner(r)===sys.id);
  const freshOutcomes=sysOutcomes.filter(r=>r.status!=='stale'&&Number.isSafeInteger(r.at)&&r.at<=now&&now-r.at<FRESH_MS);
  const staleOutcomes=sysOutcomes.filter(r=>r.status==='stale'||(Number.isSafeInteger(r.at)&&now-r.at>=FRESH_MS));
  const staleCount=staleRows.length+staleOutcomes.length;
  const failedNodes=memberNodes.filter(n=>n.state==='fail'||n.critical);
  const scoredNodes=memberNodes.filter(n=>n.score!=null);
  const avgConf=memberNodes.length?Math.round(memberNodes.reduce((s,n)=>s+(n.confidence||0),0)/memberNodes.length):0;
  const fullyVerified=memberNodes.length>0&&scoredNodes.length===memberNodes.length&&memberNodes.every(n=>n.credibility==='verified');

  const recoveredOutcome=freshOutcomes.find(r=>outcomeRecovered(r,now));
  const recoveredRow=freshRows.find(r=>rowRecovered(r,now,anomalyMap)!==null);
  const recoveredRowAt=recoveredRow?rowRecovered(recoveredRow,now,anomalyMap):null;
  const alertOutcome=freshOutcomes.find(r=>r.status==='alert');
  const okOutcome=freshOutcomes.find(r=>r.status==='ok');
  const worstLive=[...freshRows].sort((a,b)=>(severityRank[b.status]||0)-(severityRank[a.status]||0)||b.at-a.at)[0];
  const latestFreshAt=maxValidAt(...freshRows.map(r=>r.at),...freshOutcomes.map(r=>r.at));
  const latestStaleAt=maxValidAt(...staleRows.map(r=>r.at),...staleOutcomes.map(r=>r.at));
  const latestFailCheckAt=maxValidAt(...failedNodes.map(n=>parseTimestamp((n.evidence??evidenceMap)[n.next]?.at)));

  let layerStatus='insufficient';
  let source='无可用采样源';
  let observedAt=null;
  let basis='none';
  let metric='缺测（暂无有效采样）';
  let recoveredFrom=null;
  let staleDetail=null;

  if(senseState?.invalid){
   layerStatus=failedNodes.length||sys.id==='sensing'?'alert':'insufficient';
   source='运行期感知基线';
   metric=sys.id==='sensing'?'本地感知记录损坏或不可读':failedNodes.length?'失败 '+failedNodes.length+' / '+memberNodes.length+' 节点':'感知记录不可读';
  }else if(failedNodes.length||freshRows.some(r=>r.status==='alert')||alertOutcome){
   layerStatus='alert';
   if(alertOutcome){
    source='界面操作核对';observedAt=alertOutcome.at;basis='live';
    metric=(chipNames[alertOutcome.node]||alertOutcome.node)+' · '+outcomeText(alertOutcome);
   }else if(worstLive&&worstLive.status==='alert'){
    source=sys.id==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
    const label=shortMetric[worstLive.kind]||worstLive.label||worstLive.kind;
    metric=label+' '+fmt(worstLive.last)+' '+worstLive.unit+' · 异常';
   }else{
    source='本版检查记录';observedAt=latestFailCheckAt??validCheckedAt;basis='check';
    metric='失败 '+failedNodes.length+' / '+memberNodes.length+' 节点';
   }
  }else if(sys.id==='models'&&telView&&!telView.invalidTime&&!telView.stale&&telView.state==='fail'){
   layerStatus='alert';source='模型协议遥测';observedAt=telView.at;basis='live';
   metric=telView.summary;
  }else if(sys.id==='models'&&reqView&&!reqView.invalidTime&&!reqView.empty&&!reqView.stale&&reqView.state==='fail'){
   layerStatus='alert';source='本机模型请求账本';observedAt=reqView.at;basis='live';
   metric=reqView.summary;
  }else if(sys.id==='storage'&&hostView&&!hostView.invalidTime&&!hostView.empty&&!hostView.stale&&hostView.state==='fail'){
   layerStatus='alert';source='桌面宿主资源采样';observedAt=hostView.at;basis='live';
   metric=hostView.summary;
  }else if(sys.id==='tasks'&&linkView&&!linkView.loading&&!linkView.linkStale&&(linkView.serviceState==='fail'||linkView.office==='offline'||linkView.errors>0||linkView.lost>0||linkView.expiredWithWork>0)){
   layerStatus='alert';source='Link 办公室实采';observedAt=linkView.linkAt??linkView.observedAt;basis='live';
   const badParts=[
    linkView.serviceState==='fail'||linkView.office==='offline'?'办公室离线':'',
    linkView.errors?linkView.errors+' 席异常':'',
    linkView.lost?linkView.lost+' 席失联/过期':'',
    linkView.expiredWithWork?linkView.expiredWithWork+' 席持活任务失联':''
   ].filter(Boolean);
   metric=badParts.join(' · ')||'协作连接异常';
  }else if(freshRows.some(r=>r.status==='watch')){
   layerStatus='watch';source=sys.id==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
   const label=shortMetric[worstLive.kind]||worstLive.label||worstLive.kind;
   metric=label+' '+fmt(worstLive.last)+' '+worstLive.unit+' · '+learningText(worstLive);
  }else if(sys.id==='models'&&reqView&&!reqView.invalidTime&&!reqView.empty&&!reqView.stale&&reqView.state==='watch'&&!reqView.recovered){
   layerStatus='watch';source='本机模型请求账本';observedAt=reqView.at;basis='live';
   metric=reqView.summary;
  }else if(sys.id==='storage'&&hostView&&!hostView.invalidTime&&!hostView.empty&&!hostView.stale&&hostView.state==='watch'){
   layerStatus='watch';source='桌面宿主资源采样';observedAt=hostView.at;basis='live';
   metric=hostView.summary;
  }else if(sys.id==='tasks'&&linkView&&!linkView.loading&&!linkView.linkStale&&(linkView.waiting>0||linkView.blockedTasks>0||linkView.issues>0||linkView.staleAck>0)){
   layerStatus='watch';source='Link 办公室实采';observedAt=linkView.linkAt??linkView.observedAt;basis='live';
   const wParts=[
    linkView.waiting?linkView.waiting+' 席待确认':'',
    linkView.blockedTasks?linkView.blockedTasks+' 阻塞工单':'',
    linkView.staleAck?linkView.staleAck+' 条签收超时':'',
    linkView.issues?linkView.issues+' 项待处理问题':''
   ].filter(Boolean);
   metric=wParts.join(' · ');
  }else if(sys.id==='programs'&&activity?.orders&&(activity.orders.state==='记录待核验'||(activity.orders.state==='失败'&&Number.isSafeInteger(activity.orders.failedAt)&&now-activity.orders.failedAt<FRESH_MS))){
   layerStatus='watch';source='画布绘图回执';observedAt=parseTimestamp(activity.orders.failedAt);basis='live';
   metric=activity.orders.state==='失败'?'最近绘图未完成':'绘图回执待核对';
  }else if(freshRows.some(r=>trendMap.has(r.node+'/'+r.kind))){
   layerStatus='rising';source=sys.id==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
   const label=shortMetric[worstLive.kind]||worstLive.label||worstLive.kind;
   metric=label+' '+fmt(worstLive.last)+' '+worstLive.unit+' · 持续上升';
  }else if(senseState?.enabled===false&&sys.id!=='models'&&sys.id!=='tasks'&&!(sys.id==='storage'&&hostView&&!hostView.invalidTime&&!hostView.empty&&!hostView.stale)){
   layerStatus='paused';
   source='运行期感知基线';
   metric='运行期采样已暂停';
  }else if(sys.id==='models'&&telView&&!telView.invalidTime&&telView.recovered){
   layerStatus='recovered';source='模型协议遥测';observedAt=telView.at;basis='live';
   metric=telView.summary;
   recoveredFrom='前期 '+telView.priorIssues+' 次失败/重试后恢复';
  }else if(sys.id==='models'&&reqView&&!reqView.invalidTime&&!reqView.empty&&reqView.recovered){
   layerStatus='recovered';source='本机模型请求账本';observedAt=reqView.at;basis='live';
   metric=reqView.summary;
   recoveredFrom='前期请求异常后已恢复';
  }else if(recoveredOutcome){
   layerStatus='recovered';source='界面操作核对';observedAt=recoveredOutcome.at;basis='live';
   const prevFail=outcomeText({...recoveredOutcome,result:recoveredOutcome.failed});
   recoveredFrom='较 '+ageLabel(Math.max(0,now-recoveredOutcome.failedAt))+'「'+prevFail+'」已恢复';
   metric=(chipNames[recoveredOutcome.node]||recoveredOutcome.node)+' · '+outcomeText(recoveredOutcome)+'（已恢复）';
  }else if(recoveredRow){
   layerStatus='recovered';source=sys.id==='storage'?'运行期资源采样':'运行期基线采样';observedAt=recoveredRow.at;basis='live';
   const label=shortMetric[recoveredRow.kind]||recoveredRow.label||recoveredRow.kind;
   recoveredFrom='较 '+ageLabel(Math.max(0,now-recoveredRowAt))+'异常波动已回稳';
   metric=label+' '+fmt(recoveredRow.last)+' '+recoveredRow.unit+' · 已回稳';
  }else if(sys.id==='models'&&telView&&!telView.invalidTime&&!telView.stale&&telView.state==='pass'){
   layerStatus='steady';source='模型协议遥测';observedAt=telView.at;basis='live';
   metric=telView.summary;
  }else if(sys.id==='models'&&reqView&&!reqView.invalidTime&&!reqView.empty&&!reqView.stale&&reqView.state==='pass'){
   layerStatus='steady';source='本机模型请求账本';observedAt=reqView.at;basis='live';
   metric=reqView.summary;
  }else if(sys.id==='storage'&&hostView&&!hostView.invalidTime&&!hostView.empty&&!hostView.stale&&hostView.state==='pass'){
   layerStatus='steady';source='桌面宿主资源采样';observedAt=hostView.at;basis='live';
   metric=hostView.summary;
  }else if(sys.id==='tasks'&&linkView&&!linkView.loading&&((!linkView.linkStale&&(linkView.office==='online'||linkView.serviceState==='pass'))||(!linkView.taskStale&&linkView.hasTasks))){
   layerStatus='steady';
   source=linkView.hasLink&&linkView.hasTasks?'Link 办公室与任务快照':linkView.hasLink?'Link 办公室实采':'任务活动快照';
   observedAt=linkView.observedAt;basis='live';
   const parts=[];
   if(linkView.office==='online'||linkView.serviceState==='pass'){
    parts.push(linkView.seats.length?('在线 · '+linkView.working+'/'+linkView.seats.length+' 席工作中'):'办公室在线');
   }
   if(linkView.busyTasks||linkView.queuedTasks||linkView.cancellingTasks){
    parts.push([linkView.busyTasks&&linkView.busyTasks+' 进行',linkView.queuedTasks&&linkView.queuedTasks+' 排队',linkView.cancellingTasks&&linkView.cancellingTasks+' 取消中'].filter(Boolean).join(' · '));
   }else if(linkView.running===true)parts.push('任务执行中');
   else if(linkView.running===false)parts.push('任务空闲');
   metric=parts.join(' · ')||'协作运行正常';
  }else if(freshRows.some(r=>r.status==='steady')){
   layerStatus='steady';source=sys.id==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
   const label=shortMetric[worstLive.kind]||worstLive.label||worstLive.kind;
   metric=label+' '+fmt(worstLive.last)+' '+worstLive.unit+' · '+learningText(worstLive);
  }else if(okOutcome){
   layerStatus='steady';source='界面操作核对';observedAt=okOutcome.at;basis='live';
   metric=(chipNames[okOutcome.node]||okOutcome.node)+' · '+outcomeText(okOutcome);
  }else if(sys.id==='sensing'&&activity&&(liveSummary.series>0||liveSummary.outcomes.some(r=>r.status!=='stale'))){
   const globalFreshAt=maxValidAt(...rows.filter(r=>r.status!=='stale'&&r.at<=now&&now-r.at<FRESH_MS).map(r=>r.at),...liveSummary.outcomes.filter(r=>r.status!=='stale'&&r.at<=now).map(r=>r.at));
   layerStatus=liveSummary.trained||liveSummary.outcomes.some(r=>r.status==='ok')?'steady':'learning';
   source='运行期基线采样';observedAt=globalFreshAt;basis='live';
   metric='活跃序列 '+liveSummary.series+' 条'+(ledgerView?.total?' · 留存提醒 '+ledgerView.total+' 条':'');
  }else if(freshRows.some(r=>r.status==='learning')||(sys.id==='models'&&telView&&!telView.invalidTime&&!telView.stale&&telView.state==='unknown')||(sys.id==='models'&&reqView&&!reqView.invalidTime&&!reqView.empty&&!reqView.stale&&reqView.state==='unknown')||(sys.id==='storage'&&hostView&&!hostView.invalidTime&&!hostView.empty&&!hostView.stale&&hostView.state==='unknown')){
   layerStatus='learning';
   if(worstLive){
    source=sys.id==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
    const label=shortMetric[worstLive.kind]||worstLive.label||worstLive.kind;
    metric=label+' '+fmt(worstLive.last)+' '+worstLive.unit+' · '+learningText(worstLive);
   }else if(sys.id==='models'&&telView&&!telView.invalidTime&&!telView.stale&&telView.state==='unknown'){
    source='模型协议遥测';observedAt=telView.at;basis='live';metric=telView.summary;
   }else if(sys.id==='models'&&reqView&&!reqView.invalidTime&&!reqView.empty&&!reqView.stale){
    source='本机模型请求账本';observedAt=reqView.at;basis='live';metric=reqView.summary;
   }else{
    source='桌面宿主资源采样';observedAt=hostView.at;basis='live';metric=hostView.summary;
   }
  }else if(staleCount>0||(sys.id==='models'&&telView&&!telView.invalidTime&&telView.stale)||(sys.id==='models'&&reqView&&!reqView.invalidTime&&!reqView.empty&&reqView.stale)||(sys.id==='storage'&&hostView&&!hostView.invalidTime&&!hostView.empty&&hostView.stale)||(sys.id==='tasks'&&linkView&&(linkView.linkStale||linkView.taskStale)&&(linkView.hasLink||linkView.hasTasks))||(sys.id==='sensing'&&activity&&(liveSummary.stale>0||liveSummary.outcomes.some(r=>r.status==='stale')))){
   layerStatus='stale';
   if(sys.id==='models'&&telView?.stale){
    source='模型协议遥测';observedAt=telView.at;basis='live';
    metric='模型遥测已过期 · '+telView.summary;
   }else if(sys.id==='models'&&reqView?.stale){
    source='本机模型请求账本';observedAt=reqView.at;basis='live';
    metric='本机模型请求遥测已过期 · '+reqView.summary;
   }else if(sys.id==='storage'&&hostView?.stale){
    source='桌面宿主资源采样';observedAt=hostView.at;basis='live';
    metric='宿主资源采样已过期 · '+hostView.summary;
   }else if(sys.id==='tasks'&&linkView&&(linkView.linkStale||linkView.taskStale)){
    source='Link 办公室与任务快照';observedAt=linkView.observedAt;basis='live';
    metric='协作与任务采样已过期';
   }else{
    const globalStaleAt=maxValidAt(latestStaleAt,...rows.filter(r=>r.status==='stale'||now-r.at>=FRESH_MS).map(r=>r.at),...liveSummary.outcomes.filter(r=>r.status==='stale').map(r=>r.at));
    source=sys.id==='storage'?'运行期资源采样':'运行期基线采样';observedAt=latestStaleAt??globalStaleAt;basis='live';
    metric='样本已过期（'+(staleCount||liveSummary.stale||1)+' 项超过 15 分钟）';
   }
  }else if(senseState?.enabled===false){
   layerStatus='paused';source='运行期感知基线';metric='运行期采样已暂停';
  }else if(fullyVerified){
   layerStatus='steady';source='本版登记检查';observedAt=validCheckedAt;basis='check';
   metric='已评级 '+scoredNodes.length+'/'+memberNodes.length+' · 覆盖 '+avgConf+'%';
  }else if(scoredNodes.length){
   layerStatus='insufficient';source='本版局部检查';observedAt=validCheckedAt;basis='check';
   metric='已评级 '+scoredNodes.length+'/'+memberNodes.length+' · 覆盖 '+avgConf+'%（局部）';
  }else if(sys.id==='sensing'&&ledgerView){
   layerStatus='insufficient';source='免疫留存账本';observedAt=ledgerView.lastAt;basis='none';
   metric=ledgerView.total?'暂无近期活采样 · 留存 '+ledgerView.total+' 条历史提醒':'暂无近期活采样 · 账本无留存提醒';
  }else{
   layerStatus='insufficient';
   source=({sensing:'运行期基线采样',models:'模型协议遥测',programs:'界面操作核对',tasks:'Link 办公室与任务快照',storage:'运行期资源采样'})[sys.id]+'（暂无采样）';
   metric='缺测（暂无有效采样）';
  }

  if(staleCount>0&&layerStatus!=='stale'&&layerStatus!=='paused'){
   staleDetail='另有 '+staleCount+' 项样本已过期';
  }

  const branchRank={alert:6,watch:5,rising:4,recovered:3,learning:2,insufficient:1,stale:1,steady:0,paused:0};
  const branches=memberNodes.map(n=>{
   const live=latestForNode.get(n.id);
   const out=latestOutcomeForNode.get(n.id);
   const st=n.critical||n.state==='fail'?'alert':
    out?.status==='alert'?'alert':
    out&&outcomeRecovered(out,now)?'recovered':
    live&&rowRecovered(live,now,anomalyMap)!==null?'recovered':
    live?.status||(out?.status==='ok'?'steady':out?.status==='stale'?'stale':n.credibility==='verified'?'steady':'insufficient');
   return {
    id:n.id,label:n.label||n.id,module:n.module||'',status:st,statusLabel:st==='steady'&&!live&&out?.status!=='ok'?'检查通过':status[st]||st,shape:shapeOf[st]||'○',
    score:n.score,confidence:n.confidence||0,lowConfidence:!!n.lowConfidence,
    measured:n.measured||0,checks:n.checks||0,evidenceLabel:n.evidenceLabel||'缺少直测',
    gapReason:n.gapReason||null,next:n.next||'复查近期变化',
    metric:live?(shortMetric[live.kind]||live.kind)+' '+fmt(live.last)+' '+live.unit:(n.score==null?'缺测':grade(n)+' · '+n.confidence+'%')
   };
  }).sort((a,b)=>(branchRank[b.status]||0)-(branchRank[a.status]||0)||a.id.localeCompare(b.id));

  const freshness=formatFreshness(observedAt,now,{
   stale:layerStatus==='stale',paused:layerStatus==='paused',
   loading:sys.id==='tasks'&&!!linkView?.loading,invalid:!!senseState?.invalid,basis
  });

  return {
   id:sys.id,name:sys.name,desc:sys.desc,
   status:layerStatus,statusLabel:readoutStatus(layerStatus,basis),shape:shapeOf[layerStatus]||'○',
   tone:toneForStatus(layerStatus),
   metric,source,observedAt,freshness,basis,recoveredFrom,staleDetail,
   freshCount:freshRows.length+freshOutcomes.length,staleCount,nodeCount:memberNodes.length,
   measuredNodes:scoredNodes.length,avgConfidence:avgConf,
   branches
  };
 });

 // Chronological real event stream with duplicate merging. Never fabricates timestamps.
 const rawEvents=[];
 for(const r of liveSummary.outcomes){
  if(!r.failedAt)continue;
  const systemId=owner(r),place=chipNames[r.node],current=r.status==='alert';
  rawEvents.push({key:['outcome',r.node,r.kind].join('|'),systemId,nodeId:r.node,nodeLabel:place,
   what:place+' · '+outcomeText({...r,result:r.failed}),impact:outcomeGuide[r.kind],
   tone:current?'alert':'stale',at:r.failedAt,count:1,source:'outcome',current});
 }
 for(const r of history){
  if(!Number.isSafeInteger(r.at)||now-r.at>=900000||r.status==='stale'||r.status==='paused')continue;
  const sysId=owner(r);
  const sysObj=CORE_SYSTEMS.find(s=>s.id===sysId)||CORE_SYSTEMS[2];
  const place=chipNames[r.node]||allNodes[r.node]?.label||r.node;
  const mName=shortMetric[r.kind]||r.label||r.kind;
  const trend=trendMap.get(r.node+'/'+r.kind);
  const tone=r.status==='alert'?'alert':r.status==='watch'?'watch':trend?'rising':r.status==='learning'?'learning':'steady';
  const what=place+' '+mName+' '+fmt(r.last)+' '+r.unit+(trend?'（持续上升）':'');
  const impact=tone==='alert'?({input:'输入反馈可能变慢',frame:'拖动或缩放可能卡顿',busy:'界面可能短暂无响应',switch:'打开程序可能需要多等一会儿',heap:'内存占用偏高'})[r.kind]||'连续异常或超过保护线'
   :tone==='watch'?'已记录这次波动，正常基线保持不变'
   :tone==='rising'?'按当前增幅约 '+trend.points+' 次采样后触及阈值'
   :tone==='learning'?learningText(r)+'，尚不判定异常'
   :'运行平稳，处于当前基线范围内';
  rawEvents.push({
   key:[sysId,r.node,r.kind,tone].join('|'),
   systemId:sysId,systemName:sysObj.name,nodeId:r.node,nodeLabel:place,
   what,impact,tone,shape:shapeOf[tone]||'○',at:r.at,count:1,source:'sense',
   current:latestBySeries.get(r.node+'/'+r.kind)===r
  });
 }
 for(const n of Object.values(allNodes)){
  if(n.state!=='fail'&&!n.critical)continue;
  const sysId=nodeToSys.get(n.id)||'programs';
  const sysObj=CORE_SYSTEMS.find(s=>s.id===sysId)||CORE_SYSTEMS[2];
  const evAt=parseTimestamp((n.evidence??evidenceMap)[n.next]?.at);
  rawEvents.push({
   key:['fail',sysId,n.id,n.next||''].join('|'),
   systemId:sysId,systemName:sysObj.name,nodeId:n.id,nodeLabel:n.label||n.id,
   what:(n.label||n.id)+' 检查未通过（'+(n.next||'待查')+'）',
   impact:n.critical?'存在高风险失败，节点综合等级已受限':'存在未通过检查，需定位并复验',
   tone:'alert',shape:'▲',at:evAt,count:1,source:'check'
  });
 }
 rawEvents.sort((a,b)=>(b.at||0)-(a.at||0)||a.key.localeCompare(b.key));
 const merged=[],byKey=new Map();
 for(const ev of rawEvents){
  const prev=byKey.get(ev.key);
  if(prev){
   prev.count++;
   if((ev.at||0)>(prev.at||0)){prev.at=ev.at;prev.what=ev.what;prev.impact=ev.impact;}
   continue;
  }
  const copy={...ev};byKey.set(ev.key,copy);merged.push(copy);
 }

 const overallState=senseState?.invalid?'invalid'
  :layers.some(l=>l.status==='alert')?'alert'
  :layers.some(l=>l.status==='watch')?'watch'
  :layers.some(l=>l.status==='rising')?'rising'
  :senseState?.enabled===false?'paused'
  :liveSummary.series>0?(liveSummary.trained?'steady':'learning')
  :layers.some(l=>l.status==='recovered')?'recovered'
  :layers.some(l=>l.status==='steady')?'steady'
  :liveSummary.stale>0||layers.some(l=>l.status==='stale')?'stale':'insufficient';

 return {
  schema:'aieyra.core.status/1',
  at:now,
  enabled:senseState?.enabled!==false,
  invalid:!!senseState?.invalid,
  state:overallState,
  stateLabel:status[overallState]||overallState,
  shape:shapeOf[overallState]||'○',
  liveSummary,
  layers,
  events:merged.slice(0,40),
  priority:merged.find(e=>e.source==='outcome'&&e.current&&e.tone==='alert')||
    merged.find(e=>e.source==='check'&&e.tone==='alert')||
    ['alert','watch','rising'].map(tone=>merged.find(e=>e.tone===tone&&e.current)).find(Boolean)||null,
  totalEvents:merged.length
 };
}

// Pre-parsed shared snapshot context so single-node and multi-member center
// projections reuse one bounded scan with identical privacy allowlists.
function createReadoutContext({quality=null,checkRows=null,buildId=null,senseState=null,activity=null,telemetry=null,requestTelemetry=null,hostTelemetry=null,checkedAt=null,now=Date.now()}={}){
 const explicitMap=new Map();
 for(const sys of CORE_SYSTEMS)for(const id of sys.nodes)explicitMap.set(id,sys.id);
 const observations=senseState?measurementSnapshot(senseState,now,activity):{current:[],history:[],summary:{outcomes:[]},trends:[]};
 observations.operations=new Map();
 for(const row of observations.summary.operations||[]){
  const flow=operationFlow(row,now);
  if(flow&&!observations.operations.has(flow.nodeId))observations.operations.set(flow.nodeId,flow);
 }
 const anomalyMap=buildAnomalyMap(senseState,now);
 const trendMap=new Map(observations.trends.map(t=>[t.node+'/'+t.kind,t]));
 const telView=safeTelemetryView(telemetry,now);
 const reqView=safeRequestTelemetryView(requestTelemetry,now);
 const hostView=safeHostTelemetryView(hostTelemetry,now);
 const linkView=safeLinkView(activity,now);
 const ledgerView=safeLedgerView(activity?.ledger,now);
 const parsedCheckedAt=parseTimestamp(checkedAt);
 const validCheckedAt=parsedCheckedAt!==null&&parsedCheckedAt<=now?parsedCheckedAt:null;
 return {quality,checkRows,buildId,senseState,activity,now,explicitMap,observations,anomalyMap,trendMap,telView,reqView,hostView,linkView,ledgerView,validCheckedAt};
}

function projectNodeDirectReadout(node,ctx,{allowAlias=true}={}){
 const {quality,checkRows,buildId,senseState,activity,now,explicitMap,observations,anomalyMap,trendMap,telView,reqView,hostView,linkView,ledgerView,validCheckedAt}=ctx;
 const nodeId=typeof node==='string'?node:String(node?.id||'');
 const nodeLabel=(typeof node==='object'&&node?.label)?String(node.label):chipNames[nodeId]||nodeId;
 const targetId=allowAlias?(NODE_ALIASES[nodeId]||nodeId):nodeId;
 const sysId=systemIdForNode(nodeId,node?.module||'',explicitMap);
 const sysObj=CORE_SYSTEMS.find(s=>s.id===sysId)||CORE_SYSTEMS[2];

 const nodeRows=observations.current.filter(r=>r.node===targetId||r.node===nodeId);
 const freshRows=nodeRows.filter(r=>!['stale','paused'].includes(r.status)&&Number.isSafeInteger(r.at)&&r.at<=now&&now-r.at<FRESH_MS);
 const staleRows=nodeRows.filter(r=>r.status==='stale'||(Number.isSafeInteger(r.at)&&now-r.at>=FRESH_MS));
 const nodeOutcomes=observations.summary.outcomes.filter(r=>r.node===targetId||r.node===nodeId);
 const operation=observations.operations.get(nodeId);
 const freshOutcomes=nodeOutcomes.filter(r=>r.status!=='stale'&&Number.isSafeInteger(r.at)&&r.at<=now&&now-r.at<FRESH_MS);
 const staleOutcomes=nodeOutcomes.filter(r=>r.status==='stale'||(Number.isSafeInteger(r.at)&&now-r.at>=FRESH_MS));

 const ownsTelemetry=!!telView&&!telView.invalidTime&&(telView.nodeIds.includes(nodeId)||MODEL_TELEMETRY_NODES.has(nodeId));
 const ownsCoreRequests=!!reqView&&!reqView.invalidTime&&!reqView.empty&&reqView.nodeIds.includes(nodeId);
 const ownsHostResources=!!hostView&&!hostView.invalidTime&&!hostView.empty&&hostView.nodeIds.includes(nodeId);
 const ownsLink=nodeId.startsWith('link.')||nodeId==='os.tasks';
 const ownsOrders=nodeId.startsWith('workspace.')||nodeId==='core.image-service';
 const ownsLedger=nodeId==='runtime.immune'||nodeId==='topbar.notices';
 const seatMoments=programMoments(nodeId,activity);

 // O(1) per-node check evidence lookup (never scans the full map).
 const qNode=quality?.nodes?.[nodeId]||null;
 const ids=Array.isArray(node?.checkIds)?[...new Set(node.checkIds.slice(0,64))]:[];
 let checkFailed=0,checkPassed=0,checkExpired=0,checkBlocked=0,checkAt=null;
 let staticPass=0,windowPass=0,staticFail=0,windowFail=0,notApplicable=0;
 const boundIds=Object.keys(qNode?.evidence||{});
 const checks=boundIds.length?qNode.evidence:checkRows;
 const checkIds=boundIds.length?boundIds:ids;
 if(checks&&checkIds.length){
  for(const id of checkIds){
   const row=checks[id];
   if(!row||typeof row!=='object'||(row.id&&row.id!==id))continue;
   if([row.node,row.node_id,row.nodeId].some(owner=>owner&&owner!==nodeId))continue;
   if(buildId&&[qNode?.buildId,quality?.buildId,row.buildId,row.build_id].some(b=>b&&b!==buildId)){
    checkExpired++;continue;
   }
   if(row.state==='na'){notApplicable++;continue;}
   const t=parseTimestamp(row.finished??row.at);
   if(t!==null&&t<=now&&(checkAt===null||t>checkAt))checkAt=t;
   const structural=staticOnly({id,basis:row.basis,source:row.source});
   const realWindow=!structural&&(row.source==='isolated-window'||row.basis==='isolated-window');
   if(row.state==='fail'||row.state==='broken'){
    checkFailed++;
    if(structural)staticFail++;
    if(realWindow)windowFail++;
   }else if(row.state==='pass'){
    checkPassed++;
    if(structural)staticPass++;
    if(realWindow)windowPass++;
   }else if(row.state==='expired')checkExpired++;
   else if(row.state==='blocked')checkBlocked++;
  }
 }else if(qNode){
  // Old summaries do not identify which kind of check succeeded.
  if(buildId&&(qNode.buildId||quality.buildId)&&(qNode.buildId||quality.buildId)!==buildId)checkExpired++;
  else{
   checkFailed=count(qNode.failedChecks)??(qNode.state==='fail'||qNode.critical?1:0);
   checkPassed=Math.max(0,(count(qNode.measured)??0)-checkFailed);
   if(qNode.state==='expired')checkExpired=1;
   if(qNode.state==='blocked')checkBlocked=1;
  }
 }else if(node&&typeof node==='object'){
  if(node.state==='fail'||node.state==='broken'||(count(node.evidence?.failed)??0)>0)checkFailed=Math.max(1,count(node.evidence?.failed)??1);
  else if(node.state==='expired')checkExpired=1;
  else if(node.state==='blocked')checkBlocked=1;
  else if(node.state==='pass'&&(count(node.passed)??0)>0)checkPassed=count(node.passed);
 }
 const effectiveCheckAt=checkAt??validCheckedAt;

 const alertOutcome=freshOutcomes.find(r=>r.status==='alert');
 const recoveredOutcome=freshOutcomes.find(r=>outcomeRecovered(r,now));
 const okOutcome=freshOutcomes.find(r=>r.status==='ok');
 const unknownOutcome=freshOutcomes.find(r=>r.status==='unknown');
 const worstLive=[...freshRows].sort((a,b)=>(severityRank[b.status]||0)-(severityRank[a.status]||0)||b.at-a.at)[0];
 const recoveredRow=freshRows.find(r=>rowRecovered(r,now,anomalyMap)!==null);
 const recoveredRowAt=recoveredRow?rowRecovered(recoveredRow,now,anomalyMap):null;
 const badSeat=seatMoments.find(m=>m.tone==='bad');
 const watchSeat=seatMoments.find(m=>m.tone==='watch');
 const goodSeat=seatMoments.find(m=>m.tone==='good');
 const latestStaleAt=maxValidAt(...staleRows.map(r=>r.at),...staleOutcomes.map(r=>r.at));

 let st='insufficient',source='无可用采样源',observedAt=null,basis='none',summary='本节点暂无运行采样与本版检查证据',recoveredFrom=null,staleDetail=null,evidenceKey='none:'+nodeId;

 if(senseState?.invalid&&sysId==='sensing'){
  st='alert';source='运行期感知基线';summary='本地感知记录不可读';evidenceKey='sense:invalid';
 }else if(operation?.state==='failed'){
  st='alert';source='最近操作';observedAt=operation.at;basis='live';
  evidenceKey='operation:'+operation.scenario+'@'+operation.startedAt;
  summary=operation.summary;
 }else if(alertOutcome){
  st='alert';source='界面操作核对';observedAt=alertOutcome.at;basis='live';
  evidenceKey='outcome:'+alertOutcome.node+'/'+alertOutcome.kind+'@'+alertOutcome.at;
  summary=outcomeText(alertOutcome)+(checkFailed?' · 另有 '+checkFailed+' 项检查失败':'');
 }else if(worstLive&&worstLive.status==='alert'){
  st='alert';source=sysId==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
  evidenceKey='row:'+worstLive.node+'/'+worstLive.kind+'@'+worstLive.at;
  summary=(shortMetric[worstLive.kind]||worstLive.kind)+' '+fmt(worstLive.last)+' '+worstLive.unit+' 超出基线';
 }else if(ownsTelemetry&&!telView.stale&&telView.state==='fail'){
  st='alert';source='模型协议遥测';observedAt=telView.at;basis='live';summary=telView.summary;
  evidenceKey='telemetry:'+telView.protoLabel+'@'+telView.at;
 }else if(ownsCoreRequests&&!reqView.stale&&reqView.state==='fail'){
  st='alert';source='本机模型请求账本';observedAt=reqView.at;basis='live';summary=reqView.summary;
  evidenceKey='core-requests@'+reqView.at;
 }else if(ownsHostResources&&!hostView.stale&&hostView.state==='fail'){
  st='alert';source='桌面宿主资源采样';observedAt=hostView.at;basis='live';summary=hostView.summary;
  evidenceKey='host-resources@'+hostView.at;
 }else if(ownsLink&&linkView&&!linkView.loading&&!linkView.linkStale&&(linkView.serviceState==='fail'||linkView.office==='offline'||linkView.errors>0||linkView.lost>0||linkView.expiredWithWork>0)){
  st='alert';source='Link 办公室实采';observedAt=linkView.linkAt??linkView.observedAt;basis='live';
  evidenceKey='link:office@'+(observedAt??0);
  summary=[linkView.serviceState==='fail'||linkView.office==='offline'?'办公室离线':'',linkView.errors?linkView.errors+' 席异常':'',linkView.lost?linkView.lost+' 席失联':'',linkView.expiredWithWork?linkView.expiredWithWork+' 持活任务失联':''].filter(Boolean).join(' · ');
 }else if(badSeat&&!linkView?.linkStale){
  st='alert';source='Link 工位状态';observedAt=linkView?.linkAt??null;basis='live';
  evidenceKey='seat:'+badSeat.id+'@'+(observedAt??0);
  summary=badSeat.label+' · '+badSeat.value;
 }else if(checkFailed>0){
  st='alert';source=staticFail===checkFailed?'本版静态检查':windowFail===checkFailed?'本版隔离回放':'本版检查记录';
  observedAt=effectiveCheckAt;basis='check';
  evidenceKey='check:'+nodeId+':fail';
  summary=checkFailed+' 项检查未通过，需定位复验';
 }else if(worstLive&&worstLive.status==='watch'){
  st='watch';source=sysId==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
  evidenceKey='row:'+worstLive.node+'/'+worstLive.kind+'@'+worstLive.at;
  summary=(shortMetric[worstLive.kind]||worstLive.kind)+' '+fmt(worstLive.last)+' '+worstLive.unit+' 出现波动';
 }else if(ownsCoreRequests&&!reqView.stale&&reqView.state==='watch'&&!reqView.recovered){
  st='watch';source='本机模型请求账本';observedAt=reqView.at;basis='live';summary=reqView.summary;
  evidenceKey='core-requests@'+reqView.at;
 }else if(ownsHostResources&&!hostView.stale&&hostView.state==='watch'){
  st='watch';source='桌面宿主资源采样';observedAt=hostView.at;basis='live';summary=hostView.summary;
  evidenceKey='host-resources@'+hostView.at;
 }else if(ownsLink&&linkView&&!linkView.loading&&!linkView.linkStale&&(linkView.waiting>0||linkView.blockedTasks>0||linkView.staleAck>0||linkView.issues>0)){
  st='watch';source='Link 办公室实采';observedAt=linkView.linkAt??linkView.observedAt;basis='live';
  evidenceKey='link:office@'+(observedAt??0);
  summary=[linkView.waiting?linkView.waiting+' 席待确认':'',linkView.blockedTasks?linkView.blockedTasks+' 阻塞工单':'',linkView.staleAck?linkView.staleAck+' 签收超时':'',linkView.issues?linkView.issues+' 项待处理':''].filter(Boolean).join(' · ');
 }else if(watchSeat&&!linkView?.linkStale){
  st='watch';source='Link 工位状态';observedAt=linkView?.linkAt??null;basis='live';
  evidenceKey='seat:'+watchSeat.id+'@'+(observedAt??0);
  summary=watchSeat.label+' · '+watchSeat.value;
 }else if(ownsOrders&&activity?.orders&&(activity.orders.state==='记录待核验'||activity.orders.waiting>0||(activity.orders.state==='失败'&&Number.isSafeInteger(activity.orders.failedAt)&&now-activity.orders.failedAt<FRESH_MS))){
  st='watch';source='画布绘图回执';observedAt=parseTimestamp(activity.orders.failedAt);basis='live';
  evidenceKey='orders:'+(activity.orders.state||'')+'@'+(observedAt??0);
  summary=activity.orders.state==='失败'?'最近绘图未完成':activity.orders.waiting?activity.orders.waiting+' 项结果待核对':'记录待核对';
 }else if(checkBlocked>0){
  st='watch';source='本版检查记录';observedAt=effectiveCheckAt;basis='check';
  evidenceKey='check:'+nodeId+':blocked';
  summary='检查前置条件受阻，尚未完成核验';
 }else if(worstLive&&trendMap.has(worstLive.node+'/'+worstLive.kind)){
  st='rising';source=sysId==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
  evidenceKey='row:'+worstLive.node+'/'+worstLive.kind+'@'+worstLive.at;
  summary=(shortMetric[worstLive.kind]||worstLive.kind)+' '+fmt(worstLive.last)+' '+worstLive.unit+' 持续上升';
 }else if(operation){
  st=operation.state==='observed'?'steady':'insufficient';source='最近操作';observedAt=operation.at;basis='live';
  evidenceKey='operation:'+operation.scenario+'@'+operation.startedAt;
  summary=operation.summary;
 }else if(recoveredOutcome){
  st='recovered';source='界面操作核对';observedAt=recoveredOutcome.at;basis='live';
  evidenceKey='outcome:'+recoveredOutcome.node+'/'+recoveredOutcome.kind+'@'+recoveredOutcome.at;
  const prevFail=outcomeText({...recoveredOutcome,result:recoveredOutcome.failed});
  recoveredFrom='较 '+ageLabel(Math.max(0,now-recoveredOutcome.failedAt))+'「'+prevFail+'」已恢复';
  summary=outcomeText(recoveredOutcome)+'（'+recoveredFrom+'）';
 }else if(ownsTelemetry&&telView.recovered){
  st='recovered';source='模型协议遥测';observedAt=telView.at;basis='live';
  evidenceKey='telemetry:'+telView.protoLabel+'@'+telView.at;
  recoveredFrom='前期 '+telView.priorIssues+' 次异常/重试后恢复';
  summary=telView.summary;
 }else if(ownsCoreRequests&&reqView.recovered){
  st='recovered';source='本机模型请求账本';observedAt=reqView.at;basis='live';
  evidenceKey='core-requests@'+reqView.at;
  recoveredFrom='前期请求异常后已恢复';
  summary=reqView.summary;
 }else if(recoveredRow){
  st='recovered';source=sysId==='storage'?'运行期资源采样':'运行期基线采样';observedAt=recoveredRow.at;basis='live';
  evidenceKey='row:'+recoveredRow.node+'/'+recoveredRow.kind+'@'+recoveredRow.at;
  recoveredFrom='较 '+ageLabel(Math.max(0,now-recoveredRowAt))+'异常波动已回稳';
  summary=(shortMetric[recoveredRow.kind]||recoveredRow.kind)+' '+fmt(recoveredRow.last)+' '+recoveredRow.unit+'（'+recoveredFrom+'）';
 }else if(ownsTelemetry&&!telView.stale&&telView.state==='pass'){
  st='steady';source='模型协议遥测';observedAt=telView.at;basis='live';summary=telView.summary;
  evidenceKey='telemetry:'+telView.protoLabel+'@'+telView.at;
 }else if(ownsCoreRequests&&!reqView.stale&&reqView.state==='pass'){
  st='steady';source='本机模型请求账本';observedAt=reqView.at;basis='live';summary=reqView.summary;
  evidenceKey='core-requests@'+reqView.at;
 }else if(ownsHostResources&&!hostView.stale&&hostView.state==='pass'){
  st='steady';source='桌面宿主资源采样';observedAt=hostView.at;basis='live';summary=hostView.summary;
  evidenceKey='host-resources@'+hostView.at;
 }else if(ownsLink&&linkView&&!linkView.loading&&((!linkView.linkStale&&(linkView.office==='online'||linkView.serviceState==='pass'))||(!linkView.taskStale&&linkView.hasTasks))){
  st='steady';source=nodeId==='os.tasks'?'任务活动快照':'Link 办公室实采';observedAt=linkView.observedAt;basis='live';
  evidenceKey='link:'+(nodeId==='os.tasks'?'tasks':'office')+'@'+(observedAt??0);
  const parts=[];
  if(linkView.office==='online'||linkView.serviceState==='pass')parts.push(linkView.seats.length?('办公室在线 · '+linkView.working+'/'+linkView.seats.length+' 席工作中'):'办公室在线');
  if(linkView.busyTasks||linkView.queuedTasks)parts.push([linkView.busyTasks&&linkView.busyTasks+' 项进行',linkView.queuedTasks&&linkView.queuedTasks+' 项排队'].filter(Boolean).join(' · '));
  else if(linkView.running===false&&nodeId==='os.tasks')parts.push('当前空闲');
  summary=parts.join(' · ')||'运行正常';
 }else if(worstLive&&worstLive.status==='steady'){
  st='steady';source=sysId==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
  evidenceKey='row:'+worstLive.node+'/'+worstLive.kind+'@'+worstLive.at;
  summary=(shortMetric[worstLive.kind]||worstLive.kind)+' '+fmt(worstLive.last)+' '+worstLive.unit+' · '+learningText(worstLive);
 }else if(okOutcome){
  st='steady';source='界面操作核对';observedAt=okOutcome.at;basis='live';summary=outcomeText(okOutcome);
  evidenceKey='outcome:'+okOutcome.node+'/'+okOutcome.kind+'@'+okOutcome.at;
 }else if(goodSeat&&!linkView?.linkStale){
  st='steady';source='Link 工位状态';observedAt=linkView?.linkAt??null;basis='live';
  evidenceKey='seat:'+goodSeat.id+'@'+(observedAt??0);
  summary=goodSeat.label+' · '+goodSeat.value;
 }else if(ownsOrders&&activity?.orders&&(activity.orders.active>0||activity.orders.state==='已完成')){
  st='steady';source='画布绘图回执';basis='live';
  evidenceKey='orders:'+(activity.orders.state||'active');
  summary=activity.orders.active?activity.orders.active+' 项绘图中':(deliveryView(activity.orders)?.title||'最近绘图已完成');
 }else if(worstLive&&worstLive.status==='learning'){
  st='learning';source=sysId==='storage'?'运行期资源采样':'运行期基线采样';observedAt=worstLive.at;basis='live';
  evidenceKey='row:'+worstLive.node+'/'+worstLive.kind+'@'+worstLive.at;
  summary=(shortMetric[worstLive.kind]||worstLive.kind)+' '+fmt(worstLive.last)+' '+worstLive.unit+' · '+learningText(worstLive);
 }else if(unknownOutcome){
  st='learning';source='界面操作核对';observedAt=unknownOutcome.at;basis='live';
  evidenceKey='outcome:'+unknownOutcome.node+'/'+unknownOutcome.kind+'@'+unknownOutcome.at;
  summary=(outcomeTitles[unknownOutcome.kind]||'操作')+'结果待确认';
 }else if(ownsCoreRequests&&!reqView.stale&&reqView.state==='unknown'){
  st='learning';source='本机模型请求账本';observedAt=reqView.at;basis='live';summary=reqView.summary;
  evidenceKey='core-requests@'+reqView.at;
 }else if(ownsHostResources&&!hostView.stale&&hostView.state==='unknown'){
  st='learning';source='桌面宿主资源采样';observedAt=hostView.at;basis='live';summary=hostView.summary;
  evidenceKey='host-resources@'+hostView.at;
 }else if(staleOutcomes.length||staleRows.length||(ownsTelemetry&&telView.stale)||(ownsCoreRequests&&reqView.stale)||(ownsHostResources&&hostView.stale)||(ownsLink&&linkView&&(linkView.linkStale||linkView.taskStale)&&(linkView.hasLink||linkView.hasTasks))||checkExpired>0){
  st='stale';
  if(staleOutcomes.length){
   const r=staleOutcomes[0];
   source='界面操作核对';observedAt=r.at;basis='live';
   evidenceKey='outcome:'+r.node+'/'+r.kind+'@'+r.at;
   summary=(outcomeTitles[r.kind]||'操作核对')+'记录已过期（上次：'+outcomeText(r)+'）';
  }else if(staleRows.length){
   const r=staleRows[0];
   source=sysId==='storage'?'运行期资源采样':'运行期基线采样';observedAt=r.at;basis='live';
   evidenceKey='row:'+r.node+'/'+r.kind+'@'+r.at;
   summary=(shortMetric[r.kind]||r.kind)+'采样已过期（上次 '+fmt(r.last)+' '+r.unit+'）';
  }else if(ownsTelemetry&&telView.stale){
   source='模型协议遥测';observedAt=telView.at;basis='live';summary='最近模型遥测已过期 · '+telView.summary;
   evidenceKey='telemetry:'+telView.protoLabel+'@'+telView.at;
  }else if(ownsCoreRequests&&reqView.stale){
   source='本机模型请求账本';observedAt=reqView.at;basis='live';summary='本机模型请求遥测已过期 · '+reqView.summary;
   evidenceKey='core-requests@'+reqView.at;
  }else if(ownsHostResources&&hostView.stale){
   source='桌面宿主资源采样';observedAt=hostView.at;basis='live';summary='宿主资源采样已过期 · '+hostView.summary;
   evidenceKey='host-resources@'+hostView.at;
  }else if(ownsLink&&linkView&&(linkView.linkStale||linkView.taskStale)){
   source='Link 办公室实采';observedAt=linkView.observedAt;basis='live';summary='协作状态采样已过期';
   evidenceKey='link:office@'+(linkView.observedAt??0);
  }else{
   source='本版检查记录';observedAt=effectiveCheckAt;basis='check';summary='构建或源码已变更，旧检查记录已过期';
   evidenceKey='check:'+nodeId+':expired';
  }
 }else if(senseState?.enabled===false&&!checkPassed){
  st='paused';source='运行期感知基线';summary='运行期采样已暂停，未采集实时数据';
  evidenceKey='sense:paused';
 }else if(checkPassed>0){
  const total=Math.max(checkIds.length-notApplicable,count(qNode?.checks)??count(node?.total)??0,checkPassed);
  const allKnown=checkPassed===total&&windowPass>0&&staticPass+windowPass===checkPassed;
  // A node's checks may all come from one replay. Use the same grading
  // rules as the inspector, without scanning any other node's records.
  const rating=allKnown?((boundIds.length&&qNode)||assessQuality({nodes:[{id:nodeId,checkIds}]},
   checkIds.map(id=>({...checks[id],id})),{buildId:buildId||'',time:now}).nodes[nodeId]):null;
  const complete=rating?.credibility==='verified';
  st=complete?'steady':'insufficient';
  source=staticPass===checkPassed?'本版静态检查':windowPass===checkPassed?'本版隔离回放':'本版检查记录';
  observedAt=effectiveCheckAt;basis='check';
  evidenceKey='check:'+nodeId+(complete?':pass':':partial');
  const counts='隔离回放 '+windowPass+(staticPass?'，静态 '+staticPass:'');
  if(staticPass===checkPassed)summary='静态通过 '+staticPass+' 项，暂无隔离回放通过记录';
  else if(checkPassed>windowPass+staticPass)summary='来源待核对 · 已通过 '+checkPassed+' 项';
  else if(total>checkPassed)summary='待测 '+(total-checkPassed)+' 项 · '+counts;
  else if(!complete){
   const gap=rating?.design?.needsScenes?'缺独立场景':rating?.design?.needsAxes?'覆盖维度不足':'评级依据不足';
   summary=gap+' · '+counts;
  }else summary='已通过 · '+counts;
 }else if(ownsLedger&&ledgerView){
  st='insufficient';source='免疫留存账本';observedAt=ledgerView.lastAt;basis='none';
  evidenceKey='ledger:'+nodeId+'@'+(ledgerView.lastAt??0);
  const nodeCount=ledgerView.byNode[nodeId]??ledgerView.total;
  summary=nodeCount?'无近期实时采样 · 留存 '+nodeCount+' 条历史提醒':'无近期实时采样 · 账本无留存提醒';
 }

 const staleKeys=[];
 for(const r of staleOutcomes)staleKeys.push('outcome:'+r.node+'/'+r.kind+'@'+r.at);
 for(const r of staleRows)staleKeys.push('row:'+r.node+'/'+r.kind+'@'+r.at);
 if(st==='stale'&&!staleKeys.length)staleKeys.push(evidenceKey);

 if(st!=='stale'&&(staleOutcomes.length||staleRows.length)){
  const parts=[];
  if(staleOutcomes.length){
   const r=staleOutcomes[0];
   parts.push((outcomeTitles[r.kind]||'核对')+'记录已过期（'+ageLabel(Math.max(0,now-r.at))+'）');
  }
  if(staleRows.length){
   const r=staleRows[0];
   parts.push((shortMetric[r.kind]||r.kind)+'采样已过期（'+ageLabel(Math.max(0,now-r.at))+'）');
  }
  staleDetail=parts.join('；');
 }

 const freshness=formatFreshness(observedAt,now,{
  stale:st==='stale',paused:st==='paused',
  loading:ownsLink&&!!linkView?.loading,invalid:!!senseState?.invalid&&sysId==='sensing',basis
 });

 return {
  scope:'node',
  nodeId,nodeLabel,targetId,
  systemId:sysObj.id,systemName:sysObj.name,
  status:st,statusLabel:readoutStatus(st,basis),shape:shapeOf[st]||'○',tone:toneForStatus(st),
  summary,source,observedAt,freshness,basis,recoveredFrom,staleDetail,
  evidenceKey,staleKeys,
  staleCount:staleOutcomes.length+staleRows.length,
  latestStaleAt
 };
}

// A passed check describes this build. Reserve “正常” for runtime observations.
function readoutStatus(st,basis){
 if(basis==='check'&&st==='steady')return '检查通过';
 if(basis==='check'&&st==='insufficient')return '待补证';
 return status[st]||st;
}

// Single-node direct-readout projection for the Hub map inspector.
// Only attributes evidence that belongs to this exact node; never hides expired
// samples as missing and never reads private/untyped fields.
export function buildNodeDirectReadout(options={}){
 return projectNodeDirectReadout(options.node,createReadoutContext(options));
}

// Center / macro-domain direct-readout aggregation across ONLY that center's
// real member nodes. Filters non-runtime catalog entries BEFORE bounding,
// avoids entry->canvas alias double-counting, and deduplicates shared live
// sources by evidenceKey so one failure or recovery is never counted twice.
export function buildCenterDirectReadout({center,members=[],quality=null,checkRows=null,buildId=null,senseState=null,activity=null,telemetry=null,requestTelemetry=null,hostTelemetry=null,checkedAt=null,now=Date.now()}={}){
 const ctx=createReadoutContext({quality,checkRows,buildId,senseState,activity,telemetry,requestTelemetry,hostTelemetry,checkedAt,now});
 const centerId=typeof center==='string'?center:String(center?.id||'');
 const isMacro=!!(typeof center==='object'&&center?.isMacro);
 const centerLabel=(typeof center==='object'&&center?.label)?String(center.label):centerId;
 const scope=isMacro?'macro':'center';

 const seen=new Set();
 const realMembers=[];
 const rawList=Array.isArray(members)?members:[];
 const scanLimit=Math.min(rawList.length,4096);
 for(let i=0;i<scanLimit;i++){
  const m=rawList[i];
  if(!m||typeof m!=='object'||!m.id)continue;
  if(m.kind==='zone'||m.kind==='kb-doc'||m.kind==='lib-comp'||m.isMacro||m.bank)continue;
  if(seen.has(m.id))continue;
  seen.add(m.id);
  realMembers.push(m);
  if(realMembers.length>=512)break;
 }

 const projected=realMembers.map(m=>{
  const aliasTarget=NODE_ALIASES[m.id];
  const allowAlias=!(aliasTarget&&seen.has(aliasTarget));
  return projectNodeDirectReadout(m,ctx,{allowAlias});
 });

 const centerRank={alert:8,watch:7,rising:6,recovered:5,steady:4,learning:3,stale:2,paused:1,insufficient:0};
 const basisRank={live:2,check:1,none:0};
 const ranked=[...projected].sort((a,b)=>
  (centerRank[b.status]||0)-(centerRank[a.status]||0)||
  (basisRank[b.basis]||0)-(basisRank[a.basis]||0)||
  (b.observedAt||0)-(a.observedAt||0)||
  a.nodeId.localeCompare(b.nodeId)
 );

 const counts={total:projected.length,coveredNodes:0,partialChecks:0,alert:0,watch:0,rising:0,recovered:0,steady:0,learning:0,stale:0,paused:0,insufficient:0};
 const seenEvidence=new Set();
 let passedChecks=0;
 for(const p of ranked){
  if(p.status==='insufficient'){
   counts.insufficient++;
   if(p.basis==='check')counts.partialChecks++;
   continue;
  }
  counts.coveredNodes++;
  const dedupKey=p.status+'|'+p.evidenceKey;
  if(seenEvidence.has(dedupKey))continue;
  seenEvidence.add(dedupKey);
  if(p.status==='steady'&&p.basis==='check')passedChecks++;
  if(Object.hasOwn(counts,p.status))counts[p.status]++;
 }

 const lead=ranked[0]||null;
 const st=lead?lead.status:(senseState?.enabled===false?'paused':'insufficient');
 const observedAt=lead?.observedAt??null;
 const basis=lead?.basis??'none';
 const source=lead&&st!=='insufficient'
  ?(lead.nodeId===centerId?lead.source:lead.nodeLabel+' · '+lead.source)
  :(lead?.source&&lead.source!=='无可用采样源'?lead.source:'本中心暂无可用采样源');

 const tally=[
  counts.alert&&counts.alert+' 异常',
  counts.watch+counts.rising&&(counts.watch+counts.rising)+' 关注',
  counts.recovered&&counts.recovered+' 已恢复',
  counts.steady>passedChecks&&(counts.steady-passedChecks)+' 正常',
  passedChecks&&passedChecks+' 检查通过',
  counts.learning&&counts.learning+' 学习中',
  counts.stale&&counts.stale+' 已过期',
  counts.paused&&counts.paused+' 已暂停',
  counts.partialChecks&&counts.partialChecks+' 待补证',
  counts.insufficient>counts.partialChecks&&(counts.insufficient-counts.partialChecks)+' 缺测'
 ].filter(Boolean).join(' · ');

 let summary;
 if(!projected.length){
  summary='本中心暂无已登记运行节点';
 }else if(st==='insufficient'){
  summary='共 '+counts.total+' 节点（'+tally+'）｜'+(lead?.summary&&(lead.basis==='check'||lead.source==='免疫留存账本')?lead.summary:'本中心暂无运行采样与本版检查');
 }else{
  const leadPrefix=lead.nodeId===centerId?'':lead.nodeLabel+' · ';
  summary='共 '+counts.total+' 节点（'+tally+'）｜'+(st==='alert'?'主因：':'代表：')+leadPrefix+lead.summary;
 }

 const seenStaleKeys=new Set();
 const staleLabels=[];
 for(const p of ranked){
  if(!p.staleKeys?.length)continue;
  let added=false;
  for(const k of p.staleKeys){
   if(seenStaleKeys.has(k))continue;
   seenStaleKeys.add(k);added=true;
  }
  if(added)staleLabels.push(p.nodeLabel);
 }
 let staleDetail=null;
 if(st!=='stale'&&staleLabels.length){
  const names=staleLabels.slice(0,2).join('、');
  staleDetail='含 '+staleLabels.length+' 项过期记录（'+names+(staleLabels.length>2?' 等':'')+'）';
 }

 const freshness=formatFreshness(observedAt,now,{
  stale:st==='stale',paused:st==='paused',
  invalid:!!senseState?.invalid&&centerId==='runtime.immune',basis
 });

 return {
  scope,
  centerId,centerLabel,
  nodeId:centerId,
  systemId:lead?.systemId||systemIdForNode(centerId,'',ctx.explicitMap),
  systemName:centerLabel,
  status:st,statusLabel:readoutStatus(st,basis),shape:shapeOf[st]||'○',tone:toneForStatus(st),
  summary,source,observedAt,freshness,basis,
  recoveredFrom:lead?.recoveredFrom||null,
  staleDetail,
  leadNodeId:lead?.nodeId||null,
  leadNodeLabel:lead?.nodeLabel||null,
  counts
 };
}
// Keep the diagnostic model complete. In the human feed, show what happened
// in the app and give routine sampling one line when actions are available.
export function recentActivity({liveSummary,events}){
 const rows=[],seen=new Set();
 for(const r of liveSummary.outcomes){
  if(r.status!=='ok'&&r.status!=='unknown')continue;
  if(seen.has(r.kind))continue;
  seen.add(r.kind);
  const confirmed=r.status==='ok',place=chipNames[r.node];
  const origin=r.from?chipNames[r.from]+' → ':'';
  const what=confirmed&&r.kind==='navigation'&&origin?origin+place:
   origin+place+' · '+(confirmed?outcomeText(r):outcomeTitles[r.kind]);
  rows.push({source:'action',nodeId:r.node,what,at:r.at,tone:confirmed?'steady':'unknown',
   label:confirmed?(r.failedAt&&r.at>r.failedAt?'已恢复':'已核实'):'待核对'});
 }
 let sample=false;
 const hasAction=rows.length||events.some(r=>r.source==='outcome');
 for(const ev of events){
  if(ev.source==='sense'&&hasAction){
   if(!ev.current)continue;
   if(ev.tone!=='alert'){
    if(sample)continue;
    sample=true;
   }
  }
  rows.push(ev);
 }
 return rows.sort((a,b)=>(b.at||0)-(a.at||0));
}

function compare(win,data,signals){
 if(!data.network)return {nodes:{},modules:[],overview:{total:0,known:0}};
 const key='aieyra.health.revisions.v1';
 let old={};
 try{old=JSON.parse(win.localStorage.getItem(key)||'{}')||{};}catch{}
 const previous=old.buildId===data.buildId?old.previous:old.current;
 const q=assessQuality(data.network,data.checkRows,{signals,buildId:data.buildId,previous:previous||{}});
 if(data.snapshot?.state==='pass'&&data.resources?.state==='match'&&data.buildId&&q.overview.known&&
   (old.buildId!==data.buildId||data.checkedAt!==old.checkedAt)){
  const current=Object.fromEntries(Object.values(q.nodes).map(({id,score,basis,buildId})=>[id,{score,basis,buildId}]));
  try{win.localStorage.setItem(key,JSON.stringify({buildId:data.buildId,checkedAt:data.checkedAt,current,previous}));}catch{}
 }
 return q;
}
// The glance and the full panel use the same local snapshot. A detached
// view reads it only when the user asks for it.
function withMonitor(win,fn){
 const main=win[Symbol.for('aieyra.runtime.immune')]?.baseline;
 const m=main||createHealthMonitor(win);
 try{return fn(m);}finally{if(!main)m.close();}
}
export function readLocalSenseSnapshot(win){
 if(!win)return null;
 try{return withMonitor(win,m=>m.snapshot());}catch{return null;}
}
// The chip, its hover and the open panel use this same projection. Comparison
// is by urgency, then by live work. A receipt describes only its own project.
const domainsById={art:'项目绘图',team:'团队协作',task:'当前任务',service:'服务',feel:'使用体验'};
const count=n=>Number.isSafeInteger(n)&&n>=0?n:null;
// The office process and the OS program seats report independently.
// Only fixed, public role names and current states are used on the board.
const programSeats={code:['executor','workspace'],browser:['browser'],operations:['operations']};
const seatLabels={working:'工作中',idle:'待命',waiting:'等待确认',error:'出现异常',offline:'已离线',lost:'暂未连接',unconfigured:'未配置',sync:'同步中'};
export function programMoments(id,activity){
 const family=id.split('.')[0],keys=programSeats[family];
 if(!Array.isArray(keys))return [];
 const seats=activity?.link?.seats;
 if(!Array.isArray(seats))return [];
 return keys.flatMap(key=>{
  const seat=seats.find(s=>s?.id===key);
  if(!seat?.label)return [];
  const label=seat.label,active=seat.state==='working';
  const value=active&&count(seat.running)?seat.running+' 项进行中':seatLabels[seat.state]||'待确认';
  const tone=seat.state==='error'?'bad':['waiting','lost'].includes(seat.state)?'watch':active?'good':'quiet';
  return [{id:key,label,value,tone,icon:'team'}];
 });
}
export function hubMoments(activity,sense,now=Date.now()){
 const {orders,link,running,tasks,ledger,service,stale,loading}=activity||{};
 const result=[];
 function add(id,rank,tone,value,left,right){
  result.push({rank,moment:{id,label:domainsById[id],value,tone,left,right,icon:id}});
 }
 function missing(id){
  const value=loading?'读取中':stale?'更新延迟':({art:'暂无回执',task:'尚未同步',team:'状态未知',service:'暂无记录'})[id];
  add(id,0,'quiet',value,domainsById[id],value);
 }

 const active=count(orders?.active),waiting=count(orders?.waiting);
 if(orders?.state==='记录待核验')add('art',73,'watch','记录待核对','项目绘图','结果还没确认');
 else if(waiting)add('art',85,'watch',(active?active+' 进行 · ':'')+waiting+' 待核对',active?'绘图中 · '+active+' 项':'项目绘图',waiting+' 项结果待核对');
 else if(active)add('art',65,'good',active+' 项进行中','项目绘图',active+' 项正在处理');
 else if(orders?.state==='已完成'){
  const d=deliveryView(orders);
  add('art',d.rank,d.tone,d.title,d.iris?'Iris 绘图':'上次绘图',d.title);
 }
 else if(orders?.state==='失败'){
  const age=now-orders.failedAt,recent=Number.isSafeInteger(orders.failedAt)&&age>=0&&age<outcomeAge;
  add('art',recent?82:25,recent?'watch':'quiet','上次绘图失败','上次绘图','未能完成');
 }
 else if(orders?.state==='已取消')add('art',22,'quiet','上次已取消','上次绘图','已取消');
 else missing('art');

 const seats=Array.isArray(link?.seats)?link.seats:[];
 const working=seats.filter(s=>s?.state==='working').length;
 const pending=seats.filter(s=>s?.state==='waiting').length;
 const lost=seats.filter(s=>s?.state==='lost').length,errors=seats.filter(s=>s?.state==='error').length;
 // Fixed OS seats have an independent source from the Link office process.
 if(stale||loading)missing('team');
 else if(lost||errors){
  const details=[errors&&errors+' 席异常',lost&&lost+' 席失联',pending&&pending+' 席待确认'].filter(Boolean);
  add('team',88,'bad',details.join(' · '),working?working+' 席工作中':'团队协作',details.join(' · '));
 }
 else if(pending)add('team',75,'watch',(working?working+' 工作 · ':'')+pending+' 待确认',working?working+' 个工位工作中':'团队协作',pending+' 个工位待确认');
 else if(working)add('team',62,'good',working+' 席工作中','团队协作',working+' 个工位在工作');
 else if(seats.length>0&&seats.every(s=>s?.state==='idle'))add('team',28,'quiet',seats.length+' 席待命','团队协作',seats.length+' 个工位待命');
 else if(seats.length){
  const idle=seats.filter(s=>s?.state==='idle').length;
  if(idle)add('team',20,'quiet',idle+' 席待命','团队协作',idle+' 个工位待命');
  else add('team',15,'quiet',seats.length+' 个工位','团队协作',seats.length+' 个工位');
 }
 else if(link?.office==='online'&&!seats.length)add('team',15,'quiet','暂无工位','团队协作','暂时没有工位');
 else missing('team');

 const pendingWork=count(tasks?.queued),busy=count(tasks?.running),stopping=count(tasks?.cancelling);
 const workload=[busy&&busy+' 进行',pendingWork&&pendingWork+' 排队',stopping&&stopping+' 取消中'].filter(Boolean);
 if(workload.length)add('task',60,busy?'good':'quiet',workload.join(' · '),'当前任务',workload.join(' · '));
 else if(running===true)add('task',58,'good','执行中','当前任务','正在执行');
 else if(running===false)add('task',18,'quiet','空闲','当前任务','暂无执行');
 else missing('task');

 // The ledger contains retained notifications, never a live outage signal.
 const total=count(ledger?.total),name=service?.label||'服务';
 if(stale||loading)missing('service');
 else if(service?.state==='pass')add('service',32,'good',name+'在线',name,'已连接');
 else if(service?.state==='fail')add('service',90,'bad',name+'离线',name,'已离线');
 else if(total!==null)add('service',4,'quiet',total?total+' 条历史报错':'暂无报错记录','历史报错',total?total+' 条留存':'暂无留存');
 else missing('service');

 const state=sense?.state,first=sense?.signals?.[0],where=chipNames[first?.node]||'近期操作';
 const symptom=({input:'输入偏慢',busy:'短暂停顿',switch:'打开偏慢',frame:'画面卡顿',heap:'内存偏高'})[first?.kind];
 const problem=sense?.outcomes?.find(r=>r.status==='alert');
 if(problem){
  const place=chipNames[problem.node],text=outcomeText(problem);
  add('feel',96,'bad',place+' · '+text,place,text);
 }else if(state==='alert'||state==='watch'||state==='rising'){
  const issue=state==='rising'?(first?.kind==='heap'?'内存上升':'耗时上升'):symptom||'出现波动';
  // A measured slowdown is supporting evidence. A broken action, lost
  // connection, or missing delivery takes precedence over latency alone.
  add('feel',state==='alert'?71:55,state==='alert'?'bad':'watch',where+issue,where,issue);
 }else if(state==='steady'){
  const memory=sense.signals?.length&&sense.signals.every(r=>r.kind==='heap');
  add('feel',34,'good',memory?'内存平稳':'操作响应平稳','近 15 分钟',memory?'内存占用平稳':'操作响应平稳');
 }
 else if(state==='waiting'&&sense.outcomes?.[0]?.status==='ok'){
  const r=sense.outcomes[0];add('feel',31,'quiet',outcomeText(r),chipNames[r.node],outcomeText(r));
 }
 else if(state==='learning')add('feel',31,'quiet','观察中','使用体验','正在熟悉日常操作');
 else if(state==='invalid')add('feel',70,'watch','记录未读取','使用体验','暂时读不到记录');
 else if(state==='paused')add('feel',17,'quiet','观察已暂停','使用体验','观察已暂停');
 else if(state==='stale')add('feel',14,'quiet','暂无近期操作','近 15 分钟','没有新的操作记录');
 else add('feel',9,'quiet',state==='unavailable'?'尚未连接':'等待操作','使用体验',state==='unavailable'?'还没连上主窗口':'等待首次操作');
 return result.sort((a,b)=>b.rank-a.rank).map(r=>r.moment);
}

export const hubGlyphs={
 art:'M18 3l3 3-10 10-3-3L18 3ZM8 13c-5 0-2 6-6 7 4 2 10 0 9-4',
 team:'M12 21H2v-1a5 5 0 0 1 10 0ZM10 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM15 5a3 3 0 1 1 0 6M16 15a5 5 0 0 1 5 5v1h-5',
 task:'M9 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-4M9 3h6v4H9ZM8 14l3 3 5-6',
 service:'M3 4h18v6H3ZM3 14h18v6H3ZM7 7h1M7 17h1',
 feel:'M2 12h4l3-8 5 16 3-8h5'
};
export function attachInsights({root,api,data,node}){
 const doc=root.ownerDocument,win=doc.defaultView;
 const baseline=fn=>withMonitor(win,fn);
 function add(parent,tag,text,cls=''){
  const el=doc.createElement(tag);if(cls)el.className=cls;
  if(text!=null)el.textContent=text;parent.append(el);return el;
 }
 const wrap=add(root,'section',null,'hq'),body=add(wrap,'div',null,'hq-content');
 const scroller=root.closest?.('#hub-doc-view')||root;
 const section=(parent,title,cls='')=>{
  const box=add(parent,'section',null,'hq-block '+cls);
  add(box,'h4',title);return box;
 };
 function row(parent,label,value,note){
  const r=add(parent,'div',null,'hq-row');add(r,'span',label);add(r,'strong',value);
  if(note)add(r,'small',note);return r;
 }
 function icon(parent,key){
  const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=doc.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',hubGlyphs[key]);svg.append(path);parent.append(svg);
 }
 let generation=0,supplyTimer=0,supplySignature='',closed=false;
 let activity=data.hubActivity;
 let telemetry=data.telemetry||null;
 let requestTelemetry=data.requestTelemetry||null;
 let hostTelemetry=data.hostTelemetry||null;
 function onVisibility(){
  if(!wrap.isConnected){close();return;}
  stopSupplyWatch();
  if(!doc.hidden){senseView.refresh();scheduleSupply();}
 }
 doc.addEventListener?.('visibilitychange',onVisibility);
 function coverage(parent,n,total,text){
  const line=add(parent,'div',null,'hq-coverage');
  const bar=add(line,'progress');bar.max=total||1;bar.value=n;bar.setAttribute('aria-label',text);
  add(line,'strong',text);
 }
 function sense(){
  const main=win[Symbol.for('aieyra.runtime.immune')]?.baseline;
  const monitor=main||createHealthMonitor(win);
  const lead=add(body,'div',null,'hq-moment hq-sense-brief');
  const side=add(body,'div',null,'hq-moments');
  const evidence=add(body,'div',null,'hq-observed');
  const systems=section(body,'五维运行直读','hq-systems');
  const systemsList=add(systems,'div',null,'hq-systems-list');
  const history=section(body,'最近动态','hq-history');
  const screen=add(history,'div',null,'hq-log-screen');
  screen.setAttribute('role','log');
  screen.setAttribute('aria-label','最近动态，新的在前');
  screen.setAttribute('aria-live','polite');
  const checks=section(body,'操作核对','hq-outcomes');
  const checksTitle=checks.children[0],checksRows=add(checks,'div');
  const global=section(body,'本版验证','hq-global');
  let pending=false,timer=0,expiry=0,summary,last='',lastChecks='',lastSystems='',stopped=false;
  function paintSystems(model){
   const sig=JSON.stringify(model.layers.map(l=>[l.id,l.status,l.metric,l.source,l.freshness,l.staleDetail,l.recoveredFrom]));
   if(sig===lastSystems)return;
   lastSystems=sig;
   systemsList.replaceChildren();
   for(const l of model.layers){
    const item=add(systemsList,'div',null,'hq-sys-row');
    item.dataset.system=l.id;item.dataset.status=l.status;item.dataset.tone=l.tone;
    const head=add(item,'div',null,'hq-sys-head');
    add(head,'span',l.name,'hq-sys-name');
    add(head,'strong',l.shape+' '+l.statusLabel,'hq-sys-badge');
    add(item,'span',l.metric+(l.staleDetail?' · '+l.staleDetail:''),'hq-sys-metric');
    const meta='来源：'+l.source+' · 时效：'+l.freshness+(l.recoveredFrom&&!l.metric.includes('恢复')?' · '+l.recoveredFrom:'');
    add(item,'small',meta,'hq-sys-meta');
   }
  }
  function review(){
   const results=summary.outcomes,issue=results.find(r=>r.status==='alert');
   const disabled=['paused','invalid'].includes(summary.state);
   const label=disabled?'观察已暂停':issue?'有异常':!results.length?'无信号':
    results[0].status==='stale'?'证据已过期':results[0].result==='unknown'?'待确认':'最近实测 '+shortTime(results[0].at);
   checksTitle.textContent='操作核对 · '+label;
   checksRows.replaceChildren();
   for(const [kind,title] of Object.entries(outcomeTitles)){
    const group=results.filter(r=>r.kind===kind);
    if(!group.length)continue;
    for(const r of group){
     const state=r.status==='stale'?'证据已过期':outcomeText(r);
     const note=(r.result==='unknown'?'上次尝试 ':'最近实测 ')+date(r.at)+
      (r.failedAt&&r.status!=='alert'?' · '+date(r.failedAt)+' '+outcomeText({...r,result:r.failed}):'');
     row(checksRows,(r.from?chipNames[r.from]+' → ':'')+chipNames[r.node]+' · '+title,state,note);
    }
   }
  }
  function recentChecks(){
   // Never infer success from an empty list, a previous build or a quick frame.
   const states=summary.outcomes.filter(r=>r.status!=='stale');
   evidence.replaceChildren();
   const groups=[['程序切换',['navigation']],['面板排版',['layout']],['控件对齐',['dock','controls']],['工具回执',['tool']]];
   for(const [title,kinds] of groups){
    const rows=states.filter(r=>kinds.includes(r.kind));
    const r=rows.find(r=>r.status==='alert')||rows[0];
    const cell=add(evidence,'span');
    const ok=r?.status==='ok',failed=r?.status==='alert';
    cell.dataset.tone=failed?'bad':ok?'good':'quiet';
    add(cell,'small',title);
    add(cell,'b',failed?'有异常':ok?'已核实':r?'待确认':'未观测');
    cell.title=r?[chipNames[r.node],outcomeText(r),shortTime(r.at)].join(' · '):'近 15 分钟没有对应记录';
   }
  }
  function draw(container,item,primary){
   container.dataset.domain=item.id;container.dataset.tone=item.tone;
   container.replaceChildren();
   icon(add(container,'span',null,'hq-mark'),item.icon);
   const text=add(container,'div');
   add(text,'small',primary?item.left:item.label);
   add(text,'strong',primary?item.right:item.value);
   if(!primary)return;
   const issue=item.id==='feel'&&summary.outcomes.find(r=>r.status==='alert');
   const delivery=item.id==='art'?deliveryView(activity?.orders):null;
   const note=delivery?delivery.hint:issue?.kind==='navigation'&&issue.from?'从'+chipNames[issue.from]+'打开 · '+shortTime(issue.at):issue?'实测于 '+shortTime(issue.at):item.id==='service'&&item.tone==='bad'?'工位活动单独记录':
    item.id==='art'&&item.tone==='watch'?(activity?.orders?.state==='失败'?'最近一笔没有完成':'尚未拿到最终回执'):
    item.id==='team'&&item.tone==='bad'?'工位状态异常，消息送达仍需回执':'';
   if(note)add(text,'small',note,'hq-impact');
  }
  function paint(){
   const moments=hubMoments(activity,summary);
   const issue=summary.outcomes.find(r=>r.status==='alert');
   const signature=JSON.stringify([moments,issue,summary.outcomes,activity?.orders?.delivery]);
   if(signature===last)return;
   last=signature;
   draw(lead,moments[0],true);
   recentChecks();
   side.replaceChildren();
   for(const item of moments.slice(1))draw(add(side,'div',null,'hq-moment'),item,false);
  }
  // Do not build the diagnostic model until requested. New samples can update
  // the five visible facts without disturbing selection or the history cursor.
  function refresh(){
   if(stopped||doc.hidden||!wrap.isConnected)return;
   const now=Date.now(),state=monitor.snapshot(),sample=measurementSnapshot(state,now);
   summary=sample.summary;paint();
   const signature=JSON.stringify([summary.state,summary.outcomes]);
   if(signature!==lastChecks){
    lastChecks=signature;review();
    if(expiry)win.clearTimeout(expiry);
    const fresh=summary.outcomes.filter(r=>r.status!=='stale');
    if(fresh.length)expiry=win.setTimeout(refresh,Math.max(8,fresh.at(-1).at+outcomeAge+1-now));
   }
   if(scroller.scrollTop>4||doc.getSelection?.()?.type==='Range'&&screen.contains(doc.getSelection().anchorNode)){
    pending=true;return;
   }
   pending=false;
   const q=compare(win,data,sample.current),model=statusModel(q,state,sample,now,{activity,telemetry,requestTelemetry,hostTelemetry,checkedAt:data.checkedAt});
   paintSystems(model);
   const validation=add(global,'div');
   coverage(validation,q.overview.known,q.overview.total,'已查 '+q.overview.known+' / '+q.overview.total+' 项');
   const modules=add(validation,'div',null,'hq-grid');
   for(const m of q.modules){
    const part=add(modules,'div',null,'hq-dim');
    part.dataset.tone=m.failedNodes?'bad':m.known&&m.known===m.total?'good':'quiet';
    add(part,'span',m.label);add(part,'strong',m.failedNodes?m.failedNodes+' 异常':m.known+' / '+m.total);
   }
   global.replaceChildren(global.children[0],validation);
   screen.replaceChildren();
   paintFeed(model,state);
  }
  function paintFeed(model,state){
   screen.replaceChildren();
   const feed=recentActivity(model);
   if(!feed.length){
    add(screen,'p',state.enabled?'暂无近期记录':'观察已暂停','hq-log-empty');return;
   }
   for(const ev of feed){
    const item=add(screen,'div',null,'hq-log-item');
    item.dataset.tone=ev.tone;item.dataset.source=ev.source;
    if(ev.systemId)item.dataset.system=ev.systemId;
    item.dataset.node=ev.nodeId;
    add(item,'time',shortTime(ev.at));
    add(item,'span',ev.source==='check'?ev.nodeLabel+' · 检查未通过':ev.what,'hq-log-what');
    const label=ev.label||(ev.source==='outcome'&&!ev.current?'上次异常':status[ev.tone]||'记录');
    add(item,'strong',label+(ev.count>1?' ×'+ev.count:''),'hq-log-tone');
   }
  }
  function onScroll(){
   screen.setAttribute('aria-live',scroller.scrollTop>4?'off':'polite');
   if(scroller.scrollTop<=4&&pending)schedule();
  }
  scroller.addEventListener?.('scroll',onScroll,{passive:true});
  function schedule(){
   if(timer||doc.hidden||stopped)return;
   timer=win.setTimeout(()=>{timer=0;refresh();},320);
  }
  const unsubscribe=monitor.subscribe?.(reason=>{
   if(!wrap.isConnected){stop();return;}
   if(reason==='sample')schedule();else refresh();
  });
  function stop(){
   if(stopped)return;
   stopped=true;
   scroller.removeEventListener?.('scroll',onScroll);
   if(timer)win.clearTimeout(timer);
   if(expiry)win.clearTimeout(expiry);
   unsubscribe?.();if(!main)monitor.close();
  }
  refresh();
  return {refresh,stop,update(forceModel=false){
   if(doc.hidden||!wrap.isConnected)return;
   if(!summary||Date.now()-summary.at>=60000){refresh();return;}
   paint();
   const selecting=doc.getSelection?.()?.type==='Range'&&screen.contains(doc.getSelection().anchorNode);
   const readingScroll=scroller.scrollTop>4||selecting;
   if(readingScroll){
    pending=true;
    if(!forceModel)return;
    const now=Date.now(),state=monitor.snapshot(),sample=measurementSnapshot(state,now);
    const q=compare(win,data,sample.current);
    paintSystems(statusModel(q,state,sample,now,{activity,telemetry,requestTelemetry,hostTelemetry,checkedAt:data.checkedAt}));
    return;
   }
   const now=Date.now(),state=monitor.snapshot(),sample=measurementSnapshot(state,now);
   const q=compare(win,data,sample.current);
   const model=statusModel(q,state,sample,now,{activity,telemetry,requestTelemetry,hostTelemetry,checkedAt:data.checkedAt});
   paintSystems(model);
   if(forceModel)paintFeed(model,state);
  }};
 }
 function stopSupplyWatch(){
  if(supplyTimer)win.clearTimeout(supplyTimer);
  supplyTimer=0;
 }
 const readingSupply=()=>scroller.scrollTop>4||doc.getSelection?.()?.type==='Range'&&body.contains(doc.getSelection().anchorNode);
 function scheduleSupply(){
  stopSupplyWatch();
  if(closed||!wrap.isConnected||doc.hidden||!api?.hub)return;
  supplyTimer=win.setTimeout(()=>{
   supplyTimer=0;
   if(!wrap.isConnected||closed||doc.hidden)return;
   if(root.closest?.('[hidden]')||readingSupply()){scheduleSupply();return;}
   void request(true);
  },3500);
 }
 async function request(background=false){
  const stamp=++generation;
  try{
   const result=await api.hub({action:'cultivation',request:{op:'snapshot',project:'os',focus:node.id}});
   if(!wrap.isConnected||stamp!==generation||background&&readingSupply())return;
   if(!result?.ok)throw Error('unavailable');
   const signature=JSON.stringify(result.data);
   if(signature===supplySignature)return;
   const next=doc.createElement('div');
   cultivate(result.data,next);
   supply.replaceChildren(supply.children[0],next);supplySignature=signature;
  }catch{
   if(stamp!==generation||!wrap.isConnected)return;
   if(!supplySignature&&supply.lastElementChild)supply.lastElementChild.textContent='暂时无法读取协作记录';
  }finally{if(stamp===generation)scheduleSupply();}
 }
 function cultivate(info,base){
  const s=info.selected;
  const f=info.fleet;
  if(f){
   const meter=add(base,'div',null,'hq-meter');
   for(const [name,value] of [['已验收',f.acceptedProposals],['待复核',f.pendingProposals],['已启用',f.activeSuppliers]]){
    const cell=add(meter,'div');add(cell,'small',name);add(cell,'strong',fmt(value));
   }
  }
  if(!s&&!info.summary.length){add(base,'p','还没有协作记录');return;}
  const usage=add(base,'div');
  for(const t of info.summary){
   const cachePct=t.cacheKnown&&t.input>0?'（'+(Math.round(1000*t.cached/t.input)/10)+'%）':'';
   row(usage,status[t.source]+'　'+fmt(t.requests)+' 次',t.source==='unknown'?'待核对':fmt(t.input+t.output)+' tokens',
    t.source==='unknown'?'缺少输入或输出':'输入 '+fmt(t.input)+'　输出 '+fmt(t.output)+'　其中缓存 '+(t.cacheKnown?fmt(t.cached)+cachePct:'未报告'));
  }
  if(info.missing)add(usage,'p',fmt(info.missing)+' 条用量待核对');
  function rates(parent,x){
   const pct=v=>v==null?'待测':v+'%';
   row(parent,status[x.source]+'　已验收 '+x.accepted+' 项',x.cost==null?'单位用量待测':fmt(x.cost)+' tokens / 项',
    '归因 '+pct(x.attribution)+'　接受 '+pct(x.acceptance)+'　回退 '+pct(x.regression)+'　有效占比 '+pct(x.verifiedShare)+'　缓存 '+pct(x.cacheRate)+'　拒绝 '+x.rejected+' 项');
  }
  for(const x of info.efficiency)rates(usage,x);
  for(const r of info.attribution.filter(o=>o.node===node.id)){
   row(usage,'本项 · '+status[r.source],r.source==='unknown'?'待核对':fmt(r.input+r.output)+' tokens','提交 '+r.submitted+'　已验收 '+r.accepted);
  }
  if(!s)return;
  const box=add(base,'div');
  for(const r of info.sources)row(box,r.agent,status[r.status],[r.model,r.version].filter(Boolean).join(' · '));

  const q=compare(win,data,baseline(m=>readings(m.snapshot())));
  const queue=add(box,'div');
  for(const w of info.work){
   const target=q.nodes[w.node]?.label||w.node;
   const entry=row(queue,target,status[w.state],date(w.at)+'　'+domains[w.domain]+' · '+levels[kinds.indexOf(w.kind)]);
   entry.dataset.tone=w.state==='accepted'?'good':w.state==='pending'?'watch':'quiet';
  }

  const plan=planNextWork(s,q,{actor:s.id,limit:5});
  const route=add(box,'div');route.dataset.workPlan=plan.identityState;
  const review=plan.deferred?.review;
  const next=section(route,'工作安排'+(review?' · '+review+' 项待复核':''));
  for(const r of plan.resumable)row(next,r.task,'可继续',r.firstStep);
  for(const t of plan.recommended){
   const el=add(next,'div',null,'hq-row');
   el.dataset.workNode=t.node;el.dataset.workCheck=t.checks[0]||'';el.dataset.workReason=t.reason;
   add(el,'span',t.label);add(el,'strong',t.levelLabel);add(el,'small',t.firstStep);
  }
  if(!plan.resumable.length&&!plan.recommended.length){
   add(next,'p',review?'等待复核结果':plan.unavailable.length?'暂时没有可接手的工作':'暂无安排');
  }

  const skill=section(box,'能力记录');
  for(const [key,metric] of Object.entries(s.ranks||{})){
   row(skill,domains[key]||key,metric.n?metric.label:'尚未评定',metric.n?'已验收 '+metric.wins+' / '+metric.n+' 项':'');
  }
  const trail=section(box,'最近变更');
  const label={registered:'外部注册',active:'启用',paused:'暂停',revoked:'撤销',limit:'调整上限',proposed:'候选提交',accepted:'验收',rejected:'拒绝',reverted:'回退',quarantine:'隔离',recheck:'重新送审',reference:'基准参考','meter-corrected':'计量修订','claim-corrected':'申报修订'};
  if(!info.history.length)add(trail,'p','暂无变更');
  for(const event of info.history)row(trail,label[event.op]||event.op,date(event.stamp));
 }
 const senseView=sense();
 const supply=section(body,'协作成果','hq-supply');
 // Only read the existing bounded snapshot. Nothing here can issue work.
 if(api?.hub){add(supply,'div');void request();}else supply.hidden=true;
 function close(){
  closed=true;generation++;stopSupplyWatch();senseView.stop();
  doc.removeEventListener?.('visibilitychange',onVisibility);
 }
 return {
  close,
  updateActivity(value){activity=value;senseView.update(true);},
  updateTelemetry(value){telemetry=value||null;senseView.update(true);},
  updateRuntimeTelemetry({requestTelemetry:nextReq=null,hostTelemetry:nextHost=null}={}){
   requestTelemetry=nextReq||null;
   hostTelemetry=nextHost||null;
   senseView.update(true);
  }
 };
}
