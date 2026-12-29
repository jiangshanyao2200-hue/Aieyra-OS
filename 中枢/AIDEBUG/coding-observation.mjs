// AI-CHAIN: hub.agent-bridge -> code.canvas | 本机只留数值和窗口证据，排除原始对话与请求体
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

const finite=value=>Number.isFinite(value)?value:null;
export function describeTurn(t,seat){
 const a=t.audit||{},c=a.cache||{},k=a.checks||{},paired=!!c.comparedToTurnId;
 const usage=t.reply?.usage,tools=t.reply?.tool_calls,result=t.parsed.lastToolResult;
 // Keep only lengths and estimates. A receipt can recur in later history;
 // metrics counts it only at its authenticated return sequence.
 return {seq:t.seq,seat,state:t.state,protocol:t.parsed.protocol,model:t.parsed.model,
  tools:t.parsed.toolNames.length,at:t.receivedAt,end:t.completedAt??null,ms:finite(t.elapsedMs),
  prompt:finite(usage?.prompt_tokens)??finite(t.parsed.estimatedPromptTokens),
  output:finite(usage?.completion_tokens),reasoning:finite(usage?.reasoning_tokens),
  toolOutput:tools?.length?Math.ceil(JSON.stringify(tools).length/3.5):null,
  receiptInput:typeof result?.text==='string'?Math.ceil(JSON.stringify(result.text).length/3.6):null,
  issues:(a.issues||[]).map(i=>i.code),cache:paired?{
   shared:finite(c.sharedPrefixChars),estimated:finite(c.estimatedCachedTokens),firstChange:finite(c.firstDivergenceIndex),
   system:k.systemPrefixStable,tools:k.toolSchemaStable,history:k.historyPrefixStable}:null};
}
const sum=values=>values.filter(Number.isFinite).reduce((s,v)=>s+v,0);
const total=values=>values.every(Number.isFinite)?sum(values):null;
const ratio=(a,b)=>Number.isFinite(a)&&b>0?a/b:null;
function timing(values){
 const rows=values.filter(Number.isFinite).sort((a,b)=>a-b);
 const at=q=>rows.length?rows[Math.ceil(rows.length*q)-1]:null;
 return {samples:rows.length,p50:at(.5),p95:at(.95),max:at(1),sum:rows.length?sum(rows):null};
}
// One request may issue multiple tools. Their output is measured as one
// serialized array, while each matched receipt belongs to exactly one input.
function budget(turns,calls){
 const rows=turns.filter(t=>t.state==='completed'),paired=rows.filter(t=>t.cache);
 const inputTokens=rows.length?total(rows.map(t=>t.prompt)):null;
 const outputTokens=rows.length?total(rows.map(t=>t.output)):null;
 const reasoningTokens=rows.length?total(rows.map(t=>t.reasoning)):null;
 const comparableInputTokens=total(paired.map(t=>t.prompt));
 const prefixTokens=total(paired.map(t=>t.cache.estimated));
 const bySeq=new Map(turns.map(t=>[t.seq,t]));
 const toolCallTokens=total([...new Set(calls.map(c=>c.seq))].map(seq=>bySeq.get(seq)?.toolOutput));
 const toolReceiptTokens=total([...new Set(calls.filter(c=>c.received!=null).map(c=>c.received))].map(seq=>bySeq.get(seq)?.receiptInput));
 return {completed:rows.length,inputTokens,outputTokens,reasoningTokens,totalTokens:total([inputTokens,outputTokens]),
  inputSamples:rows.filter(t=>Number.isFinite(t.prompt)).length,outputSamples:rows.filter(t=>Number.isFinite(t.output)).length,
  comparisons:paired.length,stable:paired.filter(({cache:c})=>c.system&&c.tools&&c.history).length,
  promptTokens:comparableInputTokens, // Legacy denominator excludes the first request per seat.
  comparableInputTokens,prefixTokens,comparablePrefixShare:ratio(prefixTokens,comparableInputTokens),
  allPrefixShare:ratio(prefixTokens,inputTokens),nonPrefixTokens:inputTokens!=null&&prefixTokens!=null?inputTokens-prefixTokens:null,
  toolCallTokens,toolReceiptTokens,toolPayloadTokens:total([toolCallTokens,toolReceiptTokens])};
}
function retriesAfterFailure(calls){
 const previous=new Map(),retries=[];
 for(const c of calls){
  const key=JSON.stringify([c.seat,c.tool,c.action]);
  if(previous.get(key)?.ok===false)retries.push(c);
  if(c.received!=null)previous.set(key,c);
 }
 return retries;
}
function callCounts(calls){
 const retries=retriesAfterFailure(calls);
 return {failures:calls.filter(c=>c.received!=null&&!c.ok).length,awaiting:calls.filter(c=>c.received==null).length,
  repeatedAfterFailure:retries.length,recovered:retries.filter(c=>c.ok).length,
  retryReturnMs:timing(retries.map(c=>c.returnMs)),waitForResultMs:timing(calls.filter(c=>c.action==='task_result').map(c=>c.returnMs))};
}
// Geometry is sampled in the underlying canvas even while the native
// conversation is above it. Only folded frames can attest to its layout.
function layoutOf(layout){
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 const lane=v=>v&&[v.rows,v.visible,v.locatable].every(count)&&v.visible<=v.rows&&v.locatable<=v.rows&&
  typeof v.scrollable==='boolean'&&typeof v.belowAvatar==='boolean'?
  {rows:v.rows,visible:v.visible,locatable:v.locatable,scrollable:v.scrollable,belowAvatar:v.belowAvatar}:null;
 const workspace=lane(layout?.workspace),executor=lane(layout?.executor);
 if(!workspace||!executor||!count(layout.overlaps)||!count(layout.dependencies))return null;
 const review=typeof layout.ready==='boolean'&&[layout.checkedFiles,layout.focusRows,layout.ranges].every(count);
 return {workspace,executor,overlaps:layout.overlaps,dependencies:layout.dependencies,
  ...(typeof layout.compared==='boolean'&&{compared:layout.compared}),
  ...(review&&{checkedFiles:layout.checkedFiles,ready:layout.ready,focusRows:layout.focusRows,ranges:layout.ranges})};
}
function canvasMetrics(frames){
 const mapped=frames.filter(f=>f.board?.visible===true&&f.board.mapped===true);
 const folded=mapped.filter(f=>f.board.expanded===false);
 const samples=folded.map(f=>layoutOf(f.board.layout)).filter(Boolean);
 if(!frames.some(f=>layoutOf(f.board?.layout)))return null;
 const count=predicate=>samples.length?samples.filter(predicate).length:null;
 const observed=samples.filter(l=>typeof l.ready==='boolean');
 const review=observed.length?{reviewFrames:observed.length,readyFrames:observed.filter(l=>l.ready).length,
  focusFrames:observed.filter(l=>l.focusRows).length,rangeFrames:observed.filter(l=>l.ranges).length,
  maxCheckedFiles:Math.max(...observed.map(l=>l.checkedFiles))}:{};
 const misplaced=lane=>lane.rows>0&&!lane.belowAvatar;
 return {...review,foldedMappedFrames:folded.length,measuredFoldedFrames:samples.length,
  expandedMappedFrames:mapped.filter(f=>f.board.expanded===true).length,
  bothLanesFrames:count(l=>l.workspace.rows>0&&l.executor.rows>0),
  misalignedFrames:count(l=>misplaced(l.workspace)||misplaced(l.executor)),
  overlapFrames:count(l=>l.overlaps>0),scrollableFrames:count(l=>l.workspace.scrollable||l.executor.scrollable),
  maxDependencies:samples.length?Math.max(...samples.map(l=>l.dependencies)):null};
}
export function metrics(event,frames=[]){
 // Never add repeated polling snapshots, pending work or tool subtotals to token totals.
 const turns=[...new Map(event.turns.map(t=>[t.seq,t])).values()].sort((a,b)=>a.seq-b.seq);
 const calls=[...new Map(event.calls.map((c,i)=>[c.call??i,c])).values()].sort((a,b)=>a.seq-b.seq);
 const roles=[...new Set(turns.map(t=>t.seat))].map(seat=>{
  const rows=turns.filter(t=>t.seat===seat),sent=calls.filter(c=>c.seat===seat);
  return {seat,turns:rows.length,calls:sent.length,waitMs:sum(rows.map(t=>t.ms)),...budget(rows,sent),...callCounts(sent)};
 });
 const time=seq=>Date.parse(turns.find(t=>t.seq===seq)?.at);
 // This trace has no task identifiers. Never time a span between unrelated
 // dispatches or assign an overlapping result to an arbitrary sender.
 const dispatches=calls.filter(c=>c.action==='dispatch'&&c.ok);
 const dispatch=dispatches.length===1?dispatches[0]:null;
 const last=dispatch&&calls.findLast(c=>c.seat===dispatch.seat&&c.action==='task_result'&&c.ok&&c.seq>dispatch.seq);
 const elapsed=last?time(last.received)-time(dispatch.received):null;
 const start=time(turns[0]?.seq),ends=turns.map(t=>Date.parse(t.end));
 const wall=ends.length&&ends.every(Number.isFinite)?Math.max(...ends)-start:null;
 const ordinary=calls.filter(c=>c.action!=='task_result');
 return {roles,turns:turns.length,tools:calls.length,ok:calls.filter(c=>c.ok).length,canvas:canvasMetrics(frames),
  ...budget(turns,calls),...callCounts(calls),toolReturnMs:timing(ordinary.map(c=>c.returnMs)),
  wallMs:wall>=0?finite(wall):null,handoffMs:elapsed>=0?finite(elapsed):null,dispatches:dispatches.length,
  partialHistory:turns.some((t,i)=>t.seq!==i+1),telemetry:event.telemetry??null,serverCacheHitRate:null,
  tokenSource:'local-gateway-estimate',cacheSource:'local-prefix-estimate',captureErrors:event.errors?.length??0};
}
// A Windows viewer can briefly hold the old index without FILE_SHARE_DELETE.
// Keep the last complete file readable and retry only the atomic handover.
export function atom(file,body){
 const tmp=file+'.'+randomUUID()+'.tmp';
 const fd=fs.openSync(tmp,'wx',0o600);
 try{
  try{fs.writeFileSync(fd,body)}finally{fs.closeSync(fd)}
  for(let n=0;;n++){
   try{fs.renameSync(tmp,file);return}
   catch(e){
    if(n>=5||!['EPERM','EACCES','EBUSY'].includes(e.code))throw e;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,5*(2**n));
   }
  }
 }catch(e){
  try{fs.unlinkSync(tmp)}catch{}
  throw e;
 }
}
export function writeReview(out,run,event,frames){
 // Drop paths, actions and any future free-form evidence fields before
 // embedding the per-frame data in a portable review.
 const reviewFrames=frames.filter(f=>/^[\w-]+\.png$/.test(f.file)).map(f=>{
  const b=f.board||{};
  return {file:f.file,ms:finite(f.ms),turns:finite(f.turns),pending:finite(f.pending),
   seat:['mira','aria','program'].includes(f.seat)?f.seat:null,
   label:f.label==='启动 Aieyra OS'?f.label:undefined,
   board:{visible:b.visible===true,mapped:b.mapped===true,connected:b.connected===true,standby:b.standby===true,
    expanded:typeof b.expanded==='boolean'?b.expanded:null,files:finite(b.files),steps:finite(b.steps),layout:layoutOf(b.layout)}};
 });
 const summary=metrics(event,reviewFrames);
 summary.captureMs=timing(frames.map(f=>f.captureMs));
 atom(path.join(out,'metrics.json'),JSON.stringify(summary,null,2));
 const data=JSON.stringify({summary,build:run.build,done:run.finished,passed:run.passed,
  frames:reviewFrames,turns:event.turns,calls:event.calls})
  .replaceAll('<','\\u003c');
 atom(path.join(out,'观察.html'),head+data+tail);
}
const head=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Coding · 双人协作回放</title><style>
*{box-sizing:border-box}body{margin:0 auto;padding:26px 3.5vw 42px;background:#0b141d;color:#e6f1fa;max-width:1750px;font:14px/1.6 "Microsoft YaHei UI",sans-serif}
header,.controls,section,aside{display:flex;align-items:center;gap:16px}header{justify-content:space-between;margin-bottom:15px}
h1{font-size:23px;font-weight:600;letter-spacing:1px;margin:3px 0}small,#time,p{color:#99b2c8}small{letter-spacing:.12em}
strong,#result{color:#82e1c9}section{align-items:stretch;gap:18px}article{width:calc(100% - 315px)}
img{border:1px solid #2d4255;display:block;width:100%;height:auto;border-radius:14px;background:#14222f;aspect-ratio:16/9;object-fit:contain}
.controls{gap:8px;padding:14px 0}button{font:inherit;cursor:pointer;appearance:none;border:1px solid #2c465a;background:#142430;color:#d3e5f3;padding:7px 14px;border-radius:9px}
button:hover,button.current{background:#1c3c49;color:#8af2db;border-color:#458d92}
#play{background:#88e4ce;color:#0b2630;min-width:68px}
input{flex:1;min-width:30px;accent-color:#85e0ca}#time{font-variant-numeric:tabular-nums}
nav{flex:1;overflow:auto;max-height:min(69vh,50vw);min-height:260px}nav button{display:block;text-align:left;width:100%;border:1px solid transparent;background:transparent;padding:9px 10px;margin-bottom:4px;font-size:14px}
nav small{padding-right:12px;font-family:monospace}aside{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin:13px 0 24px}
aside div{padding:13px 18px;border-radius:12px;background:#132531}aside b{display:block;font-size:20px;color:#dbebfb}
table{border-collapse:collapse;width:100%;white-space:nowrap;font-size:13px}td,th{padding:9px 12px;border-bottom:1px solid #213747;text-align:left;font-variant-numeric:tabular-nums}th{color:#9fbbd0}
h2{font-weight:500;font-size:17px}details{margin-top:23px}summary{cursor:pointer}p{margin:10px 0}.wrap{overflow:auto}.warn{color:#ffb58b}
#geometry{padding-top:9px;margin-top:12px;border-top:1px solid #2d4255;font-variant-numeric:tabular-nums}
#geometry p{margin:3px 0}#geometry b{margin-right:12px;color:#82e1c9}#geometry b.aria{color:#9cc9ff}
@media(max-width:890px){body{padding:18px 14px}section{display:block}article{width:100%}nav{min-height:0;max-height:180px}header{flex-wrap:wrap}.controls button{padding:6px 8px}#time{font-size:12px}}
</style>
<header><div><small>AIEYRA OS　/　CODING　·　LOCAL</small><h1>Mira 与 Aria 的协作过程</h1></div><div id="result"></div></header>
<section><article><a id="full" target="_blank" rel="noopener"><img alt="所选时刻的隔离系统窗口" id="scene"></a>
<div class="controls"><button id="prev" aria-label="上一帧">‹</button><button id="play">播放</button><button id="next" aria-label="下一帧">›</button><input type="range" id="scrub" aria-label="帧" min="0" value="0"><span id="time"></span></div>
<strong id="description"></strong><div id="geometry" aria-label="当前画布布局"></div></article><nav id="rail" aria-label="关键画面"></nav></section>
<p id="canvasSummary"></p>
<aside id="stats"></aside>
<p id="timing"></p><p id="perf"></p>
<p id="frameCoverage"></p>
<details id="slowFrames" hidden><summary>慢动画帧样本</summary><div class="wrap"><table id="slowRows"></table></div>
<p>每段保留有限样本，按动画帧耗时排序。关联脚本与强制布局时间可能重叠，不能单独证明卡顿原因。</p></details>
<h2>本地 token 估算</h2><p id="coverage"></p>
<div class="wrap"><table id="tokens"></table></div>
<p>只计已完成请求。按本地网关的规范文本长度估算，输入每 3.6 个字符约 1 token，输出每 3.5 个字符约 1 token。推理只含网关收到的推理字段，已含在输出中。工具调用和回执按序列化长度单列估算，不再加进总计。缺数据用「—」表示。</p>
<p>可比输入从同席第二轮算起，全量输入包含各席首轮。前缀量按同席相邻请求的共同开头估算，差额为全量输入减去前缀。没有供应商计费数据，服务端缓存命中率未知。</p>
<h2>协作与等待</h2><div class="wrap"><table id="roles"></table></div>
<p>作答等待包括本机操作员与子 Agent 的响应时间。并行等待和交接耗时可能重叠。失败后再次调用同席相同工具和动作计为一次疑似重试。多次派工时此记录无法唯一配对，交接总时长留空。</p>
<details open><summary>工具回执与轮次</summary><div class="wrap"><table id="trace"></table></div></details>
<p>回执间隔从提交工具调用到同席下一次携带回执的请求，包含 OS 调度与上下文组装。派工耗时从派工签收到取回结果。播放按事件跳转，左侧为实际采集时间。点击画面可看原图。</p><small id="build"></small>
<script>
const d=`;
const tail=`;
const $=id=>document.getElementById(id);
const add=(p,tag,t)=>{const el=document.createElement(tag);if(t!=null)el.textContent=t;p.append(el);return el};
const who=s=>({aria:'Aria',mira:'Mira',program:'程序席'})[s]||'等待';
const seconds=t=>Number.isFinite(t)?(t/1000).toFixed(1)+' s':'—';
const clock=t=>Math.floor(t/60000).toString().padStart(2,'0')+':'+(Math.floor(t/1000)%60).toString().padStart(2,'0');
const {summary:m,turns,calls,frames}=d;
const n=v=>Number.isFinite(v)?v.toLocaleString('zh-CN'):'—';
const returned=calls.filter(c=>Number.isSafeInteger(c.received)&&c.received>c.seq).sort((a,b)=>a.received-b.received||a.seq-b.seq);
$('result').textContent=d.done?(d.passed?'证据核验通过':'存在未通过项，见 proof.json'):'正在采集，刷新查看最新画面';
if(d.done&&!d.passed)$('result').className='warn';
$('build').textContent='BUILD　'+(d.build||'—');
let idx=0,timer=0;
function caption(f){
 if(f.label)return f.label;
 if(!f.board.connected&&f.board.standby)return '双人待命 · 等待关联';
 const c=returned.findLast(c=>c.received<=f.turns);
 if(!f.turns)return f.board.connected?'已关联 · 文件地图':'尚未关联';
 if(!f.pending&&f.turns===turns.length&&turns.at(-1)?.state==='completed'&&!calls.some(c=>c.seq===f.turns))return '回信已返回';
 if(!c)return who(f.seat)+' · 接收任务';
 const name=({dispatch:'发送委派',task_result:'取回结果',focus:'定位文件',verify:'校验版本',note:'写入复核',read_file:'读取文件',edit_file:'编辑文件',board:'检查画布',open:'打开工具'})[c.action||c.tool]||c.action||c.tool;
 return who(c.seat)+' · '+name+(c.ok?'':' · 异常');
}
const buttons=frames.map((f,i)=>{const b=add($('rail'),'button');add(b,'small',clock(f.ms));add(b,'span',caption(f));b.onclick=()=>{stop();show(i)};return b});
function showLayout(b){
 const box=$('geometry'),l=b.layout;
 box.replaceChildren();
 if(!l){add(box,'p','本帧没有布局记录');return;}
 if(b.expanded!==false)add(box,'p',b.expanded?'对话已展开，以下为底层布局，未扣除对话遮挡。':'对话状态未知，仅记录底层布局。').className='warn';
 for(const [seat,v] of [['mira',l.workspace],['aria',l.executor]]){
  const line=add(box,'p');
  add(line,'b',who(seat)).className=seat;
  if(!v.rows){add(line,'span','暂无操作');continue;}
  add(line,'span',[v.belowAvatar?'头像下方':'与头像错位','完整行 '+v.visible+' / '+v.rows,'可定位 '+v.locatable+' 条',v.scrollable?'可滚动':'无滚动'].join('　·　')).className=v.belowAvatar?'':'warn';
 }
 if(l.compared)add(box,'p','选中文件的两份核验记录在各自头像下同时可见。');
 if(typeof l.ready==='boolean')add(box,'p','版本核验标记 '+l.checkedFiles+' 个文件　·　可定位的聚焦记录 '+l.focusRows+' 条　·　滚动范围 '+l.ranges+' 处'+(l.ready?'　·　已核验，待回信':''));
 add(box,'p','与列表重叠的文件节点 '+l.overlaps+' 个　·　已绘制依赖线 '+l.dependencies+' 条').className=l.overlaps?'warn':'';
}
function show(index){
 if(!frames.length)return;
 idx=Math.min(frames.length-1,Math.max(0,index));
 const f=frames[idx],b=f.board;
 $('time').textContent=clock(f.ms)+'　'+(idx+1)+' / '+frames.length;
 $('scrub').value=idx;$('scene').src=f.file;$('full').href=f.file;
 $('description').textContent=[caption(f),b.expanded==null?'视图状态未知':b.expanded?'对话展开':'画布视图',(b.files??'—')+' 个文件',(b.steps??'—')+' 个步骤',f.pending+' 个待回信'].join('　·　');
 showLayout(b);
 const ranges=m.telemetry?.frameRanges;
 if(Array.isArray(ranges)){
  const w=ranges.find(w=>w.from<=f.ms&&f.ms<w.to);
  const msg=!w||w.missing?'此时没有已确认的采样，不能判断是否流畅。':
   '同一采样段 '+w.segment+'　·　'+(w.estimated?'约 ':'')+clock(w.from)+' – '+clock(w.to)+
   '　·　段内最长间隔 '+n(w.maxFrameMs)+' ms。仅供对照，不能归因到当前操作。';
  add($('geometry'),'p',msg);
 }
 buttons.forEach((b,i)=>b.classList.toggle('current',idx===i));
 $('rail').scrollTop=buttons[idx].offsetTop-buttons[0].offsetTop-100;
}
function stop(){clearInterval(timer);timer=0;$('play').textContent='播放'}
$('play').onclick=()=>{if(timer)return stop();if(idx===frames.length-1)show(0);$('play').textContent='暂停';timer=setInterval(()=>idx<frames.length-1?show(idx+1):stop(),1850)};
$('scrub').max=Math.max(0,frames.length-1);$('scrub').oninput=e=>{stop();show(+e.target.value)};
$('prev').onclick=()=>{stop();show(idx-1)};$('next').onclick=()=>{stop();show(idx+1)};
document.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();stop();show(idx+(e.key==='ArrowRight'?1:-1))}});
show(d.done?0:frames.length-1);
if(!d.done){
 const follow=add($('result'),'button','跟随现场');
 let refresh;
 function live(){
  follow.textContent='暂停跟随';stop();refresh=setTimeout(()=>location.reload(),3800);
 }
 follow.onclick=()=>{
  if(refresh){clearTimeout(refresh);refresh=null;follow.textContent='跟随现场';location.hash='';}
  else{location.hash='live';live();}
 };
 if(location.hash==='#live')live();
}
const g=m.canvas;
$('canvasSummary').textContent=g?'已映射且对话折叠 '+g.foldedMappedFrames+' 帧，实测 '+g.measuredFoldedFrames+' 帧。其中两侧均有操作 '+n(g.bothLanesFrames)+' 帧，头像错位 '+n(g.misalignedFrames)+' 帧，节点重叠 '+n(g.overlapFrames)+' 帧。另有 '+g.expandedMappedFrames+' 帧对话展开，未计入布局统计。':'未采集画布布局，错位与重叠情况未知。';
const pct=v=>Number.isFinite(v)?(v*100).toFixed(1)+'%':'—';
const items=[['已完成请求',m.completed+' / '+m.turns],['估计输入',n(m.inputTokens)],['估计输出',n(m.outputTokens)],['工具成功',m.ok+' / '+m.tools],['首请求至末回信',seconds(m.wallMs)],['派工至取回',seconds(m.handoffMs)],['实窗记录',frames.length+' 帧'],['取帧异常',m.captureErrors]];
for(const [key,v] of items){
 const box=add($('stats'),'div');add(box,'small',key);add(box,'b',v);
}
const row=(id,values,head=false)=>{const tr=add($(id),'tr');for(const t of values)add(tr,head?'th':'td',t??'—');return tr};
$('coverage').textContent=(m.partialHistory?'记录有缺口，以下只统计可见轮次。':'')+'已记录输入 '+m.inputSamples+' 轮，输出 '+m.outputSamples+' 轮。';
if(m.partialHistory)$('coverage').className='warn';
const ordinary=m.toolReturnMs;
$('timing').textContent=(ordinary.samples?'普通工具回执中位数 '+ordinary.p50+' ms，P95 为 '+ordinary.p95+' ms。':'')+'取回委派结果 '+m.waitForResultMs.samples+' 次，累计等待 '+seconds(m.waitForResultMs.sum)+'。疑似重试 '+m.repeatedAfterFailure+' 次，其中 '+m.recovered+' 次恢复。';
if(m.telemetry){
 const {polls,reads,frameCount,maxFrameMs,longTasks,consoleErrors}=m.telemetry;
 $('perf').textContent='检查 '+polls+' 次，复用了 '+(polls-reads)+' 次未变化的请求记录。'+(frameCount?'主窗口采样 '+n(frameCount)+' 个间隔，最长 '+n(maxFrameMs)+' ms，超过 32 ms 的间隔 '+n(m.telemetry.over32ms)+' 个，长任务 '+n(longTasks)+' 个。':'')+(consoleErrors==null?'':'控制台记录 '+consoleErrors+' 条。');
 const p=m.telemetry;
 if(p.frameSegments!=null){
  $('frameCoverage').textContent='已汇总 '+p.frameSegments+' 段，有效采样'+(p.frameDurationEstimated?'约 ':' ')+seconds(p.frameSampledMs)+'，缺失 '+p.frameMissingSegments+' 段，可能超时截断 '+p.frameTruncatedSegments+' 段。'+
   (p.frameSampling?'当前段采集中。':'采集跨度 '+seconds(p.frameElapsedMs)+'，切段及未覆盖时间 '+seconds(p.frameUnobservedMs)+'。');
  if(p.frameMissingSegments||p.frameTruncatedSegments)$('frameCoverage').className='warn';
 }
 if(p.longFrames?.length){
  $('slowFrames').hidden=false;
  row('slowRows',['采样段','帧耗时 ms','阻塞 ms','渲染 ms','样式布局尾段 ms','关联脚本 · 耗时 / 强制布局 ms'],true);
  for(const f of p.longFrames)row('slowRows',[f.segment,n(f.ms),n(f.blockingMs),n(f.renderMs),n(f.styleLayoutTailMs),
   f.scripts.map(s=>(s.module==='unattributed'?'未归属':s.module)+' '+n(s.ms)+' / '+n(s.forcedLayoutMs)).join('　')||'—']);
 }
}
row('tokens',['席位','全部输入','输出','其中推理','输入＋输出','工具调用','工具回执','前缀','差额','可比输入','占可比','占全部'],true);
row('roles',['席位','请求','工具','失败','待回执','重试 / 恢复','作答等待','取回等待','稳定 / 可比'],true);
for(const r of [...m.roles,m]){
 const label=r.seat?who(r.seat):'合计';
 row('tokens',[label,...[r.inputTokens,r.outputTokens,r.reasoningTokens,r.totalTokens,r.toolCallTokens,r.toolReceiptTokens,r.prefixTokens,r.nonPrefixTokens,r.comparableInputTokens].map(n),pct(r.comparablePrefixShare),pct(r.allPrefixShare)]);
 if(r.seat)row('roles',[label,r.turns,r.calls,r.failures,r.awaiting,r.repeatedAfterFailure+' / '+r.recovered,seconds(r.waitMs),seconds(r.waitForResultMs.sum),r.stable+' / '+r.comparisons]);
}
row('trace',['轮次','席位','工具与动作','回执轮次','回执间隔','作答等待','输入','输出','共用字符','前缀变化位置','审计标记'],true);
for(const t of turns){
 const c=calls.find(c=>c.seq===t.seq);
 const tr=row('trace',[t.seq,who(t.seat),c?[c.tool,c.action].filter(Boolean).join(' · '):t.state==='completed'?'回信':'等待中',c?c.received==null?'等待':c.received+(c.ok?' ✓':' ×'):'—',c?.returnMs!=null?c.returnMs+' ms':'—',seconds(t.ms),n(t.prompt),n(t.output),t.cache?.shared,t.cache?.firstChange,t.issues?.join(' · ')||'—']);
 if(c?.received&&!c.ok)tr.className='warn';
}
</script></html>`;
