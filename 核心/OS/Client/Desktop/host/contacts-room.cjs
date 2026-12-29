'use strict';
// AI-CHAIN: desktop.ipc -> contacts.groups | The two room renderers share a local, signed-in draft. Only an explicit send crosses the service boundary. | contacts
const {randomUUID}=require('node:crypto');
const {growthSurface}=require('./growth-surface.cjs');

function createContactsRoom(client){
 let epoch=0,revision=0,current=null,draftSession='',read=0,confirmed=0;
 const reset=()=>{epoch++;current=null;draftSession='';};
 const owner=()=>client.status().user?.id;
 // A credential refresh notifies every window even when the same account
 // stays signed in. Suspend this edit until a fresh room confirms its seat.
 // Keep the claimed object so an in-flight delivery retains its lock.
 client.subscribe(signedIn=>{
  if(!signedIn||!current?.owner||current.owner!==owner()){reset();return;}
  epoch++;current.suspended=true;current.revision=++revision;
 });
 const snapshot=()=>({text:current.text,revision:current.revision,sending:current.sending});
 const changed=()=>({ok:false,code:'ROOM_CHANGED',error:'登录状态已变化，请重新打开共创群'});
 const conflict=()=>({ok:false,code:'ROOM_DRAFT_CONFLICT',error:'另一窗口已更新草稿',draft:snapshot()});
 const empty=seat=>({seat,owner:owner(),text:'',request:'',revision:++revision,sending:false});
 return async function contactsRoom(p){
  const stamp=epoch;
  // Closing a hidden window must not require a network read. This local
  // marker identifies a continuous draft owner, never an account or a post.
  if(p?.action==='draft_session'){
   const matches=current?.owner&&current.owner===owner()&&client.status().signedIn;
   return {ok:true,draftSession:matches?draftSession:''};
  }
  if(p?.action==='room'){
   const order=++read;
   const room=await growthSurface(client,'contacts',p);
   if(stamp!==epoch)return changed();
   // Two windows can read the same room concurrently. An older page for
   // this seat is useful, but must not retire a later confirmed membership.
   if(order<confirmed&&(!room?.ok||!current||current.seat!==room.seat||current.owner!==owner()))return changed();
   if(!room?.ok){
    if(room?.state==='signedOut'||room?.state==='disabled')reset();
    return room;
   }
   if(!Number.isSafeInteger(room.seat)||room.seat<1){reset();return changed();}
   if(current&&(current.seat!==room.seat||current.owner!==owner()))reset();
   confirmed=Math.max(confirmed,order);
   if(!current){current=empty(room.seat);draftSession=randomUUID();}
   current.suspended=false;
   return {...room,draft:snapshot(),draftSession};
  }
  if(p?.action!=='draft_save'&&p?.action!=='discuss')return growthSurface(client,'contacts',p);
  if(!current||current.suspended||current.seat!==p.seat||!client.status().signedIn)return changed();
  if(current.sending||p.revision!==current.revision)return conflict();
  if(p.action==='draft_save'){
   if(typeof p.text!=='string'||p.text.length>1800)return {ok:false,error:'草稿内容过长'};
   if(current.text!==p.text){
    current={...empty(p.seat),text:p.text,request:randomUUID()};
   }
   return {ok:true,draft:snapshot()};
  }
  const content=current.text.trim();
  if(!content||p.content!==content)return conflict();
  // Claim this exact edit before awaiting the service. Failed and uncertain
  // deliveries retain the same request id, including a retry from the other pane.
  const claimed=current;
  claimed.sending=true;
  try{
   const reply=await growthSurface(client,'contacts',{action:'discuss',seat:p.seat,content,request:claimed.request});
   if(stamp!==epoch||current!==claimed){
    if(reply?.ok&&current===claimed)current={...empty(claimed.seat),suspended:current.suspended};
    return changed();
   }
   if(reply?.ok)current=empty(p.seat);
   return reply?.ok?{...reply,draft:snapshot()}:reply;
  }finally{claimed.sending=false;}
 };
}
module.exports={createContactsRoom};
