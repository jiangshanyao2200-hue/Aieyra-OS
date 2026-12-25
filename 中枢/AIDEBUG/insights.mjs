import {deliveryView} from './order-telemetry.mjs';
import {chipNames,shortMetric,readings,measurementSnapshot,outcomeGuide,outcomeTitles,outcomeText} from './situation.mjs';
import {outcomeAge} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {assessQuality} from './node-quality.mjs';
import {domains,levels,kinds,planNextWork} from './cultivation-policy.mjs';
import {createHealthMonitor} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';

const grade=n=>n.failedNodes||n.failedChecks||n.state==='fail'?'有失败':
 n.score==null?'未测':n.credibility==='partial'?(n.total!=null?'待补证据':'局部 '+n.score):n.grade+'  '+n.score;
const learningText=r=>r.accepted<8?'学习 '+r.accepted+'/8':r.median==null?'基线待核对':'基线 '+fmt(r.median);
const status={pass:'通过',fail:'失败',unknown:'待测',blocked:'受阻',expired:'过期',na:'不适用',steady:'正常',learning:'学习中',watch:'观察',alert:'异常',rising:'上升',stale:'样本过期',insufficient:'样本不足',paused:'暂停',active:'已确认',pending:'待复核',revoked:'已撤销',held:'已隔离',accepted:'已验收',reverted:'已回退',rejected:'已拒绝',metered:'系统实报',estimated:'估算',claimed:'外部自报'};
const shapeOf={alert:'▲',fail:'▲',watch:'◆',rising:'◆',blocked:'◆',steady:'●',pass:'●',learning:'◌',stale:'○',insufficient:'○',paused:'○',unknown:'○'};
const severityRank={alert:5,fail:5,watch:4,rising:3,learning:2,steady:1,stale:0,insufficient:0,paused:0};
const fmt=n=>n==null?'—':Number(n).toLocaleString('zh-CN');
const date=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):'—';
const shortTime=t=>t?new Date(t).toLocaleTimeString('zh-CN',{hour12:false}):'—';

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

// Build real-data-only global system status model for central core click.
// Never fabricates health, heartbeats, timestamps, or events when fresh samples are absent.
export function buildCoreStatusModel({quality,senseState,now=Date.now()}={}){
 return statusModel(quality,senseState,measurementSnapshot(senseState,now),now);
}
function statusModel(quality,senseState,observations,now){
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

 const latestForNode=new Map();
 for(const r of rows){
  if(r.status==='stale'||owner(r)!==nodeToSys.get(r.node))continue;
  const old=latestForNode.get(r.node);
  if(!old||severityRank[r.status]>severityRank[old.status])latestForNode.set(r.node,r);
 }
 const layers=CORE_SYSTEMS.map(sys=>{
  const memberIds=sysNodeIds.get(sys.id)||[];
  const memberNodes=memberIds.map(id=>allNodes[id]).filter(Boolean);
  // A long task has one resource owner. Its source remains visible in
  // the event, without counting the same sample as two failing systems.
  const sysRows=rows.filter(r=>owner(r)===sys.id);
  const freshRows=sysRows.filter(r=>!['stale','paused'].includes(r.status)&&Number.isSafeInteger(r.at)&&now-r.at<900000);
  const staleCount=sysRows.filter(r=>r.status==='stale'||(Number.isSafeInteger(r.at)&&now-r.at>=900000)).length;
  const failedNodes=memberNodes.filter(n=>n.state==='fail'||n.critical);
  const scoredNodes=memberNodes.filter(n=>n.score!=null);
  const avgConf=memberNodes.length?Math.round(memberNodes.reduce((s,n)=>s+(n.confidence||0),0)/memberNodes.length):0;
  const fullyVerified=memberNodes.length>0&&scoredNodes.length===memberNodes.length&&memberNodes.every(n=>n.credibility==='verified');

  let layerStatus='insufficient';
  if(senseState?.invalid)layerStatus=failedNodes.length||sys.id==='sensing'?'alert':'insufficient';
  else if(senseState?.enabled===false)layerStatus='paused';
  else if(failedNodes.length||freshRows.some(r=>r.status==='alert')||liveSummary.outcomes.some(r=>r.status==='alert'&&owner(r)===sys.id))layerStatus='alert';
  else if(freshRows.some(r=>r.status==='watch'))layerStatus='watch';
  else if(freshRows.some(r=>trendMap.has(r.node+'/'+r.kind)))layerStatus='rising';
  else if(freshRows.some(r=>r.status==='steady'))layerStatus='steady';
  else if(freshRows.some(r=>r.status==='learning'))layerStatus='learning';
  else if(staleCount>0)layerStatus='stale';
  else if(fullyVerified)layerStatus='steady';
  else layerStatus='insufficient';

  const worstLive=[...freshRows].sort((a,b)=>(severityRank[b.status]||0)-(severityRank[a.status]||0)||b.at-a.at)[0];
  let metric='样本不足';
  if(worstLive){
   const label=shortMetric[worstLive.kind]||worstLive.label||worstLive.kind;
   metric=label+' '+fmt(worstLive.last)+' '+worstLive.unit+' · '+learningText(worstLive);
  }else if(failedNodes.length){
   metric='失败 '+failedNodes.length+' / '+memberNodes.length+' 节点';
  }else if(staleCount>0){
   metric='样本不足（'+staleCount+' 项已过期）';
  }else if(scoredNodes.length){
   metric='实测 '+scoredNodes.length+'/'+memberNodes.length+' · 覆盖 '+avgConf+'%'+(fullyVerified?'':'（局部）');
  }

  const branchRank={alert:5,watch:4,rising:3,learning:2,insufficient:1,steady:0,stale:1,paused:0};
  const branches=memberNodes.map(n=>{
   const live=latestForNode.get(n.id);
   const st=n.critical||n.state==='fail'?'alert':live?.status||(n.credibility==='verified'?'steady':'insufficient');
   return {
    id:n.id,label:n.label||n.id,module:n.module||'',status:st,statusLabel:status[st]||st,shape:shapeOf[st]||'○',
    score:n.score,confidence:n.confidence||0,lowConfidence:!!n.lowConfidence,
    measured:n.measured||0,checks:n.checks||0,evidenceLabel:n.evidenceLabel||'缺少直测',
    gapReason:n.gapReason||null,next:n.next||'复查近期变化',
    metric:live?(shortMetric[live.kind]||live.kind)+' '+fmt(live.last)+' '+live.unit:(n.score==null?'样本不足':grade(n)+' · '+n.confidence+'%')
   };
  }).sort((a,b)=>(branchRank[b.status]||0)-(branchRank[a.status]||0)||a.id.localeCompare(b.id));

  return {
   id:sys.id,name:sys.name,desc:sys.desc,
   status:layerStatus,statusLabel:status[layerStatus]||layerStatus,shape:shapeOf[layerStatus]||'○',
   metric,freshCount:freshRows.length,staleCount,nodeCount:memberNodes.length,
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

 const overallState=senseState?.invalid?'invalid':senseState?.enabled===false?'paused'
  :layers.some(l=>l.status==='alert')?'alert'
  :layers.some(l=>l.status==='watch')?'watch'
  :layers.some(l=>l.status==='rising')?'rising'
  :liveSummary.series>0?(liveSummary.trained?'steady':'learning')
  :liveSummary.stale>0?'stale':'insufficient';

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
  const history=section(body,'最近动态','hq-history');
  const screen=add(history,'div',null,'hq-log-screen');
  screen.setAttribute('role','log');
  screen.setAttribute('aria-label','最近动态，新的在前');
  screen.setAttribute('aria-live','polite');
  const checks=section(body,'操作核对','hq-outcomes');
  const checksTitle=checks.children[0],checksRows=add(checks,'div');
  const global=section(body,'本版验证','hq-global');
  let pending=false,timer=0,expiry=0,summary,last='',lastChecks='',stopped=false;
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
   const q=compare(win,data,sample.current),model=statusModel(q,state,sample,now);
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
   const activity=recentActivity(model);
   if(!activity.length){
    add(screen,'p',state.enabled?'暂无近期记录':'观察已暂停','hq-log-empty');return;
   }
   for(const ev of activity){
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
  return {refresh,stop,update(){
   if(doc.hidden||!wrap.isConnected)return;
   if(!summary||Date.now()-summary.at>=60000)refresh();
   else paint();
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
    '归因 '+pct(x.attribution)+'　接受 '+pct(x.acceptance)+'　回退 '+pct(x.regression)+'　拒绝 '+x.rejected+' 项');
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
 return {close,updateActivity(value){activity=value;senseView.update();}};
}
