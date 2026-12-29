'use strict';
// AI-CHAIN: hub.engine -> contacts.drawer | authenticated module dock; bounded, non-writing desktop walk | contacts | contacts.drawer
// Fixed first-party controls only. Transport cannot submit selectors, code, credentials or model requests.
const controls=['dock-sessions','sd-tab-sessions','sd-tab-people','sd-tab-groups','sd-new','dock-hub','dock-home','api-bubble'];
const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
function readSurface(request,known){
 const id=request.id,found=id&&(id==='history.portrait'?document.getElementById('presence-avatar'):document.querySelector('[data-aidebug="'+CSS.escape(id)+'"]')||document.getElementById(id));
 const person=document.querySelector('.sd-person[draggable=true] .sd-person-open')||document.querySelector('.sd-person .sd-person-open');
 const contactDialog=document.querySelector('.contact-editor:modal');
 const contactControl=id==='contact.cancel'?'.ce-cancel':id==='contact.avatar-source'?'.ce-avatar':null;
 const el=id==='history.portrait'?found?.closest('button,.role-ring'):id==='drawer.person'?person:contactControl?contactDialog?.querySelector(contactControl):found;
 const shown=n=>!!n&&n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&n.getBoundingClientRect().width>0;
 const rect=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10);};
 const drawer=document.getElementById('home-inbox'),picker=drawer?.querySelector('.sd-picker:not(.sd-context)');
 const title=document.getElementById('route-title'),settings=document.getElementById('api-bubble');
 const titleRight=shown(title)&&shown(settings)&&title.getBoundingClientRect().left>=settings.getBoundingClientRect().right-0.5;
 const photoMenu=document.querySelector('.contact-editor:modal .ce-menu[aria-label="头像来源"]:not([hidden])');
 const state={selectionMenu:!!document.querySelector(".hx-selection:popover-open"),selectionEditor:!!document.querySelector(".hx-edit:modal"),titleRight,contactDialog:!!contactDialog,groupDialog:!!document.querySelector('.group-editor:modal'),folderDialog:!!document.querySelector('.sd-name-dialog:modal'),folderMenu:!!document.querySelector('.sd-context:popover-open'),history:document.body.dataset.view==='panel'&&shown(document.querySelector('#panel .hx')),pagerOpen:shown(document.querySelector('#panel .hx-page-strip')),searchOpen:!!document.querySelector('#panel .hx-search[data-open="true"]'),home:document.body.dataset.view==='home',hub:shown(document.querySelector('#hub-view')),nodes:document.querySelectorAll('#hub-view svg g circle').length,
  edges:document.querySelectorAll('#hub-view .hub-network path').length,drawer:shown(drawer)&&!drawer.inert,
  tab:['sessions','people','groups'].find(key=>document.getElementById('sd-tab-'+key)?.getAttribute('aria-selected')==='true')||null,
  team:!!drawer?.querySelector('[data-folder="aieyra-team"]'),photoMenu:shown(photoMenu)&&photoMenu.querySelectorAll('button').length===4,closedMenuVisible:shown(drawer?.querySelector('.sd-context[popover]:not(:popover-open)')),picker:!!picker?.matches(':popover-open'),create:shown(picker?.querySelector('.sd-create')),
  modal:!!document.querySelector('dialog:modal'),overflow:document.documentElement.scrollWidth>innerWidth+1,viewport:[innerWidth,innerHeight],scale:devicePixelRatio};
 state.selectionEdit=shown(document.querySelector('.hx-selection:popover-open [data-aidebug="history.selection.edit"]'));
 if(request.measure==='begin'||request.measure==='end'){const meter=window[Symbol.for('aieyra.diagnostic.frames')];if(meter)state.timing=meter.measure(request.measure);}
 if(request.map){
  const stage=document.querySelector('#hub-view .hub-stage');
  const g=stage?.querySelector('.hub-network'),r=stage?.getBoundingClientRect();
  if(shown(stage)&&g)state.map={x:Math.round(r.left+r.width*.46),y:Math.round(r.top+r.height*.55),
   zoom:Number(g.dataset.zoom),pan:g.dataset.pan,rect:[r.left,r.top]};
 }
 const meter=window[Symbol.for('aieyra.diagnostic.frames')];
 if(meter&&request.measure==='begin'&&request.trackZoom){
  const stage=document.querySelector('#hub-view .hub-stage'),world=stage.querySelector('.hub-world'),point=request.trackZoom;
  const pose=()=>new DOMMatrixReadOnly(world.style.transform);
  const from=pose(),x=point.x-point.rect[0],y=point.y-point.rect[1];
  const anchor={x:(x-from.e)/from.a,y:(y-from.f)/from.a};
  const wheel={firstDelta:0,positive:0,negative:0};
  const recordWheel=event=>{
   if(!event.isTrusted||!event.deltaY)return;
   wheel.firstDelta ||= event.deltaY;
   wheel[event.deltaY>0?'positive':'negative']++;
  };
  stage.addEventListener('wheel',recordWheel,{capture:true,passive:true});
  meter.finishWheel=()=>{stage.removeEventListener('wheel',recordWheel,true);return wheel;};
  meter.track=()=>{
   const next=pose(),r=next.a/from.a;
   return {scale:r,drift:Math.hypot(next.e+next.a*anchor.x-x,next.f+next.a*anchor.y-y)};
  };
 }
 if(meter&&request.measure==='end'){
  meter.track=null;
  if(meter.finishWheel){state.wheel=meter.finishWheel();meter.finishWheel=null;}
 }
 if(request.retirement)state.legacyTerminal={
  mounted:['terminal-orbs','terminal-pop'].filter(id=>document.getElementById(id)),
  receiptRead:typeof window.aieyra?.terminalRead==='function',
 };
 const searchMeter=window[Symbol.for('aieyra.diagnostic.frames')];
 if(searchMeter&&state.history){
  if(request.clearSelection)document.getSelection()?.removeAllRanges();
  if(request.authorSearch&&state.searchOpen){
   const input=document.querySelector('#panel .hx-search-input'),author=[...document.querySelectorAll('#panel .hx-turn .chat-name')].find(n=>n.textContent.trim())?.querySelector('span')?.textContent.trim();
   if(input&&author&&document.activeElement===input){input.value=author;input.dispatchEvent(new Event('input',{bubbles:true}));state.authorSample=true;}
  }
  if(id==='history.result'&&el)searchMeter.historyTarget=el.dataset.historyId;
  const hit=document.querySelector('#panel .hx-hit');
  state.authorHit=!!hit?.querySelector('strong mark');state.located=!!searchMeter.historyTarget&&!state.searchOpen&&document.activeElement?.classList.contains('hx-message')&&document.activeElement.dataset.historyId===searchMeter.historyTarget;
 }
 if(request.usage){
  const label=document.getElementById('usage-current'),usage=document.getElementById('usage-anchor');
  if(shown(label)&&shown(usage)){
   const range=document.createRange();range.selectNodeContents(label);const g=range.getBoundingClientRect(),a=usage.getBoundingClientRect(),b=label.getBoundingClientRect();
   state.usage={mode:'text',metric:label.dataset.metric,unitM:label.textContent.endsWith('M'),unknown:label.textContent.endsWith('—'),fits:g.width>0&&g.left>=Math.max(a.left,b.left)-1&&g.right<=Math.min(a.right,b.right)+1,textPx:Math.round(g.width),slotPx:Math.round(a.width)};
  }else{
   const root=document.getElementById('session-indicators');
   state.usage={mode:shown(usage)?'icon':root?.dataset.unconfigured==='true'&&shown(document.getElementById('model-display'))?'unconfigured':'hidden'};
  }
  state.usage.compact=document.body.classList.contains('session-drawer-open')||document.getElementById('session-indicators')?.dataset.iconsOnly==='true';
 }
 if(request.gesture){
  // Return only coordinates of visible glyphs. No selected or surrounding conversation text leaves this view.
  state.drags=[];
  for(const body of document.querySelectorAll('.hx-message[data-selection-editable="true"] > .chat-text')){
   const walk=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);let n;
   while(n=walk.nextNode()){const at=n.data.search(/[^\s]/u);if(at<0)continue;
    if(n.parentElement.closest('.task-mark,.markdown-code-caption,[aria-hidden=true]'))continue;
    const r=new Range();r.setStart(n,at);r.setEnd(n,Math.min(at+6,n.length));const boxes=r.getClientRects();if(boxes.length!==1)continue;
    const b=boxes[0],x=Math.ceil(b.left+1),end=Math.floor(b.right-1),y=Math.round(b.top+b.height/2);
    if(end-x<12||!body.contains(document.elementFromPoint(x,y))||!body.contains(document.elementFromPoint(end,y)))continue;
    state.drags.push({x,end,y});break;
   }if(state.drags.length>=6)break;
  }
 }
 if(request.inventory){
  const rows=[],keys=new Set(known),selector='button,a[href],input:not([type=hidden]),textarea,select,summary,[role=button],[role=tab],[role=menuitem],[role=switch],[role=option],[title],[data-tip],[data-preview-tooltip],[draggable=true],[tabindex]';
  for(const n of document.querySelectorAll(selector)){
   if(!shown(n))continue;
   const tree=[];let p=n,owner='';
   for(;p&&p!==document.documentElement;p=p.parentElement){
    if(p.dataset.aidebug){owner='@'+p.dataset.aidebug;break;}if(keys.has(p.id)){owner='#'+p.id;break;}
    let at=1;for(let s=p.previousElementSibling;s;s=s.previousElementSibling)if(s.localName===p.localName)at++;
    tree.push(p.localName+':'+at);
   }
   rows.push({key:[owner,...tree.reverse()].filter(Boolean).join('/'),rect:rect(n),disabled:n.matches(':disabled,[aria-disabled=true]'),hover:n.hasAttribute('title')||n.hasAttribute('data-tip')||n.hasAttribute('data-preview-tooltip')});
  }
  state.controls=rows;
 }
 if(el&&shown(el)){
  const [x,y,w,h]=rect(el),cx=Math.round(x+w/2),cy=Math.round(y+h/2);
  const top=document.elementFromPoint(cx,cy),hit=!!top&&el.contains(top);
  state.target={x:cx,y:cy,rect:[x,y,w,h],hit:hit&&!el.matches(':disabled')&&!el.closest('[inert]')};
  if(!hit&&top)state.target.blocker={tag:top.localName,dialog:!!top.closest('dialog'),menu:!!top.closest('[role=menu],[role=listbox]'),popover:!!top.closest(':popover-open'),classes:[...top.classList].filter(x=>/^[a-z-]{1,40}$/.test(x)).slice(0,3)};
 }
 return state;
}
function instrument(begin){
 const key=Symbol.for('aieyra.diagnostic.frames');
 if(!begin){const s=window[key];if(!s)return null;s.stop();delete window[key];return s.value;}
 window[key]?.stop();const began=performance.now();
 const value={frameCount:0,maxFrameMs:0,over32ms:0,longTasks:0,layoutShift:0},observers=[];let last=0,id=0;
 let windowStats=null;const measure=phase=>{if(phase==="begin"){windowStats={frameCount:0,maxFrameMs:0,over32ms:0};return null;}const result=windowStats;windowStats=null;return result;};
 const meter={value,measure,track:null,finishWheel:null,stop:()=>stop()};
 const frame=at=>{
  if(last){
   const t=Math.round((at-last)*10)/10;
   for(const stats of [value,windowStats])if(stats){
    stats.frameCount++;stats.maxFrameMs=Math.max(stats.maxFrameMs,t);if(t>32)stats.over32ms++;
   }
   if(windowStats&&meter.track){
    const {scale,drift}=meter.track(),z=windowStats.zoom??={min:1,peak:1,last:1,maxAnchorError:0};
    z.min=Math.min(z.min,scale);z.peak=Math.max(z.peak,scale);z.last=scale;z.maxAnchorError=Math.max(z.maxAnchorError,drift);
   }
  }
  last=at;id=requestAnimationFrame(frame);
 };
 const round=t=>Math.round(t*10)/10;
 const collect=(type,entries)=>{for(const e of entries){
  if(type==='longtask'){value.longTasks++;continue;}
  if(type==='layout-shift'){value.layoutShift+=e.value;continue;}
  const frames=value.longFrames??=[];if(frames.length>=32)continue;
  const end=e.startTime+e.duration;
  // Persist only product module basenames and numeric attribution, never raw URLs or event targets.
  const scripts=e.scripts.map(s=>{const name=/^file:\/\/\/[^?#]+\/(?:核心|%E6%A0%B8).*\/([a-zA-Z0-9_.-]+\.(?:m?js|cjs))$/i.exec(s.sourceURL)?.[1]||'unattributed';
   return {module:name,ms:round(s.duration),forcedLayoutMs:round(s.forcedStyleAndLayoutDuration||0)};
  }).sort((a,b)=>b.ms-a.ms).slice(0,4);
  frames.push({ms:round(e.duration),blockingMs:round(e.blockingDuration),renderMs:e.renderStart?round(end-e.renderStart):null,styleLayoutTailMs:e.styleAndLayoutStart?round(end-e.styleAndLayoutStart):null,scripts});
 }};
 for(const type of ['longtask','layout-shift','long-animation-frame'])if(PerformanceObserver.supportedEntryTypes.includes(type)){const o=new PerformanceObserver(list=>collect(type,list.getEntries()));o.observe({type});observers.push({type,o});}
 const stop=()=>{
  // A watchdog sample can be collected later. Do not add the unobserved gap.
  if(value.sampleMs!=null)return;
  value.sampleMs=Math.round(performance.now()-began);
  clearTimeout(watchdog);cancelAnimationFrame(id);meter.finishWheel?.();
  for(const {type,o} of observers){collect(type,o.takeRecords());o.disconnect();}
 };
 const watchdog=setTimeout(stop,30000);id=requestAnimationFrame(frame);window[key]=meter;
}
async function inspect(wc,request={},known=controls){return wc.executeJavaScript('('+readSurface+')('+JSON.stringify(request)+','+JSON.stringify(known)+')');}
async function walk(wc,win,{known=controls,tip=()=>null,profileHub=false}={}){
 const report={source:'same-instance-native-input',steps:[],status:'blocked',restored:false};
 const read=(request={})=>inspect(wc,request,known);
 const first=await read();
 if(first.modal||!first.home||first.picker||!win.isVisible()||win.isMinimized()||!win.isFocused())return {...report,reason:'需要前台研发首页，且没有打开的菜单或弹窗。'};
 const guard=()=>{if(wc.isDestroyed()||win.isDestroyed()||!win.isFocused()||win.isMinimized()||!win.isVisible())throw Error('研发窗口已失焦，停止输入。');};
 const receipts=new Set();
 async function note(s){for(const row of s.controls||[])receipts.add(row.key);}
 async function click(id,predicate,action='click'){
  const until=Date.now()+1500;let before,previous,stable=false;
  do{guard();before=await read({id});if(before.modal&&!['folder.cancel','group.cancel','contact.avatar-source','contact.cancel','history.selection.cancel'].includes(id))break;
   const t=before.target;stable=t?.hit&&previous?.hit&&t.x===previous.x&&t.y===previous.y;
   if(stable)break;previous=t;await delay(45);
  }while(Date.now()<until);
  if(!stable){report.steps.push({id,action:'locate',pass:false,after:before});throw Error(id+' 不可点击或中心仍被遮挡。');}
  const start=Date.now(),{x,y,rect}=before.target;guard();
  await read({measure:'begin'});guard();wc.sendInputEvent({type:'mouseMove',x,y});
  if(action!=='hover')for(let i=1;i<=(action==='double-click'?2:1);i++){
   guard();wc.sendInputEvent({type:'mouseDown',x,y,button:action==='context'?'right':'left',clickCount:i});
   wc.sendInputEvent({type:'mouseUp',x,y,button:action==='context'?'right':'left',clickCount:i});
   if(action==='double-click'&&i===1)await delay(65);
  }
  let s;do{await delay(35);guard();s=await read();if(action==='hover')s.preview=tip();if(predicate(s))break;}while(Date.now()-start<1800);
  const pass=predicate(s),{timing}=await read({measure:'end'});report.steps.push({id,action,rect,pass,timing,elapsedMs:Date.now()-start,after:s});
  if(!pass)throw Error(id+' 未达到预期状态。');if(!profileHub)await note(await read({inventory:true}));
 }
 await wc.executeJavaScript('('+instrument+')(true)');
 try{
  if(!first.titleRight)throw Error('位置标题不在设置右侧。');
  if(profileHub){
   if(first.drawer)throw Error('请先收起侧栏再单独测量中枢。');
   const validateUsage=u=>u.mode==='unconfigured'||u.mode==='icon'&&u.compact||u.mode==='text'&&u.fits&&(!['input','output'].includes(u.metric)||u.unitM||u.unknown);
   const homeUsage=(await read({usage:true})).usage;
   report.steps.push({id:'home.usage',action:'observe',pass:validateUsage(homeUsage),usage:homeUsage});
   if(!validateUsage(homeUsage))throw Error('首页顶栏用量缺失、被裁切或单位异常。');
   for(let i=0;i<2;i++){
    await click('dock-hub',s=>s.hub&&s.nodes>0&&s.edges>0);
    const initialUsage=(await read({usage:true})).usage.mode;
    await read({measure:'begin'});await delay(650);guard();const end=await read({measure:'end',usage:true});
    const pass=end.hub&&validateUsage(end.usage);
    report.steps.push({id:'hub.settle',action:'observe',pass,initialUsage,usage:end.usage,timing:end.timing});if(!pass)throw Error('中枢未保持打开，或稳定后的顶栏用量缺失、被裁切或单位异常。');
    if(i===0){
     const {map}=await read({map:true});
     if(!map)throw Error('找不到中枢画布。');
     const {x,y}=map;
     await read({measure:'begin',trackZoom:map});
     // Electron uses positive deltaY for wheel-up. The DOM sees wheel-down first here.
     for(let j=0;j<12;j++){
      guard();wc.sendInputEvent({type:'mouseWheel',x,y,deltaY:j<6?-45:45,canScroll:true});
      await delay(24);
     }
     await delay(400);guard();
     const zoomed=await read({measure:'end',map:true});
     const range=zoomed.timing?.zoom,wheel=zoomed.wheel;
     const changed=!!zoomed.map&&wheel?.firstDelta>0&&wheel.negative>0&&range?.min<1/1.18&&Math.abs(range.last-1)<.04&&range.maxAnchorError<2;
     report.steps.push({id:'hub.zoom',action:'wheel',pass:changed,timing:zoomed.timing,wheel});
     await read({measure:'begin'});
     guard();wc.sendInputEvent({type:'mouseMove',x,y});
     wc.sendInputEvent({type:'mouseDown',x,y,button:'left',clickCount:1});
     try{
      for(let j=1;j<=14;j++){
       guard();wc.sendInputEvent({type:'mouseMove',x:x+j*6,y:y+j*2,modifiers:['leftButtonDown']});
       await delay(18);
      }
     }finally{
      if(!wc.isDestroyed())wc.sendInputEvent({type:'mouseUp',x:x+84,y:y+28,button:'left',clickCount:1});
     }
     await delay(220);guard();
     const moved=await read({measure:'end',map:true});
     const panned=!!moved.map&&moved.map.pan!==zoomed.map?.pan;
     report.steps.push({id:'hub.pan',action:'drag',pass:panned,timing:moved.timing});
     wc.sendInputEvent({type:'keyDown',keyCode:'0'});
     wc.sendInputEvent({type:'keyUp',keyCode:'0'});
     await delay(340);
     if(!changed)throw Error('中枢缩放幅度、回程或指针锚点异常。');
     if(!panned)throw Error('中枢未响应拖动。');
    }
    await click('dock-hub',v=>v.home&&!v.hub);await delay(400);
   }
  }else{
  const terminal=(await read({retirement:true})).legacyTerminal;
  const retired=!terminal.mounted.length&&terminal.receiptRead;
  report.steps.push({id:'home.legacy-terminal',action:'retired',pass:retired,mounted:terminal.mounted,receiptRead:terminal.receiptRead});
  if(!retired)throw Error(terminal.mounted.length?'首页旧终端仍挂载 · '+terminal.mounted.join(', '):'终端回执读取接口缺失。');
  // These sentinel inputs are rejected by Core before creating profiles, groups or member sessions.
  const routes=await wc.executeJavaScript(`(async()=>{
   const contact=await window.aieyra.conversation({action:'contact_create',ring:'__invalid__'});
   const group=await window.aieyra.conversation({action:'group_create',name:'',members:[]});
   return contact.ok===false&&contact.error.includes('光圈')&&group.ok===false&&group.error.includes('群名');
  })()`);
  report.steps.push({id:'drawer.create-routes',action:'core-validation',pass:routes});if(!routes)throw Error('首页的创建表单未到达 Core 的输入校验。');
  await note(await read({inventory:true}));
  if(!first.drawer)await click('dock-sessions',s=>s.drawer);
  await click('sd-tab-people',s=>s.tab==='people'&&s.team);
  if((await read({id:'drawer.person'})).target?.hit){
   await click('drawer.person',s=>s.folderMenu,'context');
   await click('contact.edit',s=>s.contactDialog&&!s.folderMenu);
   await click('contact.avatar-source',s=>s.photoMenu);
   await click('contact.cancel',s=>!s.modal&&!s.closedMenuVisible);
  }else (report.skipped??=[]).push({id:'contact.avatar-source',reason:'当前没有可直接命中的联系人。'});
  await click('drawer.list',s=>s.folderMenu,'context');await click('folder.new',s=>s.folderDialog);await click('folder.cancel',s=>!s.folderDialog);
  await click('sd-tab-groups',s=>s.tab==='groups');await click('sd-new',s=>s.picker);await click('sd-new-group',s=>s.groupDialog);await click('group.cancel',s=>!s.groupDialog);
  await click('sd-tab-sessions',s=>s.tab==='sessions');
  await click('sd-new',s=>s.picker&&s.create);await click('sd-new',s=>!s.picker);
  await click('dock-hub',s=>s.hub&&s.nodes>0&&s.edges>0);
  await click('dock-hub',s=>s.home&&!s.hub);
  if((await read()).drawer)await click('dock-sessions',s=>!s.drawer);
  for(const [id,module]of [['dock-home','home'],['api-bubble','settings']])await click(id,s=>s.preview?.visible&&s.preview.module===module,'hover');
  await click('history.portrait',s=>s.history,'double-click');
  let glyphs,previous,steady=0,found=false;
  for(let i=0;i<25;i++){
   guard();const next=(await read({gesture:true})).drags;
   if(next.length){found=true;steady=previous&&JSON.stringify(previous)===JSON.stringify(next)?steady+1:0;if(steady>=2){glyphs=next;break;}}else steady=0;
   previous=next;await delay(60);
  }
  if(found&&!glyphs)throw Error('历史文字在限定时间内没有稳定。');
  if(glyphs){
   let selected=false,editable=false,attempts=0;
   for(const {x,end,y} of glyphs){
    guard();attempts++;
    wc.sendInputEvent({type:'mouseMove',x,y});wc.sendInputEvent({type:'mouseDown',x,y,button:'left',clickCount:1});
    try{for(let i=1;i<=4;i++){guard();wc.sendInputEvent({type:'mouseMove',x:Math.round(x+(end-x)*i/4),y,modifiers:['leftButtonDown']});await delay(20);}}
    finally{if(!wc.isDestroyed())wc.sendInputEvent({type:'mouseUp',x:end,y,button:'left',clickCount:1});}
    for(let i=0;i<12;i++){
     await delay(40);guard();const sample=await read();
     if(sample.selectionMenu){selected=true;editable=sample.selectionEdit;break;}
    }
    if(editable)break;
    await read({clearSelection:true});
   }
   report.steps.push({id:'history.selection',action:'drag-select',pass:selected,attempts,editable});
   if(!selected)throw Error('拖选可见正文后没有出现操作菜单。');
   if(editable){
    await click('history.selection.edit',s=>s.selectionEditor);await click('history.selection.cancel',s=>!s.selectionEditor);
   }else (report.skipped??=[]).push({id:'history.selection.edit',reason:'可见选区可复制，本次样本未出现可映射到原文的修改操作'});
  }else{(report.skipped??=[]).push({id:'history.selection',reason:'当前可视区没有可修订的文字样本'});}
  await click('history.pager',s=>s.pagerOpen);await click('history.pager',s=>!s.pagerOpen);
  await click('history.search',s=>s.searchOpen);
  if((await read({authorSearch:true})).authorSample){
   let found=false;for(let i=0;i<40&&!found;i++){guard();found=(await read()).authorHit;if(!found)await delay(50);}
   report.steps.push({id:'history.search',action:'field-input',pass:found});if(!found)throw Error('作者搜索未返回标出姓名的消息。');
   await click('history.result',s=>s.located);
  }else{(report.skipped??=[]).push({id:'history.result',reason:'当前没有可搜索的作者样本或搜索框未获焦点'});await click('history.search',s=>!s.searchOpen);}
  await click('page-back',s=>s.home&&!s.history);
  }
  report.status='pass';
 }catch(error){report.status='fail';report.reason=error.message;}
 finally{
  try{
   guard();let s=await read();if(s.contactDialog)await click('contact.cancel',r=>!r.contactDialog);if(s.selectionEditor)await click('history.selection.cancel',r=>!r.selectionEditor);if(s.folderDialog)await click('folder.cancel',r=>!r.folderDialog);if(s.groupDialog)await click('group.cancel',r=>!r.groupDialog);if(s.history)await click('page-back',r=>r.home&&!r.history);s=await read();if(s.hub)await click('dock-hub',r=>r.home&&!r.hub);
   s=await read();if(s.picker)await click('sd-new',r=>!r.picker);
   s=await read();if(s.drawer&&first.tab&&s.tab!==first.tab)await click('sd-tab-'+first.tab,r=>r.tab===first.tab);
   s=await read();if(s.drawer!==first.drawer)await click('dock-sessions',r=>r.drawer===first.drawer);
   s=await read();report.restored=s.home===first.home&&s.drawer===first.drawer&&s.tab===first.tab&&s.picker===first.picker&&!s.modal&&!s.folderMenu;
  }catch(e){report.restoreError=e.message;}
  if(!report.restored)report.status='fail';
  if(!wc.isDestroyed())report.performance=await wc.executeJavaScript('('+instrument+')(false)');
 }
 report.observed=[...receipts];return report;
}
// Same short-lived probe as the desktop walk. Only the two fixed phases
// are callable by the isolated program driver. Don't accept renderer code.
async function frameSample(wc,start){
 const value=await wc.executeJavaScript('('+instrument+')('+(start?'true':'false')+')');
 if(!value)return null;
 const {frameCount,maxFrameMs,over32ms,sampleMs,longTasks,longFrames=[],hubPaints=[]}=value;
 const paints=hubPaints.slice(0,8).map(({readMs,drawMs,rebuilt,layoutMs,elementsMs,mountMs})=>
  ({readMs,drawMs,rebuilt,layoutMs,elementsMs,mountMs}));
 return {frameCount,maxFrameMs,over32ms,sampleMs,longTasks,longFrames:longFrames.slice(0,8),hubPaints:paints};
}
module.exports={inspect,walk,controls,frameSample};
