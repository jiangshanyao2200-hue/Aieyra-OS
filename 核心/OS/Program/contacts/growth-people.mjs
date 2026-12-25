// AI-CHAIN: contacts.drawer -> hub.growth | Eyra 形象与成员在线状态 | contacts
import {createRoleRing,paintRoleRing,roleIdentity,normalizeContactEffects,applyContactEffects} from '../../../../中枢/UI/role-identity.mjs';
import {normalizeChatLayout} from '../../Client/Desktop/ui/chat-layout.mjs';

function compressAvatarDataUrl(doc,src){
 return new Promise(resolve=>{
  if(!src||typeof src!=='string')return resolve('');
  if(/^data:image\/(png|jpeg|webp);base64,/.test(src)&&src.length<=120000)return resolve(src);
  try{
   const img=new doc.defaultView.Image();
   img.onload=()=>{
    try{
     const size=96,side=Math.min(img.naturalWidth,img.naturalHeight)||size;
     const canvas=doc.createElement('canvas');canvas.width=canvas.height=size;
     const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
     ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,size,size);
     const out=canvas.toDataURL('image/webp',.86);
     resolve(out.length<=120000?out:canvas.toDataURL('image/jpeg',.82));
    }catch{resolve('');}
   };
   img.onerror=()=>resolve('');
   img.src=src;
  }catch{resolve('');}
 });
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
export function peopleDirectory({doc,profile,call,onUpdate}){
 const win=doc.defaultView,avatars=new Map(),targets=new WeakMap();
 let disposed=false,epoch=0,timer,busy=false,retry=false,version=0,seat=0,lastKey='',synced='',limit=40;
 let members=[],more=false,hint='正在读取',heartbeat=0,appearanceKey='';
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
  if(active())void refresh();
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
  return {role:'matrix',name:member.name||'Eyra',ring:a.ring||'pulse',effects:normalizeContactEffects(a.effects,a.ring),innerColor:/^#[a-f\d]{6}$/i.test(a.innerColor)?a.innerColor:''};
 }
 function face(member,node,{chat=false}={}){
  const a=member.appearance||{},id=member.id;
  const key=id+':'+member.updated;
  const previous=node&&targets.get(node);
  if(previous?.epoch===epoch&&previous.key===key&&previous.chat===chat){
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
  const data={id,key,identity,epoch,chat,hasAvatar:!!member.hasAvatar};
  targets.set(node,data);
  if(watch)watch.observe(node);else visible.add(node);
  // The shared message column already painted a static portrait. Only the
  // visible rows need a second paint to start their live halo and photo.
  if(!chat||visible.has(node))paint(node,data);
  if(active()&&member.hasAvatar&&visible.has(node))void loadPhoto(node);
  return node;
 }
 function decorate(node,member){
  node.dataset.growthSeat=member.id;
  node.dataset.online=member.online==null?'unknown':String(!!member.online);
  applyContactEffects(node,member.appearance?.effects);
 }
 function notify(){
  const key=JSON.stringify([hint,members,more]);
  if(key!==lastKey){
   const next=JSON.stringify(members.map(m=>[m.id,m.updated,m.name,m.appearance,m.hasAvatar]));
   const changed=appearanceKey!==next;
   appearanceKey=next;lastKey=key;version++;onUpdate(changed);
  }
 }
 async function syncLocal(){
  const stamp=epoch,p=profile()||{};
  if(!seat||typeof p!=='object'||!('eyraName' in p||'eyraAvatar' in p||p.roles?.matrix))return;
  const {name,avatar,appearance}=publicEyra(p);
  const key=JSON.stringify([seat,name,appearance,avatar]);
  if(key===synced)return;
  const pic=await compressAvatarDataUrl(doc,avatar);
  if(stamp!==epoch||disposed)return;
  const data=await call({action:'profile',seat,name,avatar:pic,appearance,request:win.crypto.randomUUID()});
  if(epoch!==stamp||disposed)return;
  synced=key;
  return data.profile;
 }
 async function refresh(){
  if(disposed||!active())return;
  if(busy){retry=true;return;}
  busy=true;const stamp=epoch;
  win.clearTimeout(timer);
  try{
   const rows=[];let page;
   do{
    page=await call({action:'directory',after:rows.at(-1)?.id||0});
    if(disposed||stamp!==epoch)return;
    if(seat&&seat!==page.seat){reset();return;}
    seat=page.seat;
    rows.push(...(page.seats||[]));
   }while(rows.length<limit&&page.more&&page.seats?.length);
   if(heartbeat<Date.now()){
    try{await call({action:'presence',seat});}catch{}
    if(disposed||stamp!==epoch)return;
    heartbeat=Date.now()+35000;
   }
   for(const row of rows)if(row.id===seat)row.online=true;
   members=rows;more=!!page.more;hint='';notify();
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
   if(error.roomState){members=[];seat=0;more=false;}
   else members=members.map(m=>({...m,online:null,working:false}));
   notify();
  }finally{
   if(stamp===epoch&&!disposed){busy=false;if(active())timer=win.setTimeout(refresh,retry?50:20000);retry=false;}
  }
 }
 function reset(){
  epoch++;busy=false;retry=false;heartbeat=0;seat=0;members=[];synced='';hint='正在读取';more=false;limit=40;avatars.clear();watch?.disconnect();visible.clear();
  notify();void refresh();
 }
 win.queueMicrotask(refresh);
 return {get members(){return members;},get hint(){return hint;},get version(){return version;},get more(){return more;},
  expand(){limit+=40;void refresh();},identityFor,face,release,decorate,reset,refresh,
  label:m=>m.online==null?'状态未知':m.online?'在线':'离线',
  dispose(){disposed=true;epoch++;watch?.disconnect();visibilityWatcher.disconnect();visible.clear();doc.removeEventListener('visibilitychange',visibility);win.clearTimeout(timer);avatars.clear();}};
}
