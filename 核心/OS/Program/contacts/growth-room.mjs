// AI-CHAIN: contacts.groups -> hub.growth | 共创群快聊和独立窗口复用同一成员目录、消息列和输入机制 | contacts
// AI-CHAIN: contacts.groups -> eyra.chat-column | 共创群沿用首页的左侧消息列和主题槽 | contacts | contacts.drawer
import {setupChatColumn} from '../../Client/Desktop/ui/chat-column.mjs';
import {bindChatSurface} from '../../Client/Desktop/ui/chat-layout.mjs';
import {captureChatReading,restoreChatReading,createChatReadingIntent} from '../../Client/Desktop/ui/chat-reading.mjs';
import {animateUI} from '../../Client/Desktop/ui/motion.mjs';
import {peopleDirectory} from './growth-people.mjs';

const SVG={
 back:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>',
 members:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.1"/><path d="M2.8 19v-1a6.2 5 0 0 1 12.4 0v1M15 5a3 3 0 0 1 0 6m2 2.3c3 .6 4.2 2.5 4.2 5.7"/></svg>',
 send:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
 close:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
};

export function createGrowthRoom(api,doc,{navigation=null,profile=()=>({}),onBack=null,onPeople=()=>{},onRoomState=()=>{}}={}){
 const win=doc.defaultView;
 const embedded=Boolean(navigation&&doc.getElementById('view-content'));
 let dead=false,epoch=0,timer=0,opened=false;
 let seat=0,busy=false,reading=false,again=false,queuedHistory=false,last=0,first=0,failures=0;
 let messages=[],account=0,personId=0;
 let revision=0,dirty=false,saving=null,conflict=null,elsewhere=false;
 let draftSession='',waitingDraft=null,waitingSelection=null;

 const page=doc.createElement('section');
 page.id='growth-room-view';
 page.className='gr-room group-page embedded-panel'+(embedded?'':' gr-standalone');
 page.setAttribute('aria-label','Eyra 共创群');
 page.hidden=true;

 page.innerHTML=`
  <header class="gv-head gr-head">
   <button type="button" class="gv-icon gr-back" data-close aria-label="返回群聊列表" title="返回">${SVG.back}</button>
   <div class="gv-title"><h2>Eyra 共创群</h2></div>
   <button type="button" class="gv-icon" data-members aria-expanded="false" aria-controls="growth-members" aria-label="群成员" title="群成员">${SVG.members}</button>
  </header>
  <div class="gr-stage">
   <div class="gr-main">
    <div class="gr-empty" role="status">
     <span>正在连接…</span>
     <button type="button" class="gr-login-btn" data-login hidden>登录 Aieyra 账号</button>
     <button type="button" class="gr-retry" data-retry hidden>重新连接</button>
    </div>
    <main class="gv-scroll chat-viewport soft-scroll gr-scroll" tabindex="0" aria-label="共创消息">
     <button type="button" class="gr-history quiet" hidden>查看更早消息</button>
     <div class="shared-chat-messages gr-messages" role="log" aria-live="polite" aria-label="共创消息"></div>
    </main>
    <small class="gr-error" role="status"></small>
    <div class="gr-conflict" hidden>
     <span>另一窗口已更新草稿</span>
     <button type="button" data-keep>保留本窗</button>
     <button type="button" data-restore>使用另一份</button>
    </div>
    <form class="gv-composer" hidden>
     <textarea maxlength="1800" rows="1" aria-label="消息正文" placeholder="发送消息"></textarea>
     <button type="submit" class="gv-send" disabled aria-label="发送" title="发送 (Enter)">${SVG.send}</button>
    </form>
   </div>
   <div class="gr-dismiss" aria-hidden="true" hidden></div>
   <aside id="growth-members" class="gv-station gr-drawer" role="dialog" aria-label="群成员" hidden>
    <header>
     <h3 class="gr-drawer-title">群成员</h3>
     <small class="gr-drawer-sub"></small>
     <button type="button" class="gv-icon" data-drawer-close aria-label="收起群成员">${SVG.close}</button>
    </header>
    <div class="gv-station-body soft-scroll gr-directory" tabindex="0">
     <div class="gr-members" role="list"></div>
     <button type="button" class="gr-history quiet" data-more hidden>更多成员</button>
    </div>
   </aside>
  </div>`;

 if(embedded){
  doc.getElementById('view-content').append(page);
  navigation.register('growth-room-view');
 }else{
  doc.body.append(page);
 }

 const $=s=>page.querySelector(s);
 const empty=$('.gr-empty'),retry=$('[data-retry]'),loginBtn=$('[data-login]');
 const scroll=$('.gr-scroll'),list=$('.gr-messages'),historyBtn=$('.gr-history');
 const form=$('.gv-composer'),input=form.querySelector('textarea'),send=form.querySelector('button'),status=$('.gr-error');
 const drawer=$('.gr-drawer'),drawerSub=$('.gr-drawer-sub'),memberBtn=$('[data-members]');
 const speakers=new Map();
 const roster=$('.gr-members'),more=$('[data-more]'),memberNodes=new Map();
 const main=$('.gr-main'),dismiss=$('.gr-dismiss'),conflictBar=$('.gr-conflict');
 const column=setupChatColumn(list,{getProfile:profile}),chatSurface=bindChatSurface(page,profile);
 const intent=createChatReadingIntent();
 for(const type of ['wheel','keydown','pointerdown'])scroll.addEventListener(type,event=>intent.input(event),{passive:true});
 scroll.addEventListener('scroll',()=>intent.scrolled(scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<8),{passive:true});

 const call=async payload=>{
  const result=await api.growthRoom?.(payload);
  if(!result||result.state==='disabled'||result.state==='signedOut'){
   throw Object.assign(Error('共创群暂不可用'),{roomState:result?.state||'disabled'});
  }
  if(!result?.ok)throw Object.assign(Error(result?.error||'登录状态已变化，请重新打开共创群'),{code:result.code,draft:result.draft});
  return result;
 };

 const directory=peopleDirectory({doc,profile,call,onUpdate(appearanceChanged){
  if(appearanceChanged&&messages.length&&isActive())refreshMessages();
  else if(isActive()&&!drawer.hidden)paintMembers();
  onPeople();
 }});
 const row=(tag,parent,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;parent.append(node);return node;};
 const isActive=()=>!dead&&opened&&(!embedded||navigation.is('growth-room-view'));
 const visible=()=>isActive()&&!doc.hidden&&doc.body.dataset.visible!=='false';
 const follow=()=>{if(visible()&&intent.following)scroll.scrollTop=scroll.scrollHeight;};
 function refreshMessages(){
  const anchor=intent.following?null:captureChatReading(scroll);
  paintMessages();
  if(anchor)restoreChatReading(scroll,anchor);else follow();
 }

 function syncComposerHeight(){
  if(form.hidden||!visible())return;
  input.style.height='auto';
  input.style.height=Math.min(160,Math.max(26,input.scrollHeight))+'px';
  follow();
 }
 const resized=new win.ResizeObserver(syncComposerHeight);
 resized.observe(page);

 function syncControls(){
  input.readOnly=busy||elsewhere;
  send.disabled=input.readOnly||!seat||!!conflict||!input.value.trim();
  conflictBar.hidden=!conflict;
  paintStatus();
 }
 // A successful read only resolves the connection warning. An unconfirmed
 // send belongs to its draft until a new edit or an explicit retry takes over.
 let draftNotice='';
 function paintStatus(notice=draftNotice){
  draftNotice=notice;
  const text=[seat&&failures?'连接中断，正在重试…':seat&&elsewhere?'另一窗口正在发送…':'',notice].filter(Boolean).join(' ');
  if(status.textContent!==text)status.textContent=text;
 }
 function receiveDraft(draft){
  if(!draft||draft.revision<revision||busy||dirty||saving)return;
  if(draft.revision===revision&&elsewhere===draft.sending&&input.value===draft.text)return;
  if(draft.revision>revision)paintStatus('');
  revision=draft.revision;elsewhere=draft.sending;
  if(input.value!==draft.text){input.value=draft.text;syncComposerHeight();}
  syncControls();
 }
 // The shared draft can differ from an unsaved edit in this window. Remove
 // that edit from the DOM on an identity event and never send it on renewal.
 function captureEditor(){
  if(!draftSession||!seat)return null;
  return {session:draftSession,seat,text:input.value,
   selection:[input.selectionStart,input.selectionEnd,input.selectionDirection]};
 }
 function resumeLocalEdit(draft){
  const held=waitingDraft;
  waitingDraft=null;
  if(!held||!draft||held.session!==draftSession||held.seat!==seat)return;
  if(held.text!==draft.text){
   input.value=held.text;dirty=true;conflict=draft;elsewhere=false;
   syncControls();
  }
  input.setSelectionRange?.(...held.selection);
 }
 // A saved selection owns neither text nor a close veto. Even if focus later
 // falls back to the body, an intervening edit or focus change takes priority.
 function cancelSelection(){
  if(waitingSelection)waitingSelection.position=null;
 }
 function focusComposer(draft){
  const pending=waitingSelection,position=pending?.position;
  waitingSelection=null;
  if(!visible()||!drawer.hidden)return;
  if(pending){
   if(!position||![input,doc.body].includes(doc.activeElement))return;
   if(!dirty&&!input.readOnly&&position.session===draftSession&&position.seat===seat&&
      position.text===draft?.text&&position.text===input.value)input.setSelectionRange?.(...position.selection);
  }
  input.focus({preventScroll:true});
 }
 // Only the notice that belongs to this unresolved draft may retire.
 let dismissConflict=null;
 function clearConflictNotice(){dismissConflict?.();dismissConflict=null;}
 function saveFailure(error){
  if(error.code==='ROOM_DRAFT_CONFLICT'&&error.draft){
   // Two panes can submit one saved edit before the next room poll. A peer
   // claim of this exact revision is a lock, not another unsaved draft.
   if(!dirty&&error.draft.sending&&error.draft.revision===revision&&error.draft.text===input.value){
    elsewhere=true;syncControls();return;
   }
   conflict=error.draft;dirty=true;syncControls();
  }else paintStatus(error.message);
 }
 // Coalesce rapid input while an IPC write is outstanding. A revision match
 // is required for both writes and sends, even after switching back to Home.
 async function flushDraft(){
  if(saving)return saving;
  if(!dirty||!seat||conflict||dead)return;
  const stamp=account;
  saving=(async()=>{
   while(!dead&&account===stamp&&dirty&&!conflict){
    const text=input.value;
    let result;
    try{result=await call({action:'draft_save',seat,text,revision});}
    catch(error){
     if(dead||account!==stamp)return;
     // Only a newer queued edit can supersede a failed write. A seat change
     // or a conflicting revision always needs the original response.
     if(text!==input.value&&!error.roomState&&error.code!=='ROOM_CHANGED'&&error.code!=='ROOM_DRAFT_CONFLICT')continue;
     throw error;
    }
    if(dead||account!==stamp)return;
    revision=result.draft.revision;dirty=text!==input.value;
    if(!dirty){clearConflictNotice();paintStatus('');}
   }
  })().finally(()=>{if(stamp===account)saving=null;});
  return saving;
 }
 function persist(){
  if(saving)return;
  const stamp=account;
  void flushDraft().catch(error=>{if(!dead&&stamp===account)saveFailure(error);});
 }
 $('[data-keep]').onclick=()=>{
  revision=conflict.revision;conflict=null;syncControls();persist();input.focus();
 };
 $('[data-restore]').onclick=()=>{
  const draft=conflict;conflict=null;dirty=false;receiveDraft(draft);clearConflictNotice();input.focus();
 };

 function present(state){
  const ready=state==='live';
  if(ready&&page.dataset.roomState===state)return;
  page.dataset.roomState=state;
  onRoomState(state);
  empty.hidden=ready;scroll.hidden=!ready;form.hidden=!ready;
  memberBtn.hidden=!ready;
  if(!ready){
   conflictBar.hidden=true;
   if(state!=='loading')setDrawer(false);
   seat=0;send.disabled=true;paintStatus('');
   empty.querySelector('span').textContent=({
    loading:'正在连接…',signedOut:'登录后可参与群聊',disabled:'共创服务尚未开放',offline:'连接中断，正在重试'
   })[state]||'暂时无法连接';
   loginBtn.hidden=state!=='signedOut'||typeof api.account!=='function';
   retry.hidden=state!=='offline';
  }else syncControls();
 }

 // A name collision only needs a local self hint. Never expose account
 // details or assign numbers that could mean different people in two windows.
 function publicNames(){
  const people=new Map(speakers);
  for(const m of directory.members){
   if((m.updated||0)>=(people.get(m.id)?.updated||0))people.set(m.id,m);
  }
  const mine=people.get(seat)?.name;
  const ambiguous=!!mine&&[...people.values()].some(m=>m.id!==seat&&m.name===mine);
  return {people,ambiguous};
 }
 function paintMembers({ambiguous}=publicNames()){
  const users=directory.members,ids=new Set(users.map(m=>m.id));
  drawerSub.textContent=directory.hint||(directory.more?'':users.length+' 人');
  for(const [id,item] of memberNodes)if(!ids.has(id)){
   directory.release(item.face);item.node.remove();memberNodes.delete(id);
  }
  let before=roster.firstChild;
  for(const member of users){
   let item=memberNodes.get(member.id);
   if(!item){
    const node=row('div',roster,'gr-member');
    node.setAttribute('role','listitem');
    const face=directory.face(member);
    node.append(face);
    item={node,face,name:row('span',node,'chat-name'),status:row('small',node,'')};
    memberNodes.set(member.id,item);
   }else directory.face(member,item.face);
   directory.decorate(item.node,member);
   if(item.name.textContent!==member.name)item.name.textContent=item.name.title=member.name;
   const label=directory.label(member)+(ambiguous&&member.id===seat?' · 我':'');
   if(item.status.textContent!==label)item.status.textContent=label;
   if(item.node!==before)roster.insertBefore(item.node,before);
   before=item.node.nextSibling;
  }
  more.hidden=!directory.more;
  const target=memberNodes.get(personId);
  if(target){
   target.node.scrollIntoView({block:'nearest'});target.node.tabIndex=-1;
   target.node.focus({preventScroll:true});personId=0;
  }
 }
 function setDrawer(show){
  if(show===!drawer.hidden&&!personId)return;
  main.inert=show;
  drawer.hidden=dismiss.hidden=!show;
  memberBtn.setAttribute('aria-expanded',String(show));
  if(show){
   const target=personId;
   paintMembers();void directory.refresh();
   if(!target)$('[data-drawer-close]').focus({preventScroll:true});
   animateUI(drawer,[{opacity:0,translate:'0 -8px'},{opacity:1,translate:'0 0'}],{key:'members'});
  }else personId=0;
 }
 function openPerson(id){
  if(!directory.members.some(m=>m.id===id))return;
  open();personId=id;setDrawer(true);
 }
 memberBtn.onclick=()=>setDrawer(drawer.hidden);
 more.onclick=()=>directory.expand();
 dismiss.onclick=$('[data-drawer-close]').onclick=()=>{setDrawer(false);memberBtn.focus({preventScroll:true});};
 loginBtn.onclick=()=>{const stamp=account;void api.account?.({action:'login'}).catch(e=>{if(!dead&&stamp===account)paintStatus(e.message);});};
 retry.onclick=()=>void load();
 historyBtn.onclick=()=>{intent.reset(false);void load(true);};
 $('[data-close]').onclick=()=>close();

 page.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Escape'){
   e.preventDefault();e.stopPropagation();
   if(!drawer.hidden){setDrawer(false);memberBtn.focus();}
   else close();
  }
  if(e.target===input&&e.key==='Enter'&&!e.shiftKey){
   e.preventDefault();
   if(!busy&&!e.repeat)form.requestSubmit();
  }
 };

 // Public messages use the same identity on either side of a delivery receipt.
 // Authorship, time and issue are metadata, never a second visual message type.
 function paintMessages(prepend=false){
  const names=publicNames(),{people,ambiguous}=names,identities=new Map();
  const identityFor=m=>{
   if(!identities.has(m.id))identities.set(m.id,directory.identityFor(m));
   return identities.get(m.id);
  };
  const authors=messages.map(msg=>people.get(msg.seat));
  const rows=messages.map((msg,i)=>({
   id:'public:'+msg.id,from:'eyra',role:'conversation',live:false,at:msg.at,
   identity:identityFor(authors[i]),text:msg.content
  }));
  column.paint(rows,{prepend});
  for(let i=0;i<messages.length;i++){
   const entry=list.children[i],msg=messages[i],person=authors[i];
   const portrait=entry._growthFace??=entry.querySelector('.role-ring');
   directory.face(person,portrait,{chat:true});
   const self=ambiguous&&msg.seat===seat&&msg.voice==='owner';
   if(entry._growthMessage===msg&&entry._growthRevision===person.updated&&entry._growthSelf===self)continue;
   entry._growthSelf=self;
   entry._growthMessage=msg;entry._growthRevision=person.updated;
   directory.decorate(entry,person);
   entry.dataset.voice=msg.voice;
   entry.dataset.kind=msg.kind;
   const source=({announce:'公告',release:'官方更新'})[msg.kind]||
    ({owner:msg.seat===seat?'本人':'成员',eyra:'Eyra',agent:'受托 Agent'})[msg.voice];
   const meta=[source,new Date(msg.at).toLocaleString('zh-CN'),msg.issue?'议题 #'+msg.issue:''].filter(Boolean).join(' · ');
   const header=entry.querySelector('.chat-name');
   header.title=meta;
   const tagText=({announce:'公告',release:'官方更新'})[msg.kind]||(msg.voice==='eyra'?'Eyra':msg.voice==='agent'?'Agent':self?'我':'');
   let tag=header.querySelector('.gr-badge');
   if(tagText){
    if(!tag){tag=doc.createElement('small');tag.className='gr-badge';header.append(tag);}
    if(tag.textContent!==tagText)tag.textContent=tagText;
   }else tag?.remove();
   entry.setAttribute('aria-description',meta);
  }
  if(!drawer.hidden)paintMembers(names);
 }

 async function load(earlier=false){
  if(!visible())return;
  const stamp=epoch;
  if(reading){again=true;queuedHistory||=earlier;return;}
  reading=true;win.clearTimeout(timer);
  try{
   const data=await call({action:'room',...(earlier?{before:first}:{last})});
   if(!isActive()||stamp!==epoch)return;
   if(seat&&(data.seat!==seat||draftSession&&data.draftSession!==draftSession)){
    resetData();present('loading');void load();return;
   }
   const firstLoad=!seat;
   seat=data.seat;
   draftSession=data.draftSession||'';
   present('live');
   receiveDraft(data.draft);
   if(firstLoad){
    resumeLocalEdit(data.draft);
    void directory.refresh();
    syncComposerHeight();
    focusComposer(data.draft);
   }
   if(failures){failures=0;paintStatus();}
   if(!data.unchanged){
    if(firstLoad)intent.reset();
    const items=data.messages||[];
    if(!earlier&&last&&items[0]?.id>last+1){messages=[];first=last=0;speakers.clear();}
    // A message includes its current Eyra even when that author is outside
    // the loaded directory page. Share the latest portrait across their rows.
    let appearanceChanged=false;
    for(const {seat:id,name,updated,appearance,hasAvatar} of items){
     const previous=speakers.get(id);
     if(previous&&(updated||0)<=(previous.updated||0))continue;
     if(previous)appearanceChanged=true;
     speakers.set(id,{id,name:name||'Aieyra OS',updated,appearance,hasAvatar});
    }
    // An updated speaker can resize old rows on both sides of the reader.
    // Pin the paragraph before painting or hiding the history button.
    const anchor=appearanceChanged&&!intent.following?captureChatReading(scroll):null;
    const height=earlier&&!anchor?scroll.scrollHeight:0;
    if(earlier||!first){first=items[0]?.id||first;historyBtn.hidden=!data.more;}
    if(earlier)messages.unshift(...items);
    else{
     messages.push(...items.filter(msg=>msg.id>last));
     last=items.at(-1)?.id||last;
    }
    paintMessages(earlier);
    if(anchor)restoreChatReading(scroll,anchor);
    else if(earlier)scroll.scrollTop+=scroll.scrollHeight-height;
    else follow();
   }
  }catch(e){
   if(isActive()&&stamp===epoch){
    failures++;
    if(e.roomState){resetData();present(e.roomState);}
    else if(!seat)present('offline');
    else paintStatus();
   }
  }finally{
   if(stamp===epoch)reading=false;
   if(visible()&&stamp===epoch&&!['signedOut','disabled'].includes(page.dataset.roomState)){
    const history=queuedHistory;queuedHistory=false;
    timer=win.setTimeout(()=>void load(history),again?10:Math.min(45000,2000*2**failures));
    again=false;
   }
  }
 }

 input.oninput=()=>{
  cancelSelection();
  dirty=true;syncComposerHeight();syncControls();persist();
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!visible()||busy||elsewhere||conflict||!seat||!input.value.trim())return;
  const stamp=account;
  busy=true;syncControls();paintStatus('');
  try{
   await flushDraft();
   if(stamp!==account||dead||conflict)return;
   const result=await call({seat,action:'discuss',content:input.value.trim(),revision});
   if(stamp!==account||dead)return;
   revision=result.draft.revision;input.value='';dirty=false;intent.reset();
   if(isActive()){
    syncComposerHeight();
    void load();
   }
  }catch(e){if(stamp===account&&!dead)saveFailure(e);}
  finally{
   if(stamp===account){
    busy=false;syncControls();
    if(visible()&&drawer.hidden&&[input,send,doc.body].includes(doc.activeElement))input.focus({preventScroll:true});
   }
  }
 };

 function stop(){
  epoch++;win.clearTimeout(timer);timer=0;reading=false;again=queuedHistory=false;
  intent.reset(intent.following);
  column.visibility(false);
 }
 function resetData(){
  stop();account++;seat=0;last=0;first=0;failures=0;
  draftSession='';waitingDraft=null;waitingSelection=null;
  messages=[];speakers.clear();column.clear();historyBtn.hidden=true;
  revision=0;dirty=elsewhere=busy=false;saving=conflict=null;clearConflictNotice();
  input.value='';paintStatus('');syncControls();
  setDrawer(false);memberNodes.clear();roster.replaceChildren();directory.reset();
 }
 function close(){
  if(!opened)return;
  // A declined standalone close leaves the same editable room on screen.
  // Its visibility observer suspends it once it is actually hidden.
  if(embedded&&onBack&&doc.body.dataset.roomWindow==='growth'){onBack();return;}
  opened=false;waitingSelection=null;stop();setDrawer(false);
  if(embedded){
   if(navigation.is('growth-room-view')){
    if(onBack)onBack();
    else navigation.back();
   }
  }else{
   page.hidden=true;
  }
 }
 function open(){
  if(dead)return;
  opened=true;
  if(embedded){
   navigation.open('growth-room-view','Eyra 共创群',{viewKey:'public:eyra-growth'});
  }else{
   page.hidden=false;
  }
  present(seat?'live':'loading');
  if(seat){chatSurface.refresh();refreshMessages();syncComposerHeight();if(drawer.hidden)input.focus({preventScroll:true});}
  void load();
 }

 const onViewChange=()=>{
  if(!embedded)return;
  if(navigation.is('growth-room-view')){
   column.visibility(true);chatSurface.refresh();
   if(!opened){opened=true;present(seat?'live':'loading');void load();}
  }else if(opened){
   opened=false;waitingSelection=null;stop();setDrawer(false);
  }
 };
 const onVisible=()=>{
  if(!visible()){stop();return;}
  column.visibility(true);chatSurface.refresh();syncComposerHeight();void load();
 };
 const visibilityWatcher=new win.MutationObserver(onVisible);
 visibilityWatcher.observe(doc.body,{attributes:true,attributeFilter:['data-visible']});
 const onProfileChanged=()=>{void directory.refresh();if(visible()){chatSurface.refresh();refreshMessages();}};
 const offGrowth=api.onGrowthChanged?.(()=>{
  const wasOpen=isActive(),held=waitingDraft||(dirty?captureEditor():null);
  const saved=waitingSelection||(!dirty&&seat?{
   position:visible()&&doc.activeElement===input&&!input.readOnly?captureEditor():null
  }:null);
  resetData();
  waitingDraft=held;
  waitingSelection=saved;
  if(wasOpen&&!dead){present('loading');void load();}
 });

 if(embedded)doc.addEventListener('workspace-view-change',onViewChange);
 doc.addEventListener('focusin',cancelSelection);
 doc.addEventListener('visibilitychange',onVisible);
 doc.addEventListener('chat-profile-changed',onProfileChanged);

 return {
  open,
  close,
  directory,openPerson,
  trackDraftNotice(error,dismiss){
   if(error?.code!=='ROOM_DRAFT_CONFLICT'||typeof dismiss!=='function')return;
   if(dirty||conflict||waitingDraft)dismissConflict=dismiss;
   else dismiss();
  },
  async flushDraft(){
   // A conflict still owns unsaved text even after the IPC write has settled.
   await flushDraft();
   if(waitingDraft){
    const held=waitingDraft;
    const local=await call({action:'draft_session'});
    if(held===waitingDraft&&local.draftSession!==held.session){waitingDraft=null;clearConflictNotice();}
   }
   if(conflict||dirty||waitingDraft)throw Object.assign(Error('共创群草稿尚未保存，请返回共创群选择保留的内容。'),{code:'ROOM_DRAFT_CONFLICT'});
  },
  get isOpen(){return isActive();},
  destroy(){
   dead=true;opened=false;stop();resized.disconnect();visibilityWatcher.disconnect();column.close();chatSurface.close();directory.dispose();offGrowth?.();
   if(embedded)doc.removeEventListener('workspace-view-change',onViewChange);
   doc.removeEventListener('focusin',cancelSelection);
   doc.removeEventListener('visibilitychange',onVisible);
   doc.removeEventListener('chat-profile-changed',onProfileChanged);
   page.remove();
  }
 };
}
