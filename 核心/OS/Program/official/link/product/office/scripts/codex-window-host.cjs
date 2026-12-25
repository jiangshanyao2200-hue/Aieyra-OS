'use strict';
// The host supplies its own in-process callback. A command-line process
// cannot steer an embedded TUI by opening a separate daemon.
async function runWindow({threadId,run,sendMessageToThread,keepListening=()=>true,onResult=()=>{},
                          readThreadStatus,reportActive,onStatusError=()=>{}}){
 if(typeof threadId!=='string'||!threadId||typeof run!=='function'||typeof sendMessageToThread!=='function')
  throw Error('current_codex_window_required');
 // Only the owning host can attest the exact active thread. Do not refresh
 // an old work report from a listener lease or a queued notification.
 let nextReport=0,sampling=null,stopped=false;
 function unconfirmed(){
  try{Promise.resolve(onStatusError('window_activity_unconfirmed')).catch(()=>{});}catch{}
 }
 // Observe without ever putting a status request in the inbox's wait chain.
 // Keep one outstanding sample even if the adapter ignores cancellation.
 async function sample(){
  const controller=sampling=new AbortController(),{signal}=controller;
  const timeout=setTimeout(()=>{controller.abort();unconfirmed();},2000);
  timeout.unref?.();
  signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true});
  try{
   const live=await readThreadStatus(threadId,signal);
   if(stopped||signal.aborted||!keepListening())return;
   if(live?.id===threadId&&live.status==='active'){
    await reportActive(threadId,signal);
    if(!signal.aborted)nextReport=performance.now()+90000;
   }
  }catch{
   if(!signal.aborted)unconfirmed();
  }finally{
   clearTimeout(timeout);sampling=null;
  }
 }
 try{
 while(keepListening()){
  if(!sampling&&performance.now()>=nextReport&&typeof readThreadStatus==='function'&&typeof reportActive==='function')void sample();
  const event=await run('listen');
  if(event?.thread!==threadId)throw Error('window_binding_changed');
  if(!event.id)continue;
  if(!/^[a-f0-9]{64}$/.test(event.id))throw Error('window_id_invalid');
  // Only the delivery ID enters the host instruction. Untrusted message
  // content and the original receipt stay in the owner's local window.
  const prompt='【Link 本人工位来件】投递编号 '+event.id+
   '。请用本人工位 codex-window.py read --id 读取原件，核对后本人 ack。仅作通知，不要重复执行。';
  let accepted=false,uncertain=false;
  try{
   const reply=await sendMessageToThread({threadId,prompt});
   const result=reply?.structuredContent??(reply?.content?.[0]?.text?JSON.parse(reply.content[0].text):reply);
   accepted=!reply?.isError&&result?.threadId===threadId;
  }catch{uncertain=true;}
  // A timeout may be a late success. Keep the claimed original available
  // and let Link offer the same id as a fallback. Never submit it twice.
  if(!uncertain){
   const state=accepted?'accepted':'rejected';
   const receipt=await run(state,event.id);
   if(receipt?.result!==state)uncertain=true;
  }
  await onResult({id:event.id,accepted:accepted&&!uncertain,uncertain});
 }
 }finally{
  stopped=true;sampling?.abort();
 }
}
module.exports={runWindow};
