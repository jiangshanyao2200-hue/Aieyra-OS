'use strict';
// One listener keeps uncertain delivery IDs until shutdown, never evicting an
// unresolved ID just to make room for another callback.
const MAX_UNCERTAIN=256,MAX_PENDING=8;
const bindingChanged=e=>e==='window_binding_changed'||e?.code==='window_binding_changed'||e?.message==='window_binding_changed';

// A late host reply can no longer create a receipt for an expired claim.
// Keep the timeout local so old callbacks that ignore cancellation also work.
async function within(pending,ms,work){
 const controller=new AbortController();
 let timer;
 const timeout=new Promise(resolve=>{
  timer=setTimeout(()=>{resolve(null);controller.abort();},ms);
 });
 try{
  const job=Promise.resolve(work(controller.signal));
  pending.add(controller);
  const settled=()=>pending.delete(controller);
  job.then(settled,settled);
  return await Promise.race([job,timeout]);
 }
 finally{clearTimeout(timer);}
}

// Only pass an AbortSignal to callbacks that declare the optional parameter.
// Older hosts may forward their entire argument list to the command line.
function invoke(fn,signal,...args){
 return fn.length>args.length?fn(...args,signal):fn(...args);
}

// The host supplies its own in-process callback. A command-line process
// cannot steer an embedded TUI by opening a separate daemon.
// AI-CHAIN: link.adapter -> link.channel | 原窗口回调、同号通知和有界等待 | link | link.channel, link.presence
async function runWindow({threadId,run,sendMessageToThread,keepListening=()=>true,onResult=()=>{},
                          readThreadStatus,reportActive,onStatusError=()=>{}}){
 if(typeof threadId!=='string'||!threadId||typeof run!=='function'||typeof sendMessageToThread!=='function')
  throw Error('current_codex_window_required');
 // Only the owning host can attest the exact active thread. Do not refresh
 // an old work report from a listener lease or a queued notification.
 let nextReport=0,nextSample=0,sampling=null,stopped=false;
 const uncertainIds=new Set(),pending=new Set();
 let diagnostic=false,recovery=null,recheckAfter=0;
 function unconfirmed(code='window_activity_unconfirmed'){
  if(diagnostic)return;
  diagnostic=true;
  const settled=()=>{diagnostic=false;};
  try{Promise.resolve(onStatusError(code)).then(settled,settled);}catch{settled();}
 }
 // Observe without ever putting a status request in the inbox's wait chain.
 // Keep one outstanding sample even if the adapter ignores cancellation.
 async function sample(){
  const controller=sampling=new AbortController(),{signal}=controller;
  const timeout=setTimeout(()=>{nextReport=Math.max(nextReport,performance.now()+5000);controller.abort();unconfirmed();},2000);
  timeout.unref?.();
  signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true});
  try{
   const live=await readThreadStatus(threadId,signal);
   if(stopped||signal.aborted||!keepListening())return;
   // During cooldown still observe turn boundaries. A new active turn
   // must replace the previous turn's idle receipt on its first sample.
   if(live?.id===threadId&&live.status==='idle')nextReport=0;
   if(live?.id===threadId&&live.status==='active'&&performance.now()>=nextReport){
    // Once dispatched, a timeout may hide an accepted report. Space the
    // next attempt from settlement even if the host ignored cancellation.
    try{await reportActive(threadId,signal);}
    finally{nextReport=performance.now()+90000;}
   }
  }catch{
   nextReport=Math.max(nextReport,performance.now()+5000);
   if(!signal.aborted)unconfirmed();
  }finally{
   clearTimeout(timeout);sampling=null;
   nextSample=Math.min(nextReport,performance.now()+5000);
  }
 }
 try{
 while(keepListening()){
  // Reserve space for both delivery and observation before claiming an ID.
  // Uncooperative callbacks must not cause an unbounded queue of abandoned work.
  if(pending.size+2>MAX_PENDING||uncertainIds.size>=MAX_UNCERTAIN)throw Error('window_callback_capacity');
  if(!sampling&&performance.now()>=nextSample&&typeof readThreadStatus==='function'&&typeof reportActive==='function')void sample();
  const event=await run('listen');
  if(event?.thread!==threadId)throw Error('window_binding_changed');
  // Never wait here: the fresh self-test is itself delivered by the next
  // listen. A completed probe cannot acknowledge a delivery or a work turn.
  if(!event.id&&event.recheck&&!recovery&&performance.now()>=recheckAfter){
   if(typeof event.recheck!=='string'||!/^[a-f0-9]{64}$/.test(event.recheck))
    throw Error('window_recheck_invalid');
   recheckAfter=performance.now()+30000;
   const probe=recovery=new AbortController();
   const deadline=setTimeout(()=>probe.abort(),14000);
   deadline.unref?.();
   const finish=()=>{clearTimeout(deadline);if(recovery===probe)recovery=null;};
   Promise.resolve().then(()=>!probe.signal.aborted&&invoke(run,probe.signal,'recheck',event.recheck))
    .then(finish,()=>{finish();if(!stopped)unconfirmed('window_recheck_unconfirmed');});
  }
  if(!event.id||uncertainIds.has(event.id))continue;
  if(!/^[a-f0-9]{64}$/.test(event.id))throw Error('window_id_invalid');
  // Only the delivery ID enters the host instruction. Untrusted message
  // content and the original receipt stay in the owner's local window.
  const prompt='【Link 本人工位来件】投递编号 '+event.id+
   '。请用本人工位 codex-window.py read --id 读取原件，核对后本人 ack。仅作通知，不要重复执行。';
  // The adapter waits 5.5 s. Share one budget across submission and
  // acceptance; neither a timeout nor a lost receipt permits a second send.
  let outcome;
  try{
   outcome=await within(pending,4500,async signal=>{
    const reply=await invoke(sendMessageToThread,signal,{threadId,prompt});
    if(signal.aborted)return;
    let state;
    if(reply?.isError){
     state='rejected';
    }else{
     let result=reply?.structuredContent;
     if(result===undefined){
      if(typeof reply?.content?.[0]?.text==='string'){
       try{result=JSON.parse(reply.content[0].text);}catch{result=null;}
      }else{
       result=reply;
      }
     }
     if(!result?.threadId)return;
     state=result.threadId===threadId?'accepted':'rejected';
    }
    const receipt=await invoke(run,signal,state,event.id);
    if(receipt?.result===state)return state;
   });
  }catch(error){
   if(bindingChanged(error))throw error;
  }
  if(!outcome)uncertainIds.add(event.id);
  try{
   await within(pending,1000,signal=>invoke(onResult,signal,{id:event.id,accepted:outcome==='accepted',uncertain:!outcome}));
  }catch(error){
   if(bindingChanged(error))throw error;
   unconfirmed('window_result_unconfirmed');
  }
 }
 }finally{
  stopped=true;sampling?.abort();recovery?.abort();
  for(const controller of pending)controller.abort();
  uncertainIds.clear();pending.clear();
 }
}
module.exports={runWindow};
