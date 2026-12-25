import {setupHistory} from './history.mjs';

// Program windows keep the chat and its draft mounted while reading the same
// paginated history used on Home. Each read carries the selected session.
export function setupAgentHistoryPage({read,getProfile,onBack}){
 const page=document.createElement('section'),header=document.createElement('header');
 page.id='panel';page.className='agent-history-page';page.hidden=true;
 page.setAttribute('aria-label','历史记录');
 const back=document.createElement('button'),title=document.createElement('h2');
 back.type='button';back.className='ui-icon-button';back.setAttribute('aria-label','返回对话');
 back.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>';
 header.append(back,title);
 const content=document.createElement('div');content.id='panel-content';content.tabIndex=0;
 page.append(header,content);document.body.append(page);
 let target=null,focus=null;
 const history=setupHistory({
  history:p=>target.id?read('history',p,target):Promise.resolve({entries:[],page:1,pages:1}),
  receipt:p=>read(p.entry_id?'history_receipt':'receipt',p,target)
 },r=>{if(r?.ok===false)throw Error(r.error||'记录读取失败');return r;},()=>{},null,()=>getProfile(target));
 content.append(history.root);
 function leave(){
  if(page.hidden)return;
  history.close();page.hidden=true;target=null;
  delete document.body.dataset.agentHistory;
  if(focus?.isConnected)focus.focus({preventScroll:true});
 }
 back.onclick=()=>{leave();onBack?.();};
 function key(event){
  if(page.hidden)return;
  if(event.key==='Escape'&&!event.isComposing&&!page.querySelector('.hx-search[data-open=true]')){
   event.preventDefault();event.stopImmediatePropagation();back.click();
  }else if(event.key==='Tab'){
   const nodes=[...page.querySelectorAll('button,input,summary,[tabindex="0"]')].filter(n=>!n.disabled&&n.checkVisibility());
   if(event.shiftKey&&document.activeElement===nodes[0]){event.preventDefault();nodes.at(-1)?.focus();}
   else if(!event.shiftKey&&document.activeElement===nodes.at(-1)){event.preventDefault();nodes[0]?.focus();}
  }
 }
 document.addEventListener('keydown',key,true);
 return {open(next){
  if(!page.hidden&&target?.id===next.id&&target?.epoch===next.epoch&&target.name===next.name)return;
  if(page.hidden)focus=document.activeElement;else history.close();
  target=next;title.textContent=next.name+' · 历史记录';
  document.body.dataset.agentHistory='true';page.hidden=false;
  history.reset({session_id:next.id,history_segment:next.id,core_epoch:next.epoch});
  history.open();back.focus({preventScroll:true});
 },hide:leave,close(){leave();document.removeEventListener('keydown',key,true);page.remove();}};
}
