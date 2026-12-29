// AI-NODE: lib.agent-sidebar | Agent 侧栏与工作区留位 | createAgentSidebar | studio.entry, center.library
// AI-CHAIN: lib.agent-sidebar -> lib.domain | Shared conversation and usable workspace geometry.
import {createAgentConversation} from './agent-conversation.mjs';

// Both the rendered width and the canvas bounds use the same rounded seam.
// Below 900 px preserve a readable composer and, where possible, 240px of work.
export function sidebarLimits(width){
  const total=Math.max(0,Math.floor(width)||0);
  const min=Math.min(total,268),max=Math.max(min,total-240);
  return {total,min,max};
}
export function sidebarLayout(width,preferred){
  const {total,min,max}=sidebarLimits(width);
  const requested=Number.isFinite(preferred)?Math.round(preferred):Math.max(Math.round(total/3),320);
  const pane=Math.min(max,Math.max(min,requested));
  return {pane,work:total-pane};
}

// The owner controls mounting, model binding, draft storage and focus.
// The host stays the common coordinate plane for drops on either side.
export function createAgentSidebar(doc,options){
  const {host,onLayout,selectors,submit,toolsButton,readWidth,saveWidth,...conversation}=options;
  const shell=createAgentConversation(doc,{...conversation,headerless:true});
  const {root,collapse,composer,input,row}=shell;
  const tools=doc.createElement('div'),tray=doc.createElement('div');
  tools.className='agent-sidebar-tools';
  tray.className='agent-sidebar-tray';
  tools.setAttribute('role','group');
  tools.setAttribute('aria-label','对话工具');
  tools.append(...(options.toolsBefore||[]));
  if(selectors)tools.append(selectors);
  tools.append(collapse);
  tray.append(tools);
  composer.after(tray);
  // Keep the textarea in place, including its selection and IME session.
  function showTools(open){
    tray.inert=!open;
    tray.dataset.open=String(open);
    toolsButton?.setAttribute('aria-expanded',String(open));
    if(!open&&tray.contains(doc.activeElement))toolsButton?.focus({preventScroll:true});
  }
  if(toolsButton){
    tray.id='sidebar-tools-'+crypto.randomUUID();
    toolsButton.setAttribute('aria-controls',tray.id);
    toolsButton.onclick=()=>showTools(tray.inert);
    toolsButton.onkeydown=e=>{
      if(e.key!=='ArrowDown')return;
      e.preventDefault();showTools(true);
      tools.querySelector('button:enabled')?.focus({preventScroll:true});
    };
    row.append(toolsButton);
  }
  showTools(!toolsButton);
  row.append(input);
  if(submit)row.append(submit);
  root.classList.add('agent-sidebar','chat-layer-material');
  collapse.setAttribute('aria-label',options.collapseLabel||'收起对话侧栏');
  collapse.title=collapse.getAttribute('aria-label');
  const win=doc.defaultView,grip=doc.createElement('div');
  grip.className='agent-sidebar-resize';
  grip.tabIndex=0;
  grip.setAttribute('role','separator');
  grip.setAttribute('aria-orientation','vertical');
  grip.setAttribute('aria-label','对话侧栏宽度');
  grip.title='拖动调整宽度，双击恢复默认。方向键微调，Enter 恢复默认';
  root.append(grip);
  host.prepend(root);

  // requested is the user's choice, never the width temporarily clamped by
  // a narrow window. The camera and the separator consume one rounded value.
  let requested=null,drag=null,frame=0,closed=false,edited=false,previous;
  function layout(){
    if(closed)return;
    const width=host.clientWidth;
    if(!width)return;
    const size=sidebarLayout(width,drag?.width??requested);
    if(previous?.pane===size.pane&&previous.work===size.work)return;
    previous=size;
    const {min,max}=sidebarLimits(width);
    grip.setAttribute('aria-valuemin',min);
    grip.setAttribute('aria-valuemax',max);
    grip.setAttribute('aria-valuenow',size.pane);
    grip.setAttribute('aria-valuetext',size.pane+' 像素');
    root.style.width=size.pane+'px';
    onLayout?.(size);
  }
  function commit(value){
    edited=true;
    requested=value===null?null:sidebarLayout(host.clientWidth,value).pane;
    layout();
    saveWidth?.(requested);
  }
  function move(e){
    if(!drag||e.pointerId!==drag.id)return;
    drag.width=drag.start+e.clientX-drag.x;
    if(!frame)frame=win.requestAnimationFrame(()=>{frame=0;layout();});
  }
  function cancel(){
    if(!drag)return;
    const {id}=drag;
    drag=null;
    win.cancelAnimationFrame(frame);frame=0;
    delete root.dataset.resizing;
    win.removeEventListener('keydown',escape,true);
    win.removeEventListener('blur',cancel);
    if(grip.hasPointerCapture(id))grip.releasePointerCapture(id);
    layout();
  }
  function escape(e){
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}
  }
  grip.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||drag||!previous)return;
    e.preventDefault();e.stopPropagation();
    grip.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,start:previous.pane,width:previous.pane};
    root.dataset.resizing='true';
    win.addEventListener('keydown',escape,true);
    win.addEventListener('blur',cancel);
  };
  grip.onpointermove=move;
  grip.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const delta=e.clientX-drag.x;
    if(Math.abs(delta)>=1){drag.width=drag.start+delta;commit(drag.width);}
    cancel();
  };
  grip.onpointercancel=grip.onlostpointercapture=e=>{if(e.pointerId===drag?.id)cancel();};
  grip.ondblclick=e=>{e.preventDefault();commit(null);};
  grip.onkeydown=e=>{
    if(!previous||drag||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    const {min,max}=sidebarLimits(host.clientWidth),step=e.shiftKey?32:8;
    const keys={Home:min,End:max,ArrowLeft:previous.pane-step,ArrowRight:previous.pane+step,Enter:null};
    if(!Object.hasOwn(keys,e.key))return;
    e.preventDefault();e.stopPropagation();commit(keys[e.key]);
  };
  const resize=new win.ResizeObserver(layout);
  resize.observe(host);layout();
  if(readWidth)Promise.resolve(readWidth()).then(value=>{
    if(closed||edited||!Number.isFinite(value))return;
    requested=value;layout();
  }).catch(()=>{ /* Use the default split if preferences are unavailable. */ });
  return {...shell,grip,tools,showTools,get toolsOpen(){return !tray.inert;},release(){
    closed=true;cancel();resize.disconnect();root.remove();
    onLayout?.({pane:0,work:host.clientWidth});
  }};
}

// A popup in the workspace overlay must follow the composer, even as an
// attachment or a wrapped draft changes its height. No per-frame listeners.
export function bindSidebarMenu(box,sidebar,viewport){
  const {root,composer,tools}=sidebar;
  function place(){
    const frame=viewport.getBoundingClientRect(),editor=composer.getBoundingClientRect();
    if(!editor.width)return;
    const bottom=frame.bottom-(editor.top-frame.top>=160?editor.top:tools.getBoundingClientRect().top)+6;
    box.style.left=editor.left-frame.left+2+'px';
    box.style.width=Math.min(416,Math.max(0,editor.width-4))+'px';
    box.style.bottom=bottom+'px';
    box.style.maxHeight=Math.max(0,Math.min(468,frame.height-bottom-10))+'px';
  }
  const resize=new viewport.ownerDocument.defaultView.ResizeObserver(place);
  for(const node of [root,composer,tools,viewport])resize.observe(node);
  place();
  return ()=>resize.disconnect();
}
