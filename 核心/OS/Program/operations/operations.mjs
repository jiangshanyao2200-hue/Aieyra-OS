// AI-CHAIN: operations.entry -> operations.canvas | Orin owns the canvas. Keep viewing, copy and explicit approvals available. | operations | operations.entry, operations.canvas
import {bindCanvasPan,bindCanvasFocus,createCanvasCamera,createCanvasToolbar,canvasWheelFactor,canvasControl,onCanvasScrollbar} from '../../../../中枢/UI/infinite-canvas.mjs';
import {attachPanelResize} from '../../../../中枢/UI/spatial-domain.mjs';
import {motionAllowed} from '../../Client/Desktop/ui/motion.mjs';
import {setControlIcon} from '../../Client/Desktop/ui/interaction.mjs';
import {mountProgramIcon} from '../../Client/Desktop/ui/program-icons.mjs';
import {brief,fitFrame,stamp} from './operations-data.mjs';
import {elements,widgetViews,updateSampleAge} from './widgets.mjs';
import {createEditor} from './editor.mjs';
export {margin} from './operations-data.mjs';

export function setupOperations(navigation,doc=document,api=doc.defaultView.aieyra){
 const win=doc.defaultView,root=doc.getElementById('operations-module-view'),button=doc.getElementById('dock-operations');
 const ui=elements(doc),{el,ctrl,btn,icon}=ui,view=widgetViews(ui);
 const abort=new AbortController(),{signal}=abort;
 const active=()=>navigation.current===root.id&&!doc.hidden&&!signal.aborted;
 navigation.register(root.id);mountProgramIcon(button,'operations');
 const viewport=el('div','ops-viewport'),world=el('div','ops-world'),panel=el('aside','ops-inspector');
 const tools=el('div','ops-zoom'),hint=el('div','ops-toast');
 viewport.dataset.localZoom='';viewport.tabIndex=0;viewport.setAttribute('aria-label','运营画布。拖动空白平移，滚轮缩放全图。点击项目可单独缩放，再点退出。按 0 适应全部。');
 panel.hidden=hint.hidden=true;hint.setAttribute('role','status');panel.setAttribute('role','region');
 viewport.append(world);root.replaceChildren(viewport,tools,panel,hint);
 let watched='',wake=0,waiting=false,reading=false,retry=0;
 const changedHint=btn('定位最近更新',()=>{
  const target=board?.projects.find(p=>p.id===changedHint.dataset.project);
  if(target)focus(target);
  changedHint.hidden=true;
 },'ops-locate','center');
 changedHint.hidden=true;root.append(changedHint);
 let directory='',board,snapshot,error='',loading=false,saving=false,notice,free=false,timer,loadToken=0;
 const frames=new Map(),bonus=new Map(),sizes=new Map(),expanded=new Set(),folded=new Set(),grips=new Set();
 let detailKey='',inspectGrip=null;
 const clearInspectGrip=()=>{inspectGrip?.destroy();inspectGrip=null;};
 const exitInspect=()=>{
  if(!detailKey&&!world.contains(panel)&&!inspectGrip)return;
  detailKey='';clearInspectGrip();panel.style.width='';panel.style.height='';delete panel.dataset.spatialCard;root.append(panel);
 };
 const clearBoardGrips=()=>{for(const grip of grips)grip.destroy();grips.clear();};
 let wheelRect;
 const point=(e,b=viewport.getBoundingClientRect())=>({x:e.clientX-b.left,y:e.clientY-b.top});
 const center=()=>({x:viewport.clientWidth/2,y:viewport.clientHeight/2});
 const min=.07,max=3.5;
 const bar=createCanvasToolbar(tools,{setControlIcon,zoom:magnify,fit:()=>focus(),min,max,fitLabel:'适应画布'});
 bar.controls.scale.className='ops-level';bar.controls.scale.onclick=()=>focus();
 const camera=createCanvasCamera({min,max,clock:win,reduced:()=>!motionAllowed(doc),paint({x,y,scale}){
  world.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';bar.update(scale);
 }});
 const pan=bindCanvasPan(viewport,camera,{
  screenPixels:true,point:({x,y})=>point({clientX:x,clientY:y}),blocked:e=>canvasControl(e.target)||onCanvasScrollbar(e)||!!e.target.closest('.ops-html'),
  onStart(){viewport.focus({preventScroll:true});},onMove(){watched='';free=true;viewport.dataset.moving='true';},onEnd(){delete viewport.dataset.moving;}
 });
 const region=bindCanvasFocus(viewport,{
  signal,active:()=>active()&&!doc.querySelector('dialog:modal'),
  resolve(target,event){
   if(canvasControl(target)||target.closest('label,.ops-inspector')||onCanvasScrollbar(event))return;
   return target.closest('.ops-frame');
  },
  onChange(node){
   if(!node)return;
   watched='';free=true;camera.cancel();
   node.getAnimations().filter(a=>a.id==='ops-size').forEach(a=>a.cancel());
  }
 });
 function say(text){if(signal.aborted)return;hint.hidden=false;hint.textContent=text;clearTimeout(notice);notice=setTimeout(()=>{hint.hidden=true;},3600);}
 function magnify(k){region.clear();watched='';free=true;camera.zoom(k,center(),140);}
 function fit(project,all,animate){
  if(!active()||!board)return;
  if(!board.projects.length){camera.go({x:0,y:0,scale:1},animate?190:0);return;}
  const rows=project?[project]:board.projects;
  const list=rows.filter(p=>frames.has(p.id));if(!list.length)return;
  const x=Math.min(...list.map(p=>p.x)),y=Math.min(...list.map(p=>p.y));
  const w=Math.max(...list.map(p=>p.x+frames.get(p.id).offsetWidth))-x;
  const h=Math.max(...list.map(p=>p.y+frames.get(p.id).offsetHeight))-y;
  if(w<=0||h<=0)return;
  camera.go(fitFrame({x,y,w,h},{w:viewport.clientWidth,h:viewport.clientHeight},all),animate?190:0);
 }
 function focus(p){region.reset();watched=p?.id||'';free=!!p;changedHint.hidden=true;fit(p,!p,true);}
 const request=async req=>{
  const value=await api.operationsSnapshot({action:'canvas',request:req});
  if(value?.directory)directory=value.directory;
  if(!value?.ok||(!value.board&&!value.unchanged))throw Error(value?.error||'无法读取运营画布');
  return value;
 };
 async function save(req,revision=board.revision){
  if(saving)throw Error('请等待本次保存完成');
  saving=true;
  try{
   const res=await request({...req,revision});
   board=res.board;if(!signal.aborted)render({preserveDrawer:true});return board;
  }catch(e){if(/已更新/.test(e.message))void refreshBoard(true);throw e;}
  finally{saving=false;if(waiting)wakeCanvas();}
 }
 async function copy(p){
  const ack=await api.copyText({text:brief(p,snapshot,bonus.get(p.id)||0)});
  if(!ack?.ok)throw Error('未能复制简报');say('已复制 '+p.name+' 的简报');
 }
 function context(p){
  return {snapshot,error,readOnly:true,bonus:bonus.get(p?.id)||0,...editor,
   approve:(...a)=>{exitInspect();return editor.approve(...a);},
   servers:(...a)=>{exitInspect();return editor.servers(...a);},
   edit:(...a)=>{exitInspect();return editor.edit(...a);},
   help:(...a)=>{exitInspect();return editor.help(...a);},
   simulate:()=>{bonus.set(p.id,bonus.get(p.id)?0:snapshot.maxBonus);render();}};
 }
 async function currentRevision(revision){
  if(board?.revision!==revision)return false;
  const res=await request({action:'read',revision});
  return !!res.unchanged&&board?.revision===revision;
 }
 const editor=createEditor(ui,{api,panel,board:()=>board,view,context,save,focus,copy,viewport,say,currentRevision,directory:()=>directory,reload:()=>refreshBoard(true),close:()=>{detailKey='';clearInspectGrip();root.append(panel);void refreshBoard();}});
 function sizeControl(node,key,p,label,minWidth,minHeight,{persist=false}={}){
  const frame=frames.get(p.id),isFrame=node===frame;
  let start=null;
  function display(value){
   node.style.width=value?.width?value.width+'px':'';
   node.style.height=value?.height?value.height+'px':'';
  }
  const grip=attachPanelResize(node,{label,scale:()=>camera.state.scale*(Number(frame.style.scale)||1),limits:()=>({minWidth,minHeight}),
   apply(value,commit,cancelled){
    if(frames.get(p.id)!==frame||!frame.contains(node))return;
    // Measure the grid once per gesture. A child preview may widen its project,
    // but reversing or cancelling must restore even an automatic project width.
    start??={free,width:frame.style.width,outer:frame.offsetWidth,inner:node.parentElement.clientWidth};
    free=cancelled?start.free:true;
    if(!isFrame){
     const extra=cancelled||!value?0:Math.max(0,value.width-start.inner);
     const width=Math.min(2200,start.outer+extra);
     frame.style.width=extra?width+'px':start.width;
     if(commit&&extra)sizes.set(p.id,{...sizes.get(p.id),width});
    }
    if(commit){
     if(value)sizes.set(key,value);else sizes.delete(key);
    }
    display(cancelled?sizes.get(key):value);
    if(commit||cancelled)start=null;
   }});
  if(!persist)grips.add(grip);
  const toggle=open=>{grip.grip.hidden=!open;display(open?sizes.get(key):null);};
  toggle.grip=grip;
  return toggle;
 }
 function toggleControl(node,head,p,key,title,isProject=false){
  const active=()=>isProject?!folded.has(key):expanded.has(key);
  const apply=sizeControl(node,key,p,'调整'+title+'大小',isProject?380:270,isProject?260:147);
  function update(){
   const on=active();toggle.setAttribute('aria-expanded',String(on));
   toggle.setAttribute('aria-label',(on?'收起':'展开')+title);toggle.title=toggle.getAttribute('aria-label');
   node.dataset.expanded=String(on);
   apply(on);
   if(isProject)node.querySelector('.ops-grid').hidden=!on;
  }
  function change(){
   const before=node.getBoundingClientRect();
   const set=isProject?folded:expanded;
   if(set.has(key))set.delete(key);else set.add(key);
   if(!panel.hidden&&node.contains(panel))editor.hide();
   free=true;update();
   const after=node.getBoundingClientRect();
   if(motionAllowed(doc)&&before.width&&after.width){
    node.getAnimations().filter(a=>a.id==='ops-size').forEach(a=>a.cancel());
    const scale=Number(node.style.scale)||1;
    node.animate([{scale:scale*before.width/after.width+' '+scale*before.height/after.height,opacity:.74},{scale:String(scale),opacity:1}],
     {id:'ops-size',duration:240,easing:'cubic-bezier(.16,.82,.22,1)'});
   }
  }
  const toggle=ctrl('展开'+title,'open',change);toggle.classList.add('ops-expand');
  (isProject?head.querySelector('.ops-project-actions'):head).append(toggle);
  update();
 }
 function inspect(p,tile,g){
  const id=p.id+'/'+tile.dataset.widget+'/'+g.name;
  if(!panel.hidden&&id===detailKey){editor.hide();return;}
  detailKey=id;free=true;
  clearInspectGrip();
  tile.after(panel);panel.dataset.spatialCard='';editor.inspect(g);
  const control=sizeControl(panel,'inspect/'+id,p,'调整渠道详情大小',310,185,{persist:true});
  inspectGrip=control.grip;
  control(true);
  const r=panel.getBoundingClientRect(),v=viewport.getBoundingClientRect(),c=camera.state;
  const dx=Math.max(v.left+20-r.left,Math.min(0,v.right-24-r.right));
  const dy=Math.max(v.top+14-r.top,Math.min(0,v.bottom-32-r.bottom));
  if(dx||dy)camera.go({...c,x:c.x+dx,y:c.y+dy},200);
  if(motionAllowed(doc))panel.animate([{opacity:0,translate:'0 -8px'},{opacity:1,translate:'0 0'}],{duration:210});
 }
 function render({preserveDrawer=false}={}){
  if(!board||signal.aborted)return;
  region.reset();
  const keepDrawer=preserveDrawer&&!detailKey&&!world.contains(panel);
  if(!panel.hidden&&!keepDrawer)editor.hide();
  if(!keepDrawer)clearInspectGrip();
  clearBoardGrips();
  const validProjects=new Set(board.projects.map(p=>p.id));
  const validWidgets=new Set(board.projects.flatMap(p=>p.widgets.map(w=>p.id+'/'+w.id)));
  for(const k of [...folded])if(!validProjects.has(k))folded.delete(k);
  for(const k of [...expanded])if(!validWidgets.has(k))expanded.delete(k);
  for(const k of [...sizes.keys()])if(!validProjects.has(k)&&!validWidgets.has(k)&&!k.startsWith('inspect/'))sizes.delete(k);
  frames.clear();const tree=doc.createDocumentFragment();
  for(const p of board.projects){
   const frame=el('section','ops-frame');frame.dataset.project=p.id;frame.setAttribute('aria-label',p.name);frames.set(p.id,frame);
   const h=el('div','ops-project-head');
   const name=el('strong','',p.name);name.title=p.name;
   const actions=el('div','ops-project-actions');
   if(p.widgets.some(w=>['new_api','groups'].includes(w.kind)||['requests','cache','credits','errors'].includes(w.source))){
    actions.append(ctrl('刷新本机快照','refresh',()=>void load(true)));
   }
   actions.append(ctrl('复制简报','copy',()=>copy(p).catch(e=>say(e.message))));
   h.append(icon('folder'),name,actions);
   const grid=el('div','ops-grid');
   for(const [index,w] of p.widgets.entries()){
    const tile=view(p,w,{...context(p),inspect:g=>inspect(p,tile,g)});tile.dataset.index=index;tile.dataset.widget=w.id;
    grid.append(tile);
    toggleControl(tile,tile.querySelector('.ops-widget-head'),p,p.id+'/'+w.id,w.title);
   }
   if(!p.widgets.length)grid.append(el('p','ops-muted','等待 Orin 更新画布'));
   if(p.widgets.length===4&&p.widgets.every(w=>w.kind==='server'||w.kind==='metric'&&['cpu','memory','disk'].includes(w.source))&&p.widgets.some(w=>w.kind==='server'))frame.classList.add('ops-monitor');
   frame.append(h,grid);frame.dataset.spatialCard='';
   toggleControl(frame,h,p,p.id,p.name,true);
   // Individual translate precedes scale, keeping the project's world origin
   // fixed even when the selected project grows above adjacent projects.
   frame.style.translate=p.x+'px '+p.y+'px';tree.append(frame);
  }
  world.replaceChildren(tree);
  if(!frames.has(changedHint.dataset.project))changedHint.hidden=true;
  root.querySelector('.ops-empty')?.remove();
  if(!board.projects.length){
   const empty=el('div','ops-empty');
   empty.append(el('p','ops-muted','告诉 Orin 你想查看哪些数据，结果会显示在这里。'));root.append(empty);
  }
  if(!free)fit(null,true,false);
 }
 // Wake only from successful write receipts. Merge bursts while a revision check is pending.
 function wakeCanvas(delay=0){
  if(!active())return;
  waiting=true;
  win.clearTimeout(wake);
  wake=win.setTimeout(()=>{wake=0;if(waiting)void refreshBoard();},delay);
 }
 async function refreshBoard(force=false){
  if(!active()||!board||loading||!force&&(saving||!panel.hidden||reading))return false;
  const before=board.revision,token=loadToken,fromWrite=waiting;
  waiting=false;
  if(!force)reading=true;
  try{
   const res=await request({action:'read',revision:before});
   if(!active()||token!==loadToken||board.revision!==before||!force&&(!panel.hidden||saving))return false;
   retry=0;
   if(res.unchanged)return true;
   if(!res.board||res.board.revision<=before)return false;
   const added=res.board.projects.find(p=>!board.projects.some(q=>p.id===q.id));
   const changed=res.board.projects.find(p=>{
    const prev=board.projects.find(q=>q.id===p.id);
    return !prev||p.name!==prev.name||p.x!==prev.x||p.y!==prev.y||p.sample?.at!==prev.sample?.at||p.server!==prev.server||
     p.widgets.length!==prev.widgets.length||p.widgets.some((w,i)=>{
      const old=prev.widgets[i];
      if(!old||w.id!==old.id||w.ref!==old.ref||w.pending?.id!==old.pending?.id||w.pending?.row!==old.pending?.row)return true;
      // Published module rows are versioned by ref. Never serialize their full contents for comparison.
      return JSON.stringify({...w,module:undefined})!==JSON.stringify({...old,module:undefined});
     });
   });
   board=res.board;
   if(watched&&!board.projects.some(p=>p.id===watched)){watched='';free=false;}
   render({preserveDrawer:force});
   if(added&&!free)focus(added);
   else if(changed&&changed.id===watched)fit(changed,false,true);
   if(changed&&free&&changed.id!==watched){
    changedHint.hidden=false;changedHint.dataset.project=changed.id;
    changedHint.title='定位最近更新 · '+changed.name;
   }
   if(changed){
    const frame=frames.get(changed.id);
    const pending=changed.widgets.find(w=>w.kind==='server'&&w.pending);
    if(frame&&motionAllowed(doc)){
     frame.classList.add('ops-received');
     win.setTimeout(()=>frame.classList.remove('ops-received'),1300);
    }
    const details=pending?(changed.bound?'等待确认采样':'请选择服务器档案'):changed.widgets.some(w=>w.pending)?'有待确认操作':'已同步';
    say(changed.name+' · '+changed.widgets.length+' 个区块 · '+details);
   }else say('画布已同步');
   return true;
  }catch(e){
   if(active()&&token===loadToken){
    if(fromWrite&&retry<2){retry++;wakeCanvas(retry*240);}
    else if(force||fromWrite)say('画布读取失败，保留上次内容');
   }
   return false;
  }finally{
   if(!force&&token===loadToken)reading=false;
   if(waiting&&!wake&&!reading&&active())wakeCanvas();
  }
 }
 async function load(manual=false){
  if(!active()||loading||saving)return;
  const token=++loadToken;loading=true;
  try{
   const [res,data]=await Promise.all([request({action:'read'}),api.operationsSnapshot().catch(()=>null)]);
   if(!active()||token!==loadToken||saving||board&&board.revision>res.board.revision)return;
   board=res.board;
   if(data?.ok&&data.data){snapshot=data.data;error='';}
   else {error=data?.error||'暂时无法读取本机快照';if(snapshot)say(error+'，保留上次数据');}
   if(manual&&data?.ok)say('已读取快照 · '+stamp(snapshot.at));
   root.querySelector('.ops-error')?.remove();render();
  }catch(e){
   if(!active()||token!==loadToken)return;
   if(board)say(e.message);
   else{
    root.querySelector('.ops-error')?.remove();
    const error=el('div','ops-error');error.append(el('p','',e.message),btn('重试',()=>load(true),'ops-inline','refresh'));root.append(error);
   }
  }finally{if(token===loadToken){loading=false;if(waiting)wakeCanvas();}}
 }
 button.addEventListener('click',()=>navigation.open(root.id,'运营',{viewKey:'operations'}),{signal});
 function change(){
  wheelRect=null;
  const visible=active();
  button.setAttribute('aria-expanded',String(visible));
  clearInterval(timer);
  if(visible){
   button.setAttribute('aria-current','page');camera.repaint();void load();
   // This only checks the local revision. No network probe, model or external
   // action is started on opening, focusing or idling on this page.
   timer=win.setInterval(()=>{
    for(const reading of world.querySelectorAll('.ops-sampled[data-at]'))updateSampleAge(reading);
    void refreshBoard();
   },2200);
  }else{
   ++loadToken;loading=false;reading=false;waiting=false;win.clearTimeout(wake);wake=retry=0;button.removeAttribute('aria-current');pan.reset();region.clear();camera.cancel();
   if(!panel.hidden)editor.hide();
  }
 }
 doc.addEventListener('aieyra-operations-receipt',()=>{
  if(!active())return;
  retry=0;wakeCanvas();
 },{signal});
 doc.addEventListener('workspace-view-change',change,{signal});
 doc.addEventListener('visibilitychange',change,{signal});
 // The camera is the only scroll owner. Bring keyboard focus into view without scrolling the viewport.
 viewport.addEventListener('focusin',e=>{
  if(!active()||e.target===viewport||!e.target.matches(':focus-visible'))return;
  const r=e.target.getBoundingClientRect(),v=viewport.getBoundingClientRect();
  const dx=r.left<v.left+8?v.left+8-r.left:Math.min(0,v.right-8-r.right);
  const dy=r.top<v.top+8?v.top+8-r.top:Math.min(0,v.bottom-60-r.bottom);
  if(dx||dy){
   watched='';free=true;
   const {x,y,scale}=camera.state;
   camera.set({x:x+dx,y:y+dy,scale});
  }
 },{signal});
 viewport.addEventListener('wheel',e=>{
  if(!active()||e.defaultPrevented||doc.querySelector('dialog:modal'))return;
  e.preventDefault();e.stopPropagation();
  if(pan.active||e.buttons||!viewport.contains(doc.elementFromPoint(e.clientX,e.clientY)))return;
  const page=e.deltaMode===2?(e.deltaY?viewport.clientHeight:viewport.clientWidth):undefined;
  const factor=canvasWheelFactor({deltaY:e.deltaY||e.deltaX,deltaMode:e.deltaMode},page);
  if(factor===1||region.zoom(factor,e))return;
  // The world moves under a fixed viewport. Keep the hit test and pointer
  // live, but measure the viewport origin just once per wheel sweep.
  if(!wheelRect||!camera.moving)wheelRect=viewport.getBoundingClientRect();
  watched='';free=true;camera.zoom(factor,point(e,wheelRect),120);
 },{capture:true,signal,passive:false});
 root.addEventListener('keydown',e=>{
  if(e.defaultPrevented||!active()||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||doc.querySelector('dialog:modal'))return;
  if(!panel.hidden){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();editor.hide();}return;}
  if(e.target.closest('input,textarea,select,[contenteditable]'))return;
  if(e.key==='0')focus();else if(e.key==='+'||e.key==='=')magnify(1.25);else if(e.key==='-')magnify(.8);
  else if(e.key.startsWith('Arrow')){
   const {x,y,scale}=camera.state;watched='';free=true;
   camera.set({x:x+(e.key==='ArrowLeft'?52:e.key==='ArrowRight'?-52:0),y:y+(e.key==='ArrowUp'?52:e.key==='ArrowDown'?-52:0),scale});
  }else return;e.preventDefault();
 },{signal});
 let resizeFrame=0;
 const resize=new win.ResizeObserver(([row])=>{
  wheelRect=null;
  win.cancelAnimationFrame(resizeFrame);
  if(!row.contentRect.width||!row.contentRect.height)return;
  resizeFrame=win.requestAnimationFrame(()=>{
  if(!active())return;
  bar.fitWidth(row.contentRect.width-36);
  const selected=watched&&board?.projects.find(p=>p.id===watched);
  // Refit after responsive card reflow, but leave manual pan and zoom alone.
  if(pan.active||free){camera.repaint();return;}
  if(selected)fit(selected,false,false);
  else fit(null,board?.projects.length>1,false);
  });
 });
 resize.observe(viewport);change();
 return {close(){abort.abort();if(!panel.hidden)editor.hide();clearInspectGrip();clearBoardGrips();region.clear();win.clearInterval(timer);win.clearTimeout(wake);clearTimeout(notice);win.cancelAnimationFrame(resizeFrame);resize.disconnect();pan.destroy();bar.destroy();camera.cancel();}};
}
