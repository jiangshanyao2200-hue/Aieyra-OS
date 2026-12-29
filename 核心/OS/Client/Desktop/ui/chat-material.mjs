// AI-CHAIN: settings.profile -> ui.chat-stream | Per-agent chat foreground, independent of program wallpaper. | appearance | appearance.corners
import {mountWallpaper} from '../../../../../中枢/UI/program-wallpaper.mjs';

const valid=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max;
export function chatMaterial(profile,override){
 const veil=valid(profile?.chatOpacity,1)?profile.chatOpacity:.18;
 const blur=valid(profile?.chatBlur,32)?profile.chatBlur:12;
 return {veil:valid(override?.veil,1)?override.veil:veil,blur:valid(override?.blur,32)?override.blur:blur};
}

// Before profile-backed preferences only native program overlays had this
// feature. The host imports a legacy field once, never after an explicit reset.
function legacyValues(win,program){
 if(['home','conversation','workspace'].includes(program))return;
 try{
  const row=JSON.parse(win.localStorage.getItem('aieyra.chat.material.v1.'+program)||'null');
  if(row)return {veil:row.veil,blur:row.blur};
 }catch{/* Profile preferences remain available when Chromium storage is off. */}
}

export function mountChatMaterial(doc,veil,call){
 const win=doc.defaultView;
 let mounted=null,scope='',previous=null;
 function clear(){
  mounted?.destroy();mounted=null;scope='';previous=null;
  delete doc.body.dataset.chatMaterial;
  veil.style.removeProperty('--chat-veil');
  veil.style.removeProperty('--chat-blur');
  veil.style.removeProperty('--chat-agent-veil');
 }
 function paint(frame){
  const {program,profile,identity}=frame;
  // Code uses the 'workspace' role (Mira). Only the Iris drawing sidebar
  // lacks the fullscreen foreground material.
  if(!call||!program||program==='iris'||frame.sidebar||!frame.layered){
   if(mounted)clear();
   return;
  }
  const key=frame.owner||program;
  if(key!==scope){
   if(mounted)clear();
   scope=key;
   doc.body.dataset.chatMaterial='true';
   const legacy=legacyValues(win,program);
   mounted=mountWallpaper({doc,kind:program,
    chat:{title:identity?.name||(program==='home'?'Eyra':'当前角色'),request:({action,key,value})=>
     call(action==='set'?{channel:key,value}:{legacy})},
    obstacle:()=>doc.getElementById('composer'),
    project:({veil:amount,blur},overrides)=>{
     veil.style.setProperty('--chat-veil',String(amount));
     veil.style.setProperty('--chat-blur',blur+'px');
     if(Object.hasOwn(overrides,'veil'))veil.style.setProperty('--chat-agent-veil',String(amount));
     else veil.style.removeProperty('--chat-agent-veil');
    }});
  }
  const defaults=chatMaterial(profile);
  if(previous?.veil!==defaults.veil||previous?.blur!==defaults.blur){
   previous=defaults;
   mounted.update(defaults);
  }
 }
 return {paint,suspend(){if(mounted)clear();},close(){if(mounted)clear();}};
}
