// <AI-CHAIN v1>
// Map: ../../../文档/INDEX.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: SVG; check; contactIdentity; relativeTime; avatarFromFile; createContactStore; cleanupSummary; contactBusy; escapeCloses; ring; selfContact; selfFace; el; svgButton; stagger; arrowWalk; setupBioCard; setupContacts; confirmDialog; THINK_NAMES; EDITOR_SVG; setupContactEditor
// Impact: python -B scripts/code-atlas.py show Program/contacts/contacts.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {openPromptLibrary,promptLibraryCall} from '../../Client/Desktop/ui/prompt-library.mjs';
import {promptSections,joinPromptSections,editPromptSection} from '../../Client/Desktop/ui/prompt-sections.mjs';
import {tabKeyboard,positionMenu,positionContextMenu,setMenuAction,bindMenuKeys,syncProperty,syncAttribute} from '../../Client/Desktop/ui/interaction.mjs';
import {contactIdentity,createRoleRing,paintRoleRing,roleIdentity,RING_CHOICES,CONTACT_EFFECT_FIELDS,normalizeContactEffects,applyContactEffects} from '../../../../中枢/UI/role-identity.mjs';
import {createThoughtView} from '../../Client/Desktop/ui/thought-view.mjs';
import {createGrowthRoom} from './growth-room.mjs';
import {communityName,roomName} from './growth-people.mjs';
import {setupGroups,groupFace,paintGroupFace} from '../../Client/Desktop/ui/groups.mjs';
import {hoverGlide} from '../../Client/Desktop/ui/glide.mjs';
import {animateUI,motionAllowed,motionDuration,setNavigationLabel} from '../../Client/Desktop/ui/motion.mjs';
import {cropAvatarFile} from '../../../../中枢/UI/image-crop.mjs';
import {pickTheme} from '../../Client/Desktop/ui/theme-library.mjs';
import {ROTATION_PRESETS} from '../../Client/Desktop/ui/media-options.mjs';
import {setModelTooltip} from '../../Client/Desktop/ui/tooltip.mjs';
import {setupGlassSelects} from '../../Client/Desktop/ui/glass-select.mjs';
import {agentStateLabel} from '../../Client/Desktop/ui/work-selection.mjs';
import {compactLabel,compactPosition,compactValue,parseCompact} from '../../Client/Desktop/ui/model-context.mjs';
import {bindInboxReading} from './inbox-reading.mjs';
import {setupWorkspaceSlide} from '../../Client/Desktop/ui/workspace-slide.mjs';
// Contacts own one reusable private chat; archived sessions remain readable.
// Data comes only from workspace.conversation; this module owns no model state.
const SVG={
 menu:'<svg viewBox="0 0 24 24" aria-hidden="true"><path class="m1" d="M5 7.5h14"/><path class="m2" d="M5 12h14"/><path class="m3" d="M5 16.5h14"/></svg>',
 people:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.5" cy="8.5" r="3.2"/><path d="M3.8 19.2a5.7 5.7 0 0 1 11.4 0"/><path d="M15.6 5.6a3 3 0 0 1 0 5.8M17.6 13.9a5.7 5.7 0 0 1 2.9 5.3"/></svg>',
 plus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
 close:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
 chevron:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
 chat:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17.5V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8.5Z"/><path d="M12 8v5M9.5 10.5h5"/></svg>',
 edit:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10Z"/><path d="m13.5 6.5 4 4"/></svg>',
 open:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>',
 search:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4.5 4.5"/></svg>',
 group:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8.5" cy="9" r="3"/><path d="M3.5 18.5a5 5 0 0 1 10 0"/><path d="M18 8v6M15 11h6"/></svg>',
};
const check=value=>{if(value?.ok===false)throw Object.assign(Error(value.error||'操作未完成'),{code:value.code,cleanup:value.cleanup,retryable:value.retryable});return value;};
export {contactIdentity};
export function relativeTime(value,now=Date.now()){
 const at=Date.parse(value||'');if(!Number.isFinite(at))return '';
 const s=Math.max(0,(now-at)/1000);if(s<60)return '刚刚';if(s<3600)return Math.floor(s/60)+' 分钟前';
 const d=new Date(at),today=new Date(now);if(d.toDateString()===today.toDateString())return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
 const y=new Date(now);y.setDate(y.getDate()-1);if(d.toDateString()===y.toDateString())return '昨天';
 return (d.getMonth()+1)+'/'+d.getDate();
}
const sessionTime = session => session.last?.at || session.activity || session.created || '';
const timestamp = value => Date.parse(value) || 0;
// Square centre crop to a 160px PNG data URL; Core re-validates type and size.
export function avatarFromFile(file,{doc=document,size=160}={}){return new Promise((resolve,reject)=>{
 if(!/^image\/(png|jpeg|webp|gif|bmp)$/.test(file?.type||''))return reject(Error('请选择一张图片'));
 const reader=new FileReader();reader.onerror=()=>reject(Error('无法读取这张图片'));
 reader.onload=()=>{const image=new Image();image.onerror=()=>reject(Error('无法读取这张图片'));image.onload=()=>{
  const side=Math.min(image.naturalWidth,image.naturalHeight),canvas=doc.createElement('canvas');canvas.width=canvas.height=size;
  const context=canvas.getContext('2d');context.imageSmoothingQuality='high';
  context.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,size,size);resolve(canvas.toDataURL('image/png'));};image.src=reader.result;};
 reader.readAsDataURL(file);
});}

export function createContactStore(api,{doc=document,onError=()=>{},initialContacts=[]}={}){
 const listeners=new Set(),avatars=new Map(),pending=new Map(),failed=new Map();let contacts=initialContacts,groups=[],timer,closed=false,paused=false,epoch=0,unsupported=false,busy=null,lastError='',loaded=false,groupsLoaded=false,groupsUnsupported=false,groupError='';
 let pictureFrame=0,lastList='',follow=null,visiblePeople=[],index=new Map();
 const call=p=>api.conversation(p).then(check);
 function reindex(){
  visiblePeople=contacts.filter(c=>!c.archived_contact);
  index=new Map();
  for(const c of contacts){index.set(c.id,c);for(const s of c.sessions||[])index.set(s.id,c);}
 }
 reindex();
 function avatarsChanged(){
  if(pictureFrame||closed||paused)return;
  const win=doc.defaultView;
  if(!win?.requestAnimationFrame){emit();return;}
  pictureFrame=win.requestAnimationFrame(()=>{pictureFrame=0;if(!closed&&!paused)emit();});
 }
 function cancelPictures(){
  if(pictureFrame)doc.defaultView.cancelAnimationFrame(pictureFrame);
  pictureFrame=0;
 }
 const announce=()=>{
  const win=doc?.defaultView;
  if(!closed&&win?.CustomEvent)win.dispatchEvent(new win.CustomEvent('os-tool-policy-changed',{detail:{source:'contact'}}));
 };
 const current=mine=>!closed&&!paused&&mine===epoch;
 const emit=()=>{const mine=epoch;for(const fn of listeners){if(!current(mine))return;try{fn(contacts);}catch(e){if(current(mine))onError(e.message);}}};
 async function avatarFor(contact,kind='contact'){
  if(closed||paused)return null;
  const id=contact.id,group=kind==='group',key=group?'group:'+id:id,rev=contact.avatar_rev||0,known=avatars.get(key);
  const latest=()=>group?groups.find(c=>c.id===id):index.get(id);
  const listed=()=>{const row=latest();return row?.avatar_rev===rev&&(!group||row.has_avatar);};
  if(!rev||(group&&!contact.has_avatar)){const row=latest();if(known&&(!row?.avatar_rev||group&&!row.has_avatar)){avatars.delete(key);avatarsChanged();}return {rev,url:''};}
  if(known?.rev===rev)return known;
  const queued=pending.get(key);if(queued?.rev===rev)return queued.promise;
  // A failed read is retried with backoff; the old picture stays until a new one arrives.
  const miss=failed.get(key);if(miss?.rev===rev&&Date.now()<miss.retry)return null;const mine=epoch,request={rev,promise:null};pending.set(key,request);
  const fromList=listed();
  const stillPending=()=>current(mine)&&pending.get(key)===request&&(!fromList||listed());
  request.promise=(async()=>{
   try{
    const value=await call({action:group?'group_avatar':'contact_avatar',id});if(!current(mine))return null;
    const picture={rev:value.avatar_rev??rev,url:value.avatar||''};if(picture.rev!==rev)return null;
    // Detail may already be newer than the polling snapshot. Return its image
    // to that editor without relabelling the list's independently cached state.
    if(latest()?.avatar_rev===rev){failed.delete(key);avatars.set(key,picture);avatarsChanged();}return picture;
   }catch(e){
    if(!stillPending())return null;
    const n=miss?.rev===rev?miss.n+1:1;
    // A contact can be deleted between the list and picture reads. Keep this
    // request pending during the shared refresh so it cannot retry itself.
    if(fromList&&n===1){
     await refresh();
     if(!stillPending())return null;
    }
    failed.set(key,{rev,n,retry:Date.now()+Math.min(60000,2000*2**n)});
    if(n===1)onError(e.message);
    return null;
   }
   finally{if(pending.get(key)===request)pending.delete(key);}
  })();return request.promise;
 }
 function refresh(){
  if(closed||paused||unsupported)return Promise.resolve();
  if(busy){
   // A write may finish while a stale list is in flight. Coalesce its readback.
   const pending=busy,token=epoch;
   if(!follow)follow=pending.then(()=>{if(follow&&current(token)){follow=null;return refresh();}});
   return follow;
  }
  clearTimeout(timer);timer=0;
  const mine=epoch,work=Promise.resolve().then(()=>current(mine)&&readLists(mine));
  busy=work;
  return work;
 }
 async function readLists(mine){
  try{const rows=await call({action:'contacts',include_archived:true});if(!current(mine))return;if(!Array.isArray(rows))throw Error('联系人列表不可用');
   // Only an explicit unsupported action means an old Core. Other failures
   // retain the last confirmed list and have their own visible recovery state.
   try{const value=await call({action:'groups'});if(!current(mine))return;if(!Array.isArray(value))throw Error('群聊列表格式无效');groups=value;groupsLoaded=true;groupsUnsupported=false;groupError='';}
   catch(e){if(!current(mine))return;if(e.code==='core_update_required'||e.code==='unknown_action'||e.code==='unsupported_action'||/^未知的(?:联系人|对话智能体|群聊)操作$/.test(e.message)){groups=[];groupsLoaded=true;groupsUnsupported=true;groupError='';}else{const message='群聊列表读取失败：'+String(e?.message||e);if(message!==groupError)onError(message);groupError=message;}}
   if(!current(mine))return;
   const next=JSON.stringify([rows,groups,groupsLoaded,groupsUnsupported,groupError]);
   loaded=true;lastError='';
   if(next!==lastList){
    lastList=next;contacts=rows;reindex();
    const keys=new Set([...rows.map(c=>c.id),...groups.map(g=>'group:'+g.id)]);
    for(const cache of [avatars,failed])for(const key of cache.keys())if(!keys.has(key))cache.delete(key);
    cancelPictures();emit();
   }
   for(const c of contacts)if(c.avatar_rev||avatars.has(c.id))void avatarFor(c);
   for(const g of groups)if(g.has_avatar||avatars.has('group:'+g.id))void avatarFor(g,'group');
  }
  catch(e){if(current(mine)){unsupported=e.code==='core_update_required'||/未知的(联系人|对话智能体)操作/.test(e.message);if(!unsupported&&e.message!==lastError){lastError=e.message;onError(e.message);}}}
  finally{
   if(current(mine)){
    busy=null;
    if(!unsupported)timer=setTimeout(refresh,doc.hidden?15000:2500);
   }
  }
 }
 const visibility=()=>{if(!doc.hidden)void refresh();};doc.addEventListener('visibilitychange',visibility);void refresh();
 return {
  get contacts(){return contacts;},get people(){return visiblePeople.slice();},get groups(){return groups;},get loaded(){return loaded;},get unsupported(){return unsupported;},get groupsLoaded(){return groupsLoaded;},get groupsUnsupported(){return groupsUnsupported;},get groupError(){return groupError;},
  avatar:id=>avatars.get(id)?.url||'',
  // Repaint keys: the revision changes with the picture, its length may not.
  avatarRev:id=>avatars.get(id)?.rev||0,
  loadAvatar:avatarFor,
  groupAvatar:g=>g?.has_avatar&&avatars.get('group:'+g.id)?.rev===g.avatar_rev?avatars.get('group:'+g.id).url:'',
  loadGroupAvatar:g=>avatarFor(g,'group'),
  find:id=>index.get(id),
  subscribe(fn){listeners.add(fn);fn(contacts);return ()=>listeners.delete(fn);},
  refresh,
  suspend(){if(closed||paused)return;paused=true;epoch++;busy=follow=null;cancelPictures();pending.clear();clearTimeout(timer);timer=0;},
  resume(){if(closed||!paused)return;paused=false;void refresh();},
  models:()=>call({action:'models'}),
  detail:id=>call({action:'contact',id}),
  async create(p){const v=await call({action:'contact_create',...p});announce();await refresh();return v;},
  async update(p){const v=await call({action:'contact_update',...p});announce();if(Object.hasOwn(p,'avatar'))avatars.delete(p.id);await refresh();return v;},
  async remove(id){const v=await call({action:'contact_delete',id});announce();await refresh();return v;},
  async eyraSession(name,requestId=crypto.randomUUID()){const v=await call({action:'eyra_session',name,request_id:requestId});await refresh();return v;},
  async deleteSession(id){try{return await call({action:'session_delete',id,request_id:crypto.randomUUID()});}finally{await refresh();}},
  async newSession(contactId,requestId=crypto.randomUUID(),reuseExisting=false){const v=await call({action:'session_create',contact_id:contactId,request_id:requestId,...(reuseExisting?{reuse_existing:true}:{})});if(reuseExisting)void refresh();else await refresh();return v;},
  open:(id,args={})=>api.conversationOpen({id,...args}).then(check),
  close(){if(closed)return;closed=true;paused=true;epoch++;busy=follow=null;cancelPictures();pending.clear();avatars.clear();failed.clear();clearTimeout(timer);doc.removeEventListener('visibilitychange',visibility);listeners.clear();},
 };
}
const sentences=new Intl.Segmenter('zh',{granularity:'sentence'});
export function inboxLastSentence(text=''){
 const line=String(text||'').trim().split(/\r?\n/).findLast(part=>part.trim())?.trim()||'';
 let last='';
 for(const item of sentences.segment(line))last=item.segment.trim()||last;
 return last;
}

export function cleanupSummary(session){
 const steps=session?.cleanup?.steps||[],done=steps.filter(s=>s.state==='completed').length;
 return steps.length?`待清理 · 已完成 ${done}/${steps.length}`:'待清理 · 可重试';
}
export const contactBusy=c=>!!c?.active||(c?.sessions||[]).some(s=>['queued','running'].includes(s.state));
function contactRingState(contact){
 const states=new Set([contact.program_session?.state,...(contact.sessions||[]).map(s=>s.state)]);
 return ['waiting_user','cancelling','running','queued'].find(state=>states.has(state))||(contact.active?'working':'idle');
}

// Esc closes our dialogs here, before the page-level Esc that navigates back.
export function escapeCloses(dialog){dialog.addEventListener('keydown',event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!event.isComposing){event.preventDefault();event.stopPropagation();dialog.close();}});return dialog;}
function ring(doc,identity,state='idle'){const node=createRoleRing(identity,{doc,state});node.classList.add('contact-ring');return node;}
const selfContact=Symbol('self');
function selfFace(doc,name,avatar,color){
 const face=el(doc,'span','cp-self-face');face.style.setProperty('--user-ring-color',color||'#e6e9f0');
 if(avatar){const img=doc.createElement('img');img.src=avatar;img.alt='';face.append(img);}
 else face.textContent=[...name][0];
 return face;
}
function el(doc,tag,cls,text){const node=doc.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;}
function svgButton(doc,id,label,icon,cls='quiet'){const b=el(doc,'button',cls);if(id)b.id=id;b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=icon;return b;}
// Rows enter one after another from where they will rest; only the first dozen wait.
function stagger(nodes,{x=0,y=6}={}){nodes.slice(0,14).forEach((node,i)=>animateUI(node,[{opacity:0,translate:x+'px '+y+'px'},{opacity:1,translate:'0 0'}],{kind:'enter',key:'stagger',delay:i*22,fill:'backwards'}));}
// Up/Down walks a list of focusable rows.
function arrowWalk(event,selector){
 if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return false;
 const rows=[...event.currentTarget.parentElement.closest('[role=list]')?.querySelectorAll(selector)||[]].filter(n=>!n.hidden),i=rows.indexOf(event.currentTarget);
 const next=rows[i+(event.key==='ArrowDown'?1:-1)];if(!next)return false;event.preventDefault();next.focus();next.scrollIntoView({block:'nearest'});return true;
}

// One shared floating card: hovering any avatar shows that role's introduction.
function setupBioCard(doc){
 const card=el(doc,'div','contact-bio');card.hidden=true;card.setAttribute('role','tooltip');doc.body.append(card);let timer=0,owner=null;
 function show(anchor,contact,extra=''){clearTimeout(timer);timer=setTimeout(()=>{
  owner=anchor;card.replaceChildren(el(doc,'strong','',contact.name||'智能体'));
  const tag=contact.created_by==='eyra'?'Eyra 创建':contact.created_by==='user'?'我创建':contact.pinned?'母体':'';if(tag)card.append(el(doc,'small','contact-bio-tag',tag));
  const text=contact.description||extra;if(text)card.append(el(doc,'p','',text));card.hidden=false;
  const r=anchor.getBoundingClientRect(),w=card.offsetWidth,h=card.offsetHeight;
  card.style.left=Math.min(innerWidth-w-12,r.right+10)+'px';card.style.top=Math.max(8,Math.min(innerHeight-h-8,r.top+r.height/2-h/2))+'px';card.dataset.show='true';
 },320);}
 function hide(anchor){clearTimeout(timer);if(anchor&&anchor!==owner)return;owner=null;card.dataset.show='false';timer=setTimeout(()=>{card.hidden=true;},160);}
 function bind(anchor,source,extra){const contact=typeof source==='function'?source:()=>source;anchor.addEventListener('pointerenter',()=>show(anchor,contact(),extra));anchor.addEventListener('pointerleave',()=>hide(anchor));anchor.addEventListener('focus',()=>show(anchor,contact(),extra));anchor.addEventListener('blur',()=>hide(anchor));}
 return {bind,hide:()=>hide(),close(){clearTimeout(timer);card.remove();}};
}

// AI-NODE: contacts.drawer | 汉堡抽屉与联系人 | #home-inbox | contacts.drawer, contacts.narrow, contacts.eyra-home
export function setupContacts(api,navigation,{doc=document,profile=()=>({}),onError=()=>{},onRoomState,onGroupGone,onColumnChange,confirm=null,home=null}={}){
 let isOpen=false;
 const $=id=>doc.getElementById(id),body=doc.body,win=doc.defaultView,store=createContactStore(api,{doc,onError}),bio=setupBioCard(doc);
 confirm=confirm||confirmDialog;
 const returnToGroups=home?()=>{if(!navigation.dismissSession?.())navigation.inbox();openPeople('groups');}:()=>navigation.open('contacts-view','联系人');
 const growthRoom=createGrowthRoom(api,doc,{navigation,profile,onRoomState,onPerson:openGrowthProfile,onPeople(){paintDrawer();paintPage();},onBack:returnToGroups});
 const report=e=>onError(String(e?.message||e).replace(/^Error invoking remote method '[^']+': (Error: )?/,''));
 // Dock: the session menu leads the row; creation belongs to Contacts.
 // Open, the menu travels to the sidebar's right edge and becomes its collapse button.
 const dock=$('desktop-dock');
 const menuButton=home?svgButton(doc,'dock-sessions','会话',SVG.menu,'quiet'):null;
 menuButton?.setAttribute('aria-controls','home-inbox');menuButton?.setAttribute('aria-expanded','false');
 const peopleButton=svgButton(doc,'dock-contacts','联系人',SVG.people,'quiet');peopleButton.insertAdjacentHTML('beforeend','<span class="dock-label">联系人</span>');peopleButton.setAttribute('aria-current','false');
 if(home)peopleButton.setAttribute('data-domain-child','');
 ($('browser-slot')||$('dock-home')||dock.lastElementChild)?.after(peopleButton);

 // The drawer belongs to the OS. It keeps its selection and scroll across every app.
 const drawer=el(doc,'aside','session-drawer');drawer.id='home-inbox';drawer.setAttribute('aria-label','会话');drawer.hidden=true;drawer.inert=true;
 const list=el(doc,'div','sd-list soft-scroll');list.dataset.aidebug='drawer.list';list.setAttribute('role','list');
 // 新会话入口复用联系人已有的会话；旧会话继续在「会话」中可读。
 const newButton=svgButton(doc,'sd-new','新建会话',SVG.plus,'quiet'),picker=el(doc,'div','sd-picker ui-menu soft-scroll');
 newButton.hidden=true;newButton.inert=true;newButton.setAttribute('aria-haspopup','menu');newButton.setAttribute('aria-expanded','false');picker.setAttribute('role','menu');picker.hidden=true;
 let drawerTab='sessions';const drawerPositions=new Map();
 const drawerTabs=el(doc,'div','sd-tabs'),drawerNotice=el(doc,'div','sd-notice'),drawerTitle=el(doc,'span','sd-title','会话');
 const choices=[['sessions','会话','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.6-4A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.5 10.5h7M8.5 14h4"/></svg>'],['people','联系人','<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>'],['groups','群聊',SVG.people]];
 function showDrawerTitle(id=drawerTab){
  const label=choices.find(entry=>entry[0]===id)[1];
  setNavigationLabel(drawerTitle,label);
 }
 drawerTitle.setAttribute('aria-hidden','true');
 drawerTabs.setAttribute('role','tablist');
 drawerTabs.setAttribute('aria-label','查看列表');tabKeyboard(drawerTabs);
 drawerNotice.hidden=true;drawerNotice.setAttribute('role','status');
 const drawerHead=menuButton?el(doc,'div','session-drawer-head'):null;
 if(drawerHead){
  for(const [id,label,icon] of choices){
   const button=svgButton(doc,'sd-tab-'+id,label,icon,'sd-tab');
   button.dataset.tab=id;button.removeAttribute('title');button.setAttribute('role','tab');button.setAttribute('aria-controls',drawer.id);
   button.setAttribute('aria-selected',String(id===drawerTab));button.tabIndex=id===drawerTab?0:-1;
   button.onclick=()=>selectDrawerTab(id);button.onpointerenter=button.onfocus=()=>showDrawerTitle(id);drawerTabs.append(button);
  }
  drawerTabs.onpointerleave=()=>showDrawerTitle();
  drawerTabs.onfocusout=e=>{if(!drawerTabs.contains(e.relatedTarget))showDrawerTitle();};
  drawer.setAttribute('role','tabpanel');drawer.setAttribute('aria-labelledby','sd-tab-sessions');list.setAttribute('aria-label','会话');
  drawerHead.hidden=true;drawerHead.append(newButton,drawerTitle,drawerTabs);dock.prepend(menuButton);$('status-anchor').before(drawerHead);
 }
 picker.popover='auto';drawer.append(list,drawerNotice,picker);if(home)body.append(drawer);
 const fixedContact=c=>!!(c?.program||c?.builtin);
 const drawerPeople=()=>store.people.filter(c=>!fixedContact(c));
 function closePicker(){if(picker.hidden)return;if(picker.matches(':popover-open'))picker.hidePopover();picker.hidden=true;newButton.setAttribute('aria-expanded','false');}
 const creations=new Map();let openIntent=0;
 const leaveSessionIntent=()=>{openIntent++;};
 const hideSessionIntent=()=>{if(doc.hidden){leaveSessionIntent();cancelChatActivation();}};
 doc.addEventListener('workspace-view-request',leaveSessionIntent);
 doc.addEventListener('visibilitychange',hideSessionIntent);
 // AI-CHAIN: contacts.drawer -> contacts.session | session_create + reuse_existing | contacts | contacts.session
 async function startSession(contact){
  closePicker();
  if(fixedContact(contact))return;
  const key='open:'+contact.id,intent=++openIntent;
  const entry=creations.get(key)||{request:crypto.randomUUID(),busy:false};
  entry.intent=intent;creations.set(key,entry);
  if(entry.busy)return;
  entry.busy=true;
  try{
   const s=await store.newSession(contact.id,entry.request,true);
   if(!s?.id)throw Error('尚未收到新会话编号，请重试。');
   creations.delete(key);
   if(entry.intent===openIntent)await openSession(s.id);
  }catch(e){if(entry.intent===openIntent)report(e);}
  finally{entry.busy=false;}
 }
 let pickerPainted='';
 function paintPicker(){
  if(picker.hidden)return;
  const people=drawerPeople(),sig=JSON.stringify([roleIdentity(profile()).ring,people.map(c=>[c.id,c.name,c.ring,store.avatarRev(c.id)])]);
  if(sig===pickerPainted)return;pickerPainted=sig;
  const focused=picker.contains(doc.activeElement)?doc.activeElement.dataset.contact:null;
  const pick=c=>{const b=el(doc,'button','sd-pick');b.type='button';b.setAttribute('role','menuitem');b.setAttribute('aria-label',c.name);b.dataset.contact=c.id;b.append(ring(doc,drawerIdentity(c),'idle'),el(doc,'span','',c.name));b.onclick=()=>void startSession(c);return b;};
  const create=el(doc,'button','sd-pick sd-create','＋  新建联系人');create.type='button';create.setAttribute('role','menuitem');create.onclick=()=>{closePicker();void editor.open();};
  const startGroup=el(doc,'button','sd-pick sd-create','＋  新建群聊');startGroup.id='sd-new-group';startGroup.type='button';startGroup.setAttribute('role','menuitem');startGroup.onclick=()=>{closePicker();groups.create();};
  picker.replaceChildren(...people.map(pick),create,...(drawerTab==='groups'?[startGroup]:[]));
  if(focused)([...picker.children].find(b=>b.dataset.contact===focused)||picker.querySelector('.sd-pick'))?.focus({preventScroll:true});
 }
 function positionPicker(){
  if(picker.hidden)return;
  positionMenu(picker,newButton,{gap:8});
 }
 function openPicker(){
  picker.hidden=false;pickerPainted='';paintPicker();picker.showPopover();positionPicker();newButton.setAttribute('aria-expanded','true');picker.querySelector('.sd-pick')?.focus({preventScroll:true});
 }
 picker.addEventListener('toggle',event=>{if(event.newState==='closed'&&!picker.matches(':popover-open'))closePicker();});
 win.addEventListener('resize',positionPicker);
 const stopPickerKeys=bindMenuKeys(picker,{items:()=>picker.querySelectorAll('[role=menuitem]')});
 newButton.onclick=event=>{event.stopPropagation();picker.hidden?openPicker():closePicker();};
 const dismissPicker=event=>{if(!picker.hidden&&!picker.contains(event.target)&&!newButton.contains(event.target))closePicker();};
 doc.addEventListener('pointerdown',dismissPicker);
 picker.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();closePicker();newButton.focus({preventScroll:true});}});
 // 右键删除：聊天和记忆一起删，先提醒。
 async function deleteSession(session,contact){
  const ok=await confirm({doc,title:session.deletion_pending?'继续清理这段会话？':'删除这段会话？',body:session.deletion_pending?cleanupSummary(session)+'。重试会继续清理剩余项目。':'这段会话的聊天记录和它的记忆会一起删除，不能恢复。联系人会保留，可以随时重新开始。',action:session.deletion_pending?'重试清理':'删除'});
  if(!ok)return;
  const wasCurrent=currentSession()===session.id,intent=openIntent;
  try{
   const result=await store.deleteSession(session.id);navigation.forgetConversation?.('conversation:'+session.id);
   // Deletion can settle after a new native open was requested, even while
   // the old conversation is still the visible surface.
   if(!wasCurrent||intent!==openIntent||currentSession()!==session.id)return;
   const next=result?.replacement?.id||(store.find(contact.id)?.sessions||[]).find(s=>s.id!==session.id)?.id;
   if(next)await openSession(next);else openEyra();
  }catch(e){report(e);}
 }
 function sessionMenu(event,session,contact){
  event.preventDefault();
  void api.conversationMenu({x:event.clientX,y:event.clientY,canDelete:true}).then(value=>{
   if(value==='detach')return store.open(session.id,{detached:true});
   if(value==='delete')return deleteSession(session,contact);
  }).catch(report);
 }
 const resumeButton=el(doc,'button','home-resume-session');resumeButton.id='home-resume-session';resumeButton.type='button';resumeButton.hidden=true;
 drawer.append(resumeButton);
 resumeButton.onclick=()=>{setDrawer(false);navigation.resume();};

 const drawerRows=new Map();
 let contactsClosed=false;
 const layoutKey='aieyra.drawer.layout.v1';
 function readLayout(){
  try{
   const saved=JSON.parse(win.localStorage.getItem(layoutKey));
   if(saved&&typeof saved==='object'&&!Array.isArray(saved))return saved;
  }catch{}
  return {};
 }
 let layout=readLayout();
 const section=(tab=drawerTab)=>{
  let l=layout[tab];
  if(!l||typeof l!=='object'||Array.isArray(l))l=layout[tab]={};
  for(const field of ['folders','rank','pins'])if(!Array.isArray(l[field]))l[field]=[];
  l.folders=l.folders.filter(f=>f&&typeof f==='object'&&!Array.isArray(f)&&typeof f.id==='string'&&typeof f.name==='string');
  if(!l.member||typeof l.member!=='object'||Array.isArray(l.member))l.member=Object.create(null);
  else if(Object.getPrototypeOf(l.member)!==null){
   const clean=Object.create(null);
   for(const [k,v] of Object.entries(l.member))if(typeof v==='string')clean[k]=v;
   l.member=clean;
  }
  return l;
 };
 function refreshLayout(){scheduleDrawer();if(navigation.is('contacts-view')){pagePainted='';paintPage();}}
 function commitLayout(){try{win.localStorage.setItem(layoutKey,JSON.stringify(layout));}catch(e){report(e);}refreshLayout();}
 function layoutChanged(event){if(event.key===layoutKey){layout=readLayout();refreshLayout();}}
 win.addEventListener('storage',layoutChanged);
 const folderMenu=el(doc,'div','sd-picker sd-context ui-menu');folderMenu.popover='auto';folderMenu.setAttribute('role','menu');drawer.append(folderMenu);
 let contextOrigin=null,parentMenu=null;
 function closeContext(){
  const owner=contextOrigin;
  folderMenu.hidePopover();
  if(owner?.isConnected)owner.focus({preventScroll:true});
 }
 const stopFolderKeys=bindMenuKeys(folderMenu,{items:()=>folderMenu.querySelectorAll('button'),onEscape:()=>parentMenu?parentMenu():closeContext()});
 folderMenu.addEventListener('keydown',event=>{
  if(event.isComposing||event.defaultPrevented)return;
  if(event.key==='ArrowRight'&&event.target.matches('[aria-haspopup=menu]')){event.preventDefault();event.target.click();}
  if(event.key==='ArrowLeft'&&parentMenu){event.preventDefault();parentMenu();}
  if(event.key==='Tab')folderMenu.hidePopover();
 });
 folderMenu.addEventListener('toggle',()=>{
  if(folderMenu.matches(':popover-open'))return;
  contextOrigin=parentMenu=null;folderMenu.replaceChildren();
 });
 function menuAt(x,y,options,restoreId=''){
  parentMenu=null;
  folderMenu.setAttribute('aria-label','操作');
  function paint(rows,initial){
   folderMenu.replaceChildren(...rows.map(([id,name,icon,action])=>{
    const b=el(doc,'button','sd-pick');
    b.dataset.aidebug=id;if(id==='folder.new')b.dataset.action='create-folder';
    b.type='button';b.setAttribute('role','menuitem');setMenuAction(b,icon,name);
    if(Array.isArray(action)){
     b.setAttribute('aria-haspopup','menu');
     b.onclick=()=>{
      parentMenu=()=>menuAt(x,y,options,id);
      folderMenu.setAttribute('aria-label',name);
      paint([['folder.back','返回','back',parentMenu],...action]);
     };
    }else b.onclick=()=>{if(id!=='folder.back')closeContext();action();};
    return b;
   }));
   if(!folderMenu.matches(':popover-open'))folderMenu.showPopover();
   positionContextMenu(folderMenu,x,y);
   const target=[...folderMenu.children].find(b=>b.dataset.aidebug===initial)||folderMenu.firstElementChild;
   target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',container:'nearest'});
  }
  paint(options,restoreId);
 }
 function askName(value,save){
  const d=el(doc,'dialog','ui-dialog sd-name-dialog');
  d.setAttribute('aria-label',value?'重命名分组':'新建分组');
  const form=el(doc,'form','sd-name-form'),head=el(doc,'header','sd-name-head');
  const title=el(doc,'h3','',value?'重命名分组':'新建分组');
  const close=svgButton(doc,'','关闭',SVG.close,'ui-icon-button sd-name-close');
  close.onclick=()=>d.close();
  head.append(title,close);
  const input=el(doc,'input','sd-name-input');
  input.value=value;input.maxLength=48;input.required=true;input.placeholder='输入分组名称';input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label','分组名称');
  const foot=el(doc,'footer','sd-name-actions');
  const cancel=el(doc,'button','ce-secondary','取消'),ok=el(doc,'button','ce-primary','保存');
  cancel.dataset.aidebug='folder.cancel';ok.dataset.aidebug='folder.save';cancel.type='button';cancel.onclick=()=>d.close();
  form.onsubmit=ev=>{ev.preventDefault();if(input.value.trim()){save(input.value.trim());d.close();}};
  foot.append(cancel,ok);
  form.append(head,input,foot);d.append(form);doc.body.append(d);escapeCloses(d);
  d.onclose=()=>d.remove();d.showModal();input.focus();input.select();
 }
 const supportsFolders=()=>drawerTab==='people';
 const teamId='aieyra-team',growthId='aieyra-growth';
 const fixedTeams=[
  {id:teamId,name:'艾拉团队',setting:'teamClosed'},
  {id:growthId,name:communityName,setting:'growthClosed'}
 ];
 const fixedFolder=id=>fixedTeams.some(team=>team.id===id);
 // Earlier workspaces left built-in records behind. Keep the data and hide only their program contacts.
 const currentPerson=c=>!['executor','workspace','iris','operations'].includes(c?.program);
 const teamRank=c=>{
  const order=['eyra','workstation','browser','link','center','center_lab','settings'];
  const rank=order.indexOf(c.program||c.builtin);
  return rank<0?order.length:rank;
 };
 const currentPeople=()=>store.people.filter(currentPerson).sort((a,b)=>teamRank(a)-teamRank(b));
 const personFolders=l=>l.folders.filter(f=>!fixedFolder(f.id)&&f.id!=='aieyra-work-team');
 function folderButton(key,cls='sd-folder'){
  const node=el(doc,'button',cls);node.type='button';node.dataset.key=key;
  const chev=el(doc,'span','sd-folder-chevron');chev.innerHTML=SVG.chevron;chev.setAttribute('aria-hidden','true');
  const name=el(doc,'span','sd-folder-name');
  node.append(chev,name);
  return {node,name};
 }
 const teamOf=entry=>entry?.team||(fixedContact(entry?.contact)?teamId:'');
 const teamMember=key=>teamOf(drawerRows.get(key));
 function newFolder(keys=[]){
  if(!supportsFolders()||keys.some(teamMember))return;
  const l=section();
  askName('',name=>{if(keys.some(teamMember))return;const id=crypto.randomUUID();l.folders.push({id,name});for(const k of keys)l.member[k]=id;commitLayout();});
 }
 function organize(items){
  const l=section(),allowFolders=supportsFolders(),rows=[...items],out=[],pinned=new Set(l.pins),ranks=new Map(l.rank.map((k,i)=>[k,i])),rank=k=>ranks.get(k)??Infinity;
  // Team membership follows the program identity, including on old layouts.
  let repaired=false;
  if(allowFolders)for(const entry of rows){
   const k=entry.node.dataset.key;
   if(Object.hasOwn(l.member,k)&&(teamOf(entry)||fixedFolder(l.member[k])||l.member[k]==='aieyra-work-team')){
    delete l.member[k];repaired=true;
   }
  }
  if(repaired)commitLayout();
  const membership=e=>!allowFolders?undefined:teamOf(e)||l.member[e.node.dataset.key]||undefined;
  rows.sort((a,b)=>Number(pinned.has(b.node.dataset.key))-Number(pinned.has(a.node.dataset.key))||rank(a.node.dataset.key)-rank(b.node.dataset.key));
  const teams=drawerTab==='people'?fixedTeams.filter(t=>t.id===growthId||rows.some(e=>teamOf(e)===t.id)).map(t=>({...t,closed:!!l[t.setting]})):[];
  const folders=allowFolders?[...teams,...personFolders(l)]:[];
  const children=new Map(folders.map(f=>[f.id,[]])),roots=[];
  for(const entry of rows){
   const k=entry.node.dataset.key,group=children.get(membership(entry));entry.node.draggable=!teamOf(entry);
   syncAttribute(entry.node,'data-pinned',pinned.has(k));
   if(group){syncAttribute(entry.node,'data-grouped',true);group.push(entry);}else{delete entry.node.dataset.grouped;roots.push(entry);}
  }
  const blocks=[];
  for(const f of folders){const key='folder:'+f.id;let entry=drawerRows.get(key);
   const members=children.get(f.id);
   if(!entry){
    entry=folderButton(key);drawerRows.set(key,entry);
   }
   entry.node.dataset.folder=f.id;
   syncProperty(entry.name,'textContent',f.name);
   const directory=f.id===growthId?growthRoom.directory:null;
   const count=directory?directory.members.length:members.length;
   entry.node.title=f.name+' · '+count+(directory?.more?'+':'')+' 人';
   if(directory){
    entry.node.dataset.growthTeam='true';
    entry.node.title=communityName+' · '+directory.summary;
    if(!entry.hint){entry.hint=el(doc,'small','sd-community-hint');entry.node.append(entry.hint);}
    syncProperty(entry.hint,'textContent',directory.hint);
    syncProperty(entry.hint,'hidden',!directory.hint);
   }
   syncAttribute(entry.node,'aria-expanded',!f.closed);syncAttribute(entry.node,'data-pinned',pinned.has(key));
   syncAttribute(entry.node,'data-team',fixedFolder(f.id));
   entry.node.onclick=()=>{
    const setting=fixedTeams.find(t=>t.id===f.id)?.setting;
    const wasClosed=!!(setting?l[setting]:f.closed);
    if(wasClosed){
     if(setting)l[setting]=false;else f.closed=false;
     expandingFolder=f.id;
     commitLayout();
     return;
    }
    const closingRows=drawerOrder.filter(r=>r.folderId===f.id).map(r=>r.node);
    const finish=()=>{if(setting)l[setting]=true;else f.closed=true;commitLayout();};
    if(!closingRows.length||!motionAllowed(doc)){finish();return;}
    entry.node.setAttribute('aria-expanded','false');
    if(entry.folding){entry.folding=false;for(const anim of entry.folds||[])anim?.cancel();entry.node.setAttribute('aria-expanded','true');return;}
    entry.folding=true;
    const anims=entry.folds=closingRows.slice(0,16).map((n,i)=>animateUI(n,[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -8px'}],{kind:'fast',key:'folder-fold',delay:i*12,fill:'forwards'}));
    const waits=anims.filter(Boolean).map(a=>a.finished);
    void Promise.allSettled(waits).then(()=>{
     if(contactsClosed||entry.folds!==anims)return;
     entry.folds=null;
     for(const a of anims)a?.cancel();
     if(entry.folding){entry.folding=false;finish();}
    });
   };
   for(const member of members)member.folderId=f.id;
   blocks.push([entry,...(f.closed?[]:members)]);
  }
  for(const row of roots)row.folderId='';
  blocks.push(...roots.map(row=>[row]));
  // Pin within the current level; a pinned child must not leave its folder.
  blocks.sort(([a],[b])=>Number(pinned.has(b.node.dataset.key))-Number(pinned.has(a.node.dataset.key)));
  for(const block of blocks)out.push(...block);
  items.splice(0,items.length,...out);
 }
 function showDrawerMenu(ev,x,y){
  if(ev.target.closest('[data-public-room],[data-growth-seat],[data-growth-more]')){ev.preventDefault();return;}
  if(ev.target.closest('.sd-context,.sd-picker'))return;ev.preventDefault();const l=section(),allowFolders=supportsFolders(),node=ev.target.closest('[data-key]'),key=node?.dataset.key,entry=drawerRows.get(key),id=node?.dataset.folder;
  contextOrigin=ev.target.closest('button,[tabindex]')||node||doc.activeElement;
  const choices=[],menuAction=(id,name,icon,fn,list=choices)=>list.push([id,name,icon,fn]);
  if(drawerTab==='sessions'){
   if(key&&!id){
    const on=l.pins.includes(key);
    menuAction(on?'drawer.unpin':'drawer.pin',on?'取消置顶':'置顶',on?'unpin':'pin',()=>{l.pins=on?l.pins.filter(x=>x!==key):[key,...l.pins];commitLayout();});
    if(entry?.session&&entry?.contact){
     menuAction('session.detach','独立窗口打开','detach',()=>void store.open(entry.session.id,{detached:true}).catch(report));
     menuAction('session.delete','删除会话','delete',()=>void deleteSession(entry.session,entry.contact));
    }
   }
   if(choices.length)menuAt(x,y,choices);
   return;
  }
  if(key){const on=l.pins.includes(key);menuAction(on?'drawer.unpin':'drawer.pin',on?'取消置顶':'置顶',on?'unpin':'pin',()=>{l.pins=on?l.pins.filter(x=>x!==key):[key,...l.pins];commitLayout();});}
  if(entry?.contact&&drawerTab==='people'&&!teamOf(entry)){
   menuAction('contact.edit','编辑资料','edit',()=>editor.open(entry.contact.id));
   menuAction('contact.chat','对话','chat',()=>startSession(entry.contact));
   if(!entry.contact.builtin&&!entry.contact.program)menuAction('contact.delete','删除联系人','delete',()=>void remove(entry.contact));
  }
  if(entry?.group)menuAction('group.edit','编辑群聊','edit',()=>groups.edit(entry.group));
  if(allowFolders&&id&&!fixedFolder(id)){menuAction('folder.rename','重命名','edit',()=>{const f=l.folders.find(f=>f.id===id);askName(f.name,name=>{f.name=name;commitLayout();});});menuAction('folder.dissolve','解散分组','delete',()=>{l.folders=l.folders.filter(f=>f.id!==id);l.pins=l.pins.filter(v=>v!==key);for(const k of Object.keys(l.member))if(l.member[k]===id){delete l.member[k];}commitLayout();});}
  if(allowFolders&&key&&!id&&!teamMember(key)){
   const currentFolder=l.member[key];
   if(currentFolder)menuAction('folder.move-out','移出分组','out',()=>{delete l.member[key];commitLayout();});
   const targets=personFolders(l).filter(f=>f.id!==currentFolder);
   if(targets.length)menuAction('folder.move','移动到','move',
    targets.map(f=>['folder.destination',f.name,'folder',()=>{if(!teamMember(key)){l.member[key]=f.id;commitLayout();}}]));
  }
  if(allowFolders)menuAction('folder.new','新建分组','add',()=>newFolder());
  if(drawerTab==='groups')menuAction('group.new','新建群聊','add',()=>groups.create());
  if(drawerTab==='people')menuAction('contact.new','新建联系人','add',()=>editor.open());
  if(choices.length)menuAt(x,y,choices);
 }
 drawer.addEventListener('contextmenu',ev=>showDrawerMenu(ev,ev.clientX,ev.clientY));
 drawer.addEventListener('keydown',ev=>{
  if(ev.defaultPrevented||ev.isComposing||!(ev.key==='ContextMenu'||ev.shiftKey&&ev.key==='F10')||!ev.target.closest('[data-key]'))return;
  const r=ev.target.getBoundingClientRect();showDrawerMenu(ev,r.left,r.bottom);
 });
 let dragKey='',dragTarget=null,mergeTimer=0,mergeReady=false,dropSide='before';
 function clearTarget(){win.clearTimeout(mergeTimer);mergeTimer=0;mergeReady=false;if(dragTarget)delete dragTarget.dataset.drop;dragTarget=null;}
 function endDrag(){if(dragKey){const src=drawerRows.get(dragKey)?.node;if(src)delete src.dataset.dragging;}clearTarget();dragKey='';delete body.dataset.drawerDragging;}
 list.addEventListener('dragstart',ev=>{
  const n=ev.target.closest('[data-key]');
  if(!n||n.dataset.folder||teamMember(n.dataset.key)){ev.preventDefault();return;}
  dragKey=n.dataset.key;n.dataset.dragging='true';body.dataset.drawerDragging='true';
  ev.dataTransfer.setData('application/x-aieyra-drawer',dragKey);ev.dataTransfer.effectAllowed='move';
 });
 function acceptsDrop(key,node){
  if(node?.dataset.publicRoom||key==='public:eyra-growth')return false;
  if(!supportsFolders())return true;
  if(teamMember(key))return false;
  return !node||!fixedFolder(node.dataset.folder)&&!teamMember(node.dataset.key);
 }
 drawer.addEventListener('dragover',ev=>{
  if(!dragKey)return;ev.preventDefault();ev.stopPropagation();ev.dataTransfer.dropEffect='move';
  const allowFolders=supportsFolders(),n=ev.target.closest('[data-key]'),k=n?.dataset.key;
  if(!acceptsDrop(dragKey,n)){clearTarget();ev.dataTransfer.dropEffect='none';return;}
  if(!n||k===dragKey){clearTarget();return;}
  if(n.dataset.folder){
   if(!allowFolders){clearTarget();return;}
   if(n!==dragTarget){clearTarget();dragTarget=n;n.dataset.drop='into';}
   return;
  }
  const rect=n.getBoundingClientRect(),ratio=rect.height>0?(ev.clientY-rect.top)/rect.height:.5;
  const mayMerge=allowFolders&&!teamMember(dragKey)&&!teamMember(k);
  const inCenter=mayMerge&&ratio>=.24&&ratio<=.76;
  const nextSide=ratio>.55?'after':'before';
  if(n!==dragTarget){
   clearTarget();dragTarget=n;dropSide=nextSide;n.dataset.drop=dropSide;
   if(mayMerge&&(inCenter||ev.clientY===0)){mergeTimer=win.setTimeout(()=>{mergeReady=true;if(dragTarget===n)n.dataset.drop='merge';},1000);}
   return;
  }
  if(mergeReady){
   if(!inCenter&&ev.clientY>0){win.clearTimeout(mergeTimer);mergeTimer=0;mergeReady=false;dropSide=nextSide;n.dataset.drop=dropSide;}
   return;
  }
  dropSide=nextSide;
  if(n.dataset.drop!==dropSide)n.dataset.drop=dropSide;
  if(inCenter&&!mergeTimer){mergeTimer=win.setTimeout(()=>{mergeReady=true;if(dragTarget===n)n.dataset.drop='merge';},1000);}
  else if(!inCenter&&ev.clientY>0&&mergeTimer){win.clearTimeout(mergeTimer);mergeTimer=0;}
 });
 drawer.addEventListener('dragleave',ev=>{if(!drawer.contains(ev.relatedTarget))clearTarget();});
 drawer.addEventListener('drop',ev=>{
  if(!dragKey)return;ev.preventDefault();ev.stopPropagation();
  const l=section(),allowFolders=supportsFolders(),n=ev.target.closest('[data-key]'),k=n?.dataset.key,from=dragKey,merge=allowFolders&&n===dragTarget&&mergeReady,side=dropSide;
  endDrag();
  if(k===from||!acceptsDrop(from,n))return;
  if(allowFolders&&n?.dataset.folder)l.member[from]=n.dataset.folder;
  else if(allowFolders&&k&&merge&&!teamMember(from)&&!teamMember(k)){newFolder([from,k]);return;}
  else{
   if(allowFolders){
    if(k&&l.member[k]&&!teamMember(from))l.member[from]=l.member[k];
    else delete l.member[from];
   }
   const visible=drawerOrder.map(e=>e.node.dataset.key).filter(v=>v!==from&&!v.startsWith('folder:'));
   l.rank=[...new Set([...visible,...l.rank.filter(v=>v!==from)])];
   const idx=k?l.rank.indexOf(k):-1;
   l.rank.splice(idx>=0?(side==='after'?idx+1:idx):visible.length,0,from);
  }
  commitLayout();
 });
 list.addEventListener('dragend',event=>{
  const id=dragKey;
  const bounds=drawer.getBoundingClientRect();
  const outside=event.clientX>bounds.right+6||event.clientX<bounds.left-6;
  endDrag();
  if(id&&outside&&event.dataTransfer?.dropEffect==='none')detachChat(id,event);
 });

 let resumeKey='',resumeAvatar='',drawerOrder=[],inChat=false,wantsDrawer=false,drawerFrame=0,expandingFolder='';

 if(home)try{wantsDrawer=win.localStorage.getItem('aieyra.sessions.open')==='1';}catch{}
 const slide=home?setupWorkspaceSlide(doc,api,report):null;
 const reading=home&&api.homeInboxReading?bindInboxReading(list,p=>api.homeInboxReading(p).then(check),{
  ready:()=>isOpen&&drawerTab==='sessions'&&store.loaded&&store.groupsLoaded&&!store.groupError,rows:()=>drawerOrder,onError:report
 }):null;
 const sidebarWidth=()=>Math.round(Math.min(320,Math.max(232,win.innerWidth*.24),win.innerWidth*.46));
 function layoutDrawer(instant=false){
  const width=sidebarWidth();
  drawer.style.setProperty('--sd-width',width+'px');
  drawerHead.style.setProperty('--sd-width',width+'px');
  slide.to(isOpen?width:0,{instant});
  positionPicker();
 }
 function selectDrawerTab(id){
  if(id===drawerTab)return;
  drawerPositions.set(drawerTab,list.scrollTop);
  endDrag();closePicker();bio.hide();drawerTab=id;showDrawerTitle();
  for(const tab of drawerTabs.children){
   const selected=tab.dataset.tab===id;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;
   if(selected){drawer.setAttribute('aria-labelledby',tab.id);list.setAttribute('aria-label',tab.getAttribute('aria-label'));}
  }
  paintDrawer();
  list.scrollTop=drawerPositions.get(id)||0;
  reading?.restore();
 }
 function settleDrawer(){
  if(isOpen||slide.x)return;
  drawer.hidden=true;newButton.hidden=true;drawerHead.hidden=true;
 }
 function setDrawer(open){
  if(!home||body.dataset.land==='core')return;
  wantsDrawer=!!open;
  if(!open){navigation.dismissSession?.();groups.cancelOpening();}
  try{win.localStorage.setItem('aieyra.sessions.open',wantsDrawer?'1':'0');}catch{}
  syncInbox();
 }
 function openPeople(tab='people'){
  selectDrawerTab(tab);
  setDrawer(true);
 }
 function closeDrawerFromKeyboard(event){
  if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||!isOpen||!picker.hidden||folderMenu.matches(':popover-open')||doc.querySelector('dialog:modal'))return;
  const active=doc.activeElement;
  if(!drawer.contains(active)&&!drawerHead.contains(active)&&active!==menuButton)return;
  event.preventDefault();setDrawer(false);
 }
 function focusChatFromInbox(){
  const input=$('message');(input&&!input.disabled?input:$('conversation'))?.focus({preventScroll:true});
 }
 function syncInbox(){
  if(!home)return;
  const available=(!!navigation.current||body.dataset.chatLayer==='true')&&body.dataset.land!=='core';
  const open=available&&wantsDrawer;

  const nextInChat=body.dataset.chatExpanded==='true'||body.dataset.chatClosing==='true';
  if(nextInChat&&!inChat){
   const fromInbox=drawer.contains(doc.activeElement);
   closePicker();
   if(open&&fromInbox&&body.dataset.chatExpanded==='true')queueMicrotask(()=>win.requestAnimationFrame(()=>{
    const active=doc.activeElement;
    if(navigation.current||body.dataset.chatExpanded!=='true'||!drawer.isConnected)return;
    if(active!==body&&!drawer.contains(active)&&!active?.matches('.chat-layer-fold'))return;
    focusChatFromInbox();
   }));
  }
  inChat=nextInChat;
  if(open===isOpen){if(open)scheduleDrawer();return;}
  if(!open){
   win.cancelAnimationFrame(drawerFrame);drawerFrame=0;
   leaveSessionIntent();void reading?.flush();
   if(available&&(drawer.contains(doc.activeElement)||drawerHead.contains(doc.activeElement)))menuButton.focus({preventScroll:true});
   closePicker();resumeButton.hidden=true;
  }else{
   drawer.hidden=false;newButton.hidden=false;drawerHead.hidden=false;
  }
  isOpen=open;drawer.inert=!open;drawerHead.inert=!open;newButton.inert=!open;
  body.classList.toggle('session-drawer-open',open);
  menuButton.setAttribute('aria-expanded',String(open));
  menuButton.setAttribute('aria-label',open?'收起会话':'会话');
  menuButton.title=open?'收起会话':'会话';
  layoutDrawer(!available);
  if(open){paintDrawer();void store.refresh();}
 }
 const resizeDrawer=()=>{if(isOpen||slide?.x)layoutDrawer(true);};
 const closeSessions=()=>{if(isOpen)setDrawer(false);};
 if(home)doc.addEventListener('workspace-close-sessions',closeSessions);
 const inboxState=home?new win.MutationObserver(syncInbox):null;
 if(home){
  // setupModuleDock owns the shared program drag and its cancellation.
  menuButton.setAttribute('aria-description','单击收放会话，拖离顶栏独立打开联系人，Esc 取消');
  menuButton.onclick=()=>setDrawer(!isOpen);
  doc.addEventListener('keydown',closeDrawerFromKeyboard,true);
  doc.addEventListener('workspace-slide-settled',settleDrawer);
  doc.addEventListener('workspace-chat-layer-change',syncInbox);
  doc.addEventListener('workspace-view-change',syncInbox);
  win.addEventListener('resize',resizeDrawer);
  win.addEventListener('os-scale',resizeDrawer);
  inboxState.observe(body,{attributes:true,attributeFilter:['data-chat-expanded','data-chat-closing','data-chat-layer','data-land']});
 }
 const currentSession=()=>navigation.is('conversation-view')?body.dataset.conversationId||'':'';
 const openEyra=()=>{leaveSessionIntent();navigation.showEyra();};
 async function openSession(id){leaveSessionIntent();try{await store.open(id);}catch(e){report(e);}}
 function summary(last,from,cls='sd-last'){const node=el(doc,'span',cls+' chat-text '+(from==='user'?'user-text':'eyra-text'),last);node.dataset.author=from==='user'?'user':'assistant';return node;}
 // ── 联系人会话抽屉：保留展开切换 + 滑动高亮光标 + 右侧界面随点击方向平滑滚动过渡 ──
 const sdCursor=el(doc,'span','sd-active-cursor');sdCursor.setAttribute('aria-hidden','true');list.append(sdCursor);
 let lastSelectedKey='',lastSelectedTop=0;
 function moveSessionCursor(row,animate=true){
  if(!row||!list.contains(row)){sdCursor.style.opacity='0';return;}
  const top=row.offsetTop,height=row.offsetHeight;
  sdCursor.style.opacity='1';
  sdCursor.style.height=height+'px';
  sdCursor.style.transform=`translate3d(0,${top}px,0)`;
  if(!animate)sdCursor.classList.add('no-motion');
  else sdCursor.classList.remove('no-motion');
 }
 function animateWorkspaceSwitch(direction=1){
  if(!navigation.current||!motionAllowed(doc))return;
  const target=$('view-surface');
  if(!target?.animate)return;
  const dy=direction>=0?26:-26;
  target.animate(
   [{opacity:.45,transform:`translate3d(0,${dy}px,0)`},{opacity:1,transform:'translate3d(0,0,0)'}],
   {duration:260,easing:'cubic-bezier(0.22,0.92,0.28,1)'}
  );
 }
 // A directory row disappears on navigation, unlike an inbox row. Keep the
 // first pointer click pending just long enough for a double click on it.
 let pendingClick=0,cancelPull=null,openingGroup=null;
 function cancelPointerChoice(){
  win.clearTimeout(pendingClick);pendingClick=0;
  cancelPull?.();
 }
 function cancelChatActivation(){
  cancelPointerChoice();
  if(openingGroup&&navigation.is('contacts-view')){openingGroup=null;groups.cancelOpening();}
 }
 async function selectDirectoryGroup(id){
  leaveSessionIntent();
  const token=openingGroup=Symbol();
  try{await groups.open(id);}
  catch(error){if(openingGroup===token)report(error);}
  finally{if(openingGroup===token)openingGroup=null;}
 }
 function escapeChatActivation(event){
  if(event.key!=='Escape'||event.isComposing||(!pendingClick&&!cancelPull&&!(openingGroup&&navigation.is('contacts-view'))))return;
  event.preventDefault();event.stopPropagation();cancelChatActivation();
 }
 function bindChatOpening(node,key,select,{inDrawer=false}={}){
  let gesture=null,dragged=false;
  const inDirectory=!inDrawer&&(key.startsWith('group:')||key==='public:eyra-growth');
  const alreadyDetached=!inDrawer&&!inDirectory&&directoryWindow;
  node.setAttribute('aria-description',alreadyDetached?'独立打开会话':inDirectory?'单击进入群聊，双击或拖出窗口独立打开':'单击快速对话，双击或拖出侧栏独立打开');
  function cancel(){
   if(!gesture)return;
   const {id}=gesture;gesture=null;dragged=true;cancelPull=null;
   delete node.dataset.pulling;
   if(node.hasPointerCapture(id))node.releasePointerCapture(id);
  }
  function outside(event){
   const bounds=(inDrawer?drawer:column).getBoundingClientRect();
   return event.clientX>bounds.right+4||event.clientX<bounds.left-4||
    !inDrawer&&(event.clientY<bounds.top-4||event.clientY>bounds.bottom+4);
  }
  node.onpointerdown=event=>{
   if(event.button!==0||event.isPrimary===false||event.target.closest('button'))return;
   if(inDrawer)cancelChatActivation();
   else if(inDirectory)leaveSessionIntent();
   gesture={id:event.pointerId,x:event.clientX,y:event.clientY};dragged=false;
   try{node.setPointerCapture(event.pointerId);cancelPull=cancel;}
   catch{gesture=null;}
  };
  node.onpointermove=event=>{
   if(gesture?.id!==event.pointerId)return;
   if(event.type==='pointermove'&&!(event.buttons&1)){cancel();return;}
   const dx=Math.abs(event.clientX-gesture.x),dy=Math.abs(event.clientY-gesture.y);
   if(Math.max(dx,dy)>8)dragged=true;
   if(dragged&&outside(event))node.dataset.pulling='true';
   else delete node.dataset.pulling;
  };
  node.onpointerup=event=>{
   if(gesture?.id!==event.pointerId)return;
   node.onpointermove(event);gesture=null;cancelPull=null;
   if(node.hasPointerCapture(event.pointerId))node.releasePointerCapture(event.pointerId);
   if(dragged&&outside(event))void detachChat(key,event);
   delete node.dataset.pulling;
  };
  node.onpointercancel=node.onlostpointercapture=event=>{if(gesture?.id===event.pointerId)cancel();};
  node.onclick=event=>{
   const skip=dragged&&event.detail>0;dragged=false;
   if(skip||event.detail>=2||event.target.closest('button'))return;
   if(!inDirectory||!event.detail){select();return;}
   pendingClick=win.setTimeout(()=>{
    pendingClick=0;
    if(navigation.is('contacts-view')&&node.isConnected&&!node.closest('[hidden],[inert]')&&body.dataset.visible!=='false')select();
   },280);
  };
  node.ondblclick=event=>{
   if(!alreadyDetached&&!event.target.closest('button')){event.preventDefault();cancelChatActivation();void detachChat(key);}
  };
  node.addEventListener('keydown',event=>{
   if(event.target===node&&event.shiftKey&&event.key==='Enter'){
    event.preventDefault();event.stopImmediatePropagation();void detachChat(key);
   }
  },true);
 }
 function createDrawerRow(key,face,onOpen,sessionId){
  const node=el(doc,'div','sd-row');node.dataset.key=key;node.tabIndex=0;node.setAttribute('role','listitem');
  const text=el(doc,'div','sd-text'),line=el(doc,'div','sd-line'),name=el(doc,'b','sd-name chat-name');
  const last=summary('','assistant');
  line.append(name);text.append(line,last);node.append(face,text);
  const select=()=>{
   const prevTop=lastSelectedTop,nextTop=node.offsetTop;
   const dir=nextTop>=prevTop?1:-1;
   lastSelectedKey=key;lastSelectedTop=nextTop;
   moveSessionCursor(node,true);
   const opening=onOpen();
   if(opening?.then)entry.opening=opening;
   win.requestAnimationFrame(()=>animateWorkspaceSwitch(dir));
  };
  if(sessionId||key==='public:eyra-growth'||key.startsWith('group:'))bindChatOpening(node,key,select,{inDrawer:true});
  else node.onclick=select;
  node.onkeydown=event=>{
   if(event.target!==node)return;
   if(event.key==='Enter'||event.key===' '){event.preventDefault();select();}
   else arrowWalk(event,'.sd-row:not([tabindex="-1"])');
  };
  face.setAttribute('aria-hidden','true');
  const entry={node,face,name,last,faceKey:'',at:'',sortTime:0};
  drawerRows.set(key,entry);
  return entry;
 }
 function lastText(session){if(session?.deletion_pending)return cleanupSummary(session);const last=session?.last;if(!last?.text)return session?.state&&!['idle','completed'].includes(session.state)?agentStateLabel(session.state):'';return (last.from==='user'?'你：':'')+last.text;}
 // Eyra is the same bare ring here as on Home, unless she has a picture.
 const eyraIdentity=()=>{const c=store.contacts.find(c=>c.builtin==='eyra'),e=c?contactIdentity(c,store.avatar(c.id)):roleIdentity(profile(),'matrix');return e.avatar?e:{...e,glyph:''};};
 // AI-CHAIN: contacts.drawer -> ui.halo | createRoleRing；联系人显式内圈覆盖外观默认 | appearance, contacts | appearance.halo
 const drawerIdentity=c=>contactIdentity(c,store.avatar(c.id),profile());
 function publicRoomFace(){
  const face=el(doc,'span','group-face');
  const icon=el(doc,'span','group-face-grid gr-room-icon');
  icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/><ellipse cx="12" cy="12" rx="10.5" ry="5.4" transform="rotate(-35 12 12)"/><path d="M4 9a8.5 8.5 0 0 1 10-5m6 11a8.5 8.5 0 0 1-10 5" stroke-linecap="round"/><circle cx="18" cy="6" r="2.2" fill="currentColor" stroke="none"/></svg>';
  face.append(icon);return face;
 }
 function groupNotice(cls){
  const node=el(doc,'p',cls,store.groupError||(store.groupsUnsupported?'当前版本不支持群聊':'正在读取群聊…'));
  if(store.groupError){node.setAttribute('role','alert');node.dataset.groupError='true';const retry=el(doc,'button','ce-secondary','重试');retry.type='button';retry.setAttribute('aria-label','重试群聊列表');retry.onclick=()=>void store.refresh();node.append(' ',retry);}
  return node;
 }
 function scheduleDrawer(){
  if(isOpen&&!drawerFrame)drawerFrame=win.requestAnimationFrame(()=>{drawerFrame=0;paintDrawer();});
 }
 const detaching=new Set();
 async function detachChat(key,point){
  const group=key.startsWith('group:'),growth=key==='public:eyra-growth';
  const route=growth?{kind:'growth'}:group?{kind:'group',id:key.slice(6)}:{id:key};
  if(detaching.has(key)||!growth&&!group&&!drawerRows.get(key)?.session&&!sessionsById.has(key))return;
  leaveSessionIntent();detaching.add(key);
  try{
   await drawerRows.get(key)?.opening;
   if(growth)await growthRoom.flushDraft();
   if(group&&groups.current===route.id)await groups.flushDrafts();
   const result=await api.conversationOpen({...route,detached:true,...(point?{x:point.screenX,y:point.screenY}:{})});
   check(result);
   if(home&&((growth&&navigation.is('growth-room-view'))||(group&&navigation.is('group-view')&&groups.current===route.id)))navigation.dismissSession?.();
  }catch(e){growthRoom.trackDraftNotice(e,report(e));}
  finally{detaching.delete(key);}
 }
 function paintDrawer(){
  if(!isOpen)return;
  const current=currentSession(),items=[],activityChanged=new Set();
  function update(entry,name,message,from,at,selected){
   const last=entry.message===message?entry.last.textContent:inboxLastSentence(message);
   entry.message=message;
   syncProperty(entry.name,'textContent',name);
   syncProperty(entry.last,'hidden',!last);
   syncProperty(entry.last,'textContent',last);
   const user=from==='user';
   syncProperty(entry.last,'className','sd-last chat-text '+(user?'user-text':'eyra-text'));
   syncAttribute(entry.last,'data-author',user?'user':'assistant');
   syncAttribute(entry.node,'aria-current',!!selected);
   if(at!==entry.at){
    activityChanged.add(entry);entry.at=at;entry.sortTime=timestamp(at);syncAttribute(entry.node,'data-at',at);
   }
   items.push(entry);
  }
  function agentRow(key,identity,onOpen,sessionId){
   const entry=drawerRows.get(key)||createDrawerRow(key,ring(doc,identity),onOpen,sessionId);
   const faceKey=JSON.stringify([identity.name,identity.role,identity.ring,identity.inner,identity.effects,identity.glyph]);
   if(faceKey!==entry.faceKey||entry.avatar!==identity.avatar){
    paintRoleRing(entry.face,identity,'idle',doc);entry.faceKey=faceKey;entry.avatar=identity.avatar;
   }
   return entry;
  }
  if(drawerTab==='people'){
   function personButton(entry,activate){
    const open=el(doc,'button','sd-person-open');open.type='button';
    open.append(entry.face,entry.name.closest('.sd-text'));
    open.onclick=activate;
    open.onkeydown=event=>arrowWalk(event,'.sd-person-open');
    entry.node.onclick=null;entry.node.tabIndex=-1;entry.node.classList.add('sd-person');
    entry.node.append(open);entry.openButton=open;
   }
   function person(id,identity,contact){
    const entry=agentRow('person:'+id,identity,()=>{});
    entry.contact=contact;
    if(!entry.openButton){
     const configure=()=>{leaveSessionIntent();void editor.open(entry.contact.id);};
     personButton(entry,configure);
     if(!teamOf(entry)){
      const actions=el(doc,'div','sd-person-actions');
      const edit=svgButton(doc,'','编辑资料',SVG.edit,'sd-person-edit');
      const talk=svgButton(doc,'','对话',SVG.chat,'sd-person-talk');
      edit.onclick=ev=>{ev.stopPropagation();configure();};
      talk.onclick=ev=>{ev.stopPropagation();void startSession(entry.contact);};
      actions.append(edit,talk);entry.node.append(actions);entry.editButton=edit;entry.talkButton=talk;
     }
    }
    const name=contact?.name||identity.name;
    syncAttribute(entry.openButton,'aria-label',teamOf(entry)?'配置 '+name:'查看 '+name+' 的资料');
    if(entry.editButton){
     syncAttribute(entry.editButton,'aria-label','编辑联系人 '+name);
     syncAttribute(entry.talkButton,'aria-label','与 '+name+' 对话');
    }
    if(teamOf(entry))syncAttribute(entry.node,'data-role-state',contact?.active?'busy':contact?.model_error?'unavailable':'ready');
    const summary=(contact?.active?'工作中':contact?.model_error?'需配置模型':'')||contact.description||'';
    update(entry,name,summary,'assistant','',false);
   }
   for(const c of currentPeople())person(c.id,drawerIdentity(c),c);
   const directory=growthRoom.directory;
   if(!section().growthClosed){
    for(const member of directory.members){
     const key='growth:member:'+member.id;
     const entry=drawerRows.get(key)||createDrawerRow(key,directory.face(member),()=>{});
     entry.team=growthId;
     if(!entry.openButton){
      personButton(entry,()=>growthRoom.openPerson(member.id,entry.openButton));
      entry.openButton.setAttribute('aria-haspopup','dialog');
     }
     directory.face(member,entry.face);directory.decorate(entry.node,member);
     const label=directory.label(member);
     update(entry,member.name,label,'assistant','',false);
     syncAttribute(entry.openButton,'aria-label',member.name+' · '+label);
     syncProperty(entry.openButton,'title',member.name+' · '+label);
    }
    if(directory.more){
     const key='growth:next';
     if(!drawerRows.has(key)){
      const node=el(doc,'button','sd-row','更多共创成员');
      node.type='button';node.dataset.key=key;node.dataset.growthMore='true';node.onclick=directory.expand;
      drawerRows.set(key,{node,team:growthId});
     }
     items.push(drawerRows.get(key));
    }
   }
  }
  if(drawerTab==='sessions')for(const c of store.contacts.filter(c=>!fixedContact(c))){
   const identity=drawerIdentity(c);
   for(const s of c.sessions||[]){
    const entry=agentRow(s.id,identity,()=>openSession(s.id),s.id);

    entry.session=s;entry.contact=c;
    update(entry,s.title||c.name,s.last?.tail||s.last?.text,s.last?.from,sessionTime(s),s.id===current);
   }
  }
  if(drawerTab==='groups'){
   const key='public:eyra-growth';
   const entry=drawerRows.get(key)||createDrawerRow(key,publicRoomFace(),growthRoom.open);
   entry.node.dataset.publicRoom='eyra';entry.node.draggable=false;
   update(entry,roomName,growthRoom.directory.summary,'assistant','',navigation.is('growth-room-view'));
   entry.sortTime=Number.MAX_SAFE_INTEGER;
  }
  if(drawerTab==='groups')for(const g of store.groups){
   const key='group:'+g.id;
   const photo=store.groupAvatar(g),entry=drawerRows.get(key)||createDrawerRow(key,groupFace(doc,g,id=>store.avatar(id),40,photo),()=>groups.open(g.id).catch(report));
   paintGroupFace(entry.face,g,id=>store.avatar(id),photo);syncAttribute(entry.face,'data-active',!!g.active);
   if(!entry.group){entry.node.classList.add('sd-groupchat');entry.node.dataset.group=g.id;}
   entry.group=g;
   update(entry,g.name||'群聊',g.last?.tail||g.last?.text,g.last?.from,sessionTime(g),navigation.is('group-view')&&groups.current===g.id);
  }
  // Keep the row, pointer capture and focused descendants across ordinary updates.
  if(drawerTab!=='people')items.sort((a,b)=>b.sortTime-a.sortTime);
  // The public room belongs to the product, never to a private folder or saved local order.
  const permanent=drawerTab==='groups'?items.shift():null;
  organize(items);
  if(permanent){
   const next=items.findIndex(entry=>entry.node.dataset.pinned!=='true');
   items.splice(next<0?items.length:next,0,permanent);
  }
  const notice=drawerTab==='groups'&&(store.groupError||store.groupsUnsupported||!store.groupsLoaded)?'group-status':
   !items.length?(drawerTab==='people'?(store.loaded?'暂无联系人':'正在读取联系人…'):drawerTab==='groups'?'暂无群聊':'暂无会话'):'';
  const noticeKey=[notice,store.groupError,store.groupsUnsupported,store.groupsLoaded].join('|');
  if(drawerNotice.dataset.state!==noticeKey){
   drawerNotice.dataset.state=noticeKey;drawerNotice.hidden=!notice;
   drawerNotice.replaceChildren(...(notice==='group-status'?[groupNotice('cp-empty')]:[notice]));
  }
  if(items.length!==drawerOrder.length||items.some((entry,i)=>entry!==drawerOrder[i])){
   const retained=new Set(items),focused=doc.activeElement,top=list.scrollTop;
   const viewport=list.getBoundingClientRect();
   let anchor,anchorY,returnFocus;
   if(top>1){
    // A conversation with new activity may jump to the head. Anchor to a
    // fully visible survivor so reordering does not change the reading position.
    for(const entry of drawerOrder){
     if(!retained.has(entry)||activityChanged.has(entry))continue;
     const rect=entry.node.getBoundingClientRect();
     if(rect.top>=viewport.bottom)break;
     if(rect.top>=viewport.top&&rect.bottom<=viewport.bottom){anchor=entry.node;anchorY=rect.top;break;}
     if(!anchor&&rect.bottom>viewport.top){anchor=entry.node;anchorY=rect.top;}
    }
   }
   if(list.contains(focused)){
    const oldIndex=drawerOrder.findIndex(entry=>entry.node.contains(focused));
    if(oldIndex>=0&&!retained.has(drawerOrder[oldIndex])){
     const neighbour=drawerOrder.slice(oldIndex+1).find(entry=>retained.has(entry))||
       drawerOrder.slice(0,oldIndex).findLast(entry=>retained.has(entry));
     returnFocus=neighbour?.node||items[0]?.node||newButton;
    }else returnFocus=focused;
   }
   const prevTops=motionAllowed(doc)?new Map(drawerOrder.map(e=>[e.node,e.node.getBoundingClientRect().top])):null;
   for(const [key,entry] of drawerRows){
    if(!retained.has(entry)){
     if(entry.team===growthId&&entry.face)growthRoom.directory.release(entry.face);
     entry.node.remove();drawerRows.delete(key);
    }
   }
   let previous=null;
   for(const {node} of items){
    const position=previous?previous.nextElementSibling:list.firstElementChild;
    if(position!==node){
     if(node.parentNode===list&&list.moveBefore)list.moveBefore(node,position);
     else list.insertBefore(node,position);
    }
    previous=node;
   }
   const expandedId=expandingFolder;expandingFolder='';
   drawerOrder=items;
   if(anchor)list.scrollTop+=anchor.getBoundingClientRect().top-anchorY;
   else list.scrollTop=top;
   if(prevTops&&prevTops.size){
    let expandIdx=0;
    for(const entry of items){
     const node=entry.node,beforeY=prevTops.get(node);
     if(expandedId&&entry.folderId===expandedId&&beforeY===undefined){
      animateUI(node,[{opacity:0,translate:'0 -10px'},{opacity:1,translate:'0 0'}],{kind:'enter',key:'folder-expand',delay:Math.min(expandIdx++,12)*20,fill:'backwards'});
     }else if(beforeY!==undefined){
      const dy=beforeY-node.getBoundingClientRect().top;
      if(Math.abs(dy)>1&&Math.abs(dy)<360)animateUI(node,[{translate:`0 ${dy}px`},{translate:'0 0'}],{kind:'enter',key:'drawer-shift'});
     }
    }
   }
   if(returnFocus&&doc.activeElement!==returnFocus&&!inChat)returnFocus.focus({preventScroll:true});
  }
  reading?.restore();
  const activeRow=items.find(e=>e.node.getAttribute('aria-current')==='true')?.node;
  if(activeRow){
   lastSelectedTop=activeRow.offsetTop;
   moveSessionCursor(activeRow,lastSelectedKey===activeRow.dataset.key);
   lastSelectedKey=activeRow.dataset.key||'';
  }else{
   moveSessionCursor(null,false);
  }
  const lastKey=navigation.lastChat?.viewKey?.replace(/^conversation:/,'');
  const saved=drawerRows.get(lastKey);
  resumeButton.hidden=drawerTab!=='sessions'||!saved||body.dataset.chatExpanded==='true';
  if(saved){
   const name=saved.name.textContent,key=JSON.stringify([lastKey,name,saved.faceKey]);
   if(resumeKey!==key||resumeAvatar!==saved.avatar){
    resumeButton.replaceChildren(saved.face.cloneNode(true),el(doc,'span','',name));
    resumeButton.setAttribute('aria-label','恢复 '+name+' 的会话');
    resumeKey=key;resumeAvatar=saved.avatar;
   }
  }
 }
 // ---------- Contacts page ----------
 // Retain list nodes and scroll positions; only populated sections take space.
 const page=el(doc,'section','contacts-page embedded-panel');page.id='contacts-view';page.setAttribute('aria-label','联系人');
 page.addEventListener('pointerdown',cancelChatActivation,true);
 page.addEventListener('keydown',event=>{
  if(event.key!=='Escape'&&!event.isComposing)cancelChatActivation();
 },true);
 win.addEventListener('blur',cancelChatActivation);
 doc.addEventListener('keydown',escapeChatActivation,true);
 const column=el(doc,'div','cp-column'),search=el(doc,'input','cp-search');search.type='search';search.placeholder='搜索会话、联系人和群聊';search.setAttribute('aria-label','搜索联系人');search.hidden=true;
 const searchButton=svgButton(doc,'','搜索',SVG.search,'cp-icon');
 searchButton.setAttribute('aria-expanded','false');searchButton.onclick=()=>{search.hidden=!search.hidden;searchButton.setAttribute('aria-expanded',String(!search.hidden));if(!search.hidden)search.focus();else{search.value='';paintPage();}};
 const grid=el(doc,'div','cp-columns'),lists=new Map(),tabs=el(doc,'div','cp-tabs');
 const narrowHeader=el(doc,'header','cp-narrow-head'),narrow=win.matchMedia('(max-width:760px)'),bookmarks=new Map();
 const directoryWindow=body.classList.contains('contacts-module');
 const singleColumn=()=>directoryWindow||narrow.matches;
 tabs.setAttribute('aria-label','联系人分类');tabKeyboard(tabs);narrowHeader.append(tabs);
 let selectedColumn='people';
 for(const [id,title] of [['sessions','会话'],['people','联系人'],['groups','群聊']]){
  const section=el(doc,'section','cp-section'),header=el(doc,'header','cp-section-head'),list=el(doc,'div','cp-list soft-scroll');
  section.dataset.column=id;section.id='cp-panel-'+id;
  const tab=el(doc,'button','cp-tab',title);
  tab.type='button';tab.dataset.column=id;tab.id='cp-tab-'+id;tab.setAttribute('role','tab');
  tab.setAttribute('aria-controls',section.id);tabs.append(tab);
  tab.onclick=()=>{
   if(selectedColumn===id)return;
   leaveSessionIntent();cancelChatActivation();
   selectedColumn=id;onColumnChange?.(id);pagePainted='';paintPage();
   animateUI(list,[{opacity:.35,translate:'0 5px'},{opacity:1,translate:'0 0'}],{kind:'fast',key:'contact-column'});
  };
  header.append(el(doc,'h3','cp-section-title',title));
  if(id==='people')header.append(searchButton);
  section.append(header);
  if(id==='people')section.append(search);
  list.setAttribute('role','list');list.setAttribute('aria-label',title);
  section.append(list);grid.append(section);lists.set(id,list);
 }
 column.append(narrowHeader,grid);page.append(column);$('view-content').append(page);navigation.register('contacts-view');
 const pageGlides=[...lists.values()].map(list=>hoverGlide(list,'.cp-row'));let pagePainted='';
 function arrangeColumns(){
  const active=doc.activeElement,from=active?.closest?.('.cp-section')?.dataset.column;
  if(singleColumn()&&from)selectedColumn=from;
  const section=lists.get('people').parentElement;
  const head=singleColumn()?narrowHeader:section.querySelector('header');
  const searchParent=singleColumn()?column:section;
  head.append(searchButton);
  searchParent.insertBefore(search,singleColumn()?grid:lists.get('people'));
  narrowHeader.hidden=!singleColumn();
  for(const [id,list] of lists){
   if(singleColumn()){list.parentElement.setAttribute('role','tabpanel');list.parentElement.setAttribute('aria-labelledby','cp-tab-'+id);}
   else{list.parentElement.removeAttribute('role');list.parentElement.removeAttribute('aria-labelledby');}
  }
  pagePainted='';paintPage();
  if(active&&[search,searchButton].includes(active))active.focus({preventScroll:true});
  else if(!singleColumn()&&tabs.contains(active)) (lists.get(selectedColumn).querySelector('.cp-row')||searchButton).focus({preventScroll:true});
 }
 peopleButton.onclick=()=>home?openPeople():navigation.open('contacts-view','联系人',{toggle:true});
 let groupReturn=null;
 function rememberGroupOrigin(event){
  const room=id=>id==='group-view'||id==='growth-room-view';
  if(room(event.detail.from)&&event.detail.to!=='contacts-view'){groupReturn=null;return;}
  if(event.detail.from!=='contacts-view')return;
  cancelPointerChoice();
  const origin=doc.activeElement?.closest?.('.cp-row');
  groupReturn=origin&&room(event.detail.to)?[origin,origin.nextElementSibling,origin.previousElementSibling]:null;
 }
 doc.addEventListener('workspace-view-before-change',rememberGroupOrigin);
 function updateContactsPage(){
  peopleButton.setAttribute('aria-current',navigation.is('contacts-view')||navigation.is('contacts-module-view')?'page':'false');
  if(!navigation.is('contacts-view'))return;
  pagePainted='';paintPage();stagger([...grid.querySelectorAll('.cp-row')]);
  if(groupReturn){
   const next=groupReturn.find(node=>node?.isConnected&&node.classList.contains('cp-row')&&!node.closest('[hidden]'));
   (next||lists.get('groups').querySelector('.cp-row')||searchButton).focus({preventScroll:true});
   groupReturn=null;
  }
 }
 doc.addEventListener('workspace-view-change',updateContactsPage);
 search.oninput=()=>paintPage();
 search.onkeydown=event=>{if(event.key==='ArrowDown'){event.preventDefault();grid.querySelector('.cp-section:not([hidden]) .cp-row')?.focus();}if(event.key==='Escape'){event.stopPropagation();searchButton.click();searchButton.focus();}};
 async function remove(c){
  if(c.builtin||c.program)return false;
  const ok=await confirm({doc,title:'删除「'+c.name+'」？',body:'它会从联系人和会话列表移除，正在进行的回复会停止。历史对话归档保留。',action:'删除'});
  if(!ok)return false;try{await store.remove(c.id);return true;}catch(e){report(e);return false;}
 }
 function contactRow({face,name,desc,summaryFrom=null,onOpen,actions=[],key,cls=''}){
  const node=el(doc,'div','cp-row '+cls);node.tabIndex=0;node.setAttribute('role','listitem');node.dataset.key=key;
  const text=el(doc,'div','cp-text');text.append(el(doc,'b','cp-name chat-name',name));if(desc)text.append(summaryFrom===null?el(doc,'span','cp-desc',desc):summary(desc,summaryFrom,'cp-desc'));
  const tools=el(doc,'div','cp-tools');for(const [label,icon,fn] of actions){const b=svgButton(doc,'',label,icon,'cp-tool');b.onclick=event=>{event.stopPropagation();fn();};tools.append(b);}
  node.append(face,text);if(actions.length)node.append(tools);
  const activate=event=>{if(!event.target.closest('button'))onOpen();};
  if(cls==='cp-group'||cls==='cp-session')bindChatOpening(node,key.replace(/^session:/,''),onOpen);
  else node.onclick=activate;
  node.onkeydown=event=>{if(event.target!==node)return;if(event.key==='Enter'){event.preventDefault();onOpen();}else if(!arrowWalk(event,'.cp-row')&&event.key==='ArrowUp'){event.preventDefault();(search.hidden?searchButton:search).focus();}};
  return node;
 }
 const peopleRows=new Map(),sessionsById=new Map(),groupsById=new Map();
 let pressedAction=null,sortPending=false,sortTimer;
 function rememberPress(event){
  const row=event.target.closest('.cp-row');
  if(event.button===0&&event.isPrimary&&row)pressedAction={pointer:event.pointerId,row};
 }
 function finishPress(event){
  if(!pressedAction||(event.type!=='blur'&&event.pointerId!==pressedAction.pointer))return;
  pressedAction=null;
  if(sortPending){
   sortPending=false;
   // Let Chromium deliver click to the original button before moving its row.
   win.clearTimeout(sortTimer);
   sortTimer=win.setTimeout(()=>{pagePainted='';paintPage();},0);
  }
 }
 grid.addEventListener('pointerdown',rememberPress);
 doc.addEventListener('pointerup',finishPress,true);
 doc.addEventListener('pointercancel',finishPress,true);
 win.addEventListener('blur',finishPress);
 function personRow(c){
  let item=peopleRows.get(c.id);
  if(!item){
   const face=ring(doc,contactIdentity(c,store.avatar(c.id)),contactRingState(c));
   item={contact:c,face};
   bio.bind(face,()=>item.contact);
   const open=()=>editor.open(item.contact.id);
   const node=contactRow({face,key:c.id,name:c.name,onOpen:open,cls:fixedContact(c)?'cp-fixed':'',actions:fixedContact(c)?[]:[
    ['对话',SVG.chat,()=>void startSession(item.contact)],['资料',SVG.edit,()=>editor.open(c.id)]]});
   const name=node.querySelector('.cp-name');
   const description=el(doc,'span','cp-desc');
   node.querySelector('.cp-text').append(description);
   node.addEventListener('keydown',event=>{if(event.key==='Delete'&&event.target===node){event.preventDefault();void remove(item.contact);}});
   Object.assign(item,{node,name,description});
   peopleRows.set(c.id,item);
  }
  item.contact=c;
  syncProperty(item.name,'textContent',c.name);
  syncProperty(item.description,'textContent',c.description||'');
  syncProperty(item.description,'hidden',!c.description);
  const state=contactRingState(c),faceKey=JSON.stringify([c.name,c.role,c.ring,c.effects,state,store.avatarRev(c.id)]);
  if(item.faceKey!==faceKey){paintRoleRing(item.face,contactIdentity(c,store.avatar(c.id),profile()),state,doc);item.faceKey=faceKey;}
  if(c.program){
   syncAttribute(item.node,'data-program',c.program);
   syncAttribute(item.node,'aria-description','点击配置');
  }else{item.node.removeAttribute('data-program');item.node.removeAttribute('aria-description');}
  return item.node;
 }
 function sessionRow(c,s){
  let item=sessionsById.get(s.id);
  if(!item){
   const face=ring(doc,contactIdentity(c,store.avatar(c.id)),s.state);
   const open=()=>directoryWindow?void detachChat(s.id):void openSession(s.id);
   const node=contactRow({face,name:'',key:'session:'+s.id,cls:'cp-session',onOpen:open});
   node.dataset.session=s.id;
   const description=summary('','assistant','cp-desc');node.querySelector('.cp-text').append(description);
   item={node,face,name:node.querySelector('.cp-name'),description};
   node.oncontextmenu=event=>sessionMenu(event,item.session,item.contact);
   sessionsById.set(s.id,item);
  }
  item.contact=c;item.session=s;
  const faceKey=JSON.stringify([c.name,c.role,c.ring,c.effects,s.state,store.avatarRev(c.id)]);
  if(faceKey!==item.faceKey){paintRoleRing(item.face,contactIdentity(c,store.avatar(c.id),profile()),s.state,doc);item.faceKey=faceKey;}
  syncProperty(item.name,'textContent',s.title||c.name);
  syncProperty(item.description,'textContent',lastText(s)||'暂无消息');
  const author=s.last?.from==='user'?'user':'assistant';
  syncAttribute(item.description,'data-author',author);
  syncProperty(item.description,'className','cp-desc chat-text '+(author==='user'?'user-text':'eyra-text'));
  return item.node;
 }
 function groupRow(g){
  let item=groupsById.get(g.id);
  if(!item){
   const face=groupFace(doc,g,id=>store.avatar(id),40,store.groupAvatar(g));
   const node=contactRow({face,name:'',key:'group:'+g.id,cls:'cp-group',onOpen:()=>void selectDirectoryGroup(g.id)});
   const description=el(doc,'span','cp-desc');node.querySelector('.cp-text').append(description);
   item={node,face,name:node.querySelector('.cp-name'),description};groupsById.set(g.id,item);
  }
  syncProperty(item.name,'textContent',g.name);
  syncProperty(item.description,'textContent',g.members.map(m=>m.name).join('、'));
  syncProperty(item.description,'hidden',!g.members.length);
  paintGroupFace(item.face,g,id=>store.avatar(id),store.groupAvatar(g));
  if(g.active)syncAttribute(item.face,'data-active','true');else item.face.removeAttribute('data-active');
  return item.node;
 }
 function readColumn(list){
  const old=[...list.querySelectorAll('.cp-row')],focus=doc.activeElement?.closest?.('.cp-row');
  const top=list.scrollTop,anchors=[];
  if(top>1){
   const box=list.getBoundingClientRect();
   for(const node of old){
    const rect=node.getBoundingClientRect();if(rect.top>=box.bottom)break;
    if(rect.bottom>box.top)anchors.push({node,y:rect.top-box.top});
   }
  }
  return {old,focus:old.includes(focus)?focus:null,top,anchors};
 }
 function updateColumn(list,visible,cache,{old,focus,top,anchors}){
  const kept=new Set(visible);
  if(pressedAction&&kept.has(pressedAction.row)){sortPending=true;return;}
  for(const [key,item] of cache)if(!kept.has(item.node)){
   if(item.face?.classList.contains('growth-face'))growthRoom.directory.release(item.face);
   cache.delete(key);
  }
  for(const child of [...list.children])if(!kept.has(child)&&!child.classList.contains('glide'))child.remove();
  let previous=list.querySelector(':scope > .glide');
  for(const node of visible){
   const next=previous?previous.nextElementSibling:list.firstElementChild;
   if(next!==node){
    if(node.parentNode===list&&list.moveBefore)list.moveBefore(node,next);else list.insertBefore(node,next);
   }
   previous=node;
  }
  const anchor=anchors.find(a=>kept.has(a.node));
  if(anchor)list.scrollTop+=anchor.node.getBoundingClientRect().top-list.getBoundingClientRect().top-anchor.y;
  else list.scrollTop=top;
  if(focus&&!kept.has(focus)){
   const index=old.indexOf(focus);
   const next=old.slice(index+1).find(n=>kept.has(n))||old.slice(0,index).findLast(n=>kept.has(n));
   (next||visible.find(n=>n.classList.contains('cp-row'))||searchButton).focus({preventScroll:true});
  }
 }
 function paintPage(){
  if(!navigation.is('contacts-view'))return;const q=search.value.trim().toLowerCase(),eyra=eyraIdentity();
  const sig=JSON.stringify([q,eyra.name,eyra.avatar.length+eyra.avatar.slice(-24),store.groupError,store.groupsLoaded,store.groupsUnsupported,store.contacts.map(c=>[c.id,c.archived_contact,c.name,c.description,store.avatarRev(c.id),c.role,c.ring,contactRingState(c),c.sessions]),store.groups.map(g=>[g.id,g.name,g.active,g.last,g.avatar_rev,!!store.groupAvatar(g),g.members.map(m=>[m.key,m.name,m.avatar_rev])])]);
  const me=profile(),signature=sig+JSON.stringify([growthRoom.directory.version,me.version,me.name,me.userRingColor]);
  if(signature===pagePainted)return;pagePainted=signature;
  const match=text=>!q||text.toLowerCase().includes(q),rows=[];
  const prior=new Map([...lists].map(([id,list])=>[id,readColumn(list)]));
  const people=currentPeople(),directory=growthRoom.directory,peopleLayout=section('people');
  function teamHeader(team){
   if(!peopleRows.has(team.id)){
    const item=folderButton(team.id,'cp-team');
    if(team.id===growthId)item.node.dataset.growthTeam='true';
    peopleRows.set(team.id,item);
   }
   const {node,name}=peopleRows.get(team.id);
   const closed=!q&&!!(team.setting?peopleLayout[team.setting]:team.closed);
   syncProperty(name,'textContent',team.name);
   syncAttribute(node,'aria-expanded',!closed);
   node.disabled=!!q;
   node.onclick=()=>{
    if(team.setting)peopleLayout[team.setting]=!closed;
    else team.closed=!closed;
    commitLayout();
   };
   rows.push(node);
   return !closed;
  }
  const [team,community]=fixedTeams;
  const staff=people.filter(c=>fixedContact(c)&&match([c.name,c.description,team.name].join(' ')));
  if(staff.length&&teamHeader(team))rows.push(...staff.map(personRow));
  const members=directory.members.filter(m=>match([m.name,m.nickname,m.bio,community.name,directory.label(m)].join(' ')));
  if((members.length||match(community.name)||directory.more)&&teamHeader(community)){
   for(const m of members){
    const key='growth:'+m.id,label=directory.label(m);
    let item=peopleRows.get(key);
    if(!item){
     const face=directory.face(m);
     item={face,node:contactRow({key,face,name:m.name,desc:label,onOpen:()=>growthRoom.openPerson(m.id,item.node),cls:'cp-fixed'})};
     item.node.setAttribute('aria-haspopup','dialog');
     peopleRows.set(key,item);
    }
    directory.face(m,item.face);directory.decorate(item.node,m);
    syncProperty(item.node.querySelector('.cp-name'),'textContent',m.name);
    syncProperty(item.node.querySelector('.cp-desc'),'textContent',label);
    syncProperty(item.node,'title',m.name+' · '+label);
    rows.push(item.node);
   }
   if(directory.more){
    const more=el(doc,'button','cp-more','更多共创成员');more.type='button';more.onclick=directory.expand;rows.push(more);
   }else if(!members.length&&directory.hint){
    rows.push(el(doc,'p','cp-hint',directory.hint));
   }
  }
  const folders=personFolders(peopleLayout),owned=new Map(folders.map(f=>[f.id,[]])),ungrouped=[];
  for(const person of people)if(!fixedContact(person)){
   (owned.get(peopleLayout.member['person:'+person.id])||ungrouped).push(person);
  }
  for(const folder of folders){
   const children=owned.get(folder.id).filter(c=>match([c.name,c.description,folder.name].join(' ')));
   if((!q||children.length)&&teamHeader(folder))rows.push(...children.map(personRow));
  }
  const other=ungrouped.filter(c=>match([c.name,c.description].join(' ')));
  if(other.length&&teamHeader({id:'unfiled',name:'我的联系人',setting:'unfiledClosed'}))rows.push(...other.map(personRow));
  const shownGroups=store.groups.filter(g=>match(g.name+' '+g.members.map(m=>m.name).join(' ')));
  const groupRows=[];
  if(match(roomName+' Eyra 共创群 默认用户群 讨论 成员')){
   const key='public:eyra-growth';
   let card=groupsById.get(key);
   if(!card){
    card={node:contactRow({face:publicRoomFace(),name:roomName,desc:directory.summary,onOpen:growthRoom.open,key,cls:'cp-group'})};
    card.node.dataset.publicRoom='eyra';groupsById.set(key,card);
   }
   syncProperty(card.node.querySelector('.cp-desc'),'textContent',directory.summary);
   groupRows.push(card.node);
  }
  if(store.groupError||store.groupsUnsupported||!store.groupsLoaded)groupRows.push(groupNotice('cp-empty'));
  for(const g of shownGroups)groupRows.push(groupRow(g));
  const sessions=store.contacts.filter(c=>!fixedContact(c)).flatMap(c=>(c.sessions||[]).map(session=>({contact:c,session}))).sort((a,b)=>timestamp(sessionTime(b.session))-timestamp(sessionTime(a.session)));
  const sessionRows=sessions.filter(({contact:c,session:s})=>match(c.name+' '+(s.title||'')+' '+(s.last?.text||''))).map(({contact,session})=>sessionRow(contact,session));
  for(const [id,items,cache]of [['sessions',sessionRows,sessionsById],['people',rows,peopleRows],['groups',groupRows,groupsById]]){
   const list=lists.get(id);
   const present=id==='people'||(id==='sessions'?sessions.length:groupRows.length);
   const panel=list.parentElement,tab=tabs.querySelector('[data-column="'+id+'"]'),selected=id===selectedColumn;
   syncAttribute(tab,'aria-selected',selected);tab.tabIndex=selected?0:-1;
   if(singleColumn()&&!selected){
    if(!panel.hidden&&list.clientHeight)bookmarks.set(id,{...prior.get(id),focus:null});
    panel.hidden=true;continue;
   }
   panel.hidden=!singleColumn()&&!present;
   const empty=q?'没有匹配结果':id==='sessions'?'暂无会话':'暂无群聊';
   const visible=items.length?items:!panel.hidden?[el(doc,'p','cp-empty',empty)]:[];
   updateColumn(list,visible,cache,bookmarks.get(id)||prior.get(id));bookmarks.delete(id);
  }
  for(const glide of pageGlides)glide.refresh();
 }
 // AI-CHAIN: contacts.drawer -> contacts.editor | 查看资料，不切会话 | contacts | contacts.profile
 const editor=setupContactEditor({doc,store,report,remove,api,profile});
 // AI-CHAIN: contacts.drawer -> contacts.groups | 传入联系人仓库与群组导航
 const groups=setupGroups(api,navigation,{doc,store,profile,onError,onGroupGone,confirm,onBack:home?returnToGroups:undefined});
 const stopSessionVisibility=api.onVisibility?.(event=>{if(event.visible===false){leaveSessionIntent();cancelChatActivation();}});
 const stopStore=store.subscribe(()=>{scheduleDrawer();paintPage();paintPicker();groups.paintCurrentFace();});
 narrow.addEventListener('change',arrangeColumns);arrangeColumns();
 // The sidebar comes back the way it was left. 联系人扩展页嵌在主窗口里，抽屉只归主窗口，扩展页不恢复（R63）。
 syncInbox();
 return {store,groups,growthRoom,setDrawer,openEyra,openPeople,refreshAppearance(){scheduleDrawer();paintPicker();},get open(){return isOpen;},openEditor:id=>editor.open(id),flushDrafts:()=>Promise.all([groups.flushDrafts(),growthRoom.flushDraft(),reading?.flush()]),close(){
  win.cancelAnimationFrame(drawerFrame);
  cancelChatActivation();win.removeEventListener('blur',cancelChatActivation);doc.removeEventListener('keydown',escapeChatActivation,true);
  win.removeEventListener('storage',layoutChanged);
  reading?.close();
  narrow.removeEventListener('change',arrangeColumns);
  leaveSessionIntent();stopSessionVisibility?.();doc.removeEventListener('workspace-view-request',leaveSessionIntent);doc.removeEventListener('visibilitychange',hideSessionIntent);
  grid.removeEventListener('pointerdown',rememberPress);doc.removeEventListener('pointerup',finishPress,true);
  doc.removeEventListener('pointercancel',finishPress,true);win.removeEventListener('blur',finishPress);win.clearTimeout(sortTimer);
  doc.removeEventListener('workspace-close-sessions',closeSessions);inboxState?.disconnect();doc.removeEventListener('keydown',closeDrawerFromKeyboard,true);doc.removeEventListener('workspace-slide-settled',settleDrawer);win.removeEventListener('resize',resizeDrawer);win.removeEventListener('os-scale',resizeDrawer);doc.removeEventListener('workspace-chat-layer-change',syncInbox);doc.removeEventListener('workspace-view-change',syncInbox);doc.removeEventListener('workspace-view-change',updateContactsPage);doc.removeEventListener('workspace-view-before-change',rememberGroupOrigin);
  doc.removeEventListener('pointerdown',dismissPicker);win.removeEventListener('resize',positionPicker);
  growthRoom.destroy();stopStore();store.close();bio.close();editor.close();groups.close();for(const glide of pageGlides)glide.close();
  if(slide){slide.to(0,{instant:true});slide.close();body.classList.remove('session-drawer-open');}
  endDrag();closePicker();stopFolderKeys();stopPickerKeys();contactsClosed=true;drawer.remove();drawerHead?.remove();newButton.remove();menuButton?.remove();peopleButton.remove();page.remove();
 }};
}

// Small in-app confirmation; resolves true only on the explicit action.
// AI-NODE: lib.confirm | 轻量确认弹窗 | export function confirmDialog | foundation.dialog
export function confirmDialog({doc=document,title,body,action='确定',danger=true}){return new Promise(resolve=>{
 const dialog=el(doc,'dialog','contact-editor contact-confirm');dialog.setAttribute('aria-label',title);
 const form=el(doc,'form','cc-shell');form.method='dialog';form.append(el(doc,'h2','',title),el(doc,'p','',body));
 const foot=el(doc,'footer','ce-foot'),no=el(doc,'button','ce-secondary','取消'),yes=el(doc,'button','ce-primary'+(danger?' cc-danger':''),action);no.value='cancel';yes.value='ok';foot.append(no,yes);form.append(foot);dialog.append(form);doc.body.append(dialog);escapeCloses(dialog);
 dialog.addEventListener('close',()=>{resolve(dialog.returnValue==='ok');if(motionAllowed(doc))setTimeout(()=>dialog.remove(),320);else dialog.remove();},{once:true});dialog.showModal();no.focus();
});}

// Profile editor: one identity line (avatar, name, introduction), the prompt below,
// then model and its thinking choice. No form: nothing here can
// be blocked by validation, and every way out is an explicit button or key.
const THINK_NAMES={enabled:'开启',disabled:'关闭',none:'关闭',minimal:'极低',low:'低',medium:'中',high:'高',xhigh:'极高',max:'最高',ultra:'极致',auto:'自动',adaptive:'自适应',true:'开启',false:'关闭'};
const EDITOR_SVG={
 camera:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 8.5A1.5 1.5 0 0 1 6 7h2l1.4-2h5.2L16 7h2a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 18 19H6a1.5 1.5 0 0 1-1.5-1.5Z"/><circle cx="12" cy="12.8" r="3.2"/></svg>',
 down:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>',
 check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.2 4.2 8.8-9.4"/></svg>',
};
// Use only the public directory projection. No editable contact, private
// session, prompt or model is resolved for a community member.
export function openGrowthProfile({doc,member,opener=doc.activeElement,directory,onClose}){
 const dialog=el(doc,'dialog','contact-editor ce-profile ce-public');
 dialog.setAttribute('aria-label','个人资料');
 dialog.innerHTML=`<button type="button" class="ce-close ui-icon-button" aria-label="关闭" autofocus>${SVG.close}</button>
 <section class="ce-page ce-appearance soft-scroll">
  <div class="ce-id">
   <div class="ce-face-wrap"><div class="ce-avatar"></div></div>
   <div class="ce-idtext">
    <h2 class="ce-name"></h2><small class="ce-presence"></small>
    <p class="ce-bio"></p>
   </div>
  </div>
 </section>`;
 const q=s=>dialog.querySelector(s);
 let face,closed=false;
 function update(next){
  if(closed||next.id!==member.id)return;
  face=directory.face(next,face);
  if(!face.parentNode)q('.ce-avatar').append(face);
  directory.decorate(dialog,next);
  q('.ce-name').textContent=next.name;
  q('.ce-presence').textContent=directory.label(next);
  const bio=[next.nickname,next.bio].filter((s,i,all)=>s&&s!==next.name&&all.indexOf(s)===i);
  q('.ce-bio').textContent=bio.join('\n');
  q('.ce-bio').hidden=!bio.length;
 }
 function close(){
  if(closed)return;
  closed=true;
  if(dialog.open)dialog.close();
  directory.release(face);
  dialog.remove();
  opener?.removeAttribute('data-profile-open');
  if(opener?.isConnected&&!doc.querySelector('dialog:modal'))opener.focus({preventScroll:true});
  onClose?.();
 }
 q('.ce-close').onclick=close;
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape')event.stopPropagation();
 });
 dialog.addEventListener('close',close,{once:true});
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
 });
 doc.body.append(dialog);update(member);
 opener?.setAttribute('data-profile-open','true');
 dialog.showModal();
 return {update,close};
}

 // AI-NODE: contacts.editor | 联系人资料编辑 | .contact-editor | contacts.profile
export function setupContactEditor({doc,store,report,remove,api,profile=()=>({})}){
 const win=doc.defaultView;
 const dialog=el(doc,'dialog','contact-editor ce-profile');dialog.setAttribute('aria-label','角色卡');
 const pages=[['appearance','外观',SVG.people],['prompt','提示词',SVG.edit],['api','API 配置','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 8V4m6 4V4M6 8h12v3a6 6 0 0 1-6 6v3M6 8v3a6 6 0 0 0 6 6"/></svg>']];
 const tabs=pages.map(([id,title,icon])=>`<button type="button" role="tab" id="ce-tab-${id}" aria-controls="ce-page-${id}" data-page="${id}">${icon}<span>${title}</span></button>`).join('');
 const effectsMarkup=CONTACT_EFFECT_FIELDS.map(f=>`<label class="ce-effect-field" data-effect-key="${f.key}"><span class="ce-effect-label">${f.label}</span><select class="ce-effect-select${f.key==='inner_animation'?' ce-ring':''}" data-effect="${f.key}" aria-label="${f.label}动效"></select></label>`).join('');
 dialog.innerHTML=`<div class="ce-shell" tabindex="-1">
 <header class="ce-top">
  <nav class="ce-pages" role="tablist" aria-label="角色卡">${tabs}</nav>
  <button type="button" class="ce-close ui-icon-button" aria-label="关闭" title="关闭">${SVG.close}</button>
 </header>
 <section id="ce-page-appearance" class="ce-page ce-appearance soft-scroll" role="tabpanel" aria-labelledby="ce-tab-appearance">
 <div class="ce-id">
  <div class="ce-face-wrap"><button type="button" class="ce-avatar" aria-label="更换头像" aria-haspopup="listbox" aria-expanded="false" title="更换头像"><span class="ce-avatar-cue">${EDITOR_SVG.camera}</span></button></div>
  <div class="ce-idtext">
   <div class="ce-name-line"><input class="ce-name" maxlength="120" autocomplete="off" spellcheck="false" aria-label="名字"><span class="ce-preview-status presence-work-status" hidden></span></div>
   <textarea class="ce-bio" rows="1" maxlength="1000" spellcheck="false" placeholder="添加简介" aria-label="简介"></textarea>
   <div class="ce-live-strip" aria-label="动效实时预览">
    <div class="ce-preview-modes" role="radiogroup" aria-label="预览状态">
     <button type="button" class="ce-mode-btn" role="radio" data-mode="idle" aria-checked="true">待机</button>
     <button type="button" class="ce-mode-btn" role="radio" data-mode="thinking" aria-checked="false">思考</button>
     <button type="button" class="ce-mode-btn" role="radio" data-mode="tool" aria-checked="false">工作</button>
    </div>
    <div class="ce-preview-thought thinking-content" hidden></div>
   </div>
  </div>
 </div>
 <div class="ce-effects-grid" aria-label="光圈动效">${effectsMarkup}</div>
 <label class="ce-row ce-user-color-row" hidden><span class="ce-label">头像边框</span><select class="ce-user-color" aria-label="用户头像边框颜色"></select></label>
 </section>
 <section id="ce-page-prompt" class="ce-page ce-prompt-wrap" role="tabpanel" aria-labelledby="ce-tab-prompt" hidden>
  <div class="ce-prompt-head">
   <nav class="ce-prompt-layer ui-tabs" role="tablist" aria-label="提示词分区"></nav>
   <div class="ce-prompt-tools">
    <button type="button" class="ce-secondary ce-prompt-history" aria-haspopup="dialog">历史版本</button>
    <button type="button" class="ce-secondary ce-prompt-templates" aria-haspopup="dialog">模板</button>
   </div>
  </div>
  <textarea class="ce-prompt soft-scroll" spellcheck="false" placeholder="写下角色的职责、表达方式和工作要求…" aria-label="当前分区提示词"></textarea>
 </section>
 <section id="ce-page-api" class="ce-page ce-rows soft-scroll" role="tabpanel" aria-labelledby="ce-tab-api" hidden>
  <div class="ce-row ce-api-choice">
   <span class="ce-label">对话模型</span>
   <button type="button" class="ce-secondary ce-model" aria-haspopup="listbox" aria-expanded="false" aria-label="对话模型"><span class="ce-pick-text"></span>${EDITOR_SVG.down}</button>
  </div>
  <p class="ce-api-note" role="status"></p>
  <div class="ce-row ce-think-row" hidden><span class="ce-label">思考强度</span><div class="ce-think" role="radiogroup" aria-label="思考"></div></div>
  <div class="ce-row ce-budget-row">
   <label class="ce-label" for="ce-budget">上下文压缩</label>
   <div class="ce-budget"><input type="range" min="0" max="1000" step="1" aria-label="上下文压缩目标"><input id="ce-budget" aria-label="压缩目标，输入 0 关闭" type="text" spellcheck="false" maxlength="12"></div>
  </div>
  <label class="ce-row"><span class="ce-label">生图模型</span><select class="ce-image" aria-label="生图模型"></select></label>
  <label class="ce-row"><span class="ce-label">视频模型</span><select class="ce-video" aria-label="视频模型"></select></label>
 </section>
 <footer class="ce-foot"><p class="ce-error" role="alert" hidden></p><span class="ce-subject"></span><div class="ce-foot-actions"><button type="button" class="ce-secondary ce-cancel">取消</button><button type="button" class="ce-primary ce-save">保存</button></div></footer>
 </div>
 <div class="ce-menu ui-popup" role="listbox" hidden><div class="ce-menu-viewport soft-scroll" role="presentation"></div></div>
 <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" hidden>`;
 doc.body.append(dialog);
 const q=s=>dialog.querySelector(s),shell=q('.ce-shell'),nameInput=q('.ce-name'),bioInput=q('.ce-bio'),promptInput=q('.ce-prompt'),menu=q('.ce-menu'),file=q('input[type=file]');
 const menuViewport=q('.ce-menu-viewport'),menuGlide=hoverGlide(menuViewport,'.ce-option',{doc});
 let state=null,ticket=0,menuOwner=null,thinkTicket=0;
 const userColor=q('.ce-user-color'),effectsGrid=q('.ce-effects-grid'),effectSelects=new Map();
 const previewHeader=q('.ce-id'),previewStatusEl=q('.ce-preview-status'),previewThoughtEl=q('.ce-preview-thought'),previewModeBtns=[...dialog.querySelectorAll('.ce-mode-btn')];
 const previewTools=['search','reader','editor','terminal','browser','map'];
 let previewMode='idle',previewTimer=0,previewTick=0,previewThought=null;
 const PREVIEW_TEXT='正在整理思路…';
 function stopPreviewLoop(){
  win.clearInterval(previewTimer);previewTimer=0;
  previewThought?.detach();previewThought=null;
 }
 function syncPreviewButtons(){
  for(const b of previewModeBtns){
   const on=b.dataset.mode===previewMode;
   b.setAttribute('aria-checked',String(on));
   b.tabIndex=on?0:-1;
  }
 }
 function triggerPreviewPulse(kind=''){
  if(!state||state.page!=='appearance'||doc.hidden||state.contact?.builtin==='user')return;
  applyContactEffects(previewHeader,normalizeContactEffects(state.effects,state.ring));
  previewHeader.dataset.phase=previewMode;
  previewHeader.dataset.work=String(previewMode!=='idle');
  const labelMap={idle:'待机就绪',thinking:'正在思考',tool:'正在处理'};
  previewStatusEl.hidden=previewMode==='idle'&&kind!=='status_animation';
  if(!previewStatusEl.hidden){
   const nextText=labelMap[previewMode];
   // Update text content cleanly so appearance.mjs bindStatusMotion WAAPI plays without fighting .ce-status-bump CSS.
   previewStatusEl.textContent=previewStatusEl.textContent===nextText?nextText+' ':nextText;
  }
  if(kind==='name_animation'){
   previewHeader.dataset.work='true';
   nameInput.style.animation='none';
   void nameInput.offsetWidth;
   nameInput.style.animation='';
  }
  stopPreviewLoop();
  const reduced=!motionAllowed(doc);
  if(previewMode==='thinking'){
   previewThoughtEl.hidden=false;
   // AI-CHAIN: contacts.editor -> lib.thought | 编辑资料预览思考流
   previewThought=createThoughtView();
   previewThought.attach(previewThoughtEl);
   previewTick=0;
   const step=()=>{
    if(!dialog.open||previewMode!=='thinking'){stopPreviewLoop();return;}
    const len=reduced?PREVIEW_TEXT.length:Math.max(4,Math.min(PREVIEW_TEXT.length,((previewTick++%14)+2)*2));
    previewThought?.update(PREVIEW_TEXT.slice(0,len));
   };
   step();
   if(!reduced)previewTimer=win.setInterval(step,140);
  }else if(previewMode==='tool'){
   previewThoughtEl.hidden=true;
   previewTick=0;
   const step=()=>{
    if(!dialog.open||previewMode!=='tool'){stopPreviewLoop();return;}
    const toolEffect=previewTools[previewTick++%previewTools.length];
    paintFace(toolEffect);
   };
   step();
   if(!reduced)previewTimer=win.setInterval(step,1200);
  }else{
   previewThoughtEl.hidden=true;
  }
 }
 function setPreviewMode(mode,kind=''){
  previewMode=mode;
  syncPreviewButtons();
  paintFace(previewTools[0]);
  triggerPreviewPulse(kind);
 }
 for(const btn of previewModeBtns){
  btn.onclick=()=>setPreviewMode(btn.dataset.mode);
  btn.onkeydown=event=>{
   const step=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;
   if(!step)return;
   event.preventDefault();const next=previewModeBtns[(previewModeBtns.indexOf(btn)+step+previewModeBtns.length)%previewModeBtns.length];
   next.focus();next.click();
  };
 }
 for(const field of CONTACT_EFFECT_FIELDS){
  const sel=q(`.ce-effect-select[data-effect="${field.key}"]`);
  sel.replaceChildren(...field.options.map(([value,label])=>{const opt=el(doc,'option','',label);opt.value=value;return opt;}));
  sel.onchange=()=>{
   if(!state||state.saving)return;
   if(sel.value)state.effects[field.key]=sel.value;else delete state.effects[field.key];
   if(field.key==='inner_animation')state.ring=sel.value;
   const autoMode=field.key==='thinking_animation'?'thinking':field.key==='work_animation'?'tool':(field.key==='status_animation'||field.key==='name_animation')?(previewMode==='idle'?'thinking':previewMode):previewMode;
   setPreviewMode(autoMode,field.key);
  };
  effectSelects.set(field.key,sel);
 }
 // AI-CHAIN: contacts.editor -> lib.select | 装配编辑对话框选项
 const disposeSelects=setupGlassSelects(dialog);
 userColor.onchange=()=>{if(state&&!state.saving){state.userColor=userColor.value;paintFace();}};
 // AI-CHAIN: contacts.editor -> lib.model-tip | 显示当前模型详情
 setModelTooltip(q('.ce-model'),()=>state?.models.find(m=>m.id===state.model));
 const error=text=>{q('.ce-error').textContent=text||'';q('.ce-error').hidden=!text;};
 const name=()=>nameInput.value.trim()||'智能体';
 let selectedPrompt=0;
 const promptRows=()=>state?.promptRows||[];
 const capturePrompt=()=>{
  const row=promptRows()[selectedPrompt];
  if(!row||row.section.draft===promptInput.value)return;
  editPromptSection(row.section,promptInput.value);
  row.source.draft=joinPromptSections(row.source.sections);
 };
 function displayPrompt(index){capturePrompt();selectedPrompt=index;const row=promptRows()[index];promptInput.value=row?.section.draft||'';promptInput.scrollTop=0;for(const [i,button]of [...q('.ce-prompt-layer').children].entries()){button.setAttribute('aria-selected',String(i===index));button.tabIndex=i===index?0:-1;}}
 tabKeyboard(q('.ce-prompt-layer'));
 promptInput.addEventListener('input',capturePrompt);
 let closePromptLibrary;
 function managePrompt(kind){
  const mine=state, row=promptRows()[selectedPrompt];
  if(!mine||mine.saving||!row||!dialog.open)return;
  capturePrompt();
  const {section,source}=row;
  const builtin=mine.contact?.builtin||'contact';
  const target={builtin,section:section.id,library_scope:mine.libraryScope};
  if(builtin==='contact')target.contact_id=mine.contact?.id||'';
  if(builtin==='eyra')target.prompt_directory=mine.roleEdit.prompt_directory;
  const current=()=>state===mine&&dialog.open&&!mine.saving&&promptRows()[selectedPrompt]===row;
  closePromptLibrary?.();
  closePromptLibrary=openPromptLibrary({
   doc,api,kind,target,title:section.title,initial:promptInput.value,
   saved:mine.contact?section.text:undefined,defaultText:source.default_text,
   isCurrent:current,
   apply(text){
    if(!current())return;
    promptInput.value=text;
    capturePrompt();
    promptInput.scrollTop=0;
    promptInput.focus({preventScroll:true});
    q('.ce-subject').textContent='已载入草稿，'+(mine.contact?'保存':'创建')+'后生效';
   }
  });
 }
 q('.ce-prompt-history').onclick=()=>managePrompt('history');
 q('.ce-prompt-templates').onclick=()=>managePrompt('templates');

 // A normal contact has one versioned document. Only archive sections from
 // a successful update. A model-save retry must never archive them twice.
 async function flushPromptHistory(mine){
  while(mine.pendingHistory.length){
   const row=mine.pendingHistory[0];
   try{
    await promptLibraryCall(api,'record',{builtin:'contact',contact_id:mine.contact.id,
     section:row.id,text:row.text,library_scope:mine.libraryScope});
    mine.pendingHistory.shift();
   }catch(e){
    throw Error('资料已保存，历史暂未写入。请再次保存重试。'+e.message);
   }
  }
 }

 const snapshot=()=>JSON.stringify([state.media,state.compact,state.builtinThinking,state.promptSources.map(p=>p.draft),name(),bioInput.value.trim(),state.model,JSON.stringify(state.params||null),state.avatarChanged?state.avatar:'',state.avatarRotation,state.ring,normalizeContactEffects(state.effects,state.ring),state.userColor]);
 const dirty=()=>!!state&&snapshot()!==state.initial;
 // A submitted form stays unchanged until its receipt. Native inert also
 // covers controls painted by a pending thinking read; leaving stays available.
 function lockEditing(mine){
  mine.editLock=[...dialog.querySelectorAll('input,textarea,button,select')].filter(node=>!node.matches('.ce-close,.ce-cancel')).map(node=>({node,disabled:node.disabled,readOnly:node.readOnly}));
  for(const {node}of mine.editLock){node.disabled=true;if('readOnly'in node)node.readOnly=true;}
  mine.inertLock=['.ce-pages','.ce-appearance','.ce-prompt-wrap','.ce-rows'].map(selector=>{const node=q(selector),inert=node.inert;node.inert=true;return {node,inert};});
 }
 function unlockEditing(mine){
  for(const {node,disabled,readOnly}of mine?.editLock||[]){node.disabled=disabled;if('readOnly'in node)node.readOnly=readOnly;}
  for(const {node,inert}of mine?.inertLock||[])node.inert=inert;
  if(mine){mine.editLock=null;mine.inertLock=null;}
 }

 // ---------- Identity: click the face to change it, click the text to edit it ----------
 function paintFace(toolEffect='search'){
  // Closing blurs the name field after the state is gone.
  if(!state)return;
  const host=q('.ce-avatar'),old=host.querySelector('.role-ring');
  host.querySelector('.cp-self-face')?.remove();
  if(state.contact?.builtin==='user'){old?.remove();host.prepend(selfFace(doc,name(),state.avatar,state.userColor));}
  else {
   const identity=contactIdentity({...state.contact,ring:state.ring,effects:state.effects,name:name()},state.avatar,profile());
   const ringState=previewMode==='tool'?'tool':previewMode==='thinking'?'thinking':'idle';
   if(old)paintRoleRing(old,identity,ringState,doc,{live:true,toolEffect});
   else host.prepend(createRoleRing(identity,{doc,state:ringState,live:true,toolEffect}));
  }
 }
 function paintSavedAvatar(mine,picture){
  // Opening another editor, saving, or choosing an avatar ends this read's
  // ownership. Receiving a saved image never turns it into a manual edit.
  if(!mine?.contact||mine.roleEdit||state!==mine||!dialog.open||mine.saving||mine.avatarChanged||!picture||picture.rev!==(mine.contact.avatar_rev||0)||mine.avatar===picture.url)return;
  mine.avatar=picture.url;paintFace();
 }
 async function loadSavedAvatar(mine){if(mine?.contact&&!mine.roleEdit&&store.loadAvatar)paintSavedAvatar(mine,await store.loadAvatar(mine.contact));}
 // A failed first read may recover through the existing polling/backoff path.
 // The subscription belongs to this editor component, not to each opening.
 const stopSavedAvatars=store.subscribe?.(()=>{const mine=state,id=mine?.contact?.id;if(id)paintSavedAvatar(mine,{rev:store.avatarRev(id),url:store.avatar(id)});});
 function invalidateAvatar(mine){if(mine)mine.avatarTicket++;q('.ce-avatar').removeAttribute('aria-busy');}
 const currentAvatar=(mine,stamp)=>state===mine&&!mine.saving&&mine.avatarTicket===stamp;
 function finishAvatar(mine,stamp){if(state===mine&&mine.avatarTicket===stamp)q('.ce-avatar').removeAttribute('aria-busy');}
 const avatarPreference=(mine,mode)=>({mode,intervalSeconds:mine?.avatarRotation?.intervalSeconds||900,nextAt:0,id:'',digest:''});
 function acceptAvatar(mine,stamp,value,rotation){
  if(!currentAvatar(mine,stamp))return;
  if(typeof value!=='string'||!value)throw Error('头像资源无效，请重新选择');
  mine.avatar=value;mine.avatarRotation=rotation?structuredClone(rotation):avatarPreference(mine,'custom');mine.avatarChanged=true;mine.avatarRotationChanged=true;paintFace();error('');
 }
 const fitBio=()=>{if(state?.page!=='appearance'||bioInput.hidden)return;bioInput.style.height='auto';bioInput.style.height=Math.min(bioInput.scrollHeight,64)+'px';};
 // Enter keeps the edit, Esc puts back what was there; neither reaches the dialog.
 for(const input of [nameInput,bioInput]){
  input.addEventListener('focus',()=>{input.dataset.before=input.value;});
  input.addEventListener('keydown',event=>{
   if(event.isComposing)return;
   if(event.key==='Enter'&&!(input===bioInput&&event.shiftKey)){event.preventDefault();event.stopPropagation();shell.focus();}
   else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();input.value=input.dataset.before??input.value;shell.focus();}
  });
 }
 nameInput.addEventListener('blur',()=>{if(!nameInput.value.trim())nameInput.value=nameInput.dataset.before?.trim()||'智能体';paintFace();});
 nameInput.addEventListener('input',()=>{if(state)paintFace();});
 bioInput.addEventListener('input',fitBio);bioInput.addEventListener('blur',()=>{bioInput.value=bioInput.value.trim();fitBio();});
 async function takeAvatar(f){
  const mine=state;if(!f||!mine||mine.saving)return;
  const stamp=++mine.avatarTicket;q('.ce-avatar').setAttribute('aria-busy','true');
  try{
   // AI-CHAIN: contacts.editor -> ui.crop | cropAvatarFile | appearance | appearance.crop
   const cropped=await cropAvatarFile(f,{doc,current:()=>currentAvatar(mine,stamp)});
   if(cropped)acceptAvatar(mine,stamp,cropped);
  }catch(e){if(currentAvatar(mine,stamp))error(e.message);}finally{finishAvatar(mine,stamp);}
 }
 async function chooseAvatar(source,seconds){
  const mine=state;if(!mine||mine.saving)return;
  const stamp=++mine.avatarTicket;q('.ce-avatar').setAttribute('aria-busy','true');
  try{
   const chosen=source==='theme'?await pickTheme(api,{target:'avatar'}):check(await api.themeLibrary({action:'prepare',target:'avatar',mode:'random',intervalSeconds:seconds||mine.avatarRotation?.intervalSeconds||900,exclude_id:mine.avatarRotation?.id||''}));
   if(chosen)acceptAvatar(mine,stamp,chosen.value,chosen.rotation);
  }catch(e){if(currentAvatar(mine,stamp))error(e.message);}finally{finishAvatar(mine,stamp);}
 }
 function avatarOptions(intervals=false){
  const anchor=q('.ce-avatar'),mine=state;
  if(!mine||mine.saving)return;
  const current=mine.avatarRotation;
  const choosePeriod=seconds=>{
   if(current?.mode!=='random')return chooseAvatar('random',seconds);
   invalidateAvatar(mine);
   if(current.intervalSeconds!==seconds){mine.avatarRotation={...current,intervalSeconds:seconds,nextAt:Date.now()+seconds*1000};mine.avatarRotationChanged=true;}
   error('');
  };
  const choices=intervals?[['返回',()=>avatarOptions()],...ROTATION_PRESETS.map(([seconds,label])=>[label,()=>choosePeriod(seconds),current?.mode==='random'&&seconds===current.intervalSeconds])]:[
   ['头像库',()=>chooseAvatar('theme')],['随机',()=>avatarOptions(true)],['自定义',()=>{invalidateAvatar(mine);file.click();}],
   ['移除',()=>{invalidateAvatar(mine);mine.avatar='';mine.avatarRotation=avatarPreference(mine,'off');mine.avatarChanged=true;mine.avatarRotationChanged=true;paintFace();}]
  ];
  openMenu(anchor,choices.map(([label,action,selected])=>{const b=el(doc,'button','ce-option',label);b.type='button';b.setAttribute('role','option');if(selected!==undefined)b.setAttribute('aria-selected',String(selected));b.onclick=()=>{closeMenu(true);if(state===mine&&!mine.saving)action();};return b;}),intervals?'随机时间':'头像来源');
 }
 q('.ce-avatar').onclick=()=>menuOwner===q('.ce-avatar')?closeMenu(true):avatarOptions();
 file.onchange=()=>{const f=file.files?.[0];file.value='';void takeAvatar(f);};
 // A picture dropped on the face is for the face only, never for the message box.
 q('.ce-avatar').addEventListener('dragover',event=>{if([...event.dataTransfer?.items||[]].some(i=>i.kind==='file')){event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='copy';q('.ce-avatar').dataset.drop='true';}});
 q('.ce-avatar').addEventListener('dragleave',()=>{delete q('.ce-avatar').dataset.drop;});
 q('.ce-avatar').addEventListener('drop',event=>{event.preventDefault();event.stopPropagation();delete q('.ce-avatar').dataset.drop;void takeAvatar(event.dataTransfer?.files?.[0]);});

 // ---------- One floating list for avatar sources and models ----------
 function closeMenu(focus=false){if(menu.hidden)return;const owner=menuOwner;menu.hidden=true;menuOwner=null;owner?.setAttribute('aria-expanded','false');if(focus)owner?.focus();}
 function openMenu(anchor,items,label){
  closeMenu();menuOwner=anchor;anchor.setAttribute('aria-expanded','true');menu.setAttribute('aria-label',label);
  menuViewport.replaceChildren(...items);menu.hidden=false;menuViewport.scrollTop=0;
  const box=dialog.getBoundingClientRect(),r=anchor.getBoundingClientRect(),h=menu.offsetHeight,w=Math.min(menu.offsetWidth,box.width-24);
  const below=box.bottom-r.bottom-12,top=below>=h+6?r.bottom-box.top+6:Math.max(12,r.top-box.top-h-6);
  menu.style.top=top+'px';menu.style.left=Math.max(12,Math.min(r.left-box.left,box.width-w-12))+'px';
  menuGlide.refresh();animateUI(menu,[{opacity:0,translate:'0 '+(top<r.top-box.top?6:-6)+'px',scale:.98},{opacity:1,translate:'0 0',scale:1}],{kind:'fast',key:'pop'});
  const enabled='button.ce-option:not(:disabled,[aria-disabled=true])';
  const focused=menu.querySelector(enabled+'[aria-selected=true]')||menu.querySelector(enabled);
  focused?.focus({preventScroll:true});
  focused?.scrollIntoView({block:'nearest',container:'nearest'});
 }
 for(const panel of dialog.querySelectorAll('.ce-page'))panel.addEventListener('scroll',()=>closeMenu(),{passive:true});
 const stopMenuKeys=bindMenuKeys(menu,{items:()=>menu.querySelectorAll('button.ce-option'),onEscape:()=>closeMenu(true)});
 menu.addEventListener('keydown',event=>{if(event.key==='Tab')closeMenu();});
 dialog.addEventListener('pointerdown',event=>{if(!menu.hidden&&!menu.contains(event.target)&&!menuOwner?.contains(event.target))closeMenu();});

 // ---------- Model and its thinking ----------
 const nav=q('.ce-pages'),pageButtons=[...nav.querySelectorAll('button')],panels=[...dialog.querySelectorAll('.ce-page')];
 tabKeyboard(nav);
 function selectPage(id,initial=false){
  const mine=state;
  if(!mine||mine.saving||(!initial&&mine.page===id))return;
  const next=pageButtons.findIndex(b=>b.dataset.page===id&&!b.hidden);
  if(next<0)return;
  const previous=pageButtons.findIndex(b=>b.dataset.page===mine.page);
  closeMenu();stopPreviewLoop();
  mine.page=id;dialog.dataset.page=id;
  pageButtons.forEach((b,i)=>{
   b.tabIndex=i===next?0:-1;
   b.setAttribute('aria-selected',String(i===next));
   panels[i].hidden=i!==next;
  });
  if(id==='api')void ensureModels(mine);
  if(id==='appearance'&&!initial){fitBio();paintFace();triggerPreviewPulse();}
  if(!initial){
   pageButtons[next].focus({preventScroll:true});
   q('.ce-subject').textContent=mine.contact?name():'新建角色卡';
   if(motionAllowed(doc))animateUI(panels[next],[{opacity:.4,translate:(previous<next?9:-9)+'px 0'},{opacity:1,translate:'0 0'}],{kind:'fast',key:'page'});
  }
 }
 for(const b of pageButtons)b.onclick=()=>selectPage(b.dataset.page);
 function syncPreview(){
  if(!dialog.open||!state)return;
  if(doc.hidden||state.page!=='appearance')stopPreviewLoop();
  else triggerPreviewPulse();
 }
 doc.addEventListener('visibilitychange',syncPreview);
 async function ensureModels(mine){
  if(mine.loading||mine.modelsLoaded)return;
  mine.loading=true;
  q('.ce-model').disabled=true;
  q('.ce-api-note').textContent='正在读取可用模型…';
  try{
   const {models,pool}=await chatModels();
   if(mine!==state||!dialog.open)return;
   mine.pool=pool;mine.models=models;mine.modelsLoaded=true;
   paintModel();
   await loadThinking();
  }catch(e){
   if(mine===state&&dialog.open){q('.ce-api-note').textContent='模型读取失败，点击重试';q('.ce-model').disabled=false;error(e.message);}
  }finally{mine.loading=false;}
 }
 const profileId=s=>s.model||s.pool?.roles?.matrix_profile||'';
 const roleId=s=>s.contact?.builtin==='eyra'?'eyra':s.contact?.id;
 const currentModel=s=>s.pool?.models?.find(m=>m.id===profileId(s));
 const slider=q('.ce-budget input'),amount=q('#ce-budget');
 function paintBudget(){
  const model=currentModel(state);
  const value=state.compact??model?.compact_at_tokens??model?.compact_effective_tokens??200000;
  amount.disabled=slider.disabled=!model;
  amount.value=model?compactLabel(value,state.compact==null&&model.compact_follows_window):'未配置';
  slider.value=compactPosition(value);slider.setAttribute('aria-valuetext',amount.value);
  slider.style.setProperty('--ce-fill',model?Number(slider.value)/10+'%':'0%');
  amount.title='输入 10K 至 1M，输入 0 关闭';
 }
 function setBudget(value){
  if(!state||state.saving)return;
  const model=currentModel(state);
  state.compact=value===model?.compact_at_tokens&&!model.compact_follows_window?undefined:value;
  paintBudget();error('');
 }
 slider.oninput=()=>setBudget(compactValue(slider.value));
 amount.onfocus=()=>amount.select();
 amount.onchange=()=>{
  const value=parseCompact(amount.value);
  if(value==null){paintBudget();error('压缩目标可输入 10K 至 1M，输入 0 关闭。');return;}
  setBudget(value);
 };
 amount.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();amount.blur();}};
 function paintMedia(){
  const s=state,pool=s.pool,owner=pool?.media_roles?.find(r=>r.id===roleId(s)),main=roleId(s)==='eyra';
  for(const kind of ['image','video']){
   const control=q('.ce-'+kind),actual=owner?.effective?.[kind];
   const rows=(pool?.models||[]).filter(m=>m.enabled!==false);
   const option=(title,id)=>{const n=el(doc,'option','',title);n.value=id;return n;};
   control.replaceChildren(...(main?[]:[option('默认','follow')]),option('未配置','off'),
     ...rows.map(m=>option(m.name||m.model,'model/'+m.id)));
   const initial=!actual||actual.implicit?{mode:s.model?'off':'follow'}:actual;
   const choice=s.media[kind]||initial;
   const encode=v=>v.mode==='custom'?'model/'+v.profile_id:v.mode;
   const value=encode(choice);
   if(value.startsWith('model/')&&!rows.some(r=>'model/'+r.id===value)){
    const missing=option('连接不可用 · 请重选',value);missing.disabled=true;control.append(missing);
   }
   control.value=value;control.disabled=!pool?.version||!!s.contact&&!owner;
   control.onchange=()=>{
    if(state!==s||s.saving)return;
    const value=control.value;
    if(value===encode(initial))delete s.media[kind];
    else s.media[kind]=value.startsWith('model/')?{mode:'custom',profile_id:value.slice(6)}:{mode:value};
   };
  }
 }
 const modelName=id=>{const m=state.models.find(m=>m.id===id);return m?m.name||m.model:id||'默认';};
 function paintModel(){
  paintMedia();paintBudget();
  const button=q('.ce-model'),model=state.models.find(m=>m.id===state.model);
  button.disabled=!!state.saving;
  q('.ce-model .ce-pick-text').textContent=modelName(state.model);
  button.dataset.empty=String(!state.model);
  const provider=[model?.provider_name,model?.provider,model?.protocol].find(v=>typeof v==='string'&&v.length<52&&!v.includes('/'));
  const context=Number(model?.context_window);
  const facts=[provider==='custom'?'自定义连接':provider,model?.model!==model?.name?model?.model:'',context>0?'上下文 '+context.toLocaleString('zh-CN'):null].filter(Boolean);
  q('.ce-api-note').textContent=!state.model?'':!model?'当前模型不可用，请重新选择。':facts.join(' · ');
 }
 q('.ce-model').onclick=()=>{
  if(menuOwner===q('.ce-model'))return closeMenu(true);
  if(!state.modelsLoaded){error('');void ensureModels(state);return;}
  if(!state.models.length&&(!state.model||state.contact?.builtin)){error('模型池里还没有可用的对话模型，请先在设置中添加。');return;}
  openMenu(q('.ce-model'),[...(state.contact?.builtin?[]:[{id:'',name:'默认'}]),...state.models].map(m=>{
   const b=el(doc,'button','ce-option');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(m.id===state.model));
   const text=el(doc,'span','ce-option-text');text.append(el(doc,'b','',m.name||m.model),...(m.model&&m.model!==m.name?[el(doc,'small','',m.model)]:[]));
   const mark=el(doc,'span','ce-option-mark');if(m.id===state.model)mark.innerHTML=EDITOR_SVG.check;b.append(text,mark);
   setModelTooltip(b,m);b.onclick=()=>{closeMenu(true);if(m.id===state.model)return;state.model=m.id;state.params=null;state.compact=state.builtinThinking=undefined;state.thinking=null;paintThinking();error('');paintModel();void loadThinking();};return b;
  }),'模型');
 };
 // The choice is kept as a patch over the model's own parameters; "跟随模型" is no patch.
 async function loadThinking(change){
  const mine=state,id=profileId(state),n=++thinkTicket;
  if(!id||!api?.onboard){mine.thinking=null;paintThinking();return;}
  if(mine.contact?.builtin){
   const spec=currentModel(mine)?.thinking;
   if(change)mine.builtinThinking=String(spec?.value??'')===String(change.value)?undefined:change;
   mine.thinking=spec&&{...spec,value:change?change.value:spec.value};paintThinking();return;
  }
  try{
   const r=check(await api.onboard({action:'pool',op:'agent_thinking',id,...(change?{key:change.key,value:change.value}:{patch:state.params||{}})}));
   if(state!==mine||n!==thinkTicket||profileId(state)!==id)return;
   if(change&&!state.model&&change.value!==''){state.model=id;paintModel();}
   if(change)state.params=Object.keys(r.patch||{}).length?r.patch:null;
   state.thinking=r.thinking;paintThinking();
  }catch(e){if(state===mine&&n===thinkTicket){if(change)error(e.message);else{state.thinking=null;paintThinking();}}}
 }
 function paintThinking(){
  const t=state.thinking,row=q('.ce-think-row'),host=q('.ce-think');
  row.hidden=false;
  if(t?.type==='integer'){
   const input=el(doc,'input','ce-integer');input.type='number';input.min=t.min;input.max=t.max;input.value=t.value??'';
   input.placeholder=state.contact?.builtin?'自动':'跟随模型';input.setAttribute('aria-label','思考预算');
   input.onchange=()=>{if(!input.checkValidity()){error('思考预算超出范围');input.value=t.value??'';return;}
    state.thinkingChange=loadThinking({key:t.key,value:input.value});};
   host.replaceChildren(input);return;
  }
  if(!t?.values?.length){host.replaceChildren(el(doc,'span','ce-unavailable',currentModel(state)?.thinking_always?'始终思考':'由模型自动决定'));return;}
  const options=[['',state.contact?.builtin?'自动':'跟随模型'],...t.values.map(v=>[String(v),THINK_NAMES[String(v)]||String(v)])],current=String(t.value??'');
  host.replaceChildren(...options.map(([value,label])=>{const b=el(doc,'button','ce-seg',label);b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(value===current));b.tabIndex=value===current?0:-1;
   b.onclick=()=>{if(value!==current)state.thinkingChange=loadThinking({key:t.key,value});};
   b.onkeydown=event=>{const d=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;if(!d)return;event.preventDefault();const all=[...host.children],n=all[(all.indexOf(b)+d+all.length)%all.length];n.focus();n.click();};return b;}));
 }

 // ---------- Leaving: × / 取消 / Esc ask before dropping unsaved changes ----------
 let closing=false;
 async function leave(){
  if(closing||!dialog.open)return;closeMenu();
  // A save under way keeps going; leaving just stops watching it (a failure is still reported).
  if(dirty()&&!state.saving){closing=true;const ok=await confirmDialog({doc,title:'放弃未保存的修改？',body:'关闭后，这次的修改不会保留。',action:'放弃'});closing=false;if(!ok)return;}
  dialog.close();
 }
 q('.ce-close').onclick=q('.ce-cancel').onclick=()=>void leave();
 dialog.addEventListener('cancel',event=>{event.preventDefault();void leave();});
 dialog.addEventListener('keydown',event=>{
  if(event.isComposing)return;
  if(event.key==='Escape'&&!event.defaultPrevented){event.preventDefault();event.stopPropagation();if(!menu.hidden)closeMenu(true);else void leave();}
  else if((event.ctrlKey||event.metaKey)&&(event.key==='Enter'||event.key==='s')){event.preventDefault();void save();}
 });
 // A save belongs to the editing that started it: if that editor was closed and
 // another opened meanwhile, a late answer neither closes nor marks the new one.
 async function save(){
  const mine=state;if(!mine||mine.saving)return;closeMenu();
  invalidateAvatar(mine);mine.saving=true;lockEditing(mine);error('');
  const here=()=>state===mine&&dialog.open;
  // What is on screen now is what gets saved, even if the editor is left meanwhile.
  capturePrompt();const label=name(),prompt=mine.promptSources[0]?.draft||'',description=bioInput.value.trim();
  const promptChanges=mine.roleEdit?.prompts.filter(p=>p.draft!==p.text).map(p=>({id:p.id,version:p.version,text:p.draft}));
  try{
   // The newest thinking choice is part of this save, however late its answer.
   for(let p;p!==mine.thinkingChange;)await (p=mine.thinkingChange);
   const media=Object.keys(mine.media).length?mine.media:undefined;
   const options=media||mine.compact!==undefined||mine.builtinThinking?{id:profileId(mine),role_id:roleId(mine),media,context:mine.compact,thinking:mine.builtinThinking}:null;
   const commitModels=async(role_id,preview=false)=>{
    if(!options)return;
    const r=await api.onboard({action:'pool',op:'contact_models',expected_version:mine.pool.version,...options,role_id,preview});
    if(!r?.ok){
     try{
      const refreshed=await chatModels();
      if(refreshed?.pool){mine.pool=refreshed.pool;mine.models=refreshed.models||mine.models;}
     }catch{}
     throw Error(r?.errors?.join('，')||r?.error||'模型连接保存失败');
    }
   };
   if(mine.contact?.builtin==='user'){
    check(await api.builtinRole({action:'save',builtin:'user',profile_version:mine.roleEdit.profile_version,...(mine.userColor!==mine.roleEdit.user_ring_color?{user_ring_color:mine.userColor}:{}),...(mine.avatarChanged?{avatar:mine.avatar}:{}),...(mine.avatarRotationChanged?{avatar_rotation:mine.avatarRotation}:{})}));
    if(here())dialog.close();
   }else if(mine.roleEdit){
    const r=mine.roleEdit;
    check(await api.builtinRole({action:'save',builtin:mine.contact.builtin,profile_version:r.profile_version,...(mine.libraryScope?{library_scope:mine.libraryScope}:{}),...(r.prompt_directory?{prompt_directory:r.prompt_directory}:{}),name:label,description,...(mine.avatarChanged?{avatar:mine.avatar||''}:{}),...(mine.avatarRotationChanged?{avatar_rotation:mine.avatarRotation}:{}),prompts:promptChanges,...(mine.model!==r.model_id?{model_id:mine.model,model_version:r.model_version}:{}),...(options?{model_options:options,model_version:r.model_version}:{})}));
    await store.refresh();if(here())dialog.close();
   }else{
    if(mine.pendingHistory.length)await flushPromptHistory(mine);
    if(prompt!==mine.prompt&&mine.libraryScope)await promptLibraryCall(api,'scope',{library_scope:mine.libraryScope});
    if(!mine.contact){
     const nextEffects=normalizeContactEffects(mine.effects,mine.ring);
     if(options&&!options.media)await commitModels('',true);
     const created=await store.create({request_id:mine.createId,name:label,description,model_id:mine.model||'',...(mine.params?{model_parameters:mine.params}:{}),...(mine.avatarRotationChanged?{avatar_rotation:mine.avatarRotation}:{}),prompt_text:prompt,...(mine.ring?{ring:mine.ring}:{}),...(Object.keys(nextEffects).length?{effects:nextEffects}:{}),...(mine.avatar?{avatar:mine.avatar}:{})});
     // Promote the created contact immediately so a subsequent commitModels error
     // leaves the editor in update mode for this contact instead of looping create.
     mine.contact=created;
     mine.prompt=prompt;
     mine.promptHash=created.prompt_hash||mine.promptHash;
     for(const {section} of mine.promptRows)section.text=section.draft;
     mine.avatarChanged=false;
     mine.avatarRotationChanged=false;
     await commitModels(created.id);
     if(here())dialog.close();return;
    }
    const c=mine.contact,p={id:c.id};
    if(label!==c.name)p.name=label;
    if(description!==(c.description||''))p.description=description;
    if(mine.avatarChanged||mine.avatarRotationChanged)p.avatar_expected_revision=c.avatar_revision;
    const prevEffects=normalizeContactEffects(c.effects,c.ring||''),nextEffects=normalizeContactEffects(mine.effects,mine.ring);
    if(JSON.stringify(nextEffects)!==JSON.stringify(prevEffects)){p.effects=Object.keys(nextEffects).length?nextEffects:null;p.ring=nextEffects.inner_animation||'';}
    else if(mine.ring!==(c.ring||''))p.ring=mine.ring;
    if(mine.avatarChanged)p.avatar=mine.avatar||'';
    if(mine.avatarRotationChanged)p.avatar_rotation=mine.avatarRotation;
    if(mine.model!==(c.model_inherited?'':c.model_id)){p.model_id=mine.model;if(!mine.model)p.model_unconfigured=true;}
    if(JSON.stringify(mine.params||null)!==JSON.stringify(c.model_parameters||null))p.model_parameters=mine.params||null;
    if(prompt!==mine.prompt){p.prompt_text=prompt;p.prompt_hash=mine.promptHash;}
    if(Object.keys(p).length>1){
     await commitModels(c.id,true);
     const updated=await store.update(p);
     // Promote committed revisions immediately so a subsequent commitModels error
     // does not replay stale prompt_hash / avatar_expected_revision on retry.
     if(updated&&typeof updated==='object'){
      if(p.prompt_text!==undefined){
       for(const {section} of mine.promptRows){
        if(section.text===section.draft)continue;
        if(mine.libraryScope)mine.pendingHistory.push({id:section.id,text:section.text});
        section.text=section.draft;
       }
      }
      mine.contact=updated;
      mine.prompt=prompt;
      mine.promptHash=updated.prompt_hash||mine.promptHash;
      mine.avatarChanged=false;
      mine.avatarRotationChanged=false;
     }
    }
    await flushPromptHistory(mine);
    await commitModels(c.id);
    if(here())dialog.close();
   }
  }catch(e){if(here())error(e.message);else report(e);}
  finally{mine.saving=false;if(state===mine)unlockEditing(mine);}
 }
 q('.ce-save').onclick=()=>void save();
 dialog.addEventListener('close',()=>{if(dialog.open)return;closePromptLibrary?.();stopPreviewLoop();closeMenu();unlockEditing(state);state=null;error('');});

 // Match the enabled model pool even when the provider labels an alias incorrectly.
 async function chatModels(){
  const [rows,view]=await Promise.all([store.models(),api?.onboard?api.onboard({action:'pool',op:'view'}).catch(()=>null):null]);
  const kinds=new Map((view?.models||[]).map(m=>[m.id,m]));
  const models=(Array.isArray(rows)?rows:[]).filter(m=>{const v=kinds.get(m.id);return v?.enabled!==false;}).map(m=>({...kinds.get(m.id),...m,context_window:m.context_window||kinds.get(m.id)?.context_window||0}));
  if(!view?.ok)throw Error(view?.errors?.join('，')||'模型连接读取失败');
  return {models,pool:view};
 }
 async function open(id,section){
  if(dialog.open)return;unlockEditing(state);error('');const mine=++ticket;
  try{
   const self=id===selfContact;
   const detail=self?{builtin:'user'}:id?await store.detail(id):null;
   const models=[];
   if(mine!==ticket||dialog.open)return;
   const roleEdit=detail?.builtin?check(await api.builtinRole({action:'read',builtin:detail.builtin})):null;
   if(mine!==ticket||dialog.open)return;
   // Older running hosts can still edit contacts while the new library
   // waits for a desktop restart. Never use a previous owner's scope.
   let libraryScope=roleEdit?.library_scope;
   if(!roleEdit&&api.builtinRole){
    try{libraryScope=(await promptLibraryCall(api,'scope')).library_scope;}
    catch{ /* opening the library will show the host error */ }
    if(mine!==ticket||dialog.open)return;
   }
   if(roleEdit)for(const p of roleEdit.prompts)p.draft=p.text;
   const model=detail?.builtin?roleEdit.model_id||'':detail?.model_inherited?'':detail?.model_id||'';
   const initialEffects=detail?.builtin?{}:normalizeContactEffects(detail?.effects,roleEdit?.ring||detail?.ring||'');
   state={libraryScope,pendingHistory:[],media:{},createId:crypto.randomUUID(),ring:initialEffects.inner_animation||roleEdit?.ring||detail?.ring||'',effects:initialEffects,contact:detail,roleEdit,models,model,params:detail?.model_parameters&&Object.keys(detail.model_parameters).length?detail.model_parameters:null,thinking:null,
    avatar:roleEdit?.avatar??(detail&&detail.avatar_rev!==0?store.avatar(detail.id):''),avatarChanged:false,avatarTicket:0,avatarRotationChanged:false,
    avatarRotation:structuredClone(roleEdit?.avatar_rotation||detail?.avatar_rotation||{mode:(roleEdit?.avatar||(detail&&(detail.avatar_rev??store.avatar(detail.id))))?'custom':'off',intervalSeconds:900,nextAt:0,id:'',digest:''}),prompt:detail?.prompt??'',promptHash:detail?.prompt_hash||'',
   };
   invalidateAvatar(state);
   for(const button of pageButtons)button.hidden=self&&button.dataset.page!=='appearance';
   dialog.dataset.builtin=String(!!detail?.builtin);
   dialog.dataset.creating=String(!detail);
   dialog.dataset.self=String(self);dialog.setAttribute('aria-label',self?'我的资料':detail?'编辑角色卡':'新建角色卡');
   nameInput.readOnly=self;q('.ce-user-color-row').hidden=!self;
   effectsGrid.hidden=self||!!detail?.builtin;
   for(const [key,sel] of effectSelects){sel.value=state.effects[key]||'';sel.nextElementSibling?.querySelector('.glass-select-value')&&(sel.nextElementSibling.querySelector('.glass-select-value').textContent=sel.selectedOptions[0]?.textContent||'跟随外观');}
   q('.ce-model').hidden=self;
   if(self){
    state.userColor=roleEdit.user_ring_color;
    userColor.replaceChildren(...roleEdit.palette.map(row=>{const option=el(doc,'option','',row.name);option.value=row.color;return option;}));
    userColor.value=state.userColor;
   }
   nameInput.maxLength=roleEdit?40:120;nameInput.value=roleEdit?.name||detail?.name||'智能体';bioInput.value=roleEdit?.description??detail?.description??'';
   for(const selector of ['.ce-image','.ce-video','#ce-budget','.ce-budget input']){const n=q(selector);n.disabled=true;if(n.tagName==='SELECT')n.replaceChildren();else n.value='';}
   state.promptSources=roleEdit?.prompts||[{id:'contact',title:'提示词',text:state.prompt,draft:state.prompt}];
   for(const source of state.promptSources)source.sections=roleEdit&&(source.id==='agreement'||roleEdit.prompts.length>1)?[{id:source.id,title:source.title,prefix:'',present:true,order:0,text:source.draft,draft:source.draft}]:promptSections(source.draft);
   state.promptRows=state.promptSources.flatMap(source=>source.sections.map(section=>({source,section})));
   selectedPrompt=0;promptInput.value=state.promptRows[0]?.section.draft||'';
   q('.ce-prompt-layer').replaceChildren(...state.promptRows.map((row,index)=>{const b=el(doc,'button','',row.section.title);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(index===0));b.tabIndex=index===0?0:-1;b.onclick=()=>displayPrompt(index);return b;}));
   q('.ce-save').textContent=detail?'保存':'创建';q('.ce-save').disabled=false;
   previewMode='idle';syncPreviewButtons();
   q('.ce-live-strip').hidden=self;
   q('.ce-subject').textContent=self?'我的资料':detail?name():'新建角色卡';
   q('.ce-think-row').hidden=true;q('.ce-think').replaceChildren();
   q('.ce-model .ce-pick-text').textContent=modelName(state.model);
   for(const panel of panels)panel.scrollTop=0;
   selectPage('appearance',true);
   paintFace();
   state.initial=snapshot();
   dialog.showModal();fitBio();promptInput.scrollTop=0;triggerPreviewPulse();
   // A new agent starts at its name; an existing one opens without stealing a field.
   if(section==='avatar'&&detail)avatarOptions();
   else if(detail)shell.focus({preventScroll:true});else{nameInput.focus();nameInput.select();}
   void loadSavedAvatar(state);
  }catch(e){if(mine===ticket)report(e);}
 }
 return {open,close(){ticket++;closePromptLibrary?.();doc.removeEventListener('visibilitychange',syncPreview);stopPreviewLoop();if(dialog.open)dialog.close();stopSavedAvatars?.();stopMenuKeys();menuGlide.close();disposeSelects?.();dialog.remove();}};
}
