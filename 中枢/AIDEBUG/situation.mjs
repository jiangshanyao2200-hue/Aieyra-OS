import {createOrderFeed,deliveryView,workspaceOperation} from './order-telemetry.mjs';
import {operationFlow,safeOperations} from '../../核心/OS/Client/Desktop/ui/operation-evidence.mjs';
// AI-CHAIN: hub.sensing -> hub.live | Same bounded local measurements for the on-map display and read-only agent probe. | center | center.module-evidence
import {healthSampleAge,maxHealthRows,measures,monitoredNode,switchDetail} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {safeOutcomes,outcomeAge,outcomeFailure} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {signalSummary} from './node-quality.mjs';

// Each name is a fixed boundary. Adjacent timestamps measure elapsed time,
// including any awaits. They do not attribute CPU time or identify a cause.
const homeStages={
 mount:'装配工作区',programs:'装配输入区',composer:'装配设置',settings:'装配会话',
 agents:'装配桌面',desktop:'装配联系人',contacts:'装配顶栏',dock:'等候初始数据',
 initial:'恢复草稿',draft:'应用外观',appearance:'初始化资料（含等待）',profile:'读取初始状态',
 state:'恢复发送队列',queue:'更新状态栏',scene:'准备首帧',companion:'绘制会话',layout:'完成布局',snapshot:null,
};
export const homeSteps=Object.freeze(Object.keys(homeStages));
function homeTimes(times,since,now,count){
 if(!Array.isArray(times)||times.length!==count)return null;
 let prev=since;
 for(const at of times){
  if(!Number.isSafeInteger(at)||at<=0||at<prev||at>now)return null;
  prev=at;
 }
 return times[0]<times.at(-1)?times:null;
}

// Touching endpoints share no elapsed time. A compact pair can establish
// separation only. Never infer an internal phase from two endpoints.
export function homeTaskWindow(signal,since,now){
 if(signal.node!=='os.home'||signal.kind!=='busy'||signal.unit!=='ms'||
    !Number.isSafeInteger(signal.value)||signal.value<=0||!Number.isSafeInteger(signal.at)||
    signal.at>now||signal.at-signal.value<since)return {};
 const full=signal.homeTimes!==undefined;
 const times=full?homeTimes(signal.homeTimes,since,now,homeSteps.length):homeTimes(signal.homeBounds,since,now,2);
 if(!times)return {};
 const start=signal.at-signal.value;
 if(signal.at<=times[0])return {homePosition:'before',gapMs:times[0]-signal.at};
 if(start>=times.at(-1))return {homePosition:'after',gapMs:start-times.at(-1)};
 if(!full)return {};
 const phases=[];
 for(let i=0;i<homeSteps.length-1;i++){
  const ms=Math.min(signal.at,times[i+1])-Math.max(start,times[i]);
  if(ms>0)phases.push({phase:homeStages[homeSteps[i]],ms});
 }
 return {phases};
}
// Compare elapsed intervals, not causes or CPU time. Offsets from the switch
// endpoint in hundredths of a millisecond preserve fractional callback times
// without subtracting decimal durations from large wall-clock timestamps.
export function switchOverlap(sw,busy,since,now){
 if(!Number.isSafeInteger(since)||since<=0||!Number.isSafeInteger(now)||now<since||
    sw?.kind!=='switch'||!monitoredNode(sw.node))return null;
 const current=row=>row.unit==='ms'&&finite(row.value)&&row.value>0&&row.stale!==true&&
  typeof row.status==='string'&&Object.hasOwn(rank,row.status)&&needsReview(row)&&Number.isSafeInteger(row.at)&&
  row.at<=now&&now-row.at<healthSampleAge&&row.at-since>=row.value;
 const timing=current(sw)&&switchDetail(sw.value,sw.switchTiming);
 if(!timing)return null;
 const hasTask=busy?.kind==='busy'&&sw.node===busy.node&&current(busy)&&Number.isSafeInteger(busy.value);
 const start=-Math.round(sw.value*100),first=-Math.round(timing.secondMs*100);
 function overlap(from,to){
  const left=Math.max(start,(from-sw.at)*100),right=Math.min(0,(to-sw.at)*100);
  if(right<=left)return null;
  return {beforeFirstMs:Math.max(0,Math.min(first,right)-left)/100,
   betweenMs:Math.max(0,right-Math.max(first,left))/100};
 }
 const task=hasTask&&overlap(busy.at-busy.value,busy.at);
 // Reuse complete marks from either row. Older probes may only have the
 // validated endpoints of a disjoint task. Never subdivide those endpoints.
 const window=hasTask?homeTaskWindow(busy,since,now):{};
 const prior=window.homePosition||window.phases?busy.homeTimes??busy.homeBounds:null;
 const own=sw.node==='os.home'&&homeTimes(sw.homeTimes,since,now,homeSteps.length);
 const conflict=own&&prior&&(own[0]!==prior[0]||own.at(-1)!==prior.at(-1)||
  prior.length===homeSteps.length&&prior.some((at,i)=>at!==own[i]));
 const times=conflict?null:own||prior;
 const home=times&&overlap(times[0],times.at(-1));
 if(!task&&!home)return null;
 const phases=[];
 if(home&&times.length===homeSteps.length){
  for(let i=0;i<times.length-1;i++){
   const span=overlap(times[i],times[i+1]);
   if(span)phases.push({phase:homeStages[homeSteps[i]],...span});
  }
 }
 return {
  ...(phases.length?{phases}:{}),
  ...(home?{home:{startAt:times[0],endAt:times.at(-1),...home}}:{}),
  ...(task?{busy:{at:busy.at,...task}}:{}),
 };
}

// Existing consumers ask only for intersections.
export function homeOverlap(signal,since,now){
 return homeTaskWindow(signal,since,now).phases??[];
}

const rank={alert:3,watch:2,learning:1,steady:0};
const priority=r=>Math.max(rank[r.status],r.rising?1.5:0);
const signalOrder=(a,b)=>priority(b)-priority(a)||b.at-a.at;
const needsReview=r=>r.status==='alert'||r.status==='watch'||r.rising===true;
const finite=n=>Number.isFinite(n)&&n>=0&&n<1e7;
export const chipNames={
 'ui.entry':'桌面外壳','os.home':'首页','os.matrix':'工作电脑','os.servers':'服务器','os.matrix-library':'工具库',
 'settings.main':'设置','hub.map':'中枢','workspace.canvas':'工作区','link.canvas':'Link','operations.canvas':'运营',
 'browser.surface':'浏览器','contacts.session':'会话','contacts.groups':'群聊','eyra.pages':'Eyra','code.canvas':'Code'
};
export const shortMetric={input:'输入',frame:'帧 P95',busy:'长任务',switch:'切页',heap:'内存'};
const guide={
 input:'复核输入到下一帧的延时',frame:'回放连续拖动与滚轮',busy:'核查主线程长任务',
 switch:'分别测量冷开、重开',heap:'核查收起后内存回落'
};
// The renderer's start time bounds live evidence. Saved samples still train the baseline.
const monitorStart=(source,now)=>Number.isSafeInteger(source?.outcomeSince)&&source.outcomeSince>0&&source.outcomeSince<=now?source.outcomeSince:0;
// Pausing resets the observation state but intentionally keeps accepted samples.
const trained=r=>r.status!=='learning'&&r.accepted>=8;

// A paused producer may retain its trained baseline and clear the alert
// status while the last value still belongs to the preceding run. A steady
// label alone cannot prove recovery. Preserve explicit alerts and expiry.
function readingStatus(row,since,now){
 if(row.status==='stale'||row.at<since||now-row.at>=healthSampleAge)return 'stale';
 if(row.status!=='steady')return row.status;
 if(row.awaitingSample===true||row.last>=measures[row.kind].threshold||
    finite(row.ceiling)&&row.ceiling>0&&row.last>row.ceiling)return 'learning';
 return 'steady';
}

// Validate once for the chip, status screen and agent. Keep duplicate readings
// for the timeline, and select the newest per series for current state.
export function readings(source,now=Date.now()){
 if(source?.enabled!==true||source.invalid||!Array.isArray(source.rows))return [];
 const since=monitorStart(source,now);
 return source.rows.slice(0,maxHealthRows).filter(r=>r&&monitoredNode(r.node)&&typeof r.kind==='string'&&Object.hasOwn(measures,r.kind)&&finite(r.last)&&
  Number.isSafeInteger(r.at)&&r.at>=0&&r.at<=now&&typeof r.status==='string'&&(r.status==='stale'||Object.hasOwn(rank,r.status)))
 .map(r=>{
  const n=Number.isSafeInteger(r.n)&&r.n>=0?r.n:null;
  const status=readingStatus(r,since,now);
  const timing=r.kind==='switch'&&status!=='stale'&&switchDetail(r.last,r.switchTiming);
  return {node:r.node,kind:r.kind,last:r.last,unit:measures[r.kind].unit,at:r.at,
   label:measures[r.kind].label,
   n,anomalies:n!==null&&Number.isSafeInteger(r.anomalies)&&r.anomalies>=0&&r.anomalies<=n?r.anomalies:null,
   status,...(timing?{switchTiming:timing}:{}),
   accepted:Number.isInteger(r.accepted)&&r.accepted>=0&&r.accepted<=32?r.accepted:0,
   ceiling:finite(r.ceiling)?r.ceiling:null,median:finite(r.median)?r.median:null,
   recent:Array.isArray(r.recent)&&r.recent.length===8&&r.recent.every(finite)?r.recent:[]};
 })
 .sort((a,b)=>b.at-a.at||(rank[b.status]??-1)-(rank[a.status]??-1));
}
// Missing measurements and a paused monitor call for different actions.
// Only fixed guidance and a bounded count can leave this projection.
export function senseNotice(report){
 const state=report?.state;
 switch(state){
  case 'stale':{
   const n=report.stale;
   const counted=report.series===0&&report.entries===0&&Number.isSafeInteger(n)&&n>0&&n<=maxHealthRows;
   return {state,...(counted?{expiredSeries:n}:{}),
    summary:counted?n+' 组性能样本已过期':'近期采样或操作回执已过期',
    next:'等待同版新交互，按原始采样时间复核，过期不能证明恢复'};
  }
  case 'paused':return {state,summary:'性能监测已暂停',next:'保留暂停设置，待用户恢复监测后再核对新样本'};
  case 'invalid':return {state,summary:'监测记录无效',next:'核对记录格式和版本，保留现有数据'};
  case 'unavailable':return {state,summary:'未取得桌面感知读数',next:'核对当前桌面及只读探针是否就绪'};
  case 'waiting':return {state,summary:'正在等待交互样本',next:'等待新的实际操作后按需读取'};
  case 'offline':return {state,summary:'未发现在线桌面实例',next:'待日常桌面上线后再核对'};
  default:return null;
 }
}

// Project only documented fields. The probe never receives text, an event
// log, a URL, a process list, a screenshot or the series of training samples.
function operationStart(source,now){
 const since=source?.operationSince;
 return Math.max(monitorStart(source,now),Number.isSafeInteger(since)&&since>0?since:0);
}
// Keep each source in its own lane. The home renderer cannot attest Link or
// Workspace by providing their scenario names in its own transcript.
function collectOperations(source,activity,now){
 const since=operationStart(source,now),station=activity?.link?.operation;
 const rows=safeOperations(source.operations,now,since).filter(row=>row.scenario==='eyra.turn').slice(0,6);
 if(station?.scenario==='link.station')rows.push(station);
 const order=workspaceOperation(activity?.orders,now);
 if(order)rows.push(order);
 return safeOperations(rows,now,since);
}
export function measurementSnapshot(source,now=Date.now(),activity){
 const enabled=source?.enabled===true&&!source.invalid;
 const history=readings(source,now),recent=new Set(),seen=new Set(),current=[];
 let stale=0,learning=0;
 for(const r of history){
  const key=r.node+'/'+r.kind;
  if(seen.has(key))continue;
  seen.add(key);
  current.push(r);
  if(r.status==='stale'){stale++;continue;}
  recent.add(r.node);
  if(!trained(r))learning++;
 }
 const {trends}=signalSummary({nodes:[...recent].map(id=>({id}))},current,now);
 const trendKeys=new Set(trends.map(t=>t.node+'/'+t.kind));
 const rows=current.filter(r=>r.status!=='stale').map(r=>({
  node:r.node,kind:r.kind,unit:r.unit,at:r.at,value:r.last,status:r.status,
  ...(r.switchTiming?{switchTiming:r.switchTiming}:{}),
  samples:r.accepted,threshold:r.ceiling,baseline:trained(r)?r.median:null,
  rising:trendKeys.has(r.node+'/'+r.kind)
 }));
 const sorted=rows.sort(signalOrder);
 const since=monitorStart(source,now);
 const busy=rows.find(r=>r.node==='os.home'&&r.kind==='busy');
 if(busy&&source.homeTimes){
  // Only a complete validated startup can produce bounds for the agent.
  const {phases,homePosition}=homeTaskWindow({...busy,homeTimes:source.homeTimes},since,now);
  if(phases)busy.homeTimes=source.homeTimes.slice();
  else if(homePosition)busy.homeBounds=[source.homeTimes[0],source.homeTimes.at(-1)];
 }
 // Carry one copy of the fixed markers only if the switch intersects
 // startup. A non-actionable busy row can be omitted by forAgent.
 if(source?.homeTimes&&!(busy?.homeTimes&&needsReview(busy))){
  const sw=rows.find(r=>r.node==='os.home'&&r.kind==='switch'&&r.switchTiming&&needsReview(r));
  const times=sw&&homeTimes(source.homeTimes,since,now,homeSteps.length);
  if(times&&sw.value>0&&sw.at-since>=sw.value&&sw.at>times[0]&&sw.at-times.at(-1)<sw.value)
   sw.homeTimes=times.slice();
 }
 const outcomes=enabled?safeOutcomes(source.outcomes,monitoredNode,now).map(r=>({...r,
  status:r.at<since||now-r.at>=outcomeAge?'stale':outcomeFailure(r.kind,r.result)?'alert':r.result,
 })).sort((a,b)=>b.at-a.at):[];
 const issues=outcomes.filter(r=>r.status==='alert');
 const operations=enabled?collectOperations(source,activity,now):[];
 const breaks=operations.filter(row=>row.failed);
 const alerts=issues.length+breaks.length+rows.filter(t=>t.status==='alert').length,watches=rows.filter(t=>t.status==='watch').length;
 const state=source?.invalid?'invalid':!source?'unavailable':!enabled?'paused':issues.length||breaks.length?'alert':!rows.length?!operations.length&&(stale||outcomes[0]?.status==='stale')?'stale':'waiting':
  alerts?'alert':watches?'watch':trends.length?'rising':learning===rows.length?'learning':'steady';
 const first=rows[0];
 const summary={schema:'aieyra.hub.sense/1',state,at:now,
  focus:enabled&&monitoredNode(source.current)?source.current:null,
  entries:recent.size,series:rows.length,trained:rows.length-learning,stale,alerts,watches,rising:trends.length,
  next:!enabled?'':issues.length?outcomeGuide[issues[0].kind]:!first?'等待交互样本':priority(first)>1?guide[first.kind]:learning?'积累各入口的正常样本':'继续按交互观察',
  outcomes,signals:sorted,...(operations.length?{operations}:{})};
 const notice=senseNotice(summary);
 if(notice)summary.next=notice.next;
 if(breaks.length)summary.next=operationFlow(breaks[0],now).verify;
 return {summary,history,current,trends};
}
export const outcomeGuide={conversation:'核对首页同一轮消息和最终回复的显示',usage:'复核统计面板开合与归属',bell:'复核通知面板开合',drag:'复核拖动后窗口的位置',
 navigation:'比对入口、目标页面和最终可见区域',controls:'核对当前程序的同组按钮、圆角和遮挡',layout:'复核对应弹层的边界与可读宽度',dock:'复核顶栏同组图标的尺寸和对齐',tool:'核对本轮工具回执和实际结果',connection:'复核主进程状态请求与响应'};
export const outcomeTitles={conversation:'首页对话',usage:'统计',bell:'铃铛',drag:'拖窗',navigation:'程序切换',controls:'同组控件',layout:'面板排版',dock:'顶栏对齐',tool:'程序工具',connection:'中枢连接'};
export function outcomeText(row){
 const label=outcomeTitles[row.kind];
 const success={conversation:'同一轮消息和最终回复均已在前台显示',connection:'中枢通信正常',tool:'工具已回执',navigation:'目标页已显示',controls:'同组控件已对齐',layout:'面板未越界',dock:'顶栏已对齐',drag:'窗口已移动'};
 if(row.result==='ok'&&Object.hasOwn(success,row.kind))return success[row.kind];
 return ({route:'点'+label+'后页面跳走了',flicker:label+'反复开合',unchanged:label+'没有按预期开合',
  owner:'统计显示了别的程序',residual:label+'面板没有收起',
  unreachable:'无法读取运行状态',failed:'工具执行失败',unconfirmed:'工具结果待核对',wrong:'未到达目标页',hidden:'目标页未显示',empty:'页面已开，内容没显示',
  overlap:'按钮互相遮挡',uneven:'同组按钮大小不一',misaligned:'同组按钮错位',corners:'按钮圆角不一致',outside:'面板超出窗口',clipped:'面板内容被截断',
  offset:'顶栏按钮错位',size:'顶栏按钮大小不一',stuck:'顶栏拖不动',unknown:'未能确认结果',ok:label+'开关已切换'})[row.result];
}
export function situation(source,now=Date.now()){
 return measurementSnapshot(source,now).summary;
}
export function forAgent(snapshot,now=Date.now(),activity){
 // Keep exactly one headline per entry for existing desktop consumers.
 // Additional findings use the same filtered projection, never raw rows.
 const data=measurementSnapshot(snapshot,now,activity).summary,list=[],additional=[],nodes=new Set();
 for(const item of data.signals){
  if(nodes.has(item.node)){
   if(needsReview(item))additional.push(item);
   continue;
  }
  nodes.add(item.node);list.push(item);
 }
 data.signals=list;
 if(additional.length)data.additionalSignals=additional;
 const issue=data.outcomes.find(r=>r.status==='alert');
 if(issue?.kind==='navigation'&&issue.from)data.next=chipNames[issue.from]+' → '+chipNames[issue.node]+' · '+outcomeText(issue);
 return data;
}

// Only on demand. The desktop emits at most one row per node and metric.
// An optional companion cannot create a new node or replace its headline.
export function agentSignals(report,now=Date.now(),since=0){
 const limit=96;
 const main=Array.isArray(report?.signals)?report.signals.slice(0,limit):[];
 const extra=report?.additionalSignals;
 if(!Array.isArray(extra)||!extra.length||main.length>=limit||
    report.schema!=='aieyra.hub.sense/1'||!['alert','watch','rising'].includes(report.state)||
    !Number.isSafeInteger(report.at)||report.at>now)return main;
 const current=r=>r&&monitoredNode(r.node)&&typeof r.kind==='string'&&Object.hasOwn(measures,r.kind)&&
  r.unit===measures[r.kind].unit&&finite(r.value)&&typeof r.status==='string'&&Object.hasOwn(rank,r.status)&&
  r.stale!==true&&needsReview(r)&&Number.isSafeInteger(r.at)&&r.at>0&&r.at>=since&&r.at<=report.at&&now-r.at<healthSampleAge;
 const heads=new Map(),keys=new Set(),active=[],other=[];
 for(const row of main){
  if(current(row)){heads.set(row.node,row);active.push(row);}
  else other.push(row);
  if(typeof row?.node==='string'&&typeof row.kind==='string')keys.add(row.node+'/'+row.kind);
 }
 const additions=[];
 for(const row of extra.slice(0,limit)){
  if(!current(row))continue;
  const head=heads.get(row.node),key=row.node+'/'+row.kind;
  if(!head||keys.has(key)||signalOrder(head,row)>0)continue;
  keys.add(key);additions.push(row);
  if(main.length+additions.length===limit)break;
 }
 if(!additions.length)return main;
 // Preserve malformed primary rows for the caller's existing gap accounting.
 return active.concat(additions).sort(signalOrder).concat(other);
}

// Explicit live reads only. No order identifier, file, prompt or retained
// project status is sent to a station, even when the workspace is not visible.
export async function withDelivery(report,read,source){
 if(!read||['invalid','paused','unavailable','offline'].includes(report.state))return report;
 let orders;
 const feed=createOrderFeed(read,v=>{orders=v;});
 try{await feed.start();}finally{feed.stop();}
 if(!orders?.state)return report;
 const proof=deliveryView(orders);
 const delivery=proof||{title:orders.state,active:orders.active,waiting:orders.waiting,
  tone:orders.waiting||orders.state==='记录待核验'?'watch':'quiet'};
 const data={...report,delivery};
 const operation=workspaceOperation(orders,report.at);
 if(operation&&operation.startedAt>=operationStart(source,report.at)){
  data.operations=safeOperations([...(report.operations||[]),operation],report.at);
  if(data.state==='stale')data.state='waiting';
 }
 if(['watch','bad'].includes(delivery.tone)){
  if(!report.outcomes?.some(r=>r.status==='alert'))data.next=delivery.hint||'核对当前项目原有绘图回执';
  if(delivery.tone==='bad'){data.alerts++;data.state='alert';}
  else{data.watches++;if(data.state!=='alert')data.state='watch';}
 }
 return data;
}

// The map follows the last interaction. The diagnostic list continues to
// prioritise risk. Never let an older task or a same-frame memory sample
// hide the user's latest responsive input for the next fifteen minutes.
export function momentDeck(signals,now){
 const items=[],seen=new Set();
 const weight=r=>(r.status==='alert'?9:r.status==='watch'?6:r.rising?3:0)+(r.kind==='heap'?-1:1);
 const ranked=signals.slice().sort((a,b)=>b.at-a.at||weight(b)-weight(a));
 for(const item of ranked){
  if(seen.has(item.node)||items.length&&now-item.at>30000)continue;
  if(item.kind==='heap'&&!['watch','alert'].includes(item.status)&&!item.rising&&
     ranked.some(r=>r.node===item.node&&r.kind!=='heap'&&Math.abs(r.at-item.at)<=1100))continue;
  seen.add(item.node);
  items.push(item);
  if(items.length===3)break;
 }
 return items;
}

// Wording is a projection of the measured event. Keep the clauses small
// enough to reflow independently on either side of the central icon.
export function describeMoment(item,state){
 if(!item){
  if(state==='paused')return ['我暂停了学习','随时可以继续'];
  if(state==='invalid')return ['上次的记录读不了','我先暂停了学习'];
  if(state==='stale')return ['上次操作过去有一会儿了','我在等新的变化'];
  if(state==='unavailable')return ['还没连上主窗口','等连接恢复再看看'];
  return ['我在留意画面变化','等你开始操作'];
 }
 const place=chipNames[item.node],issue=['alert','watch'].includes(item.status);
 const ready=item.baseline!=null;
 switch(item.kind){
  case 'busy':
   return [place+'处理任务时',item.value>=320?'画面停顿了一下':'画面有点不连贯'];
  case 'frame':
   return ['上次操作'+place+'时',issue?'画面有点卡顿':item.rising?'画面渐渐慢了下来':item.value<=24?'画面很流畅':'我在留意画面变化'];
  case 'switch':
   return ['上次打开'+place+'时',issue?(ready?'比平时慢了一些':'等了一会儿才显示'):item.rising?'最近打开得慢了些':item.value<=110?'画面很快就出现了':ready?'和往常差不多':'我在熟悉它的速度'];
  case 'heap':
   return ['我看了下内存占用',issue?(ready?'用得比平时多':'占用有点高'):item.rising?'最近用得越来越多':ready?'变化不大':'我在熟悉平时的用量'];
  default:
   return ['在'+place+'操作时',issue?'这次反应有点慢':item.rising?'最近反应慢了些':item.value<=32?'响应很快':ready?'反应和平时差不多':'我在熟悉它的速度'];
 }
}

// Observe actual status and revision replies. A successful revision cannot
// repair an unanswered status request. This adds no requests or idle timer.
export function hubConnection(publish){
 const misses=new Map();
 let last='',reported=0;
 return (channel,success,now=Date.now())=>{
  if(channel!=='status'&&channel!=='revision')return;
  misses.set(channel,success?0:Math.min(2,(misses.get(channel)||0)+1));
  const failed=[...misses.values()].some(n=>n>=2);
  if(!failed&&(!success||[...misses.values()].some(Boolean)))return;
  const result=failed?'unreachable':'ok';
  if(last===result&&now-reported<60000)return;
  publish(result);
  last=result;reported=now;
 };
}
