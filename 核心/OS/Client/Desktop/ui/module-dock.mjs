// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupModuleDock
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/module-dock.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {mergeModuleOrder,setupModuleGestures,reorderOnly} from './module-gestures.mjs';
import {installTitlebarDrag} from './titlebar-drag.mjs';
import {mountProgramIcon} from './program-icons.mjs';
import {syncAttribute,syncProperty} from './interaction.mjs';


// AI-NODE: topbar.order | 顶栏换位与菜单槽位 | export function setupModuleDock | topbar.detach
// AI-CHAIN: os.home -> topbar.order | 首页顶栏拖动只重排可见槽位，保留宿主目录 | topbar | topbar.detach
export function setupModuleDock(api,{tabs,current=()=>'',goHome=()=>{},onError=()=>{}},doc=document){
 for(const [page,tab] of Object.entries(tabs))mountProgramIcon(tab,page);
 if(typeof api?.moduleState!=='function'||typeof api?.moduleDetach!=='function')return {close(){},state:()=>({})};
 const MODULE_OF=Object.fromEntries(Object.keys(tabs).map(id=>[id,id]));
 const win=doc.defaultView;let modules={},closed=false,menu=null,dismissMenu=null;
 const entries=Object.entries(tabs).filter(([page,tab])=>tab&&MODULE_OF[page]);
 // AI-SPEC: ui.detached-module-tabs | 任意可拆出程序（设置、中枢、Link 等）在独立窗口打开时统一隐藏主顶栏入口，避免点击冲突把独立窗口拉回；放回或关闭时自动恢复 | 知识库/02-中枢下钻知识路标与缺陷治本执行计划.md
 function paint(){
  for(const [id,tab] of fixed)syncProperty(tab.dataset,'moduleState',modules[id]?.detached?'detached':'docked');
  for(const [page,tab] of entries){
   const row=modules[MODULE_OF[page]]||{};
   const state=row.detached?'detached':row.starting?'starting':'docked';
   const hideDetached=page!=='home'&&!!row.detached;
   const needsAccount=tab.hasAttribute('data-account-required')&&row.available!==true;
   syncProperty(tab.dataset,'moduleState',state);syncProperty(tab,'hidden',hideDetached||needsAccount);syncProperty(tab.dataset,'parked',String(!!row.parked));
   if(['browser','settings'].includes(page)&&tab.parentElement)syncProperty(tab.parentElement,'hidden',hideDetached);
   syncAttribute(tab,'aria-description',reorderOnly(page)?'沿顶栏拖动调整顺序，保留在主窗口':row.detached?'已在独立窗口打开；右键管理独立窗口':'点击在 OS 中查看；拖出顶栏，或用右键菜单在独立窗口中打开');
  }
 }
 // AI-SPEC: desktop.detach-navigation | 当前页实际拆出才恢复来源会话，其他模块的同步不能抢导航 | 知识库/共识/模块/M02-桌面外壳与顶栏导航.md
 function leaveDetached(previous){
  const page=String(current()).replace(/(?:-module)?-view$/,'');
  if(page!=='home'&&!previous[page]?.detached&&modules[page]?.detached)goHome();
 }
 let restored=false;
 function accept(value){if(closed||!value?.modules)return;
  const previous=modules;modules={...modules,...value.modules};gestures.accept(value.order);paint();leaveDetached(previous);
  // A late initial read can move the selected tab without resizing the dock.
  // Subsequent drag saves must leave the user's scroll position alone.
  if(!restored&&Array.isArray(value.order)){
   restored=true;dock?.dispatchEvent?.(new Event('module-order-ready'));
  }
 }
 function acceptSettings(value){if(closed||value?.key!=='settings')return;accept({modules:{settings:{...modules.settings,detached:value.placement==='detached'}}});}
 async function action(page,choice='detach',point={}){
  closeMenu();
  try{const result=await api.moduleAction({module:page,action:choice,...point});if(result?.ok===false)throw Error(result.error);accept(result);}
  catch(error){onError(error.message||'模块操作未完成。');}
 }
 const detach=(page,point)=>action(page,'detach',point);
 function closeMenu(){menu?.remove();menu=null;if(dismissMenu)doc.removeEventListener('pointerdown',dismissMenu,true);dismissMenu=null;}
 function openMenu(page,tab,at){
  if(reorderOnly(page))return;
  closeMenu();
  if(typeof api.moduleMenu==='function'){
   void api.moduleMenu({page,x:at.x,y:at.y}).then(choice=>{if(closed)return;if(['detach','dock','close','open','restart'].includes(choice))return action(page,choice);tab.focus();}).catch(error=>onError(error.message));return;
  }
  menu=doc.createElement('div');menu.className='module-dock-menu';menu.setAttribute('role','menu');
  const choices=modules[page]?.detached?[['open','打开独立窗口'],['dock','放回 OS'],['close','关闭独立窗口']]:[['detach','在独立窗口中打开']];
  if(modules[page]?.can_restart && modules[page]?.web_contents_id)choices.push(['restart','重启此程序']);
  for(const [choice,label]of choices){const item=doc.createElement('button');item.type='button';item.setAttribute('role','menuitem');item.textContent=label;item.onclick=()=>{void action(page,choice);};menu.append(item);}
  Object.assign(menu.style,{position:'fixed',left:Math.round(at.x)+'px',top:Math.round(at.y)+'px',zIndex:2147483000});
  doc.body.append(menu);menu.children?.[0]?.focus();
  dismissMenu=event=>{if(!menu?.contains(event.target))closeMenu();};
  doc.addEventListener('pointerdown',dismissMenu,true);
  menu.onkeydown=event=>{if(event.key==='Escape'){event.preventDefault();closeMenu();tab.focus();}};
 }
 async function save(order){
  // Read the current owner once on drop, never on pointer movement.
  const current=await api.moduleState();
  if(closed)return;
  const value=await api.moduleOrder({order:mergeModuleOrder(current.order,order)});
  if(value?.ok===false)throw Error(value.error);
  return value;
 }
 // The hamburger stays available even while Contacts is detached. It shares
 // program drag feedback, but never occupies a movable program slot.
 const menuButton=doc.getElementById?.('dock-sessions');
 const fixed=menuButton&&!entries.some(([id])=>id==='contacts')?[['contacts',menuButton]]:[];
 const gestures=setupModuleGestures({entries,fixed,detach,save,preview:api.moduleDragPreview,onError,doc});
 const unbind=[installTitlebarDrag(doc,api)];
 const dock=doc.getElementById?.('desktop-dock');
 if(dock&&menuButton){
  const mask=()=>dock.toggleAttribute('data-scrolled',dock.scrollLeft>0);
  mask();
  dock.addEventListener('scroll',mask,{passive:true});
  unbind.push(()=>dock.removeEventListener('scroll',mask));
 }
 for(const [page,tab] of entries){
  tab.draggable=false;
  if(reorderOnly(page))continue;
  const context=event=>{event.preventDefault();openMenu(page,tab,{x:event.clientX,y:event.clientY});};
  const key=event=>{if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10')){event.preventDefault();const r=tab.getBoundingClientRect();openMenu(page,tab,{x:r.left,y:r.bottom+4});}};
  tab.addEventListener('contextmenu',context);tab.addEventListener('keydown',key);
  unbind.push(()=>{tab.removeEventListener('contextmenu',context);tab.removeEventListener('keydown',key);});
 }
 const stop=api.onModuleState?.(accept);
 const stopSettings=api.onExtensionState?.(acceptSettings);
 void api.moduleState().then(accept).catch(()=>{});
 void api.extensionState?.().then(value=>value.windows?.forEach(acceptSettings)).catch(()=>{});
 return {state:()=>modules,entries:()=>entries,paint,detach:(page,point={})=>detach(page,point),close(){closed=true;gestures.close();closeMenu();stop?.();stopSettings?.();unbind.forEach(fn=>fn());}};
}
