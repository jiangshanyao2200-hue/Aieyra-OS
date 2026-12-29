import {formatFreshness,programMoments} from './insights.mjs';
import {deliveryView} from './order-telemetry.mjs';
import {element as el,mountLibraryPreview} from './library-preview.mjs';

const FRESH_MS=900000;
const HOST_FRESH_MS=5*60*1000;
const REQUEST_FRESH_MS=24*60*60*1000;
const MAX_FUTURE_SKEW_MS=60000;
const REQUEST_TELEMETRY_NODES=new Set(['core.provider','core.codec','core.usage','api.models','api.providers','api.records','topbar.usage','hub.runtime-telemetry']);
const HOST_TELEMETRY_NODES=new Set(['core.storage','hub.desktop-host']);
function parseTime(v){
 if(Number.isSafeInteger(v)&&v>0)return v;
 if(typeof v==='string'&&v.trim()){
  const ms=Date.parse(v);
  if(Number.isFinite(ms)&&ms>0)return ms;
 }
 return null;
}
function isExpiredAt(ts,now,explicitStale=false){
 return explicitStale===true||(ts!==null&&(ts>now||now-ts>=FRESH_MS));
}
function finiteCount(n){return Number.isSafeInteger(n)&&n>=0?n:null;}
function finiteMetric(n){return typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;}
function finitePct(n){return typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100?Math.round(n*10)/10:null;}

// Diagrams describe a route. Counts and bars only come from the current snapshot.
const marks={
 inbox:'M3 12l3-8h12l3 8v7H3zM3 12h5l2 3h4l2-3h5M12 1v9m-3-3 3 3 3-3',
 engine:'M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 store:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0Zm0 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
 question:'M5 18H3V4h18v14h-9l-5 4v-4H5ZM9 9a3 3 0 1 1 4 3q-1 .3-1 1m0 2v.1',
 reply:'M3 4h18v14h-4v4l-5-4H3ZM7 9h10M7 13h6',
 team:'M5 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0ZM2 20a7 5 0 0 1 14 0M16 4a4 4 0 0 1 0 8m2 3a5 5 0 0 1 4 5',
 type:'M3 19 9 4l6 15M5 14h8m8 5v-7a3 3 0 0 0-5-2m5 4h-3a2.5 2.5 0 1 0 3 4',
 desktop:'M3 4h18v13H3ZM12 17v3m-4 0h8',
 motion:'M3 7h5m-6 5h4m-3 5h5m1-5a6 6 0 1 0 12 0 6 6 0 1 0-12 0Z',
 image:'M3 4h18v16H3ZM3 17l6-6 6 6m-2-2 4-4 4 4m-8-7a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
 hub:'M8 3h8v5H8ZM12 8v4M5 16v-4h14v4M2 16h6v5H2Zm14 0h6v5h-6Z',
 browser:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20',
 home:'M2 11 12 3l10 8m-18-1v11h6v-7h4v7h6V10',
 settings:'M3 7h3m6 0h9M3 17h9m6 0h3M6 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0Zm6 10a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z',
 workspace:'M3 5h18v13H3ZM5 21h14M7 9h6m-6 4h10',
 operations:'M3 20h18m-16-4v-4m7 4V4m7 12V8',
 link:'M10 14a4 4 0 0 1 0-6l4-4a4.2 4.2 0 0 1 6 6l-2 2m-4-2a4 4 0 0 1 0 6l-4 4a4.2 4.2 0 0 1-6-6l2-2',
};
function glyph(doc,key){
 const ns='http://www.w3.org/2000/svg',icon=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
 icon.setAttribute('class','hv-mark');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
 path.setAttribute('d',marks[key]||marks.hub);icon.append(path);
 return icon;
}
function heading(doc,title,detail='',tone=''){
 const line=el(doc,'div','hv-heading'),info=el(doc,'span','',detail);
 info.dataset.tone=tone;
 line.append(el(doc,'span','',title),info);
 return line;
}
function indicators(doc,values){
 const row=el(doc,'div','hv-kpi-row');
 for(const [value,label,icon,tone=''] of values){
  const item=el(doc,'div','hv-kpi');
  item.dataset.tone=tone;
  if(icon)item.append(glyph(doc,icon));
  item.append(el(doc,'strong','',value??'—'),el(doc,'span','',label));
  row.append(item);
 }
 return row;
}
function processSample(doc,dialog){
 const list=el(doc,'div','hv-pipe');
 const steps=dialog?[['question','提问'],['engine','思考'],['reply','回复']]:
  [['inbox','收到任务'],['engine','处理'],['store','保存']];
 for(const [key,name] of steps){
  const step=el(doc,'div','hv-pipe-step');
  step.append(glyph(doc,key),el(doc,'strong','',name));list.append(step);
 }
 return list;
}
function core(doc,view,dialog,getNow){
 const title=heading(doc,'流程示意'),detail=title.lastElementChild;
 view.append(title,processSample(doc,dialog));
 return ({tasks,running,stale,taskSampledAt}={})=>{
  const now=getNow();
  const taskAt=parseTime(taskSampledAt);
  const expired=isExpiredAt(taskAt,now,stale===true);
  if(expired){
   detail.dataset.tone='watch';
   detail.textContent=taskAt&&taskAt<=now?'采样'+formatFreshness(taskAt,now,{stale:true}):'采样已过期';
   return;
  }
  if(dialog){
   detail.dataset.tone=running?'good':'';
   detail.textContent=running?'有任务进行中':'';
   return;
  }
  const parts=[];
  if(tasks?.running)parts.push(tasks.running+' 项进行中');
  if(tasks?.queued)parts.push(tasks.queued+' 项排队');
  if(tasks?.cancelling)parts.push(tasks.cancelling+' 项取消中');
  const stamp=taskAt&&taskAt<=now?' · '+formatFreshness(taskAt,now):'';
  if(parts.length){
   detail.dataset.tone=tasks?.running?'good':'';
   detail.textContent=parts.join(' · ')+stamp;
  }else if(running===true){
   detail.dataset.tone='good';detail.textContent='有任务进行中'+stamp;
  }else if(running===false){
   detail.dataset.tone='';detail.textContent='空闲'+stamp;
  }else{
   detail.dataset.tone='';detail.textContent='缺测（暂无任务快照）';
  }
 };
}
function topbar(doc,view){
 const list=el(doc,'div','hv-dock'),dock=doc.getElementById('desktop-dock');
 for(const b of dock?.querySelectorAll('button')||[]){
  if(!b.checkVisibility())continue;
  const label=b.getAttribute('aria-label')||b.title;
  if(!label)continue;
  const item=el(doc,'div','hv-app'),key=b.dataset.viewKey||b.id.slice(5);
  if(b.getAttribute('aria-current')==='page'||b.getAttribute('aria-expanded')==='true')item.dataset.current='true';
  item.append(glyph(doc,key),el(doc,'span','',label));list.append(item);
 }
 if(!list.childElementCount)view.append(heading(doc,'独立窗口'));
 if(list.childElementCount)view.append(list);
 else view.append(glyph(doc,'desktop'));
}
function settings(doc,view){
 const win=doc.defaultView;
 const minimal=doc.body.classList.contains('reduce-motion')||win.matchMedia('(prefers-reduced-motion:reduce)').matches;
 view.append(indicators(doc,[
  [win.getComputedStyle(doc.body).fontSize,'正文字号','type'],
  [Math.round(win.devicePixelRatio*100)+'%','像素比例','desktop'],
  [minimal?'已减少':'标准','动效','motion'],
 ]));
}
// Count only the complete directory seen by this seat. A visible directory
// entry alone cannot establish a new join, presence, or current work.
function growthParticipants(doc,view,getNow){
 const labels={signedOut:'登录后查看',disabled:'服务未启用',seatChanged:'席位已变更',offline:'目录暂不可用',
  partial:'正在读取其余成员',unknown:'打开生长页后采样',stale:'采样已过期'};
 let previous;
 return ({growthObservation:s}={})=>{
  const now=getNow(),at=parseTime(s?.observedAt);
  let state=Object.hasOwn(labels,s?.state)||s?.state==='live'?s.state:'unknown';
  if(state==='live'&&(!at||at>now||now-at>=20000))state='stale';
  else if(['partial','offline','seatChanged','disabled'].includes(state)&&at!==null&&(at>now||now-at>=20000))state='stale';
  if(state==='live'&&(!['visible','joined','joinUnknown','online','active','expired','offline','unknown'].every(k=>Number.isSafeInteger(s[k])&&s[k]>=0)
    ||s.joined+s.joinUnknown>s.visible||s.online+s.offline+s.unknown!==s.joined||s.active>s.online||s.expired>s.joined-s.active))state='unknown';
  const live=state==='live';
  const values=live?[s.joined,s.online,s.active,s.visible,s.joinUnknown,s.offline,s.unknown,s.expired,at]:[];
  const sig=state+'|'+values.join('|');
  if(sig===previous)return;
  previous=sig;
  const detail=live?'已读目录 · '+new Date(at).toLocaleTimeString('zh-CN',{hour12:false}):labels[state];
  view.replaceChildren(heading(doc,'共创协作',detail,live?'':state==='offline'||state==='stale'?'watch':''),
   indicators(doc,[[live?s.joined:null,'参与共创'],[live?s.online:null,'在线'],[live?s.active:null,'在线且工作中']]));
  if(live){
   const parts=['目录可见 '+s.visible,'离线 '+s.offline];
   if(s.joinUnknown)parts.push('参与情况未知 '+s.joinUnknown);
   if(s.unknown)parts.push('在线状态未知 '+s.unknown);
   if(s.expired)parts.push('工作租期已过 '+s.expired);
   view.append(el(doc,'div','hv-note',parts.join(' · ')));
  }
 };
}
function contacts(doc,view){
 const groups=el(doc,'div','hv-groups');
 for(const name of ['艾拉团队','Aieyra OS 共创']){
  const item=el(doc,'div','hv-group');
  item.append(glyph(doc,'team'),el(doc,'strong','',name));groups.append(item);
 }
 view.append(groups);
}
function studio(doc,view,{orders,stale}={},getNow){
 const now=getNow();
 const d=deliveryView(orders);
 if(d){
  const body=el(doc,'div','hv-pipe hv-delivery');
  body.dataset.stage=d.stage;
  const located=d.checked||d.stage==='original';
  const removed=['detached','recycled'].includes(d.stage);
  const steps=[
   ['inbox',d.iris?'Iris 已出图':'服务回执',d.stage==='receipt'?'quiet':'good'],
   ['image',located?d.otherVersion?'其他版本':'画布已存':removed?'已移出':d.stage==='mismatch'?'版本不符':'落位待核',located?'good':d.tone],
   ['store',d.checked?'原图完整':d.stage==='original'?'原图异常':'原图未核',d.checked?'good':d.stage==='original'?'bad':'quiet']
  ];
  for(const [key,label,tone] of steps){
   const step=el(doc,'div','hv-pipe-step');step.dataset.tone=tone;
   step.append(glyph(doc,key),el(doc,'strong','',label));body.append(step);
  }
  const line=heading(doc,'上次绘图',d.title,d.tone);
  line.title=d.hint;
  view.replaceChildren(line,body);
  return;
 }
 const state=orders?.state,unknown=!orders||state==='记录待核验';
 const failedAt=state==='失败'?parseTime(orders?.failedAt):null;
 const failExpired=state==='失败'&&failedAt!==null&&(failedAt>now||now-failedAt>=FRESH_MS);
 const last=['已完成','失败','已取消'].includes(state);
 const headline=stale&&!orders?'采样已过期':
  failExpired?'上次失败（'+formatFreshness(failedAt,now,{stale:true})+'）':
  state==='失败'&&failedAt?'上次失败 · '+formatFreshness(failedAt,now):
  last?'上次'+state:orders?(state||'暂无回执'):'缺测（暂无回执）';
 const tone=stale&&!orders?'watch':failExpired?'watch':state==='失败'?'bad':unknown||orders?.waiting?'watch':state==='已完成'?'good':'';
 const body=el(doc,'div','hv-studio');
 body.append(glyph(doc,'image'),indicators(doc,[
  [unknown?null:orders.active,'执行中'],[unknown?null:orders.waiting,'待核对','',orders?.waiting?'watch':''],
 ]));
 view.replaceChildren(heading(doc,'当前项目绘图',headline,tone),body);
}
function linkDetail(doc,view,id,data,getNow){
 const now=getNow();
 const sharing=id==='link.sharing',online=data?.office==='online',offline=data?.office==='offline';
 const observedAt=parseTime(data?.observedAt);
 const expired=!data?.isolated&&isExpiredAt(observedAt,now);
 const modes=data?.channels||{};
 const known=online&&!expired&&Number.isSafeInteger(data.members);
 const instant=known?modes.realtime||0:null;
 const fallback=known?(modes.turn_end||0)+(modes.manual||0)+(modes.on_demand||0):null;
 const unknown=known?Math.max(0,data.members-instant-fallback):null;
 const blocking=data?.perception?.blocking||{};
 const blockedTasks=finiteCount(blocking.tasks)??0;
 const expiredWithWork=finiteCount(blocking.expiredWithWork)??0;
 const staleAck=finiteCount(blocking.staleAck)??0;
 const over600Seats=finiteCount(data?.perception?.awaitingAck?.over600Seats)??0;
 const issueCount=finiteCount(data?.issues);
 const totalAttention=issueCount===null&&!blockedTasks&&!expiredWithWork&&!staleAck&&!over600Seats?null:
  (issueCount??0)+blockedTasks+expiredWithWork+staleAck+over600Seats;
 const stamp=observedAt&&observedAt<=now?' · '+formatFreshness(observedAt,now,{stale:false}):'';
 const label=data?.isolated?'隔离窗口':
  expired?'采样已过期'+stamp:
  offline?'办公室离线'+stamp:
  online&&expiredWithWork?'持活任务失联（'+expiredWithWork+'）'+stamp:
  online&&over600Seats?'未签收超 600 秒（'+over600Seats+' 席）'+stamp:
  online&&(blockedTasks||staleAck||(issueCount??0)>0)?'存在阻塞/待处理'+stamp:
  online?'当前项目'+stamp:
  '缺测（待确认）';
 const tone=data?.isolated?'':
  expired?'watch':
  offline||expiredWithWork?'bad':
  online&&(over600Seats||blockedTasks||staleAck||(issueCount??0)>0)?'watch':
  online?'good':'';
 view.replaceChildren(heading(doc,sharing?'项目动态':'接收方式',label,tone),
  indicators(doc,sharing?[
   [expired?null:data?.tasks,'进行中','motion'],
   [expired?null:data?.reservations,'认领','team'],
   [expired?null:totalAttention,'待关注','inbox',expiredWithWork?'bad':totalAttention?'watch':'']
  ]:[
   [instant,'实时','motion',instant?'good':''],
   [fallback,'按需收取','inbox'],
   [unknown,'待确认','link',unknown?'watch':'']
  ]));
}
function office(doc,view,{link,service,stale,linkObservedAt,loading}={},getNow){
 const now=getNow();
 const observedAt=parseTime(link?.observedAt)??parseTime(linkObservedAt);
 const expired=isExpiredAt(observedAt,now,stale===true);
 const offline=link?.office==='offline'||!link?.office&&service?.state==='fail';
 const online=link?.office==='online'||!link?.office&&service?.state==='pass';
 const seats=Array.isArray(link?.seats)?link.seats.slice(0,128):null;
 const known=!expired&&!loading&&seats?.length>0&&seats.some(s=>!['lost','sync'].includes(s?.state));
 const working=known?seats.filter(s=>s?.state==='working').length:null;
 const badSeats=known?seats.filter(s=>['error','lost','expired','revoked'].includes(s?.state)).length:0;
 const waitingSeats=known?seats.filter(s=>s?.state==='waiting').length:0;
 const pending=known?badSeats+waitingSeats:null;
 const stamp=observedAt&&observedAt<=now?' · '+formatFreshness(observedAt,now,{stale:false}):'';
 const status=loading?'读取中':
  expired?'采样已过期'+stamp:
  offline?'办公室离线'+stamp:
  online&&badSeats?'席位异常（'+badSeats+'）'+stamp:
  online&&waitingSeats?'在线 · 待确认'+stamp:
  online?'在线'+stamp:
  '缺测（状态待确认）';
 const tone=loading?'':
  expired?'watch':
  offline||badSeats?'bad':
  waitingSeats?'watch':
  online?'good':'';
 view.replaceChildren(heading(doc,'办公室',status,tone),
  indicators(doc,[
   [expired||loading?null:(known?seats.length:seats?.length||null),'工位','desktop'],
   [working,'工作中','motion',working?'good':''],
   [pending,'待关注','inbox',badSeats?'bad':pending?'watch':'']
  ]));
}

function monitor(doc,view,ctx,getNow){
 const values=indicators(doc,[['—','窗口帧率 FPS'],['—','脚本内存 MB']]);
 const [fps,memory]=values.querySelectorAll('strong');
 const figure=el(doc,'div','hv-history'),plot=el(doc,'div','hv-history-plot');
 const note=heading(doc,'','最新'),period=note.firstElementChild,ledger=el(doc,'div','hv-ledger');
 const columns=Array.from({length:14},()=>el(doc,'i',''));
 plot.setAttribute('role','img');plot.append(...columns);figure.append(plot,note);
 view.append(values,figure,ledger);
 function update(sample){
  const now=getNow();
  const points=(sample?.frameSamples||[]).filter(Number.isFinite).slice(-columns.length);
  const sampledAt=parseTime(sample?.sampledAt);
  const expired=isExpiredAt(sampledAt,now);
  fps.textContent=points.at(-1)??'—';
  memory.textContent=sample?.memoryMB??'—';
  plot.hidden=note.lastElementChild.hidden=!points.length;
  if(!points.length){
   period.dataset.tone='';
   period.textContent='缺测（等待窗口采样）';
   plot.removeAttribute('aria-label');
   return;
  }
  const ceiling=Math.max(1,...points);
  const stamp=sampledAt&&sampledAt<=now?' · '+formatFreshness(sampledAt,now,{stale:false}):'';
  period.dataset.tone=expired?'watch':'';
  period.textContent='最近 '+points.length+' 次采样'+(expired?'（已过期）':'')+stamp;
  plot.setAttribute('aria-label',period.textContent+'，从早到晚每秒帧数为 '+points.join('、'));
  columns.forEach((column,i)=>{
   const value=points[i+points.length-columns.length];
   column.style.height=(value==null?0:value*100/ceiling)+'%';
  });
 }
 function updateActivity({ledger:current=ctx.immuneLedger}={}){
  const now=getNow();
  const total=finiteCount(current?.total);
  const groups=Array.isArray(current?.clusters)?current.clusters.slice(0,64):[];
  let lastAt=null;
  for(const g of groups){
   const t=parseTime(g?.lastAt);
   if(t!==null&&t<=now&&(lastAt===null||t>lastAt))lastAt=t;
  }
  const stamp=lastAt?' · 最近 '+formatFreshness(lastAt,now):'';
  const summary=total===null?'缺测（暂时无法读取）':
   total===0?'暂无留存记录（历史账本）':
   total+' 条'+(groups.length?' · '+groups.length+' 类':'')+'（历史留存，非当前故障'+stamp+'）';
  if(ledger.lastElementChild?.textContent===summary)return;
  ledger.replaceChildren(glyph(doc,'store'),el(doc,'span','','历史留存'),el(doc,'span','',summary));
 }
 update(ctx.immune);
 return {update,updateActivity};
}

function bars(doc,items){
 const box=el(doc,'div','hv-bar-list');
 for(const {label,value,max,tone,display} of items){
  const row=el(doc,'div','hv-bar-row'),bar=el(doc,'div','hv-bar-track'),fill=el(doc,'i','');
  if(tone)row.style.setProperty('--meter-color',tone);
  fill.style.width=(max?Math.min(100,100*value/max):0)+'%';
  bar.setAttribute('aria-hidden','true');bar.append(fill);
  row.append(el(doc,'span','hv-bar-label',label),bar,el(doc,'span','hv-bar-num',display??value));
  box.append(row);
 }
 return box;
}
function distribution(doc,view,ctx,library,unit=library?'元件':'文档'){
 const source=unit==='模板'?ctx.templates:library?ctx.components:ctx.docs,groups=new Map();
 if(library)for(const c of ctx.categories||[])groups.set(c.id,{label:c.label,value:0});
 for(const item of source||[]){
  const id=library?item.category:item.group||'顶层';
  const entry=groups.get(id)||{label:id||'其他',value:0};
  entry.value++;groups.set(id,entry);
 }
 const sorted=[...groups.values()].filter(g=>g.value).sort((a,b)=>b.value-a.value);
 if(!sorted.length){view.append(heading(doc,source?'暂无内容':'正在读取…'));return;}
 const chart=el(doc,'div','hv-catalog'),ring=el(doc,'div','hv-ring');
 const items=sorted.slice(0,ctx.compact?3:6);
 if(items.length<sorted.length)items.push({label:'其他分类',value:sorted.slice(items.length).reduce((sum,g)=>sum+g.value,0)});
 const palette=['#87cbff','#82dec7','#c3afff','#f8cb92','#eda4c2','#93a7ff','#94a6c0'];
 let share=0;
 const sections=items.map((g,i)=>{
  share+=100*g.value/source.length;
  g.max=source.length;g.tone=palette[i];
  return g.tone+' 0 '+share+'%';
 });
 ring.style.setProperty('--groups','conic-gradient('+sections.join(',')+')');
 ring.append(el(doc,'strong','',source.length),el(doc,'span','',unit));
 chart.append(ring,bars(doc,items));
 view.append(chart);
}
function overview(doc,view,node){
 const zones=node.zoneStats||[],domains=new Map();
 for(const zone of zones){
  const title=zone.id==='runtime.immune'?'运行监测':zone.label;
  const label=(node.id==='os.root'?zone.domainLabel:title)||title||zone.domainLabel;
  if(!label)continue;
  const group=domains.get(label)||{label,value:0,max:0,tone:zone.accent};
  group.value+=zone.passed||0;group.max+=zone.total||0;
  domains.set(label,group);
 }
 const checks=node.total&&node.passed!=null?node.passed+'/'+node.total:'—';
 view.append(indicators(doc,[[node.inDegree,'节点','hub'],[zones.length,'区域','workspace'],[checks,'检查通过','inbox']]));
 if(!view.dataset.compact&&domains.size)view.append(bars(doc,[...domains.values()].map(g=>({...g,display:g.max?g.value+'/'+g.max:'—'}))));
}
function connections(doc,view,node,ctx){
 const list=el(doc,'div','hv-pipe hv-links');
 const family=node.id.split('.',1)[0];
 const center=({browser:'browser',workspace:'workspace',operations:'operations',hub:'hub',matrix:'desktop',os:'home',
  ui:'desktop',eyra:'reply',executor:'reply',lib:'settings'})[family]||'hub';
 for(const [count,label] of [[ctx.inN??node.inDegree,'来源'],[null,''],[ctx.outN??node.outDegree,'去向']]){
  const step=el(doc,'div','hv-pipe-step');
  if(label)step.append(el(doc,'strong','',count??'—'),el(doc,'span','',label));
  else step.append(glyph(doc,center),el(doc,'span','','当前模块'));
  list.append(step);
 }
 view.append(heading(doc,'模块连接'),list);
}

function requestTelemetryView(doc,view,getNow){
 return payload=>{
  const req=payload?.requestTelemetry??payload;
  const now=getNow();
  if(!req||typeof req!=='object'||req.freshness==='empty'){
   view.replaceChildren(
    heading(doc,'模型请求','缺测（暂无请求样本）',''),
    indicators(doc,[['—','近窗请求','engine'],['—','首字 P50','motion'],['—','用量口径','store']])
   );
   return;
  }
  const latestMs=parseTime(req.latestAt);
  const isFuture=latestMs!==null&&latestMs>now+MAX_FUTURE_SKEW_MS;
  if(isFuture||req.freshness==='unavailable'){
   view.replaceChildren(
    heading(doc,'模型请求',isFuture?'时间异常，不判新鲜':'账本暂不可读','watch'),
    indicators(doc,[['—','近窗请求','engine'],['—','首字 P50','motion'],['—','用量口径','store']])
   );
   return;
  }
  const expired=req.freshness==='stale'||(latestMs!==null&&now-latestMs>REQUEST_FRESH_MS);
  if(expired){
   const stamp=latestMs!==null&&latestMs<=now?' · '+formatFreshness(latestMs,now,{stale:true}):'';
   view.replaceChildren(
    heading(doc,'模型请求','采样已过期'+stamp,'watch'),
    indicators(doc,[['—','近窗请求','engine'],['—','首字 P50','motion'],['—','用量口径','store']])
   );
   return;
  }
  const sampleCount=finiteCount(req.sampleCount)??0;
  const failed=finiteCount(req.outcomes?.failed)??0;
  const streamErr=finiteCount(req.outcomes?.stream_error)??0;
  const retried=finiteCount(req.retries?.attempts)??finiteCount(req.outcomes?.retried)??0;
  const cancelled=finiteCount(req.outcomes?.cancelled)??0;
  const partialOutputs=finiteCount(req.errors?.partialOutputs)??0;
  const recovered=req.recovery?.recovered===true;
  const hardFaults=failed+streamErr;
  const fb=finiteMetric(req.ttft?.firstByteMs?.p50);
  const fe=finiteMetric(req.ttft?.firstEventMs?.p50);
  const ttftValue=fb!==null?Math.round(fb)+'ms':(fe!==null?Math.round(fe)+'ms':'未报告');
  const ttftLabel=fb!==null?'首字节 P50':(fe!==null?'首事件 P50':'首字延迟');
  const rep=finiteCount(req.usage?.reportedCount)??0;
  const est=finiteCount(req.usage?.estimatedCount)??0;
  const unk=finiteCount(req.usage?.unknownCount)??0;
  const allUnknown=rep===0&&est===0;
  const usageValue=rep>0
   ?'实报 '+rep+(est>0?'/估 '+est:'')+(unk>0?'/未 '+unk:'')
   :(est>0?'估算 '+est+(unk>0?'/未 '+unk:''):'未报告');
  const tone=req.state==='fail'?'bad':recovered?'good':req.state==='watch'?'watch':req.state==='pass'?'good':'';
  const stamp=latestMs!==null&&latestMs<=now?' · '+formatFreshness(latestMs,now,{stale:false}):'';
  const detail=req.state==='fail'
   ?`存在失败/断流（${hardFaults}）${stamp}`
   :recovered
    ?`失败后已恢复${stamp}`
    :req.state==='watch'
     ?(hardFaults>0?'曾有异常，已恢复':retried>0?`存在重传（${retried}）`:cancelled>0?`存在取消（${cancelled}）`:'需留意')+stamp
     :req.state==='pass'
      ?'正常'+stamp
      :'状态待确认'+stamp;
  const reqSubParts=[];
  if(hardFaults)reqSubParts.push('失败/断流 '+hardFaults);
  if(retried)reqSubParts.push('重传 '+retried);
  if(partialOutputs)reqSubParts.push('部分输出 '+partialOutputs);
  view.replaceChildren(
   heading(doc,'模型请求',detail,tone),
   indicators(doc,[
    [sampleCount+' 次',reqSubParts.length?reqSubParts.join(' · '):'近窗请求','engine',req.state==='fail'?'bad':reqSubParts.length?'watch':''],
    [ttftValue,ttftLabel,'motion',''],
    [usageValue,allUnknown?'用量未报告':'用量口径','store',allUnknown&&unk>0?'watch':''],
   ])
  );
 };
}

function hostTelemetryView(doc,view,id,getNow){
 const isStorage=id==='core.storage';
 const title=isStorage?'存储资源':'宿主资源';
 const emptyKpis=isStorage
  ?[['—','磁盘已用','store'],['—','可用空间','store'],['—','存储异常','inbox']]
  :[['—','CPU 占用','engine'],['—','内存已用','desktop'],['—','应用进程','hub']];
 return payload=>{
  const host=payload?.hostTelemetry??payload;
  const now=getNow();
  if(!host||typeof host!=='object'||host.freshness==='empty'){
   view.replaceChildren(heading(doc,title,'缺测（暂无宿主采样）',''),indicators(doc,emptyKpis));
   return;
  }
  const sampledMs=parseTime(host.sampledAt);
  const isFuture=sampledMs!==null&&sampledMs>now+MAX_FUTURE_SKEW_MS;
  if(isFuture||host.freshness==='unavailable'){
   view.replaceChildren(heading(doc,title,isFuture?'时间异常，不判新鲜':'宿主采样不可用','watch'),indicators(doc,emptyKpis));
   return;
  }
  const expired=host.freshness==='stale'||(sampledMs!==null&&now-sampledMs>HOST_FRESH_MS);
  if(expired){
   const stamp=sampledMs!==null&&sampledMs<=now?' · '+formatFreshness(sampledMs,now,{stale:true}):'';
   view.replaceChildren(heading(doc,title,'采样已过期'+stamp,'watch'),indicators(doc,emptyKpis));
   return;
  }
  const stamp=sampledMs!==null&&sampledMs<=now?' · '+formatFreshness(sampledMs,now,{stale:false}):'';
  const anomalies=Array.isArray(host.anomalies)?host.anomalies:[];
  if(isStorage){
   const diskPct=finitePct(host.storage?.diskUsedPercent);
   const freeBytes=finiteMetric(host.storage?.diskAvailableBytes);
   const freeGb=freeBytes!==null?(freeBytes/(1024**3)>=10?Math.round(freeBytes/(1024**3))+'GB':(freeBytes/(1024**3)).toFixed(1)+'GB'):'—';
   const storageAnomalies=anomalies.filter(a=>a?.category==='storage');
   const stState=host.storage?.state||'unknown';
   const tone=stState==='fail'?'bad':stState==='watch'?'watch':stState==='pass'?'good':'';
   const detail=(tone==='bad'?'磁盘空间严重不足':tone==='watch'?'磁盘空间偏低':tone==='good'?'正常':'传感器未就绪')+stamp;
   view.replaceChildren(
    heading(doc,title,detail,tone),
    indicators(doc,[
     [diskPct!==null?diskPct+'%':'—','磁盘已用','store',tone],
     [freeGb,'可用空间','store',''],
     [String(storageAnomalies.length),'存储异常','inbox',storageAnomalies.length?(tone||'watch'):''],
    ])
   );
   return;
  }
  const cpu=finitePct(host.resources?.cpuPercent);
  const mem=finitePct(host.resources?.memoryUsedPercent);
  const procs=finiteCount(host.resources?.processCount);
  const resState=host.resources?.state||host.state||'unknown';
  const tone=resState==='fail'?'bad':resState==='watch'?'watch':resState==='pass'?'good':'';
  const detail=(tone==='bad'?'宿主资源高压告警':tone==='watch'?'宿主资源偏高':tone==='good'?'正常':'传感器未就绪')+stamp;
  view.replaceChildren(
   heading(doc,title,detail,tone),
   indicators(doc,[
    [cpu!==null?cpu+'%':'—','CPU 占用','engine',cpu!==null&&cpu>=92?'watch':''],
    [mem!==null?mem+'%':'—','内存已用','desktop',mem!==null&&mem>=95?'bad':mem!==null&&mem>=90?'watch':''],
    [procs!==null?String(procs):'—','应用进程','hub',''],
   ])
  );
 };
}

export function renderNodeVisualizer(doc,node,ctx={}){
 const id=node.id;
 if(ctx.component)return mountLibraryPreview(doc,ctx.component.id,{glance:!!ctx.compact});
 const getNow=()=>Number.isSafeInteger(ctx.now)?ctx.now:Date.now();
 const view=el(doc,'div','hv-stage');
 if(ctx.compact)view.dataset.compact='true';
 let scene,update,updateActivity,updateRuntimeTelemetry;
 if(id==='hub.library'||id==='dev.library'||id==='lib:center'||node.catId){
  scene='library';distribution(doc,view,ctx,true);
 }else if(id==='hub.functions'||id==='dev.functions'){
  scene='functions';distribution(doc,view,ctx,true,'模板');
 }else if(id==='hub.knowledge'||id==='dev.knowledge'){
  scene='knowledge';distribution(doc,view,ctx,false);
 }else if(id==='os.root'||id.startsWith('domain.')){
  scene='overview';overview(doc,view,node);
 }else if(id==='runtime.immune'||id==='topbar.notices'||id==='hub.runtime-health'){
  scene='monitor';({update,updateActivity}=monitor(doc,view,ctx,getNow));
 }else if(REQUEST_TELEMETRY_NODES.has(id)){
  scene='request-telemetry';
  const paintReq=requestTelemetryView(doc,view,getNow);
  paintReq(ctx.requestTelemetry||null);
  updateRuntimeTelemetry=data=>paintReq(data?.requestTelemetry??null);
 }else if(HOST_TELEMETRY_NODES.has(id)){
  scene='host-telemetry';
  const paintHost=hostTelemetryView(doc,view,id,getNow);
  paintHost(ctx.hostTelemetry||null);
  updateRuntimeTelemetry=data=>paintHost(data?.hostTelemetry??null);
 }else if(/^(code|browser|operations)\./.test(id)){
  scene='program';
  updateActivity=activity=>{
   const rows=programMoments(id,activity);
   view.replaceChildren();
   if(!rows.length){connections(doc,view,node,ctx);return;}
   const icon=id.startsWith('code.')?'desktop':id.split('.')[0];
   view.append(indicators(doc,rows.map(r=>[r.value,r.label,icon,r.tone])));
  };
 }else if(id.startsWith('workspace.')||id==='core.image-service'){
  scene='studio';updateActivity=activity=>studio(doc,view,activity,getNow);
 }else if(id==='link.sharing'||id==='link.channel'){
  scene='office';linkDetail(doc,view,id,ctx.linkView,getNow);
 }else if(id.startsWith('link.')){
  scene='office';updateActivity=activity=>office(doc,view,activity,getNow);
 }else if(id.startsWith('core.')||id==='runtime.core'||id==='os.tasks'){
  scene='core';updateActivity=core(doc,view,false,getNow);
 }else if(id.startsWith('topbar.')||id.startsWith('desktop.')||['runtime.shell','core.desktop','os.desktop'].includes(id)){
  scene='desktop';topbar(doc,view);
 }else if(id.startsWith('settings.')||id==='runtime.settings'){
  scene='settings';settings(doc,view);
 }else if(id==='contacts.groups'){
  scene='collaboration';updateActivity=growthParticipants(doc,view,getNow);
 }else if(id.startsWith('contacts.')||id==='runtime.chat'){
  scene='teams';contacts(doc,view);
 }else if(id.startsWith('api.')||id==='eyra.chat'||id==='os.home'){
  scene='dialog';updateActivity=core(doc,view,true,getNow);
 }else{
  scene='links';connections(doc,view,node,ctx);
 }
 view.dataset.scene=scene;
 const activity=ctx.hubActivity||{};
 updateActivity?.(scene==='monitor'&&!activity.ledger?{ledger:ctx.immuneLedger}:activity);
 return {view,update,updateActivity,updateRuntimeTelemetry};
}
