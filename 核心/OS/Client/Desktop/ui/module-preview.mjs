// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupModulePreview
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/module-preview.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 顶栏程序图标的悬停预览：独立或内嵌的程序共用原生提示层与生命周期（原属桌面模式，桌面模式退役后独立保留）。
import {setPreviewTooltip} from './tooltip.mjs';
import {setNavigationLabel} from './motion.mjs';

// AI-NODE: ui.preview | 顶栏原生程序预览 | #desktop-dock | topbar.previews
// AI-CHAIN: os.home -> ui.preview | 设置、中枢、Workspace 和首页共用预览 | topbar | topbar.previews
export function setupModulePreview(api,moduleDock,doc=document,contacts=null){
 if(typeof api?.deskPreview!=='function')return {close(){}};
 const unbind=[],root=doc.documentElement,viewport=()=>({width:root.clientWidth,height:Math.max(1,root.clientHeight-56)});
 let epoch=0,timer=0,closed=false;
 const change=()=>{epoch++;clearTimeout(timer);};doc.addEventListener('workspace-view-before-change',change);
 const entries=new Map(moduleDock?.entries?.()||[]);
 for(const [page,id] of [['home','dock-home'],['operations','dock-operations'],['hub','dock-hub'],['settings','api-bubble']]){
  const tab=doc.getElementById(id);if(tab)entries.set(page,tab);
 }
 const location=doc.getElementById('route-title');
 const names={operations:'运营',servers:'服务器管理',onboarding:'设置',home:'主页',hub:'中枢',center:'中枢',updates:'软件更新',link:'Link',contacts:'联系人',settings:'设置',sessions:'会话',executor:'Aria'};
 const labelEntries=new Map(entries);
 for(const [page,id] of [['contacts','dock-contacts'],['sessions','dock-sessions']]){
  const tab=doc.getElementById(id);if(tab)labelEntries.set(page,tab);
 }
 let hovered='',focused='';
 const sharedViews={home:['home','conversation-view','group-view','growth-room-view'],code:['code-module-view'],workspace:['workspace-module-view'],operations:['operations-module-view'],hub:['hub-view']};
 const route=()=>(doc.body.dataset.dockView||doc.body.dataset.view)?.replace(/(?:-module)?-view$/,'')||'home';
 const labelFor=page=>names[page]||(page.startsWith('system-')&&doc.getElementById(page+'-view')?.getAttribute('aria-label'))||labelEntries.get(page)?.getAttribute('aria-label')||'主页';
 const paintTitle=()=>setNavigationLabel(location,labelFor(hovered||focused||route()));
 const stopRoleNames=contacts?.subscribe(rows=>{
  const label=rows.find(row=>row.program==='executor')?.name||'Aria';
  if(names.executor===label)return;
  names.executor=label;
  if(route()==='executor')paintTitle();
 });
 const warm=[];
 for(const [page,tab] of labelEntries){
  const enter=()=>{hovered=page;paintTitle();};
  const leave=()=>{if(hovered===page){hovered='';paintTitle();}};
  const focus=()=>{if(tab.matches(':focus-visible')){focused=page;paintTitle();}};
  const blur=()=>{if(focused===page){focused='';paintTitle();}};
  const events={pointerenter:enter,pointerleave:leave,focus,blur};
  for(const [type,listen] of Object.entries(events))tab.addEventListener(type,listen);
  unbind.push(()=>{for(const [type,listen] of Object.entries(events))tab.removeEventListener(type,listen);});
  if(!entries.has(page))continue;
  const views=sharedViews[page];
  const shared=!!views;
  if(shared)tab.dataset.sharedSurface='true';
  const current=()=>!doc.hidden&&views.includes(doc.body.dataset.view||'home')&&doc.getElementById('dock-sessions')?.getAttribute('aria-expanded')!=='true'&&!doc.querySelector('dialog:modal');
  const initial=()=>({module:page,title:tab.getAttribute('aria-label')||'程序',...viewport(),url:'',state:'正在读取预览'});
  let last,pending;
  const fallback=()=>last?{...last,state:'上次画面'}:{...initial(),state:'暂未取得画面'};
  async function read(){
   const detached=!!moduleDock?.state?.()[page]?.detached;
   if(shared&&!current()&&!detached)return fallback();
   const mine=epoch;
   if(pending?.epoch===mine)return pending.task;
   const task=(async()=>{
    const r=await api.deskPreview({module:page});
    if(closed||detached!==!!moduleDock?.state?.()[page]?.detached||shared&&(mine!==epoch||!current()&&!detached)||!r?.available)return fallback();
    last={...initial(),url:r.url,width:r.width,height:r.height,state:r.stale?'上次画面':''};
    return last;
   })();
   pending={task,epoch:mine};
   try{return await task;}finally{if(pending?.task===task)pending=null;}
  }
  if(shared)warm.push(()=>{if(current())void read().catch(()=>{});});
  unbind.push(setPreviewTooltip(tab,read,()=>last?{...last,state:'上次画面'}:initial()));
 }
 // 避免在顶栏切页过渡帧期间抢占 GPU 截屏；延迟至空闲窗口后再预热缩略图。
 let idleId=0;
 const cancelSchedule=()=>{clearTimeout(timer);timer=0;if(idleId&&typeof cancelIdleCallback==='function'){cancelIdleCallback(idleId);idleId=0;}};
 const runWarm=()=>{
  idleId=0;
  if(closed||doc.hidden)return;
  for(const run of warm)run();
 };
 const schedule=()=>{
  paintTitle();
  cancelSchedule();
  timer=setTimeout(()=>{
   timer=0;
   if(closed||doc.hidden)return;
   if(typeof requestIdleCallback==='function')idleId=requestIdleCallback(runWarm,{timeout:600});
   else runWarm();
  },520);
 };
 for(const event of ['workspace-view-change','workspace-modal-change','visibilitychange'])doc.addEventListener(event,schedule);
 schedule();
 return {close(){closed=true;stopRoleNames?.();change();cancelSchedule();doc.removeEventListener('workspace-view-before-change',change);for(const event of ['workspace-view-change','workspace-modal-change','visibilitychange'])doc.removeEventListener(event,schedule);for(const stop of unbind)stop();}};
}
