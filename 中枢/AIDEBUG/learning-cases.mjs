// AI-CHAIN: hub.replays -> hub.sensing | 对照结果断言、健康观测和分层先验，盲测与合成分开 | center | center.module-evidence
// Offline. No office connection, diagnostics publishing, usage ledger or active model.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {spawnSync} from 'node:child_process';
import {observe} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {rank,route,reviewGap} from './cultivation-policy.mjs';
import {collect,digest} from './learning-evidence.mjs';

const here=fileURLToPath(new URL('.',import.meta.url));
const catalog={
 drag:['usability','拖动标题空白','拖动区原生命中 2，按钮命中 1，窗口移动 36×24 像素，容差 3 像素','命中正常但注入未给全局坐标也会零位移','分别核对透明覆盖、输入注入和窗口位移'],
 popup:['usability','点击菜单内部、外部和 Esc','内部点击保持，外点和 Esc 分别关闭','短暂失焦后恢复且未重复关闭','公共菜单的事件归属和关闭时序'],
 focus:['correctness','打开和关闭联系人资料','内容未变，焦点恢复，显式编辑仍可用','切换编辑模式允许内容改变','仅验证资料页操作'],
 usage:['correctness','在原程序按两次统计按钮','程序和路由不变，开合各一次，焦点、草稿、滚动均保留','同一页面上工具条变化允许重绘','原程序页面和统计弹层，费用归属需另验'],
 bell:['visual','连续点击铃铛五次','依次开、关、开、关、开，节点保持','正常过渡动画的中间帧不是重复切换','仅覆盖已采样切换序列'],
 reduced:['visual','选择减弱动画','标志仍可见且没有旋转动画','启用正常动画时允许旋转','减弱动画模式的显示策略'],
 animation:['visual','滚轮后单击收起地图浮层','存在中间透明度，最终隐藏，画布位置不漂移','正常的中间透明度不能标成闪烁','只使用收起阶段的有界帧序列'],
 dock:['usability','打开 Workspace 右下工具栏','当前契约下 8 个按钮，6 个工具各自可命中','旧版按钮数契约改变不能单独证明程序故障','同时复核检查契约与实际命中'],
 cleanup:['resources','结束本地程序联测','协议无待结算轮次和失败记录','任务执行中尚有待处理请求','仅覆盖协议回收，未测进程、句柄和堆回落'],
 delivery:['delivery','向独立角色发起一次回合','完成打开、读取、响应和确认','只排队或只接纳不算签收','本地联测回执不代替真人阅读'],
 task:['completion','程序 Agent 调用本次提供的工具','打开、读取、工具成功、画面变化、响应和确认均成立','只有画面变化不能证明工具执行','仅检验有界工具回合，业务语义另行复核'],
 presence:['completion','核对线程报工与预计时间','只将新鲜执行报告标为工作中','仅预计完成时间仍在未来不能证明正在执行','时间和连接状态只约束显示，不发起任务']
};
const groups=[...new Set(Object.values(catalog).map(row=>row[0]))];
const bool=value=>typeof value==='boolean';
const number=Number.isFinite;
const rate=(n,d)=>d?Number((n/d).toFixed(5)):null;
const quantile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]:null;
const series=Object.entries;

// true means a contradicted outcome. Unknown is not a pass. Check labels are
// never input to this function. Observability problems remain separate.
export function outcome(rule,f){
 const all=keys=>keys.some(k=>f[k]===false)?true:keys.every(k=>f[k]===true)?false:null;
 switch(rule){
  case 'drag':{
   if(f.hit===false||number(f.nativeHit)&&f.nativeHit!==2||[f.usage,f.close].some(x=>number(x)&&x!==1))return true;
   if(!f.hit||![f.nativeHit,f.usage,f.close,f.dx,f.dy].every(number))return null;
   return Math.abs(f.dx-36)>3||Math.abs(f.dy-24)>3;
  }
  case 'usage':return all(['route','owner','scroll','samePage','closed','draft','focus','toggled']);
  case 'popup':return all(['pointerStayed','outsideDismiss','escapeDismiss']);
  case 'focus':return all(['unchanged','focusRestored','explicitEdit']);
  case 'reduced':return all(['visible','still']);
  case 'bell':return all(['same','sequence']);
  case 'animation':return all(['transition','closed','fixed']);
  case 'dock':return number(f.buttons)&&bool(f.hit)?f.buttons!==8||!f.hit:null;
  case 'cleanup':return number(f.pending)&&number(f.failed)?f.pending!==0||f.failed!==0:null;
  case 'delivery':return all(['open','read','response','confirmed']);
  case 'task':return all(['open','read','tool','changed','response','confirmed']);
  case 'presence':return all(['stateConsistent','deadlineConsistent']);
  default:return null;
 }
}

export function timing(points){
 if(!points?.length)return {alert:null,firstMs:null};
 const state={};
 let firstMs=null;
 for(const [ms,value] of points){
  if(!observe(state,'frame',value,ms))return {alert:null,firstMs:null};
  if(state.status==='alert'&&firstMs===null)firstMs=ms;
 }
 return {alert:firstMs!==null,firstMs};
}

export function partition(records,cutoff,target=null){
 if(!number(cutoff))throw Error('invalid-cutoff');
 const seen=new Set(),families=new Set(),trainScenes=new Set(),rows=[];
 for(const item of [...records].sort((a,b)=>a.source.built-b.source.built||a.source.at-b.source.at)){
  const {source:s,rule,program,facts,check}=item;
  const [signal,trigger,expectation,counterexample,scope]=catalog[rule];
  const group=[s.scene,check,program].join('/');
  const id=digest([s.receipt,group,rule==='drag'?facts.zoom:''].join('/'));
  if(seen.has(id))continue;
  seen.add(id);
  let reason=item.reason||(!s.frozen?'unfrozen':null);
  if(!reason&&target&&target!==s.build)reason='expired-build';
  if(!reason&&!bool(item.oracle))reason='unknown-oracle';
  if(!reason&&s.built<cutoff&&s.at>=cutoff)reason='crosses-cutoff';
  let split=reason?'excluded':s.built<cutoff?'training':'holdout';
  if(!reason){
   // A later run of a previously seen scene can test a fix, but must
   // not score as a new family. One vote per program and check.
   if(families.has(group)||split==='holdout'&&trainScenes.has(s.scene))split='paired';
   families.add(group);
   if(split==='training')trainScenes.add(s.scene);
  }
  const point=number(facts.frameP95)?[[0,facts.frameP95]]:null;
  const start=performance.now(),baseline=timing(point).alert,mid=performance.now();
  const result=outcome(rule,facts),end=performance.now();
  const label=reason?null:item.oracle;
  rows.push({id,group,signal,program,rule,check,source:s,split,reason,trigger,expectation,counterexample,
   fact:facts,probeResult:item.probeResult??(bool(item.oracle)?item.oracle?'fail':'pass':'unknown'),
   symptom:result===null?'缺少结果证据':result?'断言与观测不符':'已观测的断言成立',
   failureLayer:reason?'evidence':result===true?signal:null,scope,
   regression:s.kind==='local-agent'?'隔离运行程序 Agent 联测并复核 '+check:'隔离回放 '+s.scene+' 并核对 '+check,
   expiresIf:'构建、运行源、场景、检查契约或回执摘要变化后须复验',hypothesis:null,preference:null,
   failed:label,timing:baseline,candidate:result,spanMs:item.spanMs,observedDetectionMs:null,
   cost:{timingBytes:point?Buffer.byteLength(JSON.stringify(point)):0,
    factsBytes:Buffer.byteLength(JSON.stringify(facts)),timingUs:(mid-start)*1000,outcomeUs:(end-mid)*1000}});
 }
 return rows;
}

export function scores(rows,key){
 const s={n:0,tp:0,fp:0,tn:0,fn:0,noSignal:0,missedNoSignal:0};
 const spans=[];
 for(const r of rows){
  if(!bool(r.failed))continue;
  s.n++;
  if(!bool(r[key])){s.noSignal++;if(r.failed)s.missedNoSignal++;continue}
  s[r[key]?r.failed?'tp':'fp':r.failed?'fn':'tn']++;
  if(r.failed&&r[key]&&number(r.spanMs))spans.push(r.spanMs);
 }
 const missed=s.fn+s.missedNoSignal;
 return {...s,missed,coverage:rate(s.n-s.noSignal,s.n),precision:rate(s.tp,s.tp+s.fp),
  recallIncludingNoSignal:rate(s.tp,s.tp+missed),falsePositiveRate:rate(s.fp,s.fp+s.tn),
  observedDetectionMs:null,detectedCheckSpanP50Ms:quantile(spans,.5)};
}

// Five fixed probability bins. Only training observations with the same
// decision supply a smoothed frequency. No frequency is invented for an empty bin.
export function calibration(training,held,key){
 const bins=Array.from({length:5},()=>({n:0,probability:0,failures:0}));
 let sum=0,n=0;
 for(const r of held){
  if(!bool(r.failed)||!bool(r[key]))continue;
  const support=training.filter(t=>bool(t.failed)&&t[key]===r[key]);
  const p=key==='local'?r.probability:support.length?(support.filter(t=>t.failed).length+1)/(support.length+2):null;
  if(!number(p)||p<0||p>1)continue;
  n++;sum+=(p-Number(r.failed))**2;
  const bin=bins[Math.min(4,Math.floor(5*p))];bin.n++;bin.probability+=p;bin.failures+=Number(r.failed);
 }
 return {n,brier:rate(sum,n),ece:rate(bins.reduce((s,b)=>s+Math.abs(b.probability-b.failures),0),n),
  bins:bins.map(b=>({n:b.n,mean:rate(b.probability,b.n),observed:rate(b.failures,b.n)}))};
}

function comparison(rows){
 return Object.fromEntries(['timing','candidate','local'].map(k=>[k,scores(rows,k)]));
}
function groupScores(rows,key,names){
 return Object.fromEntries(names.map(name=>[name,comparison(rows.filter(r=>r[key]===name))]));
}
function model(training,held){
 const features=r=>({build:r.source.build,scene:r.source.scene,signal:r.signal});
 const input=JSON.stringify({training:training.map(r=>({...features(r),failed:r.failed})),held:held.map(features)});
 const args=['-I','-B','-X','utf8',path.join(here,'learning-local.py')];
 const opts={windowsHide:true,input,encoding:'utf8',timeout:20000,maxBuffer:1048576};
 let call=spawnSync('python',args,opts);
 if(call.error?.code==='ENOENT')call=spawnSync('python3',args,opts);
 if(call.status!==0)throw Error('local-model-unavailable');
 const {model,presence}=JSON.parse(call.stdout);
 if(model.probabilities.length!==held.length)throw Error('local-model-row-count');
 held.forEach((r,i)=>{
  r.probability=model.probabilities[i];
  r.local=number(r.probability)?r.probability>=.5:null;
 });
 return {algorithm:model.algorithm??null,state:model.state,presence};
}

// These fixtures have explicit ground truth. They never join the replay,
// calibration, model fitting, supplier ranking, or evidence promotion pools.
export function controls(){
 const receipt={open:true,read:true,response:true,confirmed:true};
 const samples=[
  ['normal-animation','animation',{transition:true,closed:true,fixed:true},false,[42,41]],
  ['minimized','focus',{hiddenDuringAction:true,unchanged:true,focusRestored:true,explicitEdit:true},false,[]],
  ['long-task','presence',{stateConsistent:true,deadlineConsistent:true},false,[14]],
  ['brief-blur','popup',{pointerStayed:true,outsideDismiss:true,escapeDismiss:true},false,[15]],
  ['draft-lost','focus',{unchanged:false,focusRestored:true,explicitEdit:true},true,[13]],
  ['native-no-drag','drag',{hit:true,nativeHit:1,close:1,usage:1,dx:0,dy:0},true,[11]],
  ['double-toggle','bell',{same:true,sequence:false},true,[15]],
  ['pending-after-end','cleanup',{pending:1,failed:0},true,[11]],
  ['missing-confirmation','delivery',{...receipt,confirmed:false},true,[18]],
  ['tool-without-view','task',{...receipt,tool:true,changed:false},true,[12]],
  ['stall-before-correct-close','animation',{transition:true,closed:true,fixed:true},true,[121]],
  ['no-sample','drag',{},true,[]]
 ];
 const rows=samples.map(([id,rule,facts,failed,ms])=>{
  const points=ms.map((n,i)=>[20*(i+1),n]),base=timing(points),result=outcome(rule,facts);
  return {id,rule,facts,points,failed,timing:base.alert,candidate:result,
   combined:result===true||base.alert===true?true:result,
   simulatedTimingAlertMs:base.firstMs,simulatedOutcomeAlertMs:result&&points.length?points.at(-1)[0]:null};
 });
 return {kind:'synthetic',rows,timing:scores(rows,'timing'),candidate:scores(rows,'candidate'),combined:scores(rows,'combined')};
}

export function evaluate(loaded,cutoff,target){
 const rows=partition(loaded.records,cutoff,target);
 const select=s=>rows.filter(r=>r.split===s),train=select('training'),held=select('holdout');
 const local=model(train,held);
 const programs=groupScores(held,'program',[...new Set(held.map(r=>r.program))].sort());
 const failed=series(programs).filter(([,v])=>v.candidate.missed+v.candidate.fp>0);
 const worst=failed.sort((a,b)=>(b[1].candidate.missed+b[1].candidate.fp)-(a[1].candidate.missed+a[1].candidate.fp))[0];
 const cost={readBytes:loaded.bytesRead,files:loaded.filesRead};
 for(const name of ['timingBytes','factsBytes','timingUs','outcomeUs']){
  const values=rows.map(r=>r.cost[name]);
  cost[name]={sum:values.reduce((a,b)=>a+b,0),p50:quantile(values,.5),p95:quantile(values,.95)};
 }
 const now=Date.now(),review=rank([],0,false,now);
 const metrics={schema:'aieyra.learning-cases/1',generated:new Date(now).toISOString(),
  cutoff:new Date(cutoff).toISOString(),targetBuild:target??null,runs:loaded.runs,rejected:loaded.excluded,
  unique:rows.length,duplicates:loaded.records.length-rows.length,
  training:train.length,paired:select('paired').length,
  splitCounts:Object.fromEntries(groups.map(k=>[k,Object.fromEntries(['training','paired','holdout','excluded']
   .map(split=>[split,select(split).filter(r=>r.signal===k).length]))])),
  excluded:select('excluded').map(r=>({id:r.id,check:r.check,reason:r.reason})),
  retrospective:{...comparison(held),groups:new Set(held.map(r=>r.source.receipt)).size,
   positives:held.filter(r=>r.failed).length,
   builds:[...new Set(held.map(r=>r.source.build))],signals:groupScores(held,'signal',groups),programs,
   worstByErrorCount:worst?.[0]??null,
   calibration:Object.fromEntries(['timing','candidate','local'].map(k=>[k,calibration(train,held,k)]))},
  prospectiveBlind:{n:0,reason:'historical-evidence-inspected'},local,controls:controls(),cost,
  cultivation:{approvedExamples:0,rankingWrites:0,signalOnly:route(review.tier,'signal')&&!route(review.tier,'candidate'),
   expiredReview:reviewGap({evidence:{sample:{state:'expired'}}})},promote:false};
 return {metrics,rows};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const {values:v}=parseArgs({options:{evidence:{type:'string'},out:{type:'string'},cutoff:{type:'string'},build:{type:'string'}}});
 if(!v.evidence||!v.out||v.build&&!/^[0-9a-f]{32}$/.test(v.build))throw Error('use --evidence <root> --out <new-folder> [--cutoff <UTC>] [--build <id>]');
 const started=performance.now(),data=collect(v.evidence),collected=performance.now();
 const {metrics,rows}=evaluate(data,Date.parse(v.cutoff??'2026-12-20T16:54:00Z'),v.build);
 metrics.cost.collectionMs=collected-started;metrics.cost.offlineEvaluationMs=performance.now()-collected;
 metrics.code=Object.fromEntries(['learning-evidence.mjs','learning-cases.mjs','learning-local.py','local/subconscious.py',
  'cultivation-policy.mjs','../../核心/OS/Client/Desktop/ui/health-model.mjs','../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs',
  '../../核心/OS/Program/official/link/product/office/service/station_channel.py'].map(name=>[name,digest(fs.readFileSync(path.join(here,name)))]));
 fs.mkdirSync(v.out,{recursive:false});
 const cases=rows.map(({cost,...row})=>JSON.stringify(row)+'\n').join('');
 metrics.casesSHA256=digest(cases);
 fs.writeFileSync(path.join(v.out,'cases.jsonl'),cases,{flag:'wx'});
 fs.writeFileSync(path.join(v.out,'metrics.json'),JSON.stringify(metrics,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({runs:data.runs.length,rejected:data.excluded.length,training:metrics.training,
  holdout:metrics.retrospective.candidate,paired:metrics.paired,excluded:metrics.excluded.length,
  blind:metrics.prospectiveBlind.n,synthetic:metrics.controls.candidate.n,promote:false}));
 if(!rows.length||data.excluded.some(item=>item.reason!=='duplicate-receipt'))process.exitCode=2;
}
