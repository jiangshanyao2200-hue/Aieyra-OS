// A score ranks tested behaviour only. Coverage, urgency and the old pass
// ratio stay independent. Never attribute an adjacent node's proof to this node.
export const axes=[
 ['correct','功能正确性','从实际入口核对结果与回执'],
 ['stable','稳定性','复现超时、异常及重试'],
 ['layout','布局适配','宽窄窗与缩放下检查遮挡和边界'],
 ['input','输入精度','复测点击、选字、拖动及滚轮归属'],
 ['motion','动效连续性','检查打断、反向与减少动效'],
 ['latency','响应时间','比较冷开、重入和第二帧耗时'],
 ['frames','渲染效率','采样交互帧间隔和长任务'],
 ['resources','资源节制','检查驻留、内存和空闲开销'],
 ['clarity','信息清晰度','回看入口标签和内容原图'],
 ['access','无障碍','试用键盘、焦点和减少动效'],
 ['state','状态连续性','核对切换前后的输入和取景'],
 ['recovery','恢复能力','复测中断、撤销及重开'],
 ['isolation','数据隔离','核对不同项目、会话及授权边界'],
 ['binding','依赖完整性','检查模块、资源及真实入口引用'],
 ['evidence','可观测性','补齐当前构建的可复现检查'],
 ['maintain','维护性','查找重复实现或未登记的依赖']
];
const classifications={
 stable:/^(studio\.(recovery|persist|orders)|capacity\.(sleep|windows)|workspace\.guard|link\.(presence|retirement)|sera\.restore|handover\.stop)$/,
 layout:/\.(narrow|corners|placement|windows|tasks|canvas|guard|viewer|team|surface|zoom|profile|drawer|avatar|library|program-chat|controls)$/,
 input:/\.(detach|click-ownership|wheel|zoom|canvas|reading|anchor|guard|crop|sliders|controls|cancel|placement|assets|viewer|tasks|city|library|models|focus|profile|selection)$/,
 motion:/^(appearance\.(halo|reduced)|center\.(wheel|neural|domains)|studio\.entry|workspace\.(guard|canvas)|contacts\.drawer|link\.(team|zoom))$/,
 latency:/^(browser\.cold|capacity\.(workspace|windows)|center\.wheel)$/,
 frames:/^(capacity\.workspace|center\.wheel|center\.neural)$/,
 resources:/^capacity\.(workspace|sleep|windows)$/,
 clarity:/^(appearance\.(system-font|corners)|contacts\.profile|topbar\.(notices|previews)|popups\.tooltips|studio\.entry|center\.reading)$/,
 access:/^(appearance\.reduced|studio\.entry|popups\.(cancel|models)|contacts\.profile|link\.team|workspace\.tasks)$/,
 state:/\.(detach|persist|history|lifecycle|anchor|tasks|placement|navigation|restore|guard|session|sharing|key-switch|reading|channel|members|docked)$/,
 recovery:/\.(detach|persist|recovery|restore|cancel|stop|presence|orders|tasks|canvas|retirement)$/,
 isolation:/^(models\.(identity|key-switch)|browser\.(entry|surface)|partners\.(scope|members)|studio\.(orders|persist)|link\.(channel|sharing|retirement|placement)|workspace\.(servers|guard)|edition\.integrity|center\.readonly)$/,
 binding:/^(map\.|edition\.|models\.binding|center\.module-evidence)/,
 maintain:/^(map\.bindings|edition\.integrity|center\.module-evidence)$/
};
// These cases check lifecycle, focus or input at runtime. Bind only the axes
// asserted by the probe. A 'ui' receipt alone does not measure geometry or speed.
const exercised=new Map([
 ['hubreturn.reading',['recovery']],
 ['foundation.desktop',['state']],
 ['foundation.storage',['stable','isolation']],
 ['foundation.tooltip',['layout','state']],
 ['foundation.thought',['state']],
 ['foundation.theme',['binding','state']],
 ['foundation.halo',['state']],
 ['foundation.bridge',['isolation','stable']],
 ['foundation.local',['isolation','state']],
 ['foundation.extensions',['state','recovery']],
 ['foundation.range',['input','state']],
 ['foundation.color',['input','state']],
 ['foundation.select',['input','state','recovery']],
 ['foundation.hover',['access']],
 ['foundation.dialog',['input','access']],
 ['foundation.save',['stable','recovery']],
 ['eyra.situation',['state']]
]);
const weight={blocking:5,high:3,medium:2,low:1};
const pct=(a,b)=>b?Math.round(100*a/b):null;
const grade=n=>n==null?'—':n>=90?'A':n>=80?'B':n>=70?'C':n>=60?'D':'E';
const decided=s=>s==='pass'||s==='fail';
const visual=new Set(['layout','input','motion','frames','clarity','access']);
const isUI=n=>!n.id.startsWith('core.')&&!n.id.startsWith('api.')&&(!n.id.startsWith('hub.')||/^hub\.(map|visualizers|library|knowledge|desktop-host|library-preview|cultivation)/.test(n.id));
export const ratingRequirements=Object.freeze({scenes:2,coverage:70});
export const staticOnly=r=>r.basis==='static'||r.source==='static'||/^(map\.|edition\.)/.test(r.id);
function classify(row){
 const result=[];
 // Structural evidence can attest to dependencies, never an interaction.
 if(staticOnly(row))return new Set(['binding',...(row.dimension==='maintenance'||classifications.maintain.test(row.id)?['maintain']:[])]);
 result.push('correct',...(exercised.get(row.id)||[]));
 if(row.dimension==='motion')result.push('motion');
 if(row.dimension==='chain')result.push('binding');
 if(row.dimension==='maintenance')result.push('maintain');
 for(const [key,re] of Object.entries(classifications))if(re.test(row.id))result.push(key);
 return new Set(result);
}
const order=['fail','blocked','expired','unknown','pass'];
function status(rows){
 const states=rows.map(r=>r.state);
 return order.find(s=>states.includes(s))||'unknown';
}
// Match the live view's tie order. A later recovery retires the earlier
// reading for both correlations and the review queue.
const signalRank={alert:3,watch:2,learning:1,steady:0};
function currentSignals(series,time){
 const active=new Map();
 for(const t of Array.isArray(series)?series:[]){
  if(!t||typeof t.node!=='string'||!Number.isSafeInteger(t.at)||t.at<0||t.at>time||time-t.at>=900000||
     typeof t.status!=='string'||!Object.hasOwn(signalRank,t.status))continue;
  const normalized=t.awaitingSample===true&&t.status!=='learning'?{...t,status:'learning'}:t;
  const key=normalized.node+'/'+(normalized.kind||''),old=active.get(key);
  if(!old||old.at<normalized.at||old.at===normalized.at&&signalRank[normalized.status]>signalRank[old.status])active.set(key,normalized);
 }
 return [...active.values()];
}
// Summarise only while a person or the local reviewer asks for an assessment.
// Never infer a causal direction from the order of two UI observations.
export function signalSummary(network,series=[],time=Date.now()){
 return summarizeCurrent(network,currentSignals(series,time));
}
function summarizeCurrent(network,series){
 const catalog=new Map(Object.values(network?.nodes||{}).map(n=>[n.id,n]));
 const edges=new Set(),key=(a,b)=>a<b?a+'|'+b:b+'|'+a;
 for(const e of Object.values(network?.edges||{}))if(e?.from&&e.to&&!e.membership&&e.from!==e.to)edges.add(key(e.from,e.to));
 const fresh=[],trends=[],pairs=[],priority=new Map();
 for(const item of series){
  if(!catalog.has(item.node))continue;
  if(item.status==='alert'||item.status==='watch')fresh.push(item);
  // Count sampling intervals, not wall time, since this monitor runs only on interactions.
  if(item.kind==='busy'||item.status!=='steady'||!Number.isFinite(item.ceiling)||item.ceiling<=0||
    !Number.isInteger(item.accepted)||item.accepted<8||item.accepted>32||
    !Array.isArray(item.recent)||item.recent.length!==8||item.last!==item.recent[7])continue;
  // Array methods skip holes. All eight observations must actually exist.
  const tail=[...item.recent];
  if(tail.some(x=>!Number.isFinite(x)||x<0))continue;
  const median=a=>{const v=a.slice().sort((a,b)=>a-b);return (v[1]+v[2])/2;};
  const before=median(tail.slice(0,4)),after=median(tail.slice(4));
  const change=after-before;
  if(change<Math.max(1,before*.12)||after<item.ceiling*.68||item.last<after||item.last>=item.ceiling)continue;
  const rises=tail.filter((x,i)=>i>0&&x>tail[i-1]).length;
  if(rises<5)continue;
  const points=Math.ceil(4*(item.ceiling-item.last)/change);
  if(points>=1&&points<=8)trends.push({node:item.node,kind:item.kind,label:item.label,unit:item.unit,before,after,points});
 }
 fresh.sort((a,b)=>b.at-a.at||signalRank[b.status]-signalRank[a.status]||a.node.localeCompare(b.node)||String(a.kind||'').localeCompare(String(b.kind||'')));
 const seen=new Set();
 for(const [i,a] of fresh.entries())for(let j=i+1;j<fresh.length;j++){
  const b=fresh[j],delay=a.at-b.at;
  if(delay>30000)break;
  if(a.node===b.node||a.status!=='alert'&&b.status!=='alert')continue;
  const code=key(a.node,b.node);
  if(seen.has(code))continue;
  const adjacent=edges.has(code);
  if(!adjacent&&(!a.kind||a.kind!==b.kind))continue;
  seen.add(code);
  const pair={a:a.node,b:b.node,delay,adjacent,first:b.label,second:a.label};
  pairs.push(pair);
  for(const id of [a.node,b.node])priority.set(id,(priority.get(id)||0)+1);
 }
 return {pairs,trends,priority};
}

// Treat the check list as observations, not as a last-writer-wins map.
// Without trustworthy ordering an unresolved failure must remain visible.
function evidenceTime(value,now){
 // Date.parse also accepts numbers written as strings and incomplete dates.
 const stamp=typeof value==='number'?value:typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/.test(value)?Date.parse(value):0;
 return Number.isSafeInteger(stamp)&&stamp>0&&stamp<=now?stamp:0;
}
function evidenceIndex(checks,buildId,now){
 const indexed=new Map();
 for(const raw of Object.values(checks||{})){
  if(!raw||typeof raw.id!=='string'||!raw.id)continue;
  const tags=[raw.buildId,raw.build_id].filter(v=>v!=null&&v!=='');
  const stale=tags.some(v=>v!==buildId);
  const owners=[raw.node,raw.node_id,raw.nodeId].filter(v=>v!=null&&v!=='');
  if(owners.some(v=>typeof v!=='string'||v!==owners[0]))continue;
  const time=evidenceTime(raw.finished,now);
  const state=raw.status??raw.state;
  const entry={id:raw.id,node:owners[0],state:stale?'expired':severity.includes(state)?state:'unknown',stale,
   weight:Object.hasOwn(weight,raw.risk)?weight[raw.risk]:1,level:raw.risk,scene:typeof raw.scene==='string'?raw.scene.trim():'',axes:classify(raw),at:time?raw.finished:null,
   time,source:staticOnly(raw)?'static':raw.basis||raw.source||'registered'};
  if(!indexed.has(raw.id))indexed.set(raw.id,[]);
  indexed.get(raw.id).push(entry);
 }
 return indexed;
}
const severity=['na','pass','expired','unknown','blocked','fail'];
function observed(rows=[],node){
 const candidates=rows.filter(r=>!node||!r.node||r.node===node);
 const current=candidates.filter(r=>!r.stale);
 const pool=current.length?current:candidates;
 const dated=pool.every(r=>r.time);
 return pool.reduce((a,b)=>{
  if(!a)return b;
  if(dated&&a.time!==b.time)return b.time>a.time?b:a;
  const delta=severity.indexOf(b.state)-severity.indexOf(a.state);
  return delta>0||(!delta&&b.weight>a.weight)?b:a;
 },null);
}
const publicCheck=({state,at,source})=>({state,at:at||null,source:typeof source==='string'?source:'registered'});
export function assessQuality(network,checks,{signals=[],buildId='',previous={},time=Date.now()}={}){
 const indexed=evidenceIndex(checks,buildId,time);
 const current=currentSignals(signals,time);
 const list=Array.isArray(network?.nodes)?network.nodes:Object.values(network?.nodes||{});
 const modules=new Map((network?.modules||[]).map(m=>[m.id||m.key,{id:m.id||m.key,label:m.title||m.id,items:[]}]));
 const correlations=summarizeCurrent(network,current);
 const byNode={},activity=new Map();
 for(const entry of current)if(entry.status==='watch'||entry.status==='alert'){
  if(!activity.has(entry.node))activity.set(entry.node,[]);
  activity.get(entry.node).push(entry);
 }
 for(const node of list){
  const mod=node.module||'unassigned';
  if(!modules.has(mod))modules.set(mod,{id:mod,label:node.moduleTitle||'待归属',items:[]});
  const all=[...new Set(node.checkIds||node.checks||[])].map(id=>observed(indexed.get(id),node.id)||{id,state:'unknown',weight:1,axes:new Set()});
  const rows=all.filter(r=>r.state!=='na'),known=rows.filter(r=>decided(r.state));
  const signal=activity.get(node.id)||[];
  const alert=signal.some(s=>s.status==='alert');
  // Most node × dimension pairs have no observations. Bucket a check only
  // under axes it actually measures and avoid filtering the whole row set
  // again for every empty dimension on each live update.
  const buckets=new Map(),ui=isUI(node);
  for(const r of all)for(const axis of r.axes){
   if(!buckets.has(axis))buckets.set(axis,[]);
   buckets.get(axis).push(r);
  }
  const dimensions=axes.map(([id,label,guide])=>{
   const evidence=id==='evidence',applicable=evidence?rows:buckets.get(id);
   if(!applicable)return {id,label,guide,score:null,grade:'—',state:!ui&&visual.has(id)?'na':'unknown',n:0,pending:0,checks:[]};
   const checks=[];
   let n=0,passed=0,weight=0,state='pass';
   for(const r of applicable){
    if(r.state==='na')continue;
    checks.push(r.id);
    if(decided(r.state)){
     n++;weight+=r.weight;
     if(r.state==='pass')passed+=r.weight;
    }
    if(order.indexOf(r.state)<order.indexOf(state))state=r.state;
   }
   const score=evidence?pct(n,checks.length):pct(passed,weight);
   return {id,label,guide,score,grade:grade(score),state:checks.length?state:evidence?'unknown':'na',n,pending:checks.length-n,checks};
  });
  const rated=dimensions.filter(r=>r.score!==null&&r.id!=='evidence');
  const applicable=dimensions.filter(r=>r.state!=='na'&&r.id!=='evidence');
  const incomplete=rows.length-known.length;
  const failures=rows.filter(r=>r.state==='fail');
  const critical=rows.some(r=>r.state==='fail'&&['high','blocking'].includes(r.level));
  const mean=rated.length?Math.round(rated.reduce((n,r)=>n+r.score,0)/rated.length):null;
  const score=critical?Math.min(49,mean??0):mean;
  const confidence=score===null?0:Math.round(100*rated.length/applicable.length*known.length/Math.max(1,rows.length));
  const trend=correlations.trends.find(t=>t.node===node.id);
  const related=correlations.priority.get(node.id)||0;
  const priority=critical?5:rows.some(r=>r.state==='fail')?4:signal.some(s=>s.status==='alert')?3:(!known.length||incomplete)?2:signal.length||trend?1:0;
  const scenes=new Set(known.filter(r=>!staticOnly(r)).map(r=>r.scene).filter(Boolean)).size;
  const structural=known.length>0&&known.every(staticOnly);
  const evidenceLabel=!known.length?'缺少直测':incomplete?'检查未齐':
   structural?'仅静态':
   scenes>1?scenes+' 个场景':scenes===1?'单场景':'检查已判定';
  // Changing a pending check or moving it into another scene also changes the basis.
  const basis=all.map(r=>[r.id,r.weight,r.scene||'',decided(r.state)?'judged':r.state,
   typeof r.source==='string'?r.source:'registered',[...r.axes].sort().join(',')].join('/')).sort().join('|');
  const old=Object.hasOwn(previous,node.id)?previous[node.id]:null;
  const comparable=!!(buildId&&old?.buildId&&old.basis&&old.basis===basis&&old.buildId!==buildId&&old.score!=null&&score!=null);
  const next=rows.find(r=>r.state==='fail')?.id||signal.find(s=>s.status==='alert')?.label||
   rows.find(r=>r.state!=='pass')?.id||(trend?'复测'+trend.label+'上升趋势':signal[0]?.label)||(!rows.length?'登记入口检查':applicable.find(r=>r.score==null)?.guide||'复查近期变化');
  const lowConfidence=score!==null&&confidence<=25;
  // Registered scenarios and assertions describe what could be verified.
  // They never contribute to scores or to the count of observed scenes.
  const declared=new Set(rows.filter(r=>!staticOnly(r)).map(r=>r.scene).filter(Boolean));
  const coveredAxes=applicable.filter(axis=>axis.checks.length).length;
  const ceiling=pct(coveredAxes,applicable.length)??0;
  const unmapped=rows.filter(r=>!staticOnly(r)&&!r.scene).length;
  const design={scenes:declared.size,coveredAxes,applicableAxes:applicable.length,ceiling,unmapped,
   needsScenes:declared.size<ratingRequirements.scenes,needsAxes:ceiling<ratingRequirements.coverage};
  const credibility=failures.length?'failed':!known.length?'unmeasured':
   incomplete||confidence<ratingRequirements.coverage||scenes<ratingRequirements.scenes||alert?'partial':'verified';
  const gapReason=failures.length?failures.length+' 项检查失败，先修复 '+failures[0].id:
   !known.length&&rows.some(r=>r.state==='blocked')?'同版检查受阻，先核对运行条件':
   !known.length&&rows.some(r=>r.state==='expired')?'旧版证据已过期，需在当前构建复验':
   !known.length?'尚无当前构建的直接判定证据':incomplete?'部分登记检查尚未产生同版结果':
   structural?'仅有静态绑定，缺少真实运行入口复验':alert?'存在实时异常，需在相同入口复现':
   scenes<ratingRequirements.scenes?'尚缺独立场景对照':confidence<ratingRequirements.coverage?'已测维度覆盖偏低，尚不能评级':null;
  const result={id:node.id,label:node.label,module:mod,buildId,basis,scenes,evidenceLabel,critical,alert,score,grade:credibility==='verified'?grade(score):'—',confidence,lowConfidence,gapReason,priority,next,
   related,trend:trend||null,
   design,credibility,failedChecks:failures.length,credibleHighScore:credibility==='verified'&&score>=90,
   evidence:Object.fromEntries(rows.map(r=>[r.id,publicCheck(r)])),
   delta:comparable?score-old.score:null,checks:rows.length,measured:known.length,missing:incomplete,
   state:all.length&&!rows.length?'na':status(rows),signals:signal.length,dimensions};
  byNode[node.id]=result;modules.get(mod).items.push(result);
 }
 function group({id,label,items}){
  const measured=items.filter(n=>n.score!=null),critical=items.some(n=>n.critical);
  const mean=measured.length?Math.round(measured.reduce((sum,n)=>sum+n.score,0)/measured.length):null;
  const score=critical?Math.min(49,mean??0):mean;
  const verified=items.filter(n=>n.credibility==='verified').length;
  const failedNodes=items.filter(n=>n.failedChecks>0).length;
  const credibility=failedNodes?'failed':!measured.length?'unmeasured':verified===items.length?'verified':'partial';
  const gapReason=failedNodes?failedNodes+' 个节点有失败':credibility==='verified'?null:
   '未评分 '+(items.length-measured.length)+' 个，局部实测 '+(measured.length-verified)+' 个';
  return {id,label,score,grade:credibility==='verified'?grade(score):'—',critical,
   verified,failedNodes,credibility,gapReason,credibleHighScore:credibility==='verified'&&score>=90,
   incomplete:items.filter(n=>n.missing>0).length,alerts:items.filter(n=>n.alert).length,
   lowConfidence:items.filter(n=>n.lowConfidence).length,
   known:measured.length,total:items.length,
   confidence:items.length?Math.round(items.reduce((s,x)=>s+x.confidence,0)/items.length):0,
   missing:items.filter(n=>n.score==null).map(n=>n.id),nodes:items.map(n=>n.id)};
 }
 const items=Object.values(byNode);
 const queue=[...items].sort((a,b)=>b.priority-a.priority||b.related-a.related||a.confidence-b.confidence||(a.score??0)-(b.score??0)||a.id.localeCompare(b.id));
 return {schema:1,buildId,correlations:{pairs:correlations.pairs,trends:correlations.trends},nodes:byNode,modules:[...modules.values()].map(group),overview:group({id:'os',label:'Aieyra OS',items}),
  queue:queue.map(n=>n.id),evidence:Object.fromEntries([...indexed].filter(([,rows])=>new Set(rows.map(r=>r.node)).size===1).map(([id,rows])=>[id,publicCheck(observed(rows))]))};
}
