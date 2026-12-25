import {createOrderFeed,deliveryView} from './order-telemetry.mjs';
// AI-CHAIN: hub.sensing -> hub.live | Same bounded local measurements for the on-map display and read-only agent probe. | center | center.module-evidence
import {measures,monitoredNode} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {safeOutcomes,outcomeAge,outcomeFailure} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {signalSummary} from './node-quality.mjs';

const rank={alert:3,watch:2,learning:1,steady:0};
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
// Validate once for the chip, status screen and agent. Keep duplicate readings
// for the timeline, and select the newest per series for current state.
export function readings(source,now=Date.now()){
 if(source?.enabled!==true||source.invalid||!Array.isArray(source.rows))return [];
 return source.rows.slice(0,96).filter(r=>r&&monitoredNode(r.node)&&typeof r.kind==='string'&&Object.hasOwn(measures,r.kind)&&finite(r.last)&&
  Number.isSafeInteger(r.at)&&r.at>=0&&r.at<=now&&typeof r.status==='string'&&(r.status==='stale'||Object.hasOwn(rank,r.status)))
 .map(r=>({node:r.node,kind:r.kind,last:r.last,unit:measures[r.kind].unit,at:r.at,
  label:measures[r.kind].label,
  n:Number.isSafeInteger(r.n)&&r.n>=0?r.n:null,anomalies:Number.isSafeInteger(r.anomalies)&&r.anomalies>=0&&r.anomalies<=r.n?r.anomalies:null,
  status:now-r.at>=900000?'stale':r.status,
  accepted:Number.isInteger(r.accepted)&&r.accepted>=0&&r.accepted<=32?r.accepted:0,
  ceiling:finite(r.ceiling)?r.ceiling:null,median:finite(r.median)?r.median:null,
  recent:Array.isArray(r.recent)&&r.recent.length===8&&r.recent.every(finite)?r.recent:[]}))
 .sort((a,b)=>b.at-a.at||(rank[b.status]??-1)-(rank[a.status]??-1));
}
// Project only documented fields. The probe never receives text, an event
// log, a URL, a process list, a screenshot or the series of training samples.
export function measurementSnapshot(source,now=Date.now()){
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
  if(r.accepted<8)learning++;
 }
 const {trends}=signalSummary({nodes:[...recent].map(id=>({id}))},current,now);
 const trendKeys=new Set(trends.map(t=>t.node+'/'+t.kind));
 const rows=current.filter(r=>r.status!=='stale').map(r=>({
  node:r.node,kind:r.kind,unit:r.unit,at:r.at,value:r.last,status:r.status,
  samples:r.accepted,threshold:r.ceiling,baseline:r.accepted>=8?r.median:null,
  rising:trendKeys.has(r.node+'/'+r.kind)
 }));
 const priority=r=>Math.max(rank[r.status],r.rising?1.5:0);
 const sorted=rows.sort((a,b)=>priority(b)-priority(a)||b.at-a.at);
 const since=Number.isSafeInteger(source?.outcomeSince)&&source.outcomeSince<=now?source.outcomeSince:0;
 const outcomes=enabled?safeOutcomes(source.outcomes,monitoredNode,now).map(r=>({...r,
  status:r.at<since||now-r.at>=outcomeAge?'stale':outcomeFailure(r.kind,r.result)?'alert':r.result,
 })).sort((a,b)=>b.at-a.at):[];
 const issues=outcomes.filter(r=>r.status==='alert');
 const alerts=issues.length+rows.filter(t=>t.status==='alert').length,watches=rows.filter(t=>t.status==='watch').length;
 const state=source?.invalid?'invalid':!source?'unavailable':!enabled?'paused':issues.length?'alert':!rows.length?stale||outcomes[0]?.status==='stale'?'stale':'waiting':
  alerts?'alert':watches?'watch':trends.length?'rising':learning===rows.length?'learning':'steady';
 const first=rows[0];
 const summary={schema:'aieyra.hub.sense/1',state,at:now,
  focus:enabled&&monitoredNode(source.current)?source.current:null,
  entries:recent.size,series:rows.length,trained:rows.length-learning,stale,alerts,watches,rising:trends.length,
  next:!enabled?'':issues.length?outcomeGuide[issues[0].kind]:!first?'等待交互样本':priority(first)>1?guide[first.kind]:learning?'积累各入口的正常样本':'继续按交互观察',
  outcomes,signals:sorted};
 return {summary,history,current,trends};
}
export const outcomeGuide={usage:'复核统计面板开合与归属',bell:'复核通知面板开合',drag:'复核拖动后窗口的位置',
 navigation:'比对入口、目标页面和最终可见区域',controls:'核对当前程序的同组按钮、圆角和遮挡',layout:'复核对应弹层的边界与可读宽度',dock:'复核顶栏同组图标的尺寸和对齐',tool:'核对本轮工具回执和实际结果',connection:'复核主进程状态请求与响应'};
export const outcomeTitles={usage:'统计',bell:'铃铛',drag:'拖窗',navigation:'程序切换',controls:'同组控件',layout:'面板排版',dock:'顶栏对齐',tool:'程序工具',connection:'中枢连接'};
export function outcomeText(row){
 const label=outcomeTitles[row.kind];
 const success={connection:'中枢通信正常',tool:'工具已回执',navigation:'目标页已显示',controls:'同组控件已对齐',layout:'面板未越界',dock:'顶栏已对齐',drag:'窗口已移动'};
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
export function forAgent(snapshot,now=Date.now()){
 const data=situation(snapshot,now),list=[],nodes=new Set();
 for(const item of data.signals){
  if(nodes.has(item.node))continue;
  nodes.add(item.node);list.push(item);
 }
 data.signals=list;
 const issue=data.outcomes.find(r=>r.status==='alert');
 if(issue?.kind==='navigation'&&issue.from)data.next=chipNames[issue.from]+' → '+chipNames[issue.node]+' · '+outcomeText(issue);
 return data;
}

// Explicit live reads only. No order identifier, file, prompt or retained
// project status is sent to a station, even when the workspace is not visible.
export async function withDelivery(report,read){
 if(!read||['invalid','paused','unavailable','offline'].includes(report.state))return report;
 let orders;
 const feed=createOrderFeed(read,v=>{orders=v;});
 try{await feed.start();}finally{feed.stop();}
 if(!orders?.state)return report;
 const proof=deliveryView(orders);
 const delivery=proof||{title:orders.state,active:orders.active,waiting:orders.waiting,
  tone:orders.waiting||orders.state==='记录待核验'?'watch':'quiet'};
 const data={...report,delivery};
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
