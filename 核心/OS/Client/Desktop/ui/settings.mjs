// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupSettingsWindow; readSettingsBootstrap; mountSettings
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/settings.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {mountSettingsCanvas} from '../../../Program/settings/settings-canvas.mjs';
import {setupSettingsController,checkSettings} from './settings-controller.mjs';
import {setupScrollEdges} from './scroll-edges.mjs';
import {subscribeWindowTheme} from './window-theme.mjs';
import {setMenuClearance} from './interaction.mjs';
import {reportSystemError} from './feedback.mjs';

// Window relocation preserves the renderer. Remember only a DOM focus path;
// drafts, selected layers, scroll and in-flight saves remain with their editor.
export function setupSettingsWindow(api,extension,{doc=document,notice=()=>{},onVisibility=()=>{}}={}){
  const $=id=>doc.getElementById(id),pane=$('onboarding'),placement=$('settings-extension-placement');
  const bodyColumn=$('settings-body'),navColumn=pane.querySelector('.onboard-header');
  const stops=[];let descriptor=null,closed=false,focus=null,moving=false,columns=null;
  function fitOverlay(){
    const clearance=descriptor?.overlayClearance;
    const bottom=clearance?.bottom||0;
    if(bottom&&Number.isFinite(clearance.right)&&!columns){
      columns=[bodyColumn,navColumn].map(node=>node.getBoundingClientRect());
    }
    const touches=index=>{
      if(!bottom||!Number.isFinite(clearance.right))return !!bottom&&clearance?.wide===true;
      const rect=columns[index];
      return rect.left<clearance.right&&rect.right>clearance.left;
    };
    const wide=String(touches(0)),nav=String(touches(1));
    bodyColumn.style.setProperty('--settings-overlay-space',wide==='true'?bottom+'px':'0px');
    navColumn.style.setProperty('--settings-overlay-space',nav==='true'?bottom+'px':'0px');
    if(doc.body.dataset.overlayWide!==wide)doc.body.dataset.overlayWide=wide;
    if(doc.body.dataset.overlayNav!==nav)doc.body.dataset.overlayNav=nav;
  }
  // Cache column geometry after layout. Defer ResizeObserver-driven CSS var
  // writes to rAF so observed columns never cause a synchronous ResizeObserver loop.
  let overlayFrame=0;
  const scheduleOverlay=()=>{
    columns=null;
    if(closed||overlayFrame)return;
    const win=doc.defaultView;
    if(typeof win?.requestAnimationFrame==='function'){
      overlayFrame=win.requestAnimationFrame(()=>{overlayFrame=0;if(!closed)fitOverlay();});
    }else fitOverlay();
  };
  const resize=doc.defaultView?.ResizeObserver && new doc.defaultView.ResizeObserver(scheduleOverlay);
  if(resize)for(const node of [$('view-surface'),bodyColumn,navColumn])resize.observe(node);
  stops.push(()=>{if(overlayFrame){doc.defaultView?.cancelAnimationFrame?.(overlayFrame);overlayFrame=0;}resize?.disconnect();});
  function remember(){
    const node=doc.activeElement;
    if(!pane.contains(node)&&!node?.closest?.('dialog[open],.image-crop'))return;
    focus={node,start:node.selectionStart,end:node.selectionEnd,direction:node.selectionDirection};
  }
  function restore(){
    const saved=focus,active=doc.activeElement;
    if(closed||!saved?.node.isConnected||saved.node.disabled||!(active===doc.body||active===placement||active===$('close-onboarding')||active===$('close-window')||active===saved.node))return;
    saved.node.focus({preventScroll:true});
    if(typeof saved.start==='number')saved.node.setSelectionRange(saved.start,saved.end,saved.direction);
  }
  function state(value){
    if(closed||!value)return;
    if(descriptor?.placement!==value.placement){
      columns=null;doc.body.dataset.placement=value.placement;
      const detached=value.placement==='detached';placement.textContent=detached?'放回':'独立';placement.setAttribute('aria-label',detached?'放回设置页面':'拆出为独立窗口');
      $('settings-extension-position').textContent=detached?'独立窗口':'设置';
    }
    descriptor=value;
    setMenuClearance(doc,value.overlayClearance);
    fitOverlay();
  }
  const failure=error=>{if(!closed)notice(String(error.message||error),true);};
  async function hide(){remember();try{checkSettings(await extension.hide());}catch(error){failure(error);}}
  const onFocus=()=>remember();pane.addEventListener('focusin',onFocus);
  const onPointer=()=>remember();$('status-anchor').addEventListener('pointerdown',onPointer,{capture:true});
  placement.onclick=async()=>{
    if(moving)return;moving=true;placement.disabled=true;
    try{state(checkSettings(await (descriptor?.placement==='detached'?extension.dock():extension.detach())));restore();}
    catch(error){failure(error);}finally{moving=false;placement.disabled=false;}
  };
  $('settings-extension-home').onclick=()=>Promise.resolve(extension.focusMain()).then(checkSettings).catch(failure);
  $('close-onboarding').onclick=hide;$('close-window').onclick=hide;
  $('minimize-window').onclick=()=>Promise.resolve(api.minimizeWindow()).then(checkSettings).catch(failure);
  $('maximize-window').onclick=()=>Promise.resolve(api.toggleMaximize()).then(checkSettings).catch(failure);
  const onKey=event=>{
    if(event.key!=='Escape'||event.defaultPrevented||event.isComposing)return;
    if([...doc.querySelectorAll('dialog[open]')].some(node=>node!==pane)||doc.querySelector('.glass-select[aria-expanded=true]'))return;
    event.preventDefault();void hide();
  };
  doc.addEventListener('keydown',onKey);
  stops.push(extension.onState(state),extension.onVisibility(value=>{
    if(closed)return;const changed=doc.body.dataset.visible!==String(value.visible===true);doc.body.dataset.visible=String(value.visible===true);
    if(changed)onVisibility(value.visible===true);
    if(value.visible)restore();else remember();
  }));
  return {
    async initialize(){state(checkSettings(await extension.describe()));doc.body.dataset.visible=String(descriptor.visible===true);return descriptor;},
    close(){if(closed)return;closed=true;setMenuClearance(doc,null);for(const stop of stops)stop?.();pane.removeEventListener('focusin',onFocus);$('status-anchor').removeEventListener('pointerdown',onPointer,true);doc.removeEventListener('keydown',onKey);},
  };
}

export async function readSettingsBootstrap(api){
  const result=await api.settingsBootstrap();
  if(result?.ok===false&&result.cancelled==='shutdown')return null;
  if(!result)throw Error('设置初始化未返回结果');
  return checkSettings(result);
}

export async function mountSettings(api,extension){
  const $=id=>document.getElementById(id);
  const productName=document.body.dataset.product;
  document.title='设置 · '+(productName==='Aieyra OS'?'Aieyra':productName||'Aieyra');document.body.classList.add('settings-extension');
  document.body.dataset.view='onboarding';document.body.dataset.desktopPage='settings';
  // Reuse the fixed DOM and styles, without mounting any of its workspace
  // consumers or giving the unused task controls an interactive surface.
  const pane=$('onboarding'),surface=$('view-surface');
  $('view-content').append(pane);pane.classList.add('workspace-view');pane.hidden=false;
  for(const node of [...document.body.children])if(![surface,$('status-anchor')].includes(node)&&node.tagName!=='SCRIPT'){
    node.hidden=true;node.inert=true;
  }
  for(const id of ['desktop-dock','session-indicators','usage-anchor','system-slot','view-heading']){$(id).hidden=true;$(id).inert=true;}
  $('brand-title').textContent='设置';$('settings-extension-actions').hidden=false;surface.hidden=false;
  // Use the shared close action inside the actual titlebar stacking context.
  // A fixed button inside the lower settings surface is covered by that bar.
  $('close-window').before($('close-onboarding'));$('close-window').hidden=true;
  pane.show();
  const notice=(text,error=false)=>{
    const node=$('settings-extension-status');
    if(error)reportSystemError(text,node);
    else node.textContent=text;
  };
  let canvas;
  const controller=setupSettingsController(api,{notice}),windowControls=setupSettingsWindow(api,extension,{notice,onVisibility:visible=>{
    controller.visibility(visible);if(!visible)canvas?.hide();
  }});
  const theme=subscribeWindowTheme(api,document.body,{onProfile:value=>{void controller.refreshProfile(value).catch(error=>notice(error.message,true));}});
  const backdrop=document.createElement('div');
  backdrop.className='space-background-surface settings-workspace-backdrop';
  backdrop.hidden=true;backdrop.setAttribute('aria-hidden','true');document.body.prepend(backdrop);
  const paintBackdrop=value=>{
    if(backdrop.hidden!==!value)backdrop.hidden=!value;
    if(value){
      backdrop.style.setProperty('--workspace-backdrop-left',-value.left+'px');
      backdrop.style.setProperty('--workspace-backdrop-top',-value.top+'px');
    }
  };
  // Match the wallpaper variables kept current on the settings document.
  const syncWallpaper=()=>backdrop.classList.toggle('has-space-background',document.body.classList.contains('has-space-background'));
  const wallpaper=new MutationObserver(syncWallpaper);
  wallpaper.observe(document.body,{attributes:true,attributeFilter:['class']});
  syncWallpaper();
  let backdropUpdated=false;
  const stopBackdrop=window.aieyraSettingsSurface?.onBackdrop(value=>{backdropUpdated=true;paintBackdrop(value);});
  const stopScroll=setupScrollEdges();
  window.addEventListener('beforeunload',()=>{canvas?.close();windowControls.close();controller.close();stopScroll();stopBackdrop?.();wallpaper.disconnect();theme.close();},{once:true});
  try{
    const [initial,bootstrap]=await Promise.all([windowControls.initialize(),readSettingsBootstrap(api)]);
    if(bootstrap===null)return;
    if(!backdropUpdated)paintBackdrop(initial.workspaceBackdrop);
    theme.applyInitial({profile:bootstrap.profile,appearance:bootstrap.appearance});
    await controller.initialize(bootstrap);
    canvas=mountSettingsCanvas(document);
    $('status-anchor').dataset.ready='true';
    window.performance?.mark?.('settings-interactive');
  }catch(error){notice(error.message,true);}
}
