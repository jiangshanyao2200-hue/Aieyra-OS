// AI-CHAIN: hub.self-heal -> hub.sensing | Agent 接入时按节点和操作核对只读现场，保留复验线索 | center | center.module-evidence
import {healthSampleAge,monitoredNode,switchDetail} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {outcomeAge,outcomeFailure,safeOutcomes} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {agentSignals,senseNotice,chipNames,shortMetric,outcomeGuide,outcomeText,outcomeTitles} from './situation.mjs';

const fresh=(at,end,age=outcomeAge)=>Number.isSafeInteger(at)&&at>0&&at<=end&&end-at<age;
const nodeKnown=(graph,id)=>typeof id==='string'&&/^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+$/.test(id)
 &&Object.hasOwn(graph?.nodes||{},id);
const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const bounded=(items,n=96)=>Array.isArray(items)?items.slice(0,n):[];
const guidance={
 input:'在同一入口复测输入到下一帧的延时',
 frame:'按相同节奏拖动或缩放，核对慢帧',
 busy:'分别复测首开、持续操作与收尾的主线程长任务',
 switch:'分开记录本次监测首次进入和返回的耗时',
 heap:'对照操作前和关闭后的内存回落',
};

// The v1 desktop snapshot is bounded and dated. Legacy in-process callers
// can still supply classifier fixtures but cannot attest to live recovery.
export function prepareSense(sense,{now,buildId,gaps,onNotice}){
 const skip=notice=>{
  gaps.push(notice.summary+'，'+notice.next);
  onNotice?.(notice);
  return null;
 };
 if(sense?.online!==true){
  if(sense?.state==='not_read')return skip({state:'not_read',summary:'本次未读取日常桌面',next:'保留隔离边界，在日常桌面的按需诊断中复核'});
  return skip(senseNotice({state:sense?.state==='offline'?'offline':'unavailable'}));
 }
 if(sense.build&&buildId&&sense.build!==buildId)
  return skip({state:'mismatch',summary:'实时感知来自其他构建',next:'等待当前桌面采样'});
 if(!sense.schema&&sense.at==null&&sense.state==null)return sense;
 if(sense.schema!=='aieyra.hub.sense/1'||!Number.isSafeInteger(sense.at)||sense.at<=0||sense.at>now)
  return skip({state:'invalid_snapshot',summary:'实时感知版本或时间无效',next:'核对桌面版本和快照时间'});
 if(!buildId||sense.build!==buildId||sense.identityMatch===false)
  return skip({state:'mismatch',summary:'实时感知的构建身份未对齐',next:'先核对运行版和目标构建'});
 if(!fresh(sense.at,now))
  return skip({state:'expired_snapshot',summary:'感知快照已过期',next:'重新读取当前快照后再判断监测状态'});
 if(!['alert','watch','rising','steady','learning'].includes(sense.state)){
  const info=sense.state==='offline'?null:senseNotice(sense);
  if(sense.state!=='waiting')return skip(info||{state:'unknown',summary:'感知状态未识别',next:'核对桌面与诊断工具的版本'});
  // A waiting monitor may still have a valid operation receipt.
  onNotice?.(info);
 }
 const valid=(row,age)=>row&&row.stale!==true&&row.status!=='stale'&&fresh(row.at,now,age)&&row.at<=sense.at;
 const hostStart=sense.identityMatch===true&&fresh(sense.hostObservedAt,now,20000)&&
  count(sense.hostStartedAt)&&sense.hostStartedAt<=sense.hostObservedAt&&
  (!count(sense.hostBuiltAt)||sense.hostStartedAt>=sense.hostBuiltAt)?sense.hostStartedAt:null;
 const latest=new Map();
 let missed=0,previous=0;
 const readings=sense.state==='waiting'?[]:agentSignals(sense,now,hostStart||0);
 for(const s of readings){
  if(!valid(s,healthSampleAge)||!monitoredNode(s.node)||!Object.hasOwn(shortMetric,s.kind)||
     !Number.isFinite(s.value)||s.value<0||!['alert','watch','learning','steady'].includes(s.status)){
   missed++;continue;
  }
  if(hostStart&&s.at<hostStart){previous++;continue;}
  const key=s.node+'/'+s.kind;
  if((latest.get(key)?.at??0)<s.at)latest.set(key,s);
 }
 const rows=bounded(sense.outcomes).filter(row=>valid(row,outcomeAge));
 if(previous)gaps.push('已跳过早于本次桌面启动的性能采样');
 if(missed||rows.length<bounded(sense.outcomes).length)gaps.push('已跳过过期或无效的现场记录');
 const outcomes=safeOutcomes(rows,monitoredNode,sense.at).map(r=>({
  ...r,status:outcomeFailure(r.kind,r.result)?'alert':r.result,
 }));
 return {...sense,hostStartedAt:hostStart,signals:[...latest.values()],outcomes};
}

const doctorKinds={
 'os-dock.log':'宿主通信或进程异常',desktop_journal:'桌面事件异常',
 'center/revisions':'配置事务异常','Logs/reports/os':'系统错误提醒',core_rpc:'核心错误提醒',config_integrity:'配置异常',
 'center/telemetry.json':'宿主资源压力','usage.jsonl':'模型请求异常',
 prompt_resources:'角色资源异常','Logs/reports/os/failures':'任务失败记录',
};

// No raw notices, agent prose, file paths, commands, account or task details
// cross into potential Link drafts. A group is a topic, not an incident count.
export function describeSwitch(timing,overlap,phases){
 if(!timing)return '首次进入或返回未记录';
 const visit=timing.visit==='first'?'首次进入':'返回';
 const base='本次监测'+visit+'，切页到第一次帧回调约 '+timing.firstMs+' 毫秒，两次回调间隔约 '+timing.secondMs+' 毫秒';
 const parts=[];
 for(const [key,label] of [['home','首页装配'],['busy','同节点长任务']]){
  const span=overlap?.[key];
  if(span?.beforeFirstMs>0)parts.push('第一次回调前与'+label+'重叠约 '+span.beforeFirstMs+' 毫秒');
  if(span?.betweenMs>0)parts.push('两次回调之间与'+label+'重叠约 '+span.betweenMs+' 毫秒');
  if(key==='home'&&span&&phases?.length){
   for(const [field,period] of [['beforeFirstMs','第一次回调前'],['betweenMs','两次回调之间']]){
    const longest=phases.reduce((best,p)=>p[field]>(best?.[field]||0)?p:best,null);
    if(longest)parts.push(period+'重叠最长的阶段为'+longest.phase+'，约 '+longest[field]+' 毫秒');
   }
  }
 }
 return parts.length?base+' · '+parts.join('，')+'，仅表示时间重叠，不能据此判定原因':base;
}

export function describeBusyWindow(window,nodeId){
 const when='约在桌面启动后 '+window.startMs+' 至 '+window.endMs+' 毫秒';
 if(nodeId==='os.home'){
  if(window.homePosition==='before')return when+'，任务结束距首页装配开始约 '+window.gapMs+' 毫秒';
  if(window.homePosition==='after')return when+'，任务在首份快照完成约 '+window.gapMs+' 毫秒后开始';
  if(!window.phases?.length)return when+'，首页启动区间缺少可核验记录，重叠情况未知';
 }
 if(!window.phases?.length)return when;
 const longest=[...window.phases].sort((a,b)=>b.ms-a.ms).slice(0,2);
 const covered=window.phases.reduce((total,p)=>total+p.ms,0);
 const partial=covered<window.endMs-window.startMs?'，启动区间仅覆盖约 '+covered+' 毫秒':'';
 return when+partial+'，与'+longest.map(p=>p.phase+'重叠约 '+p.ms+' 毫秒').join('、')+'，仅表示时间重叠';
}

// Two independent observations must agree. Never treat a missed heartbeat,
// an empty local project or a stale publication as a missing authorization.
export function leaderRequired(agenda,link,now){
 const status=link?.perception?.coCreation;
 return link?.office==='online'&&status?.state==='leader_required'&&count(status.publicEntries)>0&&
  fresh(Date.parse(link.observedAt),now,35000)&&agenda?.leaderConnected===false&&
  ['connected','current'].includes(agenda.stage)&&fresh(agenda.at,now,20000)&&
  fresh(agenda.lastRead,now,35000)&&agenda.lastRead<=agenda.at;
}

function candidate(item,graph,now){
 const {nodeId,priority,category,metric,operation,result,channel}=item;
 if(!nodeKnown(graph,nodeId)||item.preBuild||priority==='P2')return null;
 const name=Object.hasOwn(chipNames,nodeId)?chipNames[nodeId]:nodeId;
 const make=(topic,title,evidence,verify,recovery,watchOnly=false)=>({
  key:nodeId+'/'+topic,nodeId,priority,title:name+' · '+title,evidence,verify,recovery,watchOnly,
 });
 if(category==='health_trend'&&['failureRate','firstByteMs'].includes(metric))
  return make('trend/'+metric,metric==='failureRate'?'异常率持续上升':'首字节持续变慢',
   '同组请求的多个可比窗口出现退化','查看完整趋势并用同负载复测','后续同组请求恢复稳定',true);
 if(category==='task_break'&&['live','replay','program'].includes(item.origin))
  return make('trace/'+item.origin,'操作链出现断点','同一次操作有失败或阻塞回执',
   '查看完整操作链的首个断点并核查后续步骤','相同操作与后续结果通过独立复验',priority!=='P0');
 if(category==='runtime_outcome'&&outcomeFailure(operation,result)){
  return make('operation/'+operation,outcomeTitles[operation]+'异常',outcomeText({kind:operation,result}),
   outcomeGuide[operation],'同一入口再次操作成功并取得同版回执');
 }
 if(category==='perf_anomaly'&&Object.hasOwn(guidance,metric)&&Number.isFinite(item.value)){
  const unit=metric==='heap'?' MiB':' ms';
  const result=make('performance/'+metric,shortMetric[metric]+(item.rising?'持续上升':'待复测'),
   '实测 '+item.value+unit+(Number.isFinite(item.threshold)?'，阈值 '+item.threshold+unit:''),
   guidance[metric],'同等负载下连续复测恢复稳定，确认操作结果正常',!item.rising);
  if(fresh(item.sampleAt,now,healthSampleAge)){
   // The snapshot timestamp moves on every query. Only a new measurement
   // can be considered a second observation of this metric on this build.
   result.sampleAt=item.sampleAt;
   result.sampleAgeMs=now-item.sampleAt;
   result.evidence+=' · 采样于 '+new Date(item.sampleAt).toISOString();
   if(metric==='switch'){
    const timing=switchDetail(item.value,item.switchTiming);
    result.evidence+=' · '+describeSwitch(timing,item.switchOverlap,item.switchPhases);
    if(timing){
     result.switchTiming=timing;
     result.verify='保持窗口可见，复测'+(timing.visit==='first'?'本次监测首次进入':'返回')+
      (timing.firstMs>=timing.secondMs?'，先核对第一次帧回调前的等待':'，先核对两次帧回调之间的等待');
     if(item.switchOverlap){
      result.switchOverlap=item.switchOverlap;
      if(item.switchPhases){
       result.switchPhases=item.switchPhases;
       result.verify+='，按相同装配阶段区分同步工作与等待';
      }
      if(item.switchOverlap.home)result.verify+='，对比首份快照完成后的切换';
      if(item.switchOverlap.busy)result.verify+='，分开比较有无长任务时的两段耗时';
     }
    }
   }
   result.verify+='，同版同指标须核对新采样时间';
   if(item.busyWindow){
    result.busyWindow=item.busyWindow;
    result.evidence+=' · '+describeBusyWindow(item.busyWindow,nodeId);
    const {homePosition,phases}=item.busyWindow;
    const check=nodeId!=='os.home'?'复测同版桌面启动后的相同时间段，再对照持续操作':
     homePosition==='before'?'复测同版首页装配前的主线程活动':
     homePosition==='after'?'复测同版首份快照完成后的主线程活动，核对当时的操作':
     phases?.length?'复测同版启动时重叠的阶段，分开核对同步工作与等待时间':
     '先核对同版首页启动时间点是否齐全，再判断长任务发生的阶段';
    result.verify=check+'，按新的采样时间判断复发';
   }
  }
  return result;
 }
 if(category==='runtime_delivery')return make('delivery','交付待核对','作品交付状态异常',
  '核对交付回执、原件和重开结果','同一作品与版本重新核对通过');
 if(category==='runtime_fault'&&Object.hasOwn(doctorKinds,channel)){
  const earlier=channel==='os-dock.log'?count(item.beforeHostCount):0;
  const previousOnly=earlier>0&&earlier===item.occurrences;
  const room=item.roomHttp;
  if(room&&channel==='os-dock.log'&&nodeId==='contacts.groups'){
   const n=count(item.occurrences);
   return make('runtime/growthRoom/'+room.action+'/'+(room.http||'unknown'),'共创群请求失败',
    (n?n+' 次 · ':'')+room.evidence+beforeHostNote(earlier),room.verify,
    '同版原操作复测成功，期间未新增同类错误。议程发布不能代替原操作回执',previousOnly);
  }
  const ipc=['os-dock.log','desktop_journal'].includes(channel);
  const kind=ipc?'desktop':channel==='core_rpc'?'Logs/reports/os':channel;
  return make('runtime/'+kind,doctorKinds[channel],
   '运行检查记录异常，按节点核对时间和原因',
   previousOnly?'先核对当时的操作，再用当前宿主复测':'读取本机构建与该节点运行记录，沿原入口复现',
   '原操作复测通过，复测期间没有同类新增异常',
   previousOnly||channel==='Logs/reports/os/failures'||channel==='center/telemetry.json'&&priority!=='P0');
 }
 if(category==='agenda_binding')return make('service/leader_required','项目领导共创绑定待确认',
  '云服务在线，公开议程仍缺少有效的项目领导绑定',
  '请当前 OS 项目领导在原会话核对本人绑定和公开确认，其他工位勿代签',
  '本机看板与桌面均确认绑定，再核对新发布回执和云端展示');
 if(category==='agenda_connection'){
  const title=item.step?'共创议程同步失败':'共创服务连接失败';
  return make('service/agenda',title,title+'，'+item.cause,
   '单独核对云端连接、议程状态和最后一次发布确认','服务恢复在线，有待同步议程时读回新的发布确认');
 }
 if(category==='collab_block'){
  if(item.blocker==='inbound')return make('link/inbound','实时接收待核对',
   [item.degraded?'实时接收已降级':'',item.nativeUnconfirmed?'原窗口接收未确认':'','消息可能延后'].filter(Boolean).join('，'),
   '请原席查看本人收件箱和原投递回执，避免重复发送','原窗口恢复实时接收并取得新的本人回执');
  if(item.blocker==='ack'||item.blocker==='delayed')return make('link/ack',
   item.blocker==='ack'?'待签收超过十分钟':'签收延迟待复核','仍有消息待本人签收',
   '请原席核对收件箱、原投递和签收状态，勿代签或重复派工','原投递已由本人签收且复查无积压',item.blocker==='delayed');
  const label={expired:'失联工位仍有任务或认领',blocked:'工单或共享问题待处理'}[item.blocker];
  if(label)return make('link/'+item.blocker,label,label,'只读核对项目工位状态及在办范围',
   '原工位恢复或负责人确认交接，相应阻塞解除');
 }
 if(category==='evidence_gap'&&priority==='P0'&&/^[a-z][a-z0-9-]{0,48}$/.test(item.scene||'')){
  return make('replay/'+item.scene,'同版回放失败',item.scene+' 有 '+count(item.failures)+' 项检查失败',
   item.replayBlocker==='map.runtime-build'?'先核对隔离候选版与当前运行资源一致，再复验 '+item.scene+' 的第一处失败':
    '在隔离环境重放 '+item.scene+' 并核对第一处失败','同一组断言取得当前构建的通过回执');
 }
 if(category==='program_verify')return make('program','程序联测需复核','同版角色联测未确认通过',
  '核对角色收件、工具回执与实际画面','同版独立复验角色往返与结果一致');
 return null;
}

// Choose gaps that a new independent user action can actually close. This is
// an upper bound on coverage, never evidence that a module works.
function improvementList(plan,graph){
 const designs=plan?.design?.nodes;
 if(!designs)return [];
 const improvements=[];
 for(const [nodeId,d] of Object.entries(designs)){
  if(!nodeKnown(graph,nodeId)||!d||!d.needsScenes&&!d.needsAxes||d.unmapped)continue;
  const {scenes,coveredAxes,applicableAxes}=d;
  if(![scenes,coveredAxes,applicableAxes].every(Number.isSafeInteger)||!applicableAxes||coveredAxes>applicableAxes)continue;
  const reason=d.needsScenes?(d.needsAxes?'缺独立场景与验证维度':'缺独立场景'):'已有多场景，验证维度不足';
  improvements.push({nodeId,scenes,coveredAxes,applicableAxes,reason,
   verify:d.needsScenes?'换一个真实入口或中断情形，独立核对用户最终结果':'核对现有断言，再补尚未验证的实际操作'});
 }
 return improvements.sort((a,b)=>b.coveredAxes/b.applicableAxes-a.coveredAxes/a.applicableAxes||a.nodeId.localeCompare(b.nodeId)).slice(0,3);
}

export const beforeHostNote=n=>n?' · 其中 '+n+' 次由其他进程在本次启动前记录':'';

// Keep the build-time totals. Earlier IPC records are a subset, not extra incidents.
function desktopCounts(doctor,graph,now){
 const byNode=new Map();
 for(const row of bounded(doctor?.logs?.hostErrors,512)){
  if(!nodeKnown(graph,row?.nodeId)||row.benignCancel||!count(row.currentCount))continue;
  const at=Date.parse(row.currentLastAt);
  if(!Number.isFinite(at)||at>now)continue;
  const entry=byNode.get(row.nodeId)||{current:0,prior:0,latest:0};
  entry.current+=count(row.currentCount);
  entry.prior+=count(row.priorCount);
  const earlier=count(row.beforeHostCount);
  if(earlier&&earlier<=row.currentCount)entry.beforeHostCount=(entry.beforeHostCount||0)+earlier;
  entry.latest=Math.max(at,entry.latest);
  byNode.set(row.nodeId,entry);
 }
 return byNode;
}

// Between two build timestamps old host events can vanish from current
// alerts. Carry bounded facts only. Do not file, resolve or assign a version.
function transitionWatch({doctor,graph,buildId,now,describeRoom,watch}){
 const change=doctor?.buildTransition;
 if(!change||change.disk!==buildId||!count(change.beforeDisk)||!count(change.observed)||
    change.observed>now||now-change.observed>=20000||!count(change.runningBuiltAt)||
    !(change.runningBuiltAt<change.diskBuiltAt&&change.diskBuiltAt<=now))return;
 const groups=new Map();
 for(const row of bounded(doctor.logs?.hostErrors,512)){
  const hit=row?.between;
  if(row?.benignCancel||!nodeKnown(graph,row?.nodeId)||!count(hit?.count)||
     hit.count>change.beforeDisk||!count(hit.latest)||hit.latest<change.runningBuiltAt||hit.latest>=change.diskBuiltAt)continue;
  const room=describeRoom?.(row,hit.latest);
  const key=row.nodeId+'/runtime/'+(room?'growthRoom/'+room.action+'/'+(room.http||'unknown'):'desktop');
  const group=groups.get(key)||{key,nodeId:row.nodeId,count:0,latest:0,room};
  group.count+=hit.count;
  if(hit.latest>group.latest){group.latest=hit.latest;group.room=room;}
  groups.set(key,group);
 }
 const existing=new Map(watch.map(entry=>[entry.key,entry]));
 for(const {key,nodeId,count:n,latest,room} of [...groups.values()].sort((a,b)=>b.latest-a.latest)){
  if(n>change.beforeDisk)continue;
  const prior=existing.get(key),between={count:n,latest};
  const summary='两版构建时间之间 '+n+' 次';
  if(prior){
   prior.between=between;
   prior.evidence+=' · '+summary;
   continue;
  }
  watch.push({key,nodeId,priority:'P1',between,
   title:room?'共创群请求待复核':'交接期间宿主异常待复核',
   evidence:summary+' · '+(room?room.evidence:'最近失败 '+new Date(latest).toISOString()),
   verify:room?.verify||'核对运行版、原操作和新记录',
   recovery:'桌面交接后复验同一操作，核对新记录。时间区间不能证明故障归属或恢复'});
 }
}

export function buildHandoff({items,graph,doctor,sense,workspace,evidencePlan,signalGaps,limit,buildId,now,describeRoom}){
 const groups=new Map(),watch=[],recovered=[];
 const aligned=workspace==='match'&&!!buildId;
 for(const item of items){
  const row=candidate(item,graph,now);
  if(!row)continue;
  const prev=groups.get(row.key);
  if(!prev||row.priority<prev.priority||row.priority===prev.priority&&prev.watchOnly&&!row.watchOnly)
   groups.set(row.key,row);
 }
 const proposals=[],counts=desktopCounts(doctor,graph,now);
 for(const {watchOnly,...row} of groups.values()){
  if(row.key.endsWith('/runtime/desktop')&&counts.has(row.nodeId)){
   row.host=counts.get(row.nodeId);
   const {current,prior,beforeHostCount}=row.host;
   row.evidence='同节点宿主记录，磁盘构建时间后 '+current+' 次'+beforeHostNote(beforeHostCount)+
    (beforeHostCount?'，构建前同类 ':'，此前同类 ')+prior+' 次';
  }
  const hostDuringSwitch=doctor?.buildTransition&&/\/runtime\/(desktop$|growthRoom\/)/.test(row.key);
  if(watchOnly||hostDuringSwitch||(!aligned&&!row.key.includes('/link/')))watch.push(row);
  else proposals.push(row);
 }
 transitionWatch({doctor,graph,buildId,now,describeRoom,watch});
 for(const o of bounded(sense?.outcomes)){
  if(!nodeKnown(graph,o?.node)||!fresh(o.failedAt,now)||!fresh(o.at,now)||
     !outcomeFailure(o.kind,o.failed)||o.failedAt>=o.at||!['ok','unknown'].includes(o.result))continue;
  const ok=o.result==='ok';
  (ok?recovered:watch).push({key:o.node+'/operation/'+o.kind,nodeId:o.node,
   title:outcomeTitles[o.kind]+(ok?'已再次成功，待独立复验':'结果仍待确认'),
   failedAt:o.failedAt,at:o.at,verify:outcomeGuide[o.kind]});
 }
 const max=Math.min(limit,3);
 const status=proposals.length?'review':watch.length?'watch':signalGaps.length?'incomplete':recovered.length?'recheck':'quiet';
 return {mode:'on_demand',requiresConfirmation:true,status,
  workspace:['match','mismatch','unchecked'].includes(workspace)?workspace:'unknown',
  proposals:proposals.slice(0,max),more:Math.max(0,proposals.length-max),
  watch:watch.slice(0,max),watchMore:Math.max(0,watch.length-max),recovered:recovered.slice(0,max),
  improvements:improvementList(evidencePlan,graph).slice(0,max),
 };
}

// Called only by an explicit heal_plan request. The helper never starts a
// model or a watcher. Isolated desks must not connect to the daily desktop.
export async function readHandoffSignals({profile,exe,build,isLive,brief=false}){
 const absent={sense:{online:false,state:'not_read'},link:{office:'unavailable'},programs:null};
 if(!isLive||!profile||!exe)return absent;
 const [{liveSession},{readLinkSummary},{readAgentGrowth},{dataDir,profileDir},{sameBuild,samePath},{project},path]=await Promise.all([
  import('./live.mjs'),import('./link-status.mjs'),import('./agent-evidence.mjs'),import('./desktop-status.mjs'),
  import('./launch-status.mjs'),import('./project-sources.mjs'),import('node:path'),
 ]);
 if(!samePath(profile,profileDir())||!samePath(exe,project('Aieyra OS.exe')))return absent;
 const [live,programs]=await Promise.all([
  liveSession(exe,project('核心/OS'),{operation:'sense',includeAgenda:true}).catch(()=>null),
  brief?null:readAgentGrowth(path.join(dataDir(),'agent-tests'),build?.build_id).catch(()=>null),
 ]);
 const liveBuild=live?.online?live.build?.build_id||null:null;
 const link=await readLinkSummary(profile,{liveBuild,diagnose:!brief}).catch(()=>absent.link);
 const sense=live?.report?{...live.report,online:true,build:liveBuild,identityMatch:sameBuild(live.build,build),
  hostObservedAt:Date.parse(live.observedAt),hostBuiltAt:Date.parse(live.build?.built_at),hostStartedAt:live.hostStartedAt,hostPid:live.hostPid}:
  {online:false,state:live?.code==='instance-offline'?'offline':'unavailable'};
 return {link,sense,programs:programs?{...programs,build:build?.build_id}:null,agenda:live?.agenda??null};
}
