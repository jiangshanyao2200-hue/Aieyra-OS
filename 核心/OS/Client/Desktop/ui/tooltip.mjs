// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: DELAY; installed; toolVisuals; setTooltipRows; setPreviewTooltip; setModelTooltip; showModelTooltip; hideModelTooltip; tipPlacement; setupTooltips; configureTooltips
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/tooltip.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// One tooltip lifetime for DOM and native surfaces. Visuals belong to Theme.
import {modelCardData,modelCardText,renderModelCard} from './model-card.mjs';
import {previewCardData,renderPreviewCard} from './preview-card.mjs';
import {tooltipRows,tooltipRowsText,renderTooltipText,renderTooltipRows,topbarTipAnchor,placeTopbarTip,placeMenuTip} from './tooltip-content.mjs';
import {animateUI,cancelMotion} from './motion.mjs';
const DELAY=180,PREVIEW_DELAY=450,GAP=8,EDGE=8;
const installed=new WeakMap(),models=new WeakMap(),previews=new WeakMap(),previewCache=new WeakMap(),details=new WeakMap();let serial=0;
// Tool visualizations and chat reading/stream surfaces are read directly or expanded by click.
// Never pop hover tooltips over chat messages, tool streams, delegate cards or folded previews.
const toolVisuals='.stage-pane,.tool-digest,.tool-receipt,.desktop-terminal-view,.hx-receipt,.plan-card,[data-tool-visualization],#conversation-content,#home-recent-work,#home-current-tool,.shared-chat-messages,.program-messages,.aieyra-tool-stream,.aieyra-delegate-panel,.chat-entry,.chat-layer-feed,.chat-layer-live,.chat-layer-tool-ticker,.chat-layer-details,.brief-disclosure,.turn-tool-lines';
export function setTooltipRows(anchor,value){
 const rows=tooltipRows(value);if(rows)details.set(anchor,rows);else details.delete(anchor);const text=tooltipRowsText(rows);
 if(text){if(anchor.dataset.tip!==text)anchor.dataset.tip=text;}else delete anchor.dataset.tip;
 setupTooltips(anchor.ownerDocument)?.refresh(false,anchor);
}
export function setPreviewTooltip(anchor,read,initial=null){
 previews.set(anchor,{read,initial});anchor.dataset.previewTooltip='true';anchor.dataset.tip=anchor.getAttribute('aria-label')||'程序预览';setupTooltips(anchor.ownerDocument);
 return ()=>{previews.delete(anchor);delete anchor.dataset.previewTooltip;installed.get(anchor.ownerDocument)?.hide();};
}
// AI-NODE: lib.model-tip | 模型提示 | export function setModelTooltip | foundation.tooltip
export function setModelTooltip(anchor,model){
 models.set(anchor,typeof model==='function'?model:()=>model);const value=typeof model==='function'?model():model;
 const text=value?modelCardText(value):'点击选择对话模型';if(anchor.dataset.tip!==text)anchor.dataset.tip=text;
 const state=setupTooltips(anchor.ownerDocument);state?.refresh(false,anchor);return anchor;
}
export function showModelTooltip(anchor,model){setModelTooltip(anchor,model);setupTooltips(anchor.ownerDocument)?.showNow(anchor);}
export function hideModelTooltip(doc=globalThis.document,immediate=false){installed.get(doc)?.hide(immediate);}
export function tipPlacement(anchor,size,view,gap=GAP,edge=EDGE){
 const below=anchor.bottom+gap,above=anchor.top-gap-size.height;
 const belowRoom=view.height-edge-below,aboveRoom=anchor.top-gap-edge;
 const top=size.height<=belowRoom?below:size.height<=aboveRoom?above:
  belowRoom>=aboveRoom?Math.max(edge,Math.min(below,view.height-size.height-edge)):edge;
 const left=Math.max(edge,Math.min(view.width-size.width-edge,anchor.left+anchor.width/2-size.width/2));
 return {left:Math.round(left),top:Math.round(top)};
}
export function setupTooltips(doc=globalThis.document){
 const win=doc?.defaultView;
 if(!win?.MutationObserver||!doc.documentElement||installed.has(doc))return installed.get(doc)||null;
 const state={skip:()=>false,native:()=>null,close,refresh,hide,showNow(node){if(anchor===node&&bubble){refresh();return;}hide();anchor=node;show(node);}};installed.set(doc,state);
 const skipped=node=>!!node?.closest?.('#avatar-eyra,#eyra-trigger,#presence-avatar,.sd-row,.sd-pick')||
  node?.matches?.(':is(#model-display,#account-status)[aria-expanded=true]')||!!node?.closest?.(toolVisuals)||state.skip(node);
 let timer=0,anchor=null,bubble=null,remote=null,shownText='',closed=false,preview=null,poll=0,generation=0;
 let captureUntil=0,blurTimer=0,dockPointer=null;
 const draggingDock=()=>dockPointer!=null||doc.body.classList.contains('module-dragging');
 const retained=()=>bubble&&Date.now()<captureUntil;
 const listeners=[];
 const listen=(node,event,fn,capture=false)=>{node.addEventListener(event,fn,capture);listeners.push(()=>node.removeEventListener(event,fn,capture));};
 function absorb(node){
  const text=node.getAttribute('title');node.removeAttribute('title');
  if(text){node.dataset.tip=text;if(!node.getAttribute('aria-label')&&!node.textContent?.trim())node.setAttribute('aria-label',text);}
  else if(text==='')delete node.dataset.tip;
 }
 const sweep=root=>{
  if(root.nodeType!==1)return;
  if(root.hasAttribute('title'))absorb(root);
  else if(root.tagName==='title'&&root.namespaceURI==='http://www.w3.org/2000/svg'){root.remove();return;}
  if(!root.childElementCount)return;
  for(const node of root.querySelectorAll('[title]'))absorb(node);
  for(const node of root.querySelectorAll('svg title'))node.remove();
 };
 const visible=node=>node?.isConnected&&!doc.hidden&&doc.body.dataset.visible!=='false'&&(!node.checkVisibility||node.checkVisibility({checkVisibilityCSS:true}));
 function describe(add){
  if(!anchor||!bubble)return;
  const ids=new Set((anchor.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));
  if(add)ids.add(bubble.id);else ids.delete(bubble.id);
  if(ids.size)anchor.setAttribute('aria-describedby',[...ids].join(' '));else anchor.removeAttribute('aria-describedby');
 }
 function hide(immediate=false){
  // Focus restoration may run before the visibility observer. A retired
  // control must lose its bubble before the replacement takes that space.
  // Never leave the previous account's amounts fading under an opened card.
  if(anchor?.id==='account-status')immediate=true;
  if(!immediate&&bubble&&(!anchor?.isConnected||anchor.hidden||anchor.closest?.('[hidden]')||!anchor.dataset.tip))immediate=true;
  captureUntil=0;win.clearTimeout(blurTimer);win.clearTimeout(timer);win.clearTimeout(poll);generation++;preview=null;timer=0;describe(false);anchor=null;shownText='';
  if(remote){void Promise.resolve(remote({action:'hide',...(immediate?{immediate:true}:{})})).catch(()=>{});remote=null;}
  if(bubble){const old=bubble;bubble=null;const remove=()=>{try{old.hidePopover?.();}catch{}old.remove();};
   if(immediate||old.className==='ui-tip-accessible'){cancelMotion(old);remove();}
   else{const raw=parseFloat(win.getComputedStyle(old).opacity),from=Number.isFinite(raw)?raw:1;const animation=animateUI(old,[{opacity:from},{opacity:0}],{kind:'fast',key:'tip-presence'});if(animation)void animation.finished.then(remove,remove);else remove();}
  }
 }
 function refresh(reposition=false,source=null){
  // A live metric/model publication only owns its own tooltip. Visibility
  // mutations still retire other anchors through the shared observer.
  if(source&&source!==anchor)return;
  // Before the hover delay expires there is nothing to repaint. The show
  // boundary checks visibility once, rather than on every streaming mutation.
  if(!anchor||!bubble)return;
  if(!anchor.isConnected||anchor.hidden||doc.hidden||doc.body.dataset.visible==='false'||!anchor.dataset.tip||skipped(anchor)){hide(true);return;}
  const layout=anchor.dataset.tipLayout==='title'?'title':'';
  const model=modelCardData(models.get(anchor)?.()),rows=details.get(anchor),text=anchor.dataset.tip,signature=JSON.stringify([text,model,preview,rows,layout]),changed=signature!==shownText;if(!changed&&!reposition)return;
  // Live session revisions often publish the same model. Check layout only
  // when content, position or the anchor's own visibility has been invalidated.
  if(!visible(anchor)){hide(true);return;}shownText=signature;
  bubble.className=remote?'ui-tip-accessible':preview?'ui-tip program-preview':model?'ui-tip model-hover':'ui-tip';
  if(changed){if(preview&&!remote)renderPreviewCard(bubble,preview);else if(model&&!remote)renderModelCard(bubble,model);else if(rows&&!remote)renderTooltipRows(bubble,rows);else if(remote)bubble.textContent=preview?[preview.title,preview.state].join('，'):text;else renderTooltipText(bubble,text,layout);}
  const rect=anchor.getBoundingClientRect(),topbar=topbarTipAnchor(anchor);
  if(remote){void Promise.resolve(remote({action:'show',text,topbar,...(layout?{layout}:{}),...(model?{model}:{}),...(preview?{preview}:{}),...(rows?{rows}:{}),x:rect.left,y:rect.top,width:rect.width,height:rect.height})).catch(()=>{});return;}
  const menu=anchor.closest('.ui-topbar-menu');
  if(topbar||menu)bubble.dataset.topbarTip=menu?'menu':'bar';else bubble.removeAttribute('data-topbar-tip');
  const size=bubble.getBoundingClientRect();
  const place=menu?placeMenuTip(menu.getBoundingClientRect(),rect,size,{left:0,top:0,right:win.innerWidth,bottom:win.innerHeight}):
   topbar?placeTopbarTip(topbar,size.width):tipPlacement(rect,size,{width:win.innerWidth,height:win.innerHeight});
  bubble.style.left=place.left+'px';bubble.style.top=place.top+'px';
 }
 // AI-SPEC: desktop.preview-owner | 提示和内容刷新绑定当前锚点；旧预览不能盖住新的操作目标 | 知识库/共识/模块/M02-桌面外壳与顶栏导航.md
 function show(node){
  if(draggingDock()||!visible(node)||!node.dataset.tip||skipped(node))return;
  remote=state.native(node);
  bubble=doc.createElement('div');bubble.id='ui-tip-'+ ++serial;bubble.className=remote?'ui-tip-accessible':'ui-tip';bubble.setAttribute('role','tooltip');
  // Popover keeps tips above modal dialogs; native tips retain a local a11y node.
  if(!remote&&bubble.showPopover)bubble.setAttribute('popover','manual');
  doc.body.append(bubble);if(!remote)try{bubble.showPopover?.();}catch{}
  const source=previews.get(node),read=source?.read,mine=generation;
  if(read)preview=(!node.dataset.sharedSurface&&previewCache.get(node))||previewCardData({module:node.dataset.viewKey||'',title:node.dataset.tip,state:'',url:'',...(typeof source.initial==='function'?source.initial():source.initial)});
  describe(true);refresh();
  if(read){const update=async()=>{
   let next;try{next=await read();}catch{next={title:node.dataset.tip,state:'预览暂不可用'};}
   if(mine!==generation||anchor!==node||closed)return;
   if(!visible(node)){hide(true);return;}preview=previewCardData(next);if(preview)previewCache.set(node,preview);refresh();poll=win.setTimeout(update,1500);
  };void update();}
 }
 const observer=new win.MutationObserver(records=>{
  let affected=false,hidden=false,moved=false,visibilityChanged=false;
  for(const r of records){
   // Fast path: when no tooltip anchor is active, ignore style/class/hidden churn completely.
   if(r.type==='attributes'){
    if(r.attributeName==='title'){if(r.target.hasAttribute('title'))absorb(r.target);}
    if(!anchor)continue;
    if(r.attributeName==='class'||r.attributeName==='style'){
     if(r.target===anchor||r.target.contains(anchor)){affected=true;visibilityChanged=true;}
     continue;
    }
    if(r.target===anchor||anchor.contains(r.target))affected=true;
    if((r.attributeName==='hidden'||r.attributeName==='data-visible')&&r.target.contains(anchor)){
     affected=true;hidden||=r.target.hidden||r.target.dataset.visible==='false';
    }
   }else{
    for(const node of r.addedNodes){if(node.nodeType===1)sweep(node);}
    if(!anchor)continue;
    if(anchor.contains(r.target))affected=true;
    if([...r.addedNodes,...r.removedNodes].some(node=>node===anchor||node.contains?.(anchor))){affected=true;moved=true;}
   }
  }
  if(!anchor||!affected)return;
  if(hidden||!anchor.isConnected||!anchor.dataset.tip||doc.hidden||doc.body.dataset.visible==='false'||!visible(anchor)){hide(true);return;}
  if(bubble)refresh(moved||visibilityChanged);
 });
 observer.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['title','data-tip','data-tip-layout','hidden','data-visible','class','style']});sweep(doc.documentElement);
 const target=event=>{if(event.target?.closest?.(toolVisuals))return null;const node=event.target?.closest?.('[data-preview-tooltip]')||event.target?.closest?.('[data-tip]');return node&&!skipped(node)?node:null;};
 const delay=node=>previews.has(node)?PREVIEW_DELAY:DELAY;
 function enter(event){
  if(draggingDock()||event.buttons)return;
  const node=target(event);if(node===anchor&&(bubble||timer)||retained()&&!node&&!doc.hasFocus())return;hide();if(!node)return;
  anchor=node;timer=win.setTimeout(()=>{timer=0;if(anchor===node)show(node);},delay(node));
 }
 listen(doc,'pointerover',enter,true);
 listen(doc,'focusin',event=>{if(!event.target?.closest?.('[data-menu-input=pointer]')&&event.target?.matches?.(':focus-visible'))enter(event);},true);
 listen(doc,'focusout',event=>{if(anchor?.contains(event.target)&&!anchor.contains(event.relatedTarget)&&!anchor.matches(':hover')&&!retained())hide();},true);
 // Windows can consume the final snipping chord before the renderer receives it.
 function screenshotKey(e){return e.key==='PrintScreen'||e.key==='Meta'||e.metaKey&&(e.key==='Shift'||e.shiftKey&&e.code==='KeyS');}
 listen(doc,'keydown',e=>{if(bubble&&screenshotKey(e)){captureUntil=Date.now()+1500;if(remote)void Promise.resolve(remote({action:'capture-grace'})).catch(()=>{});return;}hide();},true);
 // Pointer capture can cause another pointerover before the drag threshold.
 // Discard the old native preview, pending read and hover timer together.
 listen(doc,'pointerdown',event=>{
  const dock=event.button===0&&event.isPrimary!==false&&event.target?.closest?.('#desktop-dock button');
  if(dock)dockPointer=event.pointerId;
  hide(!!dock);
 },true);
 const releaseDock=event=>{if(event.pointerId===dockPointer)dockPointer=null;};
 for(const name of ['pointerup','lostpointercapture'])listen(doc,name,releaseDock,true);
 listen(doc,'pointercancel',event=>{releaseDock(event);hide(true);},true);
 listen(win,'blur',()=>{dockPointer=null;});
 listen(doc,'wheel',()=>hide(),true);
 listen(doc.documentElement,'pointerleave',()=>{if(!retained())hide();});listen(doc,'visibilitychange',()=>hide(true));listen(doc,'workspace-view-before-change',()=>hide(true));
 function scrolled(event){
  if(!anchor||event.target!==doc&&!event.target.contains?.(anchor))return;
  const node=anchor,stillAddressed=node.matches(':hover')||node.matches(':focus-visible');
  // A focused titlebar may scroll by a pixel while fitting its text. Reposition
  // the same bubble rather than tearing it down and restarting the hover delay.
  if(stillAddressed&&visible(node)&&!skipped(node)){if(bubble)refresh(true);}else hide();
 }
 listen(win,'blur',()=>{if(!retained())hide(true);else blurTimer=win.setTimeout(()=>{if(!doc.hasFocus()||!anchor?.matches(':hover'))hide(true);},Math.max(0,captureUntil-Date.now()));});listen(win,'scroll',scrolled,true);listen(win,'resize',()=>hide(true));listen(win,'pagehide',close);
 function close(){if(closed)return;closed=true;hide(true);observer.disconnect();for(const stop of listeners)stop();installed.delete(doc);}
 return state;
}
export function configureTooltips(doc,options){const state=setupTooltips(doc);if(state)Object.assign(state,options);}
