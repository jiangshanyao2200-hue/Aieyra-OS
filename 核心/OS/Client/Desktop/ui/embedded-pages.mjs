// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupEmbeddedPages
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/embedded-pages.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 页面导航：宿主发来的 home / link / control / eyra 请求在 OS 主界面内执行。
export function setupEmbeddedPages(api,navigation,{desktop,openLink,openBrowser,openSettings,openContacts,openIris,openCode,openWorkspace,apps,onError},doc=document){
 let modules={},closed=false;
 const report=e=>onError?.(e?.message||'页面操作未完成。');
 async function navigate({page}){
  if(closed||modules.home?.detached&&page!=='home')return;
  // 会话入口不占用主页，保留正在使用的程序。
  if(page==='session-inbox'&&desktop.showInbox)desktop.showInbox();
  // Closing an attached app returns to the existing desktop state. Only a direct Home click folds Eyra.
  else if(page==='home')navigation.home();
  else if(page==='link'||page==='control')await (openLink?openLink():apps?.open('link'));
  else if(page==='browser')await openBrowser?.();
  else if(page==='contacts')await openContacts?.();
  else if(page==='iris-contact')await openIris?.();
  else if(['code','workspace'].includes(page)&&modules[page]?.detached)await api.moduleAction({module:page,action:'open'});
  else if(page==='code')openCode?.();
  else if(page==='workspace')openWorkspace?.();
  else if(apps?.has(page))await apps.open(page);
  else if(page==='settings')await (openSettings?openSettings({toggle:false}):doc.getElementById('api-bubble')?.click());
  else if(page==='hub')doc.getElementById('dock-hub')?.click();
  else if(page==='eyra')desktop.showEyra();
  else if(page==='collapse-eyra')desktop.collapseEyra();
 }
 const stops=[api.onNavigate(value=>{void navigate(value).catch(report);}),api.onModuleState?.(state=>{if(state?.modules)modules=state.modules;})];
 const ready=(typeof api.moduleState==='function'?api.moduleState().catch(()=>null):Promise.resolve(null))
  .then(state=>{if(state?.modules)modules=state.modules;return api.pagesReady?.();}).catch(report);
 // Restore the page without recreating any product window or conversation DOM.
 const last=desktop.restorePage;
 if(last==='settings')void ready.then(()=>navigate({page:last})).catch(report);
 return {ready,close(){closed=true;stops.forEach(stop=>stop?.());}};
}
