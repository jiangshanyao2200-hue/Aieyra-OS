// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: syncProperty; syncAttribute; syncChildren; tabKeyboard; menuKey; bindMenuKeys; bindMenuPointerFocus; bindDialog; setupChoicePopover; positionMenu; topbarMenuGeometry; positionTopbarMenu
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/interaction.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Keep interaction state with the surface the user is actually reading.
export function syncProperty(node, key, value) {
  if (node[key] !== value) node[key] = value;
}

export function syncAttribute(node, key, value) {
  const text = String(value);
  if (node.getAttribute(key) !== text) node.setAttribute(key, text);
}

export function syncChildren(root, children) {
  const keep = new Set(children);
  for (let index = 0; index < children.length; index++) {
    if (root.children[index] !== children[index]) root.insertBefore(children[index], root.children[index] || null);
  }
  for (const node of [...root.children]) if (!keep.has(node)) node.remove();
}

// Window and dialog controls use the same glyph, hit area and accessible name.
export function setControlIcon(button,name,label){
 const doc=button.ownerDocument,glyph=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 const paths={close:'m4 4 8 8M12 4l-8 8',minus:'M3 8h10',plus:'M3 8h10M8 3v10',restore:'M3 7a5 5 0 1 1 .5 4M3 3v4h4',
  fit:'M2 5.5V3a1 1 0 0 1 1-1h2.5m5 0H13a1 1 0 0 1 1 1v2.5m0 5V13a1 1 0 0 1-1 1h-2.5m-5 0H3a1 1 0 0 1-1-1v-2.5',
  grid:'M5.5 2v12m5-12v12M2 5.5h12m-12 5h12',
  prev:'m10 3-5 5 5 5',next:'m6 3 5 5-5 5',edit:'m3 13 3-.7 7-7-2.3-2.3-7 7z'};
 glyph.setAttribute('viewBox','0 0 16 16');glyph.setAttribute('aria-hidden','true');
 const p=doc.createElementNS(glyph.namespaceURI,'path');p.setAttribute('d',paths[name]??menuIcons[name]);glyph.append(p);button.replaceChildren(glyph);
 button.classList.remove('ui-outline','theme-button');button.classList.add('ui-icon-button','ui-round-control');button.setAttribute('aria-label',label);button.title=label;return button;
}

export function tabKeyboard(root) {
  root.setAttribute('role', 'tablist');
  root.addEventListener('keydown', event => {
    const tabs = [...root.querySelectorAll('[role="tab"]')].filter(tab => !tab.disabled && !tab.closest('[hidden],[inert],[aria-hidden="true"]') && (!tab.checkVisibility || tab.checkVisibility({checkVisibilityCSS:true})));
    const index = tabs.indexOf(event.target);
    if (index < 0 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].click();
    tabs[next].focus({ preventScroll: true });
    tabs[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}

// Shared navigation for focused menu rows and aria-activedescendant lists.
// Native inputs retain editing shortcuts; callers own selection and dismissal.
export function menuKey(event,{items,current,activate,onEscape,onEnter,wrap=true,tab=false}={}){
  if(event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return false;
  if(event.key==='Escape'&&onEscape){event.preventDefault();event.stopPropagation();onEscape();return true;}
  const nodes=[...items()].filter(n=>!n.disabled&&n.getAttribute('aria-disabled')!=='true'&&!n.closest('[hidden],[inert],[aria-hidden="true"]')&&(!n.checkVisibility||n.checkVisibility({checkVisibilityCSS:true})));
  if(!nodes.length)return false;
  const active=current?current():nodes[0].ownerDocument.activeElement,at=nodes.indexOf(active);
  if(event.key==='Enter'&&onEnter){event.preventDefault();onEnter(nodes[Math.max(0,at)]);return true;}
  if(!['ArrowDown','ArrowUp','Home','End',...(tab?['Tab']:[])].includes(event.key))return false;
  if(['Home','End'].includes(event.key)&&event.target?.closest?.('input,textarea,[contenteditable="true"]'))return false;
  const back=event.key==='ArrowUp'||event.key==='Tab'&&event.shiftKey;
  let next=event.key==='Home'?0:event.key==='End'?nodes.length-1:at<0?(back?nodes.length-1:0):at+(back?-1:1);
  next=wrap?(next+nodes.length)%nodes.length:Math.max(0,Math.min(nodes.length-1,next));
  event.preventDefault();
  if(activate)activate(nodes[next]);else{nodes[next].focus({preventScroll:true});nodes[next].scrollIntoView?.({block:'nearest'});}
  return true;
}
export function bindMenuKeys(root,options){const key=event=>menuKey(event,options);root.addEventListener('keydown',key);return ()=>root.removeEventListener('keydown',key);}

// Pointer and keyboard address one menu row. A selected radio row is a value,
// not a second hovered/focused item while the pointer is on another choice.
export function bindMenuPointerFocus(root){
 root.dataset.menuInput='pointer';
 const pointer=event=>{root.dataset.menuInput='pointer';const row=event.target?.closest?.('button,[role=option]');if(row&&root.contains(row)&&!row.disabled&&row.getAttribute('aria-disabled')!=='true'&&root.ownerDocument.activeElement!==row)row.focus({preventScroll:true});};
 const key=event=>{if(['ArrowUp','ArrowDown','Home','End','Tab'].includes(event.key))root.dataset.menuInput='keyboard';};
 root.addEventListener('pointerover',pointer);root.addEventListener('pointermove',pointer);root.addEventListener('keydown',key,true);
 return ()=>{root.removeEventListener('pointerover',pointer);root.removeEventListener('pointermove',pointer);root.removeEventListener('keydown',key,true);delete root.dataset.menuInput;};
}

// Native dialog owns focus trapping. This layer owns dismissal, cleanup and a
// safe return to its opener; closing an old surface must not steal new focus.
export function bindDialog(dialog,{opener,canClose=()=>true,onClose=()=>{},remove=false}={}){
  const doc=dialog.ownerDocument;let origin=null,disposed=false,shown=false,outsideDown=false;
  const outside=e=>{if(e.target!==dialog)return false;const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
  function close(){if(!disposed&&dialog.open&&canClose())dialog.close();}
  // Consume dismissal before shell navigation sees the same keydown. Native
  // cancel fires later, after bubbling, which otherwise leaves the program.
  const key=e=>{if(dialog.open&&e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&e.keyCode!==229){
    e.preventDefault();e.stopPropagation();
    // Preserve the search field's native first-Escape behaviour before the
    // dialog consumes dismissal. Publish input so its result list stays live.
    const field=e.target;
    if(field?.matches?.('input[type="search"]')&&field.value&&!field.disabled&&!field.readOnly){field.value='';field.dispatchEvent(new (doc.defaultView?.Event||Event)('input',{bubbles:true}));return;}
    const openPop=[...dialog.querySelectorAll('[popover]:popover-open')].find(p=>p.getAttribute('popover')!=='manual'&&!p.classList.contains('ui-tip'));
    if(openPop){openPop.hidePopover();return;}
    close();
  }};
  const cancel=e=>{e.preventDefault();close();},down=e=>{outsideDown=outside(e);},click=e=>{if(outsideDown&&outside(e))close();outsideDown=false;};
  function ended(){
    if(!shown||dialog.open)return;shown=false;
    const active=doc.activeElement,target=typeof origin==='function'?origin():origin;
    if(target?.isConnected&&!target.closest('[hidden],[inert]')&&(!target.checkVisibility||target.checkVisibility({checkVisibilityCSS:true}))&&(!active||active===doc.body||active===dialog||dialog.contains(active)))target.focus({preventScroll:true});
    onClose();
    if(remove){const animations=dialog.getAnimations?.()||[];Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(!shown){destroy();dialog.remove();}});}
  }
  function destroy(){if(disposed)return;disposed=true;dialog.removeEventListener('keydown',key);dialog.removeEventListener('cancel',cancel);dialog.removeEventListener('pointerdown',down);dialog.removeEventListener('click',click);dialog.removeEventListener('close',ended);}
  dialog.addEventListener('keydown',key);dialog.addEventListener('cancel',cancel);dialog.addEventListener('pointerdown',down);dialog.addEventListener('click',click);dialog.addEventListener('close',ended);
  return {show(){if(disposed||dialog.open)return;origin=opener||doc.activeElement;shown=true;dialog.showModal();},close,destroy};
}

// Native popovers own light-dismiss and Escape; choices share one focus model.
export function setupChoicePopover(button,list){
  const doc=button.ownerDocument,win=doc.defaultView;
  button.setAttribute('aria-controls',list.id);
  if(!button.hasAttribute('aria-expanded'))button.setAttribute('aria-expanded',String(list.matches(':popover-open')));
  let focusWasInside=false;
  const choices=()=>[...list.querySelectorAll('[role=option]')].filter(n=>!n.disabled&&n.getAttribute('aria-disabled')!=='true'&&!n.closest('[hidden],[inert],[aria-hidden=true]')&&(!n.checkVisibility||n.checkVisibility({checkVisibilityCSS:true})));
  const focusSelected=()=>{const nodes=choices();(nodes.find(n=>n.getAttribute('aria-selected')==='true')||nodes[0])?.focus({preventScroll:true});};
  const hide=()=>{if(list.matches(':popover-open'))list.hidePopover();};
  const beforeToggle=event=>{if(event.newState==='closed')focusWasInside=list.contains(doc.activeElement);};
  const toggle=event=>{
    const opened=event.newState==='open';button.setAttribute('aria-expanded',String(opened));
    if(opened)focusSelected();
    else if(focusWasInside&&(!doc.activeElement||doc.activeElement===doc.body||list.contains(doc.activeElement))&&button.isConnected&&!doc.hidden&&doc.body.dataset.visible!=='false'&&(!button.checkVisibility||button.checkVisibility({checkVisibilityCSS:true})))button.focus({preventScroll:true});
    focusWasInside=false;
  };
  const key=event=>{if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();if(list.matches(':popover-open'))focusSelected();else button.click();}};
  const stopKeys=bindMenuKeys(list,{items:choices,onEscape:()=>{hide();button.focus({preventScroll:true});}});
  list.addEventListener('beforetoggle',beforeToggle);list.addEventListener('toggle',toggle);button.addEventListener('keydown',key);
  win.addEventListener('blur',hide);win.addEventListener('resize',hide);doc.addEventListener('visibilitychange',hide);doc.addEventListener('workspace-view-before-change',hide);
  const observer=new win.MutationObserver(()=>{if(list.matches(':popover-open')&&(doc.hidden||doc.body.dataset.visible==='false'||!button.checkVisibility({checkVisibilityCSS:true})))hide();});
  observer.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['hidden','data-visible']});
  return ()=>{hide();stopKeys();observer.disconnect();list.removeEventListener('beforetoggle',beforeToggle);list.removeEventListener('toggle',toggle);button.removeEventListener('keydown',key);win.removeEventListener('blur',hide);win.removeEventListener('resize',hide);doc.removeEventListener('visibilitychange',hide);doc.removeEventListener('workspace-view-before-change',hide);};
}

const menuClearances=new WeakMap();
export function setMenuClearance(doc,next){
 const before=menuClearances.get(doc);
 const area=next?.bottom>0?next:null;
 if(before?.bottom===area?.bottom&&before?.left===area?.left&&before?.right===area?.right&&before?.wide===area?.wide)return;
 if(area)menuClearances.set(doc,area);else menuClearances.delete(doc);
 doc.dispatchEvent(new Event('workspace-menu-clearance'));
}
export function menuViewportBottom(doc,left,width){
 const area=menuClearances.get(doc),overlaps=area&&(Number.isFinite(area.right)?left<area.right&&left+width>area.left:area.wide);
 return Math.max(0,doc.defaultView.innerHeight-(overlaps?area.bottom:0));
}

// Only the action ID selects a glyph. Labels may contain arbitrary user text.
const menuIcons={
 pin:'m5 2 6 0 M6 2v4L3 9v1h10V9l-3-3V2 M8 10v4',
 unpin:'M6 2h5 M10 2v4l2 2 M5 6 3 9v1h7 M8 10v4 M2 2l12 12',
 detach:'M9 2h5v5 M14 2 7 9 M6 3H3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-3',
 dock:'M3 2h10v12H3z M3 6h10 M7 6v8',
 close:'M3 3l10 10M13 3 3 13',restart:'M2 3v4h4 M2 7a6 6 0 1 1 1 5',
 minimize:'M2 12h12',restore:'M2 5h9v9H2z M5 5V2h9v9h-3',
 edit:'m2 14 3-.7 9-9-2.3-2.3-9 9z M9 5l2 2',
 chat:'M2 3h12v8H7l-4 3v-3H2z M5 6h6 M5 8h4',
 folder:'M1 4V3h5l2 2h7v8H1z',
 move:'M8 3h6v10H8 M2 8h8 M7 5l3 3-3 3',
 out:'M7 3h7v10H7 M10 8H1 M4 5 1 8l3 3',
 add:'M8 2v12 M2 8h12',back:'M7 3 2 8l5 5 M2 8h12',
 delete:'M2 4h12 M6 2h4 M4 4l1 10h6l1-10 M7 7v4 M9 7v4',
 image:'M2 2h12v12H2z M2 11l3-3 3 3 3-4 3 3 M6 5h.1',
 shuffle:'M2 4h2c3 0 4 8 7 8h3l-2-2 M12 14l2-2 M2 12h2l2-2 M9 5l2-1h3l-2-2 M12 6l2-2',
 clock:'M8 2a6 6 0 1 0 .01 0 M8 5v3l2 1',
 theme:'M8 1a7 7 0 0 0 0 14c2 0-1-4 2-4h2a3 3 0 0 0 3-3 7 7 0 0 0-7-7 M5 6h.1 M8 4h.1 M11 6h.1',
 quote:'M5 7h3v6H2V8q0-4 5-5 M12 7h2v6h-4V8q0-4 4-5'
};
export function setMenuAction(button,icon,label){
 const doc=button.ownerDocument,caption=doc.createElement('span');
 caption.textContent=label;
 button.classList.add('ui-menu-action');
 button.toggleAttribute('data-destructive',icon==='delete');
 if(!Object.hasOwn(menuIcons,icon)){button.replaceChildren(caption);return;}
 const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 16 16');svg.setAttribute('aria-hidden','true');svg.classList.add('ui-menu-icon');
 const path=doc.createElementNS(svg.namespaceURI,'path');
 path.setAttribute('d',menuIcons[icon]);svg.append(path);button.replaceChildren(svg,caption);
}

// Context coordinates and the detached Agent exclusion area use CSS pixels.
// Measure the untransformed menu so the entry animation cannot push it offscreen.
export function positionContextMenu(menu,x,y,{above=false}={}){
 const doc=menu.ownerDocument,{innerWidth,innerHeight}=doc.defaultView;
 const edge=Math.min(8,innerWidth/4,innerHeight/4),limit=innerWidth-2*edge;
 const style=menu.style;
 Object.assign(style,{inset:'auto',margin:'0',maxWidth:limit+'px',maxHeight:'',overflowY:'auto',overscrollBehavior:'contain'});
 const width=Math.min(menu.offsetWidth,limit);
 const left=Math.max(edge,Math.min(x,innerWidth-edge-width));
 const bottom=menuViewportBottom(doc,left,width)-edge;
 style.maxHeight=Math.max(0,bottom-edge)+'px';
 const height=menu.offsetHeight;
 style.left=left+'px';style.top=Math.max(edge,Math.min(above?y-height-6:y,bottom-height))+'px';
}

// All menus align to the actual trigger in viewport coordinates, including zoom.
export function positionMenu(menu,anchor,{align='start',gap=8,edge=16}={}){
 const doc=menu.ownerDocument,win=doc.defaultView,r=anchor.getBoundingClientRect();
 const vp=win.visualViewport;
 const viewLeft=vp?.offsetLeft||0,viewTop=vp?.offsetTop||0;
 const width=vp?.width||win.innerWidth,height=vp?.height||win.innerHeight;
 const pad=Math.min(edge,Math.max(0,width/4),Math.max(0,height/4));
 const availW=Math.max(0,width-pad*2);
 Object.assign(menu.style,{position:'fixed',inset:'auto',margin:'0',maxWidth:availW+'px',maxHeight:'',overflowY:'auto',overscrollBehavior:'contain'});
 const box=menu.getBoundingClientRect(),usedW=Math.min(box.width,availW);
 const x=Math.max(viewLeft+pad,Math.min(viewLeft+width-usedW-pad,align==='end'?r.right-usedW:r.left));
 const minTop=viewTop+pad;
 const bottom=Math.min(viewTop+height,menuViewportBottom(doc,x,usedW))-pad;
 const availBelow=Math.max(0,bottom-(r.bottom+gap)),availAbove=Math.max(0,Math.min(bottom,r.top-gap)-minTop),fullRoom=Math.max(0,bottom-minTop);
 let y,maxH;
 if(box.height<=availBelow&&availBelow>0){y=r.bottom+gap;maxH=availBelow;}
 else if(box.height<=availAbove&&availAbove>0){y=minTop+availAbove-box.height;maxH=availAbove;}
 else if(availBelow>=availAbove&&availBelow>=Math.min(120,fullRoom)&&availBelow>0){y=r.bottom+gap;maxH=availBelow;}
 else if(availAbove>availBelow&&availAbove>=Math.min(120,fullRoom)&&availAbove>0){maxH=availAbove;y=minTop+availAbove-Math.min(box.height,maxH);}
 else{maxH=fullRoom;y=Math.max(minTop,Math.min(r.bottom+gap,bottom-Math.min(box.height,maxH)));}
 y=Math.max(minTop,Math.min(y,Math.max(minTop,bottom-Math.min(box.height,maxH))));
 menu.style.maxHeight=Math.round(maxH)+'px';
 menu.style.left=Math.round(x)+'px';
 menu.style.top=Math.round(y)+'px';
}

// Geometry also ships with Link's standalone shared tooltip renderer.
import {topbarMenuGeometry} from './tooltip-content.mjs';
export {topbarMenuGeometry};
export function positionTopbarMenu(menu,anchor,options){
 const box=topbarMenuGeometry(anchor,options);
 menu.classList.add('ui-topbar-menu');
 Object.assign(menu.style,{position:'fixed',inset:'auto',margin:'0',left:box.left+'px',top:box.top+'px',width:box.width+'px',minWidth:'0',maxWidth:box.width+'px',maxHeight:box.maxHeight+'px'});
 return box;
}

// A chat selection belongs to its source message. Preserve native range
// direction, inline formatting, editable controls and history actions.
if(typeof document!=='undefined'&&document.addEventListener){
 const element=node=>node?.nodeType===1?node:node?.parentElement;
 const area='.chat-text,.chat-entry .work-transcript-text,.hx-message .raw-receipt pre';
 const editor='input,textarea,[contenteditable]:not([contenteditable=false])';
 document.addEventListener('selectionchange',()=>{
  const selection=document.getSelection();
  if(!selection?.rangeCount||selection.isCollapsed)return;
  const anchor=element(selection.anchorNode),box=anchor?.closest(area);
  if(!box||anchor.closest(editor)||box.contains(selection.focusNode))return;
  const forward=selection.getRangeAt(0).startContainer===selection.anchorNode;
  selection.extend(box,forward?box.childNodes.length:0);
 });
}
