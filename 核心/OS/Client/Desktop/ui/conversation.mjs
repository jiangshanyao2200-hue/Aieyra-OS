// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat
// Regions: api; call; submitted; activity; openingModel; followTail; atTail; follow; identity; error; welcome; greetingView; chatSurface; memberRoot; avatars; linkIdentity; previewRoot; previews; refreshWorkOverlay; chatLayer; chatStructure; presentation; chatMotion; referenceToken; draftReady; durableDraft; saveDraft; syncReferences; attachments; imageViewer; mediaViewer; previewAttachments; theme; layout; busy; TOOL_TITLES; paintTools; loadToolImage; paint; refreshSettings; poll; send; stopKeys; stopState; stopVisible; stopSettings; resize
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/conversation.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {setupAgentHistoryPage} from './agent-history-page.mjs';
import {setupChatLayer} from './layered-chat.mjs';
import {mountChatMaterial} from './chat-material.mjs';
import {chatFailureEntry,chatStatus} from './chat-status.mjs';
import {workPhase} from './work-selection.mjs';
import {toolHaloEffect,haloReceipt} from './model.mjs';
import {connectHalo} from '../../../Halo/runtime/desktop.mjs';
import {isAskReplyMessage} from './turn-scope.mjs';
import {setupWorkDocuments} from './current-work.mjs';
import {setupReportSurface} from './report-surface.mjs';
import {setupMediaViewer,canPreviewMedia} from '../../../Theme/runtime/media.mjs';
import {setupImageViewer} from './image-viewer.mjs';
import {setupChatColumn,linkMessagePresentation,linkMessageGeneration,linkMessageAuthor} from './chat-column.mjs';
import {setupWorkParticipants} from './work-participants.mjs';
import {memberAvatars} from './member-avatars.mjs';
import {setupToolWorkSurface,conversationWorkReaders,conversationOperations} from './work-surface.mjs';
import {setupAskUser} from './ask-user.mjs';
import {createChatLayoutMotion,createChatReadingIntent} from './chat-reading.mjs';
import {ConversationPresentation} from './work-transcript.mjs';
import {mountComposer,composerLayout} from './composer-surface.mjs';
import {setupComposerKeys,setupComposerHistory} from './composer-keyboard.mjs';
import {setupAttachments,setupAttachmentIntake,createAttachmentCards} from './attachments.mjs';
import {subscribeWindowTheme} from './window-theme.mjs';
import {bindChatSurface,bindChatBottomRoom,contactChatLayout} from './chat-layout.mjs';
import {setupChoicePopover} from './interaction.mjs';
import {setupScrollEdges} from './scroll-edges.mjs';
import {bindDoubleClickCopy,clipboardWriter} from './copy-gesture.mjs';
import {createDraftPersistence} from './draft-persistence.mjs';
import {reportSystemError} from './feedback.mjs';
import {contactIdentity,createEmptyChatIdentity,applyContactEffects} from '../../../../../中枢/UI/role-identity.mjs';
import {createChatToolStream} from '../../../../../中枢/UI/chat-tool-stream.mjs';
const api=window.aieyraExtension,$=id=>document.getElementById(id),check=r=>{if(r?.ok===false)throw Object.assign(Error(r.error),{rejected:r.delivery!=='unknown'});return r;};
connectHalo(api);
const call=p=>api.conversation(p).then(check);let descriptor,settings,profile={},snapshot=null,visible=true,closed=false,polling=false,timer,sending=false,composing=false,cursor=0,attempt=null,older=[],before=0;
const submitted=new Map();
const activity=new Map(),scroll=$('conversation-scroll'),root=$('conversation-messages');
root.classList.add('shared-chat-messages');scroll.classList.add('soft-scroll');const stopScrollEdges=setupScrollEdges(document);
let openingModel=false,switchingModel=false,loadingOlder=false,lastPollError='',contactAvatar='',avatarRev=0,reloadingSettings=false;
setupChoicePopover($('conversation-model'),$('conversation-models'));
const readingIntent=createChatReadingIntent();
let tailFrame=0;
const atTail=()=>scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<=12;
function follow(){
 if(!readingIntent.following)return;
 if(agentToolStream?.ceilingLocked){if(scroll.scrollTop!==0)scroll.scrollTop=0;return;}
 chatMotion?.follow();
 if(agentToolStream?.active)agentToolStream.checkCeilingLock();
}
// Reflow and native zoom also emit scroll. Only reading gestures can leave
// the tail; a layout event must never silently turn live following off.
scroll.addEventListener('scroll',()=>readingIntent.scrolled(atTail()),{passive:true});
const readGesture=event=>{
 if(readingIntent.input(event)&&!readingIntent.following)chatMotion.detach();
};
scroll.addEventListener('pointerdown',e=>{if(e.target===scroll)readGesture(e);},{passive:true});
for(const type of ['wheel','touchstart','keydown','aieyra:brief-reading']){
 scroll.addEventListener(type,readGesture,{passive:true});
}
const identity=()=>contactIdentity({...settings?.contact,name:settings?.contact?.name||settings?.agent?.title||descriptor?.title},contactAvatar,profile);
const error=text=>{if(text)reportSystemError(text);};
mountComposer();$('message').disabled=true;
const workReaders=conversationWorkReaders(call,()=>snapshot);
const emptyIdentity=createEmptyChatIdentity(document);
root.before(emptyIdentity.node);
const column=setupChatColumn(root,{attachmentCards:createAttachmentCards,workReaders,getProfile:()=>({...profile,roles:{...profile.roles,conversation:{name:identity().name,ring:identity().ring,avatar:contactAvatar}}})});
const stage=document.createElement('aside');stage.id='stage';scroll.before(stage);
const projection=setupToolWorkSurface(stage,{...workReaders,recent:true});
// AI-CHAIN: contacts.session -> ui.chat-stream | 联系人会话与工具流共享用户阅读意图 | contacts | contacts.session
const agentToolStream=createChatToolStream({scroller:scroll,anchorNode:()=>root.lastElementChild,mountAfter:root,doc:document,following:()=>readingIntent.following});
const documents=document.createElement('section');scroll.prepend(documents);
const reports=setupReportSurface({read:(action,p)=>call({action,id:descriptor.agent_id,document_id:p.id,operation:p.operation,expected_revision:p.expected_revision})});
const paintDocuments=setupWorkDocuments(documents,h=>reports.open(h));
const chatSurface=bindChatSurface(scroll,()=>profile);
const memberRoot=document.createElement('section');scroll.append(memberRoot);const participants=setupWorkParticipants(memberRoot,{getProfile:()=>profile});
const avatars=memberAvatars(m=>call({action:'member_avatar',member_id:m.id}),()=>paint());
const linkIdentity=m=>({role:m?.role||'conversation',name:m?.name||'成员',ring:m?.ring||'orbit',avatar:m?avatars.get(m):'',glyph:''});
const historyPage=setupAgentHistoryPage({
 read:(action,p)=>call({...p,action,call_id:p.id}),
 getProfile:()=>({...profile,eyraName:identity().name,eyraAvatar:identity().avatar,roles:{...profile.roles,matrix:identity(),conversation:identity(),assistant:identity()}})
});
const openHistory=()=>historyPage.open({id:descriptor?.agent_id||'',epoch:snapshot?.core_epoch||'',name:identity().name});
// A session opened from the list owns the page until navigation returns it.
const chatLayer=setupChatLayer({content:scroll,portraitRoot:scroll,onHistory:openHistory,nodes:[scroll,$('bottom-bar'),$('conversation-bar'),$('conversation-error')],collapsible:false});
const material=mountChatMaterial(document,document.querySelector('.chat-layer-veil'),q=>call({...q,action:'chat_material'}));
function refreshMaterial(){
 if(settings&&descriptor)material.paint({program:'conversation',owner:settings.contact?.id||descriptor.agent_id,
  layered:true,profile,identity:identity()});
}
bindChatBottomRoom(document);
let chatStructure='',lastUser='';
const presentation=new ConversationPresentation();
const chatMotion=createChatLayoutMotion(scroll,{returnToTail:()=>{readingIntent.reset();chatMotion.follow({snap:true});},live:()=>root.querySelector('.chat-entry[data-work=true]')||root.lastElementChild,following:()=>visible&&readingIntent.following});

let referenceToken='',referenceSequence=0,pollAgain=false;
let draftReady=false,decisions,focusEditor=true;
const durableDraft=createDraftPersistence(p=>call({action:'draft_save',...p}),{onError:e=>error('草稿未保存：'+e.message)});
let closingDraft=null;
function resumeDraft(id){
 if(closingDraft?.id!==id)return;
 document.body.inert=closingDraft.wasInert;closingDraft=null;
}
const stopDrafts=api.onDrafts(async event=>{
 if(event.type==='resume-drafts'){resumeDraft(event.id);return;}
 if(event.type!=='prepare-drafts'||closingDraft)return;
 const wasInert=document.body.inert;
 closingDraft={id:event.id,wasInert};document.body.inert=true;
 let ok=false;
 try{
  if(attachments.pending)throw Error('附件仍在准备，请稍后关闭。');
  await durableDraft.drain();ok=true;
 }catch(e){error(e.message);}
 if(closingDraft?.id!==event.id)return;
 try{check(await api.conversation({action:'draft_prepared',id:event.id,ok}));}
 catch{resumeDraft(event.id);return;}
 if(!ok)resumeDraft(event.id);
});
window.addEventListener('beforeunload',stopDrafts,{once:true});
function saveDraft(){
 if(!draftReady)return;
 const text=decisions?.normalDraft?.value??$('message').value,files=attachments.values();
 const draft={value:text,pastes:'',attachments:files,outbox:[...submitted.values()].filter(e=>e.delivery!=='accepted').map(e=>({
  session_id:descriptor.agent_id,request_id:e.id,text:e.text,attachments:e.attachments,delivery:'pending',
  preserve_draft:attempt?.legacy===e.id?undefined:attempt?.id!==e.id
 }))};
 durableDraft.schedule(draft);void durableDraft.flush().catch(e=>error('草稿未保存：'+e.message));syncReferences();
}
function syncReferences(receipts=[]){if(!referenceToken)return;void api.attachmentReferences({token:referenceToken,sequence:++referenceSequence,hashes:attachments.values().map(a=>a.sha256),receipts}).then(check).catch(()=>error('附件保留记录暂未同步，快照会继续保留。'));}
function settleEditor(id){
 // The first Enter is still a real line break until the shortcut undoes it.
 // Remember a receipt without erasing that line or re-issuing the request.
 const prior=attempt?.beforeBreak;
 if(prior&&(prior.id===id||prior.legacy===id)){prior.confirmed=true;return;}
 if(attempt?.legacy===id){attempt=null;return;}
 if(attempt?.id!==id)return;
 // A cancelled picker or a duplicate does not fire onChange. Wait for the
 // last batch to settle, then verify the same request and exact draft.
 if(attachments.pending||composing){attempt.confirmed=true;return;}
 const signature=attempt.signature;attempt=null;
 const normal=decisions.normalDraft;
 if(JSON.stringify([normal?.value??$('message').value,attachments.values()])!==signature)return;
 if(normal)Object.assign(normal,{value:'',pastes:'',selection:[0,0,'none'],scroll:0});
 else $('message').value='';
 attachments.clear();
}
let compactingConversation=false;
async function runConversationCompact(){
 if(compactingConversation||!snapshot?.agent||snapshot.read_only)return;
 compactingConversation=true;
 try{
  await call({action:'compact',generation:snapshot.agent.generation,request_id:crypto.randomUUID(),reason:'用户从输入框触发上下文压缩'});
  error('');
  await poll();
 }catch(e){error(e.message);}
 finally{compactingConversation=false;}
}
const attachments=setupAttachments($('composer-attachments'),$('add-attachment'),{choose:kind=>api.chooseAttachments({kind}),compact:runConversationCompact,stagePaths:p=>api.stageAttachmentPaths(p),stageBytes:p=>api.stageAttachmentBytes(p),stageFileBytes:p=>api.stageFileBytes(p),thumbnail:a=>api.imageLibrary({action:'attachment',attachment:a,size:128,thumbnail:true}).then(check),preview:(a,all)=>previewAttachments(a,all),onChange:()=>{attempt=null;saveDraft();layout();},onError:error,onSettled:receipt=>syncReferences([receipt]),
 onIdle:()=>{if(attempt?.confirmed)settleEditor(attempt.id);}
});
decisions=setupAskUser({humanReply:p=>call({...p,action:'human_reply'})},{check,onError:error,onReply:poll,away:()=>!visible,
 getEditor:()=>({value:$('message').value,pastes:'',selection:[$('message').selectionStart,$('message').selectionEnd,$('message').selectionDirection],scroll:$('message').scrollTop}),
 setEditor:value=>{const m=$('message');m.value=value.value;const selection=value.selection||[m.value.length,m.value.length,'none'];m.setSelectionRange(...selection);m.scrollTop=value.scroll||0;layout();},
 readText:()=>$('message').value,isComposing:()=>composing,onChange:()=>layout()});
const imageViewer=setupImageViewer({call:p=>api.imageLibrary(p).then(check),attachItems:async items=>{const result=await attachments.addResult(()=>({attachments:items}));if(result?.accepted){imageViewer.close();$('message').focus();}},onError:error});
const mediaViewer=setupMediaViewer({read:attachment=>api.attachmentMedia({attachment}),subscribeVisibility:api.onVisibility});
document.addEventListener('eyra-media',event=>void Promise.resolve(mediaViewer.show(event.detail.attachment)).catch(e=>error(e?.message||String(e))));
function previewAttachments(a,all){if(canPreviewMedia(a))return mediaViewer.show(a);const images=all.filter(x=>x.kind==='image');return imageViewer.show(images,Math.max(0,images.findIndex(x=>x.sha256===a.sha256)));}
document.addEventListener('eyra-attachment',e=>void Promise.resolve(previewAttachments(e.detail.attachment,e.detail.attachments||[e.detail.attachment])).catch(err=>error(err?.message||String(err))));
setupAttachmentIntake($('message'),{api,attachments,open:()=>{},onError:error,paste:{insert(text){const input=$('message');input.setRangeText(text,input.selectionStart,input.selectionEnd,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}}});
bindDoubleClickCopy(document,{copy:clipboardWriter(api)});
// R64：与首页同一套消息复制与“编辑后重新发送”。

document.addEventListener('aieyra:message-resend',event=>{event.detail.submit=()=>send({text:event.detail.text,request_id:event.detail.request_id});});
document.addEventListener('aieyra:chat-retry',event=>{const {id,generation,attempt}=event.detail;event.detail.submit=async()=>{if(id!==snapshot?.agent?.id)throw Error('会话已切换');await call({action:'retry_chat',id,generation,attempt});await poll();};});
const theme=subscribeWindowTheme(api,document.body,{chat:contactChatLayout,onProfile:value=>{profile=value;refreshMaterial();chatSurface.refresh();paint();}});
function layout(){composerLayout(document,{folded:false});document.body.style.setProperty('--conversation-composer-height',$('bottom-bar').offsetHeight+'px');}
function busy(){return ['queued','running','cancelling'].includes(snapshot?.agent?.state);}
function paint(){
 if(!snapshot||closed||!visible)return;
 document.body.dataset.form='chat';
 const unique=new Map([...older,...snapshot.messages].map(m=>[m.id,{...m,role:m.from==='user'?'user':m.from==='mother'?'matrix':'conversation',identity:m.from==='user'||m.from==='mother'?undefined:identity(),text:m.text||(m.state==='cancelled'?'已停止':m.error)||''}]));
 let reconciled=false;for(const [id,entry] of submitted)if(unique.get(id)?.from==='user'){submitted.delete(id);settleEditor(id);reconciled=true;}else unique.set(id,entry);
 if(reconciled)saveDraft();
 const messages=[...unique.values()];let entries=messages.filter(m=>m.from!=='core_link'&&!isAskReplyMessage(m));
 const link=snapshot.link,members=(link?.members||[]).map(m=>({...m,avatar:avatars.get(m)}));
 for(const msg of link?.messages||[]){const member=linkMessageAuthor(link,msg);entries.push({id:'link:'+link.scope+':'+msg.seq,from:'eyra',role:member?.role||'conversation',identity:linkIdentity(member),...linkMessagePresentation(msg),generation:linkMessageGeneration(msg,snapshot.agent.id),at:msg.at,talk:true});}
 if(entries.length>1){const timed=entries.map((e,i)=>({e,t:Date.parse(e.at)||0,i}));timed.sort((a,b)=>a.t-b.t||a.i-b.i);entries=timed.map(v=>v.e);}
 const generation=snapshot.agent.generation,raw=snapshot.live||{},live=raw.generation===generation&&(!raw.agent_id||raw.agent_id===snapshot.agent.id)?{...raw,text:raw.new_body?'':raw.text}:{};
 const problem=chatFailureEntry(snapshot.agent,snapshot.agent.id,identity());
 const isCompaction=a=>!!a&&(a.tool==='compact'||(a.tool==='memory'&&a.action==='compact')||String(a.id||'').startsWith('compaction:'));
 const currentActivity=[...activity.values()].filter(a=>a.generation===generation&&!isCompaction(a));
 stage.dataset.exposed=contactChatLayout(profile).position>50?'left':'right';
 const convOps=[...conversationOperations(snapshot,identity().name,currentActivity)];
 const inlineToolsActive=agentToolStream.update({scope:snapshot.core_epoch+':'+snapshot.agent.id+':'+generation,active:busy(),operations:convOps});
 projection.update({core_epoch:snapshot.core_epoch,scope_id:snapshot.agent.id,flow_key:generation,active:busy(),hidden:inlineToolsActive,operations:convOps});
 reports.paint({session_id:snapshot.agent.id,core_epoch:snapshot.core_epoch,documents:snapshot.documents||[]});
 paintDocuments(currentActivity.findLast(a=>a.tool==='update_plan'&&a.state==='completed'),reports.handles(),snapshot.core_epoch+':'+snapshot.agent.id,true);
 const activeTool=currentActivity.findLast(a=>a.state==='running');
 const currentIdentity=identity();
 applyContactEffects(scroll,currentIdentity.effects);
 const lead={...snapshot.agent,name:currentIdentity.name,role:currentIdentity.role,ring:currentIdentity.ring,avatar:contactAvatar,activity:{items:currentActivity}};
 const phase=workPhase({...lead,phase:live.phase||(live.text?'body':live.thought?'thinking':'waiting')});
 entries=presentation.project(entries,{scope:snapshot.core_epoch+':'+snapshot.agent.id,agentId:snapshot.agent.id,generation,active:busy(),waiting:snapshot.agent.state==='waiting_user',live,briefs:currentActivity,status:chatStatus({state:snapshot.agent.state,phase:live.phase,activities:currentActivity,active:busy()}),identity:currentIdentity,problem});
 const liveState=problem?'error':busy()?phase:'idle';
 emptyIdentity.update(!entries.length?currentIdentity:null,liveState,{toolEffect:activeTool?toolHaloEffect(activeTool):'generic',recent:haloReceipt(currentActivity.at(-1)),live:true});
 const structure=JSON.stringify(entries.map(e=>[e.id,!!e.work])),user=entries.findLast(e=>e.from==='user')?.id||'',beforeMotion=chatStructure&&structure!==chatStructure?chatMotion.capture():null;
 if(busy()&&phase==='body'&&live.text){const row=entries.at(-1);row.phase='body';row.effect='generic';}
 column.paint(entries,{motion:false});if(beforeMotion)chatMotion.commit(beforeMotion,{kind:user!==lastUser?'send':'brief'});chatStructure=structure;lastUser=user;
 decisions.update({core_epoch:snapshot.core_epoch,session_id:snapshot.agent.id,roles:[{...snapshot.agent,human_requests:snapshot.human_requests||[]}]});
 participants.paint([...members.filter(m=>m.id!==snapshot.agent.id).map(m=>({...m,identity:linkIdentity(m),phase:m.live?.phase,thought:m.live?.thought,text:m.live?.text,updated:Date.parse(m.updated)||0}))],{key:snapshot.agent.id});
 $('stop').hidden=!busy();$('send').disabled=sending||(!decisions.active&&busy())||snapshot.read_only===true;$('message').disabled=snapshot.read_only===true;$('message').placeholder=snapshot.read_only?'请回到原会话继续交流':'写下你的消息';$('add-attachment').disabled=snapshot.read_only===true;$('conversation-older').hidden=!(before?before>1:snapshot.has_older);
 layout();follow();
 // The same native document moves between the quick view and a window.
 // Restore focus after the draft and permissions arrive without replacing
 // its editor, selection or attachment state, or stealing a reader's focus.
 if(focusEditor&&draftReady&&visible){
  focusEditor=false;
  if(!$('message').disabled&&readingIntent.following&&[document.body,scroll].includes(document.activeElement))$('message').focus({preventScroll:true});
 }
}
let settingsEpoch=0;
async function refreshSettings(){
 const ticket=++settingsEpoch;
 const nextSettings=await call({action:'settings'});if(closed||ticket!==settingsEpoch)return;
 settings=nextSettings;
 refreshMaterial();
 const rev=settings.contact?.avatar_rev||0;
 if(rev!==avatarRev){
  if(!rev){contactAvatar='';avatarRev=0;}
  else{
   try{
    const res=await call({action:'contact_avatar'});
    if(closed||ticket!==settingsEpoch)return;
    contactAvatar=res.avatar||'';avatarRev=rev;
   }catch{
    if(closed||ticket!==settingsEpoch)return;
    contactAvatar='';
   }
  }
 }
 if(closed||ticket!==settingsEpoch)return;
 const selected=settings.models.find(m=>m.id===settings.agent.model_id);
 $('conversation-model').textContent=selected?.name||selected?.model||'模型';
 $('conversation-model').disabled=snapshot?.read_only===true;
 $('conversation-model').title='仅切换当前会话；下一次请求生效';
 $('conversation-models').replaceChildren(...settings.models.map(model=>{
  const b=document.createElement('button');b.type='button';b.role='option';b.textContent=model.name||model.model;b.tabIndex=-1;b.disabled=switchingModel;b.setAttribute('aria-selected',String(model.id===settings.agent.model_id));
  b.onclick=async()=>{
   if(switchingModel)return;switchingModel=true;
   for(const item of $('conversation-models').children)item.disabled=true;
   try{await call({action:'session_model',revision:settings.agent.revision,model_id:model.id});$('conversation-models').hidePopover();$('conversation-model').focus({preventScroll:true});error('');}
   catch(e){error(e.message);}
   finally{switchingModel=false;try{await refreshSettings();}catch(e){error(e.message);}for(const item of $('conversation-models').children)item.disabled=false;if($('conversation-models').matches(':popover-open'))$('conversation-models').querySelector('[aria-selected=true]')?.focus({preventScroll:true});}
  };return b;
 }));paint();
}
async function poll(){clearTimeout(timer);if(closed||!visible)return;if(polling){pollAgain=true;return;}polling=true;
 try{const next=await call({action:'snapshot',since:cursor});if(closed||!next?.agent)return;if(next.agent.generation<(snapshot?.agent?.generation||0)){pollAgain=true;return;}if(settings&&next.agent.revision!==settings.agent.revision&&!reloadingSettings){reloadingSettings=true;void refreshSettings().catch(()=>{}).finally(()=>reloadingSettings=false);}snapshot=next;const page=snapshot.activity;if(page){cursor=page.cursor??cursor;for(const item of page.items||[])if(item?.hidden)activity.delete(item.id);else if(item?.id)activity.set(item.id,item);}paint();lastPollError='';}
 catch(e){if(lastPollError!==e.message)error(e.message);lastPollError=e.message;}finally{polling=false;if(!closed&&visible){const delay=pollAgain?0:busy()?240:1600;pollAgain=false;timer=setTimeout(poll,delay);}}
}
async function send(options={}){
 const inline=typeof options.text==='string';
 if(!inline&&decisions.active)return Promise.resolve(decisions.submit()).catch(e=>error(e?.message||String(e)));
 if(sending||busy()||composing||attachments.pending||snapshot?.read_only){if(inline)throw Error('当前暂不能发送，编辑内容已保留。');return;}const text=inline?options.text:$('message').value,files=inline?[]:attachments.values();if(!text.trim()&&!files.length)return;
 // Only the current edit can retry its request. Typing or changing attachments
 // breaks ownership, even when the new text matches an older outbox entry.
 const signature=JSON.stringify([text,files]);
 if(!inline&&(!attempt?.id||attempt.signature!==signature)){
  const retry=attempt?.signature===signature&&attempt.legacy;
  attempt={signature,id:retry&&submitted.has(retry)?retry:crypto.randomUUID()};
 }
 const own=inline?{signature,id:options.request_id}:attempt;
 const prior=submitted.get(own.id);
 submitted.set(own.id,{id:own.id,from:'user',text,attachments:files,at:prior?.at||new Date().toISOString(),state:'queued',delivery:'pending'});saveDraft();
 sending=true;readingIntent.reset();error('');paint();let dispatched=false;
 try{await durableDraft.drain();dispatched=true;const accepted=await call({action:'send',request_id:own.id,message:text,attachments:files,generation:snapshot?.agent?.generation||0});if(submitted.has(own.id))submitted.get(own.id).delivery='accepted';if(snapshot)snapshot.agent={...snapshot.agent,...accepted};if(!inline)settleEditor(own.id);saveDraft();await poll();}
 catch(e){if((!dispatched&&!prior)||e.rejected)submitted.delete(own.id);else if(submitted.has(own.id))submitted.get(own.id).delivery=prior?.delivery||'unknown';saveDraft();error(e.message);if(inline&&((!dispatched&&!prior)||e.rejected))throw e;}finally{sending=false;paint();layout();}
}
$('send').onclick=send;$('stop').onclick=async()=>{try{await call({action:'cancel',generation:snapshot.agent.generation});await poll();}catch(e){error(e.message);}};
function composerInput(change){
 if(decisions.input())return;
 // IME preedit can be cancelled. Keep the request until the final value is known.
 if(composing){saveDraft();layout();return;}
 const previous=attempt;attempt=null;
 // A single Enter is a real edit. Only the shortcut's own undo can restore
 // the prior request, and only for this exact text and attachment set.
 if(change==='lineBreak'&&previous?.signature){
  attempt={beforeBreak:previous,session:descriptor.agent_id};
 }else if(change==='undoLineBreak'&&previous?.beforeBreak&&previous.session===descriptor.agent_id){
  const prior=previous.beforeBreak;
  if(prior.signature===JSON.stringify([$('message').value,attachments.values()])){
   attempt=prior;
   if(prior.confirmed){
    // A legacy draft gains ownership only on an explicit retry.
    if(prior.legacy)attempt={id:prior.legacy,signature:prior.signature,confirmed:true};
    settleEditor(attempt.id);
   }
  }
 }
 saveDraft();layout();
}
const stopKeys=setupComposerKeys($('message'),{send,onInput:composerInput,isComposing:()=>composing}),stopHistory=setupComposerHistory($('message'),{isComposing:()=>composing,entries:()=>(snapshot?.messages||[]).filter(m=>m.from==='user').map(m=>m.text)});
$('message').addEventListener('compositionstart',()=>composing=true);
$('message').addEventListener('compositionend',event=>{
 composing=false;
 if(attempt?.signature&&!decisions.active&&(event.data||attempt.signature!==JSON.stringify([$('message').value,attachments.values()]))){
  attempt=null;saveDraft();
 }else if(attempt?.confirmed)settleEditor(attempt.id);
 layout();
});
$('conversation-model').onclick=async()=>{if(openingModel||switchingModel)return;if($('conversation-models').matches(':popover-open')){$('conversation-models').hidePopover();return;}openingModel=true;$('conversation-model').setAttribute('aria-busy','true');try{await refreshSettings();if(visible&&!closed)$('conversation-models').showPopover();}catch(e){error(e.message);}finally{openingModel=false;$('conversation-model').removeAttribute('aria-busy');}};
document.addEventListener('keydown',e=>decisions.escape(e),true);
$('conversation-older').onclick=async()=>{if(loadingOlder||!snapshot)return;loadingOlder=true;$('conversation-older').disabled=true;readingIntent.reset(false);try{const value=await call({action:'snapshot',before:before||snapshot.before,since:cursor});if(closed)return;const height=scroll.scrollHeight;older=[...value.messages,...older];before=value.before;paint();scroll.scrollTop+=scroll.scrollHeight-height;}catch(e){error(e.message);}finally{loadingOlder=false;$('conversation-older').disabled=false;}};
document.addEventListener('click',event=>{const link=event.target.closest('a[href]');if(link){event.preventDefault();void api.openLink({url:link.href}).then(check).catch(e=>error(e.message));}});
const stopState=api.onState(value=>{descriptor=value;document.body.dataset.placement=value.placement;document.title=value.title+' · Aieyra';});
const stopVisible=api.onVisibility(value=>{
 visible=value.visible;document.body.dataset.visible=String(visible);
 if(!visible){
  focusEditor||=document.activeElement===$('message');
  historyPage.hide();readingIntent.reset(readingIntent.following);
  projection.suspend();chatMotion.suspend();clearTimeout(timer);
 }else chatMotion.resume();
 column.visibility(visible);
 if(visible){void poll();layout();}
});
const stopSettings=api.onSettingsChanged(event=>{if(event.method==='saveProfile')void refreshSettings().catch(e=>error(e.message));});
let resizeFrame=0;
const scheduleResize=()=>{
 if(closed||resizeFrame)return;
 resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;if(!closed){layout();follow();}});
};
const resize=new ResizeObserver(scheduleResize);resize.observe(document.body);resize.observe(scroll);resize.observe(root);
window.addEventListener('beforeunload',()=>{closed=true;readingIntent.reset();agentToolStream.close();projection.close();reports.close();clearTimeout(timer);cancelAnimationFrame(tailFrame);cancelAnimationFrame(resizeFrame);theme.close();stopState();stopVisible();stopSettings();stopKeys();stopHistory();stopScrollEdges();resize.disconnect();column.close();chatSurface.close();historyPage.close();material.close();chatLayer.close();participants.close();chatMotion.close();decisions.close();avatars.close();},{once:true});
try{
 descriptor=check(await api.describe());visible=descriptor.visible;if(!visible)chatMotion.suspend();document.body.dataset.placement=descriptor.placement;document.body.dataset.visible=String(visible);referenceToken=check(await api.attachmentState()).token;
 let saved;try{saved=await call({action:'draft_load'});durableDraft.initialize(saved);}catch(e){durableDraft.initialize(null,e.message);error('草稿无法读取：'+e.message);}
 if(saved){
  const draft=saved.draft;$('message').value=draft.value||'';attachments.restore(JSON.stringify(draft.attachments||[]));
  const signature=JSON.stringify([draft.value,draft.attachments||[]]);
  const matches=p=>p.session_id===descriptor.agent_id&&JSON.stringify([p.text,p.attachments||[]])===signature;
  const pending=draft.outbox?.find(p=>p.preserve_draft===false&&matches(p));
  if(pending)attempt={id:pending.request_id,signature};
  else{
   // A legacy record has no editor ownership. Permit an explicit retry until
   // the first edit, but never clear the text on a passive history receipt.
   const legacy=draft.outbox?.find(p=>p.preserve_draft===undefined&&matches(p));
   if(legacy)attempt={legacy:legacy.request_id,signature};
  }
  for(const entry of draft.outbox||[])if(entry.session_id===descriptor.agent_id)submitted.set(entry.request_id,{id:entry.request_id,from:'user',text:entry.text,attachments:entry.attachments||[],at:new Date().toISOString(),state:'queued',delivery:'unknown'});
 }
 draftReady=true;syncReferences();await theme.refresh();await refreshSettings();await poll();layout();
}catch(e){error(e.message);}
