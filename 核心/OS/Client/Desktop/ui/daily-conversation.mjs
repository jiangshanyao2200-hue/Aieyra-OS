// AI-CHAIN: eyra.send -> hub.sensing | 同轮发送与最终回复的前台显示，仅输出固定分类 | eyra | eyra.chat
import {conversationSource,outcomeAge} from './ui-outcomes.mjs';

// Watch at most one locally submitted turn. IDs live only in this renderer
// until the turn settles. Never inspect message bodies or emit DOM data.
export function createDailyConversation(win,monitor){
 const doc=win.document;
 let current,observer,timeout,frame;
 const active=()=>monitor?.enabled&&doc.hidden===false&&doc.hasFocus?.()===true&&
  doc.body.dataset.view==='home'&&doc.body.dataset.visible!=='false'&&
  doc.body.dataset.chatExpanded==='true'&&doc.body.dataset.homeNativeChat!=='true'&&
  !doc.body.dataset.systemProgram;
 // Only the operation name and fixed step names cross this boundary. A
 // diagnostic failure must not affect chat or the original outcome receipt.
 function observe(p,step){
  try{p.operation?.observe(step);}catch{closeOperation(p);}
 }
 function closeOperation(p){
  const handle=p?.operation;
  if(!handle)return;
  p.operation=null;
  try{handle.close();}catch{}
 }
 function failed(p,step){
  try{p.operation?.fail(step);}catch{}
  reset();
 }
 function reset(){
  const previous=current;
  current=null;
  if(previous)for(const name of settle)previous.chat.removeEventListener(name,schedule,true);
  observer?.disconnect();observer=null;
  if(timeout)win.clearTimeout(timeout);
  if(frame)win.cancelAnimationFrame(frame);
  timeout=frame=0;
  closeOperation(previous);
 }
 function visible(node,area){
  if(!node?.isConnected||!node.hasChildNodes()||!node.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true}))return false;
  const r=node.getBoundingClientRect();
  const left=Math.max(0,r.left,area.left),right=Math.min(win.innerWidth,r.right,area.right);
  const top=Math.max(0,r.top,area.top),bottom=Math.min(win.innerHeight,r.bottom,area.bottom);
  if(right-left<2||bottom-top<2)return false;
  return node.contains(doc.elementFromPoint((left+right)/2,(top+bottom)/2));
 }
 function sample(){
  frame=0;
  if(!current)return;
  try{
   if(!active()||Date.now()>=current.until)return reset();
   if(doc.querySelector('dialog:modal'))return;
   const p=current,area=p.chat.getBoundingClientRect();
   if(!p.seenUser&&visible(p.user,area)&&p.user.closest('.chat-entry')?.dataset.id===p.id){
    p.seenUser=true;observer?.unobserve(p.user);p.user=null;
    observe(p,'userVisible');
   }
   if(!p.seenUser||!visible(p.reply,area))return;
   const row=p.reply.closest('.chat-entry');
   if(p.voice){
    if(p.reply.dataset.bodyId!==p.replyId||doc.getElementById('answer-stage')?.dataset.kind!=='final')return;
   }else if(!row||row.dataset.id!==p.replyId||row.dataset.streaming==='true'||row.dataset.work==='true')return;
   observe(p,'replyVisible');
   reset();
   monitor.recordOutcome('os.home','conversation','ok',undefined,p.source);
  }catch{reset();}
 }
 function schedule(){
  if(current&&!frame&&(current.user||current.reply))frame=win.requestAnimationFrame(sample);
 }
 // The first paint may still be inside an entrance animation. Recheck only
 // when a candidate moves into view or settles, never on a polling loop.
 function watch(p,key,node){
  if(p[key]===node)return;
  if(p[key])observer?.unobserve(p[key]);
  p[key]=node;
  if(node){observer?.observe(node);schedule();}
 }
 const settle=['scrollend','animationend','transitionend'];
 function arm(event,snapshot,id){
  try{
   if(!id||!active()||!snapshot?.ready||!snapshot.core_epoch||!snapshot.session_id||
      snapshot.session_id!==snapshot.root_id||snapshot.identity?.phase==='active')return;
   const source=conversationSource(doc,event);
   if(!source)return;
   reset();
   const chat=doc.getElementById('conversation');
   if(!chat)return;
   current={id,session:snapshot.session_id,core:snapshot.core_epoch,source,chat,until:Date.now()+outcomeAge};
   try{current.operation=monitor.beginOperation?.('eyra.turn');}catch{}
   observe(current,'input');
   for(const name of settle)chat.addEventListener(name,schedule,true);
   timeout=win.setTimeout(reset,outcomeAge);
   if(win.IntersectionObserver)observer=new win.IntersectionObserver(schedule);
  }catch{reset();}
 }
 function sameScope(p,snapshot){
  return snapshot?.ready&&snapshot.session_id===p.session&&snapshot.root_id===p.session&&
   snapshot.core_epoch===p.core&&snapshot.identity?.phase!=='active'&&active()&&Date.now()<p.until;
 }
 function rejected(snapshot,receipt){
  try{
   const p=current;
   if(!p||p.agent||receipt?.request_id!==p.id||receipt.task_id!==p.session||
      !['attachment_rejected','not_admitted'].includes(receipt.code))return;
   if(!sameScope(p,snapshot))return reset();
   if(!snapshot.messages?.some(m=>m.id===p.id))failed(p,'accepted');
  }catch{reset();}
 }
 function paint(snapshot,entries,aliases,shown){
  if(!current)return;
  try{
   const p=current;
   if(!shown||!sameScope(p,snapshot))return reset();
   const messages=snapshot.messages||[],user=messages.findLast(m=>m.id===p.id);
   if(!user||user.state==='queued'){
    if(p.agent)reset();
    return;
   }
   if(user.from!=='user'||user.to!=='matrix'||user.origin||!user.agent_id||!Number.isSafeInteger(user.generation)||
      user.generation<=0||user.turn_id&&user.turn_id!==p.id)return reset();
   if(p.agent&&(p.agent!==user.agent_id||p.generation!==user.generation))return reset();
   // A generation may contain multiple inputs. Only a terminal response
   // attributed to this exact input can prove completion or failure.
   const terminal=user.state!=='delivered'&&messages.findLast(m=>m.from==='matrix'&&m.to==='user'&&
    m.turn_id===p.id&&m.agent_id===user.agent_id&&m.generation===user.generation&&
    ['completed','failed','timed_out','persistence_failed'].includes(m.state));
   if(user.state!=='delivered'&&user.state!=='completed'&&(!terminal?.id||terminal.state!==user.state))return reset();
   if(!p.agent){
    p.agent=user.agent_id;p.generation=user.generation;
    observe(p,'accepted');
   }
   if(p.finalId&&p.finalId!==terminal?.id)return reset();
   if(terminal?.id&&terminal.state===user.state&&user.state!=='completed')return failed(p,'completed');
   const body=(role,id)=>p.chat.querySelector('.chat-entry.'+role+'[data-id="'+win.CSS.escape(id)+'"] .chat-text');
   if(!p.seenUser)watch(p,'user',body('user',p.id));
   const final=user.state==='completed'&&terminal?.state==='completed'&&terminal;
   if(!final?.id)return;
   if(!p.finalId){p.finalId=final.id;observe(p,'completed');}
   const voice=doc.getElementById('voice');
   p.voice=voice?.dataset.bodyId===final.id&&doc.getElementById('answer-stage')?.dataset.kind==='final';
   // A completed reply may keep the work row's display key. Only a settled
   // entry of this exact turn may use that alias.
   const row=!p.voice&&entries.find(e=>e.from==='eyra'&&(!e.role||e.role==='matrix')&&
    e.turnID===p.id&&e.generation===p.generation&&(e.id===final.id||e.id===aliases.get(p.id))&&
    !e.progress&&!e.talk&&!e.thought&&!e.streaming&&!e.work&&!e.problem&&!e.brief&&!e.greeting&&!e.system&&!e.memberReceipt);
   p.replyId=p.voice?final.id:row?.id;
   watch(p,'reply',p.voice?voice:row?body('eyra',row.id):null);
  }catch{reset();}
 }
 const unlisten=monitor?.subscribe(reason=>{if(reason!=='sample'&&reason!=='outcome'&&reason!=='operation')reset();});
 // Listen to a window blur, never a focus transfer between chat controls.
 const events=[[win,'blur'],[doc,'visibilitychange'],[doc,'workspace-view-before-change']];
 for(const [target,name] of events)target.addEventListener(name,reset);
 return {arm,paint,rejected,close(){reset();unlisten?.();for(const [target,name] of events)target.removeEventListener(name,reset);}};
}
