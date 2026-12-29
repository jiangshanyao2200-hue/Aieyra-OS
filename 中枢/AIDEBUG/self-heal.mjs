// AI-NODE: hub.self-heal | 中枢自诊断与最小修复工单合成引擎 | 中枢/AIDEBUG/self-heal.mjs | center.map
// AI-CHAIN: hub.self-heal -> hub.engine | 聚合体检、感知、Link、证据缺口与供养复核，输出带源码归属与恢复判据的只读修复工单 | center | center.map
import {scrubText,diagnoseRuntimeHealth,roomHttpFault} from './runtime-health.mjs';

import {readAssurance,assuranceSignals,describeAssurance} from './assurance.mjs';
import {switchDetail} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {buildHandoff,prepareSense,describeBusyWindow,describeSwitch,beforeHostNote,leaderRequired} from './agent-handoff.mjs';
import {homeTaskWindow,switchOverlap} from './situation.mjs';
import {replayPreflight} from './evidence-plan.mjs';

const PRIORITY_RANK={P0:0,P1:1,P2:2};

function nodeMeta(graph,nodeId){
 const node=graph?.nodes?.[nodeId]||null;
 return {
  nodeId:nodeId||'hub.engine',
  nodeLabel:node?.label||nodeId||'中枢',
  sourceFile:node?.source?.file||null,
 };
}

function smartVerifyCmd(sourceFile,nodeId){
 const target=sourceFile||nodeId;
 return target?`node ./中枢/AIDEBUG/hub.mjs smart-verify ${target}`:'node ./中枢/AIDEBUG/hub.mjs doctor --json';
}

// A later Link publication only orders the two observations. The original
// contacts operation always needs its own result, including agenda reads.
function roomReview(fault,sync,now){
 const actions={availability:'服务可用性',agenda:'议程读取',directory:'成员目录',presence:'在线状态',
  room:'打开共创群',avatar:'头像',discuss:'群聊发言',announce:'公告',feedback:'意见反馈',
  inbox:'收件箱',profile:'成员资料',vote:'投票',unknown:'原操作未记录'};
 const action=typeof fault.action==='string'&&Object.hasOwn(actions,fault.action)?fault.action:'unknown';
 const http=Number.isSafeInteger(fault.http)&&fault.http>=400&&fault.http<600?fault.http:null;
 const at=Number.isSafeInteger(fault.at)&&fault.at>0&&fault.at<=now?fault.at:null;
 // lastRead is the local Link station board. A write acknowledgement
 // does not attest to a subsequent read of the published data.
 const afterFailure=at&&sync?.state==='published'
  ?{localBoard:sync.lastRead>at,publication:sync.published>at}:null;
 const later=!!(afterFailure?.publication&&afterFailure.localBoard);
 const note=sync?.state==='signedOut'?'共创未登录，原操作仍需复验':
  sync?.state==='failed'?'共创服务或议程另有失败':
  sync?.state==='leader_required'?'项目领导共创绑定待确认，群聊原操作仍需复验':
  later?'随后有本机看板读取和议程发布回执，原操作仍需复验':
  afterFailure?.publication?'随后有议程发布回执，原操作仍需复验':
  afterFailure?.localBoard?'随后仅有本机看板读取，原操作仍需复验':
  sync?.state==='published'?'议程发布回执与本机读取未确认晚于故障':sync?.state==='connected'?'仅确认共创服务连通':'缺少近期议程回执';
 const evidence=actions[action]+' · '+(http?'HTTP '+http:'HTTP 状态码未记录')+' · '+
  (at?'最近失败 '+new Date(at).toISOString():'失败时间待核对')+' · '+note;
 const verify=action==='unknown'?'先核对失败时的共创群操作，再从原入口复测':'核对共创群「'+actions[action]+'」的同版操作回执';
 return {action,http,at,laterPublication:later,afterFailure,evidence,verify};
}

// All three entry points use the same sampled host identity and disk receipt.
// Only the observation window changes. An old process cannot sign for new code.
export function diagnosePlanHealth({profileDir,graph,build,sense,now=Date.now(),projectRoot,consoleErrors,coreErrors,coreErrorPage}){
 const disk=build?.build_id,running=sense?.build;
 const valid=id=>typeof id==='string'&&/^[a-f0-9]{32}$/i.test(id);
 const builtAt=Date.parse(build?.built_at),observed=sense?.hostObservedAt;
 const fresh=valid(disk)&&valid(running)&&sense.online===true&&
  Number.isSafeInteger(observed)&&observed>0&&observed<=now&&now-observed<20000;
 const switched=fresh&&disk!==running&&sense.identityMatch===false;
 const runningBuiltAt=switched&&Number.isSafeInteger(sense.hostBuiltAt)&&sense.hostBuiltAt<=observed?sense.hostBuiltAt:undefined;
 const startedAt=sense?.hostStartedAt,pid=sense?.hostPid;
 const activeHost=fresh&&disk===running&&sense.identityMatch===true&&builtAt>0&&sense.hostBuiltAt===builtAt&&
  Number.isSafeInteger(startedAt)&&builtAt<=startedAt&&startedAt<=observed&&
  Number.isSafeInteger(pid)&&pid>0&&pid<=0xffffffff?{startedAt,pid}:undefined;
 const doctor=diagnoseRuntimeHealth({profileDir,graph,projectRoot,now,builtAt,runningBuiltAt,activeHost,
  consoleErrors,coreErrors,coreErrorPage});
 if(switched){
  const window=doctor.logs?.hostWindow;
  doctor.buildTransition={running,disk,observed,...(window?{...window,runningBuiltAt,diskBuiltAt:builtAt}:{})};
 }
 return doctor;
}

export function synthesizeHealPlan({
 doctor=null,
 sense=null,
 link=null,
 agenda=null,
 evidencePlan=null,
 evidence=null,
 reviewDigest=null,
 localPulse=null,
 programs=null,
 graph=null,
 buildId=null,
 workspace=null,
 limit=16,
 now=Date.now(),
}={}){
 const maxItems=Number.isSafeInteger(limit)&&limit>0?Math.min(limit,60):16;
 const items=[];
 const signalGaps=[];
 const currentBuild=buildId||evidencePlan?.buildId||reviewDigest?.build||null;
 if(workspace==='unchecked')signalGaps.push('快查未扫描源码、回放与供养记录，处理前用完整计划核对');
 else if(workspace==='mismatch')signalGaps.push('工作区与磁盘构建不一致，现场与工程分开核查');
 else if(workspace&&(!currentBuild||workspace!=='match'))signalGaps.push('工作区与构建仍需核对');
 const change=doctor?.buildTransition;
 if(change&&change.disk===currentBuild){
  const counts=Number.isSafeInteger(change.beforeDisk)?'，采样日志中两版构建时间之间有 '+change.beforeDisk+
   ' 次宿主异常，磁盘构建时间后有 '+change.sinceDisk+' 次':'，缺少可比较的日志时间区间';
  signalGaps.push('桌面运行 '+change.running.slice(0,8)+'，磁盘 '+change.disk.slice(0,8)+counts+
   '。仅按时间统计，不能据此认定归属或恢复。交接后用 live 和原操作复核');
 }
 const fromOtherBuild=id=>Boolean(id&&currentBuild&&id!==currentBuild);
 const seen=new Set();
 const push=item=>{
  const key=`${item.category}|${item.nodeId}|${item.symptom}`;
  if(seen.has(key))return;
  seen.add(key);
  items.push(item);
 };

 // 1. Runtime health faults (doctor)
 if(doctor&&typeof doctor==='object'){
  for(const alert of (doctor.topAlerts||[]).slice(0,128)){
   if(!alert||alert.severity==='advisory')continue;
   const msg=scrubText(alert.message||'',160);
   if(!msg)continue;
   const preBuild=/早于当前构建|早于磁盘构建/.test(msg);
   // The original critical alert stays intact. Only a completely attributed
   // group can move to review. A single new or unknown writer keeps priority.
   const earlier=alert.source==='os-dock.log'&&Number.isSafeInteger(alert.beforeHostCount)&&
    alert.beforeHostCount>0&&alert.beforeHostCount<=alert.count?alert.beforeHostCount:0;
   const previousOnly=earlier>0&&earlier===alert.count;
   const meta=nodeMeta(graph,alert.nodeId);
   const priority=alert.severity==='critical'&&!preBuild&&!previousOnly?'P0':'P1';
   const reproduce=previousOnly||alert.source==='Logs/reports/os'
    ?'node ./中枢/AIDEBUG/hub.mjs doctor --json'
    :smartVerifyCmd(meta.sourceFile,meta.nodeId);
   const recoveryCriteria=preBuild
    ?'在当前构建复测原入口，记录是否复发。收起通知需单独获准，不能用收起代替复验'
    :alert.source==='os-dock.log'
     ?`同版原操作复测成功，复测期间 ${meta.nodeId} 无同类新增宿主异常。保留历史记录`
     :alert.source==='usage.jsonl'
      ?'新近模型请求连续恢复且 telemetry.requests.state 不再为 fail'
      :`doctor.incidents 归零且 ${meta.nodeId} 关联检查在当前构建通过`;
   push({
    id:`heal-doc-${items.length+1}`,
    priority,
    category:'runtime_fault',
    origin:'doctor',channel:alert.source,
    ...(earlier?{beforeHostCount:earlier,occurrences:alert.count}:{}),
    ...(alert.source==='os-dock.log'&&alert.nodeId==='contacts.groups'&&alert.roomHttp?{roomHttp:alert.roomHttp,occurrences:alert.count}:{}),
    ...meta,
    preBuild,
    symptom:msg+beforeHostNote(earlier),
    reproduce,
    recoveryCriteria,
   });
  }
 }else{
  signalGaps.push('doctor 诊断未提供');
 }

 const assurance=evidence&&workspace!=='unchecked'
  ?readAssurance({evidence,graph,buildId:currentBuild,now,sense,programs}):null;

 // 2. Live UI/performance sensing watches, alerts, rising trends & outcome/delivery alerts (sense)
 let sensing;
 sense=prepareSense(sense,{now,buildId:currentBuild,gaps:signalGaps,onNotice:notice=>{sensing=notice;}});
 if(sense){
  if(Array.isArray(sense.signals)){
   // prepareSense already selected the latest row per node and metric.
   const tasks=new Map();
   if(sense.schema==='aieyra.hub.sense/1'&&sense.hostStartedAt){
    for(const row of sense.signals)if(row.kind==='busy')tasks.set(row.node,row);
   }
   for(const sig of sense.signals){
    if(!sig||sig.stale===true||(!['alert','watch'].includes(sig.status)&&sig.rising!==true))continue;
    const meta=nodeMeta(graph,sig.node);
    const val=typeof sig.value==='number'&&Number.isFinite(sig.value)?sig.value:null;
    const thr=typeof sig.threshold==='number'&&Number.isFinite(sig.threshold)?sig.threshold:null;
    const unit=scrubText(sig.unit||'',12);
    const kind=scrubText(sig.kind||'metric',24);
    const symptom=scrubText(
     `${meta.nodeLabel} ${kind} 实测 ${val??'未知'}${unit}${thr!=null?`（阈值 ${thr}${unit}）`:''}${sig.rising?' · 持续上升':''}`,
     160
    );
    // Only busy measures a single long task, timestamped at completion.
    // Frame percentiles, heap readings and delivery delays are not task lengths.
    const endMs=sense.schema==='aieyra.hub.sense/1'&&sense.hostStartedAt?sig.at-sense.hostStartedAt:null;
    const busyWindow=kind==='busy'&&sig.unit==='ms'&&Number.isSafeInteger(val)&&val>0&&
     Number.isSafeInteger(endMs)&&endMs>=val?{startMs:endMs-val,endMs}:null;
    if(busyWindow)Object.assign(busyWindow,homeTaskWindow(sig,sense.hostStartedAt,sense.at));
    // Host time is integral milliseconds. The animation clock can be fractional.
    const switchTiming=sig.kind==='switch'&&sig.unit==='ms'&&Number.isSafeInteger(endMs)&&endMs+1>=val
     ?switchDetail(val,sig.switchTiming):null;
    const context=switchTiming&&switchOverlap(sig,tasks.get(sig.node),sense.hostStartedAt,sense.at);
    const {phases,...overlap}=context||{};
    const priority=sig.status==='alert'&&(sig.rising===true||!sense.schema)?'P0':'P1';
    push({
     id:`heal-sense-${items.length+1}`,
     priority,
     category:'perf_anomaly',metric:kind,value:val,threshold:thr,rising:sig.rising===true,
     ...(sense.schema==='aieyra.hub.sense/1'?{sampleAt:sig.at}:{}),
     ...(busyWindow?{busyWindow}:{}),
     ...(switchTiming?{switchTiming}:{}),
     ...(context?{switchOverlap:overlap}:{}),
     ...(phases?{switchPhases:phases}:{}),
     origin:'sense',
     ...meta,
     preBuild:false,
     symptom,
     reproduce:meta.nodeId==='hub.map'
      ?'node ./中枢/AIDEBUG/hub.mjs replay center --isolated'
      :smartVerifyCmd(meta.sourceFile,meta.nodeId),
     recoveryCriteria:thr!=null
      ?`连续实测 ${kind} <= ${thr}${unit} 且 sense.signals 中 ${meta.nodeId}/${kind} 恢复 steady`
      :`sense.signals 中 ${meta.nodeId}/${kind} 恢复 steady 且不再持续上升`,
    });
   }
  }
  if(Array.isArray(sense.outcomes)){
   for(const out of sense.outcomes){
    if(!out||out.status!=='alert')continue;
    const meta=nodeMeta(graph,out.node);
    const kind=scrubText(out.kind||'outcome',32);
    const result=scrubText(out.result||'alert',48);
    push({
     id:`heal-outcome-${items.length+1}`,
     priority:'P0',
     category:'runtime_outcome',operation:kind,result,
     origin:'sense',
     ...meta,
     preBuild:false,
     symptom:scrubText(`${meta.nodeLabel} 运行结果异常：${kind} (${result})`,160),
     reproduce:smartVerifyCmd(meta.sourceFile,meta.nodeId),
     recoveryCriteria:`sense.outcomes 中 ${meta.nodeId}/${kind} 不再出现 alert`,
    });
   }
  }
  if(sense.delivery&&['bad','watch'].includes(sense.delivery.tone)){
   const meta=nodeMeta(graph,'workspace.artist');
   push({
    id:`heal-delivery-${items.length+1}`,
    priority:sense.delivery.tone==='bad'?'P0':'P1',
    category:'runtime_delivery',
    origin:'sense',
    ...meta,
    preBuild:false,
    symptom:scrubText(`交付态告警 (${sense.delivery.tone})：${[sense.delivery.title,sense.delivery.hint].filter(Boolean).join(' · ')||sense.delivery.summary||sense.delivery.detail||'作品/任务交付异常'}`,160),
    reproduce:smartVerifyCmd(meta.sourceFile,meta.nodeId),
    recoveryCriteria:'sense.delivery.tone 恢复 good/steady',
   });
  }
 }

 // Only a recent, explicit service failure is actionable. Missing sampling,
 // a closed directory or a signed-out account cannot stand in for an outage.
 const signedOut=agenda?.stage==='signedOut';
 const cause=signedOut?null:Number.isSafeInteger(agenda?.http)&&agenda.http>=400&&agenda.http<=599?'HTTP '+agenda.http:
  agenda?.reason==='cloud_unavailable'?'服务不可达':agenda?.reason==='cloud_response_invalid'?'响应格式无效':null;
 const recentAgenda=Number.isSafeInteger(agenda?.at)&&agenda.at>0&&agenda.at<=now&&now-agenda.at<20000;
 const step=['login','binding','catalog','publishing'].includes(agenda?.stage)?agenda.stage:null;
 const localRead=recentAgenda&&Number.isSafeInteger(agenda.lastRead)&&
  agenda.lastRead>0&&agenda.lastRead<=agenda.at&&now-agenda.lastRead<35000;
 const publication=localRead&&!cause&&agenda.stage==='current'&&Number.isSafeInteger(agenda.published)&&
  agenda.published>0&&agenda.published<=agenda.at&&now-agenda.published<80000;
 const sync=recentAgenda&&signedOut?{state:'signedOut',at:agenda.at,cloudRead:'unverified',
   ...(localRead?{readSource:'local-station-board',lastRead:agenda.lastRead}:{})}:
  recentAgenda&&cause?{state:'failed',step,cause,at:agenda.at}:
  leaderRequired(agenda,link,now)?{state:'leader_required',at:agenda.at,lastRead:agenda.lastRead,
   readSource:'local-station-board',cloudRead:'unverified'}:
  publication?{state:'published',published:agenda.published,lastRead:agenda.lastRead,
   readSource:'local-station-board',cloudRead:'unverified'}:
  recentAgenda&&['connected','current'].includes(agenda.stage)?{state:'connected'}:null;
 for(const item of items){
  if(!item.roomHttp)continue;
  const review=roomReview(item.roomHttp,sync,now);
  item.roomHttp=review;
  item.symptom+='。'+review.evidence;
  item.reproduce='node ./中枢/AIDEBUG/hub.mjs doctor --json';
  item.recoveryCriteria=review.verify+'。'+item.recoveryCriteria;
 }
 if(sync?.state==='leader_required'){
  push({id:'heal-agenda-binding',priority:'P1',category:'agenda_binding',origin:'link',
   ...nodeMeta(graph,'hub.growth'),preBuild:false,cause:'leader_required',
   symptom:'云服务在线，本机有公开议程但缺少有效的项目领导共创绑定。请当前 OS 项目领导在原会话核对本人绑定与公开确认',
   reproduce:'node ./中枢/AIDEBUG/hub.mjs link --json',
   recoveryCriteria:'看板返回 leader_bound 且桌面 leaderConnected 为真，再核对新发布回执与云端展示'});
 }
 if(cause&&recentAgenda){
  push({id:'heal-agenda',priority:'P1',category:'agenda_connection',origin:'live',
   ...nodeMeta(graph,'hub.growth'),preBuild:false,cause,step,
   symptom:(step?'共创议程同步失败，':'共创服务连接失败，')+cause+'。本机工位状态需单独核对',
   reproduce:'node ./中枢/AIDEBUG/hub.mjs live --json',
   recoveryCriteria:'共创服务恢复在线，需要发布时核对最新议程回执'});
 }

 // 3. Link collaboration blockers (link)
 if(link?.office==='online'&&link.perception){
  const p=link.perception;
  if(p.blocking?.expiredWithWork>0){
   const meta=nodeMeta(graph,'link.presence');
   push({
    id:`heal-link-${items.length+1}`,
    priority:'P0',
    category:'collab_block',
    origin:'link',
    ...meta,
    preBuild:false,
    blocker:'expired',symptom:`Link 存在 ${p.blocking.expiredWithWork} 席失联/离线但仍持活任务或写入范围`,
    reproduce:'node ./中枢/AIDEBUG/hub.mjs link --json',
    recoveryCriteria:'perception.blocking.expiredWithWork === 0（原席续连回报或由领导席安全回收/交接）',
   });
  }
  const positive=n=>Number.isSafeInteger(n)&&n>0;
  const receive=p.inbound;
  if(positive(receive?.affected)&&positive(receive.observed)&&receive.affected<=receive.observed){
   const degraded=positive(receive.degraded)&&receive.degraded<=receive.affected;
   const nativeUnconfirmed=positive(receive.nativeUnconfirmed)&&receive.nativeUnconfirmed<=receive.affected;
   push({id:'heal-link-inbound',priority:'P1',category:'collab_block',origin:'link',
    ...nodeMeta(graph,'link.presence'),preBuild:false,blocker:'inbound',nativeUnconfirmed,degraded,
    symptom:'Link 有 '+receive.affected+' 席实时接收异常'+
     (degraded?'，实时通道降级 '+receive.degraded+' 席':'')+
     (nativeUnconfirmed?'，原窗口接收未确认 '+receive.nativeUnconfirmed+' 席':'')+'，请原席核对收件箱与原投递，勿重复发送',
    reproduce:'node ./中枢/AIDEBUG/hub.mjs heal-plan --json',
    recoveryCriteria:'原席恢复实时接收并核对本人回执，重新采样确认降级和接收未确认均已解除'});
  }
  const ack=p.awaitingAck;
  if(positive(ack?.over600Seats)){
   const meta=nodeMeta(graph,'link.sharing');
   push({
    id:`heal-link-${items.length+1}`,
    priority:'P1',
    category:'collab_block',
    origin:'link',
    ...meta,
    preBuild:false,
    blocker:'ack',symptom:`Link 存在 ${p.awaitingAck.over600Seats} 席未签收消息已超过 600 秒`,
    reproduce:'node ./中枢/AIDEBUG/hub.mjs link --json',
    recoveryCriteria:'perception.awaitingAck.over600Seats === 0 且目标工位完成收件签收',
   });
  }else if(positive(ack?.messages)&&positive(ack.delayed)){
   // The 60–600s sample can predate the live counters. Never add them or
   // attribute delay to a degraded route without per-delivery evidence.
   push({id:'heal-link-ack-delay',priority:'P1',category:'collab_block',origin:'link',
    ...nodeMeta(graph,'link.sharing'),preBuild:false,blocker:'delayed',
    symptom:'Link 当前 '+ack.messages+' 条待签收，近期采样有 '+ack.delayed+' 条等待 60 至 600 秒，请原席核对本人收件箱',
    reproduce:'node ./中枢/AIDEBUG/hub.mjs link --json',
    recoveryCriteria:'本人核对原投递并签收，再次采样无积压'});
  }
  if(p.blocking?.tasks>0||link.issues>0){
   const meta=nodeMeta(graph,'link.sharing');
   push({
    id:`heal-link-${items.length+1}`,
    priority:'P1',
    category:'collab_block',
    origin:'link',
    ...meta,
    preBuild:false,
    blocker:'blocked',symptom:`Link 存在 ${p.blocking?.tasks||0} 份阻塞工单 / ${link.issues||0} 项共享区待处理问题`,
    reproduce:'node ./中枢/AIDEBUG/hub.mjs link --json',
    recoveryCriteria:'perception.blocking.tasks === 0 且 issues === 0',
   });
  }
 }else if(link&&link.office!=='online'){
  signalGaps.push(`Link 办公室状态 ${link.office||'unknown'}，跳过协作阻塞判定`);
 }

 // 4. High-leverage evidence gaps (evidencePlan, optionally enriched with empirical-Bayes riskAdvisory)
 const requestMapping=(priority,symptom)=>push({
  id:'heal-ev-map',priority,category:'evidence_gap',origin:'evidence-plan',
  ...nodeMeta(graph,'hub.evidence-plan'),preBuild:false,symptom,
  reproduce:'node ./中枢/AIDEBUG/hub.mjs evidence-plan --json',
  recoveryCriteria:'当前构建的证据计划可读取，未决检查均有有效场景，失败项已复验',
 });
 if(fromOtherBuild(evidencePlan?.buildId)){
  signalGaps.push('已跳过其他构建的证据计划');
  requestMapping('P1','证据计划属于其他构建，请重新读取当前构建的计划');
 }else if(evidencePlan&&Array.isArray(evidencePlan.steps)){
  const preview=Array.isArray(evidencePlan.orphanChecks)?evidencePlan.orphanChecks:[];
  const failures=preview.filter(c=>c?.status==='fail').slice(0,3);
  for(const orphan of failures){
   const primaryNode=orphan.nodes?.[0]||'hub.engine';
   const meta=nodeMeta(graph,primaryNode);
   push({
    id:`heal-ev-orphan-${items.length+1}`,
    priority:'P0',
    category:'evidence_gap',
    origin:'evidence-plan',
    ...meta,
    preBuild:false,
    symptom:`未映射场景检查 ${scrubText(orphan.id,80)} 在当前构建失败，须直接定位归属并补齐场景映射`,
    reproduce:'node ./中枢/AIDEBUG/hub.mjs evidence-plan --json',
    recoveryCriteria:`检查 ${scrubText(orphan.id,80)} 绑定有效场景并在当前构建复验通过`,
   });
  }
  // Older producers can return a truncated, unordered preview. Totals remain authoritative.
  const failed=Math.max(failures.length,evidencePlan.orphanFailedCount||0);
  const pending=Math.max(preview.length,evidencePlan.orphanCheckCount||0)-failed;
  if(failed>failures.length)requestMapping('P0',`另有 ${failed-failures.length} 项失败检查未展开，须核对场景归属`);
  else if(pending>0)requestMapping('P1',`${pending} 项未决检查缺少场景映射，无法直接回放`);
  for(const step of evidencePlan.steps.slice(0,3)){
   const primaryNode=step.sampleNodes?.[0]||'hub.engine';
   const meta=nodeMeta(graph,primaryNode);
   const priority=step.failedChecks>0?'P0':'P2';
   const risk=step.riskAdvisory;
   const state=workspace==='mismatch'||workspace==='unknown'?workspace:step.preflight?.state;
   const preflight=replayPreflight(step.scene,step.sampleChecks,state);
   const riskNote=risk&&risk.runs>0&&risk.failures>0
    ?`；历史失效率 ${Math.round((risk.historicalFailRate||0)*100)}% (${risk.failures}/${risk.runs})`
    :'';
   const blockedNote=step.blockedChecks>0?`（含 ${step.blockedChecks} 项阻塞）`:'';
   push({
    id:`heal-ev-${items.length+1}`,
    priority,
    category:'evidence_gap',
    origin:'evidence-plan',
    ...meta,
    preBuild:false,
    scene:step.scene,failures:step.failedChecks,
    ...(risk?{riskAdvisory:risk}:{}),
    symptom:step.failedChecks>0
     ?`场景 ${step.scene} 有 ${step.failedChecks} 项同版失败检查（影响 ${step.totalSceneNodes} 节点${riskNote}）`
     :step.reviewNodesCovered>0?'场景 '+step.scene+' 可为 '+step.reviewNodesCovered+' 个待审节点复核补测'
     :`场景 ${step.scene} 缺同版隔离证据：运行后可解锁 ${step.checksUnlocked} 项检查${blockedNote}、新增 ${step.newNodesCovered} 节点（累计覆盖 ${step.cumulativeNodeCoveragePct}%${riskNote}）`,
    ...(preflight?{replayBlocker:preflight.blocker}:{}),
    reproduce:preflight?preflight.guidance+'。只读核对 '+preflight.command:step.command,
    recoveryCriteria:step.reviewNodesCovered>0&&!step.failedChecks
     ?'核对提交后的同版通过记录与独立复核资格，不能重复使用已计分凭据'
     :`${step.scene} 在当前构建封存通过，对应节点非静态检查状态转为 pass`,
   });
  }
 }

 // 5. Cultivation review backlog (reviewDigest)
 if(fromOtherBuild(reviewDigest?.build)){
  signalGaps.push('已跳过其他构建的供养复核摘要');
 }else if(reviewDigest?.summary&&reviewDigest.summary.itemsPending>0){
  const s=reviewDigest.summary;
  const meta=nodeMeta(graph,'hub.cultivation');
  const topBlocker=reviewDigest.blockerCounts?.[0];
  push({
   id:`heal-review-${items.length+1}`,
   priority:s.itemsReady>0?'P1':'P2',
   category:'review_backlog',
   origin:'review-digest',
   ...meta,
   preBuild:false,
   symptom:`供养复核积压：${s.suppliersPending} 位供给者待启用，${s.itemsPending} 项候选待核（可独立复核 ${s.itemsReady} 项${topBlocker?`，主阻塞：${topBlocker.reason} ${topBlocker.count} 项`:''}）`,
   reproduce:'node ./中枢/AIDEBUG/hub.mjs review digest',
   recoveryCriteria:'经人工在独立本机终端核验并按需启用/验收/拒绝后，itemsPending 下降且已核成果进入同版质量计分',
  });
 }

 // 6. Program agent-test regressions (programs)
 if(programs?.state==='review'){
  const meta=nodeMeta(graph,'hub.agent-bridge');
  push({
   id:`heal-prog-${items.length+1}`,
   priority:'P1',
   category:'program_verify',
   origin:'agent-evidence',
   ...meta,
   preBuild:false,
   symptom:`同版程序角色联测待复核（${scrubText(programs.stage||'复核本次联测',80)}）`,
   reproduce:'node ./中枢/AIDEBUG/hub.mjs agent-test --isolated',
   recoveryCriteria:'同版程序角色联测全部角色往返通过且 state === "passed"',
  });
 }

 // 7. Local subconscious freshness & distilled growth memory health (localPulse)
 if(localPulse?.schema==='aieyra.central.growth-pulse/1'){
  const meta=nodeMeta(graph,'hub.local');
  if(localPulse.situation?.freshness==='stale'){
   push({
    id:`heal-sub-stale-${items.length+1}`,
    priority:'P2',
    category:'subconscious_growth',
    origin:'local-pulse',
    ...meta,
    preBuild:false,
    symptom:'本地潜意识运行态观测已过期（stale），可从本机 CoreData 遥测刷新实时态势',
    reproduce:'node ./中枢/AIDEBUG/hub.mjs local observe-os',
    recoveryCriteria:'local growth-pulse 中 situation.freshness 恢复 fresh',
   });
  }
  if(localPulse.memories===0&&localPulse.observations>0){
   push({
    id:`heal-sub-mem-${items.length+1}`,
    priority:'P2',
    category:'subconscious_growth',
    origin:'local-pulse',
    ...meta,
    preBuild:false,
    symptom:`本地潜意识已有 ${localPulse.observations} 条观测但结构化成长记忆为 0，可执行显式基线蒸馏`,
    reproduce:'node ./中枢/AIDEBUG/hub.mjs local distill-memories',
    recoveryCriteria:'local growth-pulse 中 memories > 0 且不自动写入监督样本',
   });
  }
 }

 if(assurance){
  for(const item of assuranceSignals(assurance)){
   const related=items.find(i=>i.nodeId===item.nodeId&&item.category==='task_break'&&(
    item.origin==='program'&&i.category==='program_verify'||
    item.origin==='live'&&i.category==='runtime_outcome'||
    item.origin==='replay'&&i.category==='evidence_gap'&&i.priority==='P0'));
   if(related){related.firstBreak??=item.symptom;continue;}
   push({id:'heal-evidence-'+(items.length+1),...nodeMeta(graph,item.nodeId),...item,preBuild:false});
  }
 }

 // An observed failed action outranks correlated performance and ordinary maintenance.
 const impact={task_break:0,health_trend:5,runtime_outcome:0,runtime_delivery:1,runtime_fault:2,agenda_connection:3,agenda_binding:3,collab_block:3,evidence_gap:4,perf_anomaly:5};
 items.sort((a,b)=>(PRIORITY_RANK[a.priority]??9)-(PRIORITY_RANK[b.priority]??9)||
  (impact[a.category]??9)-(impact[b.category]??9));
 const handoff=buildHandoff({items,graph,doctor,sense,workspace,signalGaps,limit:maxItems,buildId:currentBuild,now,
  describeRoom:(row,at)=>{
   const fault=roomHttpFault(row,now,at);
   return fault?roomReview(fault,sync,now):null;
  },
  evidencePlan:fromOtherBuild(evidencePlan?.buildId)?null:evidencePlan});
 if(sensing)handoff.sensing=sensing;
 const selected=items.slice(0,maxItems);
 const p0=selected.filter(i=>i.priority==='P0').length;
 const p1=selected.filter(i=>i.priority==='P1').length;
 const p2=selected.filter(i=>i.priority==='P2').length;
 const state=p0>0?'action_required':p1>0?'watch':p2>0?'advisory':
  workspace&&signalGaps.length?'incomplete':handoff.watch.length?'watch':handoff.recovered.length?'recheck':'healthy';

 return {
  schema:'aieyra.hub.heal-plan/1',
  observedAt:new Date(now).toISOString(),
  buildId:currentBuild,
  state,
  safetyBoundary:{
   proposeOnly:true,
   autoMutate:false,
   autoApprove:false,
   requiresHumanOrLeadReview:true,
  },
  counts:{total:selected.length,p0,p1,p2,omitted:Math.max(0,items.length-selected.length)},
  view:workspace==='unchecked'?'summary':'full',signalGaps,handoff,
  ...(change&&change.disk===currentBuild?{buildTransition:change}:{}),
  ...(sync?{agendaSync:sync}:{}),...(assurance?{assurance}:{}),items:selected,
 };
}

export function formatHealPlan(plan){
 const c=plan.counts;
 const lines=[
  `=== 中枢自诊断与修复工单规划 [${plan.state.toUpperCase()}] (${plan.buildId?plan.buildId.slice(0,12):'未知构建'}) ===`,
  `总计 ${c.total} 项（P0 ${c.p0} · P1 ${c.p1} · P2 ${c.p2}）· 边界：仅生成只读复现与修复建议，绝不自动改码或代批验收`,
 ];
 if(plan.signalGaps?.length)lines.push(`信号缺口：${plan.signalGaps.join('；')}`);
 if(plan.agendaSync?.state==='published'){
  const {published,lastRead}=plan.agendaSync;
  lines.push('共创议程 · 发布回执 '+new Date(published).toISOString()+
   (Number.isSafeInteger(lastRead)?' · 本机看板读取 '+new Date(lastRead).toISOString():'')+' · 云端展示未核验');
 }
 if(plan.agendaSync?.state==='leader_required')lines.push('共创服务在线 · 项目领导共创绑定待确认 · 公开议程暂留本机，云端展示未核验');
 if(plan.agendaSync?.state==='connected')lines.push('共创服务在线，尚未确认近期议程发布');
 if(plan.agendaSync?.state==='signedOut')lines.push('共创未登录 · 群聊原操作和议程发布未核验'+
  (plan.agendaSync.lastRead?' · 本机看板读取 '+new Date(plan.agendaSync.lastRead).toISOString():''));
 if(plan.assurance)lines.push(...describeAssurance(plan.assurance));
 if(plan.handoff){
  const {proposals,more,watch,recovered,improvements,sensing}=plan.handoff;
  if(sensing?.state==='waiting')lines.push('  '+sensing.summary+' · '+sensing.next);
  lines.push('Agent 接入后核查 · '+proposals.length+' 个提报候选'+(more?'，另有 '+more+' 个待核对':'')+' · 未自动发送或派工');
  for(const row of proposals)lines.push('  '+row.title+' · '+row.evidence+' · '+row.verify);
  for(const row of [...watch,...recovered])lines.push('  待复核 · '+row.nodeId+' · '+row.title+(row.evidence?' · '+row.evidence:'')+(row.between||row.switchOverlap?' · '+row.verify:''));
  if(plan.handoff.watchMore)lines.push('  另有 '+plan.handoff.watchMore+' 项待复核，按节点核对运行记录');
  for(const row of improvements)lines.push('  可补测 · '+row.nodeId+' · '+row.reason+' · '+row.coveredAxes+'/'+row.applicableAxes+' 个维度');
 }
 if(!plan.items.length){
  if(!plan.handoff?.watch.length&&!plan.handoff?.recovered.length)lines.push(plan.signalGaps?.length?'已收到的信号未生成工单，仍需补齐上述信号。':'当前未发现需要介入的异常或待补缺口。');
  return lines.join('\n');
 }
 for(const item of plan.items){
  const loc=item.sourceFile?`${item.nodeId} (${item.sourceFile})`:item.nodeId;
  lines.push(`\n[${item.priority}/${item.category}] ${loc}`);
  lines.push(`  现象：${item.symptom}`);
  if(item.sampleAt)lines.push('  原始采样 · '+new Date(item.sampleAt).toISOString()+
   (item.busyWindow?' · '+describeBusyWindow(item.busyWindow,item.nodeId):'')+
   (item.metric==='switch'?' · '+describeSwitch(item.switchTiming,item.switchOverlap,item.switchPhases):'')+' · 重读同一采样不能确认复发');
  lines.push(`  复现：${item.reproduce}`);
  lines.push(`  自愈判据：${item.recoveryCriteria}`);
 }
 return lines.join('\n');
}

// Use the build receipt and existing index for orientation only. A quick
// look never scans the source tree, launches local ranking or awards coverage.
export async function quickHealPlan({profile,exe,isLive=false,limit=3}={}){
 const [{readFile},{diskBuild},{readHandoffSignals}]=await Promise.all([
  import('node:fs/promises'),import('./launch-status.mjs'),import('./agent-handoff.mjs'),
 ]);
 let index=[];
 try{index=JSON.parse(await readFile(new URL('./network.json',import.meta.url),'utf8')).nodes;}catch{}
 const graph={nodes:Object.fromEntries((Array.isArray(index)?index:[]).slice(0,2048)
  .filter(n=>n?.id&&typeof n.id==='string').map(n=>[n.id,{id:n.id,label:n.label}]))};
 const disk=exe?diskBuild(exe):null;
 const build=disk?.state==='pass'?disk.build:null;
 const signals=await readHandoffSignals({profile,exe,build,isLive,brief:true});
 const doctor=diagnosePlanHealth({profileDir:profile,build,sense:signals.sense});
 const plan=synthesizeHealPlan({...signals,doctor,graph,workspace:'unchecked',buildId:build?.build_id||null,limit});
 if(!Object.keys(graph.nodes).length)plan.signalGaps.push('节点索引不可用，需完整复核');
 return plan;
}
