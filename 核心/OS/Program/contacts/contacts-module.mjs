// <AI-CHAIN v1>
// Map: ../../../文档/INDEX.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: mountContacts
// Impact: python -B scripts/code-atlas.py show Program/contacts/contacts-module.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {setupNavigation} from '../../Client/Desktop/ui/navigation.mjs';
import {setupContacts,createContactStore,confirmDialog,openGrowthProfile} from './contacts.mjs';
import {setupGroups} from '../../Client/Desktop/ui/groups.mjs';
import {createGrowthRoom} from './growth-room.mjs';
import {contactChatLayout} from '../../Client/Desktop/ui/chat-layout.mjs';
import {subscribeWindowTheme} from '../../Client/Desktop/ui/window-theme.mjs';

// AI-CHAIN: contacts.drawer -> contacts.groups | A detached room owns only its conversation. The native shell already owns window controls. | contacts
function mountTarget(api,navigation,target,options){
 if(!target)return setupContacts(api,navigation,options);
 const onBack=()=>void api.closeWindow();
 document.body.dataset.roomWindow=target.kind;
 if(target.kind==='growth'){
  const growthRoom=createGrowthRoom(api,document,{...options,navigation,onBack,onPerson:openGrowthProfile});
  return {growthRoom,flushDrafts:growthRoom.flushDraft,close:()=>growthRoom.destroy()};
 }
 const store=createContactStore(api,options);
 const groups=setupGroups(api,navigation,{...options,store,onBack,confirm:confirmDialog});
 const unsubscribe=store.subscribe(groups.paintCurrentFace);
 return {store,groups,flushDrafts:groups.flushDrafts,close(){unsubscribe();groups.close();store.close();}};
}
export function createDraftGuard({body,flushDrafts,onError,groupDraft}){
 let closing=null;
 function resume(id){
  if(closing?.id!==id)return;
  body.inert=closing.wasInert;closing=null;
 }
 return async event=>{
  if(event.type==='resume-drafts'){resume(event.id);return;}
  if(event.type!=='prepare-drafts')return;
  closing={id:event.id,wasInert:closing?closing.wasInert:body.inert};body.inert=true;
  let ok=false;
  try{await flushDrafts();ok=true;}catch(error){
   onError(error);
   resume(event.id);
  }
  try{
   const reply=await groupDraft({action:'prepared',id:event.id,ok});
   if(reply?.ok===false)resume(event.id);
  }catch{resume(event.id);}
 };
}
export async function mountContacts(api){
 document.body.classList.add('contacts-module');
 const navigation=setupNavigation();
 document.addEventListener('workspace-modal-change',event=>void api.modalSurface({open:event.detail.open}));
 const banner=document.getElementById('notice');
 let goneTimer=0,noticeVersion=0;
 function clearGroupGone(){
  if(!goneTimer)return;
  window.clearTimeout(goneTimer);goneTimer=0;
  banner.hidden=true;banner.textContent='';delete banner.dataset.groupGone;
 }
 function notice(text){
  clearGroupGone();banner.textContent=text;banner.hidden=false;
  const stamp=++noticeVersion;
  return ()=>{if(stamp===noticeVersion){banner.hidden=true;banner.textContent='';}};
 }
 function onGroupGone(text){
  // Only the temporary directory notice owns this timer. Never replace
  // or dismiss a draft/save error on behalf of a room that disappeared.
  if(!navigation.is('contacts-view')||(!banner.hidden&&!goneTimer))return;
  notice(text);banner.dataset.groupGone='true';
  goneTimer=window.setTimeout(clearGroupGone,2400);
 }
 let profile={},contacts,roomState='',lastScope='';
 const theme=subscribeWindowTheme(api,document.body,{chat:contactChatLayout,onProfile:value=>{
  profile=value;
  if(contacts){contacts.refreshAppearance?.();document.dispatchEvent(new Event('chat-profile-changed'));}
 }});
 const [descriptor]=await Promise.all([api.describe(),theme.refresh().catch(error=>notice(error.message))]);
 const chatTarget=descriptor.chatTarget;
 let mounting=!!chatTarget,wasVisible=chatTarget?descriptor.visible:undefined;
 contacts=mountTarget(api,navigation,chatTarget,{profile:()=>profile,onError:notice,onGroupGone,onColumnChange:clearGroupGone,onRoomState:state=>{roomState=state;syncFocus();}});
 function syncFocus(roomMounted=false){
  if(mounting)return;
  const visible=document.body.dataset.visible!=='false';
  const scope=visible&&navigation.is('group-view')?{kind:'group',id:contacts.groups.current}:
   visible&&navigation.is('growth-room-view')&&roomState==='live'?{kind:'growth'}:{kind:'contacts'};
  const key=scope.kind+(scope.id||'');
  if(key===lastScope)return;
  lastScope=key;void api.sessionFocus?.(roomMounted?{...scope,roomMounted:true}:scope);
 }
 const stopDrafts=contacts.flushDrafts&&api.onDrafts(createDraftGuard({
  body:document.body,
  flushDrafts:()=>contacts.flushDrafts(),
  onError(error){
   const dismiss=notice(error.message);
   contacts.growthRoom?.trackDraftNotice(error,dismiss);
  },
  groupDraft:payload=>api.groupDraft(payload)
 }));
 const stopVisibility=api.onVisibility?.(({visible})=>{
  if(visible===wasVisible)return;
  wasVisible=visible;
  document.body.dataset.visible=String(visible);
  syncFocus();
  if(visible){
   contacts.store?.resume();contacts.groups?.resume();
   if(!mounting)void openTarget();
  }else{
   contacts.store?.suspend();contacts.groups?.suspend();
  }
 });
 // This native page owns contacts and groups only. Retire the unused home
 // surfaces after binding navigation so a layout theme cannot reveal or move
 // their dormant toolbar, composer and live avatar into the group page.
 for(const id of ['status-anchor','screen','bottom-bar','os-home','status-rail','activity-orbits'])document.getElementById(id)?.remove();
 document.addEventListener('workspace-view-change',()=>{
  clearGroupGone();syncFocus();
  if(!navigation.current)void api.closeWindow();
 });
 document.body.dataset.placement=descriptor.placement;
 const stopState=api.onState?.(s=>{document.body.dataset.placement=s.placement;});
 window.addEventListener('beforeunload',()=>{clearGroupGone();stopDrafts?.();stopVisibility?.();stopState?.();contacts.close();theme.close();},{once:true});
 async function openTarget(){
  try{
   if(chatTarget?.kind==='growth'){
    if(!contacts.growthRoom.isOpen)contacts.growthRoom.open();
   }else if(!navigation.current){
    // createContactStore already refreshes in the background. The room reads
    // its own draft and members without waiting on a second directory scan.
    if(chatTarget?.kind==='group')await contacts.groups.open(chatTarget.id);
    else navigation.open('contacts-view','联系人');
   }
  }catch(error){notice(error.message);}
 }
 await openTarget();
 mounting=false;
 if(chatTarget)syncFocus(true);
}
