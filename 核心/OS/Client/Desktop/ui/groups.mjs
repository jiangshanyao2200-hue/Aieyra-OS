// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: SVG; check; STATE; el; iconButton; clock; groupFace; setupGroups; groupDialog
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/groups.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {contactIdentity,createRoleRing,paintRoleRing,roleIdentity} from '../../../../../中枢/UI/role-identity.mjs';
import {cropAvatarFile} from '../../../../../中枢/UI/image-crop.mjs';
import {bindChatSurface} from './chat-layout.mjs';
import {setupChatColumn} from './chat-column.mjs';
import {captureChatReading,restoreChatReading,serializeChatReading} from './chat-reading.mjs';
import {setupWorkParticipants} from './work-participants.mjs';
import {agentStateLabel,workingState,workNeedsAttention,workPhase,workText} from './work-selection.mjs';
import {activityBrief,activityLabel} from './activity.mjs';
import {hoverGlide} from './glide.mjs';
import {setupChoicePopover,positionMenu} from './interaction.mjs';
// Group chats ride an OS-internal Link channel in Core. This page shows the
// discussion and member work in the same scroller, and opens the group station.
const SVG={
 members:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.1"/><path d="M2.8 19v-1a6.2 5 0 0 1 12.4 0v1M15 5a3 3 0 0 1 0 6m2 2.3c3 .6 4.2 2.5 4.2 5.7"/></svg>',
 send:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
 close:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
};
const check=value=>{if(value?.ok===false)throw Object.assign(Error(value.error||'操作未完成'),{code:value.code,rejected:value.delivery!=='unknown'});return value;};
function el(doc,tag,cls,text){const node=doc.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;}
function iconButton(doc,cls,label,icon){const b=el(doc,'button',cls);b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=icon;return b;}
export function clock(at){const d=new Date(at);return Number.isFinite(d.getTime())?String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'):'';}

// Up to three member faces inside one circle; the rail and drawer share it.
export function groupFace(doc,group,avatar,size=40,photo=''){
 const face=el(doc,'span','group-face');face.style.setProperty('--size',size+'px');face.setAttribute('aria-hidden','true');
 paintGroupFace(face,group,avatar,photo);
 return face;
}
const groupFaces=new WeakMap();
export function paintGroupFace(face,group,avatar,photo=''){
 const members=group.members||[],tiles=photo?[{glyph:[...(group.name||'群')][0],url:photo}]:members.slice(0,3).map(m=>({glyph:[...(m.name||group.name||'群')][0],url:avatar(m.contact_id||m.key)||''}));
 if(!tiles.length)tiles.push({glyph:[...(group.name||'群')][0],url:''});
 const old=groupFaces.get(face);
 if(old?.length===tiles.length&&tiles.every((t,i)=>old[i].glyph===t.glyph&&old[i].url===t.url))return;
 groupFaces.set(face,tiles);face.dataset.tiles=String(tiles.length);
 const doc=face.ownerDocument,grid=el(doc,'span','group-face-grid');
 for(const t of tiles){const cell=el(doc,'span','group-face-cell',t.glyph);
  if(t.url){const image=el(doc,'img');image.alt='';image.draggable=false;image.onload=()=>cell.dataset.loaded='true';image.onerror=()=>image.remove();image.src=t.url;cell.append(image);}
  grid.append(cell);
 }
 face.replaceChildren(grid);
}

// AI-NODE: contacts.groups | 群聊管理 | export function setupGroups | contacts.drawer
export function setupGroups(api,navigation,{doc=document,store,profile=()=>({}),onError=()=>{},onGroupGone,confirm,onBack}){
 const $=id=>doc.getElementById(id),report=e=>onError(String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,''));
 const call=p=>api.conversation(p).then(check);
 const page=el(doc,'section','group-page embedded-panel');page.id='group-view';page.setAttribute('aria-label','群聊');
 page.innerHTML=`<div class="gv-head"><button type="button" class="gv-icon gv-members-button gv-station-button" aria-controls="group-members" aria-haspopup="dialog" aria-expanded="false" aria-label="群成员" title="群成员">${SVG.members}<span class="gv-station-count"></span></button></div>
 <main class="gv-scroll chat-viewport soft-scroll" tabindex="0" aria-label="群聊记录"><div class="gv-messages shared-chat-messages" role="log" aria-live="polite"></div><section class="gv-working" aria-label="正在工作的成员" hidden></section></main>
 <footer class="gv-composer"><div class="gv-mention" role="listbox" aria-label="点名成员" hidden></div><textarea rows="1" aria-label="发到群里" placeholder="发到群里，@ 点名"></textarea><button type="button" class="gv-send" aria-label="发送" title="发送 (Enter)">${SVG.send}</button></footer>
 <aside id="group-members" class="gv-station" role="dialog" aria-label="群成员" hidden><div class="gv-menu-tools"><span class="gv-face"></span><h3></h3><button type="button" class="gv-manage">编辑群聊</button><button type="button" class="gv-icon gv-station-close" aria-label="收起群成员">${SVG.close}</button></div><div class="gv-station-body soft-scroll"></div></aside>`;
 const leaveGroup=onBack||(()=>navigation.open('contacts-view','联系人'));
 $('view-content').append(page);navigation.register('group-view',{onBack:leaveGroup});
 const q=s=>page.querySelector(s),input=q('textarea'),list=q('.gv-messages'),scroll=q('.gv-scroll'),working=q('.gv-working'),station=q('.gv-station'),mention=q('.gv-mention');
 const mentionGlide=hoverGlide(mention,'.gv-pick',{doc});
 let current='',view=null,timer=0,closed=false,paused=false,epoch=0,composing=false,polling=null,follow=true,seq=0,messages=[],stationSig='',older=false,loadingOlder=null;
 const reading=mine=>!closed&&!paused&&mine===epoch;
 const historyReads=new Map();
 function lockOpening(value){
  input.readOnly=value;
  q('.gv-send').disabled=value||!current||draftState(current).sending;
 }
 function invalidateReads(){epoch++;clearTimeout(timer);timer=0;polling=null;loadingOlder=null;historyReads.clear();lockOpening(false);}
 function readHistoryPage(id,before){
  const key=id+':'+before;
  if(historyReads.has(key))return historyReads.get(key);
  const task=call({action:'group',id,before}).finally(()=>{if(historyReads.get(key)===task)historyReads.delete(key);});
  historyReads.set(key,task);return task;
 }
 // Drafts belong to their group; an unconfirmed send keeps its text and request id for an exact retry.
 const draftStates=new Map(),submitted=new Map();
 const readingPositions=new Map();let restorePosition=null;
 function draftState(id){let value=draftStates.get(id);if(!value){value={text:'',owner:'',pending:new Map(),sending:false,revision:'missing',sequence:0,saved:0,timer:0,writing:null,loaded:false,checkHistory:false};draftStates.set(id,value);}return value;}
 function dirty(id,delay=true){
  const state=draftState(id);state.sequence++;
  if(state.timer)clearTimeout(state.timer);state.timer=0;
  if(delay&&api.groupDraft)state.timer=setTimeout(()=>{state.timer=0;void flushDraft(id).catch(e=>onError('群聊草稿未保存，当前输入仍保留：'+e.message));},280);
 }
 function setDraft(id,text,{delay=true,edited=false}={}){
  const state=draftState(id);if(state.text===text&&!(edited&&state.owner))return;
  state.text=text;state.owner='';dirty(id,delay);
 }
 async function loadDraft(id,mine,refresh=false){
  const state=draftState(id);
  if(!api.groupDraft||state.loaded&&(!refresh||state.sending||state.writing||state.saved<state.sequence)){state.loaded=true;return state;}
  const sequence=state.sequence;let result;
  try{result=await api.groupDraft({action:'load',id});}catch(e){if(!reading(mine))return;throw e;}
  if(!reading(mine))return;
  if(!result?.ok||typeof result.text!=='string'||!result.revision)throw Error(result?.error||'群聊草稿读取失败');
  if(state.sequence!==sequence)return state;
  state.revision=result.revision||'missing';state.loaded=true;
  if(refresh){for(const request of state.pending.keys())submitted.delete(id+':'+request);state.pending.clear();}
  state.text=result.text||'';state.owner=result.owner||'';
  for(const record of result.pending||[]){
   const entry={group:id,request_id:record.request_id,text:record.message,at:record.at,after:record.after,delivery:'unknown'};
   state.pending.set(entry.request_id,entry);submitted.set(id+':'+entry.request_id,entry);
  }
  state.checkHistory=state.pending.size>0;
  return state;
 }
 // The local write may finish before its IPC response is lost. Accept the
 // stored revision only if it represents this entire edit, including retries.
 function matchesWrite(latest,write){
  if(!latest?.ok||!latest.revision||latest.text!==write.text||(latest.owner??'')!==write.owner)return false;
  const entries=latest.pending??[];
  return Array.isArray(entries)&&entries.length===write.pending.length&&entries.every((row,i)=>{
   const other=write.pending[i];
   return row?.request_id===other.request_id&&row.message===other.message&&row.after===other.after&&row.at===other.at;
  });
 }
 async function flushDraft(id){
  const state=draftState(id);if(state.timer){clearTimeout(state.timer);state.timer=0;}
  if(state.writing){await state.writing;return flushDraft(id);}
  if(!api.groupDraft||state.saved>=state.sequence)return;
  const sequence=state.sequence;
  const pending=[...state.pending.values()].map(({request_id,text,after,at})=>({request_id,message:text,after,at}));
  const write={action:'save',id,text:state.text,owner:state.owner,pending,expected_revision:state.revision};
  const task=(async()=>{
   let result,uncertain,latest;
   try{result=await api.groupDraft(write);}catch(error){uncertain=error;}
   if(uncertain||result?.code==='GROUP_DRAFT_CONFLICT'){
    try{latest=await api.groupDraft({action:'load',id});}catch(error){throw uncertain||error;}
    if(matchesWrite(latest,write)){
     state.revision=latest.revision;state.saved=sequence;return;
    }
    if(uncertain)throw uncertain;
   }
   // A peer may already have seen this post and saved its next draft. Only
   // the untouched, confirmed clear can yield to that newer revision.
   if(result?.code==='GROUP_DRAFT_CONFLICT'&&state.confirmedClear===sequence&&state.sequence===sequence){
    if(latest?.ok&&typeof latest.text==='string'&&latest.revision&&!latest.owner&&!latest.pending?.length&&
       state.sequence===sequence&&(current!==id||!input.value)){
     state.text=latest.text;state.revision=latest.revision;state.saved=sequence;
     if(current===id&&state.text){input.value=state.text;autosize();}
     return;
    }
   }
   if(!result?.ok||!result.revision)throw Object.assign(Error(result?.error||'群聊草稿未保存'),{code:result?.code});
   state.revision=result.revision;state.saved=sequence;
  })().finally(()=>{if(state.writing===task)state.writing=null;});
  state.writing=task;await task;if(state.saved<state.sequence)await flushDraft(id);
 }
 async function flushDrafts(){
  if(current&&draftState(current).loaded)setDraft(current,input.value,{delay:false});
  await Promise.all([...draftStates.keys()].map(flushDraft));
 }
 const avatar=key=>key==='host'?(view?.initial_host_contact?store.avatar(view.initial_host_contact):roleIdentity(profile(),'matrix').avatar):store.avatar(key);
 const identity=member=>{
  if(!member)return roleIdentity(profile(),'matrix');
  if(member.key==='host'&&!view?.initial_host_contact)return {...roleIdentity(profile(),'matrix'),name:member.name||'Eyra'};
  const contact=store?.find?.(member.contact_id||member.key);
  return {...contactIdentity({...contact,name:member.name||contact?.name||'成员',ring:member.ring||contact?.ring||'orbit',role:member.role||contact?.role||'conversation'},avatar(member.key),profile())};
 };
 // AI-CHAIN: contacts.groups -> eyra.chat-column | 群聊复用聊天列
 const column=setupChatColumn(list,{getProfile:profile,workReaders:{
  readReceipt:p=>call({...p,action:'group_receipt',group_id:current,member_id:p.role,receipt_generation:p.generation}),
  readTerminal:p=>call({...p,action:'group_terminal_read',group_id:current,member_id:p.role,receipt_generation:p.generation})
 }}),chatSurface=bindChatSurface(page,profile);
 const refreshChatProfile=()=>{if(closed||paused)return;chatSurface.refresh();paintMessages(true);paintWorking();};
 doc.addEventListener('chat-profile-changed',refreshChatProfile);
 const participants=setupWorkParticipants(working,{getProfile:profile,fullMessages:true,retryMember:(member,attempt)=>call({action:'group_member_retry',id:current,session_id:member.session,member:member.key,generation:member.generation,attempt}),onInspect:m=>{if(m.session)void store.open(m.session).catch(report);}});
 let readingUntil=0,readingPointer=false;
 function rememberPosition(){
  if(!current||!navigation.is('group-view')||!view||restorePosition)return;
  if(follow){readingPositions.delete(current);return;}
  const anchor=serializeChatReading(captureChatReading(scroll));
  if(!anchor)return;
  const row=messages.find(m=>current+':'+(m.from==='user'&&m.request?m.request:m.seq)===anchor.row);
  readingPositions.set(current,{anchor,seq:row?.seq||messages[0]?.seq||0});
 }
 async function restorePositionInGroup(id,active){
  const saved=restorePosition;
  if(!saved)return;
  // A previously visible row may now be behind the newest history page.
  const preceding=[];let first=messages[0]?.seq,hasOlder=older;
  while(saved.seq&&first>saved.seq&&hasOlder){
   const page=await readHistoryPage(id,first);
   if(!active()||restorePosition!==saved)return;
   const rows=page.messages||[];
   if(page.id!==id||!rows.length||rows.at(-1).seq>=first)throw Error('未能读取上次浏览的群聊记录。');
   preceding.push(rows);first=rows[0].seq;hasOlder=page.has_older===true;
  }
  if(preceding.length){
   const rows=preceding.reverse().flat();
   messages=[...rows,...messages];older=hasOlder;receiveRows(id,rows);paintMessages(true);
  }
  restoreChatReading(scroll,saved.anchor);restorePosition=null;
 }
 scroll.addEventListener('wheel',event=>{if(!event.deltaY)return;restorePosition=null;readingUntil=performance.now()+700;if(event.deltaY<0)follow=false;},{passive:true});
 scroll.addEventListener('pointerdown',()=>{readingPointer=true;},{passive:true});
 const endReading=()=>{readingPointer=false;readingUntil=performance.now()+200;};
 doc.addEventListener('pointerup',endReading);doc.addEventListener('pointercancel',endReading);
 scroll.addEventListener('keydown',event=>{if(event.target.closest('input,textarea,select')||!['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(event.key))return;restorePosition=null;readingUntil=performance.now()+700;if(['PageUp','Home','ArrowUp'].includes(event.key))follow=false;});
 scroll.addEventListener('scroll',()=>{if(readingPointer){restorePosition=null;}if(!restorePosition&&(readingPointer||performance.now()<readingUntil))follow=scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<8;if(!restorePosition&&scroll.scrollTop<80)void loadOlder();},{passive:true});
 // Reading back: near the top, the page just older than the first message is put in front, keeping the view still.
 async function loadOlder(){
  if(closed||paused||!older||loadingOlder||!messages.length||!current||!navigation.is('group-view'))return;const request=Symbol('history'),mine=epoch,gid=current,first=messages[0].seq;loadingOlder=request;
  try{const value=await readHistoryPage(gid,first);if(!reading(mine)||gid!==current||!navigation.is('group-view')||messages[0]?.seq!==first)return;
   const page=(value.messages||[]).filter(m=>m.seq<first);older=value.has_older===true;if(!page.length)return;
   const height=scroll.scrollHeight;messages=[...page,...messages];receiveRows(gid,page);paintMessages(true,{prepend:true});scroll.scrollTop+=scroll.scrollHeight-height;}
  catch(e){if(reading(mine)&&gid===current&&navigation.is('group-view'))report(e);}finally{if(loadingOlder===request)loadingOlder=null;}
 }
 function settleEntry(entry,accepted){
  const {group:id,request_id}=entry,state=draftState(id);
  if(!state.pending.delete(request_id))return;
  // Clear only this request's timeout. Never erase a newer save failure.
  if(accepted&&typeof entry.dismissFailure==='function')entry.dismissFailure();
  const owned=state.owner===request_id;
  if(owned){
   state.owner='';
   if(accepted){state.text='';if(current===id){input.value='';autosize();}}
  }
  dirty(id);entry.delivery=accepted?'accepted':'unknown';
  if(accepted&&owned&&!state.pending.size)state.confirmedClear=state.sequence;
  if(!accepted)submitted.delete(id+':'+request_id);
 }
 function receiveRows(id,rows){
  const state=draftState(id);
  for(const msg of rows){
   if(msg.from!=='user'||!msg.request?.startsWith('user:'))continue;
   const entry=state.pending.get(msg.request.slice(5));
   if(entry&&msg.text!==entry.text)continue;
   if(entry)settleEntry(entry,true);
   submitted.delete(id+':'+msg.request.slice(5));
  }
 }
 // Search only pages between the visible history and the original send cursor.
 // Older receipts do not belong in the current viewport until the user scrolls.
 async function recoverOlder(id,snapshot,active){
  const state=draftState(id);
  let page=snapshot;
  while(active()&&page.has_older&&state.pending.size){
   const first=page.messages?.[0]?.seq;
   if(!first||![...state.pending.values()].some(e=>e.after<first-1))break;
   page=await readHistoryPage(id,first);
   if(!active())return;
   if(page.id!==id)throw Error('群聊回执归属已变化，请重新核对。');
   const rows=page.messages||[];
   if(!rows.length||rows.at(-1).seq>=first)throw Error('群聊历史页未更新，稍后重新核对发送记录。');
   receiveRows(id,rows);
  }
 }
  function paintMessages(fresh,{prepend=false}={}){
  // The live member owns its current failure. Preserve earlier system notes in history.
 const members=Array.isArray(view?.members)?view.members.filter(Boolean):[];
 const failures=new Set(members.filter(m=>workNeedsAttention(m)).map(m=>'result:'+m.session+':'+m.generation));
 const rows=messages.filter(m=>m.kind!=='system'||!failures.has(m.request)),seen=new Set(messages.map(m=>m.request));
  for(const [id,entry] of submitted)if(entry.group===current){
   if(seen.has('user:'+entry.request_id))submitted.delete(id);
   else rows.push({from:'user',text:entry.text,request:'user:'+entry.request_id,at:entry.at,delivery:entry.delivery});
  }
  column.visibility(true);
  if(fresh)column.paint(rows.map(msg=>{
   const member=members.find(m=>m.key===msg.from)||{key:msg.from,name:msg.name};
   return {id:current+':'+(msg.from==='user'&&msg.request?msg.request:msg.seq),from:msg.from==='user'?'user':'eyra',text:msg.text,at:msg.at,delivery:msg.delivery,system:msg.kind==='system',role:member.role||'conversation',identity:msg.from==='eyra'?roleIdentity(profile(),'matrix'):identity(member)};
  }).concat(members.flatMap(m=>(m.activity?.items||[]).filter(op=>op&&!op.hidden).map(op=>({
   id:[current,m.session,op.generation,op.id].join(':'),from:'eyra',role:m.role||'conversation',identity:identity(m),
   brief:true,operation:{...op,member:m.session,call_id:op.id,name:m.name},text:activityBrief(op)||activityLabel(op),at:op.started_at?new Date(op.started_at).toISOString():''
  })))).sort((a,b)=>(Date.parse(a.at)||0)-(Date.parse(b.at)||0)),{prepend});
  if(follow)scroll.scrollTop=scroll.scrollHeight;
 }
 function paintWorking(){
  const members=Array.isArray(view?.members)?view.members.filter(Boolean):[];
  page.dataset.working=String(members.some(m=>workingState(m.state)));
  participants.paint(members.map(m=>({...m,id:m.session||m.key,identity:identity(m),updated:Date.parse(m.updated||m.task_at)||0})),{key:current});
  if(follow)scroll.scrollTop=scroll.scrollHeight;
 }
 function paintHead(){
  const g=view;if(!g)return;
  page.setAttribute('aria-label',g.name||'群聊');
  q('.gv-menu-tools h3').textContent=g.name;
  paintCurrentFace();
  const busy=g.members.filter(m=>workingState(m.state)).length;q('.gv-station-button').dataset.busy=String(busy>0);q('.gv-station-count').textContent=busy?String(busy):'';
  q('.gv-station-button').setAttribute('aria-label',busy?'群成员 · '+busy+' 位成员在工作':'群成员');
  navigation.title(g.name);
 }
 function paintCurrentFace(){
  if(!view||station.hidden||!navigation.is('group-view'))return;
  const host=q('.gv-face'),group={name:view.name,members:view.members.filter(m=>m.key!=='host'||view.initial_host_contact)},photo=store.groupAvatar(view);
  if(host.firstElementChild)paintGroupFace(host.firstElementChild,group,avatar,photo);else host.append(groupFace(doc,group,avatar,40,photo));
 }
 function paintStation(){
  if(station.hidden||!view)return;const body=q('.gv-station-body');
  const notes=messages.filter(m=>m.kind==='note'||m.kind==='result'||m.kind==='system').slice(-30);
  const sig=JSON.stringify([current,view.members.map(m=>[m.key,m.name,m.state,m.task,m.session,m.error]),notes.map(n=>n.seq)]);if(sig===stationSig)return;stationSig=sig;
  const focusKey=doc.activeElement?.closest?.('.gs-member')?.dataset.key,focusAction=doc.activeElement?.dataset?.action;body.replaceChildren();
  for(const m of view.members){
   const row=el(doc,'div','gs-member');row.dataset.state=m.state;row.dataset.key=m.key;const face=createRoleRing(identity(m),{doc,state:workPhase(m)});
   const text=el(doc,'div','gs-text'),head=el(doc,'div','gs-head');head.append(el(doc,'b','',m.host?m.name+' · 主持':m.name),el(doc,'span','gv-chip',agentStateLabel(m.state)));
   head.firstElementChild.title=head.firstElementChild.textContent;
   text.append(head);
   if(workNeedsAttention(m)||m.task)text.append(el(doc,'small','',workNeedsAttention(m)?workText(m):m.task));
   const actions=el(doc,'div','gs-actions');
   if(['working','replying','queued','waiting_user'].includes(m.state)){const stop=el(doc,'button','gs-action','停止');stop.type='button';stop.dataset.action='stop';stop.onclick=async()=>{stop.disabled=true;try{await call({action:'group_stop',id:current,member:m.key});await poll();}catch(e){stop.disabled=false;report(e);}};actions.append(stop);}
   if(m.session){const open=el(doc,'button','gs-action','查看');open.type='button';open.dataset.action='open';open.onclick=()=>void store.open(m.session).catch(report);actions.append(open);}
   if(m.key!=='host'||view.initial_host_contact){const assign=el(doc,'button','gs-action','派活');assign.type='button';assign.dataset.action='assign';assign.onclick=()=>{showMembers(false);insertMention(m.name);};actions.append(assign);}
   row.append(face,text,actions);body.append(row);
  }
  if(notes.length)body.append(el(doc,'h4','','协作记录'));
  for(const msg of notes){const row=el(doc,'div','gs-note');row.dataset.kind=msg.kind;row.append(el(doc,'time','',clock(msg.at)),el(doc,'b','',msg.name),el(doc,'span','',msg.text.length>160?msg.text.slice(0,160)+'…':msg.text));body.append(row);}
  if(focusKey)body.querySelector('.gs-member[data-key="'+CSS.escape(focusKey)+'"] [data-action="'+focusAction+'"]')?.focus({preventScroll:true});
 }
 async function poll(initial){
  clearTimeout(timer);timer=0;if(closed||paused||input.readOnly||!current||!navigation.is('group-view'))return;if(polling)return;const mine=epoch,asked=current,request=Symbol('poll');polling=request;
  try{const value=initial??await call({action:'group',id:asked,after:seq});if(!reading(mine)||asked!==current||value.id!==current||!navigation.is('group-view'))return;view=value;
   const fresh=!seq;if(fresh){messages=value.messages;older=value.has_older===true;}else messages.push(...value.messages.filter(m=>m.seq>seq));
   seq=Math.max(seq,value.seq||0);receiveRows(asked,value.messages);
   paintMessages(true);
   paintHead();paintWorking();paintStation();
   const active=()=>reading(mine)&&asked===current&&navigation.is('group-view');
   if(restorePosition){await restorePositionInGroup(asked,active);if(!active())return;}
   const state=draftState(asked);
   if(state.checkHistory||(fresh&&state.pending.size)){
    state.checkHistory=true;
    await recoverOlder(asked,{has_older:older,messages},active);
    if(active()){state.checkHistory=false;paintMessages(true);}
   }
  }catch(e){
   if(!reading(mine)||asked!==current||!navigation.is('group-view'))return;
   const gone=e.message?.match(/群聊(?:不存在|已删除)/);
   if(!gone)report(e);
   else{
    current='';leaveGroup();
    if(onGroupGone)onGroupGone(gone[0]);else report(e);
    void store.refresh();
   }
  }
  finally{if(polling===request)polling=null;if(reading(mine)&&asked===current&&current&&navigation.is('group-view'))timer=setTimeout(poll,(view?.members||[]).some(m=>workingState(m.state))?900:2200);}
 }
 async function open(id,{reloadDraft=false}={}){
  if(closed||paused)return;invalidateReads();const mine=epoch;
  const previous=current,switching=previous!==id;
  // Keep the visible group, editor and send target together. A cached draft
  // still needs a fresh read; Enter must wait just like the send button.
  lockOpening(true);
  let saved,initial;
  try{
   if(switching&&previous&&draftState(previous).loaded){
    setDraft(previous,input.value,{delay:false});await flushDraft(previous);
    if(!reading(mine))return;
   }
   [saved,initial]=await Promise.all([
    loadDraft(id,mine,reloadDraft||switching||!navigation.is('group-view')),
    switching?call({action:'group',id,after:0}):null
   ]);
   if(!reading(mine))return;
   if(switching&&(initial?.id!==id||!Array.isArray(initial.messages)||!Array.isArray(initial.members)))
    throw Error('群聊信息未能核对，请重新打开。');
   // An IME commit or a delivery receipt can change the old draft during I/O.
   if(switching&&previous&&draftState(previous).loaded){
    setDraft(previous,input.value,{delay:false});await flushDraft(previous);
    if(!reading(mine))return;
   }
  }catch(e){
   if(!reading(mine))return;
   invalidateReads();
   if(previous&&navigation.is('group-view'))void poll();
   throw e;
  }
  if(switching){
   rememberPosition();
   current=id;seq=0;messages=[];older=false;view=null;stationSig='';column.clear();participants.paint([],{key:id});working.hidden=true;showMembers(false);
   mention.hidden=true;picks=[];pickIndex=0;
   restorePosition=readingPositions.get(id)||null;follow=!restorePosition;
  }else if(!navigation.is('group-view')){restorePosition=readingPositions.get(id)||null;follow=!restorePosition;}
  readingUntil=0;readingPointer=false;
  if(input.value!==saved.text)input.value=saved.text;
  autosize();
  navigation.open('group-view','群聊',{viewKey:'group:'+id});doc.body.dataset.groupId=id;
  lockOpening(false);
  await poll(initial);if(reading(mine)&&current===id&&navigation.is('group-view'))input.focus({preventScroll:true});
 }
 const viewChanged=()=>{
  if(navigation.is('group-view')){doc.body.dataset.groupId=current;void poll();return;}
  invalidateReads();delete doc.body.dataset.groupId;
  showMembers(false);mention.hidden=true;
 };
 const beforeViewChange=event=>{if(event.detail?.from==='group-view'&&event.detail.to!=='group-view')rememberPosition();};
 doc.addEventListener('workspace-view-before-change',beforeViewChange);
 doc.addEventListener('workspace-view-change',viewChanged);
 async function send(){
  const text=input.value.trim(),gid=current;
  if(closed||paused||input.readOnly||!navigation.is('group-view')||!text||composing||!gid)return;
  const state=draftState(gid);
  if(state.sending||!state.loaded)return;
  state.sending=true;q('.gv-send').disabled=true;
  setDraft(gid,input.value,{delay:false});
  // Editing detaches the composer from an uncertain post. A new message can
  // have identical text without being a retry of that earlier request.
  const prior=state.pending.get(state.owner);
  const entry=prior||{group:gid,text,request_id:crypto.randomUUID(),after:seq,at:new Date().toISOString()};
  const {request_id}=entry;
  entry.delivery='pending';state.pending.set(request_id,entry);state.owner=request_id;
  dirty(gid,false);submitted.set(gid+':'+request_id,entry);restorePosition=null;follow=true;paintMessages(true);
  let posted=false;
  try{
   if(api.groupDraft)await flushDraft(gid);
   if(!state.pending.has(request_id))return;
   posted=true;
   await call({action:'group_post',id:gid,text,request_id,after:entry.after});
   settleEntry(entry,true);
   if(current===gid)await poll();
  }catch(e){
   if(!posted&&!prior)settleEntry(entry,false);
   if(state.pending.has(request_id))entry.delivery='unknown';
   // A member dispatch failure can follow a committed user message.
   if(posted&&e.rejected)try{
    const actual=await call({action:'group',id:gid,after:entry.after});
    if(actual.id!==gid)throw Error('群聊回执归属已变化，请重新核对。');
    receiveRows(gid,actual.messages||[]);await recoverOlder(gid,actual,()=>state.pending.has(request_id));
    settleEntry(entry,false);
   }catch{}
   // Leaving for a different chat retains current for a later return.
   if(current===gid&&!closed&&!paused&&navigation.is('group-view')){
    paintMessages(true);
    const dismiss=report(e);
    if(state.pending.has(request_id))entry.dismissFailure=dismiss;
   }
  }finally{
   state.sending=false;
   if(current===gid&&!input.readOnly){q('.gv-send').disabled=false;if(!closed&&!paused&&navigation.is('group-view')&&(doc.activeElement===doc.body||doc.activeElement===q('.gv-send')))input.focus();}
  }
 }
 function autosize(){input.style.height='auto';input.style.height=Math.min(160,input.scrollHeight)+'px';}
 // @ picker: typing "@" lists members; Enter or click inserts the name.
 let picks=[],pickIndex=0;
 function insertMention(name){
  const start=input.selectionStart,typed=mention.hidden?null:/@([^\s@]*)$/.exec(input.value.slice(0,start));
  input.setRangeText('@'+name+' ',typed?start-typed[0].length:start,start,'end');
  if(current&&draftState(current).loaded)setDraft(current,input.value,{edited:true});
  mention.hidden=true;input.focus();autosize();
 }
 function syncMentionSelection(){
  const items=[...mention.children].filter(n=>n.classList.contains('gv-pick'));
  items.forEach((b,i)=>{
   const on=i===pickIndex;
   b.setAttribute('aria-selected',String(on));
   if(on)b.scrollIntoView({block:'nearest'});
  });
 }
 function paintMention(){
  const start=input.selectionStart,before=input.value.slice(0,start),match=/@([^\s@]*)$/.exec(before);
  if(!match||!view){mention.hidden=true;return;}
  const query=match[1].toLowerCase();picks=view.members.map(m=>({name:m.host?'主持':m.name,label:m.host?m.name+' · 主持':m.name,member:m})).filter(p=>p.name.toLowerCase().includes(query));
  if(!picks.length){mention.hidden=true;return;}pickIndex=Math.min(pickIndex,picks.length-1);
  mention.replaceChildren(...picks.map((p,i)=>{const b=el(doc,'button','gv-pick');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===pickIndex));const face=createRoleRing(identity(p.member),{doc});b.append(face,el(doc,'span','',p.label));b.onpointerdown=e=>e.preventDefault();b.onclick=()=>insertMention(p.name);return b;}));mention.hidden=false;mentionGlide.refresh();
 }
 input.addEventListener('input',()=>{autosize();if(current&&draftState(current).loaded)setDraft(current,input.value,{edited:true});pickIndex=0;paintMention();});
 input.addEventListener('compositionstart',()=>composing=true);input.addEventListener('compositionend',()=>{composing=false;paintMention();});
 input.addEventListener('blur',()=>setTimeout(()=>{mention.hidden=true;},120));
 input.addEventListener('keydown',event=>{
  if(event.isComposing||composing)return;
  if(!mention.hidden&&['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();pickIndex=(pickIndex+(event.key==='ArrowDown'?1:-1)+picks.length)%picks.length;syncMentionSelection();return;}
  if(!mention.hidden&&(event.key==='Enter'||event.key==='Tab')){event.preventDefault();insertMention(picks[pickIndex].name);return;}
  if(!mention.hidden&&event.key==='Escape'){event.preventDefault();event.stopPropagation();mention.hidden=true;return;}
  if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();void send();}
 });
 q('.gv-send').onclick=()=>void send();
 const membersButton=q('.gv-station-button');
 function showMembers(open,restore=false){
  station.hidden=!open;
  membersButton.setAttribute('aria-expanded',String(open));
  if(open){
   mention.hidden=true;paintCurrentFace();paintStation();
   q('.gv-station-close').focus({preventScroll:true});
  }else if(restore)membersButton.focus({preventScroll:true});
 }
 membersButton.onclick=()=>showMembers(station.hidden);
 q('.gv-station-close').onclick=()=>showMembers(false,true);
 const dismissMembers=event=>{
  if(!station.hidden&&!station.contains(event.target)&&!membersButton.contains(event.target))showMembers(false);
 };
 page.addEventListener('pointerdown',dismissMembers);
 page.addEventListener('focusin',dismissMembers);
 // Esc closes the station first; only a second Esc leaves the page.
 page.addEventListener('keydown',event=>{if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||station.hidden)return;event.preventDefault();event.stopPropagation();q('.gv-station-close').click();});
 function edit(original){
  if(!original)return;
  const gid=original.id;
  return groupDialog({doc,store,group:original,save:async patch=>{
   await call({action:'group_update',id:gid,...patch});await store.refresh();if(current===gid)await poll();
  },report,confirm,remove:async()=>{await call({action:'group_delete',id:gid});if(current===gid){current='';if(navigation.is('group-view'))leaveGroup();}await store.refresh();}});
 }
 q('.gv-manage').onclick=()=>{showMembers(false,true);edit(view);};
 function create(){
  const request_id=crypto.randomUUID();
  return groupDialog({doc,store,confirm,report,save:async patch=>{
   const group=await call({action:'group_create',request_id,...patch});
   await store.refresh();await open(group.id);
  }});
 }
 return {open,edit,create,paintCurrentFace,poll,flushDrafts,get current(){return current;},
  suspend(){if(closed||paused)return;paused=true;invalidateReads();column.visibility(false);},
  cancelOpening(){if(!navigation.is('group-view'))invalidateReads();},
  resume(){
   if(closed||!paused)return;
   paused=false;chatSurface.refresh();
   if(current&&navigation.is('group-view'))void open(current,{reloadDraft:true}).catch(report);
  },
  close(){if(closed)return;closed=true;paused=true;invalidateReads();void flushDrafts().catch(e=>onError('群聊草稿未保存，当前输入仍保留：'+e.message));column.close();chatSurface.close();doc.removeEventListener('chat-profile-changed',refreshChatProfile);doc.removeEventListener('workspace-view-change',viewChanged);doc.removeEventListener('workspace-view-before-change',beforeViewChange);participants.close();mentionGlide.close();doc.removeEventListener('pointerup',endReading);doc.removeEventListener('pointercancel',endReading);page.remove();},
 };
}

// A retry of one creation intent must query the same Core receipt, even when
// the first call committed but its reply failed. A new dialog owns a new intent.
export function groupDialog({doc=document,store,group,save,report=()=>{},confirm,remove=null}){
 const creating=!group?.id;
 const dialog=el(doc,'dialog','contact-editor group-editor');dialog.setAttribute('aria-label',creating?'新建群聊':'群成员');
 const shell=el(doc,'div','ce-shell');shell.tabIndex=-1;
 const head=el(doc,'header','ce-id'),faceHost=el(doc,'button','ge-face ce-avatar'),idtext=el(doc,'div','ce-idtext');
 faceHost.type='button';faceHost.title='更换群头像（点击或拖入图片）';faceHost.setAttribute('aria-label','更换群头像');
 const avatarCue=el(doc,'span','ce-avatar-cue');
 avatarCue.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H9l1.3-1.8a1.5 1.5 0 0 1 1.2-.6h1a1.5 1.5 0 0 1 1.2.6L15 6h2.5A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5Z"/><circle cx="12" cy="12.5" r="3"/></svg>';
 const picker=el(doc,'input');picker.type='file';picker.accept='image/png,image/jpeg,image/webp,image/gif,image/bmp';picker.hidden=true;
 const reset=el(doc,'button','ge-reset ce-secondary','恢复默认头像');reset.type='button';
 let draftPhoto,storedPhoto=group?store.groupAvatar(group):'',ticket=0,busyAvatar=false;
 const name=el(doc,'input','ce-name');name.maxLength=120;name.value=group?.name||'群聊';name.spellcheck=false;name.autocomplete='off';name.setAttribute('aria-label','群名');
 const count=el(doc,'span','ge-count');idtext.append(name,count,reset,picker);
 const close=iconButton(doc,'ce-close ui-icon-button','关闭',SVG.close);head.append(faceHost,idtext,close);
 const people=(store.people||store.contacts||[]).filter(c=>!c.program&&c.builtin!=='eyra');
 const chosen=new Set((group?.members||[]).filter(m=>m.key!=='host').map(m=>m.key));if(group?.initial_host_contact)chosen.add(group.initial_host_contact);
 const originalMembers=new Set(chosen),legacyHost=!creating&&!group.initial_host_contact;
 let hostContact=group?.host_contact||'';const initial=JSON.stringify([name.value,[...chosen].sort(),hostContact]);
 const hostLabel=el(doc,'div','ce-row ge-host-row'),hostButton=el(doc,'button','ce-pick ge-host'),hostText=el(doc,'span','ce-pick-text');hostButton.type='button';hostButton.setAttribute('aria-label','群聊主持');hostButton.setAttribute('aria-haspopup','listbox');hostButton.setAttribute('aria-expanded','false');hostButton.append(hostText);
 hostButton.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>');hostLabel.append(el(doc,'span','ce-label','主持'),hostButton);
 const hostMenu=el(doc,'div','ui-menu ge-host-menu soft-scroll');hostMenu.id='group-host-'+crypto.randomUUID();hostMenu.popover='auto';hostMenu.setAttribute('role','listbox');hostMenu.setAttribute('aria-label','群聊主持');
 const wrap=el(doc,'div','ge-members'),picks=el(doc,'div','ge-picks soft-scroll');picks.setAttribute('role','group');picks.setAttribute('aria-label','选择已有联系人');
 const search=el(doc,'input','ge-search');search.type='search';search.placeholder='搜索联系人';search.setAttribute('aria-label','搜索已有联系人');
 const empty=el(doc,'p','ge-empty','没有匹配的联系人');empty.hidden=true;
 const memberHead=el(doc,'div','ge-members-head'),memberBadge=el(doc,'span','ge-members-badge');
 memberBadge.setAttribute('role','status');
 memberHead.append(search,memberBadge);
 wrap.append(memberHead,picks,empty);
 const error=el(doc,'p','ce-error');error.hidden=true;error.setAttribute('role','alert');
 const fail=text=>{error.textContent=text;error.hidden=!text;};
 const CHECK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
 function hostOption(id,label,{available=true,detail=''}={}){
  const b=el(doc,'button','ce-option ge-host-option');b.type='button';b.dataset.contact=id;b.setAttribute('role','option');b.setAttribute('aria-selected',String(id===hostContact));b.disabled=!available;b.setAttribute('aria-disabled',String(!available));
  const text=el(doc,'span','ce-option-text');text.append(el(doc,'b','',label));if(detail)text.append(el(doc,'small','',detail));b.append(text);
  const mark=el(doc,'span','ce-option-mark');mark.innerHTML=id===hostContact?CHECK:'';b.append(mark);
  b.onclick=()=>{if(b.disabled||ok.disabled||!dialog.open)return;hostMenu.hidePopover();hostContact=id;fail('');paintHead();hostButton.focus({preventScroll:true});};return b;
 }
 function paintFace(){
  const members=people.filter(c=>chosen.has(c.id)).map(c=>({key:c.id,name:c.name})),draftFace={name:name.value.trim()||'群',members},photo=draftPhoto??storedPhoto;
  const existing=faceHost.querySelector('.group-face');
  if(existing)paintGroupFace(existing,draftFace,id=>store.avatar(id),photo);else faceHost.prepend(groupFace(doc,draftFace,id=>store.avatar(id),76,photo));
  if(!avatarCue.isConnected)faceHost.append(avatarCue);
  reset.hidden=!(draftPhoto===undefined?group?.has_avatar:draftPhoto);
 }
 const paintHead=()=>{
  const candidates=people.filter(c=>chosen.has(c.id));
  if(creating&&!chosen.has(hostContact))hostContact=candidates[0]?.id||'';
  const options=candidates.map(c=>{const available=creating||originalMembers.has(c.id);return hostOption(c.id,c.name,{available,detail:available?'':'保存成员后可设为主持'});});
  if(legacyHost)options.unshift(hostOption('','Eyra（已有主持）'));
  hostMenu.replaceChildren(...options);hostButton.disabled=!options.some(option=>!option.disabled);hostButton.dataset.empty=String(!options.length);
  const hostName=candidates.find(c=>c.id===hostContact)?.name||(hostContact===''&&legacyHost?'Eyra':group?.host_name);
  hostText.textContent=hostName||'先选择成员';
  paintFace();
  count.textContent=creating?'新建群聊':'编辑群聊';
  memberBadge.textContent='已选 '+chosen.size+' 位';
 };
 people.forEach((c,idx)=>{
  const b=el(doc,'button','ce-option ge-pick');b.type='button';b.setAttribute('role','checkbox');b.dataset.contact=c.id;b.dataset.search=(c.name+' '+(c.description||'')).toLowerCase();
  b.style.setProperty('--ge-delay',Math.min(idx,6)*14+'ms');
  const face=createRoleRing({role:c.role||'conversation',name:c.name,ring:c.ring||'orbit',avatar:store.avatar(c.id),glyph:''},{doc});
  const text=el(doc,'span','ce-option-text');text.append(el(doc,'b','',c.name),el(doc,'small','',c.description||(c.works?'工作型':'对话')));
  const act=el(doc,'span','ce-option-act');b.append(face,text,act);
  const paint=()=>{const on=chosen.has(c.id);b.setAttribute('aria-checked',String(on));act.innerHTML=on?CHECK:'';b.title=on?'取消选择 '+c.name:'选择 '+c.name;};
  b.onclick=()=>{if(ok.disabled||!dialog.open)return;if(group?.initial_host_contact===c.id)return fail('初始主持的群内会话需要保留');if(!creating&&hostContact===c.id)return fail('请先选择其他主持');if(chosen.has(c.id))chosen.delete(c.id);else{if(chosen.size>=30)return fail('一个群最多 30 位成员');chosen.add(c.id);}fail('');paint();paintHead();};
  paint();picks.append(b);
 });
 if(!people.length)picks.append(el(doc,'p','ge-empty','还没有联系人，添加联系人后即可邀请加入群聊。'));
 search.onkeydown=event=>{
  if(event.isComposing)return;
  if(event.key==='ArrowDown'){event.preventDefault();picks.querySelector('.ge-pick:not([hidden])')?.focus();}
  if(event.key==='Escape'&&search.value){event.preventDefault();event.stopPropagation();search.value='';search.oninput();}
 };
 search.oninput=()=>{const query=search.value.trim().toLowerCase();let count=0;for(const row of picks.querySelectorAll('.ge-pick')){row.hidden=!row.dataset.search.includes(query);if(!row.hidden)count++;}empty.hidden=!people.length||count>0;};
 const glide=hoverGlide(picks,'.ge-pick',{doc});
 picks.addEventListener('keydown',event=>{
  if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(event.key))return;
  const all=[...picks.querySelectorAll('.ge-pick:not([hidden])')],i=all.indexOf(doc.activeElement);
  if(i<0)return;
  const columns=all.length>1&&all[0].offsetTop===all[1].offsetTop?2:1;
  const delta={ArrowDown:columns,ArrowUp:-columns,ArrowLeft:-1,ArrowRight:1}[event.key];
  event.preventDefault();
  if(i+delta<0&&event.key==='ArrowUp'){search.focus();return;}
  all[Math.max(0,Math.min(i+delta,all.length-1))].focus();
 });
 const foot=el(doc,'footer','ce-foot'),footActions=el(doc,'div','ce-foot-actions');foot.append(error);
 let deleting=false;
 if(remove){const del=el(doc,'button','ce-delete','删除群聊');del.type='button';del.onclick=async()=>{if(deleting||ok.disabled||!dialog.open)return;deleting=true;del.disabled=ok.disabled=true;try{if(await confirm({doc,title:'删除「'+group.name+'」？',body:'正在工作的成员会停下，群聊记录归档保留。',action:'删除'})){await remove();dialog.close();}}catch(e){if(dialog.open)fail(String(e?.message||e));}finally{deleting=false;if(dialog.open){del.disabled=false;ok.disabled=false;}}};foot.append(del);}
 else foot.append(el(doc,'span','ge-foot-hint','至少选择 1 位成员'));
 const cancel=el(doc,'button','ce-secondary ce-cancel','取消');cancel.type='button';cancel.dataset.aidebug='group.cancel';const ok=el(doc,'button','ce-primary',creating?'创建':'保存');ok.type='button';footActions.append(cancel,ok);foot.append(footActions);
 shell.append(head,hostLabel,wrap,foot);dialog.append(shell,hostMenu);doc.body.append(dialog);
 const stopHost=setupChoicePopover(hostButton,hostMenu);
 hostButton.onclick=()=>{if(hostButton.disabled||ok.disabled||!dialog.open)return;if(hostMenu.matches(':popover-open'))return hostMenu.hidePopover();hostMenu.showPopover();positionMenu(hostMenu,hostButton);hostMenu.querySelector('[aria-selected=true]:not(:disabled),button:not(:disabled)')?.focus({preventScroll:true});};
 shell.addEventListener('scroll',()=>{if(hostMenu.matches(':popover-open'))positionMenu(hostMenu,hostButton);},{passive:true});
 // Enter keeps the name, Esc in the name puts it back; elsewhere Esc leaves.
 name.addEventListener('focus',()=>{name.dataset.before=name.value;});
 name.addEventListener('input',paintFace);
 name.addEventListener('blur',()=>{if(!name.value.trim())name.value=name.dataset.before?.trim()||'群聊';paintHead();});
 name.addEventListener('keydown',event=>{if(event.isComposing)return;if(event.key==='Enter'){event.preventDefault();event.stopPropagation();shell.focus();}else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();name.value=name.dataset.before??name.value;shell.focus();}});
 let leaving=false;
 async function leave(){
  if(leaving||deleting||ok.disabled)return;
  if(draftPhoto!==undefined||JSON.stringify([name.value.trim(),[...chosen].sort(),hostContact])!==initial){
   leaving=true;
   let sure=false;
   try{sure=await confirm({doc,title:'放弃未保存的修改？',body:'关闭后，这次的修改不会保留。',action:'放弃'});}
   finally{leaving=false;}
   if(!sure)return;
  }
  dialog.close();
 }
 close.onclick=cancel.onclick=()=>void leave();
 faceHost.onclick=()=>{if(!busyAvatar)picker.click();};
 async function importAvatarFile(file){
  if(!file||!dialog.open||ok.disabled)return;
  const stamp=++ticket,current=()=>dialog.open&&ticket===stamp;
  busyAvatar=true;faceHost.setAttribute('aria-busy','true');
  try{
   // AI-CHAIN: contacts.drawer -> ui.crop | group editor cropAvatarFile | appearance | appearance.crop
   const photo=await cropAvatarFile(file,{doc,current});
   if(photo&&current()){draftPhoto=photo;paintFace();fail('');}
  }catch(e){if(current())fail(e.message);}finally{if(current()){busyAvatar=false;faceHost.removeAttribute('aria-busy');faceHost.focus();}}
 }
 faceHost.addEventListener('dragover',e=>{if(e.dataTransfer?.types?.includes('Files')){e.preventDefault();faceHost.dataset.drop='true';}});
 faceHost.addEventListener('dragleave',()=>{delete faceHost.dataset.drop;});
 faceHost.addEventListener('drop',e=>{delete faceHost.dataset.drop;const f=e.dataTransfer?.files?.[0];if(f){e.preventDefault();void importAvatarFile(f);}});
 reset.onclick=()=>{++ticket;busyAvatar=false;faceHost.removeAttribute('aria-busy');draftPhoto=group?.has_avatar?'':undefined;paintFace();fail('');faceHost.focus();};
 picker.onchange=()=>{const file=picker.files?.[0];picker.value='';void importAvatarFile(file);};
 dialog.addEventListener('cancel',event=>{event.preventDefault();void leave();});
 dialog.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!event.isComposing){event.preventDefault();event.stopPropagation();void leave();}});
 ok.onclick=async()=>{
  if(ok.disabled||busyAvatar||!dialog.open)return;
  const n=name.value.trim()||'群聊';if(!chosen.size)return fail('至少选一位成员');
  if(hostMenu.matches(':popover-open'))hostMenu.hidePopover();
  const controls=[...dialog.querySelectorAll('button,input,select')].map(node=>({node,disabled:node.disabled}));for(const {node}of controls)node.disabled=true;
  const patch={};
  if(creating||n!==group.name)patch.name=n;
  if(creating||chosen.size!==originalMembers.size||[...chosen].some(id=>!originalMembers.has(id)))patch.members=[...chosen];
  if(creating||hostContact!==(group.host_contact||'')){patch.host_contact=hostContact;if(!creating)patch.expected_host_contact=group.host_contact||'';}
  if(draftPhoto!==undefined){patch.avatar=draftPhoto;if(!creating)patch.expected_avatar_rev=group.avatar_rev||0;}
  fail('');try{if(Object.keys(patch).length)await save(patch);dialog.close();}catch(e){if(dialog.open)fail(String(e?.message||e));else report(e);}finally{for(const {node,disabled}of controls)node.disabled=disabled;}
 };
 dialog.addEventListener('close',()=>{stopHost();glide.close();setTimeout(()=>dialog.remove(),320);},{once:true});
 paintHead();dialog.showModal();
 if(group?.has_avatar&&!storedPhoto)void store.loadGroupAvatar(group).then(picture=>{if(dialog.open&&picture?.rev===group.avatar_rev){storedPhoto=picture.url;paintFace();}});
 if(creating){name.focus({preventScroll:true});name.select();}else close.focus({preventScroll:true});
 return dialog;
}
