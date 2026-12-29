// AI-CHAIN: contacts.drawer -> hub.growth | 账号资料与成员在线状态，群聊保留 Eyra 动效 | contacts
import {createRoleRing,paintRoleRing,roleIdentity,normalizeContactEffects,applyContactEffects} from '../../../../中枢/UI/role-identity.mjs';
import {normalizeChatLayout} from '../../Client/Desktop/ui/chat-layout.mjs';

export const communityName='Aieyra OS 共创';
export const roomName=communityName+'群';

// Hub, directory and chat share the same public identity. An alias is a
// display fallback only. Never use it to associate a person with a station.
const clean=value=>typeof value==='string'?value.trim():'';
const placeholder=/^(?:成员\s*[#＃]?\s*\d+|未公开姓名|未共享名片)$/;
const legacyRole=/^(?:Eyra|Aieyra OS)$/i;
const ownCard=(member,viewer)=>Number.isSafeInteger(viewer)&&viewer>0&&member?.id===viewer;
export function memberName(member,publicStation='',viewer){
 const mine=ownCard(member,viewer);
 const username=clean(member?.username),name=clean(member?.name);
 if(mine||member?.accountCard!==false){
  if(username&&!placeholder.test(username))return username;
  if(name&&!placeholder.test(name)&&(mine||member?.accountCard===true||!legacyRole.test(name)))return name;
 }
 for(const alias of [clean(member?.station),clean(publicStation)]){
  if(alias&&!placeholder.test(alias)&&!legacyRole.test(alias))return alias;
 }
 return '共创伙伴';
}

// The contact search also reads nickname and bio. Redact hidden cards before
// handing a directory row to any consumer, including search and face caches.
export function visibleMember(row,viewer){
 // Keep live presence and expiry updates attached to the original row.
 if(row.accountCard!==false||ownCard(row,viewer))return row;
 const {username,nickname,bio,avatar,...visible}=row;
 return {...visible,name:memberName(row),hasAvatar:false};
}

// A directory seat is distinct from a local contact or a message author.
// Pass only the public fields used by the list and read-only profile.
function publicMember(row,viewer){
 const visible=visibleMember(row,viewer);
 const member={
  id:row.id,name:memberName(row,'',viewer),hasAvatar:visible.hasAvatar===true,
  online:typeof row.online==='boolean'?row.online:null,
  working:row.working===true,workingUntil:Number.isFinite(row.workingUntil)?row.workingUntil:0,
  updated:Number.isSafeInteger(row.updated)?row.updated:0
 };
 for(const field of ['accountCard','joined'])if(typeof row[field]==='boolean')member[field]=row[field];
 for(const field of ['username','nickname','bio','station','activeIssueTitle','activeTaskTitle']){
  if(clean(visible[field]))member[field]=clean(visible[field]);
 }
 if(row.appearance){
  const {ring,innerColor,size,effects}=row.appearance;
  const style=normalizeContactEffects(effects,ring);
  member.appearance={ring:style.inner_animation,effects:style};
  if(typeof innerColor==='string'&&/^#[a-f\d]{6}$/i.test(innerColor))member.appearance.innerColor=innerColor;
  if(Number.isFinite(size))member.appearance.size=size;
 }
 return member;
}

export function memberLabel(member,seat,{detail=false}={}){
 const mine=ownCard(member,seat);
 const busy=member.online===true&&member.working===true&&member.workingUntil>Date.now();
 const state=member.online==null?'状态未知':!member.online?'离线':busy?'开发中':'在线';
 const task=busy&&(member.activeTaskTitle||member.activeIssueTitle);
 const extra=detail&&(task||(mine||member.accountCard!==false)&&(member.nickname||member.bio));
 return [mine&&'我',state,extra&&extra!==memberName(member,'',seat)&&extra].filter(Boolean).join(' · ');
}

export function advanceDirectoryPage(rows,seen,page,after=0){
 if(!page||typeof page!=='object'||page.ok===false){
  const err=Error('成员目录响应无效');
  if(page?.state)err.roomState=page.state;
  throw err;
 }
 if(!Number.isSafeInteger(page.seat)||page.seat<1)throw Error('成员目录缺少有效工位');
 const seats=Array.isArray(page.seats)?page.seats:[];
 let cursor=Number.isSafeInteger(after)&&after>=0?after:0;
 let added=0;
 for(const row of seats){
  if(!Number.isSafeInteger(row?.id)||row.id<=cursor||seen.has(row.id))throw Error('成员目录游标未前进');
  seen.add(row.id);
  rows.push(row);
  cursor=row.id;
  added++;
 }
 if(page.more&&added===0)throw Error('成员目录缺少游标');
 return {after:cursor,added,more:Boolean(page.more&&added>0)};
}

export function publicEyra(profile){
 const identity=roleIdentity(profile,'matrix');
 // A detached window may have a different scale. Publish the saved size,
 // never overwrite the same identity each time a smaller pane opens.
 const diameter=normalizeChatLayout(profile.chatLayout).eyraAvatar/.7;
 const size=Math.max(24,Math.min(84,Math.round(diameter*.46)));
 const effects=normalizeContactEffects(profile.roles?.matrix?.effects||profile.effects,identity.ring);
 return {...identity,name:identity.name.trim().slice(0,48)||'Eyra',appearance:{ring:identity.ring,innerColor:identity.innerColor,size,effects}};
}
export function peopleDirectory({doc,profile,call,onUpdate,onPerson}){
 const win=doc.defaultView,avatars=new Map(),targets=new WeakMap();
 let disposed=false,epoch=0,timer,busy=false,retry=false,stopped=false,version=0,seat=0,lastKey='',synced='',limit=40;
 let members=[],more=false,hint='正在读取',heartbeat=0,appearanceKey='',card=null;
 const active=()=>!doc.hidden&&doc.body.dataset.visible!=='false';
 const avatarSize=m=>Math.min(84,Math.max(24,Number(m.appearance?.size)||40));
 const visible=new Set();
 function release(node){watch?.unobserve(node);visible.delete(node);targets.delete(node);}
 function paint(node,data){
  const avatar=avatars.get(data.key)?.avatar||data.identity.avatar;
  paintRoleRing(node,{...data.identity,avatar},'idle',doc,{live:visible.has(node)&&active(),history:true});
 }
 const watch=win.IntersectionObserver?new win.IntersectionObserver(records=>{
  for(const entry of records){
   const node=entry.target,data=targets.get(node);
   if(!data||!node.isConnected){release(node);continue;}
   if(entry.isIntersecting){
    visible.add(node);
    if(active()&&data.hasAvatar&&!avatars.get(data.key)?.avatar)void loadPhoto(node);
   }else if(!visible.delete(node))continue;
   paint(node,data);
  }
 },{rootMargin:'64px'}):null;
 function visibility(){
  for(const node of visible){
   const data=targets.get(node);
   if(!node.isConnected||!data)release(node);
   else{
    paint(node,data);
    if(active()&&data.hasAvatar&&!avatars.has(data.key))void loadPhoto(node);
   }
  }
  win.clearTimeout(timer);
  if(active()&&!stopped)void runRefresh();
 }
 doc.addEventListener('visibilitychange',visibility);
 const visibilityWatcher=new win.MutationObserver(visibility);
 visibilityWatcher.observe(doc.body,{attributes:true,attributeFilter:['data-visible']});
 async function loadPhoto(node){
  const data=targets.get(node);if(!data)return;
  const {key,id}=data;
  if(!avatars.has(key)){
   if(avatars.size>=160)avatars.delete(avatars.keys().next().value);
   avatars.set(key,{request:call({action:'avatar',seat:id}).catch(()=>null)});
  }
  const item=avatars.get(key);
  if(item.retryAt)return;
  const value=await item.request;
  if(!/^data:image\/(png|jpeg|webp);base64,/.test(value?.avatar)){
   if(avatars.get(key)===item)avatars.set(key,{retryAt:Date.now()+30000});
   return;
  }
  if(targets.get(node)!==data||disposed||data.epoch!==epoch)return;
  item.avatar=value.avatar;
  paint(node,data);
 }
 function identityFor(member){
  const a=member.appearance||{};
  return {role:'matrix',name:memberName(member,'',seat),ring:a.ring||'pulse',effects:normalizeContactEffects(a.effects,a.ring),innerColor:/^#[a-f\d]{6}$/i.test(a.innerColor)?a.innerColor:''};
 }
 function face(member,node,{chat=false}={}){
  const a=member.appearance||{},id=member.id;
  const key=JSON.stringify([id,member.updated||0,memberName(member,'',seat),!!member.hasAvatar,member.accountCard]);
  const previous=node&&targets.get(node);
  const style=JSON.stringify(a);
  if(previous?.epoch===epoch&&previous.key===key&&previous.style===style&&previous.chat===chat){
   if(visible.has(node)&&active()){
    if(node.dataset.haloLive!=='true')paint(node,previous);
    if(member.hasAvatar&&!avatars.has(key))void loadPhoto(node);
   }
   return node;
  }
  const identity=identityFor(member);
  if(!node)node=createRoleRing(identity,{doc,history:true});
  node.classList.add('growth-face');
  const size=avatarSize(member);
  node.style.setProperty('--public-size',size+'px');
  if(chat){
   node.style.setProperty('--public-ratio',String(size/84));
   if(a.size)node.style.setProperty('--public-avatar',Math.round(size/.46)+'px');
   else node.style.removeProperty('--public-avatar');
  }
  const data={id,key,identity,epoch,chat,style,hasAvatar:!!member.hasAvatar};
  targets.set(node,data);
  if(watch)watch.observe(node);else visible.add(node);
  // The shared message column already painted a static portrait. Only the
  // visible rows need a second paint to start their live halo and photo.
  if(!chat||previous||visible.has(node))paint(node,data);
  if(active()&&member.hasAvatar&&visible.has(node))void loadPhoto(node);
  return node;
 }
 function decorate(node,member){
  node.dataset.growthSeat=member.id;
  node.dataset.growthSelf=String(seat>0&&member.id===seat);
  node.dataset.online=member.online==null?'unknown':String(!!member.online);
  applyContactEffects(node,member.appearance?.effects);
 }
 const presentation=Object.freeze({identityFor,face,release,decorate,label:(member,options)=>memberLabel(member,seat,options)});
 function closePerson(){
  const previous=card;
  if(!previous)return;
  previous.onClose();
  previous.view?.close();
 }
 function openPerson(id,opener=doc.activeElement){
  const member=members.find(m=>m.id===id);
  if(disposed||!member||!onPerson)return false;
  closePerson();
  const button=opener?.matches?.('[aria-haspopup="dialog"]')?opener:null;
  const current={id,onClose(){
   // A delayed native close event cannot deselect a subsequently opened card.
   if(card!==current)return;
   card=null;
   button?.setAttribute('aria-expanded','false');
  }};
  card=current;
  button?.setAttribute('aria-expanded','true');
  try{
   current.view=onPerson({doc,member,opener,directory:presentation,onClose:current.onClose});
  }catch(error){
   current.onClose();
   throw error;
  }
  return true;
 }
 function notify(){
  // A work lease may expire while the returned directory is unchanged.
  const key=JSON.stringify([seat,hint,members,more,members.map(m=>memberLabel(m,seat))]);
  if(key!==lastKey){
   if(card){
    const member=members.find(m=>m.id===card.id);
    if(member)card.view?.update(member);
    else closePerson();
   }
   const next=JSON.stringify(members.map(m=>[m.id,m.updated,m.name,m.accountCard,m.appearance,m.hasAvatar]));
   const changed=appearanceKey!==next;
   appearanceKey=next;lastKey=key;version++;onUpdate(changed);
  }
 }
 async function syncLocal(){
  const stamp=epoch,p=profile()||{};
  if(!seat||typeof p!=='object'||!('eyraName' in p||'eyraAvatar' in p||p.roles?.matrix))return;
  // The login supplies the portrait and author. Only animate it like this Eyra.
  const {appearance}=publicEyra(p);
  const key=JSON.stringify([seat,appearance]);
  if(key===synced)return;
  const data=await call({action:'profile',seat,styleOnly:true,appearance,request:win.crypto.randomUUID()});
  if(epoch!==stamp||disposed)return;
  synced=key;
  return data.profile;
 }
 async function runRefresh(){
  if(disposed||!active())return;
  if(busy){retry=true;return;}
  busy=true;const stamp=epoch;
  win.clearTimeout(timer);
  try{
   const rows=[],seen=new Set();let page,after=0,step;
   do{
    page=await call({action:'directory',after});
    if(disposed||stamp!==epoch)return;
    if(seat&&page?.seat&&seat!==page.seat){reset();return;}
    step=advanceDirectoryPage(rows,seen,page,after);
    seat=page.seat;
    after=step.after;
   }while(rows.length<limit&&step.more);
   if(heartbeat<Date.now()){
    try{await call({action:'presence',seat});}catch{}
    if(disposed||stamp!==epoch)return;
    heartbeat=Date.now()+35000;
   }
   members=rows.filter(row=>row.placeholder!==true&&row.unknown!==true).map(row=>publicMember(row,seat));
   more=!!page.more;hint='';stopped=false;notify();
   // Keep a single request per revision while repainting every visible copy.
   // Failed photos use the existing directory poll, never an extra timer.
   const due=new Set(),now=Date.now();
   for(const [key,item] of avatars)if(item.retryAt<=now){avatars.delete(key);due.add(key);}
   if(active()&&due.size)for(const node of visible){
    const data=targets.get(node);
    if(node.isConnected&&data?.hasAvatar&&due.has(data.key))void loadPhoto(node);
   }
   // 同步形象失败时保留已读取的成员在线状态，避免上传错误被当作断网。
   try{if(await syncLocal())retry=true;}catch{if(epoch===stamp){hint='形象同步中';notify();}}
  }catch(error){
   if(disposed||stamp!==epoch)return;
   hint=({disabled:'暂未开放',signedOut:'请先登录'})[error.roomState]||'连接中断';
   if(error.roomState){reset(true);return;}
   else members=members.map(m=>({...m,online:null,working:false}));
   notify();
  }finally{
   if(stamp===epoch&&!disposed){busy=false;if(active()&&!stopped)timer=win.setTimeout(runRefresh,retry?50:20000);retry=false;}
  }
 }
 function refresh(){
  stopped=false;
  return runRefresh();
 }
 function reset(stop=false){
  closePerson();
  win.clearTimeout(timer);
  epoch++;busy=false;retry=false;stopped=stop;heartbeat=0;seat=0;members=[];synced='';more=false;limit=40;avatars.clear();watch?.disconnect();visible.clear();
  if(!stop)hint='正在读取';
  notify();if(!stop)void runRefresh();
 }
 win.queueMicrotask(runRefresh);
 return {get members(){return members;},get hint(){return hint;},get version(){return version;},get more(){return more;},
  expand(){limit+=40;void refresh();},...presentation,reset,refresh,openPerson,
  get summary(){return hint||(!members.length?'暂无成员':members.length+(more?'+':'')+' 人 · '+members.filter(m=>m.online).length+' 人在线');},
  dispose(){disposed=true;closePerson();epoch++;watch?.disconnect();visibilityWatcher.disconnect();visible.clear();doc.removeEventListener('visibilitychange',visibility);win.clearTimeout(timer);avatars.clear();}};
}
