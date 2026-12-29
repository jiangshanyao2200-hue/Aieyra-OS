// AI-CHAIN: hub.agent-bridge -> hub.desktop-host | 在本机串起实际输入、工具与程序截图，仅保留本轮已核对的公开状态
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';

const tasks={
 link:['Lino','Link','检查联测办公室的工位状态。','读取工位名单'],
 center:['Nova','中枢','在工程地图里核对程序接入链路。','定位接入节点'],
 center_lab:['Vex','中枢','检查隔离环境里是否有上一轮回放。','查询回放记录'],
 core:['Eyra','首页','查看临时项目的文件清单。','读取文件列表'],
 workstation:['Vera','首页','列出当前可用的工作项目。','查询电脑项目'],
 executor:['Aria','Code','只读检查隔离项目地图中的 aidebug-probe.txt。','核对项目索引'],
 workspace:['Mira','Code','在项目地图里查找 aidebug-probe.txt。','核对项目索引'],
 iris:['Iris','Workspace','将隔离画布上的容器 C-001 重命名一次。','核对画布重命名'],
 settings:['Sera','设置','检查当前设置允许访问的本地项目。','读取项目状态'],
 browser:['Navi','浏览器','请在独立工作区打开本机测试页并核对该标签，不访问外部网站。','核对工作标签页'],
 operations:['Orin','运营','确认当前运营画布能否读取。','读取画布']
};
export function publicAgentRole(id){
 if(typeof id!=='string'||!Object.hasOwn(tasks,id))return null;
 const [name,app]=tasks[id];
 return {id,name,app};
}
export const observationTask=id=>Object.hasOwn(tasks,id)?tasks[id][2]:'只读确认此程序的对话能力。';
const phases={open:'打开程序',before:'初始画面',read:'外部收件',working:'任务画面',tool:'核对工具回执',peer:'观察席回信',
 confirmed:'确认答复',after:'完成画面',surface:'程序页面',office:'联测工位',coverage:'核对覆盖',startup:'启动接入',close:'退出'};
const num=n=>Number.isSafeInteger(n)&&n>=0?n:null;
// The viewer and the reply share the same bounded result. Never include
// arbitrary tool payloads, station names, filenames or peer mail.
export function resultCount(id,d){
 switch(id){
  case 'link':return num(d?.total??d?.stations);
  case 'executor':case 'core':return num(d?.total);
  case 'settings':case 'workstation':return num(d?.cached?.length);
  case 'browser':return num((d?.tabs??d?.data?.tabs)?.length);
  case 'operations':return num(d?.data?.board?.projects?.length);
  default:return null;
 }
}
export function observedResult(r){
 if(r.id==='iris')return r.confirmed&&r.toolOK&&r.receipt==='canvas-commit'?'已在画布核对容器重命名结果。':'';
 if(!r.toolOK)return '';
 if(r.id==='center')return (r.selected?'已打开':'已定位')+(r.choice==='provider'?'请求节点。':'协议接入节点。');
 if(r.id==='center_lab')return '已查阅隔离环境的回放记录。';
 if(r.id==='workspace')return '已在项目地图找到测试文件。';
 const n=num(r.count);
 if(n===null)return '';
 switch(r.id){
  case 'link':return '读到 '+n+' 个工位。';
  case 'core':case 'executor':return '在项目中找到 '+n+' 条匹配。';
  case 'settings':case 'workstation':return '本地记录了 '+n+' 个项目。';
  case 'browser':return '独立工作区有 '+n+' 个标签页。';
  case 'operations':return '画布上有 '+n+' 个项目。';
  default:return '';
 }
}
// The local turn can finish before the cross-role checks reject a reused
// receipt. Project only known step names, never raw diagnostics or IDs.
export function proofFailure(report,id){
 const gaps=report.proof?.gaps;
 const gap=Array.isArray(gaps)&&gaps.find(g=>g?.id===id);
 if(!gap)return '';
 switch(gap.missing?.[0]){
  case 'surface':return 'surface';
  case 'request':return 'read';
  case 'confirmation':case 'session':return 'confirmed';
  case 'ui-result':case 'frames':return 'after';
  case 'permission':case 'tool':case 'receipt':case 'navigation':case 'tab-count':case 'delegation':return 'tool';
  default:return 'review';
 }
}
export function observationData(report,observations){
 const finished=report.elapsedMs!==undefined;
 const rows=observations.map(r=>{
  const [name,app,task,action]=Object.hasOwn(tasks,r.id)?tasks[r.id]:['扩展程序','扩展',observationTask(r.id),'核对答复'];
  const operation=({pulse:'工位概况',roster:'工位名单',bridge:'协议接入',provider:'请求节点'})[r.choice];
  const label=operation?'观察席选择 · '+operation:action;
  const failed=r.failed||proofFailure(report,r.id);
  const frames=[];
  const selected=r.id==='center'&&r.selected===true&&r.selection?.name==='center-selection.png';
  const counts=selected&&r.snapshot;
  const value=n=>num(n)??'待核';
  const checkpoint=counts?'已登记角色 '+value(counts.registered)+' / '+value(counts.total)+
   ' · 系统告警 '+value(counts.system)+' · 控制台错误 '+value(counts.journal):'';
  if(/^[a-z][a-z0-9._-]{0,99}$/.test(r.id))for(const [step,title] of [['before','进入'],['working','执行'],['selection','选中'],['after','返回']]){
   if(step==='selection'&&!selected)continue;
   const file=r.id+'-'+step+'.png';
   if(r[step]?.name!==file)continue;
   const facts=[title+'画面'];
   if(step!=='before'&&num(r.firstMs)!==null)facts.push('外部收到请求 '+r.firstMs+' ms');
   if((step==='selection'||step==='after')&&r.toolOK===true)
    facts.push(label+(num(r.toolMs)===null?'':' '+r.toolMs+' ms'));
   if(step==='after'&&r.peerAcknowledged===true)facts.push('双方已签收');
   if(step==='after'&&r.confirmed===true)facts.push('原对话已确认回复');
   if(step==='after'&&r.id==='workstation'&&r.delegation?.owner==='core'&&r.delegation.parentReplyVisible===true)
    facts.push('Eyra 已显示委派回执');
   if(r.id==='link'&&num(r[step].seatWaitMs)!==null&&['idle','working'].includes(r.seatStates?.[step]))
    facts.push((r.seatStates[step]==='working'?'工位工作中':'工位空闲')+' · 等待画面 '+r[step].seatWaitMs+' ms');
   frames.push({file,title,facts});
  }
  return {name,app,task,label,frames,active:r.read===true,tool:r.toolOK===true,peer:r.peerAcknowledged===true,
   confirmed:r.confirmed===true,ok:r.ok===true&&!failed,failed:failed?phases[failed]||'核对结果':'',
   checkpoint,result:observedResult(r),elapsed:num(r.ms),first:num(r.firstMs),cost:num(r.toolMs)};
 });
 return {finished,passed:finished&&report.passed===true,stable:report.stable===true,
  failure:phases[report.failed]||'',paired:report.mode==='peers',
  turns:num(report.protocol?.turns),stableChecks:num(report.protocol?.stable),compared:num(report.protocol?.comparisons),
  journal:num(report.after?.journal),alerts:num(report.after?.system?.count),runtime:num(report.elapsedMs),rows};
}

export function writeObservation(dir,report,items){
 const data=JSON.stringify(observationData(report,items)).replaceAll('<','\\u003c');
 const temp=path.join(dir,'.observe-'+randomUUID()+'.tmp');
 fs.writeFileSync(temp,template.replace('/*DATA*/',()=>data),{flag:'wx'});
 fs.renameSync(temp,path.join(dir,'观察.html'));
}

const template=`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>联测观察 · Aieyra OS</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#101319;color:#eff4fc;font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif}
main{max-width:1600px;margin:auto;padding:clamp(14px,3vw,44px)}
header,.tools,footer,.bar,.rail button{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
header{justify-content:space-between;margin-bottom:24px}h1{font-size:clamp(20px,2.5vw,30px);margin:0;letter-spacing:.02em}
small,footer{font-size:13px;color:#a3b1c7}#status{padding:7px 15px;border-radius:24px;color:#83edcf;background:#16302f}
#status.warn{background:#412e1d;color:#ffd198}
.layout{display:grid;grid-template-columns:216px minmax(0,1fr);gap:24px}
.rail{display:grid;gap:5px;align-content:start}.rail button{gap:9px;min-height:46px;padding:10px 12px;text-align:left;flex-wrap:nowrap}
button{font:inherit;border:1px solid transparent;cursor:pointer;color:#cdd6e7;padding:7px 13px;border-radius:10px;background:#1a202b;transition:background .18s,color .18s}
button:focus-visible{outline:2px solid #b0f4e7}button:hover{background:#29364b}
button[aria-pressed=true]{color:#dafff8;border-color:#488477;background:#203b3c}
.rail strong{font-size:15px}.rail small{margin-left:auto}.rail b{color:#86ddc9}.rail b.warn{color:#ffc489}
.bar{gap:6px;margin-left:auto}.tools{margin-bottom:13px}.tools strong{font-size:18px}
.photo{display:grid;place-items:center;aspect-ratio:16/9;background:radial-gradient(ellipse at 75% 0,#344061,#131923 75%);border:1px solid #303a4a;border-radius:16px;overflow:hidden}
img{display:block;width:100%;height:100%;object-fit:contain;min-height:0}img[hidden],[hidden]{display:none!important}
#task{font-size:16px;margin:14px 0 6px}#facts{display:flex;gap:7px 20px;flex-wrap:wrap;color:#90dbc9;font-size:14px}
footer{border-top:1px solid #2e3540;padding-top:16px;margin-top:24px;justify-content:space-between}
@media(max-width:880px){.layout{grid-template-columns:100%;gap:13px}.rail{display:flex;overflow-x:auto;padding:3px}.rail button{flex-shrink:0}.rail small{display:none}.tools strong{width:100%}.bar{margin:0}button{padding:6px 10px}.tools{gap:8px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
<main><header><div><small>AIEYRA OS　/　AIDEBUG</small><h1>程序联测</h1></div><div id="status" role="status">正在接入</div></header>
<div class="layout"><nav class="rail" aria-label="程序" id="roles"></nav><section>
<div class="tools"><strong id="title">等待程序启动</strong><div class="bar" id="phases"></div><button id="play" hidden>回看过程</button></div>
<div class="photo"><img id="frame" alt="" hidden><span id="waiting">等待第一张实窗画面</span></div>
<p id="task"></p><div id="facts" aria-live="polite"></div></section></div>
<footer><span id="totals"></span><span>本机隔离实测 · 关键帧回看</span></footer></main>
<script>
const data=/*DATA*/,rows=data.rows,$=id=>document.getElementById(id);
const done=rows.filter(r=>r.ok).length,receipts=rows.filter(r=>r.peer).length;
const status=$('status');
status.textContent=data.finished?(data.passed?'已完成':'待复核')+'　'+done+' / '+rows.length:'联测中　已完成 '+done+' 项';
if(data.finished&&!data.passed)status.className='warn';
const totals=[];
if(data.failure)totals.push('停止于'+data.failure);
if(data.finished&&!data.stable)totals.push('构建或源码变化');
if(data.turns!==null)totals.push(data.turns+' 次请求',data.stableChecks+' / '+data.compared+' 次同会话比较稳定');
if(data.paired)totals.push(receipts+' / 2 席回信');
if(data.alerts!==null)totals.push('系统告警 '+data.alerts);
if(data.journal!==null)totals.push('运行错误 '+data.journal);
$('totals').textContent=totals.join('　·　');
const shots=rows.flatMap((r,i)=>r.frames.map((f,k)=>[i,k]));
let timer=null,cursor=-1,auto=true;
const buttons=rows.map((r,i)=>{
 const b=document.createElement('button'),s=document.createElement('b'),name=document.createElement('strong'),app=document.createElement('small');
 s.textContent=r.ok?'✓':r.failed?'!':'·';if(r.failed)s.className='warn';
 name.textContent=r.name;app.textContent=r.app;b.append(s,name,app);
 b.onclick=()=>{pause();select(i,r.frames.length-1)};$('roles').append(b);return b;
});
function pause(){
 clearTimeout(timer);timer=null;
 if(!data.finished)auto=false;
 $('play').textContent=data.finished?'回看过程':'继续跟随';
}
function select(i,k){
 const r=rows[i],f=r.frames[k],img=$('frame');
 cursor=shots.findIndex(pair=>pair[0]===i&&pair[1]===k);
 buttons.forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
 const rail=$('roles'),button=buttons[i];
 if(rail.scrollWidth>rail.clientWidth)rail.scrollLeft=button.offsetLeft-rail.offsetLeft-(rail.clientWidth-button.offsetWidth)/2;
 $('title').textContent=r.name+'　·　'+r.app;
 $('phases').replaceChildren();
 r.frames.forEach((p,n)=>{const b=document.createElement('button');b.textContent=p.title;b.setAttribute('aria-pressed',k===n);
 b.onclick=()=>{pause();select(i,n)};$('phases').append(b)});
 img.hidden=!f;$('waiting').hidden=!!f;if(f){img.alt=r.name+' · '+f.title;img.src=f.file}
 $('task').textContent=f?.title==='选中'&&r.checkpoint?r.checkpoint:
  f?.title==='返回'&&r.result?r.name+'　'+r.result:r.task;
 const facts=f?[...f.facts]:[];
 if(r.failed)facts.push('待复核 · '+r.failed);
 $('facts').replaceChildren(...facts.map(t=>{const s=document.createElement('span');s.textContent=t;return s}));
}
function next(){if(cursor+1>=shots.length){pause();return}select(...shots[cursor+1]);timer=setTimeout(next,2400)}
if(rows.length){
 const i=data.finished?Math.max(0,rows.findIndex(r=>r.failed)):rows.length-1;select(i,rows[i].frames.length-1);
}
if(data.finished&&shots.length>1){
 const b=$('play');b.hidden=false;b.onclick=()=>{if(timer){pause();return}cursor=-1;b.textContent='暂停';next()};
 document.addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;pause();
 select(...shots[Math.max(0,Math.min(shots.length-1,cursor+(e.key==='ArrowRight'?1:-1)))]);e.preventDefault()});
}
if(!data.finished){$('play').hidden=false;$('play').textContent='暂停跟随';
 $('play').onclick=()=>{if(auto)pause();else location.reload()};
 timer=setTimeout(()=>location.reload(),2400);
}
</script></html>`;
