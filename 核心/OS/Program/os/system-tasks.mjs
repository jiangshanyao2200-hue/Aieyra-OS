// AI-NODE: os.tasks | 首页时钟与程序入口 | #os-tasks | workspace.tasks, workspace.computer
// AI-CHAIN: os.desktop -> os.tasks | 右上程序图标负责打开、收起和找回原窗口 | workspace | workspace.tasks
// AI-CHAIN: os.tasks -> os.matrix | 收起和恢复同一终端 | workspace | workspace.computer, workspace.tasks
// AI-CHAIN: os.tasks -> os.servers | 单独管理 SSH 窗口 | workspace | workspace.servers, workspace.tasks
// AI-CHAIN: os.tasks -> lib.os-window | 窗口重复启动、拖动、最小化、还原、关闭释放 | capacity | capacity.windows
import {animateUI,cancelMotion} from '../../Client/Desktop/ui/motion.mjs';
import {bindMenuKeys,positionContextMenu,setMenuAction} from '../../Client/Desktop/ui/interaction.mjs';
import {desktopIcon} from './launcher.mjs';

function element(tag,cls,content=''){
 const el=document.createElement(tag);el.className=cls;el.textContent=content;
 if(tag==='button')el.type='button';
 return el;
}

// This is a local modal. No native Windows prompt, and no secret or
// connection field is copied into the task bar or the close confirmation.
function confirmClose(title,message,accept,keep){
 const dialog=element('dialog','task-confirm'),form=element('form','');
 const actions=element('div','task-options');
 const choice=(text,value)=>{
  const button=element('button','',text);button.type='submit';button.value=value;actions.append(button);return button;
 };
 dialog.setAttribute('aria-label','关闭'+title);
 form.method='dialog';form.append(element('h2','','关闭'+title+'？'),element('p','',message),actions);
 choice('取消','').autofocus=true;
 if(keep)choice(keep,'keep');
 choice(accept,'confirm');
 dialog.append(form);document.body.append(dialog);
 return new Promise(resolve=>{
  dialog.addEventListener('close',()=>{dialog.remove();resolve(dialog.returnValue||false);},{once:true});
  try{dialog.showModal();}catch{dialog.remove();resolve(false);}
 });
}

import {floatingWindow} from '../../../../中枢/UI/os-window-shell.mjs';

const minimumSize={terminal:[402,278],environment:[396,324],library:[430,300],servers:[474,326]};
function placement(id){
 const key='os.window.'+id;
 let previous;
 try{previous=JSON.parse(localStorage.getItem(key));}catch{}
 const [width,height]=minimumSize[id]||[360,230];
 return {minimum:{width,height},previous,save:rect=>{
  try{localStorage.setItem(key,JSON.stringify(rect));}catch{}
 }};
}

export function setupSystemTasks(navigation,apps,report){
 const bar=document.getElementById('os-tasks'),running=new Map(),zOrder=[];
 const body=document.body,listener=new AbortController(),{signal}=listener;
 const pane=element('div','os-floats');pane.id='system-windows';body.append(pane);
 const context=element('div','os-window-menu ui-menu');context.popover='auto';context.setAttribute('role','menu');context.setAttribute('aria-label','窗口操作');body.append(context);
 let menuOrigin=null;
 bindMenuKeys(context,{items:()=>context.querySelectorAll('button'),onEscape(){
  context.hidePopover();
  if(menuOrigin?.isConnected)menuOrigin.focus({preventScroll:true});
  menuOrigin=null;
 }});
 // ResizeObserver supplies the shared desktop bounds, including drawer and
 // DPI changes. Don't trigger a full layout per floating window on activation.
 let available;
 const area=()=>available??={width:pane.clientWidth,height:pane.clientHeight};
 const current=()=>zOrder.findLast(id=>!running.get(id)?.leaving);
 const desktop=()=>!navigation.current&&body.dataset.chatExpanded==='false'&&!navigation.sessionActive&&body.dataset.visible!=='false';
 const animate=(frame,steps)=>animateUI(frame,steps,{key:'os-task',duration:215,easing:'cubic-bezier(.2,.75,.25,1)'});
 function focus(id,restore=false){
  const t=running.get(id);
  if(!t||id!==current()||!desktop()||document.hidden||document.querySelector('dialog:modal,:popover-open')||
     !restore&&t.shell.frame.contains(document.activeElement))return;
  if(t.field?.isConnected&&t.app.root.contains(t.field)&&!t.field.disabled&&t.field.getClientRects().length&&!t.field.closest('[inert]')){
   t.field.focus({preventScroll:true});
   if(t.selection&&typeof t.field.setSelectionRange==='function')t.field.setSelectionRange(...t.selection);
  }else if(!t.app.focus?.())t.shell.frame.focus({preventScroll:true});
 }
 let away=false;
 function arrangeCards(){
  for(const id of zOrder)running.get(id).shell.place();
 }
 function frameActive(id=current()){
  const t=running.get(id);
  if(t?.shell.frame.dataset.maximized==='true')pane.centerCard?.();
  else if(t)pane.frameCard?.(t.shell.frame,document.getElementById('launch-'+id));
 }
 function layout(){
  const visible=desktop(),active=visible?current():undefined;
  if(!visible&&context.matches(':popover-open'))context.hidePopover();
  const wasAway=away;away=!visible;
  body.toggleAttribute('data-task-bar',!!(visible&&running.size));
  pane.inert=!visible;pane.toggleAttribute('data-away',!visible);
  if(active){if(body.dataset.systemProgram!==active)body.dataset.systemProgram=active;}
  else delete body.dataset.systemProgram;
  for(const [id,t] of running){
   const index=zOrder.indexOf(id),live=visible&&index!==-1;
   const {shell,app}=t;
   shell.frame.toggleAttribute('data-active',id===active);
   shell.layer.style.zIndex=String(index+1);
   if(!live)shell.cancelGesture();
   shell.layer.inert=!live||t.closing;
   if(app.root.hidden===live){app.root.hidden=!live;app.sync?.();}
   if(!t.leaving)shell.layer.hidden=!live;
   const button=document.getElementById('launch-'+id);
   if(button){
    button.dataset.running='true';
    button.toggleAttribute('data-busy',!!app.busy?.());
    button.setAttribute('aria-expanded',String(live));
    button.setAttribute('aria-pressed',String(id===active));
    button.setAttribute('aria-controls',app.root.id);
   }
  }
  if(visible)arrangeCards();
  if(wasAway&&active)requestAnimationFrame(()=>focus(active));
 }
 function remove(id){const i=zOrder.indexOf(id);if(i>=0)zOrder.splice(i,1);}
 function raise(id){
  const t=running.get(id);
  if(!t||current()===id||t.leaving||t.closing||!desktop()||t.shell.layer.hidden)return;
  remove(id);zOrder.push(id);layout();
  requestAnimationFrame(()=>focus(id));
 }
 function menu(e,id){
  const t=running.get(id);if(!t)return;
  e.preventDefault();
  menuOrigin=e.target?.closest?.('button,[tabindex]')||document.getElementById('launch-'+id)||t.shell.frame;
  const button=(icon,text,fn)=>{
   const b=element('button','');b.setAttribute('role','menuitem');setMenuAction(b,icon,text);
   b.onclick=()=>{context.hidePopover();fn()};context.append(b);
  };
  context.replaceChildren();
  button(current()===id?'minimize':'restore',current()===id?'最小化':'恢复',()=>current()===id?minimize(id):open(id));
  button('close','关闭窗口',()=>dismiss(id));
  const runningSession=t.app.liveSession?.();
  for(const other of t.app.background?.()||[]){
   button('back','返回 '+other.project+' / '+(other.target==='windows'?'Windows':'Debian'),()=>{
    if(running.get(id)!==t||!t.app.background().some(row=>row.owner===other.owner&&row.target===other.target&&
        row.session_id===other.session_id&&row.generation===other.generation))return;
    open(id,{project:other.project,system:other.target,sessionId:other.session_id});
   });
  }
  if(id==='terminal'&&runningSession)button('delete','结束进程并关闭',()=>dismiss(id,true,runningSession));
  if(!context.matches(':popover-open'))context.showPopover();
  const at=!e.clientX&&!e.clientY&&menuOrigin?.getBoundingClientRect();
  positionContextMenu(context,at?at.left:e.clientX,at?at.bottom:e.clientY);
  context.querySelector('button')?.focus({preventScroll:true});
 }
 function started(id){
  const app=apps[id],{label,tint,svg}=desktopIcon(id);
  const anchor=size=>{
   const at=pane.dropCard?.(size,running.get(id)?.shell.frame);
   return at&&{...at,direction:'down',variant:'cutout'};
  };
  const shell=floatingWindow({parent:pane,area,anchor,canvasScale:()=>pane.canvasScale||1,label,content:app.root,...placement(id),
   stopMotion:(frame,surface)=>{cancelMotion(frame,'os-task');if(surface)cancelMotion(surface,'os-task-reveal');frame.removeAttribute('data-revealing');},refocus:()=>focus(id,true),offset:(running.size%4)-1,
   icon:svg.cloneNode(true),animate,activate:()=>raise(id),minimize:()=>running.get(id)?.leaving?open(id):minimize(id),close:()=>dismiss(id),menu:e=>menu(e,id)});
  shell.frame.dataset.window=id;shell.frame.style.setProperty('--task-tint',tint);
  shell.head.querySelector('[data-window-action=close]').id='close-'+id;
  const t={app,label,shell,token:0};
  const update=()=>{
   const name=app.project?.()||'';
   shell.project.textContent=name;shell.project.title=name;
   const launch=document.getElementById('launch-'+id);
   if(launch){
    const busy=!!app.busy?.(),count=app.runningCount?.()||0;
    launch.toggleAttribute('data-busy',busy);
    if(busy)launch.setAttribute('aria-description',count>1?count+' 个会话正在运行':'正在运行');
    else launch.removeAttribute('aria-description');
   }
  };
  app.root.addEventListener('app-status',update);t.unbind=()=>app.root.removeEventListener('app-status',update);
  shell.frame.addEventListener('focusin',e=>{
   if(app.root.contains(e.target)){t.field=e.target;t.selection=null;}
  });
  shell.frame.addEventListener('focusout',e=>{
   if(e.target===t.field&&typeof e.target.selectionStart==='number')t.selection=[e.target.selectionStart,e.target.selectionEnd,e.target.selectionDirection];
  });
  running.set(id,t);update();
  document.getElementById('launch-'+id)?.setAttribute('data-running','true');
  return t;
 }
 function setFolding(t,folding){
  t.leaving=folding;
  t.shell.frame.toggleAttribute('data-folding',folding);
  t.app.root.inert=folding;
  for(const b of t.shell.head.querySelectorAll('button'))b.inert=folding;
 }
 // The fixed control stays reachable during the entire transition. Preserve
 // the displayed intermediate state when the user changes direction.
 function captureMotion(t){
  if(!t?.flight||t.shell.layer.hidden)return;
  const style=getComputedStyle(t.shell.frame);
  return {opacity:style.opacity,translate:style.translate==='none'?'0px 0px':style.translate,
   scale:style.scale==='none'?'1':style.scale};
 }
 function travel(t,back,origin){
  const frame=t.shell.frame;
  cancelMotion(frame,'os-task');
  const shown={opacity:1,translate:'0px 0px',scale:'1'};
  const hidden={opacity:0,translate:'14px -17px',scale:'.96'};
  const a=animateUI(frame,[origin||(back?shown:hidden),back?hidden:shown],
   {key:'os-task',duration:back?164:220,easing:back?'cubic-bezier(.35,0,.35,1)':'cubic-bezier(.16,.84,.25,1)'});
  t.flight=a;
  frame.toggleAttribute('data-revealing',!!a&&!back);
  if(a){
   const done=()=>{if(t.flight===a){t.flight=null;frame.removeAttribute('data-revealing');}};
   a.finished.then(done,done);
  }
  return a;
 }
 function open(id,options){
  const app=apps[id];if(!app||running.get(id)?.closing)return;
  const wasVisible=zOrder.includes(id),t=running.get(id)||started(id);
  const origin=t.leaving?captureMotion(t):null;
  t.token++;setFolding(t,false);
  remove(id);zOrder.push(id);
  layout();
  frameActive();
  if(!wasVisible||origin)travel(t,false,origin);
  if(!wasVisible||options!==undefined){
   try{void Promise.resolve(app.open(options)).catch(e=>report(e.message));}catch(e){report(e.message);}
  }
  requestAnimationFrame(()=>focus(id));
 }
 async function minimize(id){
  const t=running.get(id);if(!t||t.leaving||!zOrder.includes(id))return;
  const token=++t.token;
  t.shell.cancelGesture();
  const origin=captureMotion(t);
  setFolding(t,true);
  const a=travel(t,true,origin);
  if(a)await a.finished.catch(()=>{});
  if(signal.aborted||t.token!==token||running.get(id)!==t)return;
  setFolding(t,false);
  remove(id);layout();
  if(current())focus(current(),true);else if(desktop())document.getElementById('launch-'+id)?.focus({preventScroll:true});
 }
 async function dismiss(id,terminate=false,session){
  const t=running.get(id);if(!t||t.closing)return;
  t.closing=true;
  layout();
  let approved=false;
  try{
   approved=await t.app.prepareClose((...args)=>confirmClose(t.label,...args),{terminate,session});
   if(signal.aborted||running.get(id)!==t)return;
   if(!approved)return;
   if(t.app.busy?.()){
    t.closing=false;
    await minimize(id);
    return;
   }
   const active=current()===id;
   t.token++;t.shell.cancelGesture();t.shell.layer.inert=true;
   if(zOrder.includes(id)){
    const a=travel(t,true,captureMotion(t));
    if(a)await a.finished.catch(()=>{});
    if(signal.aborted||running.get(id)!==t)return;
   }
   t.unbind();remove(id);running.delete(id);
   t.app.root.hidden=true;t.app.close();t.shell.destroy();
   const shortcut=document.getElementById('launch-'+id);shortcut?.removeAttribute('data-running');shortcut?.removeAttribute('data-busy');shortcut?.setAttribute('aria-expanded','false');
   shortcut?.removeAttribute('aria-pressed');shortcut?.removeAttribute('aria-description');shortcut?.removeAttribute('aria-controls');
    layout();
   if(active&&desktop()){if(current())focus(current(),true);else shortcut?.focus({preventScroll:true});}
  }catch(e){report(e.message);}
  finally{
   t.closing=false;
   if(!approved&&!signal.aborted&&running.get(id)===t){
    layout();
    focus(id,true);
   }
  }
 }
 function showDesktop(){
  if(!zOrder.length||navigation.sessionActive)return;
  for(const t of running.values()){t.token++;setFolding(t,false);cancelMotion(t.shell.frame,'os-task');}
  zOrder.length=0;layout();
 }
 document.getElementById('dock-home')?.addEventListener('click',showDesktop,{capture:true,signal});
 document.addEventListener('workspace-view-change',layout,{signal});
 pane.addEventListener('canvas-layout',arrangeCards,{signal});
 bar.addEventListener('launcher-ready',layout,{signal});
 bar.addEventListener('contextmenu',e=>{
  const id=e.target.closest('[data-app]')?.dataset.app;
  if(id)menu(e,id);
 },{signal});
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.key!=='Escape'||!desktop()||!current()||document.querySelector('dialog[open],:popover-open'))return;
  e.preventDefault();minimize(current());
 },{signal});
 bar.addEventListener('keydown',e=>{
  const button=e.target.closest('[data-app]');if(!button)return;
  if(!e.isComposing&&(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')){menu(e,button.dataset.app);return;}
  if(e.key==='Delete'){e.preventDefault();void dismiss(button.dataset.app);return;}
  const keys=[...bar.querySelectorAll('[data-app]')],i=keys.indexOf(button);
  const n=({ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:keys.length-1})[e.key];
  if(typeof n==='number'){e.preventDefault();keys[(n+keys.length)%keys.length].focus();}
 },{signal});
 const observer=new MutationObserver(layout);
 observer.observe(body,{attributes:true,attributeFilter:['data-chat-expanded','data-session-overlay','data-visible']});
 let resizeFrame=0;
 const resize=new ResizeObserver(([entry])=>{
  cancelAnimationFrame(resizeFrame);
  const {width,height}=entry.contentRect;
  if(!width||!height){available=null;return;}
  available={width,height};
  if(zOrder.length&&desktop())resizeFrame=requestAnimationFrame(()=>{if(desktop()){arrangeCards();frameActive();}});
 });
 resize.observe(pane);layout();
 return {open,toggle(id){
  const task=running.get(id);
  if(task&&id===current()&&!task.leaving&&
     (task.shell.frame.dataset.maximized==='true'||pane.canReach?.(task.shell.frame)))return minimize(id);
  return open(id);
 },dispose(){
  cancelAnimationFrame(resizeFrame);listener.abort();observer.disconnect();resize.disconnect();context.remove();
  for(const t of running.values()){
   t.token++;t.shell.cancelGesture();cancelMotion(t.shell.frame,'os-task');t.unbind();
  }
 }};
}
