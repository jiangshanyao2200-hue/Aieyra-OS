// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: node; decisionRequests; createDecisionPanel; createDecisionSession; setupAskUser; setupPendingSupplements
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/ask-user.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {activeStates} from './model.mjs';
import {syncProperty,syncAttribute} from './interaction.mjs';
import {animateUI,cancelMotion,motionAllowed} from './motion.mjs';

const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};

// Two Core question protocols, one presentation and the original reply paths.
// Keys include every immutable origin field; no view owns a second work queue.
export function decisionRequests(snapshot){
 const key=(kind,q)=>JSON.stringify([snapshot?.core_epoch,snapshot?.session_id,kind,q.agent_id||'',q.generation||0,q.id,q.version||1]);
 return [
  ...(snapshot?.ask_requests||[]).filter(q=>q.state==='pending').map(q=>({...q,key:key('ask',q),kind:'ask',recommendation:q.assumption,options:(q.options||[]).map((o,i)=>({...o,id:String(i+1),detail:o.description,recommended:q.recommended===i+1}))})),
  ...(snapshot?.roles||[]).flatMap(r=>(r.human_requests||[]).filter(q=>q.state==='waiting_user').map(q=>({...q,key:key('human',q),kind:'human',options:(q.options||[]).map(o=>({...o,detail:o.impact}))}))),
 ];
}

// Centered glass modal dialog for ask_user / human_request.
// Completely independent of #composer so answered questions or modal drafts never collide with chat input.
export function createDecisionPanel(parent,{doc=parent.ownerDocument,onAction=()=>{},modal=true}={}){
 const make=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const host=modal?(doc.body||parent):parent;
 const panel=make('section',modal?'ask-user ask-modal-backdrop':'ask-user ask-inline-panel');
 panel.id='ask-user';panel.hidden=true;panel.setAttribute('aria-label','待回答的问题');
 if(modal){panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');}
 const card=make('div','ask-modal-card');
 const head=make('nav','ask-head'),pages=make('span','ask-pages'),count=make('span','ask-count');
 const badge=make('span','ask-badge','需要你确认');
 const title=make('h3','ask-question'),rec=make('p','ask-recommendation'),optionsBox=make('div','ask-options'),extra=make('div','ask-context'),error=make('p','ask-error');
 title.id='ask-question';error.setAttribute('role','alert');
 const button=(label,action,cls='quiet')=>{const b=make('button',cls,label);b.type='button';b.onclick=()=>onAction(action,'',current?.key);return b;};
 const prev=button('‹','prev','ask-nav-btn'),next=button('›','next','ask-nav-btn');
 prev.setAttribute('aria-label','上一个问题');next.setAttribute('aria-label','下一个问题');
 const later=button('稍后','later','ask-later-btn');later.title='稍后处理（可点击左下角问号恢复）';
 pages.append(prev,count,next);head.append(badge,pages,later);
 const content=make('div','ask-content');
 content.append(title,rec,optionsBox,extra,error);

 // Dedicated modal reply bar (decoupled from #composer)
 const foot=make('div','ask-foot');
 const replyInput=doc.createElement('textarea');
 replyInput.className='ask-custom-input';
 replyInput.id='ask-custom-input';
 replyInput.rows=2;
 replyInput.placeholder='选择上方选项，或直接输入你的自定义回复（Enter 发送，Shift+Enter 换行）…';
 replyInput.setAttribute('aria-label','自定义回复');
 const actions=make('div','ask-foot-actions');
 const skipBtn=button('跳过','skip','ask-skip-btn');
 const sendBtn=make('button','ask-send-btn','发送回复');
 sendBtn.type='button';
 sendBtn.onclick=()=>onAction('submit',replyInput.value,current?.key);
 actions.append(skipBtn,sendBtn);
 foot.append(replyInput,actions);

 card.append(head,content,foot);
 panel.append(card);
 if(modal)host.append(panel);else host.prepend(panel);

 let current=null,optionsSignature='',lastKey='',composing=false;
 replyInput.addEventListener('compositionstart',()=>{composing=true;});
 replyInput.addEventListener('compositionend',()=>{composing=false;});
 replyInput.addEventListener('input',()=>{
  onAction('draft',replyInput.value,current?.key);
 });
 replyInput.addEventListener('keydown',e=>{
  if(composing||e.isComposing||e.keyCode===229)return;
  if(e.key==='Enter'&&!e.shiftKey){
   e.preventDefault();
   onAction('submit',replyInput.value,current?.key);
  }
 });
 panel.addEventListener('keydown',e=>{
  if(composing||e.isComposing||e.keyCode===229)return;
  if(e.key==='Escape'){
   e.preventDefault();
   e.stopPropagation();
   onAction('later','',current?.key);
   return;
  }
  if(modal&&e.key==='Tab'){
   const focusables=[...card.querySelectorAll('button,input,select,textarea,a[href],[tabindex]')].filter(n=>!n.disabled&&n.tabIndex>=0&&!n.closest('[hidden],[inert]')&&n.getClientRects().length);
   if(!focusables.length){e.preventDefault();return;}
   const first=focusables[0],last=focusables[focusables.length-1];
   if(e.shiftKey){
    if(doc.activeElement===first||!card.contains(doc.activeElement)){e.preventDefault();last.focus({preventScroll:true});}
   }else if(doc.activeElement===last||!card.contains(doc.activeElement)){
    e.preventDefault();first.focus({preventScroll:true});
   }
  }
 });
 if(modal){
  panel.addEventListener('pointerdown',e=>{
   if(e.target===panel)onAction('later','',current?.key);
  });
 }

 const renderOptions=value=>{
  const opts=Array.isArray(value?.options)?value.options:[];
  const sig=JSON.stringify([value?.key,value?.selected||'',!!value?.busy,!!value?.locked,opts.map(o=>[o.id,o.label,o.detail,!!o.recommended])]);
  if(sig===optionsSignature)return;
  optionsSignature=sig;
  optionsBox.replaceChildren();
  optionsBox.hidden=!opts.length;
  opts.forEach((o,i)=>{
   const btn=make('button','ask-option');
   btn.type='button';
   const selected=String(value.selected||'')===String(o.id);
   btn.setAttribute('aria-pressed',String(selected));
   btn.disabled=!!value.busy||!!value.locked;
   btn.dataset.optionId=String(o.id);
   const headRow=make('div','ask-option-head');
   const letter=make('span','ask-option-key',String.fromCharCode(65+i));
   const label=make('strong','',String(o.label||'').trim());
   headRow.append(letter,label);
   if(o.recommended)headRow.append(make('span','ask-option-rec','推荐'));
   btn.append(headRow);
   if(o.detail){
    const detail=make('span','ask-option-detail',String(o.detail).trim());
    btn.append(detail);
   }
   btn.onclick=()=>onAction('choose',String(o.id),value.key);
   btn.ondblclick=()=>onAction('choose_submit',String(o.id),value.key);
   optionsBox.append(btn);
  });
 };

 return {
  element:panel,
  input:replyInput,
  captureEditor(){},
  focusInput(){if(!panel.hidden)replyInput.focus({preventScroll:true});},
  paint(value){
   current=value;
   if(!value){
    syncProperty(panel,'hidden',true);
    syncProperty(panel,'inert',true);
    syncAttribute(panel,'aria-hidden',true);
    lastKey='';
    return;
   }
   const switched=lastKey!==value.key;
   const wasHidden=panel.hidden;
   syncProperty(panel,'hidden',false);
   syncProperty(panel,'inert',false);
   syncAttribute(panel,'aria-hidden',false);
   panel.dataset.questionKey=value.key;
   syncAttribute(panel,'aria-busy',!!value.busy);
   syncProperty(title,'textContent',value.question);
   const recText=String(value.recommendation||'').trim();
   syncProperty(rec,'textContent',recText?`建议方向：${recText}`:'');
   rec.hidden=!recText;
   renderOptions(value);
   const extraText=[value.facts,value.impact].map(v=>String(v||'').trim()).filter(Boolean).join('\n');
   syncProperty(extra,'textContent',extraText);
   extra.hidden=!extraText;
   syncProperty(count,'textContent',`${value.index+1} / ${value.count}`);
   pages.hidden=value.count<2;
   prev.disabled=!!value.busy||value.index===0;
   next.disabled=!!value.busy||value.index===value.count-1;
   later.disabled=!!value.busy;
   skipBtn.hidden=value.kind==='human';
   skipBtn.disabled=!!value.busy;
   replyInput.readOnly=!!value.locked;
   replyInput.maxLength=value.kind==='human'?8000:64000;
   if(switched||replyInput.value!==(value.draftText||'')){
    if(doc.activeElement!==replyInput||switched)replyInput.value=value.draftText||'';
   }
   const canSend=!value.busy&&(!!value.selected||!!String(value.draftText||'').trim()||!!value.retry);
   sendBtn.disabled=!canSend;
   sendBtn.textContent=value.busy?'正在发送…':value.retry?'重试发送':(value.index<value.count-1?'下一题':'发送回复');
   syncProperty(error,'textContent',value.error||'');
   error.hidden=!value.error;
   if(wasHidden&&motionAllowed(panel)){
    cancelMotion(card,'ask-modal-enter');
    animateUI(card,[{opacity:0,transform:'translateY(14px) scale(0.96)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:220,easing:'cubic-bezier(0.2, 0.9, 0.25, 1)',key:'ask-modal-enter'});
   }
   if(switched&&!panel.hidden&&modal)queueMicrotask(()=>{if(!panel.hidden)replyInput.focus({preventScroll:true});});
   lastKey=value.key;
  },
  close(){current=null;cancelMotion(card,'ask-modal-enter');panel.remove();}
 };
}

// Shared decision state for OS and program sessions.
// Completely independent from #composer: never overwrites or restores normal chat drafts.
export function createDecisionSession(api,{check,onError=()=>{},onReply,openChat=()=>{},openInput=()=>{},getEditor,setEditor,readText,isComposing=()=>false,beforeEditor=()=>{},onFrame=()=>{},focusInput=()=>{},focusLater=()=>{},available=()=>true,ownsTarget=()=>true,hasInput=()=>false,storage=globalThis.sessionStorage,decoupled=true}){
 const drafts=new Map(),closed=new Set();let scope='',snapshot=null,pending=[],requests=[],current=0,minimized=false,disposed=false,bound='',normal=null,projected=null,nativeComposing=false,batch=null;
 const question=()=>requests[current];
 const draft=q=>{
  if(!drafts.has(q.key)){
   let saved;try{saved=JSON.parse(storage.getItem('decision:'+q.key)||'null');}catch{}
   drafts.set(q.key,{editor:{value:'',pastes:'',selection:[0,0,'none']},selected:'',text:'',ready:false,action:'answer',request_id:crypto.randomUUID(),...saved,busy:false,error:''});
  }
  return drafts.get(q.key);
 };
 const store=q=>{try{if(!closed.has(q.key))storage.setItem('decision:'+q.key,JSON.stringify(draft(q)));}catch{}};
 const clearStored=qKey=>{try{storage.removeItem('decision:'+qKey);}catch{}};
 const saveCurrent=()=>{
  const q=requests.find(q=>q.key===bound);
  if(!q||decoupled)return;
  const d=draft(q);if(d.submission)return;
  if(getEditor)d.editor=getEditor();
  if(readText){try{d.text=readText().trim();d.readError='';}catch(e){d.readError=e.message;}}
  store(q);
 };
 const changeEditor=(value,active)=>{if(decoupled||!setEditor)return;beforeEditor();setEditor(value,active);};
 const restore=()=>{
  if(!bound)return;
  saveCurrent();
  bound='';
  if(!decoupled){
   const saved=normal;normal=null;
   if(saved)changeEditor(saved,false);
  }
 };
 function paint(){
  if(disposed)return;
  requests=(batch?batch.rows.filter(r=>batch.busy||!r.done).map(r=>r.q):pending.filter(q=>!closed.has(q.key)));
  current=Math.min(current,Math.max(0,requests.length-1));
  const q=question(),show=!!q&&!minimized&&available();
  if(bound&&(!show||bound!==q.key))restore();
  if(show&&!bound){
   bound=q.key;
   if(!decoupled&&getEditor){normal=getEditor();changeEditor(draft(q).editor,true);openInput();}
  }
  const d=q&&draft(q);
  projected=show?{...q,index:current,count:requests.length,selected:d.selected||'',draftText:d.text||'',busy:!!batch?.busy||d.busy,locked:!!batch||d.busy||!!d.submission,retry:!!batch&&!batch.busy||!!d.submission&&!d.busy,error:d.error,hasText:!!String(d.text||'').trim(),skipped:d.action==='skip'}:null;
  onFrame(projected,{count:requests.length,pending:!!q});
 }
 const invalid=q=>{
  const d=draft(q),text=String(d.text||'').trim();
  if(d.submission||d.action==='skip')return '';
  if(d.readError)return d.readError;
  if(!text&&!d.selected)return '请选择一个选项，或在下方输入你的回复。';
  return '';
 };
 const problem=(q,message)=>{current=requests.findIndex(r=>r.key===q.key);draft(q).error=message;paint();focusInput();};
 const reconcileBatch=liveKeys=>{
  if(!batch)return;
  const kept=[];
  for(const r of batch.rows){
   if(!r.done&&!liveKeys.has(r.q.key)){
    closed.add(r.q.key);drafts.delete(r.q.key);clearStored(r.q.key);
   }else kept.push(r);
  }
  batch.rows=kept;
  if(!kept.some(r=>!r.done)){batch=null;bound='';}
 };
 async function sendBatch(own){
  if(own.busy)return true;own.busy=true;for(const r of own.rows)if(!r.done){r.d.busy=true;r.d.error='';}paint();
  try{
   for(const r of own.rows){
    if(disposed||scope!==own.scope||batch!==own)return true;if(r.done)continue;
    check(await (r.q.kind==='ask'?api.askReply(r.d.submission):api.humanReply(r.d.submission)));
    if(disposed||scope!==own.scope||batch!==own)return true;
    r.done=true;closed.add(r.q.key);drafts.delete(r.q.key);clearStored(r.q.key);
   }
  }catch(e){if(scope===own.scope&&batch===own){const row=own.rows.find(r=>!r.done);if(row){row.d.error=e.message||'提交尚未确认，请重试。';store(row.q);onError(row.d.error);}}}
  finally{
   own.busy=false;for(const r of own.rows)r.d.busy=false;
   if(!disposed&&scope===own.scope&&batch===own){
    reconcileBatch(new Set(pending.map(q=>q.key)));
    if(batch)current=0;
    paint();
   }
  }
  if(!disposed&&scope===own.scope&&!batch)await onReply?.();return true;
 }
 function buildSubmission(q,d){
  const text=String(d.text||'').trim();
  const chosen=q.options?.find(o=>String(o.id)===String(d.selected||''));
  const composedText=chosen&&text?`${chosen.label}：${text}`:text||(chosen?.label||'');
  if(q.kind==='ask'){
   if(d.action==='skip')return {task_id:snapshot.session_id,id:q.id,request_id:d.request_id,action:'skip',option:0,text:''};
   const optNum=chosen?Number(chosen.id)||0:0;
   return {task_id:snapshot.session_id,id:q.id,request_id:d.request_id,action:'answer',option:optNum,text:composedText};
  }
  return {task_id:snapshot.session_id,session_id:q.session_id,agent_id:q.agent_id,generation:q.generation,human_id:q.id,expected_request_version:q.version,request_token_sha256:q.request_token_sha256,request_id:d.request_id,decision:{option_id:chosen?String(chosen.id):'',text:composedText}};
 }
 async function submit(action='answer',explicitText){
  const q=question();if(!q||!bound)return false;if(isComposing()||nativeComposing)return true;
  if(batch)return action==='answer'?sendBatch(batch):true;
  const d=draft(q);if(d.busy)return true;
  if(typeof explicitText==='string'){d.text=explicitText;}else saveCurrent();
  if(!d.submission){
   if(action==='skip'&&q.kind==='ask'){
    d.action='skip';d.selected='';d.text='';d.ready=true;d.error='';store(q);
   }else{
    if(d.readError){problem(q,d.readError);return true;}
    if(!String(d.text||'').trim()&&!d.selected){problem(q,'请选择一个选项，或在下方输入你的回复。');return true;}
    d.action='answer';d.ready=true;d.error='';store(q);
   }
  }
  if(current<requests.length-1){current++;paint();focusInput();return true;}
  const missing=requests.find(q=>invalid(q));if(missing){problem(missing,invalid(missing));return true;}
  const rows=requests.map(q=>{
   const d=draft(q);d.submissionAction=d.action||'answer';
   d.submission||=buildSubmission(q,d);
   store(q);return {q,d,done:false};
  });
  batch={scope,rows,busy:false};return sendBatch(batch);
 }
 async function action(kind,value='',key=question()?.key){
  const q=question();if(!q||key!==q.key)return false;
  if(kind==='draft'){
   const d=draft(q);if(!d.busy&&!d.submission&&!batch){d.text=String(value??'');d.action='answer';d.error='';store(q);paint();}
   return true;
  }
  if(kind==='choose'){
   const d=draft(q);if(d.busy||d.submission||batch)return false;
   d.selected=d.selected===String(value)?'':String(value);d.action='answer';d.error='';store(q);paint();
   return true;
  }
  if(kind==='choose_submit'){
   const d=draft(q);if(d.busy||d.submission||batch)return false;
   d.selected=String(value);d.action='answer';d.error='';store(q);paint();
   return submit('answer');
  }
  if(kind==='skip')return submit('skip');
  if(kind==='submit')return submit('answer',typeof value==='string'&&value!==''?value:undefined);
  if(kind==='later'){restore();minimized=true;paint();focusLater();return true;}
  if(batch?.busy||draft(q).busy)return false;saveCurrent();
  if(kind==='prev'||kind==='next')current=Math.max(0,Math.min(requests.length-1,current+(kind==='prev'?-1:1)));
  paint();return true;
 }
 function reveal(key){if(key){const index=requests.findIndex(q=>q.key===key);if(index<0)return;saveCurrent();current=index;}minimized=false;openChat();paint();focusInput();}
 const close=()=>{if(disposed)return;restore();disposed=true;drafts.clear();};
 return {
  prepare(next){if(scope!==JSON.stringify([next.core_epoch,next.session_id])){restore();batch=null;}},
  update(next){
   const own=JSON.stringify([next.core_epoch,next.session_id]);
   if(scope!==own){restore();scope=own;current=0;minimized=false;batch=null;drafts.clear();closed.clear();}
   else saveCurrent();
   snapshot=next;
   const old=question()?.key;
   const nextPending=decisionRequests(next);
   const liveKeys=new Set(nextPending.map(q=>q.key));
   if(batch&&!batch.busy)reconcileBatch(liveKeys);
   const batchKeys=new Set(batch?batch.rows.map(r=>r.q.key):[]);
   // Clean up closed/stale keys once Core no longer reports them pending so they can never resurface.
   for(const k of [...drafts.keys()])if(!liveKeys.has(k)&&!batchKeys.has(k)){drafts.delete(k);clearStored(k);}
   pending=nextPending;
   if(old&&!batch){const index=pending.findIndex(q=>q.key===old);if(index>=0)current=index;}
   paint();
  },
  composition(value){nativeComposing=!!value;},
  input(){
   if(!decoupled&&bound){saveCurrent();const q=question(),d=q&&draft(q);if(d&&!d.submission&&!batch){d.action='answer';d.ready=false;d.error='';store(q);}paint();return true;}
   return false;
  },
  submit,action,reveal,repaint:paint,
  get active(){return !!bound;},
  get normalDraft(){return decoupled?null:normal;},
  get frame(){return projected;},
  escape(e){if(e.isComposing||e.keyCode===229||e.key!=='Escape'||!bound||!ownsTarget(e.target))return false;e.preventDefault();void action('later');return true;},
  close
 };
}

export function setupAskUser(api,{check,onError,onReply,openChat=()=>{},openInput=()=>{},getEditor,setEditor,readText,isComposing=()=>false,onChange=()=>{},away=()=>!!document.body.dataset.desktopPage&&document.body.dataset.desktopPage!=='home',doc=document}){
 const orb=doc.createElement('button');orb.className='ask-orb';orb.textContent='?';orb.id='ask-orb';orb.type='button';orb.hidden=true;orb.setAttribute('aria-controls','ask-user');(doc.getElementById('status-rail')||doc.body).append(orb);
 let session;
 const view=createDecisionPanel(doc.getElementById('input-dock')||doc.body,{doc,modal:true,onAction:(...a)=>void session.action(...a)});
 session=createDecisionSession(api,{
  check,onError,onReply,openChat,openInput,getEditor,setEditor,readText,isComposing,decoupled:true,
  available:()=>!away(),hasInput:()=>false,
  focusInput:()=>view.focusInput(),
  focusLater:()=>orb.focus({preventScroll:true}),
  ownsTarget:target=>view.element.contains(target)||target===doc.body,
  onFrame(value,{pending,count}){
   view.paint(value);
   const show=!!value;
   doc.body.classList.toggle('has-pending-ask',pending);
   if(doc.body.dataset.decisionActive!==String(show))doc.body.dataset.decisionActive=String(show);
   syncProperty(orb,'hidden',!pending||show);
   syncAttribute(orb,'data-count',count);
   syncAttribute(orb,'aria-label',`${count} 个问题，查看提问`);
   syncAttribute(orb,'aria-expanded',show);
   onChange();
  }
 });
 orb.onclick=()=>session.reveal();
 const opened=e=>session.reveal(e.detail?.key),paint=()=>session.repaint();
 doc.addEventListener('eyra:decision-open',opened);doc.addEventListener('workspace-view-change',paint);doc.addEventListener('workspace-chat-layer-change',paint);
 let disposed=false;
 const close=()=>{if(disposed)return;disposed=true;session.close();doc.removeEventListener('eyra:decision-open',opened);doc.removeEventListener('workspace-view-change',paint);doc.removeEventListener('workspace-chat-layer-change',paint);view.close();orb.remove();};
 doc.defaultView?.addEventListener?.('pagehide',close,{once:true});
 return {prepare:session.prepare,update:session.update,composition:session.composition,input:session.input,submit:session.submit,action:session.action,get active(){return session.active;},get normalDraft(){return session.normalDraft;},get frame(){return session.frame;},escape:session.escape,close};
}

export function setupPendingSupplements(api,{check,onError,onChange}){
 const root=node('section','pending-supplements');root.id='pending-supplements';root.hidden=true;root.setAttribute('aria-label','待送达的补充');
 const title=node('small','supplement-title'),toggle=node('button','supplement-toggle'),list=node('div','supplement-list');
 list.id='supplement-list';toggle.type='button';toggle.setAttribute('aria-controls',list.id);toggle.setAttribute('aria-expanded','false');
 root.dataset.expanded='false';root.append(title,toggle,list);
 const fold=()=>{root.dataset.expanded='false';toggle.setAttribute('aria-expanded','false');};
 toggle.onclick=()=>{const open=root.dataset.expanded!=='true';root.dataset.expanded=String(open);toggle.setAttribute('aria-expanded',String(open));};
 const compact=matchMedia('(max-height:480px)');compact.addEventListener('change',fold);
 document.getElementById('bottom-bar').prepend(root);
 let scope='',rows=new Map(),snapshot=null,pendingCount=0,closed=false;
 const withdrawn=new Set(),withdrawing=new Set();
 function paintCount(){syncProperty(title,'textContent',pendingCount?`将随下一次请求送达 · ${pendingCount} 条`:'');syncProperty(toggle,'textContent',pendingCount?`待送达 ${pendingCount} 条`:'');syncProperty(root,'hidden',!rows.size);}
 function update(next,transport=[]){
  if(closed)return;
  const own=JSON.stringify([next.core_epoch,next.session_id]);if(scope!==own){scope=own;for(const row of rows.values())clearTimeout(row.timer);rows.clear();withdrawn.clear();withdrawing.clear();list.replaceChildren();fold();}
  snapshot=next;const working=next.roles?.some(r=>activeStates.has(r.state)),messages=new Map((next.messages||[]).map(m=>[m.id,m]));
  const pending=(next.messages||[]).filter(m=>m.from==='user'&&m.to==='matrix'&&m.origin!=='ask_reply'&&['queued','context'].includes(m.state)&&!withdrawn.has(m.id));
  if(working)for(const e of transport)if(e.session_id===next.session_id&&!e.rejection&&!messages.has(e.request_id))pending.push({id:e.request_id,text:e.text,attachments:e.attachments,transport:true});
  const ids=new Set(pending.map(m=>m.id));
  pendingCount=pending.length;
  for(const [id,row] of rows){if(ids.has(id))continue;clearTimeout(row.timer);row.el.remove();rows.delete(id);}
  if(working||rows.size)for(const m of pending){
   let row=rows.get(m.id);if(!row){const el=node('div','pending-supplement'),dot=node('i','supplement-dot'),text=node('span','supplement-text'),button=node('button','','×');dot.setAttribute('aria-hidden','true');button.type='button';button.setAttribute('aria-label','撤回这条补充');el.append(dot,text,button);row={el,text,button};rows.set(m.id,row);list.append(el);}
   row.text.textContent=(m.display_text||m.text||'')+((m.attachments||[]).length?' · '+m.attachments.map(a=>a.name).join('、'):'');row.el.title=m.transport?'等待接收确认':row.text.textContent;row.button.disabled=!!m.transport||withdrawing.has(m.id);
   row.button.onclick=async()=>{
    if(closed||withdrawing.has(m.id))return;
    const ticket=scope,keyboard=document.activeElement===row.button;
    withdrawing.add(m.id);row.button.disabled=true;
    try{
     check(await api.withdraw({task_id:snapshot.session_id,request_id:m.id}));
     if(!closed&&ticket===scope){
      const near=row.el.nextElementSibling||row.el.previousElementSibling;
      withdrawn.add(m.id);row.el.remove();rows.delete(m.id);
      pendingCount=Math.max(0,pendingCount-1);paintCount();
      if(keyboard){const target=near?.querySelector('button:not([hidden]):not(:disabled)')||document.getElementById('message');target?.focus({preventScroll:false});}
      await onChange?.();
     }
    }catch(e){if(!closed&&ticket===scope){onError(e.message);await onChange?.();}}
    finally{withdrawing.delete(m.id);if(!closed&&ticket===scope&&rows.get(m.id)===row)row.button.disabled=false;}
   };
  }
  paintCount();
 }
 const close=()=>{
  if(closed)return;closed=true;
  compact.removeEventListener('change',fold);
  for(const row of rows.values())clearTimeout(row.timer);
  rows.clear();withdrawn.clear();withdrawing.clear();
  root.remove();
 };
 window.addEventListener?.('pagehide',close,{once:true});
 return {update,close};
}
