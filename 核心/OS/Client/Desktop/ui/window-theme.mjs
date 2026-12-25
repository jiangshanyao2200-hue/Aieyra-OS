// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: applyBackground; applyWindowTheme; subscribeWindowTheme
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/window-theme.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {setupMotion} from './motion.mjs';
setupMotion();
import {applyAppearance} from './appearance.mjs';
import {applyChatLayout,contactChatLayout} from './chat-layout.mjs';
import {paintBackground,paintChannels} from './background.mjs';
import {mountWallpaper} from '../../../../../中枢/UI/program-wallpaper.mjs';
import {watchPresentation} from './live-presentation.mjs';
let paint=paintBackground,channels=paintChannels,lastBackground,quick;
function bindWallpaper(body){
 const win=body.ownerDocument?.defaultView,api=win?.aieyraExtension?.programWallpaper?win.aieyraExtension:win?.aieyra;
 if(!api?.programWallpaper)return;
 const file=win.location.pathname.split('/').pop();
 const kind=body.classList.contains('canvas-window')?body.dataset.module:body.classList.contains('settings-extension')?'settings':body.classList.contains('contacts-module')?'contacts':file==='conversation.html'?'conversation':
  file==='extension.html'?'document':'';
 return mountWallpaper({doc:body.ownerDocument,api,kind,native:!!kind,hostOnly:file==='settings-window.html',
  obstacle:program=>program==='home'?body.querySelector('#screen > .chat-layer-mini .chat-layer-avatar'):null,
  project:({blur,veil})=>channels(body,blur,veil)});
}
export function applyBackground(body,profile={}){
 paint(body,profile);
 if(body===globalThis.document?.body){
  lastBackground=profile;
  quick??=bindWallpaper(body);
  quick?.update(profile);
 }
}
watchPresentation(new URL('./background.mjs',import.meta.url),({paintBackground:next,paintChannels:nextChannels})=>{
 if(typeof next!=='function')throw Error('背景模块缺少 paintBackground');
 try{if(lastBackground)next(document.body,lastBackground);}
 catch(error){if(lastBackground)paint(document.body,lastBackground);throw error;}
 paint=next;channels=nextChannels||paintChannels;if(lastBackground)quick?.update(lastBackground);
 window.dispatchEvent(new Event('aieyra:background-updated'));
});
export function applyWindowTheme(body,value){
 if(!value||value.ok===false)return;applyBackground(body,value);
 if(value.settings&&value.fields)applyAppearance(body,value.settings,value.fields);
}
// AI-SPEC: desktop.theme-publish | 主窗与子窗分别订阅同一外观提交；关闭后回执不得重写文档 | 知识库/共识/模块/M02-桌面外壳与顶栏导航.md
export function subscribeWindowTheme(api,body,{chat=false,onProfile=()=>{}}={}){
 let closed=false,running=null,pending=false,profile={};
 const win=body.ownerDocument?.defaultView;
 let project=chat,paintLayout=applyChatLayout;
 const render=(paint,source)=>paint(body.style,typeof source==='function'?source(profile):profile.chatLayout);
 const layout=()=>{if(chat)render(paintLayout,project);};
 // Replace the pure layout projection, never the mounted editor or draft owner.
 const stopLayout=chat&&watchPresentation(new URL('./chat-layout.mjs',import.meta.url),next=>{
  if(closed)return false;
  const nextProject=chat===contactChatLayout?next.contactChatLayout:chat;
  if(typeof next.applyChatLayout!=='function'||typeof chat==='function'&&typeof nextProject!=='function')
   throw Error('对话布局缺少可用的投影方法');
  try{render(next.applyChatLayout,nextProject);}
  catch(error){layout();throw error;}
  paintLayout=next.applyChatLayout;project=nextProject;
 });
 win?.addEventListener('os-scale',layout);
 function applyInitial({profile:p,appearance:a}={}){
  if(closed)return;
  if(p){profile=p;applyBackground(body,profile);}
  if(a?.ok!==false&&a?.settings&&a?.fields)applyAppearance(body,a.settings,a.fields);
  if(p){layout();onProfile(profile);}
 }
 async function readLatest(){
  try{
   while(pending&&!closed){
    pending=false;
    try{
     const [profileResult,appearanceResult]=await Promise.allSettled([api.profile(),api.appearance({action:'os_appearance_read'})]);
     if(closed||pending)continue;
     const p=profileResult.value,a=appearanceResult.value;
     if(p?.ok!==false&&p?.profile){profile=p.profile;applyBackground(body,profile);}
     if(a?.ok!==false&&a?.settings&&a?.fields)applyAppearance(body,a.settings,a.fields);
     if(p?.ok!==false&&p?.profile){layout();onProfile(profile);}
     if(profileResult.status==='rejected'&&appearanceResult.status==='rejected')throw profileResult.reason;
    }catch(error){if(!pending&&!closed)throw error;}
   }
  }finally{running=null;}
 }
 function refresh(){
  if(closed)return Promise.resolve();
  pending=true;
  return running??=Promise.resolve().then(readLatest);
 }
 const stop=api.onSettingsChanged?.(event=>{if(['saveProfile','appearance'].includes(event.method))void refresh().catch(()=>{});});
 return {applyInitial,refresh,close(){closed=true;pending=false;stop?.();if(stopLayout)stopLayout();win?.removeEventListener('os-scale',layout);}};
}
