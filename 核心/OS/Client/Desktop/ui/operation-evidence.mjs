// AI-CHAIN: runtime.immune -> hub.sensing | 同一次操作的事实、依赖与反证 | center | center.sensing
import {outcomeAge} from './ui-outcomes.mjs';

// Each producer owns the join (turn + generation, station + binding, order +
// revision). Never reconstruct a transaction from neighbouring timestamps.
// An observed reply and a visible user row are independent after acceptance.
const scenarios={
 'eyra.turn':{
  node:'os.home',title:'首页对话',complete:'同一轮提问和最终回复均已显示',
  verify:'在首页原会话核对提交、接收与这一轮最终回复的显示',
  steps:{
   input:['提交提问',[]],
   accepted:['主程序接收',['input'],'主程序拒收了这次提问'],
   userVisible:['提问显示',['accepted']],
   completed:['同轮最终回复',['accepted'],'这一轮未能完成回复'],
   replyVisible:['最终回复显示',['userVisible','completed']]
  }
 },
 'link.station':{
  node:'link.canvas',title:'Link 工位',age:60000,complete:'已核对一席报工、任务归属和可见状态',
  verify:'对照同一工位的有效报工、任务负责人和画布状态',
  steps:{
   report:['有效报工',[]],
   assignment:['任务归属',['report'],'报工与任务归属不符'],
   rendered:['画布工位状态',['assignment'],'画布状态与报工不符'],
   visible:['工位可见',['rendered'],'对应工位未显示']
  }
 },
 'workspace.delivery':{
  node:'workspace.canvas',title:'画布交付',complete:'重开后已核对画布版本和原图',
  verify:'在原项目重开画布，按同一订单核对版本和原图',
  steps:{
   receipt:['完成回执',[]],
   canvas:['画布版本',['receipt'],'画布读取失败或版本不符'],
   original:['原图读回',['canvas'],'原图未通过核对'],
   reopened:['重开复验',['original']]
  }
 }
};
const limit=8;
const validName=(object,key)=>typeof key==='string'&&Object.hasOwn(object,key);
const time=n=>Number.isSafeInteger(n)&&n>0;

// Validation and projection share one contract, including for archived test
// fixtures. Do not trust a producer's verdict, label, node or failure reason.
export function safeOperation(row,now=Date.now(),since=0){
 if(!row||!validName(scenarios,row.scenario))return null;
 const {scenario,startedAt,at,observed,failed}=row,{steps,age=outcomeAge}=scenarios[scenario];
 if(!time(now)||!time(startedAt)||!time(at)||startedAt<since||at<startedAt||at>now||now-startedAt>=age||
    !Array.isArray(observed)||!observed.length||observed.length>Object.keys(steps).length)return null;
 const seen=new Set();
 const ready=key=>validName(steps,key)&&!seen.has(key)&&steps[key][1].every(dep=>seen.has(dep));
 for(const key of observed){
  if(!ready(key))return null;
  seen.add(key);
 }
 if(failed!==undefined&&(!ready(failed)||!steps[failed][2]))return null;
 return {scenario,startedAt,at,observed:[...seen],...(failed?{failed}:{})};
}

export function safeOperations(rows,now=Date.now(),since=0){
 if(!Array.isArray(rows)||rows.length>limit)return [];
 return rows.map(row=>safeOperation(row,now,since)).filter(Boolean).sort((a,b)=>b.at-a.at);
}

export function operationFlow(row,now=Date.now(),since=0){
 const clean=safeOperation(row,now,since);
 if(!clean)return null;
 const {scenario,startedAt,at,observed,failed}=clean;
 const {node:nodeId,title,complete,verify,steps:spec}=scenarios[scenario];
 const steps=Object.entries(spec).map(([key,[label]])=>({nodeId,label,
  state:observed.includes(key)?'observed':failed===key?'failed':'unknown'}));
 const missing=steps.find(step=>step.state==='unknown');
 const state=failed?'failed':missing?'unknown':'observed';
 const last=spec[observed.at(-1)][0];
 const result=failed?spec[failed][2]:missing?last+'已核对，'+missing.label+'待核对':complete;
 return {source:'live',kind:'operation',scenario,nodeId,state,startedAt,at,steps,summary:title+' · '+result,verify};
}

// A handle is scoped to one attempt. Only allowlisted facts leave memory.
// Dropped, closed or reset handles cannot update a new attempt, even when
// two operations have exactly the same start time. No timers or disk writes.
export function createOperationJournal(now=Date.now){
 const entries=[];
 function begin(scenario){
  if(!validName(scenarios,scenario))return;
  const startedAt=now();
  let row={scenario,startedAt,at:startedAt,observed:[]},closed=false;
  const slot={row};
  entries.unshift(slot);
  if(entries.length>limit-2)entries.pop(); // reserve room for Link and Workspace
  function record(step,fail){
   if(closed||!entries.includes(slot))return;
   const next=safeOperation({...row,at:now(),...(fail?{failed:step}:{observed:[...row.observed,step]})},now());
   if(!next)return;
   slot.row=row=next;
   if(fail||row.observed.length===Object.keys(scenarios[scenario].steps).length)closed=true;
  }
  return {observe:step=>record(step,false),fail:step=>record(step,true),close(){closed=true;}};
 }
 return {begin,clear(){entries.length=0;},snapshot:()=>safeOperations(entries.map(slot=>slot.row),now())};
}
