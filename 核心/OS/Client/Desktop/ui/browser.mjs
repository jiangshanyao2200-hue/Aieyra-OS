// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupBrowser
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/browser.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {surfaceCovered} from './usage-surface.mjs';

import {workspaceBounds} from './workspace-slide.mjs';
import {visibleViewportBounds} from './settings-page.mjs';
import {el} from './views.mjs';
import {reportSystemError} from './feedback.mjs';
import {redactNoticeText} from './system-notices.mjs';
import {syncAttribute} from './interaction.mjs';

// AI-NODE: browser.surface | 浏览器标签、控制权与页面布局 | #browser-view | browser.surface, browser.cold
export function setupBrowser(api,navigation,doc=document,task=()=>undefined){
 if(typeof api.browserUser!=='function')return {close(){}};
 const $=id=>doc.getElementById(id),button=$('browser-bubble'),win=doc.defaultView||globalThis.window;
 let state={groups:[],count:0},selected='',signature='',paintKey='',layoutKey='',frame=0,closed=false,pendingPoll=null,pendingSelection='',layoutRevision=0,viewportRevision=0,skippedRetries=0,retryTimer=0,busy=false,known=false,revision=0;
 const clearRetry=()=>{if(retryTimer){clearTimeout(retryTimer);retryTimer=0;}};
 let lastError='',entered=false;
 function error(e){
  if(closed||!navigation.is('browser-view'))return;
  const reason=redactNoticeText(e?.message||e||'无法读取浏览器状态').replace(/https?:\/\/\S+/gi,'[网页地址]');
  const message=/Browser profile store is in use/.test(reason)?'浏览器资料正由另一个窗口使用。请关闭那个窗口后重试。':
   /Browser storage lock|Invalid browser storage owner/.test(reason)?'浏览器资料暂时无法打开，现有资料已保留。请关闭浏览器后重试。':
   '浏览器操作失败。'+reason;
  if(lastError!==message){lastError=message;reportSystemError(message,$('browser-error'));}
  if(!state.groups.length){$('browser-empty').hidden=false;$('browser-retry').hidden=false;}
 }
 function clearError(){lastError='';$('browser-error').textContent='';$('browser-retry').hidden=true;}
 function addressKey(event){
  if(!navigation.is('browser-view')||event.isComposing||!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='l')return;
  const group=state.groups.find(g=>g.id===selected&&!g.detached);if(!group)return;
  event.preventDefault();void command({action:'titlebar',gesture:'address',group_id:group.id}).catch(error);
 }
 doc.addEventListener('keydown',addressKey);
 async function command(args){const result=await api.browserUser({...args,task_id:task()});if(result?.ok===false)throw Error(result.error?.message||result.error||'浏览器无法执行这项操作');return result;}
 // Only the newest layout in a navigation turn can change the native view.
 // A slow acknowledgement must never delay a newer hide or replay stale bounds.
 function present(payload,key){
  if(key===layoutKey)return;
  const ticket=++layoutRevision,viewRev=viewportRevision;
  layoutKey=key;
  queueMicrotask(async()=>{
   if(closed||ticket!==layoutRevision)return;
   if(payload.visible&&pendingSelection){payload.select_group=pendingSelection;pendingSelection='';}
   try{
    const reply=await api.browserSurface(payload);
    if(reply?.ok===false)throw Error(reply.error);
    if(reply?.skipped&&payload.visible&&!closed&&ticket===layoutRevision&&navigation.is('browser-view')){
     layoutKey='';
     if(reply.pendingBounds){if(viewRev!==viewportRevision)schedule();}
     else if(skippedRetries<5){
      skippedRetries++;
      clearRetry();
      retryTimer=setTimeout(()=>{retryTimer=0;if(!closed&&ticket===layoutRevision&&navigation.is('browser-view'))schedule();},40*skippedRetries);
     }
    }else if(!reply?.skipped&&payload.visible){
     skippedRetries=0;clearRetry();
    }
   }catch(reason){if(!closed&&ticket===layoutRevision){layoutKey='';error(reason);}}
  });
 }
 function surface(){
  frame=0;if(closed)return;
  const group=state.groups.find(g=>g.id===selected),visible=!doc.hidden&&navigation.is('browser-view')&&!!group&&!group.detached&&!surfaceCovered(doc);
  if(!visible){
   pendingSelection='';present({visible:false},'hidden');
   return;
  }
  const bounds=visibleViewportBounds(workspaceBounds($('browser-surface')),win);
  if(!bounds){present({visible:false},'hidden');return;}
  const style=getComputedStyle(doc.body),variables=Object.fromEntries(['--ui-text','--ui-text-2','--ui-accent'].map(k=>[k,style.getPropertyValue(k).trim()]).filter(([,v])=>v));variables['--browser-font']=style.getPropertyValue('--os-interface-font').trim()||style.fontFamily;variables['--browser-size']=style.getPropertyValue('--os-interface-size').trim()||style.fontSize;
  const bar=getComputedStyle($('status-anchor'));
  variables['--ui-topbar-surface']=bar.backgroundColor;
  variables['--ui-topbar-filter']=bar.backdropFilter;
  const visibleGroups=selected===state.artifact_group_id?[selected]:state.groups.filter(g=>g.owner==='program/browser'&&!g.detached).map(g=>g.id);
  const tiles=visibleGroups.slice(0,12);
  if(!tiles.includes(selected))tiles.splice(11,1,selected);
  const payload={appearance:{variables,reduced:doc.body.classList.contains('reduce-motion')},visible:true,bounds,group_ids:tiles};
  present(payload,JSON.stringify([payload,pendingSelection]));
 }
 function schedule(){if(!frame&&!closed&&navigation.is('browser-view'))frame=requestAnimationFrame(surface);}
 const remeasure=()=>{viewportRevision++;schedule();};
 function paint(next){
  if(closed)return;
  next={...next,groups:(next.groups||[]).filter(g=>g.owner==='program/browser'||g.id===next.artifact_group_id)};next.count=next.groups.reduce((sum,g)=>sum+g.count,0);state=next;const rows=next.groups;if(next.selected&&rows.some(g=>g.id===next.selected))selected=next.selected;else if(!rows.some(g=>g.id===selected))selected=rows[0]?.id||'';
  const key=JSON.stringify(rows.map(g=>[g.id,g.profile,g.profile_label,g.owner,g.count,g.detached]));
  const inBrowser=navigation.is('browser-view');
  const selectedInDock=navigation.dockView?navigation.dockView==='browser-view':inBrowser;
  const viewKey=JSON.stringify([key,selected,next.count,inBrowser,selectedInDock,known]);if(viewKey===paintKey)return;paintKey=viewKey;
  button.title='浏览器'+(next.count?' · '+next.count+' 个标签':'');syncAttribute(button,'aria-current',selectedInDock?'page':'false');
  if(key!==signature){signature=key;$('browser-groups').replaceChildren(...rows.map(g=>{const b=el('button',(g.profile==='default'?'默认身份':g.profile_label||g.profile)+' · '+g.count,'quiet');b.dataset.group=g.id;b.onclick=()=>{selected=g.id;pendingSelection=g.id;state.selected=g.id;paint(state);schedule();};return b;}));}
  const group=rows.find(g=>g.id===selected);$('browser-groups').hidden=rows.length<2;$('browser-empty').hidden=!group?.detached;
  $('browser-detached').hidden=!group?.detached;$('browser-placement').hidden=!group?.detached;
  // Empty state can also be the close acknowledgement, before the dock
  // returns home. Only an actual entry may create a default window.
  if(!inBrowser)entered=false;
  else if(known&&!entered){
   entered=true;
   if(!group)void act(openDefault);
  }
  if(group&&lastError&&!busy)clearError();
  schedule();
 }
 async function act(fn){if(busy||closed)return;busy=true;clearError();try{await fn();if(!api.onBrowserChanged)await poll();}catch(e){error(e);}finally{busy=false;}}
 function poll(){
  if(closed)return Promise.resolve();
  if(pendingPoll)return pendingPoll;
  const ticket=revision;
  pendingPoll=api.browserStatus().then(next=>{
   if(closed||ticket!==revision)return;
   if(!next||next.ok===false){error(next?.error);return;}
   known=true;paint(next);
  }).catch(e=>{if(ticket===revision)error(e);}).finally(()=>{pendingPoll=null;});
  return pendingPoll;
 }
 async function openDefault(){if(state.groups.length)return;const next=await command({action:'open',profile:'default'});selected=next.selected;paint(next);}
 $('browser-retry').onclick=()=>{if(known)return act(openDefault);clearError();return poll();};
 $('browser-placement').onclick=()=>act(async()=>{const group=state.groups.find(g=>g.id===selected);if(group)paint(await command({action:'placement',group_id:group.id,detached:false}));});
 function openView(toggle=false){
  navigation.open('browser-view','浏览器',{viewKey:'browser',toggle});
  // The view event paints cached groups synchronously. Reuse the initial
  // read while it is pending and rely on the push channel once connected.
  if(navigation.is('browser-view')&&(!known||!api.onBrowserChanged))void poll();
 }
 button.onclick=()=>{
  const group=state.groups.find(row=>row.id===selected);
  if(button.dataset.moduleState==='detached'&&api.moduleAction){
   void api.moduleAction({module:'browser',action:'dock',fromTab:true}).then(result=>{if(result?.ok===false)throw Error(result.error);}).catch(error);
   return;
  }
  if(group?.detached){void act(async()=>paint(await command({action:'placement',group_id:group.id,detached:false})));return;}
  openView(true);
 };
 const onView=()=>{
  skippedRetries=0;clearRetry();
  paint(state);
  cancelAnimationFrame(frame);
  surface();
 };
 doc.addEventListener('workspace-view-change',onView);doc.addEventListener('workspace-modal-change',onView);
 doc.addEventListener('visibilitychange',remeasure);
 const appearanceObserver=new MutationObserver(schedule);appearanceObserver.observe(doc.body,{attributes:true,attributeFilter:['class','style','data-os-appearance']});
 const resize=new ResizeObserver(remeasure);resize.observe($('browser-surface'));
 win?.addEventListener?.('resize',remeasure);win?.addEventListener?.('focus',remeasure);
 // Subscribe before the first read; an older read must not replace a newer event.
 const stopChanged=api.onBrowserChanged?.(next=>{if(closed)return;revision++;if(!next||next.ok===false){error(next?.error);return;}known=true;paint(next);});
 const timer=typeof api.onBrowserChanged==='function'?null:setInterval(poll,700);void poll();
 return {open(){if(!navigation.is('browser-view'))openView();},
  async preview(url){
   const local=new URL(url);
   if(local.protocol!=='http:'||local.hostname!=='127.0.0.1'||!local.port||local.username||local.password||!/^\/[a-f0-9]{24}\/index[.]html$/.test(local.pathname))throw Error('项目预览地址已失效');
   const next=await command({action:'open',profile:'default',url:local.href});
   selected=next.selected;paint(next);if(!navigation.is('browser-view'))openView();
  },close(){closed=true;clearRetry();doc.removeEventListener('keydown',addressKey);stopChanged?.();clearInterval(timer);cancelAnimationFrame(frame);resize.disconnect();appearanceObserver.disconnect();doc.removeEventListener('visibilitychange',remeasure);win?.removeEventListener?.('resize',remeasure);win?.removeEventListener?.('focus',remeasure);doc.removeEventListener('workspace-view-change',onView);doc.removeEventListener('workspace-modal-change',onView);void api.browserSurface({visible:false});}};
}
