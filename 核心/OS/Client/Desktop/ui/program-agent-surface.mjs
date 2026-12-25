// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: chat, program
// Regions: programForView; busy; tabs; check; setupProgramAgentSurface
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/program-agent-surface.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {surfaceCovered} from './usage-surface.mjs';

import {readViewportScale} from './chat-layout.mjs';
import {createSharedDraftPersistence} from './shared-draft.mjs';
import {validateAttachments} from './attachments.mjs';
import {ChatLayerState,chatLayerBounds,chatLayerMovePosition,chatLayerPreferences,compactWorkRows,compactLiveRows,chatBriefPreviewHeight,chatCompactTextMetrics,chatCompactToolLineMetrics,chatCompactPlacement,chatMiniPosition} from './layered-chat.mjs';
import {programOperations} from '../../../../../中枢/UI/chat-tool-stream.mjs';
import {toolHaloEffect,haloReceipt} from './model.mjs';
import {workPhase} from './work-selection.mjs';
import {chatStatus,chatFailureEntry} from './chat-status.mjs';
import {createDecisionSession} from './ask-user.mjs';
import {loadPartner,surfaceContact,stampRuns,isWorking,partnerFrame,partnerRouteNotice,dispatchPartners,validateStop} from './partner-chat.mjs';
import {ConversationPresentation} from './work-transcript.mjs';
import {linkMessagePresentation,linkMessageGeneration,linkMessageAuthor} from './chat-column.mjs';
import {memberAvatars} from './member-avatars.mjs';
import {paintProgramStatus} from './program-icons.mjs';
import {contactIdentity} from '../../../../../中枢/UI/role-identity.mjs';

// Page IDs are presentation routes. The original immutable session keys are
// executor + workspace. Re-keying them would abandon Mira's existing rooms.
export function programForView(view){
 if(view==='code-module-view')return 'workspace';
 if(view==='workspace-module-view')return 'iris';
 if(view==='browser-view')return 'browser';
 if(view==='hub-view')return 'center';
 if(view==='settings-view')return 'settings';
 if(view==='link-view'||view==='control-view')return 'link';
 return /-module-view$/.test(view||'')?view.replace(/-module-view$/,''):'';
}
// Fast FNV-1a 32-bit digest for content/document revisions without full history serialization.
export function surfaceTextDigest(text){
 if(!text)return 0;
 let h=0x811c9dc5;
 for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193);}
 return h>>>0;
}
export function surfaceMessagesDigest(messages){
 if(!Array.isArray(messages)||!messages.length)return '';
 let h=0x811c9dc5;
 const mix=v=>{
  const s=String(v??'');
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}
  h^=31;h=Math.imul(h,0x01000193);
 };
 for(const m of messages){
  mix(m?.id);mix(m?.role);mix(m?.member||m?.agent);mix(m?.generation);
  mix(m?.body_id);mix(m?.revision);mix(m?.streaming?1:0);mix(m?.work?.status);
  mix(m?.text?.length||0);mix(surfaceTextDigest(m?.text||''));
  mix(m?.report?.id||m?.document_id);mix(m?.report?.delivery_scope);mix(m?.report?.delivery_key);mix(m?.report?.delivery_version);mix(m?.report?.revision);
 }
 return messages.length+':'+(h>>>0).toString(16);
}
export function surfaceDocumentsDigest(documents){
 if(!Array.isArray(documents)||!documents.length)return '';
 let h=0x811c9dc5;
 const mix=v=>{
  const s=String(v??'');
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}
  h^=31;h=Math.imul(h,0x01000193);
 };
 for(const d of documents){
  mix(d?.id);mix(d?.revision);mix(d?.delivery_scope);mix(d?.delivery_key);mix(d?.delivery_version);
  mix(d?.updated||d?.updated_at);mix(d?.title);mix(d?.kind);mix(d?.bytes||d?.size);
  mix(d?.read?1:0);mix(d?.dismissed?1:0);mix(d?.pinned?1:0);mix(d?.format);
 }
 return documents.length+':'+(h>>>0).toString(16);
}
const busy=s=>['queued','running','cancelling'].includes(s);
const tabs={browser:'browser-bubble',settings:'api-bubble',contacts:'dock-contacts',link:'dock-link',servers:'dock-servers',center:'dock-hub',coding:'dock-coding',workspace:'dock-code',iris:'dock-workspace',operations:'dock-operations',together:'dock-together'};
const check=r=>{if(r?.ok===false)throw Object.assign(Error(r.error||'操作未完成'),{send_rejection:r.send_rejection===true});return r;};

// This is a projection and composer per durable program session. Core owns all
// execution; changing the visible program only stops its snapshot reader.
// Chain program -> chat/projection: mount the fixed program_session through
// shared chat/appearance/decision components. OS sessions are separate owners;
// displaying or detaching this surface must not rebind their history/tasks.
// Closing presentation releases subscriptions/readers, not persistent Agent data.
export function setupProgramAgentSurface(api,{navigation,profile=()=>({}),epoch=()=>'',sessionFocus=null,canvasEditing=false,programs=[],onError=()=>{}},doc=document){
 const sessions=new Map(),contacts=new Map(),panels=new Map(),unboundLayerChoices=new Map();let store=null,stopStore=null,selected=null,revision=0,closed=false,paused=false,timer=0,loadingRevision=-1,pending=false,signature='',expanded=false,hover=false,inputHeight=72,editRevision=0,menu=false,lastError='';
 let layer=new ChatLayerState(false),layerScope='',preferenceVersion=0,dragOrigin=null,foldGeometry=null;const preferences=chatLayerPreferences(api.chatLayerPreference);
 let settingsBounds='',historyOpen=false,portrait=null,paintedAvatar='',avatarRevision=0;
 const directPrograms=new Set(programs);
 function settingsClearance(visible,bounds){
  if(!['settings','center','workspace'].includes(selected?.program))return;
  const detail={visible,bounds,program:selected.program},next=JSON.stringify(detail);
  if(settingsBounds!==next){settingsBounds=next;doc.dispatchEvent(new CustomEvent(selected.program==='workspace'?'code-overlay-bounds':selected.program==='center'?'hub-overlay-bounds':'workspace-overlay-bounds',{detail}));}
 }
 const call=async p=>{
  const value=await api.conversation(p);
  if(p.action==='send'&&value?.ok===false)throw Object.assign(Error(value.error||'消息未发送'),{send_rejection:value.delivery!=='unknown'});
  if(p.action==='draft_shared_save'&&value?.conflict)return value;
  const result=check(value);
  if(p.action==='program'||p.action==='program_open'){
   // Core maps some pages to an existing specialist (contacts and servers).
   // Verify the binding before reading a draft, history, or a sidebar target.
   const contact=result?.contact,owner=contacts.get(p.program)?.program;
   const alias=Array.isArray(contact?.program_pages)&&contact.program_pages.includes(p.program);
   if(!contact?.program||(owner?contact.program!==owner:contact.program!==p.program&&!alias))
    throw Error('程序守卫与当前页面不匹配，请稍后重试。');
   // Project and Home scopes have their own sessions, separate from the contact's default.
   const root=contact.program_session?.id;
   if(!p.project_id&&!p.home_session&&root&&result.session&&result.session.id!==root)
    throw Error('程序会话与当前联系人不匹配，请稍后重试。');
  }
  return result;
 };
 const avatars=memberAvatars(m=>call({action:'member_avatar',id:m.actor,member_id:m.id}),()=>{signature='';paint();});
 // Resolve the guard's own image
 // from Core on demand and cache it by the saved contact avatar revision.
 const guardAvatars=memberAvatars(async contact=>{
  const value=await call({action:'contact_avatar',id:contact.id});
  if(value.avatar_rev!==contact.avatar_rev)throw Error('头像已更新');
  return value;
 },()=>paint());
 const current=()=>programForView(navigation.current);
 const ownsPage=()=>!!tabs[current()]||contacts.has(current());
 let contactsFocus=sessionFocus;
 const conversationPage=()=>current()==='contacts'&&['group','growth'].includes(contactsFocus?.kind);
 const active=()=>!conversationPage()&&selected?.program===current()&&contacts.has(current());
 const publish=()=>doc.dispatchEvent(new CustomEvent('aieyra:program-agent',{detail:active()?{program:selected.program,project_id:selected.room?.project_id,contact:selected.contact,session:selected.session,snapshot:selected.snapshot,configured:selected.configured}:null}));
 function record(id){
  if(sessions.has(id))return sessions.get(id);
  const r={id,error:'',draft:'',attachments:[],context:null,outbox:[],confirmed:new Set(),owner:'',sending:'',ready:false,refToken:'',refSequence:0,presentation:new ConversationPresentation()};
  r.decisions=createDecisionSession({humanReply:p=>call({...p,action:'human_reply',id}),askReply:()=>Promise.reject(Error('程序会话不接受首页问题'))},{check,onError,onReply:refresh,
   getEditor:()=>r.editor||{value:r.draft,pastes:'',selection:[r.draft.length,r.draft.length,'none']},
   setEditor:(value,active)=>{r.editor=active?value:null;editRevision++;},readText:()=>r.editor?.value||'',
   available:()=>!closed&&!paused&&selected?.session?.id===id&&active(),hasInput:()=>!!r.draft,
   // Do not auto-expand Sera / program chat on passive polling; only explicit user clicks open the chat layer.
   openChat:()=>{},openInput:()=>{},
   onFrame:value=>{r.decision=value;},focusInput:()=>{},focusLater:()=>{}});
  r.persistence=createSharedDraftPersistence(p=>call({action:'draft_shared_save',id,...p}),{
   onReview:()=>{if(!closed&&!paused&&selected?.session?.id===id)paint();},
   onError:e=>{if(!e.conflict)onError(e.message);}
  });sessions.set(id,r);return r;
 }
 function matchesEditor(r,entry){
  return r.draft===entry.text&&JSON.stringify(r.attachments)===JSON.stringify(entry.attachments||[])&&JSON.stringify(canvasEditing?r.context:null)===JSON.stringify(entry.context||null);
 }
 function loadDraft(r,draft={}){
  r.draft=draft.value||'';r.attachments=validateAttachments(draft.attachments||[]);r.context=draft.context||null;r.outbox=draft.outbox||[];
  // Older records carry no proof that their acknowledgement still owns this draft.
  r.owner=r.outbox.find(e=>e.session_id===r.id&&e.preserve_draft===false&&matchesEditor(r,e))?.request_id||'';
 }
 function save(r){
  if(!r.ready)return;
  const outbox=r.outbox.map(e=>e.session_id===r.id?{...e,preserve_draft:e.request_id!==r.owner}:e);
  r.persistence.schedule({value:r.draft,pastes:'',attachments:r.attachments,context:r.context,outbox});
 }
 function acknowledge(r,entry){
  if(!r.outbox.includes(entry))return;
  r.confirmed.add(entry.request_id);
  r.outbox=r.outbox.filter(e=>e!==entry);
  if(r.owner===entry.request_id){if(matchesEditor(r,entry)){r.draft='';r.attachments=[];if(canvasEditing)r.context=null;if(selected?.session?.id===r.id)editRevision++;}r.owner='';}
  if(r.errorRequest===entry.request_id){r.error='';r.errorRequest='';}
 }
 // Keep the receipt until its removal has also reached the shared draft.
 // Otherwise a late read during conflict resolution can revive a delivered send.
 async function saveConfirmed(r){
  const ids=[...r.confirmed];
  save(r);await r.persistence.flush();
  for(const id of ids)r.confirmed.delete(id);
 }
 function selectedEntry(r,id){return r.outbox.find(e=>e.session_id===r.id&&e.request_id===id);}
 async function initialize(r){
  if(r.ready)return;if(r.initializing)return r.initializing;
  r.initializing=(async()=>{const value=await call({action:'draft_shared_load',id:r.id});loadDraft(r,value.draft);r.persistence.initialize(value);r.ready=true;
   const refs=check(await api.conversationAttachment({id:r.id,method:'attachmentState'}));r.refToken=refs.token;await references(r);
  })().finally(()=>{r.initializing=null;});return r.initializing;
 }
 async function references(r,receipts=[]){if(r.refToken)check(await api.conversationAttachment({id:r.id,method:'attachmentReferences',args:{token:r.refToken,sequence:++r.refSequence,hashes:r.attachments.map(a=>a.sha256),receipts}}));}
 // Transparent pixels of a native chat window still consume hits until the
 // host has committed its compact bounds. Match the actual compact frame,
 // not a timer or the end of a DOM animation.
 let deferredReveal=null;
 function emitBoardHint(detail){
  if(!detail||typeof detail!=='object')return;
  doc.dispatchEvent(new CustomEvent('hub:board-hint',{detail}));
  if(api.hub)void api.hub({action:'board_hint',hint:detail}).catch(()=>{});
 }
 function revealCanvas(detail){
  historyOpen=false;expanded=false;hover=false;
  deferredReveal={kind:'canvas',program:'workspace',detail,revision,task:selected.session?.id,transition:layer.transition+Number(layer.open)};
  paint();
  if(!layer.full)completeReveal();
 }
 function revealBoardHint(detail){
  if(!detail||typeof detail!=='object')return;
  if(innerWidth<960&&expanded){
   historyOpen=false;expanded=false;hover=false;
   deferredReveal={kind:'board_hint',program:'center',detail,revision,task:selected?.session?.id||selected?.contact?.id,transition:layer.transition+Number(layer.open)};
   paint();
   if(!layer.full)completeReveal();
   return;
  }
  emitBoardHint(detail);
 }
 function completeReveal(){
  const pending=deferredReveal;deferredReveal=null;
  if(!pending||closed||paused||!active()||doc.hidden||layer.full||expanded||pending.revision!==revision||
   pending.transition!==layer.transition)return;
  if(pending.kind==='board_hint'){
   if(selected?.program==='center'&&pending.task===(selected?.session?.id||selected?.contact?.id))emitBoardHint(pending.detail);
   return;
  }
  if(pending.task!==selected?.session?.id||pending.detail.projectId!==canvasId())return;
  doc.dispatchEvent(new CustomEvent('workspace:locate-reference',{detail:pending.detail}));
 }
 const stopReveal=api.onFoldedReady?.(frame=>{
  const p=deferredReveal;
  if(!p)return;
  if(frame.reason==='unavailable'){completeReveal();return;}
  if(frame.ready&&frame.mode==='compact'&&frame.program===p.program&&frame.task_id===p.task&&
    frame.layer_transition===p.transition)completeReveal();
 });
 const canvasId=()=>navigation.projectId||doc.getElementById('code-module-view')?.dataset.projectId;
 // AI-NODE: executor.entry | Code 的 Aria 项目会话 | primaryBinding | eyra.executor, workspace.guard
 // AI-CHAIN: code.entry -> executor.entry | 编程项目绑定原执行者会话 | eyra, workspace | eyra.executor, workspace.guard
 const primaryBinding=program=>program==='workspace'?{action:'program_open',program,project_id:canvasId()}:{action:'program_open',program};
 const pairInfo=()=>{
  const s=selected?.session,name=selected?.contact.name;
  if(selected?.room?.project_id&&selected.room.project_id!==canvasId())return null;
  const pair=partnerFrame(s,name,selected?.partner);
  // Workspace may have a running primary before a peer session exists.
  // Keep the same generation-checked stop path for both controls.
  if(pair||selected?.program!=='workspace'||!selected.room?.project_id||!s?.id||!isWorking(s)||!Number.isSafeInteger(s.generation))return pair;
  return {primary:{id:s.id,name,generation:s.generation,active:true},secondary:null,route:'auto'};
 };
 function switchProject(){
  if(current()!=='workspace')return;
   const open=expanded;
   navigate();expanded=open;paint();
 }
 doc.addEventListener('code-project-change',switchProject);
 async function refresh(){
  clearTimeout(timer);timer=0;if(closed||paused||!active()||doc.hidden)return;
  // A slow read can outlive its project. Only serialize refreshes within the same navigation.
  if(loadingRevision===revision){pending=true;return;}
  loadingRevision=revision;pending=false;
  const own=revision,program=selected.program;
  try{
   if(program==='workspace'&&!canvasId())return;
   const scoped=primaryBinding(program),room=scoped.project_id?{project_id:scoped.project_id}:program==='center'?{program_pair:'center'}:null;
   const binding=await call(scoped);if(closed||paused||own!==revision)return;
   if(room?.project_id){
    const peer=await loadPartner(call,'executor',room,selected.partner,profile(),c=>store?.avatar(c.id)||guardAvatars.get(c),false);
    if(closed||paused||own!==revision||canvasId()!==room.project_id)return;
    if(binding.contact?.program!=='workspace'||(peer&&peer.agent.id===binding.session?.id))throw Error('项目成员与会话不匹配');
    selected.partner=peer;selected.room=room;
   }else if(room?.program_pair==='center'){
    const peer=await loadPartner(call,'center_lab',{},selected.partner,profile(),c=>store?.avatar(c.id)||guardAvatars.get(c)).catch(()=>null);
    if(closed||paused||own!==revision)return;
    selected.partner=peer&&peer.agent.id!==binding.session?.id?peer:null;
    selected.room=selected.partner?room:null;
   }
   selected={...selected,...binding,program};
   if(!room?.project_id&&directPrograms.has(program))rememberProgram(binding,program);
   if(binding.configured&&binding.session){
    const r=record(binding.session.id);r.scope=room;r.partner=selected.partner;await initialize(r);if(closed||paused||own!==revision)return;
    if(!r.sending&&!r.persistence.busy){const draft=await call({action:'draft_shared_load',id:r.id});if(closed||paused||own!==revision)return;if(!r.sending&&r.persistence.accept(draft)){loadDraft(r,draft.draft);editRevision++;}}
    const incoming=await call({action:'snapshot',id:r.id});if(closed||paused||own!==revision)return;
    if(incoming?.agent?.id!==r.id)throw Error('程序会话与当前请求不匹配，请稍后重试。');
    // As with the partner, an older turn from this Core cannot supersede a newer one.
    const snap=r.snapshot&&r.snapshot.core_epoch===incoming.core_epoch&&r.snapshot.agent.generation>incoming.agent.generation?r.snapshot:incoming;
    if(r.outbox.length){
     const ids=new Set((snap.messages||[]).filter(m=>m.from==='user').flatMap(m=>[m.request_id,m.id]));
     const peerIds=new Set((r.partner?.snap.messages||[]).filter(m=>m.from==='user').map(m=>m.id));
     const confirmed=r.outbox.filter(e=>e.session_id===r.id&&(e.partner?.route==='single'||ids.has(e.request_id))&&(!e.partner?.peer||e.partner.peer===r.partner?.agent.id&&peerIds.has(e.request_id)));
     if(confirmed.length){for(const entry of confirmed)acknowledge(r,entry);await saveConfirmed(r);await references(r);if(closed||paused||own!==revision)return;}
    }
    r.snapshot=snap;selected.snapshot=snap;selected.session=snap.agent;
    r.decisions.update({core_epoch:snap.core_epoch,session_id:r.id,roles:[{...snap.agent,human_requests:snap.human_requests||[]}]});
   }else selected.snapshot=null;
   selected.error='';lastError='';publish();paint();
  }catch(e){if(!closed&&own===revision){selected.error=e.message;if(lastError!==e.message){lastError=e.message;onError(e.message);}paint();}}
  finally{if(loadingRevision===own){loadingRevision=-1;if(!closed&&!paused&&active()&&own===revision){timer=setTimeout(refresh,pending?0:busy(selected.session?.state)||isWorking(selected.partner?.agent)?300:2000);pending=false;}}}
 }
 function rememberProgram(binding,page){
  const contact={...binding.contact,program_session:binding.session};
  contacts.set(contact.program,contact);
  contacts.set(page,contact);
  paintProgramStatus(doc.getElementById(tabs[page]),contact,binding.session);
 }
 async function loadProgram(program,own){
  try{
   const binding=await call({action:'program',program});
   if(closed||paused||own!==revision)return;
   rememberProgram(binding,program);
   navigate();
  }catch(error){if(!closed&&!paused&&own===revision)onError(error.message);}
 }
 function navigate(){
  settingsBounds='';historyOpen=false;
  if(selected)panels.set(selected.program,layer);
  revision++;clearTimeout(timer);signature='';expanded=hover=menu=false;editRevision=0;lastError='';dragOrigin=null;
  doc.body.dataset.programPage='';
  const program=current(),contact=surfaceContact(program,contacts);
  // Always start folded when navigating into a program page so the program agent (e.g. Sera in Settings) never pops open unprompted.
  layer=new ChatLayerState(false);expanded=false;selected=contact?{program,contact,configured:!!contact.model_id,session:program==='workspace'?null:contact.program_session}:null;
  // The shared conversation projection has its own epoch, distinct from Home.
  // Reuse its last projection while returning, before the next read completes.
  if(selected?.session)selected.snapshot=sessions.get(selected.session.id)?.snapshot;
  if(!selected&&ownsPage())void api.foldedSurface?.({visible:false,takesPresence:true});
  publish();paint();
  if(selected)void refresh();
  else if(!closed&&!paused&&directPrograms.has(program))void loadProgram(program,revision);
 }
 function updateContacts(rows){
  const programs=new Set(contacts.keys());
  // Workspace mounts the same contact in its own project-bound conversation.
  // A second native chat surface would steal the avatar, focus and draft.
  contacts.clear();for(const contact of rows)if(contact.program&&contact.program!=='iris'&&!contact.archived_contact){
   contacts.set(contact.program,contact);
   for(const page of contact.program_pages||[])contacts.set(page,contact);
  }
  for(const program of contacts.keys())programs.add(program);
  for(const program of programs){
   const contact=contacts.get(program);
   const button=doc.getElementById(tabs[program]||'dock-'+program);
   paintProgramStatus(button,contact,contact?.program_session);
  }
  if(selected?.program!==current()||!selected&&contacts.has(current())){navigate();return;}
  if(selected){
   const contact=surfaceContact(selected.program,contacts,selected.contact);
   if(!contact){navigate();return;}
   const was=selected.configured;
   selected.contact=contact;selected.configured=!!contact.model_id;
   if(was!==selected.configured)void refresh();
   publish();paint();
  }
 }
 let lastTheme,themeKey;
 function visual(){
  const reduced=doc.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const key=JSON.stringify([doc.documentElement.style.cssText,doc.body.style.cssText,doc.body.dataset.osAppearance,doc.documentElement.className,reduced,innerWidth,innerHeight]);
  if(key===themeKey)return lastTheme;
  const style=getComputedStyle(doc.body),theme={};
  for(const source of [doc.documentElement.style,doc.body.style])for(const name of source)if(/^--(?:os-|eyra-|chat-|space-|user-ring-|identity-|text|glass)/.test(name))theme[name]=style.getPropertyValue(name);
  themeKey=key;
  return lastTheme={theme,fontFamily:style.fontFamily,fontSize:style.fontSize,appearance:doc.body.dataset.osAppearance,reduced};
 }
 let pendingPaint=false;
 function paint(){
  if(navigation.switching){
   if(!pendingPaint){pendingPaint=true;queueMicrotask(()=>{pendingPaint=false;if(!closed)paint();});}
   return ownsPage();
  }
  portrait=null;
  // A group owns its own composer inside the retained Contacts page. Keep
  // ownership of the native slot while hiding the program entry and mother.
  if(!closed&&!paused&&conversationPage()&&api.foldedSurface){
   if(signature!=='conversation'){signature='conversation';doc.body.dataset.programPage='';const own=revision;void api.foldedSurface({visible:false,takesPresence:true}).then(check).catch(e=>{if(closed||paused||own!==revision)return;signature='';onError(e.message);});}return true;
  }
  if(closed||paused||!active()||!api.foldedSurface)return false;
  const c=selected.contact,s=selected.session,snap=selected.snapshot,r=s&&sessions.get(s.id),configured=selected.configured,drawing=c.program_activity?.active===true,primaryWorking=busy(s?.state)||drawing,working=primaryWorking||isWorking(selected.partner?.agent),state=drawing&&!busy(s?.state)?'running':s?.state||'idle';
  const unboundScope='program:'+selected.program+':'+c.id;
  const nextLayerScope='program:'+selected.program+':'+(s?.id||c.id);
  if(layerScope!==nextLayerScope){
   // A user's first click can precede the durable session binding. Adopt only
   // that explicit contact-scoped choice; replacement sessions keep their own.
   const clicked=layerScope===unboundScope&&expanded!==layer.open;
   const adopt=!!s?.id&&(clicked||unboundLayerChoices.has(unboundScope));
   layerScope=nextLayerScope;const own=++preferenceVersion;
   if(adopt){expanded=clicked?expanded:unboundLayerChoices.get(unboundScope);unboundLayerChoices.delete(unboundScope);preferences.write(layerScope,expanded);}
   else void preferences.read(layerScope,false).then(()=>{if(!closed&&own===preferenceVersion&&layerScope===nextLayerScope){/* Only hydrate saved folded position, never auto-open Sera/program chat asynchronously. */paint();}});
  }
  const identity=contactIdentity(c,store?store.avatar(c.id):guardAvatars.get(c),profile());
  const presenceIdentity=identity;
  const live=snap?.live&&s&&snap.live.generation===s.generation?snap.live:{};
  const all=(snap?.messages||[]).map(m=>({...m,role:m.from==='user'?'user':m.from==='mother'?'matrix':'conversation',identity:m.from==='user'?undefined:m.from==='mother'?{role:'matrix',name:profile().eyraName||'Eyra',avatar:profile().eyraAvatar||'',ring:'pulse'}:identity}));
  let messages=all.filter(m=>m.from!=='core_link');
  for(const msg of snap?.link?.messages||[]){const member=linkMessageAuthor(snap.link,msg),sender=member?.id===s?.id?identity:{role:member?.role||'conversation',name:member?.name||msg.name||'成员',ring:member?.ring||'orbit',avatar:member?avatars.get({...member,actor:s.id}):'',glyph:''};messages.push({id:'link:'+snap.link.scope+':'+msg.seq,from:'eyra',role:sender.role,identity:sender,...linkMessagePresentation(msg),generation:linkMessageGeneration(msg,s.id),at:msg.at,talk:true});}
  messages.sort((a,b)=>(Date.parse(a.at)||0)-(Date.parse(b.at)||0));
  const receipts=(snap?.activity?.items||[]).filter(a=>a.generation===s?.generation);
  if(selected.program==='operations'&&r&&s){
   const event=receipts.findLast(op=>!op.hidden&&op.tool==='operations_canvas'&&op.state==='completed'&&op.action!=='read'&&op.action!=='read_rows'&&op.action!=='tool_guide');
   if(event){
    const key=[snap?.core_epoch,s.id,s.generation,event.call_id||event.id].join('/');
    if(r.canvasReceipt!==key){
     r.canvasReceipt=key;
     // A wake-up only. The canvas rereads its own versioned document, even with chat folded.
     doc.dispatchEvent(new CustomEvent('aieyra-operations-receipt'));
    }
   }
  }
  const problem=chatFailureEntry(snap?.agent||s,s?.id,identity);
  if(r)messages=r.presentation.project(messages,{scope:(snap?.core_epoch||epoch())+':'+s.id,agentId:s.id,generation:s.generation,active:primaryWorking,waiting:s.state==='waiting_user',live,briefs:receipts,status:chatStatus({state:s.state,phase:live.phase,activities:receipts,active:working}),identity,problem});
  const controls=pairInfo();
  if(selected.room&&s){
   messages=stampRuns(messages,s);
   if(!controls||r?.decision)messages=messages.map(m=>m.stopRun?{...m,stopRun:null}:m);
  }
  const left=parseFloat(doc.body.style.getPropertyValue('--workspace-inset'))||0,available=Math.max(1,innerWidth-left);
  if(expanded||revision!==deferredReveal?.revision)deferredReveal=null;
  if(layer.set(expanded)){preferenceVersion++;preferences.write(layerScope,expanded);if(!s?.id)unboundLayerChoices.set(unboundScope,expanded);}
  if(layer.full)dragOrigin=null;
  const p=profile(),visualState=visual();
  const top=doc.getElementById('status-anchor')?.getBoundingClientRect?.().bottom||parseFloat(getComputedStyle(doc.body).getPropertyValue('--titlebar-height'))||48;
  const compactRows=r&&working?compactWorkRows(messages,s?.generation):[],compactLive=r&&working?compactLiveRows(messages,s?.generation):[];
  const compactTools=r&&receipts.length?programOperations({receipts,program:selected.program,generation:s?.generation}):[];
  const peer=selected.partner;
  if(peer&&isWorking(peer.agent)){
   const peerOps=programOperations({receipts:peer.snap?.activity?.items,program:peer.program,generation:peer.agent.generation});
   for(const op of peerOps)compactTools.push({...op,member:peer.agent.id,member_name:peer.identity.name});
  }
  const compactStyle=getComputedStyle(doc.body),toolLineHeight=working&&compactTools.length?chatCompactToolLineMetrics(compactStyle).total:0;
  const geometry={width:innerWidth,height:innerHeight,left,top,...chatCompactTextMetrics(compactStyle),toolLineHeight,position:preferences.position(layerScope),previewHeight:chatBriefPreviewHeight(compactStyle,compactRows.length),details:working};
  foldGeometry=geometry;
  const ready=!!(r?.ready&&snap),input=expanded||layer.closing,bounds=chatLayerBounds({...geometry,full:layer.full||historyOpen}),placement=chatCompactPlacement(geometry);
  const miniPosition=chatMiniPosition(placement,bounds);
  if(doc.body.dataset.programPage!==selected.program)doc.body.dataset.programPage=selected.program;
  const recent=haloReceipt(receipts.at(-1));
  const activeReceipt=receipts.findLast(a=>a.state==='running');
  const phase=!configured?'idle':problem?'error':working?workPhase({state,phase:live.phase,activity:{items:receipts}}):state==='waiting_user'?'waiting_user':'idle';
  const scope=(snap?.core_epoch||epoch())+':program:'+revision;
  // Also suppress the separate native mother presence on browser and contacts.
  // Strip megabyte base64 wallpaper from the folded overlay payload (the overlay only needs avatars/colors/layout).
  const overlayProfile=p?{...p,background:''}:p;
  // Avoid serializing multi-megabyte base64 wallpaper/avatar strings inside the 150ms paint loop.
  // Use a lightweight signature for profile/media identity while keeping the full payload intact for IPC.
  const profileDigest=p?`${p.version||''}|${p.name||''}|${p.eyraName||''}|${p.userRingColor||''}|${(p.avatar||'').length}|${(p.eyraAvatar||'').length}|${p.backgroundBlur??0}|${p.backgroundOpacity??0}|${p.chatBlur??12}|${p.chatOpacity??.18}`:'';
  if(presenceIdentity.avatar!==paintedAvatar){paintedAvatar=presenceIdentity.avatar;avatarRevision++;}
  const value={visible:!doc.hidden&&!surfaceCovered(doc),quick:false,takesPresence:true,bounds,content:{background_bounds:{x:left,y:top,width:available,height:Math.max(1,innerHeight-top)},history_open:historyOpen,history_session:s?.id||'',layered:true,layer_transition:layer.transition,layer_closing:layer.closing,return_to_canvas:!!deferredReveal&&!layer.full,program:selected.program,task_id:s?.id||c.id,core_epoch:scope,configured,identity:presenceIdentity,profile:overlayProfile,layout:{width:available,scale:readViewportScale(doc.body)},expanded,messages,documents:snap?.documents||[],input,focusInput:expanded,active:working,ready,composerError:r?.error||'',draft:r?.decision?r.editor?.value||'':r?.draft||'',decision:r?.decision||null,pending_decisions:(snap?.human_requests||[]).some(q=>q.state==='waiting_user'),sent:!!r?.sent,edit_revision:editRevision,attachments:r?.attachments||[],context:r?.context||null,attachmentPending:!!r?.attaching,composerHeight:inputHeight,viewportHeight:innerHeight,ringSize:geometry.avatarSize,compact:true,shortWindow:false,name:c.name,description:c.description||'',label:configured?chatStatus({state:selected.error?'error':state,phase:live.phase,activities:receipts,active:working}):'尚未配置API与模型',body:'',instrument:{recent,data:{state:phase,effect:activeReceipt?toolHaloEffect(activeReceipt):'generic',role:'conversation',name:c.name},label:c.name,code:'',avatar:presenceIdentity.avatar,avatarHidden:!presenceIdentity.avatar,glyph:''},effect:identity.ring,...visualState,receipts}};
  const work=messages.findLast(m=>m.work)?.work;
  if(work?.status)value.content.label=work.status;
  // The program displays the effect on its own page. Chat retains the author,
  // work summary and original receipts without covering that page a second time.
  Object.assign(value.content,{project_id:selected.room?.project_id,partners:controls,generation:s?.generation,compact_rows:compactRows,compact_live:compactLive,compact_tools:working?compactTools:[],mini_position:miniPosition,content_extra:placement.contentExtra,content_rise:placement.contentRise,preview_height:placement.previewHeight,canvas_editing:canvasEditing&&selected.program==='workspace'&&!!selected.room?.project_id});
  value.content.recoverableSends=(r?.outbox||[]).filter(e=>e.session_id===r.id&&e.request_id!==r.sending).map(e=>({id:e.request_id,...(partnerRouteNotice(e)?{retryable:false}:{}),label:(e.text.trim()||e.attachments?.[0]?.name||e.context?.references?.[0]?.title||'消息').slice(0,64)}));
  value.content.sendBusy=!!r?.sending;
  const review=r?.persistence.review;
  if(review&&value.visible&&expanded&&ready&&configured&&!historyOpen&&!r.decisions.active){
   value.content.draftConflict={...review.view,busy:!!(r.resolving||r.attaching||r.sending)};
  }else if(r?.resolving)r.resolving.cancelled=true;
  if(value.visible&&!working&&!layer.full&&!historyOpen){
   portrait={content:{program:selected.program,task_id:value.content.task_id,core_epoch:scope},dpr:doc.defaultView.devicePixelRatio};
  }
  // An earlier call can finish without changing the most recent receipt or the row count.
  const activityKey=receipts.map(a=>[a.member||a.agent,a.id,a.call_id,a.tool,a.action,a.tool_round_id,a.state,a.hidden,a.command_ok,a.exit_code,a.receipt_version]);
  const toolDigest=compactTools.map(a=>[a.member,a.member_name,a.brief,a.updated_at,a.finished_at,a.started_at,a.ts,a.command_ok,a.state]);
  const msgDigest=surfaceMessagesDigest(messages);
  const docDigest=surfaceDocumentsDigest(snap?.documents);
  const key=JSON.stringify([value.visible,bounds,value.content.background_bounds,historyOpen,value.content.history_session,layer.transition,layer.closing,selected.program,value.content.task_id,scope,configured,presenceIdentity.name,presenceIdentity.ring,avatarRevision,profileDigest,value.content.layout,expanded,value.content.partners,msgDigest,docDigest,input,working,ready,value.content.composerError,value.content.draft,value.content.decision?.key,value.content.pending_decisions,value.content.sent,editRevision,value.content.attachments.length,value.content.context,value.content.attachmentPending,inputHeight,innerHeight,geometry.avatarSize,value.content.label,phase,activeReceipt?.id,recent,visualState,s?.generation,activityKey,compactRows.length,compactLive.length,toolDigest,toolLineHeight,miniPosition,placement.contentExtra,placement.contentRise,placement.previewHeight,value.content.recoverableSends,value.content.sendBusy,value.content.draftConflict?.id,value.content.draftConflict?.busy]);
  if(key===signature)return true;signature=key;if(r)r.sent=false;
  // A bounded wake-up signal. The map itself reads receipts from Core,
  // never from the chat transcript or the model's unconfirmed arguments.
  if(selected.program==='workspace'&&selected.room?.project_id&&r){
   const executing=isWorking(selected.partner?.agent);
   const role=primaryWorking&&executing?'Mira · Aria':executing?'Aria':'Mira';
   const activeTool=compactTools.findLast(op=>op.state==='running');
   const doing=({edit_file:'编辑文件',apply_patch:'应用补丁',read_file:'阅读源码',glob_files:'浏览目录',
    grep_search:'搜索项目',project_map:'核对项目地图',exec_command:'执行命令'})[activeTool?.tool];
   const label=role+' · '+(doing||(state==='waiting_user'?'等待确认':'工作中'));
   const id=selected.room.project_id;
   const stamp=JSON.stringify([id,label,working,toolDigest]);
   if(stamp!==r.mapActivity){
    r.mapActivity=stamp;
    doc.dispatchEvent(new CustomEvent('code-activity',{detail:{id,label,working,observer:primaryWorking,executor:executing}}));
   }
  }
  settingsClearance(selected.program==='center'?value.visible&&expanded:value.visible&&!layer.full,bounds);
  const own=revision;
  void api.foldedSurface(value).then(check).catch(e=>{if(closed||paused||own!==revision)return;signature='';onError(e.message);});return true;
 }
 async function addAttachments(r,method,args){
  const own=revision;
  r.attaching=true;paint();try{const value=check(await api.conversationAttachment({id:r.id,method,args}));if(closed||paused||own!==revision||selected?.session?.id!==r.id)return;addFiles(r,value.attachments||[]);await references(r,value.receipts||[value.receipt].filter(Boolean));}finally{r.attaching=false;paint();}
 }
 function addFiles(r,files){
  const next=[...r.attachments];for(const a of files)if(!next.some(v=>v.sha256===a.sha256))next.push(a);
  const attachments=validateAttachments(next);if(attachments.length!==r.attachments.length)r.owner='';r.attachments=attachments;save(r);
 }
 async function resolveDraft(r,p,own){
  const review=r.persistence.review;
  if(!review||review.view.blocked||r.resolving||typeof p.text!=='string'||p.text.length>160)return;
  let request;try{request=JSON.parse(p.text);}catch{return;}
  if(request?.id!==review.view.id||!['local','saved'].includes(request.choice))return;
  const operation={cancelled:false};
  const current=()=>!operation.cancelled&&!closed&&!paused&&!doc.hidden&&!surfaceCovered(doc)&&active()&&expanded&&!historyOpen&&revision===own&&
   selected?.configured&&selected.session?.id===r.id&&r.ready&&!r.decisions.active&&!r.sending&&!r.attaching&&
   r.persistence.review===review&&editRevision===p.edit_revision&&
   (selected.snapshot?.core_epoch||epoch())+':program:'+revision===p.core_epoch&&
   (!r.scope?.project_id||r.scope.project_id===p.project_id&&canvasId()===p.project_id);
  if(!current())return;
  r.resolving=operation;paint();
  try{
   const latest=await call({action:'draft_shared_load',id:r.id});
   if(!current())return;
   if(latest.revision!==review.revision){
    r.persistence.refreshReview(review,latest);
    r.error='另一窗口又修改了草稿，请重新核对。';return;
   }
   const local=request.choice==='local',draft=local?review.local:latest.draft;
   // Use the selected input, but never replace a newer outbox or attach an
   // unrelated receipt to a local rewrite that happens to have the same text.
   const merged=local?{...draft,outbox:(latest.draft.outbox||[]).map(e=>e.session_id===r.id?
    {...e,preserve_draft:e.preserve_draft!==false||r.owner!==e.request_id}:e)}:draft;
   const restored={id:r.id};loadDraft(restored,merged);
   if(!r.persistence.adopt(latest))return;
   Object.assign(r,restored);editRevision++;r.error='';r.errorRequest='';
   const delivered=r.outbox.filter(e=>e.session_id===r.id&&r.confirmed.has(e.request_id));
   for(const entry of delivered)acknowledge(r,entry);
   if(local||delivered.length)await saveConfirmed(r);
   await references(r);
  }finally{
   r.resolving=null;
   if(!closed&&!paused&&own===revision&&selected?.session?.id===r.id)paint();
  }
 }
 async function send(r,inline){
  if(r.resolving||r.persistence.conflicted)throw Error('请先核对两份草稿，再发送消息。');
  if(!r.ready||r.sending||r.attaching)throw Error('输入或发送仍在处理中，当前草稿已保留，请稍后发送。');
  // Project access is granted from the conversation, never by interacting
  // with a node of the read-only background or parsing model output.
  if(!inline&&r.scope?.project_id&&!r.attachments.length&&!r.owner){
   const commands={'/关联项目':'attach','/允许正文':'allow_content','/仅看结构':'restrict_content','/取消关联':'detach','/刷新地图':'scan'};
   const value=r.draft.trim(),action=Object.hasOwn(commands,value)&&commands[value];
   if(action){
    const own=revision,projectId=r.scope.project_id;
    r.attaching=true;paint();
    try{
     const result=await api.codeMap({id:projectId,action});
     if(closed||paused||own!==revision||canvasId()!==projectId)return;
     if(result?.cancelled)return;
     if(result?.ok===false)throw Error(result.error?.message||result.error||'项目授权未完成');
     if(r.draft.trim()===value){r.draft='';r.owner='';save(r);}
     doc.dispatchEvent(new CustomEvent('code-map-refresh'));
    }finally{r.attaching=false;paint();}
    return;
   }
  }
  let entry=selectedEntry(r,inline?.request_id||r.owner);
  if(inline?.retry&&!entry)return;
  if(inline&&!inline.retry&&typeof inline.text!=='string')throw Error('编辑消息格式无效');
  if(inline&&entry&&!inline.retry&&entry.text!==inline.text)throw Error('重试内容与原请求不符。');
  // A historical recipient cannot be silently reassigned, even by a stale resend action.
  const blocked=entry&&partnerRouteNotice(entry);
  if(blocked){r.error=blocked;r.errorRequest=entry.request_id;onError(blocked);return;}
  const retrying=!!entry;
  if(!entry){
   const context=canvasEditing&&r.scope?.project_id&&!inline?r.context:null;
   if(!inline&&!r.draft.trim()&&!r.attachments.length&&!context?.references?.length)return;
   entry={session_id:r.id,request_id:inline?.request_id||crypto.randomUUID(),text:inline?inline.text:r.draft,attachments:inline?[]:structuredClone(r.attachments),context:structuredClone(context),delivery:'pending'};
   r.outbox.push(entry);if(!inline)r.owner=entry.request_id;
  }
  let dispatched=false,accepted=false;
  r.sending=entry.request_id;r.error='';r.errorRequest='';save(r);paint();
  try{
   await r.persistence.flush();dispatched=true;
   const sendScope=r.scope?.project_id?{project_id:r.scope.project_id}:{};
   await dispatchPartners(entry,()=>call({action:'send',id:r.id,request_id:entry.request_id,message:entry.text,attachments:entry.attachments||[],context:entry.context||null,...sendScope}));
   accepted=true;acknowledge(r,entry);r.sent=true;await saveConfirmed(r);await references(r);await store?.refresh();if(selected?.session?.id===r.id)await refresh();
  }catch(e){
   if(accepted)r.error='消息已接收，更新本地状态时遇到问题：'+e.message;
   else if(!r.outbox.includes(entry))return; // A concurrent snapshot already confirmed admission.
   else if(!dispatched||e.send_rejection){
    // During a retry the original dispatch can still be unconfirmed. On a
    // first rejection, keep an edited-away original reachable for recovery.
    if((!dispatched&&!retrying)||e.send_rejection&&(r.owner===entry.request_id||!retrying&&inline)){
     r.outbox=r.outbox.filter(item=>item!==entry);if(r.owner===entry.request_id)r.owner='';
    }
    let reason=e.message,saved=true;
    save(r);try{await r.persistence.flush();}catch(error){
     // The cleanup write can fail for the same reason as the initial admission write.
     saved=false;
     if(error.message!==reason)reason+=' 再次保存草稿失败。'+error.message;
    }
    const status=r.outbox.includes(entry)?'本次重试未发送，原请求已保留。':saved?'消息尚未发送，草稿已保留。':'消息尚未发送，输入仍在本窗。';
    r.error=status+' '+reason;
   }else r.error=e.message+'；原请求已保留，可按原请求重试。';
   r.errorRequest=entry.request_id;
   if(!closed&&!paused&&active()&&selected.session?.id===r.id)onError(r.error);
  }finally{r.sending='';paint();}
 }
 const stopActions=api.onFoldedAction?.(async p=>{
  if(closed||paused)return;
  if(!active())return;const own=revision,c=selected,s=c.session,r=s&&sessions.get(s.id),scope=(c.snapshot?.core_epoch||epoch())+':program:'+revision;
  // Opening a panel is local UI. Its first frame can carry the home epoch
  // while the program snapshot arrives; retain the click for this navigation.
  // Drafts and execution still require the exact current conversation epoch.
  const local=['board_hint','history','hover','toggle','home','close','layout','menu','layer_settled','move'].includes(p.action);
  if(local){if(![s?.id,c.contact.id].includes(p.task_id)||!String(p.core_epoch||'').endsWith(':program:'+revision))return;}
  else if(p.task_id!==(s?.id||c.contact.id)||p.core_epoch!==scope)return;
  if(p.project_id!==undefined&&c.room?.project_id&&p.project_id!==c.room.project_id)return;
  if(['stop','escape','compact'].includes(p.action)){
   if(doc.hidden||!s||!Number.isSafeInteger(p.generation)||p.generation<=0||p.generation!==s.generation)return;
   if(c.program==='workspace'&&(!p.project_id||p.project_id!==c.room?.project_id||p.project_id!==canvasId()))return;
  }
  if(p.action==='draft_resolve'){
   if(r)try{await resolveDraft(r,p,own);}catch(e){if(!closed&&!paused&&own===revision)onError(e.message);}
   return;
  }
  if(p.action==='files'){
   if(r){try{const value=JSON.parse(p.text);addFiles(r,value.attachments);await references(r,value.receipts||[]);if(!closed&&!paused&&own===revision)paint();}catch(e){if(!closed&&own===revision)onError(e.message);}}
   return;
  }
  try{
   if(p.action==='board_hint'&&c.program==='center'){
    const hint=JSON.parse(p.text||'null');
    if(hint&&typeof hint==='object')revealBoardHint({...hint,origin:hint.origin||'user_click'});
    return;
   }
   if(r&&['input','send','composition'].includes(p.action)&&(p.decision_key||'')!==(r.decision?.key||''))return;
   if(p.action==='pair_open'&&r?.scope){
    const projectId=canvasId();
    if(p.text==='artist-default'&&r.scope.project_id===projectId&&r.partner?.rows.some(row=>row.memberCards?.some(card=>
      card.kind==='canvas_expert'&&card.id===p.text&&card.project_id===projectId))){
     revealCanvas({projectId,artist:true,member:true});
    }
    return;
   }
   if(p.action==='pair_stop'&&r?.scope){
    const targets=validateStop(pairInfo(),p.text);
    const stopScope=r.scope?.project_id?{project_id:r.scope.project_id}:{};
    await Promise.all(targets.map(a=>call({action:'cancel',id:a.id,generation:a.generation,...stopScope})));
    await refresh();return;
   }
   if(p.action==='decision'&&r){const v=JSON.parse(p.text||'{}');if(v.action==='reveal')r.decisions.reveal();else await r.decisions.action(v.action,v.value,v.key);}
   else if(p.action==='composition'&&r)r.decisions.composition(p.text==='start');
   else if(p.action==='move'){
    if(expanded||layer.closing)return;
    const v=JSON.parse(p.text||'{}');if(![v.dx,v.dy].every(Number.isFinite)||typeof v.done!=='boolean'||Math.abs(v.dx)>20000||Math.abs(v.dy)>20000)throw Error('折叠位置无效');
    if(!foldGeometry)return;dragOrigin??={...foldGeometry};
    const position=chatLayerMovePosition(dragOrigin,v.dx,v.dy);
    preferences.move(layerScope,position,{save:v.done});if(v.done)dragOrigin=null;
    // An idle portrait has unchanged content and size. The host can reuse
    // the rendered frame instead of projecting the whole session per move.
    if(portrait&&!v.done){
     foldGeometry={...foldGeometry,position};
     movePortrait(portrait);return;
    }
   }
   else if(p.action==='history'){historyOpen=p.text==='back'?false:!historyOpen;}
   else if(p.action==='hover'){hover=p.text==='true';}
   else if(p.action==='layer_settled'){if(layer.settle(p.text)&&!api.onFoldedReady&&deferredReveal)completeReveal();}
   else if(p.action==='toggle'||p.action==='home'){historyOpen=false;expanded=!expanded;}
   else if(p.action==='close'||p.action==='escape'){expanded=false;hover=false;}
   else if(p.action==='layout')inputHeight=Math.max(48,Math.min(260,Number(p.text)||72));
   else if(p.action==='menu')menu=p.text==='open';
   else if(r&&c.configured){
    if(p.action==='resend'){const value=JSON.parse(p.text);if(typeof value.request_id!=='string'||!value.request_id)throw Error('编辑消息格式无效');if(!r.ready||r.attaching||r.sending)throw Error('输入仍在准备，编辑内容已保留。');await send(r,value);}
    if((p.action==='input'||p.action==='send')&&r.decisions.active){editRevision=p.edit_revision||0;r.editor={...r.editor,value:p.text||''};r.decisions.input();if(p.action==='send')await r.decisions.submit();}
    else if(p.action==='input'||p.action==='send'){
     editRevision=p.edit_revision||0;r.error='';const text=p.text||'';
     const changed=r.draft!==text||p.action==='input';
     if(changed)r.owner='';
     r.draft=text;expanded=true;
     if(changed||!r.persistence.conflicted)save(r);
     if(p.action==='send'&&(r.resolving||r.persistence.conflicted))r.error='请先核对两份草稿，再发送消息。';
     else if(p.action==='send')await send(r);
    }
    else if(p.action==='reference_reveal'&&canvasEditing&&r.scope?.project_id){
     const ref=JSON.parse(p.text||'null');
     if(ref?.projectId===r.scope.project_id&&canvasId()===ref.projectId)revealCanvas(ref);
    }
    else if(p.action==='canvas_references'&&canvasEditing&&r.scope?.project_id){r.error='';const context=JSON.parse(p.text||'null');if(JSON.stringify(r.context)!==JSON.stringify(context))r.owner='';r.context=context;save(r);await r.persistence.flush();}
    else if(p.action==='stop'){
     const stopScope=r.scope?.project_id?{project_id:r.scope.project_id}:{};
     await call({action:'cancel',id:r.id,generation:p.generation,...stopScope});await refresh();
    }
    else if(p.action==='attachment'||p.action==='attachment_media')await addAttachments(r,'chooseAttachments',{kind:p.action==='attachment_media'?'media':'file'});
    else if(p.action==='attachment_remove'){if(r.attachments.some(a=>a.sha256===p.text))r.owner='';r.attachments=r.attachments.filter(a=>a.sha256!==p.text);save(r);await references(r);}
    else if(p.action==='compact'){
     await call({action:'compact',id:r.id,generation:p.generation,...(r.scope?.project_id?{project_id:r.scope.project_id}:{}),request_id:crypto.randomUUID(),reason:'用户整理程序上下文'});await refresh();
    }
   }
   paint();
  }catch(e){onError(e.message);}
 });
 // 程序页请求开关自己的侧栏（如 Workspace 里「交给 Agent」）：只认当前显示的程序，宿主已核对发起页面。
 async function showSidebar(p){
  if(closed||paused||current()!==p?.program)return;
  try{
   if(!active()&&store){await store.refresh?.();if(closed||paused||!active()||current()!==p.program)return;}
   if(!active())return;
   expanded=p.open!==false;hover=false;paint();
   if(!p.text||!expanded)return;
   const own=revision,b=await call(primaryBinding(p.program));
   if(closed||paused||own!==revision)return;
   if(!b.configured||!b.session)throw Error('请先在此程序选择模型。');
   const r=record(b.session.id);await initialize(r);
   await r.persistence.flush();
   const latest=await call({action:'draft_shared_load',id:r.id});
   if(closed||paused||own!==revision)return;
   if(r.persistence.accept(latest))loadDraft(r,latest.draft);
   if(r.decisions.active)throw Error('请先处理当前待确认事项。');
   if(r.draft!==p.text&&!r.draft.endsWith('\n'+p.text)){
    r.owner='';r.draft=r.draft?r.draft+'\n'+p.text:p.text;editRevision++;save(r);await r.persistence.flush();
   }
   if(!closed&&!paused&&own===revision){expanded=true;paint();void refresh();}
  }catch(error){onError(error.message);}
 }
 const stopSidebar=api.onProgramSidebar?.(showSidebar);
 const stopFocus=api.onSessionFocus?.(value=>{
  if(closed||contactsFocus?.kind===value?.kind&&contactsFocus?.id===value?.id)return;
  contactsFocus=value;historyOpen=false;
  if(current()!=='contacts')return;
  revision++;clearTimeout(timer);signature='';publish();paint();if(active())void refresh();
 });
 const tabSelector=Object.values(tabs).map(id=>'#'+id).join(',');
 // AI-CHAIN: code.canvas -> ui.halo | Code 搭档沿用程序会话、光圈和聊天层 | workspace | workspace.guard
 // Settings keeps its existing close gesture. Other tabs
 // open their page on first click and toggle their own guard once selected.
 const topClick=e=>{const tab=e.target?.closest?.(tabSelector);if(!tab||tab.hidden||tab.dataset.moduleState==='detached')return;
  if(current()==='center'||current()==='settings'&&!directPrograms.has('settings'))return;
  if(current()==='coding'&&tab.id===tabs.coding&&api.extensionOpen){e.preventDefault();e.stopImmediatePropagation();void api.extensionOpen({key:'coding',chatToggle:true}).then(check).catch(e=>onError(e.message));return;}
  if(!active()||tabs[selected.program]!==tab.id)return;
  e.preventDefault();e.stopImmediatePropagation();
  // Both entry points fold toward the user's last drag. A toggle only
  // changes the open preference and must not write a new anchor.
  expanded=!expanded;hover=false;paint();
 };
 doc.addEventListener('click',topClick,true);
 const changed=()=>{signature='';paint();};
 const resize=()=>{
  // A folded idle portrait has no window-width-dependent content. Preserve
  // its native pixels and send just its new anchor during a window drag.
  const p=portrait;
  if(!p||!active()||p.dpr!==doc.defaultView.devicePixelRatio){changed();return;}
  const top=doc.getElementById('status-anchor')?.getBoundingClientRect().bottom||foldGeometry.top;
  foldGeometry={...foldGeometry,width:innerWidth,height:innerHeight,top};
  movePortrait(p);
 };
 const movePortrait=p=>{
  const bounds=chatLayerBounds(foldGeometry),own=revision;
  settingsClearance(true,bounds);
  void api.foldedSurface({visible:true,takesPresence:true,movePortrait:true,bounds,content:p.content}).then(check).then(result=>{
   if(!closed&&!paused&&own===revision&&!result.moved&&portrait===p)changed();
  }).catch(e=>{if(!closed&&!paused&&own===revision)onError(e.message);});
 };
 const onModelChanged=()=>{if(!closed&&!paused&&active()){void store?.refresh?.();void refresh();}};
 doc.addEventListener('aieyra:model-changed',onModelChanged);
 doc.addEventListener('workspace-view-change',navigate);doc.addEventListener('workspace-inset-change',changed);doc.addEventListener('workspace-theme-change',changed);doc.addEventListener('workspace-modal-change',changed);doc.addEventListener('visibilitychange',refresh);doc.defaultView.addEventListener('resize',resize);
 return {paint,openChat(program){if(current()!==program||!active())return false;historyOpen=false;expanded=true;paint();return true;},toggle(){if(active()){historyOpen=false;expanded=!expanded;paint();}},ownsPage,connectStore(value){store=value;stopStore?.();stopStore=store.subscribe(updateContacts);},refresh,async flush(){await Promise.all([...sessions.values()].map(r=>r.persistence.drain()));},
  showSidebar,
  suspend(){paused=true;revision++;clearTimeout(timer);},resume(){paused=false;navigate();},
  close(){closed=true;stopReveal?.();deferredReveal=null;doc.removeEventListener('code-project-change',switchProject);portrait=null;revision++;clearTimeout(timer);avatars.close();guardAvatars.close();for(const r of sessions.values())r.decisions.close();stopStore?.();stopActions?.();stopSidebar?.();stopFocus?.();doc.removeEventListener('aieyra:model-changed',onModelChanged);doc.removeEventListener('click',topClick,true);doc.removeEventListener('workspace-view-change',navigate);doc.removeEventListener('workspace-inset-change',changed);doc.removeEventListener('workspace-theme-change',changed);doc.removeEventListener('workspace-modal-change',changed);doc.removeEventListener('visibilitychange',refresh);doc.defaultView.removeEventListener('resize',resize);}
 };
}
