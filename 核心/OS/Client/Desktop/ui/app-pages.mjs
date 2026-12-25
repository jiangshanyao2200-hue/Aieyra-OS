// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: APP_PAGES; setupAppPages
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/app-pages.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 目录里带 page 的模块在这里接到顶栏和导航；和联系人一样是主窗口里的原生视图，能拖出。
// Official program pages are generated from their package navigation metadata.
import {setupModulePage} from './module-page.mjs';
import {syncAttribute} from './interaction.mjs';
import {programPages} from '../../../Program/official/navigation.mjs';
const LINK_PAGE=Object.freeze({key:'link',title:'Aieyra Link',tab:'dock-link'});
export const APP_PAGES=Object.freeze([LINK_PAGE,...programPages]);
export function setupAppPages(api,navigation,{onError=()=>{},doc=document}={}){
 const active=APP_PAGES.filter(app=>doc.getElementById(app.tab));
 const tabs=Object.fromEntries(active.map(app=>[app.key,doc.getElementById(app.tab)]));
 const pages=new Map(active.map(({key,title})=>[key,setupModulePage(api,navigation,{
  key,title,entry:tabs[key],waitForLoad:['coding','center'].includes(key)?'dom':true,onError,doc
 })]));
 const open=key=>pages.get(key).open();
 const paint=()=>{for(const [key,tab]of Object.entries(tabs))if(tab)syncAttribute(tab,'aria-current',(navigation.dockView||navigation.current)===key+'-module-view'?'page':'false');};
 for(const [key,tab]of Object.entries(tabs))if(tab)tab.onclick=()=>void open(key).catch(e=>onError(e.message));
 let revision=0;
 async function refreshInstalled(){
  const ticket=++revision;
  try{
   const result=await api.apps({action:'list'});
   if(ticket!==revision||result?.ok===false||!Array.isArray(result?.apps))return;
   const modules=new Map(result.apps.filter(row=>row.kind==='module').map(row=>[row.module,row]));
   for(const app of programPages){
    const row=modules.get(app.key);
    const node=doc.getElementById(app.tab);
    if(node?.hasAttribute('data-installed-program'))node.toggleAttribute('data-unpinned',!row?.pinned);
    // Fixed dock buttons stay visible after disable. The active content still
    // follows the actual registry and returns to the user's last conversation.
    if(!row&&navigation.is(app.key+'-module-view'))navigation.resume();
   }
  }catch(error){if(ticket===revision)onError(error.message);}
 }
 const observe=typeof api.apps==='function';
 const unsubscribe=observe?api.onAppsChanged?.(refreshInstalled):undefined;
 if(observe)void refreshInstalled();
 doc.addEventListener('workspace-view-change',paint);paint();
 return {open,has:key=>pages.has(key),tabs,close(){revision++;unsubscribe?.();doc.removeEventListener('workspace-view-change',paint);for(const page of pages.values())page.close();}};
}
