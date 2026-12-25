// AI-CHAIN: runtime.immune -> hub.sensing | 顶栏操作结果单独记录，不能由下一帧耗时推断 | center | center.module-evidence
// Only these categories cross the renderer boundary. Never retain an event,
// target, URL, session identifier, input text, coordinates or stack trace.
const failures={
 usage:['route','unchanged','flicker','owner','residual'],
 bell:['route','unchanged','flicker','residual'],
 drag:['stuck'],
 navigation:['wrong','hidden','empty'],
 controls:['overlap','uneven','misaligned','corners'],
 layout:['outside','clipped'],
 dock:['offset','size'],
 tool:['failed','unconfirmed'],
 connection:['unreachable'],
};
// These are public program keys, independent of the selected account or session.
const ownerByNode={'code.canvas':'workspace','workspace.canvas':'iris','hub.map':'center',
 'browser.surface':'browser','settings.main':'settings','link.canvas':'link','operations.canvas':'operations'};
export const outcomeFailure=(kind,result)=>Object.hasOwn(failures,kind)&&failures[kind].includes(result);
export const validOutcome=(kind,result)=>typeof kind==='string'&&Object.hasOwn(failures,kind)&&
 (result==='ok'||result==='unknown'||outcomeFailure(kind,result));
export const outcomeAge=15*60*1000;

// One latest result and one previous failure per program and control. Later
// successes can change the current state without deleting evidence of a fault.
export function safeOutcomes(items,monitored,now){
 if(!Array.isArray(items))return [];
 const safe=new Map();
 for(const item of items.slice(0,96)){
  if(!item||!monitored(item.node)||!validOutcome(item.kind,item.result))continue;
  const {node,kind,result,at,failedAt,failed}=item;
  if(!Number.isSafeInteger(at)||at<=0||at>now||now-at>7*86400000)continue;
  const key=node+'/'+kind;
  if(safe.get(key)?.at>=at)continue;
  const row={node,kind,result,at};
  if(kind==='navigation'&&monitored(item.from)&&item.from!==node)row.from=item.from;
  if(outcomeFailure(kind,result))Object.assign(row,{failedAt:at,failed:result});
  else if(outcomeFailure(kind,failed)&&Number.isSafeInteger(failedAt)&&failedAt>0&&failedAt<=at&&now-failedAt<=7*86400000)Object.assign(row,{failedAt,failed});
  safe.set(key,row);
 }
 return [...safe.values()];
}

// Arm an observer only during one press. Attribute old values preserve
// intermediate flips, including two toggles batched in the same frame.
export function observeUIOutcomes(win,monitor,viewNode){
 const doc=win.document;
 let action,timer=0,observer;
 function stop(){
  if(timer)win.clearTimeout(timer);
  timer=0;observer?.disconnect();observer=null;action=null;
 }
 const expanded=target=>target.getAttribute('aria-expanded')==='true';
 function changes(records){
  if(!action)return;
  for(const record of records){
   const prev=record.oldValue==='true';
   if(prev!==action.last){action.flips++;action.last=prev;}
  }
  const current=expanded(action.button);
  if(current!==action.last){action.flips++;action.last=current;}
 }
 function finish(interrupted=false){
  if(!action)return;
  changes(observer?.takeRecords()||[]);
  const {node,view,kind,button,clicked,initial,last,flips}=action;
  stop();
  if(!clicked||!monitor.enabled||doc.hidden)return;
  let result;
  if(node!==viewNode(doc.body)||view!==doc.body.dataset.view)result='route';
  else if(flips>1)result='flicker';
  else if(interrupted)return;
  else if(!button.isConnected)result='unknown';
  else if(last===initial)result='unchanged';
  else{
   // Native notices expose their toggle state to this renderer. Only the
   // DOM panel can additionally be checked for its final visible state.
   const panel=doc.getElementById(kind==='usage'?'document-viewer':'system-popover');
   const native=kind==='bell'&&(/-module-view$/.test(view)||['browser-view','settings-view','control-view','link-view'].includes(view));
   if(native)result='ok';
   else if(!panel)result='unknown';
   else{
    const present=!panel.hidden&&(!panel.hasAttribute('popover')||panel.matches(':popover-open'))&&
     (kind!=='usage'||panel.dataset.kind==='usage');
    const owner=kind==='usage'&&ownerByNode[node];
    if(!last)result=present?'residual':'ok';
    else if(!present||panel.checkVisibility?.({checkOpacity:true,checkVisibilityCSS:true})===false)result='unchanged';
    else if(owner&&owner!==panel.dataset.usageOwner)result=panel.dataset.usageOwner?'owner':'unknown';
    else result='ok';
   }
  }
  monitor.recordOutcome(node,kind,result);
 }
 function arm(button){
  const initial=expanded(button);
  action={button,node:viewNode(doc.body),view:doc.body.dataset.view,
   kind:button.id==='usage-anchor'?'usage':'bell',initial,last:initial,flips:0,clicked:false};
  if(win.MutationObserver){
   const mine=action;
   observer=new win.MutationObserver(records=>{if(action===mine)changes(records);});
   observer.observe(button,{attributes:true,attributeOldValue:true,attributeFilter:['aria-expanded']});
  }
 }
 const target=e=>e.target?.closest?.('#usage-anchor,#system-bubble');
 function press(e){
  finish(true);
  const button=target(e);
  if(!button||!monitor.enabled||doc.hidden||e.button!==0||e.isPrimary===false)return;
  arm(button);
  const mine=action;
  timer=win.setTimeout(()=>{if(action===mine)stop();},1600);
 }
 function click(e){
  const button=target(e);
  if(!button||!monitor.enabled||doc.hidden){finish(true);return;}
  if(action?.button!==button||action?.clicked){finish(true);arm(button);}
  action.clicked=true;
  if(timer)win.clearTimeout(timer);
  const mine=action;
  timer=win.setTimeout(()=>{if(action===mine)finish();},420);
 }
 function drag(e){
  const detail=e.detail;
  if(!monitor.enabled||doc.hidden||detail?.kind!=='drag'||!validOutcome('drag',detail.result)||typeof detail.view!=='string')return;
  const origin=detail.view===doc.body.dataset.view?doc.body:{dataset:{view:detail.view}};
  monitor.recordOutcome(viewNode(origin),'drag',detail.result);
 }
 const receipt=observeReceipts(monitor);
 const onAgent=e=>receipt(e.detail);
 const interrupt=()=>finish(true);
 const listeners=[['pointerdown',press],['click',click],['pointercancel',stop],['keydown',interrupt],
  ['visibilitychange',stop],['aieyra:ui-outcome',drag],['aieyra:program-agent',onAgent]];
 for(const [name,fn] of listeners)doc.addEventListener(name,fn,true);
 const closeShell=observeShell(win,monitor,viewNode);
 const off=monitor.subscribe(reason=>{if(reason!=='sample'&&reason!=='outcome')stop();});
 return ()=>{closeShell();stop();off();for(const [name,fn] of listeners)doc.removeEventListener(name,fn,true);};
}

// Read only the geometry of known application surfaces. Native windows,
// canvases, page content and intentional scroll regions have separate owners.
const routes=new Map([
 ['dock-code','code.canvas'],['dock-workspace','workspace.canvas'],['dock-link','link.canvas'],
 ['dock-operations','operations.canvas'],['dock-hub','hub.map'],['browser-bubble','browser.surface'],
 ['api-bubble','settings.main']
]);
function visibleRect(el){
 if(!el||el.hidden||!el.isConnected||el.checkVisibility?.({checkVisibilityCSS:true,checkOpacity:true})===false)return;
 const r=el.getBoundingClientRect?.();
 return r?.width>0&&r.height>0?r:undefined;
}
// Only compare the fixed-size controls that share the same component
// contract. Keep user-sized surfaces, action groups and native content out.
function peerControls(doc,group,selector){
 const cells=[];
 if(!visibleRect(group))return;
 for(const button of group.querySelectorAll(selector)){
  const r=visibleRect(button);
  if(!r||button.matches?.(':disabled,[aria-disabled=true],[aria-pressed=true],[aria-expanded=true],:hover,:focus-visible'))continue;
  const style=doc.defaultView.getComputedStyle(button);
  if(!style||style.visibility==='hidden'||style.opacity==='0')continue;
  const radius=parseFloat(style.borderTopLeftRadius);
  cells.push({r,radius:Number.isFinite(radius)?radius:null});
 }
 if(cells.length<3)return;
 const mid=items=>items.sort((a,b)=>a-b)[Math.floor(items.length/2)];
 const widths=mid(cells.map(c=>c.r.width)),heights=mid(cells.map(c=>c.r.height));
 const centers=mid(cells.map(c=>c.r.top+c.r.height/2));
 const radii=cells.map(c=>c.radius).filter(Number.isFinite);
 const corner=mid(radii);
 for(let i=0;i<cells.length;i++){
  const {r,radius}=cells[i];
  if(cells.slice(0,i).some(({r:b})=>Math.min(b.right,r.right)-Math.max(b.left,r.left)>3&&
   Math.min(r.bottom,b.bottom)-Math.max(b.top,r.top)>3))return 'overlap';
  if(Math.abs(r.width-widths)>Math.max(3,widths*.14)||Math.abs(r.height-heights)>Math.max(3,heights*.14))return 'uneven';
  if(!group.hasAttribute?.('data-stacked')&&Math.abs(r.top+r.height/2-centers)>3)return 'misaligned';
  if(radii.length===cells.length&&Math.abs(radius-corner)>3)return 'corners';
 }
 return 'ok';
}
// Native-hosted pages can prove only the visible shell here. Browser
// content, for example, needs an independent response from its actual host.
const mainAreas=new Map([
 ['workspace-module-view','.workspace-viewport'],
 ['code-module-view','.code-viewport'],
 ['operations-module-view','.ops-viewport'],
 ['hub-view','.hub-network .hub-node-ring'],
 ['browser-view','#browser-surface,#browser-groups,#browser-empty'],
 ['settings-view','#settings-surface']
]);
export function routeResult(node,target,doc){
 if(node!==target)return 'wrong';
 const view=doc.body.dataset.view,panel=doc.getElementById(view);
 if(!panel)return 'unknown';
 if(!visibleRect(panel))return 'hidden';
 const selector=mainAreas.get(view);
 if(!selector||!panel.querySelector)return 'ok';
 if(panel.getAttribute?.('aria-busy')==='true')return 'unknown';
 if(view==='browser-view')return [...panel.querySelectorAll(selector)].some(visibleRect)?'ok':'empty';
 return visibleRect(panel.querySelector(selector))?'ok':'empty';
}
export function shellGeometry(doc){
 const win=doc.defaultView,found={};
 if(!win?.innerWidth||!win.innerHeight||doc.hidden)return found;
 const dock=doc.getElementById('desktop-dock');
 if(visibleRect(dock)){
  const boxes=Array.from(dock.querySelectorAll('button[data-view-key]'),visibleRect).filter(Boolean);
  if(boxes.length>=3){
   const center=r=>r.top+r.height/2;
   const h=boxes.map(r=>r.height).sort((a,b)=>a-b)[Math.floor(boxes.length/2)];
   const y=boxes.map(center).sort((a,b)=>a-b)[Math.floor(boxes.length/2)];
   found.dock=boxes.some(r=>Math.abs(center(r)-y)>Math.max(4,h*.16))?'offset':
    boxes.some(r=>Math.abs(r.height-h)>Math.max(6,h*.22))?'size':'ok';
  }
 }
 for(const group of doc.querySelectorAll?.('.canvas-toolbar[data-local-zoom],.hq-tabs')||[]){
  const verdict=peerControls(doc,group,group.classList.contains('hq-tabs')?':scope > button[data-insight]':
   ':scope > .canvas-zoom > button,:scope > .canvas-fit');
  if(verdict)found.controls=verdict;
  if(verdict&&verdict!=='ok')break;
 }
 // Only app-owned popovers expected to fit. A scrollable table inside a
 // panel is not a failure of the panel. Ignore user-draggable window edges.
 for(const selector of ['#hub-node-card .hub-block-head','#hub-module-details .hq-content',
   '#hub-doc-view .hub-brief-links','#system-popover','#document-viewer[data-kind="usage"]',
   'dialog[open]:modal']){
  const el=doc.querySelector(selector),r=visibleRect(el);
  if(!r)continue;
  if(!selector.startsWith('#hub-')&&(r.left< -3||r.top< -3||r.right>win.innerWidth+3||r.bottom>win.innerHeight+3)){
   found.layout='outside';break;
  }
  if(el.clientWidth>0&&el.scrollWidth>el.clientWidth+3&&
     !['auto','scroll'].includes(win.getComputedStyle(el).overflowX)){
   found.layout='clipped';break;
  }
  found.layout='ok';
 }
 return found;
}

function observeShell(win,monitor,viewNode){
 const doc=win.document;
 if(!doc.querySelector||!win.addEventListener)return ()=>{};
 const started=Date.now();
 let timer=0,route=null,pass=0,previous,view='',closed=false;
 function reset(){
  if(timer)win.clearTimeout(timer);
  timer=0;route=null;previous=null;pass=0;
 }
 function schedule(delay){
  if(closed||doc.hidden||!monitor.enabled)return;
  if(timer)win.clearTimeout(timer);
  timer=win.setTimeout(sample,delay);
 }
 function rescan(){
  previous=null;pass=0;view=doc.body?.dataset.view;
  schedule(370);
 }
 function sample(){
  timer=0;
  if(closed||!monitor.enabled||doc.hidden){reset();return;}
  const node=viewNode(doc.body),observed=shellGeometry(doc);
  if(route){
   const button=doc.getElementById(route.id);
   if(!visibleRect(button)||button.disabled||doc.querySelector('dialog[open]:modal'))route=null;
   else{
    observed.navigation=routeResult(node,route.node,doc);
   }
  }
  // Two settled samples avoid blaming a transient animation. A route that
  // has not arrived gets an additional grace period for a cold launch.
  if(!pass++||view!==doc.body.dataset.view){
   if(view!==doc.body.dataset.view){rescan();return;}
   previous=observed;
   schedule(route&&observed.navigation!=='ok'?1350:190);
   return;
  }
  const requested=route;route=null;
  const recorded=monitor.snapshot().outcomes;
  for(const [kind,result] of Object.entries(observed)){
   if(result!==previous?.[kind]&&result!=='ok')continue;
   const target=kind==='dock'?'ui.entry':kind==='navigation'?requested.node:node;
   if(kind!=='navigation'&&recorded.some(r=>r.node===target&&r.kind===kind&&r.result===result&&r.at>=started&&Date.now()-r.at<30000))continue;
   if(kind==='navigation')monitor.recordOutcome(target,kind,result,requested.from);
   else monitor.recordOutcome(target,kind,result);
  }
  previous=null;
 }
 function clicked(e){
  if(e.button>0||e.ctrlKey||e.altKey||e.shiftKey||e.metaKey||!monitor.enabled||doc.hidden)return;
  const tab=e.target?.closest?.('#desktop-dock button');
  if(tab){
   const node=routes.get(tab.id);
   const from=viewNode(doc.body);
   route=node&&!tab.disabled&&node!==from?{id:tab.id,node,from}:null;
  }
  rescan();
 }
 const cancel=()=>{route=null;};
 const visibility=()=>doc.hidden?reset():rescan();
 const keys=e=>{if(e.key==='Escape'){cancel();rescan();}};
 const events=[[doc,'click',clicked],[doc,'pointerdown',cancel],[doc,'keydown',keys],
  [doc,'workspace-view-change',rescan],[doc,'visibilitychange',visibility],[win,'resize',rescan]];
 for(const [on,name,fn] of events)on.addEventListener(name,fn,true);
 const off=monitor.subscribe(kind=>{if(kind!=='sample'&&kind!=='outcome')reset();});
 rescan();
 return ()=>{closed=true;reset();off();for(const [on,name,fn] of events)on.removeEventListener(name,fn,true);};
}

// Match the real activity stream, not an animation or the conversation text.
// Retain no command, title, tool arguments or result. A reopened transcript
// cannot announce old receipts as newly completed work.
export function observeReceipts(monitor){
 const since=Date.now();
 let owner='',turn=-1,program='',prior=new Map();
 return detail=>{
  const snap=detail?.snapshot,session=detail?.session;
  const node=Object.keys(ownerByNode).find(key=>ownerByNode[key]===detail?.program);
  if(!monitor.enabled||!node||!session?.id||snap?.agent?.id!==session.id||
    !Number.isSafeInteger(session.generation)||!Array.isArray(snap.activity?.items)){
   owner='';prior.clear();return;
  }
  if(owner!==session.id||turn!==session.generation||program!==node){
   owner=session.id;turn=session.generation;program=node;prior.clear();
  }
  const now=Date.now(),seen=new Map();
  let outcome;
  for(const item of snap.activity.items.slice(-96)){
   if(!item||item.hidden||item.generation!==turn||!item.tool||!item.call_id)continue;
   const start=Math.floor(item.started_at/1000);
   if(!Number.isSafeInteger(start)||start<since||start>now)continue;
   const key=item.call_id,previous=prior.get(key);
   seen.set(key,item.state);
   if(previous===item.state||(!previous&&now-start>15000))continue;
   if(item.state==='failed'||item.state==='timed_out')outcome='failed';
   else if(item.state==='interrupted_unknown'&&outcome!=='failed')outcome='unconfirmed';
   else if(item.state==='completed'&&!outcome)outcome='ok';
  }
  prior=seen;
  if(outcome)monitor.recordOutcome(node,'tool',outcome);
 };
}
