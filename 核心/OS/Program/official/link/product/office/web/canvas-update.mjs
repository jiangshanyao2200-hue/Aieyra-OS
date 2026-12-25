// Keep the mounted office talking to its existing service while a new UI
// settles. Never serialize drafts, selections, or account data into storage.
export function createCanvasUpdate({doc, win, blocked, wake, replace, now=()=>performance.now(), settle=900}){
 const root=doc.documentElement;
 let due=0, timer=0, pending='', started=false, composing=false, stopped=false;
 const active=new Set(), edits=new Set(), listeners=[];
 function listen(target,name,fn){
  target.addEventListener(name,fn,true);
  listeners.push(()=>target.removeEventListener(name,fn,true));
 }
 function schedule(ms){
  if(timer||stopped||started||!pending)return;
  timer=win.setTimeout(()=>{timer=0;if(!stopped&&pending&&!started)wake();},ms);
 }
 const release=e=>{active.delete(e.pointerId);schedule(350);};
 listen(win,'pointerdown',e=>active.add(e.pointerId));
 for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(win,event,release);
 listen(win,'pointermove',e=>{if(!e.buttons&&active.has(e.pointerId))release(e);});
 listen(win,'blur',()=>{active.clear();composing=false;});
 listen(doc,'compositionstart',()=>{composing=true;});
 listen(doc,'compositionend',()=>{composing=false;schedule(350);});
 listen(doc,'input',e=>{
  const field=e.target;
  if(!field.matches?.('textarea,input:not([type=checkbox]):not([type=radio]),[contenteditable=true]'))return;
  if(field.readOnly)return;
  if(value(field))edits.add(field);else edits.delete(field);
 });
 function value(field){
  const text=field.isContentEditable?field.textContent:field.value;
  return !!text&&text!==field.defaultValue;
 }
 function controlSelection(){
  if(typeof doc.querySelectorAll!=='function')return false;
  for(const field of doc.querySelectorAll('textarea,input:not([type=checkbox]):not([type=radio])')){
   if(!field.isConnected||field.hidden||field.closest?.('[hidden]'))continue;
   try{
    if(typeof field.selectionStart==='number'&&typeof field.selectionEnd==='number'&&field.selectionStart!==field.selectionEnd)return true;
   }catch{}
  }
  return false;
 }
 function busy(){
  for(const field of edits){
   if(!field.isConnected||!value(field))edits.delete(field);
  }
  const focused=doc.activeElement;
  return !!(doc.hidden||active.size||composing||edits.size||blocked()||
   focused?.matches('input,textarea,select,[contenteditable=true]')||
   doc.querySelector('dialog[open],:popover-open,#pair-detail:not([hidden])')||
   // Closing the agenda only hides the editor. A changed action needs no
   // typed text, and a pending write still owns its response while hidden.
   doc.querySelector('#growth-details:not([hidden]),#growth-details[aria-busy=true],#growth-details .gl-editor:not(:empty)')||
   win.getSelection()?.toString()||controlSelection());
 }
 function clear(){
  if(timer)win.clearTimeout(timer);
  timer=0;pending='';delete root.dataset.reloadState;
 }
 function observe(next){
  if(stopped||started)return started;
  if(!next){clear();return false;}
  if(next!==pending){
   clear();pending=next;due=now()+settle;
   root.dataset.reloadState='waiting';
   schedule(settle+10);
   return false;
  }
  if(now()<due){schedule(Math.ceil(due-now())+10);return false;}
  // Confirm a second time against the live service, even after an idle wait.
  // A timer on its own must never commit an obsolete revision.
  if(busy())return false;
  started=true;clear();root.dataset.reloadState='reloading';
  try{replace();}catch(error){started=false;root.dataset.reloadState='failed';throw error;}
  return true;
 }
 return {observe,close(){
  if(stopped)return;
  stopped=true;clear();active.clear();edits.clear();
  for(const dispose of listeners)dispose();
 }};
}
