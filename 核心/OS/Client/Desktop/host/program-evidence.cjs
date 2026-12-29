// AI-CHAIN: desktop.ipc -> hub.map | Nova's bounded, local operation history. | center | center.module-evidence
'use strict';
const {randomUUID}=require('node:crypto');
const permitted={
 code:new Set(['document_search','document_list','document_read','document_preview','document_apply','document_receipt','document_proposal','document_proposal_discard']),
 matrix:new Set(['open','start','stop','switch','run','preview','install','create','takeover','cancel','handoff','tool_run','test','verify','propose','grant','revoke','folder',
  'trial','activate','disable','rollback','prepare','hibernate','remove','reimport','purge','new','keep','publish','unpublish','uninstall','sleep']),
 workspace:new Set(['import','restore','remove','delete','move','edit','connect','disconnect','save','undo','redo','export','commit',
  'trash','export_as','rescue','source','submit','cancel','recover'])
};
function category(message){
 // A post-write warning can also mention a changed version. It must not
 // look like a pre-write refusal. Automatic retry could duplicate work.
 if(/文件已写入|回读|核对结果|结果未知|写入但|禁止重复提交/.test(message))return 'unknown_effect';
 if(/过期|版本|冲突|改变|变化|切换|失效|已变/.test(message))return 'stale_target';
 if(/授权|权限|拒绝|不允许/.test(message))return 'permission';
 if(/超时|timeout/i.test(message))return 'timeout';
 if(/取消|context cancelled|context canceled/i.test(message))return 'cancelled';
 return 'failed';
}
function outcome(program,op,result){
 // Code returns its receipt directly. Matrix and Workspace wrap it in
 // {ok,value}. The outer flag only confirms the request was handled.
 if(result?.ok===false)return 'failed';
 const value=program==='code'?result:result?.value;
 if(result?.cancelled===true||value?.cancelled===true)return 'cancelled';
 if(program==='code'){
  if(op==='document_preview')return value?.request_id?'previewed':'failed';
  if(op==='document_receipt'&&value?.state==='changed')return 'stale_target';
  if(op==='document_apply'||op==='document_receipt'){
   return value?.saved===true&&value.verified===true&&(op==='document_apply'||value.state==='current')?'verified':'unknown_effect';
  }
  return 'returned';
 }
 if(result?.ok!==true||value?.ok===false)return 'failed';
 if(program==='matrix'&&op==='cancel')return 'cancel_requested';
 if(value?.backupPending===true||value?.partial===true)return 'partial';
 switch(value?.state){
  case 'failed':return 'failed';
  case 'cancelled':return 'cancelled';
  case 'interrupted':case 'interrupted_unknown':case 'unknown':case 'unverified':return 'unknown_effect';
  case 'persistence_failed':case 'accounting_failed':return 'partial';
  case 'queued':case 'prepared':case 'submitting':case 'running':case 'cancelling':return 'pending';
 }
 if(program==='matrix'&&(op==='run'||op==='verify')){
  return value?.state==='completed'&&value.verified===true?'verified':'unknown_effect';
 }
 return 'returned';
}
const failure=new Set(['failed','permission','stale_target','unknown_effect','timeout','partial']);
const requestKey=id=>typeof id==='string'&&id.length>0&&id.length<=128?id:null;
// No serialized arguments, file names, object IDs, stack traces or model text.
// Per desktop instance. No heartbeat and no private profile storage.
function createProgramEvidence(){
 const ring=[],links=new Map(),requests=new Map(),active=new Map();
 let seq=0;
 function note(program,operation,trace,start,phase){
  const event={seq:++seq,program,operation,trace,phase,at:new Date().toISOString(),
   elapsed_ms:Math.max(0,Math.round(performance.now()-start))};
  ring.push(event);
  if(ring.length>96)ring.shift();
 }
 async function run(program,args,perform){
  const op=args?.action;
  if(typeof program!=='string'||!Object.hasOwn(permitted,program)||!permitted[program].has(op))return perform();
  if(program==='workspace'&&op==='source'&&args.operation==='status')return perform();
  const start=performance.now();
  const key=program+'/'+op;
  const task=active.get(key)||{program,operation:op,count:0};
  task.count++;active.set(key,task);
  const code=program==='code'&&['document_apply','document_receipt'].includes(op)&&requestKey(args.request_id);
  const matrix=program==='matrix'&&requestKey(args.request);
  const trace=(code&&links.get(code))||(matrix&&op==='cancel'&&requests.get(matrix))||randomUUID();
  if(matrix&&op!=='cancel'&&requests.size<48)requests.set(matrix,trace);
  let phase='failed';
  try{
   const result=await perform();
   phase=outcome(program,op,result);
   if(phase==='previewed'&&requestKey(result.request_id)){
    links.set(result.request_id,trace);
    if(links.size>48)links.delete(links.keys().next().value);
   }
   return result;
  }catch(error){
   phase=category(error?.message);
   if(program==='code'&&op==='document_apply'&&
    (phase==='timeout'||/断开|断线|连接中断|连接关闭|connection (?:closed|lost)/i.test(error?.message)))phase='unknown_effect';
   throw error;
  }finally{
   task.count--;
   if(!task.count)active.delete(key);
   if(matrix&&op!=='cancel'&&requests.get(matrix)===trace)requests.delete(matrix);
   note(program,op,trace,start,phase);
  }
 }
 function snapshot(limit){
  const n=Math.min(32,Math.max(1,Number.isSafeInteger(limit)?limit:12));
  const rows=ring.slice(-n).map(entry=>({...entry}));
  const failures=rows.filter(row=>failure.has(row.phase));
  return {scope:'desktop_session',sequence:seq,omitted:seq-rows.length,failures:failures.length,
   in_flight:Array.from(active.values(),task=>({...task})),rows};
 }
 return {run,snapshot};
}
module.exports={createProgramEvidence};
