// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: ROLE; HIT; roleName; compact; whole; clock; requestBars; usageScope; usageReport; usageTilesModel; paintUsage
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/usage-view.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 用量信息窗：先给结论（四个数），再看请求分布（图），最后是分组和明细。
// 数字只来自快照和本地账本；零命中保留实际输入，没报告的写“未报告”。
import {imageReadout,receiptTokens,cacheReporting,formatContext,usageSummary,formatTokens} from './status.mjs';
import {TEAM} from './team.mjs';

const ROLE=Object.fromEntries(TEAM.map(r=>[r.role,r.name]));
// 配色经 dataviz 校验（深色、两色、色盲区分）；未报告用中性灰，不算一个系列。
const HIT='#6a93e6',MISS='#c4862b',UNKNOWN='#6b7385',OUTPUT='#9aa3b2';

export const USAGE_RANGES=Object.freeze([
 {id:'run',label:'本次',title:'本次用量'},
 {id:'today',label:'今天',title:'今天用量'},
 {id:'48h',label:'近两天',title:'近 48 小时用量'},
 {id:'week',label:'本周',title:'本周用量'},
 {id:'month',label:'本月',title:'本月用量'},
 {id:'all',label:'全部',title:'全部用量'},
]);

export const roleName=role=>ROLE[role]||role||'后台整理';
export const compact=formatTokens;
const whole=value=>(Number(value)||0).toLocaleString('zh-CN');
const pad2=n=>String(n).padStart(2,'0');
const clock=at=>{const t=new Date(at);return Number.isFinite(t.getTime())?t.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'';};
const shortDate=at=>{const t=new Date(at);return Number.isFinite(t.getTime())?`${t.getMonth()+1}/${t.getDate()}`:'';};
const dateClock=at=>{const t=new Date(at);return Number.isFinite(t.getTime())?`${t.getMonth()+1}/${t.getDate()} ${pad2(t.getHours())}:${pad2(t.getMinutes())}`:'';};

function isTokenRequest(row){
 return !!row&&row.kind!=='image_gen'&&!row.serviceRequests&&
  (row.reported||row.estimated||Number(row.input)>0||Number(row.output)>0);
}

// 按时间范围自适应生成柱状图分桶：
// - 本次：逐次请求；
// - 今天：逐次或按小时（>48条自动按小时合并）；
// - 近两天按连续 48 小时统计，每根柱子标出日期和小时。
// - 本周/本月：按天汇总；
// - 全部：跨度 >45 天按月、否则按天汇总。
export function requestBars(rows=[],range='run',limit=60){
 const chat=rows.filter(isTokenRequest);
 const toPoint=r=>{
  const input=Number(r.input)||0,known=r.reported!==false&&r.cached!=null,cached=known?Math.min(input,Number(r.cached)||0):0;
  return {
   at:r.at,role:r.role,model:r.model,input,cached,miss:known?input-cached:0,unknown:known?0:input,
   output:Number(r.output)||0,duration:Number(r.duration_ms)||0,known,requests:1,bucketed:false,
  };
 };
 if(range==='run'||(range==='today'&&chat.length<=48)){
  const bars=chat.slice(-limit).map((r,i,arr)=>{
   const b=toPoint(r);
   b.label=`第 ${chat.length-arr.length+i+1} 次`;
   b.edge=range==='run'?clock(b.at):clock(b.at).slice(0,5);
   b.tipTitle=b.label;
   return b;
  });
  return {bars,bucketed:false,chartTitle:range==='run'?'每次请求':'今日每次请求',maxInput:Math.max(0,...bars.map(b=>b.input)),maxOutput:Math.max(0,...bars.map(b=>b.output))};
 }
 const groupBy=(keyFn,labelFn,edgeFn)=>{
  const map=new Map();
  for(const r of chat){
   const t=new Date(r.at);if(!Number.isFinite(t.getTime()))continue;
   const key=keyFn(t);
   let b=map.get(key);
   if(!b){
    b={key,at:r.at,label:labelFn(t),edge:edgeFn(t),tipTitle:labelFn(t),role:'',model:'',input:0,cached:0,miss:0,unknown:0,output:0,duration:0,known:false,requests:0,bucketed:true};
    map.set(key,b);
   }
   const input=Number(r.input)||0,known=r.reported!==false&&r.cached!=null,cached=known?Math.min(input,Number(r.cached)||0):0;
   b.input+=input;b.cached+=cached;b.miss+=known?input-cached:0;b.unknown+=known?0:input;
   b.output+=Number(r.output)||0;b.duration+=Number(r.duration_ms)||0;b.requests+=Number(r.requests)||1;
   if(known)b.known=true;
  }
  return [...map.values()].slice(-limit);
 };
 let bars=[],chartTitle='按时段';
 if(range==='today'){
  chartTitle='今日按小时';
  bars=groupBy(t=>`${t.getFullYear()}-${t.getMonth()}-${t.getDate()}-${t.getHours()}`,t=>`${pad2(t.getHours())}:00 - ${pad2(t.getHours())}:59`,t=>`${pad2(t.getHours())}:00`);
 }else if(range==='48h'){
  chartTitle='近 48 小时按小时';
  bars=groupBy(t=>[t.getFullYear(),t.getMonth(),t.getDate(),t.getHours(),t.getTimezoneOffset()].join('-'),
   t=>shortDate(t)+' '+pad2(t.getHours())+':00 – '+pad2(t.getHours())+':59',
   t=>shortDate(t)+' '+pad2(t.getHours())+'时');
 }else if(range==='week'||range==='month'){
  chartTitle=range==='week'?'本周按天':'本月按天';
  bars=groupBy(t=>`${t.getFullYear()}-${pad2(t.getMonth()+1)}-${pad2(t.getDate())}`,t=>`${t.getMonth()+1}月${t.getDate()}日`,t=>`${t.getMonth()+1}/${t.getDate()}`);
 }else{
  const times=chat.map(r=>Date.parse(r.at)).filter(Number.isFinite);
  const spanDays=times.length>1?(Math.max(...times)-Math.min(...times))/86400000:0;
  if(spanDays>45){
   chartTitle='全部按月';
   bars=groupBy(t=>`${t.getFullYear()}-${pad2(t.getMonth()+1)}`,t=>`${t.getFullYear()}年${t.getMonth()+1}月`,t=>`${t.getFullYear()}/${pad2(t.getMonth()+1)}`);
  }else{
   chartTitle='全部按天';
   bars=groupBy(t=>`${t.getFullYear()}-${pad2(t.getMonth()+1)}-${pad2(t.getDate())}`,t=>`${t.getFullYear()}-${pad2(t.getMonth()+1)}-${pad2(t.getDate())}`,t=>`${t.getMonth()+1}/${t.getDate()}`);
  }
 }
 return {bars,bucketed:true,chartTitle,maxInput:Math.max(0,...bars.map(b=>b.input)),maxOutput:Math.max(0,...bars.map(b=>b.output))};
}

// A program can be selected before it has a durable session. Its page name
// and contact ID are not accounting scopes and must not request the OS ledger.
export const usageScope=shown=>shown?.kind==='program'?String(shown.usage_scope||shown.model_target||''):
 String(shown?.link?.scope||shown?.session_id||shown?.id||'');
export function usageQuery(shown,range){
 const session=usageScope(shown);
 if(!session||session==='*')return null;
 return {action:'requests_sessions',session,range,scope_only:true,exclude_uncached:false};
}
export function usageReport(shown={},ledger=null,range='run'){
 const scope=usageScope(shown);
 const matching=ledger&&ledger.range===range&&(scope?ledger.session===scope:!shown.kind&&!ledger.session)?ledger:null;
 // Preserve explicit zero hits in both the selected range and the snapshot.
 const fallbackSummary=shown.usageSummary||usageSummary([...(shown.roles||[]),{usage:shown.greeting_usage}]);
 const summary=matching?.summary?{
  ...(matching.summary.image?{image:matching.summary.image}:{}),
  input:matching.summary.input||0,
  output:matching.summary.output||0,
  complete:matching.summary.complete===true,
  reported:matching.summary.reported||0,
  samples:matching.summary.samples||0,
  estimated:matching.summary.estimated||0,
  unknown:matching.summary.unknown||0,
  reasoning:matching.summary.reasoning??null,
  reasoningComplete:matching.summary.reasoningComplete===true,
  cached:matching.summary.cached||0,
  cacheSamples:matching.summary.cacheSamples,
  cacheInput:matching.summary.cacheInput,
  safety:matching.summary.safety,
  serverTools:matching.summary.serverTools,
  directSearch:matching.summary.directSearch,
  directFetch:matching.summary.directFetch,
  cacheReported:matching.summary.cacheReported||0,
  cacheComplete:matching.summary.cacheComplete===true,
  cacheRate:matching.summary.cacheRate??null,
  outcomes:matching.summary.outcomes||null,
  partialOutputs:matching.summary.partialOutputs||0,
  recovery:matching.summary.recovery||null,
  latestAt:matching.summary.latestAt||null,
  stale:matching.summary.stale===true,
 }:range==='run'?{...fallbackSummary,...(shown.outcomes?{outcomes:shown.outcomes}:{})}:{input:0,output:0,complete:false,reported:0,samples:0,estimated:0,unknown:0,reasoning:null,reasoningComplete:false,cached:0,cacheReported:0,cacheComplete:false,cacheRate:null};
 const context=shown.context||shown.roles?.find(r=>r.role==='matrix')?.context;
 return {summary,context,ledger:matching,partial:false};
}

function barTooltipLines(bar,mode,format){
 const lines=[['',bar.tipTitle]];
 if(bar.bucketed)lines.push(['请求',whole(bar.requests)+' 次']);
 else{
  lines.push(['角色',roleName(bar.role)],['时间',clock(bar.at)]);
  if(bar.model)lines.push(['模型',bar.model]);
 }
 if(mode==='input'){
  const rate=bar.known&&bar.input?`（${Math.round(bar.cached/bar.input*100)}%）`:'';
  lines.push(['输入',format(bar.input)],['缓存命中',bar.known?format(bar.cached)+rate:'未报告']);
  if(bar.output>0)lines.push(['输出',format(bar.output)]);
 }else{
  lines.push(['输出',format(bar.output)]);
  if(bar.duration&&!bar.bucketed)lines.push(['耗时',(bar.duration/1000).toFixed(1)+' 秒']);
  if(bar.input>0)lines.push(['输入',format(bar.input)]);
 }
 return lines.filter(([,v])=>v!==undefined&&v!=='');
}

const DETAIL_OUTCOME_LABELS={succeeded:'成功',retried:'重传',failed:'失败',cancelled:'已取消',stream_error:'断流'};
const DETAIL_USAGE_LABELS={reported:'实报',estimated:'估算',unknown:'未知'};

export function usageDetailRow(r={},timeFmt=clock){
 const outcome=typeof r.outcome==='string'&&r.outcome?r.outcome:'unknown';
 const outcomeLabel=DETAIL_OUTCOME_LABELS[outcome]||'';
 const partialOutput=r.partial_output===true;
 const usageStatus=typeof r.usage_status==='string'&&r.usage_status
  ?r.usage_status
  :(r.reported===true?'reported':r.estimated===true?'estimated':'unknown');
 const unknownUsage=usageStatus==='unknown'||(!r.reported&&!r.estimated&&(r.input==null||r.output==null||(Number(r.input)===0&&Number(r.output)===0)));
 const effectiveUsage=unknownUsage?'unknown':usageStatus;
 const inputNum=Number(r.input)||0;
 const image=r.kind==='image_gen',format=image?whole:r.kind==='iris_chat'?receiptTokens:compact;
 const knownCache=!image&&!unknownUsage&&r.reported===true&&r.cached!=null;
 const cachedNum=knownCache?Math.min(inputNum,Number(r.cached)||0):0;
 const dur=Number(r.duration_ms)||0;
 const statusParts=[DETAIL_USAGE_LABELS[effectiveUsage]||'未知'];
 if(outcomeLabel)statusParts.push(outcomeLabel);
 if(partialOutput)statusParts.push('部分输出');
 return {
  time:timeFmt(r.at),
  role:roleName(r.role),
  model:(image?'生图 · ':'')+(r.model||'—'),
  status:statusParts.join(' · '),
  input:unknownUsage?'未报告':format(inputNum),
  cached:image?'不适用':knownCache?format(cachedNum):'未报告',
  output:unknownUsage?'未报告':format(r.output),
  duration:dur?(dur/1000).toFixed(1)+' 秒':'—',
 };
}

export function usageTilesModel(u={},context={}){
 const windowSize=Number(context?.target)||Number(context?.model_window)||Number(context?.window)||0;
 const percent=formatContext(context);
 const knownTokens=!u.samples||(u.reported||0)>0||(u.estimated||0)>0;
 const breakdown=[];
 if(u.reported>0)breakdown.push('实报 '+whole(u.reported));
 if(u.estimated>0)breakdown.push('估算 '+whole(u.estimated));
 if(u.unknown>0)breakdown.push('未知 '+whole(u.unknown));
 const outcomes=u.outcomes||{};
 const lifecycle=[];
 if(outcomes.failed>0)lifecycle.push('失败 '+whole(outcomes.failed));
 if(outcomes.stream_error>0)lifecycle.push('断流 '+whole(outcomes.stream_error));
 if(outcomes.retried>0)lifecycle.push('重传 '+whole(outcomes.retried));
 if(u.partialOutputs>0)lifecycle.push('部分输出 '+whole(u.partialOutputs));
 if(u.recovery?.recovered===true&&u.stale!==true)lifecycle.push('失败后已恢复');
 if(u.stale===true)lifecycle.push('采样已过期');
 const subParts=[`${whole(u.samples)} 次请求`];
 if((u.estimated>0||u.unknown>0)&&breakdown.length)subParts.push(breakdown.join(' / '));
 if(lifecycle.length)subParts.push(lifecycle.join(' / '));
 const inputSub=subParts.join(' · '),media=imageReadout(u.image);
 const amount=media||context?.last_input?receiptTokens:compact;
 return [
  {label:'输入',value:knownTokens?amount(u.input):'未报告',sub:inputSub,meter:null},
  {label:'输出',value:knownTokens?amount(u.output):'未报告',sub:u.reasoning===null?'思考未报告':'含思考 '+amount(u.reasoning),meter:null},
  {label:'缓存命中',value:u.cacheRate===null?'未报告':u.cacheRate+'%',sub:[u.cacheReported?amount(u.cached):'',u.cacheRate==null?'':cacheReporting(u)].filter(Boolean).join('　'),meter:u.cacheRate},
  {label:context?.last_input?'上下文 · 上次输入':context?.local_projection===true?'上下文（已精简）':'上下文',value:percent,sub:context?.last_input?(context.estimated?'估算 ':'')+whole(context.tokens)+(windowSize?' / '+whole(windowSize):' tokens'):windowSize>0?compact(context.tokens)+' / '+compact(windowSize):'请求开始后显示',meter:windowSize>0?Number(context.tokens)/windowSize*100:null},
  ...(media?[{...media,meter:null}]:[]),
 ];
}

export function paintUsage(root,{summary:u,context,ledger,ledgerError='',notes=[],range='run'}){
 const doc=root.ownerDocument,win=doc.defaultView,make=(tag,className,text)=>{const n=doc.createElement(tag);if(className)n.className=className;if(text!=null)n.textContent=text;return n;};
 const page=make('div','usage-page');
 page.dataset.range=range;
 function tile(label,value,sub,meter){
  const box=make('div','usage-tile');box.append(make('small','',label),make('b',value==='未报告'?'metric-unreported':'',value),make('span','usage-sub',sub));
  if(meter!=null){const bar=make('span','usage-meter'),fill=make('i');fill.style.width=Math.max(0,Math.min(100,meter))+'%';bar.append(fill);box.append(bar);}
  return box;
 }
 const tiles=make('div','usage-tiles');
 for(const t of usageTilesModel(u,context))tiles.append(tile(t.label,t.value,t.sub,t.meter));
 page.append(tiles);

 // Single smooth mouse-following tooltip shared by all charts on this usage page.
 const followTip=make('div','usage-follow-tip');
 followTip.hidden=true;followTip.setAttribute('role','tooltip');
 page.append(followTip);

 const rows=ledger?.recent||[];
 const format=u.image?.samples||context?.last_input?receiptTokens:compact;
 const {bars,bucketed,chartTitle,maxInput,maxOutput}=requestBars(range==='48h'&&ledger?.hourly?ledger.hourly:rows,range);
 const detailRows=rows.filter(r=>r&&!r.serviceRequests).slice(-60);

 function plot(title,legend,max,segments,mode){
  const section=make('section','usage-section'),head=make('div','usage-head');head.append(make('h3','',title));
  if(legend.length){const list=make('div','usage-legend');for(const [name,color,total]of legend){const item=make('span');const mark=make('i');mark.style.background=color;item.append(mark,doc.createTextNode(name+' '+format(total)));list.append(item);}head.append(list);}
  const area=make('div','usage-plot'),axis=make('div','usage-axis'),track=make('div','usage-bars');
  axis.append(make('span','',format(max)),make('span','','0'));
  const barEls=[];
  bars.forEach(bar=>{
   const column=make('div','usage-bar');
   for(const [value,color]of segments(bar)){if(value<=0||max<=0)continue;const part=make('i');part.style.height=value/max*100+'%';part.style.background=color;column.append(part);}
   const lines=barTooltipLines(bar,mode,format);
   column.tabIndex=0;
   column.setAttribute('aria-label',lines.map(pair=>pair.join(' ').trim()).join('，'));
   column._tipLines=lines;
   barEls.push(column);
   track.append(column);
  });

  // Smooth continuous mouse-following tooltip across bars without hide/show flicker.
  let activeBar=null;
  const setTipContent=lines=>{
   const entries=lines.flatMap(([key,value])=>key?[make('span','',key),make('b','',value)]:[make('strong','',value)]);
   followTip.replaceChildren(...entries);
  };
  const placeTip=(clientX,clientY)=>{
   const pageRect=page.getBoundingClientRect();
   const tipW=followTip.offsetWidth||180,tipH=followTip.offsetHeight||60;
   let x=clientX-pageRect.left+14;
   let y=clientY-pageRect.top-tipH-10;
   if(x+tipW>pageRect.width-4)x=Math.max(4,clientX-pageRect.left-tipW-14);
   if(y<4)y=clientY-pageRect.top+16;
   y=Math.max(4,Math.min(y,pageRect.height-tipH-4));
   followTip.style.transform=`translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`;
  };
  const findBarAt=clientX=>{
   const rect=track.getBoundingClientRect();
   if(!barEls.length||clientX<rect.left||clientX>rect.right)return null;
   let nearest=null,bestDist=Infinity;
   for(const el of barEls){
    const r=el.getBoundingClientRect();
    if(clientX>=r.left-2&&clientX<=r.right+2)return el;
    const mid=(r.left+r.right)/2,d=Math.abs(clientX-mid);
    if(d<bestDist&&d<=24){bestDist=d;nearest=el;}
   }
   return nearest;
  };
  const activateBar=(barEl,x,y)=>{
   if(!barEl){
    if(activeBar){activeBar.classList.remove('active');activeBar=null;}
    followTip.hidden=true;return;
   }
   if(activeBar!==barEl){
    activeBar?.classList.remove('active');
    activeBar=barEl;activeBar.classList.add('active');
    setTipContent(barEl._tipLines);
   }
   followTip.hidden=false;
   placeTip(x,y);
  };
  track.addEventListener('pointermove',ev=>{
   const hit=ev.target.closest?.('.usage-bar')||findBarAt(ev.clientX);
   activateBar(hit,ev.clientX,ev.clientY);
  });
  track.addEventListener('pointerleave',()=>activateBar(null));
  track.addEventListener('focusin',ev=>{
   const barEl=ev.target.closest?.('.usage-bar');
   if(!barEl)return;
   const r=barEl.getBoundingClientRect();
   activateBar(barEl,r.left+r.width/2,r.top);
  });
  track.addEventListener('focusout',()=>activateBar(null));

  area.append(axis,track);section.append(head,area);
  const edge=make('div','usage-edge');
  edge.append(make('span','',bars[0]?.edge||clock(bars[0]?.at)),make('span','',bars.length>1?(bars.at(-1)?.edge||clock(bars.at(-1)?.at)):''));
  section.append(edge);
  return section;
 }
 if(bars.length){
  const sum=key=>bars.reduce((n,b)=>n+b[key],0),legend=[['命中缓存',HIT,sum('cached')],['未命中',MISS,sum('miss')]];
  if(sum('unknown')>0)legend.push(['未报告',UNKNOWN,sum('unknown')]);
  const seriesTitle=(u.image?.samples?'对话 · ':'')+chartTitle;
  page.append(plot(seriesTitle+'的输入',legend,maxInput,bar=>[[bar.unknown,UNKNOWN],[bar.miss,MISS],[bar.cached,HIT]],'input'));
  page.append(plot(seriesTitle+'的输出',[],maxOutput,bar=>[[bar.output,OUTPUT]],'output'));
 }else if(ledgerError)page.append(make('p','usage-note','请求记录暂时读不到：'+ledgerError));
 function table(title,columns,list){
  const section=make('section','usage-section'),scroll=make('div','usage-scroll'),box=make('table','usage-table'),head=make('tr');
  if(title)section.append(make('h3','',title));
  for(const [name,numeric]of columns){const cell=make('th',numeric?'num':'',name);cell.scope='col';head.append(cell);}
  const thead=make('thead'),tbody=make('tbody');thead.append(head);
  for(const cells of list){const row=make('tr');cells.forEach((value,i)=>{const cell=make('td',columns[i][1]?'num':'',value);row.append(cell);});tbody.append(row);}
  box.append(thead,tbody);scroll.append(box);section.append(scroll);return section;
 }
 const rate=row=>row.image?.samples&&row.image.samples===row.samples?'不适用':row.cacheRate==null?'未报告':row.cacheRate+'%';
 const groupTok=(row,key)=>{
  if(row.requests&&!row.reported&&!row.estimated&&!row.input&&!row.output)return '未报告';
  return row.image?.samples===row.samples&&row.samples>0?whole(row[key]):format(row[key]);
 };
 if(ledger?.roles?.length){
  const model=role=>rows.filter(r=>r.role===role).at(-1)?.model||'';
  page.append(table('按角色',[['角色'],['模型'],['请求',1],['输入',1],['输出',1],['缓存',1]],ledger.roles.map(r=>[roleName(r.name),model(r.name),whole(r.requests),groupTok(r,'input'),groupTok(r,'output'),rate(r)])));
 }
 if(ledger?.models?.length&&(ledger.models.length>1||u.image?.samples))page.append(table('按模型',[['模型'],['请求',1],['输入',1],['输出',1],['缓存',1]],ledger.models.map(r=>[(r.image?.samples&&r.image.samples===r.samples?'生图 · ':'')+(r.name||'未知'),whole(r.requests),groupTok(r,'input'),groupTok(r,'output'),rate(r)])));
 if(detailRows.length){
  const more=make('details','usage-more');more.open=root.dataset.usageMore==='true';more.addEventListener('toggle',()=>{root.dataset.usageMore=String(more.open);});
  const timeFmt=range==='run'?clock:dateClock;
  more.append(make('summary','','最近 '+detailRows.length+' 次模型请求明细'),table('',[['时间'],['角色'],['模型'],['状态'],['输入',1],['命中',1],['输出',1],['耗时',1]],[...detailRows].reverse().map(r=>{
   const d=usageDetailRow(r,timeFmt);
   return [d.time,d.role,d.model,d.status,d.input,d.cached,d.output,d.duration];
  })));
  page.append(more);
 }
 const foot=make('div','usage-notes');
 if(u.image?.samples)foot.append(make('p','usage-note','输入和输出总量已包含生图用量。生图按请求计数，未报告的用量不计入总量。缓存与上下文只统计对话。'));
 if(context?.local_projection===true)foot.append(make('p','usage-note','本轮按模型容量精简了历史。完整对话仍保存在本机，窗口足够时自动恢复。'));
 for(const note of notes)foot.append(make('p','usage-note',note));page.append(foot);
 const top=root.scrollTop;root.replaceChildren(page);root.scrollTop=top;
}
