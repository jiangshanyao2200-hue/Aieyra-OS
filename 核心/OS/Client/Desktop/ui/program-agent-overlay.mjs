// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: native-chat, projection
// Regions: setupProgramOverlay; setupProgramWorkOverlay
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/program-agent-overlay.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>


import {setupChatAttachmentViewer} from './chat-attachment-viewer.mjs';
import {createAgentDock} from './agent-dock.mjs';
import {createEmptyChatIdentity,applyContactEffects} from '../../../../../中枢/UI/role-identity.mjs';
import {createChatToolStream,programOperations} from '../../../../../中枢/UI/chat-tool-stream.mjs';
import {applyChatLayout,bindChatBottomRoom} from './chat-layout.mjs';
import {composerLayout} from './composer-surface.mjs';
import {setupAgentHistoryPage} from './agent-history-page.mjs';
import {setupChatLayer} from './layered-chat.mjs';
import {mountChatMaterial} from './chat-material.mjs';
import {setupChatColumn} from './chat-column.mjs';
import {createAttachmentCards} from './attachments.mjs';
import {setupWorkDocuments} from './current-work.mjs';
import {planData} from '../../../Tool/base/official/update_plan/presentation/model.mjs';
import {setupReportSurface} from './report-surface.mjs';
import {setupToolWorkSurface} from './work-surface.mjs';
import {setupProgramImageJobs} from './program-image-jobs.mjs';
import {bindCanvasMentions,canvasTranscript} from './canvas-mentions.mjs';
import {captureChatReading,restoreChatReading,serializeChatReading,createChatLayoutMotion,createChatReadingIntent} from './chat-reading.mjs';
import {applyAppearanceFrame,applyResourceTheme} from './appearance.mjs';
import {redactNoticeText,stripHtmlNotice} from './system-notices.mjs';

// The native portal outlives individual program sessions. Materialize the
// other draft only while reviewing it, never in a tooltip or message row.
export function setupDraftReview(doc,frame,action){
 const make=(tag,cls,text)=>{
  const node=doc.createElement(tag);node.className=cls;
  if(text!==undefined)node.textContent=text;
  if(tag==='button')node.type='button';
  return node;
 };
 const entry=make('button','quiet program-review-open','核对草稿');
 entry.hidden=true;entry.setAttribute('aria-haspopup','dialog');
 const input=doc.getElementById('message');
 let key='',dialog=null,submitting=null,blocked='';
 const scope=v=>v?.program&&v.program!=='home'&&v.configured&&v.expanded&&v.input&&v.ready&&!v.history_open&&!v.layer_closing&&!v.decision&&v.draftConflict?.id?
  JSON.stringify([v.program,v.task_id,v.core_epoch,v.project_id,v.edit_revision,v.draftConflict.id]):'';
 const busy=v=>!!(v.draftConflict?.busy||v.sendBusy||v.attachmentPending);
 function dismiss(){
  const old=dialog;dialog=null;
  if(old){if(old.open)old.close();old.remove();}
 }
 function paint(value){
  const next=scope(value);
  if(key!==next||busy(value))dismiss();
  key=next;entry.hidden=!key;entry.disabled=busy(value)||!!submitting;
  if(dialog&&blocked!==(value.draftConflict.blocked||''))dismiss();
 }
 function compare(title,draft){
  const panel=make('section','program-review-copy');
  panel.append(make('h3','',title),make('div','program-review-text',draft.text||'（无文字）'));
  for(const [name,items] of [['附件',draft.attachments],['引用',draft.references],['待发',draft.pending]]){
   if(items?.length)panel.append(make('div','program-review-items',name+' · '+items.join('、')));
  }
  return panel;
 }
 const valid=own=>!!own&&key===own&&scope(frame())===own&&!doc.hidden&&!doc.body.hidden&&!doc.body.inert&&!busy(frame())&&!submitting;
 entry.onclick=()=>{
  const own=key;
  if(dialog||!valid(own))return;
  const conflict=frame().draftConflict;
  const modal=dialog=make('dialog','program-draft-review');
  modal.setAttribute('aria-label','核对草稿');blocked=conflict.blocked||'';
  const header=make('header',''),copies=make('div','program-review-copies'),buttons=make('footer','program-review-actions');
  header.append(make('h2','','核对草稿'),make('p','','只保留所选草稿。待发消息以最新已存记录为准，不会在此发送。'));
  if(conflict.blocked)header.append(make('p','program-review-blocked',conflict.blocked));
  copies.tabIndex=0;copies.setAttribute('aria-label','两份草稿');
  copies.append(compare('本窗草稿',conflict.local),compare('已存草稿',conflict.saved));
  const cancel=make('button','quiet','取消');
  cancel.autofocus=true;cancel.onclick=()=>{if(dialog===modal)dismiss();};
  buttons.append(cancel);
  for(const [choice,label] of [['local','保留本窗草稿'],['saved','采用已存草稿']]){
   const pick=make('button','quiet',label);
   pick.disabled=!!conflict.blocked;
   pick.onclick=async()=>{
    if(dialog!==modal||!modal.open||!valid(own)||frame().draftConflict.blocked||pick.disabled)return;
    submitting=modal;entry.disabled=true;
    for(const button of buttons.children)button.disabled=true;
    let failed=false;
    try{
     const result=await action('draft_resolve',JSON.stringify({id:conflict.id,choice}));
     if(result?.ok===false)failed=true;
    }
    catch{failed=true;}
    finally{
     if(dialog===modal){
      if(failed){
       const notice=make('p','','草稿选择未确认，请取消后重新核对。');
       notice.setAttribute('role','alert');header.append(notice);cancel.disabled=false;cancel.focus();
      }else dismiss();
     }
     submitting=null;
     entry.disabled=busy(frame());
    }
   };
   buttons.append(pick);
  }
  modal.oncancel=e=>{e.preventDefault();if(dialog===modal&&submitting!==modal)dismiss();};
  modal.onclose=()=>{if(dialog===modal)dismiss();};
  modal.append(header,copies,buttons);doc.body.append(modal);modal.showModal();
 };
 const edit=()=>{if(key){dismiss();key='';entry.hidden=true;}};
 input.addEventListener('input',edit);
 input.addEventListener('compositionstart',edit);
 return {entry,paint,dismiss,close(){
  dismiss();key='';entry.remove();
  input.removeEventListener('input',edit);input.removeEventListener('compositionstart',edit);
 }};
}


// 程序侧栏复用 OS 消息与输入框；顶部提供始终可达的收起按钮。
// 消息列由 agent-dock 提供：先取最近 20 轮，向上滚动加载更早的，直到全部。
export function setupProgramOverlay({frame,action,read},doc=document){
 const edge=doc.createElement('button');
 edge.type='button';edge.className='program-panel-edge';edge.id='program-panel-edge';edge.setAttribute('aria-label','展开对话侧栏');edge.setAttribute('aria-controls','program-panel-content');edge.textContent='‹';edge.onclick=()=>action('toggle');doc.body.append(edge);
 const header=doc.createElement('header'),title=doc.createElement('span'),collapse=doc.createElement('button');
 const emptyIdentity=createEmptyChatIdentity(doc);
 header.className='program-panel-header';title.className='program-panel-title';collapse.type='button';collapse.id='program-panel-collapse';collapse.className='panel-collapse';collapse.setAttribute('aria-label','收起对话侧栏');collapse.setAttribute('aria-controls','program-panel-content');collapse.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';collapse.onclick=()=>action('close');header.append(title,collapse);doc.body.append(header);
 const recent=doc.createElement('section'),status=doc.createElement('div'),messages=doc.createElement('div');
 status.className='program-status';status.hidden=true;status.setAttribute('aria-live','polite');
 recent.id='program-panel-content';recent.setAttribute('role','complementary');recent.setAttribute('aria-label','程序对话');recent.className='program-recent';messages.className='program-messages';
 recent.append(emptyIdentity.node,status,messages);doc.body.append(recent);
 let chatMotion;
 const layer=setupChatLayer({doc,content:recent,portraitRoot:recent,onHistory:()=>action('history'),nodes:[header,recent,doc.getElementById('bottom-bar')],initialOpen:false,external:true,deferMotion:true,onMove:move=>action('move',JSON.stringify(move)),onChange:open=>action(open?'toggle':'close'),onBeforeOpen:()=>chatMotion?.follow({snap:true}),onSettled:token=>{if(!frame().expanded)void action('layer_settled',String(token));else chatMotion?.follow({snap:true});}});
 layer.enable(false);
 const material=mountChatMaterial(doc,doc.querySelector('.chat-layer-veil'),q=>read('chat_material',q));
 const profile=()=>{const f=frame(),p=f.profile||{};return {...p,eyraName:f.identity?.name,eyraAvatar:f.identity?.avatar,roles:{...p.roles,matrix:{...f.identity},conversation:{...f.identity}}};};
 // 历史里的发言人：母体的委派回复用母体身份，其余都是这个程序的 Agent。
 const identityOf=sender=>{const f=frame(),p=f.profile||{};return sender==='mother'?{role:'matrix',name:p.eyraName||'Eyra',avatar:p.eyraAvatar||'',ring:'pulse'}:{...f.identity,role:'conversation'};};
 const readChecked=async(name,p)=>{const r=await read(name,p);if(r?.ok===false)throw Error(r.error||'读取记录失败');return r;};
 const attachmentViewer=setupChatAttachmentViewer({read:(method,args)=>readChecked('attachment',{method,args}),onError:message=>showError(Error(message))});
 let dockState={},current={},statusKey='';
 // A native frame can arrive before the first history page. Only a resolved
 // empty reader owns a portrait. Reconcile in the same paint as the dock.
 function syncEmptyIdentity(refresh=false){
  const {program,expanded,layer_closing,configured,ready,identity,instrument}=current;
  const resolved=!configured||!ready||dockState.loaded||dockState.error;
  const show=program&&program!=='home'&&(expanded||layer_closing)&&resolved&&
   !current.messages?.length&&!messages.querySelector('.chat-entry');
  if(!show){if(!emptyIdentity.node.hidden)emptyIdentity.node.hidden=true;return;}
  if(refresh||emptyIdentity.node.hidden)emptyIdentity.update(identity,instrument?.data?.state,
   {toolEffect:instrument?.data?.effect,recent:instrument?.recent,live:true});
 }
 function paintStatus(){
  const s=dockState,text=current.program&&!current.configured?'尚未配置API与模型':s.error?'记录暂不可读':(!s.loaded&&s.busy?'正在读取记录…':s.loadingOlder?'正在读取更早的记录…':s.indexing?'正在整理记录…':''),key=JSON.stringify([text,!!s.error,!!s.more]);
  if(key===statusKey)return;statusKey=key;status.replaceChildren();status.hidden=!text;if(!text)return;
  const line=doc.createElement('span');line.textContent=text;status.append(line);
  if(s.error){const retry=doc.createElement('button');retry.type='button';retry.className='quiet';retry.textContent='重试';retry.onclick=()=>void(dockState.loaded&&dockState.more?dock.older():dock.refresh());status.append(retry);}
 }
 const workReaders={
  readReceipt:p=>readChecked('receipt',{...p,id:p.call_id,receipt_generation:p.generation}),
  readTerminal:p=>readChecked('terminal_read',{...p,receipt_generation:p.generation}),
  readProgram:p=>readChecked('program_projection',{...p,receipt_generation:p.generation}),
  readImage:p=>readChecked('image',p)
 };
 function presented(){
  const ready=current.program==='home'||dockState.loaded;
  const noAvatar=ready&&!messages.querySelector('.chat-entry.eyra:not(.brief) .role-ring');
  layer.presented({empty:!current.configured||!!dockState.error||noAvatar});
 }
 const historyPage=setupAgentHistoryPage({
  read:(name,p,target)=>{if(frame().task_id!==target.id)throw Error('会话已切换');return readChecked(name,p);},
  getProfile:()=>({...profile(),roles:{...profile().roles,matrix:frame().identity,conversation:frame().identity,assistant:frame().identity}}),
  onBack:()=>action('history','back')
 });
 const referenceText=value=>canvasTranscript(value,frame().project_id,ref=>action('reference_reveal',JSON.stringify(ref)));
 const dock=createAgentDock({referenceText,workReaders,root:messages,scroller:recent,read:readChecked,getProfile:profile,identityOf,
  layoutMotion:{
   // The portrait flight owns the first row until the layer has settled.
   capture:()=>doc.body.dataset.chatTransition==='idle'?chatMotion.capture():null,
   commit:(...args)=>chatMotion.commit(...args),follow:(...args)=>chatMotion.follow(...args),
   reset:()=>chatMotion.reset(),detach:()=>chatMotion.detach()
  },
  onState:s=>{dockState=s;paintStatus();syncEmptyIdentity();presented();}
 });
 const homeColumn=setupChatColumn(messages,{attachmentCards:createAttachmentCards,workReaders,getProfile:profile});
 const rail=doc.createElement('nav');rail.id='status-rail';rail.setAttribute('aria-label','会话操作');doc.body.append(rail);
 const documents=doc.createElement('section');recent.prepend(documents);
 const reports=setupReportSurface({read:readChecked}),paintDocuments=setupWorkDocuments(documents,h=>reports.open(h));
 const decisionButton=doc.createElement('button');decisionButton.type='button';decisionButton.className='ask-orb';decisionButton.textContent='?';decisionButton.setAttribute('aria-label','查看待回答的问题');decisionButton.hidden=true;decisionButton.onclick=()=>action('decision',JSON.stringify({action:'reveal'}));doc.getElementById('status-rail').append(decisionButton);
 const historyButton=doc.createElement('button');historyButton.type='button';historyButton.className='quiet program-history';historyButton.textContent='历史';historyButton.onclick=()=>action('history');doc.getElementById('status-rail').prepend(historyButton);
 let homeReading=null,homeSequence=0,homeScrollTarget=null,homeStructure='',homeUserKey='';
 const homeIntent=createChatReadingIntent();
 const canReadHome=()=>current.program==='home'&&current.expanded&&!recent.hidden&&recent.checkVisibility?.({checkVisibilityCSS:true})!==false;
 const jump=doc.createElement('button');
 jump.type='button';jump.id='home-return-bottom';jump.className='ui-icon-button';jump.textContent='↓';jump.hidden=true;
 function updateJump(){
  const parent=doc.querySelector('#composer .composer-plus');
  if(!parent)return;
  if(jump.parentNode!==parent)parent.append(jump);
  const away=canReadHome()?homeReading?.history?.following===false:current.program!=='home'&&!dock.state().following;
  jump.hidden=!current.expanded||recent.hidden||!away||recent.scrollHeight-recent.clientHeight-recent.scrollTop<=12;
 }
 jump.onclick=()=>{
  if(canReadHome()){homeIntent.reset();rememberHome(true);}else dock.resumeFollowing();
  jump.hidden=true;chatMotion.follow({snap:true});recent.focus({preventScroll:true});
 };
 jump.title='回到底部';jump.setAttribute('aria-label',jump.title);
 chatMotion=createChatLayoutMotion(recent,{onUnread:count=>{
  jump.toggleAttribute('data-unread',!!count);jump.title=count?'有 '+count+' 条新进展':'回到底部';
  jump.setAttribute('aria-label',jump.title);
 },live:()=>messages.querySelector('.chat-entry[data-work=true]')||messages.lastElementChild,following:()=>canReadHome()?homeReading?.history?.following!==false:current.program!=='home'&&!!current.expanded&&!doc.hidden&&dock.state().following,onSettled:()=>doc.dispatchEvent(new doc.defaultView.CustomEvent('workspace-chat-layout-settled'))});
 const bottomRoom=bindChatBottomRoom(doc);
 function sendReading(patch){
  if(!canReadHome()||!current.home_reading)return;
  homeReading={...homeReading,...patch,sequence:++homeSequence};
  // A read-position acknowledgement may arrive after this native view closes.
  // It carries no user operation to retry or surface as a chat failure.
  void Promise.resolve(action('reading',JSON.stringify(homeReading))).catch(()=>{});
 }
 function rememberHome(following=homeReading?.history?.following!==false){
  if(!canReadHome())return;
  const anchor=serializeChatReading(captureChatReading(recent))||homeReading?.history?.anchor||null;
  sendReading({history:{following,anchor}});
 }
 const homeInput=event=>{
  if(!canReadHome()||!homeIntent.input(event))return;
  homeScrollTarget=null;
  if(event.type==='aieyra:brief-reading'||event.type==='wheel'&&event.deltaY<0||event.type==='keydown'&&['PageUp','Home','ArrowUp'].includes(event.key))rememberHome(false);
 };
 const homeScroll=()=>{
  if(!canReadHome())return;
  if(homeScrollTarget!==null&&Math.abs(recent.scrollTop-homeScrollTarget)<1){homeScrollTarget=null;return;}
  if(homeIntent.scrolled(recent.scrollHeight-recent.scrollTop-recent.clientHeight<=12))rememberHome(homeIntent.following);
 };
 const workReading=event=>{if(current.program==='home'&&event.detail?.key===homeReading?.work?.key)sendReading({work:{key:event.detail.key,...event.detail.reading}});};
 for(const name of ['wheel','pointerdown','touchstart','keydown','aieyra:brief-reading'])recent.addEventListener(name,homeInput,{passive:true});
 recent.addEventListener('scroll',homeScroll,{passive:true});recent.addEventListener('scroll',updateJump,{passive:true});messages.addEventListener('aieyra:work-reading',workReading);
 function syncHomeReading(value){
  const incoming=value.home_reading;if(!incoming)return;
  if(!homeReading||incoming.key!==homeReading.key||incoming.revision!==homeReading.revision){homeIntent.reset(incoming.history?.following);homeScrollTarget=null;homeReading=incoming;homeSequence=incoming.sequence||0;}
  else if((incoming.sequence||0)>=homeSequence){homeReading=incoming;homeSequence=incoming.sequence||0;}
  // A new work generation replaces its own reader, even while a previous
  // reading acknowledgement is in flight. History keeps its independent anchor.
  else if(incoming.work?.key!==homeReading.work?.key)homeReading={...homeReading,work:incoming.work};
  homeIntent.following=homeReading.history?.following!==false;
 }
 const jobs=doc.createElement('section');jobs.className='program-image-jobs';jobs.setAttribute('aria-label','绘图任务');recent.append(jobs);
 const programToolAnchor=()=>{
  const liveEntries=[...messages.querySelectorAll('.chat-entry[data-work="true"]')];
  if(liveEntries.length)return liveEntries;
  const lastEyra=[...messages.querySelectorAll('.chat-entry.eyra')].at(-1);
  if(lastEyra)return lastEyra;
  return !emptyIdentity.node.hidden?emptyIdentity.node:null;
 };
 const programToolStream=createChatToolStream({scroller:recent,anchorNode:programToolAnchor,mountAfter:messages,doc,followOuter:false,following:()=>!!current.expanded&&!doc.hidden&&dock.state().following});
 programToolStream.node.id='program-tool-rows';
 const onBoardHintClick=e=>{if(closed||current.program!=='center'||!e?.detail)return;void action('board_hint',JSON.stringify(e.detail));};
 programToolStream.node.addEventListener('aieyra:board-hint',onBoardHintClick);
 messages.classList.add('shared-chat-messages');
 const referenceButton=doc.createElement('button'),referenceChips=doc.createElement('div'),referencePicker=doc.createElement('div'),composerContext=doc.createElement('div'),feedback=doc.createElement('div');
 const review=setupDraftReview(doc,frame,action);
 composerContext.className='program-composer-context';feedback.className='program-composer-error';feedback.id='program-composer-error';feedback.setAttribute('role','status');feedback.hidden=true;composerContext.hidden=true;
 referenceButton.type='button';referenceButton.id='program-reference';referenceButton.className='quiet';referenceButton.textContent='@';referenceButton.setAttribute('aria-label','引用画布对象');
 referenceChips.className='program-reference-chips';referencePicker.className='program-reference-picker';referencePicker.id='canvas-mention-list';referencePicker.hidden=true;
 referencePicker.setAttribute('role','listbox');referencePicker.setAttribute('aria-label','画布对象');
 const recovery=doc.createElement('details'),recoveryTitle=doc.createElement('summary'),retryList=doc.createElement('div');
 recovery.className='send-recovery';recovery.hidden=true;retryList.className='send-recovery-actions';recovery.append(recoveryTitle,retryList);
 doc.querySelector('.composer-actions').append(referenceButton);composerContext.append(feedback,review.entry,recovery,referenceChips,referencePicker);doc.getElementById('composer').prepend(composerContext);
 const showError=e=>void action('system_message',e.message||String(e));
 const imageJobs=setupProgramImageJobs({root:jobs,read:readChecked,onError:showError},doc);
 const same=(a,b)=>a.id===b.id&&a.sourceProjectId===b.sourceProjectId;
 const choose=(ref,selected)=>{const old=frame().context?.references||[],next=selected?[...old.filter(r=>!same(r,ref)),ref]:old.filter(r=>!same(r,ref));return action('canvas_references',JSON.stringify(next.length?{program:'workspace',references:next}:null));};
 let referencesKey='';
 function paintReferences(){
  const f=frame(),available=f.canvas_editing&&f.configured&&f.ready;
  referenceButton.hidden=!available;referenceChips.hidden=!available;
  if(!available){if(!referencePicker.hidden)mentions.hide();return;}
  const selected=f.context?.references||[],key=JSON.stringify(selected);if(key===referencesKey)return;referencesKey=key;referenceChips.replaceChildren();
  for(const ref of selected){const chip=doc.createElement('button');chip.type='button';chip.className='quiet';chip.textContent='@'+ref.title+' ×';chip.title='移除「'+ref.sourceProjectName+'」中的引用';chip.onclick=()=>choose(ref,false);referenceChips.append(chip);}
 }
 let recoveryKey='';
 function paintRecovery(value){
  const entries=value.recoverableSends||[],key=JSON.stringify([value.task_id,value.core_epoch,entries,!!value.sendBusy]);
  if(key===recoveryKey)return;recoveryKey=key;recovery.hidden=!entries.length;retryList.replaceChildren();
  if(!entries.length){recovery.open=false;return;}
  recoveryTitle.textContent=entries.length+' 条消息待确认';
  for(const entry of entries){
   if(entry.retryable===false){
    const label=doc.createElement('span');label.textContent='待核对 · '+entry.label;label.style.overflowWrap='anywhere';retryList.append(label);continue;
   }
   const button=doc.createElement('button');button.type='button';button.className='quiet';button.textContent='重试 · '+entry.label;button.disabled=!!value.sendBusy;
   button.onclick=()=>{if(frame().task_id===value.task_id&&frame().core_epoch===value.core_epoch)void action('resend',JSON.stringify({request_id:entry.id,retry:true}));};
   retryList.append(button);
  }
 }
 const syncContext=()=>{composerContext.hidden=feedback.hidden&&review.entry.hidden&&recovery.hidden&&!referenceChips.childElementCount&&referencePicker.hidden;};
 let layoutFrame=0;
 const layoutComposer=()=>{
  syncContext();
  if(layoutFrame){doc.defaultView.cancelAnimationFrame(layoutFrame);layoutFrame=0;}
  layoutFrame=doc.defaultView.requestAnimationFrame(()=>{
   layoutFrame=0;
   if(closed)return;
   const f=frame(),height=composerLayout(doc,{viewportHeight:f.viewportHeight,folded:true});
   if(f.input&&height>0)void action('layout',String(Math.ceil(height)));
  });
 };
 const mentions=bindCanvasMentions({input:doc.getElementById('message'),button:referenceButton,picker:referencePicker,frame,read:readChecked,select:choose,onLayout:layoutComposer,onError:showError});
 function paint(value,changed){
  current=value;
  if(value.history_open)historyPage.open({id:value.history_session,epoch:value.core_epoch,name:value.identity?.name||value.name||''});else historyPage.hide();
  imageJobs.paint(value);
  const program=!!value.program,open=program&&!!value.expanded,painting=open||program&&value.layer_closing;
  if(!open){dock.suspend();chatMotion.suspend();attachmentViewer.close();reports.minimize();}
  historyButton.hidden=value.program!=='home';doc.getElementById('status-rail').hidden=!painting;
  const planItem=(value.receipts||[]).findLast(item=>item.tool==='update_plan'&&item.state==='completed'&&planData(item).steps.length);
  reports.paint({session_id:value.task_id,core_epoch:value.core_epoch,documents:value.documents||[]});
  paintDocuments(value.plan||planItem,reports.handles(),value.core_epoch+':'+value.task_id,painting);
  decisionButton.hidden=!value.pending_decisions||!!value.decision;
  doc.body.dataset.programAgent=String(program);doc.body.dataset.programPage=value.program||'';doc.body.dataset.programConfigured=String(!!value.configured);doc.body.dataset.programSidebar=String(program&&value.sidebar);
  header.hidden=!painting;title.textContent=value.identity?.name||value.name||'对话';edge.hidden=true;edge.setAttribute('aria-expanded',String(!!value.expanded));recent.hidden=!painting;
  applyContactEffects(recent,value.identity?.effects);
  if(changed&&program&&value.configured&&value.program!=='home'&&(!open||!value.ready))dock.reset();
  syncEmptyIdentity(true);
  if(program)applyChatLayout(doc.body.style,value.profile?.chatLayout,value.layout?.scale,value.layout?.width);
  layer.enable(program&&!!value.layered);
  material.paint(value);
  if(program)layer.update({identity:value.identity,state:value.instrument?.data?.state,toolEffect:value.instrument?.data?.effect,recent:value.instrument?.recent||value.instrument?.data?.recent,label:value.label,active:!!value.active,rows:value.compact_rows||[],liveRows:value.compact_live||[],compactTools:value.compact_tools||[],compactTicker:value.compact_ticker,workScope:JSON.stringify([value.core_epoch,value.program,value.task_id,value.generation]),miniPosition:value.mini_position,previewHeight:value.preview_height,contentExtra:value.content_extra,contentRise:value.content_rise,surfaceScale:value.surfaceScale});
  layer.set(open,{token:value.layer_transition,animate:!changed,notify:false,reset:changed});
  doc.body.dataset.programExpanded=String(open);
  if(open)chatMotion.resume();
  review.paint(value);
  if(!program){dock.reset();return;}
  if(changed){attachmentViewer.close();mentions.hide();referencesKey='';}
  // The sending surface owns system notifications. Repainting a retained
 // draft (including after a page switch) must not report that error again.
 const failure=open&&value.composerError?redactNoticeText(stripHtmlNotice(value.composerError)).slice(0,320):'';
 if(feedback.textContent!==failure){
  feedback.textContent=failure;
  feedback.hidden=!failure;
 }
  paintReferences();paintRecovery(value);syncContext();
  if(!value.configured)dock.reset();
  else if(value.program==='home'){
   if(changed)dock.reset();
   syncHomeReading(value);
   homeColumn.visibility(open);
   if(open){
    const entries=(value.messages||[]).map(e=>e.work?{...e,work:{...e.work,reading:homeReading?.work?.key===e.work.key?homeReading.work:e.work.reading}}:e);
    const structure=JSON.stringify(entries.map(e=>[e.id,!!e.brief])),userKey=entries.findLast(e=>e.from==='user')?.id||'',kind=userKey!==homeUserKey?'send':'brief';
    if(changed)chatMotion.reset();
    const before=!changed&&homeStructure&&structure!==homeStructure?chatMotion.capture():null;
    homeColumn.paint(entries,{motion:false});
    if(before)chatMotion.commit(before,{kind});
    if(homeReading?.history?.following!==false)chatMotion.follow({snap:changed||!homeStructure,reserve:!!before&&kind==='send'});
    else restoreChatReading(recent,homeReading.history.anchor);
    homeStructure=structure;homeUserKey=userKey;
    homeScrollTarget=recent.scrollTop;
   }
  }else if(open&&value.ready){dock.open({scope_id:value.task_id,kind:'conversation',core_epoch:value.core_epoch});if(value.sent)dock.resumeFollowing();dock.live(value.messages||[]);}
  const scope=JSON.stringify([value.core_epoch,value.program,value.task_id,value.generation]);
  // Finished conversations return to the answer. Receipts stay in history.
  const previousRows=programToolStream.node.childElementCount;
  const delegates=value.partner_work?[value.partner_work]:[];
  if(open&&value.active)programToolStream.update({scope,active:true,operations:programOperations(value),delegates});
  else if(previousRows||!programToolStream.node.hidden)programToolStream.clear();
  if(!open||value.history_open||!dock.state().following)programToolStream.unlockCeiling();
  else if(value.active)programToolStream.checkCeilingLock();
  // Keep outer following only while the ceiling is free; once locked, the tool stream owns its own scroll so the active avatar stays visible.
  if(programToolStream.node.childElementCount>previousRows&&dock.state().following&&!programToolStream.ceilingLocked)chatMotion.follow();
  paintStatus();updateJump();
 }
 // 侧栏只在顶栏图标或边缘按钮的明确操作下展开，鼠标悬停消息不会打开它。
 const pendingEdits=new Set();let closed=false;
 const retry=event=>{if(closed||!frame().program)return;const {id,session_id,generation,attempt}=event.detail;event.detail.submit=()=>readChecked('retry_chat',{id,session_id,generation,attempt});};
 doc.addEventListener('aieyra:chat-retry',retry);
 const edit=e=>{if(closed||!frame().program)return;const scope=frame().task_id,epoch=frame().core_epoch,p=e.detail;e.detail.submit=async()=>{
  if(closed)throw Error('对话已关闭。');
  if(frame().task_id!==scope||frame().core_epoch!==epoch)throw Error('会话已切换，编辑内容已保留。');
  const sent=await action('resend',JSON.stringify({text:p.text,request_id:p.request_id}));if(closed)throw Error('对话已关闭。');if(sent?.ok===false)throw Error(sent.error||'消息未发送');
  // The bridge accepts dispatch first. Only the actual, durably queued user
  // row acknowledges this editor; a timeout retains the same retry identity.
  await new Promise((resolve,reject)=>{let settled=false;const observer=new MutationObserver(check),timer=setTimeout(()=>finish(Error('暂未确认接收，编辑内容已保留；重试会核对同一请求。')),8000);function finish(error){if(settled)return;settled=true;clearTimeout(timer);observer.disconnect();pendingEdits.delete(finish);error?reject(error):resolve();}function check(){if(frame().task_id!==scope||frame().core_epoch!==epoch){finish(Error('会话已切换，编辑内容已保留。'));return;}const row=messages.querySelector('.chat-entry.user[data-id="'+CSS.escape(p.request_id)+'"]');if(row&&!['pending','unknown','prepared'].includes(row.dataset.delivery))finish();}pendingEdits.add(finish);observer.observe(messages,{subtree:true,childList:true,attributes:true,attributeFilter:['data-id','data-delivery']});check();});
 };};doc.addEventListener('aieyra:message-resend',edit);
return {paint,presented,previewAttachment:(a,all)=>attachmentViewer.preview(a,all),thumbnail:a=>readChecked('attachment',{method:'imageLibrary',args:{action:'attachment',attachment:a,size:128,thumbnail:true}}),hidden(){review.dismiss();historyPage.hide();material.suspend();layer.suspend();dock.suspend();chatMotion.suspend();homeColumn.visibility(false);imageJobs.hidden();programToolStream.clear();attachmentViewer.close();mentions.hide();},close(){if(closed)return;closed=true;if(layoutFrame){doc.defaultView.cancelAnimationFrame(layoutFrame);layoutFrame=0;}bottomRoom?.close?.();review.close();historyPage.close();for(const finish of pendingEdits)finish(Error('对话已关闭。'));imageJobs.close();programToolStream.node.removeEventListener('aieyra:board-hint',onBoardHintClick);programToolStream.close();reports.close();rail.remove();for(const name of ['wheel','pointerdown','touchstart','keydown','aieyra:brief-reading'])recent.removeEventListener(name,homeInput);recent.removeEventListener('scroll',homeScroll);recent.removeEventListener('scroll',updateJump);jump.remove();messages.removeEventListener('aieyra:work-reading',workReading);material.close();layer.close();chatMotion.close();homeColumn.close();attachmentViewer.dispose();dock.close();decisionButton.remove();recent.remove();header.remove();historyButton.remove();edge.remove();mentions.close();referenceButton.remove();composerContext.remove();doc.removeEventListener('aieyra:chat-retry',retry);doc.removeEventListener('aieyra:message-resend',edit);}};
}

// Native programs keep their real page below the foreground chat. This
// separate read-only surface survives folding and shares the original readers.
export function setupProgramWorkOverlay(api,doc=document){
 const stage=doc.createElement('aside');stage.id='stage';doc.body.append(stage);
 doc.body.dataset.workOnly='true';
 let frame={},timer=0,closed=false;
 const read=async(action,p={})=>{const r=await api.read({...p,action,task_id:frame.task_id,core_epoch:frame.core_epoch,project_id:frame.project_id,generation:frame.generation,frame_revision:frame.frame_revision});if(r?.ok===false)throw Error(r.error||'读取记录失败');return r;};
 const surface=setupToolWorkSurface(stage,{doc,recent:true,onSettled:()=>{if(!closed&&frame.frame_revision)void api.painted(frame.frame_revision,{work_hidden:true});},
  readReceipt:p=>read('receipt',{id:p.call_id,receipt_generation:p.generation,input_offset:p.input_offset,output_offset:p.output_offset,receipt_version:p.receipt_version}),
  readTerminal:p=>read('terminal_read',{call_id:p.call_id,receipt_generation:p.generation,offset:p.offset}),
  readImage:p=>read('image',{image_id:p.image_id}),
  readProgram:p=>read('program_projection',{call_id:p.call_id,receipt_generation:p.generation})});
 const MAX_ACK_ATTEMPTS=30;
 const acknowledge=(revision,attempt=0)=>{clearTimeout(timer);timer=0;if(closed||frame.frame_revision!==revision)return;
  const win=doc.defaultView;
  const hasViewport=win.innerWidth>0&&win.innerHeight>0;
  const hasExpected=Number.isFinite(frame.surfaceWidth)&&Number.isFinite(frame.surfaceHeight);
  const mismatch=!hasViewport||(hasExpected&&(Math.abs(win.innerWidth-frame.surfaceWidth)>1.5||Math.abs(win.innerHeight-frame.surfaceHeight)>1.5));
  if(mismatch){
   if(attempt<MAX_ACK_ATTEMPTS){timer=setTimeout(()=>acknowledge(revision,attempt+1),16);return;}
   if(!hasViewport)return;
  }
  // This document shares the chat portal's readiness gate. Reveal only after
  // its real native viewport and retained work layout agree on this revision.
  stage.getBoundingClientRect();doc.body.dataset.frameRevision=String(revision);doc.body.dataset.frameReady='true';
  const workPending=frame.work?.active&&frame.work.operations?.length;
  void api.painted(revision,{work_hidden:stage.hidden&&!workPending});
 };
 const onResize=()=>{if(!closed&&frame.frame_revision&&doc.body.dataset.frameReady!=='true')acknowledge(frame.frame_revision);};
 doc.defaultView.addEventListener('resize',onResize);
 const showWork=()=>surface.update({...frame.work,core_epoch:frame.core_epoch,scope_id:frame.task_id,hidden:false});
 const stop=api.onFrame(value=>{frame=value;doc.body.hidden=false;doc.body.dataset.visible='true';doc.body.classList.toggle('reduce-motion',!!value.reduced);
  for(const [key,v]of Object.entries(value.theme||{}))doc.body.style.setProperty(key,v);
  if(value.appearanceTheme)applyAppearanceFrame(doc.body,value.appearanceTheme);else applyResourceTheme(doc,value.themeCss);
  if(value.appearance)doc.body.dataset.osAppearance=value.appearance;
  showWork();acknowledge(value.frame_revision);
 });
 const visibility=api.onVisibility(value=>{doc.body.hidden=!value.visible;doc.body.dataset.visible=String(!!value.visible);if(value.visible)showWork();else{clearTimeout(timer);timer=0;doc.body.dataset.frameReady='false';surface.suspend();}});
 doc.defaultView.addEventListener('beforeunload',()=>{closed=true;clearTimeout(timer);timer=0;doc.defaultView.removeEventListener('resize',onResize);stop();visibility();surface.close();},{once:true});
}
