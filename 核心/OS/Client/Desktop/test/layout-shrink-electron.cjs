'use strict';
// Isolated, hidden real-Chromium (Electron) regression verification:
// Verifies Chat & Settings first-frame, 320/390 narrow widths, 0.8x/1.0x/1.25x/1.50x zoom,
// 160x28 minimize/shrink & restore, real hit-testing, keyboard focus + selection, reading anchor,
// BEFORE vs AFTER contrast, and real ResizeObserver/out-of-window alert preservation without suppressing errors.
const {app,BrowserWindow,ipcMain,session}=require('electron');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict');
const {setTimeout:wait}=require('node:timers/promises');
const {EventEmitter}=require('node:events');

const desktopRoot=path.resolve(__dirname,'..');
const uiRoot=path.join(desktopRoot,'ui');
const {createExtensions}=require(path.join(desktopRoot,'host','extensions.cjs'));

const tmpProfile=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-layout-shrink-'));
app.setPath('userData',tmpProfile);
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.on('window-all-closed',()=>{});

async function raf2(wc){
 await wc.executeJavaScript('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
}

async function run(){
 session.defaultSession.webRequest.onBeforeRequest((d,done)=>done({
  cancel:/^https?:/.test(d.url)||/\/(entry|settings-window|conversation)\.mjs$/.test(d.url)
 }));
 const win=new BrowserWindow({
  show:false,width:1180,height:720,useContentSize:true,frame:false,
  webPreferences:{offscreen:true,backgroundThrottling:false,contextIsolation:false,nodeIntegration:false}
 });
 const wc=win.webContents;
 const consoleErrors=[];
 wc.on('console-message',e=>{
  if(e.level==='error'||/ResizeObserver/i.test(e.message)){
   consoleErrors.push({level:e.level,message:e.message,source:e.sourceId,line:e.lineNumber});
  }
 });
 const evalJs=(fn,...args)=>wc.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');

 // 1. Counterexample proof: real Chromium ResizeObserver loop MUST fire window error (no suppression).
 await win.loadFile(path.join(uiRoot,'index.html'));
 const detectorProof=await evalJs(async()=>{
  window.__roErrors=[];window.__allErrors=[];
  window.addEventListener('error',e=>{
   const msg=String(e?.message||'');
   const entry={message:msg,filename:String(e?.filename||''),lineno:Number(e?.lineno||0),colno:Number(e?.colno||0)};
   window.__allErrors.push(entry);
   if(/ResizeObserver/i.test(msg))window.__roErrors.push(entry);
  });
  // Intentional synchronous ResizeObserver feedback loop counterexample
  const probe=document.createElement('div');
  probe.style.cssText='position:fixed;left:0;top:0;width:100px;height:40px;pointer-events:none;opacity:0;';
  document.body.append(probe);
  let ticks=0;
  const ro=new ResizeObserver(()=>{if(++ticks<=5)probe.style.height=(40+ticks*10)+'px';});
  ro.observe(probe);
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,80))));
  ro.disconnect();probe.remove();
  const caught=window.__roErrors.length,sources=window.__roErrors.slice(0,5);
  window.__roErrors.length=0;window.__allErrors.length=0;
  return {ticks,caught,sources};
 });
 assert.ok(detectorProof.caught>=1,'counterexample synchronous ResizeObserver loop must surface real Chromium error');
 const detectorConsoleSources=consoleErrors.slice(0,5);
 const detectorConsoleCount=consoleErrors.length;
 assert.ok(detectorConsoleCount>=1,'Chromium console must record real ResizeObserver error without suppression');
 consoleErrors.length=0;

 // 2. Chat + Topbar + Settings-Page Full-Stack Real Chromium Probe
 await evalJs(async()=>{
  const doc=document,$=id=>doc.getElementById(id);
  const {setupChatLayer}=await import('./layered-chat.mjs');
  const {bindChatSurface,bindChatBottomRoom}=await import('./chat-layout.mjs');
  const {setupChatColumn}=await import('./chat-column.mjs');
  const {createChatLayoutMotion}=await import('./chat-reading.mjs');
  const {setupScrollEdges}=await import('./scroll-edges.mjs');
  const {setupTooltips,showModelTooltip}=await import('./tooltip.mjs');
  const {setupStatusIndicators}=await import('./session-status.mjs');
  const {setupDesktopShell}=await import('./desktop-shell.mjs');
  const {mountComposer}=await import('./composer-surface.mjs');
  const {setupSettingsPage}=await import('./settings-page.mjs');
  const {createSessionReturn}=await import('../../../../../中枢/UI/session-return.mjs');

  doc.body.hidden=false;doc.body.dataset.visible='true';
  Object.assign(doc.body.dataset,{view:'home',form:'chat',eyraPlacement:'chat',desktopPage:'home'});
  $('status-anchor').dataset.ready='true';
  $('os-home').hidden=false;$('screen').hidden=false;$('bottom-bar').hidden=false;
  $('answer-stage').hidden=true;
  mountComposer();
  const conv=$('conversation'),content=$('conversation-content');
  conv.classList.add('has-conversation','soft-scroll');
  $('emergence').hidden=true;

  const sessionReturn=createSessionReturn(doc,$('bottom-bar'));
  const tooltips=setupTooltips(doc);
  window.__navCurrent='';
  const nav={
   get current(){return window.__navCurrent;},
   get dockView(){return window.__navCurrent||'home';},
   request(){},
   open(id){window.__navCurrent=id;doc.dispatchEvent(new CustomEvent('workspace-view-change',{detail:{id}}));},
   resume(){window.__navCurrent='';doc.dispatchEvent(new CustomEvent('workspace-view-change',{detail:{id:''}}));},
   home(){window.__navCurrent='';doc.dispatchEvent(new CustomEvent('workspace-view-change',{detail:{id:''}}));},
   is(id){return window.__navCurrent===id;}
  };
  const stopEdges=setupScrollEdges(doc);
  const surface=bindChatSurface(conv,()=>({chatLayout:{maxWidth:680,position:50}}));
  bindChatBottomRoom(doc);
  const layer=setupChatLayer({content:conv,nodes:[conv,$('bottom-bar')],container:$('screen'),collapsible:true,initialOpen:true});
  const col=setupChatColumn(content,{getProfile:()=>({})});
  const motion=createChatLayoutMotion(conv,{following:()=>false});
  const status=setupStatusIndicators();
  status.update({scope:'probe',title:'主对话',model:'ProbeModel',usage:{input_tokens:1200,output_tokens:300},context:{}});
  const shell=setupDesktopShell(nav,{
   openHome(){},openEyra(){},toggleChat(){},openSettings(){},onError(){},
   foldInput(){sessionReturn.hold('settings-view','settings','设置',$('bottom-bar'));},
   restoreInput(){const page=sessionReturn.release();sessionReturn.focus(page);},
   canFold(){return true;}
  },doc);
  window.__showModelTip=()=>showModelTooltip($('model-display'),{id:'probe-model',name:'ProbeModel',provider:'local'});

  const rows=[];
  for(let i=0;i<36;i++){
   rows.push({id:'u-'+i,from:'user',text:'用户测试消息 #'+i+'：在窄窗 320/390 与缩放条件下保持阅读位置与输入焦点。'});
   rows.push({id:'e-'+i,from:'eyra',identity:{name:'Eyra',role:'matrix',ring:'pulse',avatar:''},text:'Eyra 回复 #'+i+'：确认布局不抖动、不产生 ResizeObserver 循环且命中准确。'});
  }
  col.paint(rows,{motion:false});
  await doc.fonts.ready;
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));

  const anchor=content.querySelector('[data-id="e-18"]');
  conv.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,bubbles:true}));
  conv.scrollTop=Math.max(0,anchor.offsetTop-conv.clientHeight/3);
  conv.dispatchEvent(new Event('scroll'));
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));

  const msg=$('message');
  msg.value='待发送草稿保留验证';
  $('composer').classList.add('has-text');
  msg.dispatchEvent(new Event('input',{bubbles:true}));
  msg.focus();msg.setSelectionRange(2,6);
  msg.dispatchEvent(new FocusEvent('focusin',{bubbles:true}));

  window.__settingsCalls=[];window.__settingsErrors=[];
  const fakeApi={
   extensionOpen:async()=>({ok:true,placement:'attached',visible:false}),
   extensionSurface:async p=>{
    window.__settingsCalls.push({...p,vw:innerWidth,vh:innerHeight});
    if(p.visible||p.prepare){
     const b=p.bounds;
     if(!b||b.width<=0||b.height<=0)throw Error('设置显示区域无效');
     const x=Math.max(0,Math.ceil(b.x)),y=Math.max(0,Math.ceil(b.y));
     const right=Math.min(innerWidth,Math.floor(b.x+b.width)),bottom=Math.min(innerHeight,Math.floor(b.y+b.height));
     if(right<=x||bottom<=y)throw Error('设置显示区域超出主窗口');
    }
    return {ok:true,prepared:true};
   }
  };
  const settingsPage=setupSettingsPage(fakeApi,nav,{doc,onError:e=>window.__settingsErrors.push(e)});
  window.__settingsPage=settingsPage;window.__nav=nav;window.__shell=shell;
  window.__probeCleanup=()=>{settingsPage.close();shell.close?.();status.close();motion.close();col.close();layer.close();surface.close();stopEdges();tooltips?.close?.();sessionReturn.dispose();};
 });

 async function sampleChat(label,w,h,zoom=1){
  win.setContentSize(w,h);wc.setZoomFactor(zoom);
  await wait(80);await raf2(wc);await wait(60);
  return evalJs(label=>{
   const $=id=>document.getElementById(id);
   const conv=$('conversation'),msg=$('message'),send=$('send'),home=$('dock-home');
   const hitCheck=el=>{
    const r=el.getBoundingClientRect();
    const cx=Math.min(innerWidth-1,Math.max(1,r.left+r.width/2));
    const cy=Math.min(innerHeight-1,Math.max(1,r.top+r.height/2));
    const topEl=document.elementFromPoint(cx,cy);
    return {w:Math.round(r.width),h:Math.round(r.height),hit:!!(topEl&&(el===topEl||el.contains(topEl)))};
   };
   const anchor=$('conversation-content').querySelector('[data-id="e-18"]');
   const anchorTop=Math.round(anchor.getBoundingClientRect().top-conv.getBoundingClientRect().top);
   const active=document.activeElement;
   return {
    label,innerWidth,innerHeight,scrollTop:Math.round(conv.scrollTop),anchorTop,
    activeId:active?.id||active?.tagName,
    sel:active?.id==='message'?[active.selectionStart,active.selectionEnd]:null,
    draftValue:msg.value,
    hits:{message:hitCheck(msg),send:hitCheck(send),dockHome:hitCheck(home)},
    roErrors:window.__roErrors.length,allErrors:[...window.__allErrors]
   };
  },label);
 }

 const chatFirst=await sampleChat('first-frame-1180x720',1180,720,1.0);
 const chat390=await sampleChat('narrow-390x640',390,640,1.0);
 const chat320=await sampleChat('narrow-320x560',320,560,1.0);
 const chatZoom125=await sampleChat('zoom-1.25-390x640',390,640,1.25);
 const chatZoom150=await sampleChat('zoom-1.50-390x640',390,640,1.5);
 const chatZoom080=await sampleChat('zoom-0.80-1180x720',1180,720,0.8);

 // Verify narrow 320px topbar reveals active Settings tab inside dock clip box & hits accurately,
 // and 403d tooltip.mjs dismisses cleanly on narrow resize/view-switch without blocking hits or leaking focus.
 win.setContentSize(320,560);wc.setZoomFactor(1.0);
 await wait(60);
 const narrowSettingsTabReveal=await evalJs(async()=>{
  window.__showModelTip?.();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const tipCountBeforeSwitch=document.querySelectorAll('.ui-tip').length;
  window.__nav.open('settings-view');window.__shell.paint?.();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,60))));
  const dock=document.getElementById('desktop-dock'),btn=document.getElementById('api-bubble');
  const r=btn.getBoundingClientRect(),d=dock.getBoundingClientRect();
  const topEl=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  const conv=document.getElementById('conversation');
  const res={
   dockScrollLeft:Math.round(dock.scrollLeft),
   insideDock:r.left>=d.left-1&&r.right<=d.right+1,
   hit:!!(topEl&&(btn===topEl||btn.contains(topEl))),
   tipShownBeforeSwitch:tipCountBeforeSwitch>=1,
   scrollEdgesActive:!!conv.dataset.scrollEdges
  };
  window.__nav.home();window.__shell.paint?.();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  res.focusRestoredToMessage=document.activeElement?.id==='message';
  return res;
 });
 assert.equal(narrowSettingsTabReveal.insideDock,true,'Settings tab must scroll into narrow 320px dock viewport');
 assert.equal(narrowSettingsTabReveal.hit,true,'Settings tab must hit cleanly after narrow reveal');
 assert.equal(narrowSettingsTabReveal.scrollEdgesActive,true,'scroll-edges.mjs must compute fade signature without RO loop');
 assert.equal(narrowSettingsTabReveal.focusRestoredToMessage,true,'sessionReturn must restore composer focus when returning home');

 // BEFORE vs AFTER shrink/minimize 160x28 bounds check
 win.setContentSize(160,28);wc.setZoomFactor(1.0);
 await wait(80);await raf2(wc);
 const shrinkComparison=await evalJs(async()=>{
  const y=parseFloat(getComputedStyle(document.body).getPropertyValue('--titlebar-height'))||56;
  const left=parseFloat(document.body.style.getPropertyValue('--workspace-inset'))||0;
  const beforeBounds={x:left,y,width:Math.max(1,innerWidth-left),height:Math.max(1,innerHeight-y)};
  const bx=Math.max(0,Math.ceil(beforeBounds.x)),by=Math.max(0,Math.ceil(beforeBounds.y));
  const br=Math.min(innerWidth,Math.floor(beforeBounds.x+beforeBounds.width));
  const bb=Math.min(innerHeight,Math.floor(beforeBounds.y+beforeBounds.height));
  window.__settingsCalls.length=0;window.__settingsErrors.length=0;
  let afterThrew=null;
  try{await window.__settingsPage.open();}catch(e){afterThrew=e.message;}
  return {vw:innerWidth,vh:innerHeight,titlebarY:y,beforeBounds,beforeWouldThrow:(br<=bx||bb<=by),afterThrew,afterCalls:window.__settingsCalls,afterErrors:window.__settingsErrors};
 });
 assert.equal(shrinkComparison.beforeWouldThrow,true,'pre-fix Math.max(1) formula reproduces out-of-window error at 160x28');
 assert.equal(shrinkComparison.afterThrew,null,'post-fix setupSettingsPage must not throw on 160x28 shrink');
 assert.deepEqual(shrinkComparison.afterErrors,[]);

 const chatRestore1024=await sampleChat('restore-1024x680',1024,680,1.0);
 const chatRestore390=await sampleChat('restore-390x640',390,640,1.0);
 for(const s of [chatFirst,chat390,chat320,chatZoom125,chatZoom150,chatZoom080,chatRestore1024,chatRestore390]){
  assert.equal(s.roErrors,0,`zero ResizeObserver errors in ${s.label}`);
  assert.deepEqual(s.allErrors,[],`zero uncaught errors in ${s.label}`);
  assert.equal(s.draftValue,'待发送草稿保留验证',`draft preserved in ${s.label}`);
  assert.equal(s.hits.message.hit,true,`composer hit in ${s.label}`);
  assert.equal(s.hits.send.hit,true,`send button hit in ${s.label}`);
  assert.equal(s.hits.dockHome.hit,true,`home dock hit in ${s.label}`);
  assert.equal(s.activeId,'message',`composer focus preserved/restored in ${s.label}`);
 }
 assert.equal(chatRestore1024.scrollTop,chatFirst.scrollTop,'reading scrollTop restored identically after minimize');
 assert.equal(chatRestore1024.anchorTop,chatFirst.anchorTop,'reading anchor pixel offset restored identically after minimize');
 assert.equal(chatRestore390.scrollTop,chat390.scrollTop,'narrow 390px reading scrollTop matches identically after minimize');

 // Restore settings open cleanly at 390x640
 const restoreSettings=await evalJs(async()=>{
  window.__settingsCalls.length=0;window.__settingsErrors.length=0;
  await window.__settingsPage.open();
  return {nav:window.__navCurrent,calls:window.__settingsCalls,errors:window.__settingsErrors};
 });
 assert.equal(restoreSettings.nav,'settings-view');
 assert.deepEqual(restoreSettings.errors,[]);
 assert.equal(restoreSettings.calls.filter(c=>c.prepare).length,1);
 assert.equal(restoreSettings.calls.filter(c=>c.visible).length,1);

 // Counterexample: extensions.cjs alert MUST remain preserved on genuine out-of-window bounds
 // AND on fractional-zoom slivers (<4px) that bypass naive >=vh checks.
 const state={minimized:false,width:1024,height:680,zoom:1.0};
 const mainStub=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,isMinimized:()=>state.minimized,isVisible:()=>true,
  getContentSize:()=>[state.width,state.height],getBounds:()=>({x:0,y:0,width:state.width,height:state.height}),
  contentView:{addChildView(){},removeChildView(){}},webContents:{getZoomFactor:()=>state.zoom,send(){}}
 });
 const scr=Object.assign(new EventEmitter(),{getDisplayMatching:()=>({workArea:mainStub.getBounds()})});
 const ipcStub=new EventEmitter();ipcStub.handle=ipcStub.on;ipcStub.removeHandler=ipcStub.removeAllListeners;
 class FakeWCV{constructor(){this.webContents=Object.assign(new EventEmitter(),{isDestroyed:()=>false,send(){},close(){},setWindowOpenHandler(){}});}setBackgroundColor(){}setVisible(){}setBounds(){}}
 const ext=createExtensions({electron:{screen:scr,ipcMain:ipcStub,WebContentsView:FakeWCV},owner:()=>mainStub,hub:{close(){}}});
 ext.nativePage({key:'link',title:'Link',url:'about:blank'});
 ext.context({page:'link'});
 assert.throws(()=>ext.present({key:'link',visible:true,bounds:{x:0,y:900,width:500,height:300}},a=>a()),/超出主窗口/);
 Object.assign(state,{width:390,height:49,zoom:0.8});
 assert.throws(()=>ext.present({key:'link',visible:true,bounds:{x:0,y:60.25,width:320,height:2.1}},a=>a()),/超出主窗口/);
 ext.close();

 await evalJs(()=>window.__probeCleanup?.());

 // 3. Settings Extension Full-Stack Probe (first frame, 390, 320, zoom 1.25/1.50, minimize+blur, restore)
 win.setContentSize(1024,680);wc.setZoomFactor(1.0);
 await win.loadFile(path.join(uiRoot,'index.html'));
 await evalJs(async()=>{
  window.__roErrors=[];window.__allErrors=[];
  window.addEventListener('error',e=>{
   const msg=String(e?.message||'');
   const entry={message:msg,filename:String(e?.filename||''),lineno:Number(e?.lineno||0),colno:Number(e?.colno||0)};
   window.__allErrors.push(entry);
   if(/ResizeObserver/i.test(msg))window.__roErrors.push(entry);
  });
  const doc=document,$=id=>doc.getElementById(id);
  const {setupSettingsWindow}=await import('./settings.mjs');
  const {bindSettingsScroll}=await import('../../../Program/settings/settings-canvas.mjs');
  const {setupScrollEdges}=await import('./scroll-edges.mjs');
  doc.body.classList.add('settings-extension');
  doc.body.dataset.view='onboarding';doc.body.dataset.desktopPage='settings';
  const pane=$('onboarding'),surface=$('view-surface');
  $('view-content').append(pane);pane.classList.add('workspace-view');pane.hidden=false;
  for(const node of [...doc.body.children])if(![surface,$('status-anchor')].includes(node)&&node.tagName!=='SCRIPT'){node.hidden=true;node.inert=true;}
  for(const id of ['desktop-dock','session-indicators','usage-anchor','system-slot','view-heading']){$(id).hidden=true;$(id).inert=true;}
  $('settings-extension-actions').hidden=false;surface.hidden=false;
  $('close-window').before($('close-onboarding'));$('close-window').hidden=true;
  pane.show();
  const bodyCol=$('settings-body');
  const sec=doc.createElement('section');sec.className='settings-area';
  for(let i=0;i<24;i++){
   const row=doc.createElement('div');row.style.cssText='padding:12px 0;';
   const inp=doc.createElement('input');inp.id='probe-field-'+i;inp.type='text';inp.value='设置项 '+i;
   row.append(inp);sec.append(row);
  }
  bodyCol.prepend(sec);
  let stateCb=()=>{},visCb=()=>{};
  const extStub={
   describe:async()=>({ok:true,placement:'attached',visible:true,overlayClearance:{bottom:92,left:0,right:260}}),
   onState(fn){stateCb=fn;return()=>{};},
   onVisibility(fn){visCb=fn;return()=>{};},
   hide:async()=>({ok:true}),dock:async()=>({ok:true}),detach:async()=>({ok:true}),focusMain:async()=>({ok:true})
  };
  const stopEdges=setupScrollEdges(doc);
  const winCtrl=setupSettingsWindow({},extStub,{doc});
  await winCtrl.initialize();
  const unbindScroll=bindSettingsScroll(doc);
  $('status-anchor').dataset.ready='true';
  await doc.fonts.ready;
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  bodyCol.scrollTop=180;
  const f6=$('probe-field-6');
  f6.focus();f6.setSelectionRange(1,3);
  window.__settingsStateCb=stateCb;window.__settingsVisCb=visCb;
  window.__settingsCleanup=()=>{unbindScroll();winCtrl.close();stopEdges();};
 });

 async function sampleSettings(label,w,h,zoom=1,overlayBottom=92,vis=null,blurDuringHide=false){
  win.setContentSize(w,h);wc.setZoomFactor(zoom);
  await evalJs((bottom,vis,blurDuringHide)=>{
   window.__settingsStateCb({placement:'attached',visible:vis!==false,overlayClearance:{bottom,left:0,right:Math.min(260,innerWidth)}});
   if(vis!==null)window.__settingsVisCb({visible:vis});
   if(blurDuringHide)document.activeElement?.blur?.();
  },overlayBottom,vis,blurDuringHide);
  await wait(80);await raf2(wc);await wait(60);
  return evalJs(label=>{
   const $=id=>document.getElementById(id);
   const bodyCol=$('settings-body'),tab=document.querySelector('#onboarding .settings-tabs button:not([hidden])');
   const hitCheck=el=>{
    const r=el.getBoundingClientRect();
    const cx=Math.min(innerWidth-1,Math.max(1,r.left+r.width/2));
    const cy=Math.min(innerHeight-1,Math.max(1,r.top+r.height/2));
    const topEl=document.elementFromPoint(cx,cy);
    return {w:Math.round(r.width),h:Math.round(r.height),hit:!!(topEl&&(el===topEl||el.contains(topEl)))};
   };
   const active=document.activeElement;
   return {
    label,innerWidth,innerHeight,scrollTop:Math.round(bodyCol.scrollTop),
    activeId:active?.id||active?.tagName,
    sel:active?.id==='probe-field-6'?[active.selectionStart,active.selectionEnd]:null,
    hits:{tab:hitCheck(tab),field6:hitCheck($('probe-field-6'))},
    roErrors:window.__roErrors.length,allErrors:[...window.__allErrors]
   };
  },label);
 }

 const setFirst=await sampleSettings('settings-first-1024x680',1024,680,1.0,92,true);
 const set390=await sampleSettings('settings-narrow-390x640',390,640,1.0,120,true);
 const set320=await sampleSettings('settings-narrow-320x560',320,560,1.0,64,true);
 const setZoom125=await sampleSettings('settings-zoom-1.25-390x640',390,640,1.25,92,true);
 const setZoom150=await sampleSettings('settings-zoom-1.50-390x640',390,640,1.5,92,true);
 const setMin=await sampleSettings('settings-minimize-160x28',160,28,1.0,0,false,true);
 const setRestore1024=await sampleSettings('settings-restore-1024x680',1024,680,1.0,92,true);
 const setRestore390=await sampleSettings('settings-restore-390x640',390,640,1.0,92,true);

 assert.equal(setMin.activeId,'BODY','hidden/minimized blur simulated before restore');
 for(const s of [setFirst,set390,set320,setZoom125,setZoom150,setRestore1024,setRestore390]){
  assert.equal(s.roErrors,0,`zero ResizeObserver errors in ${s.label}`);
  assert.deepEqual(s.allErrors,[],`zero uncaught errors in ${s.label}`);
  assert.equal(s.scrollTop,180,`settings reading scrollTop preserved in ${s.label}`);
  assert.equal(s.activeId,'probe-field-6',`settings focus preserved/restored in ${s.label}`);
  assert.deepEqual(s.sel,[1,3],`settings selection preserved/restored in ${s.label}`);
  assert.equal(s.hits.tab.hit,true,`settings tab hit in ${s.label}`);
  assert.equal(s.hits.field6.hit,true,`settings field hit in ${s.label}`);
 }
 assert.equal(setMin.roErrors,0,'zero ResizeObserver errors during 160x28 minimize');
 assert.deepEqual(consoleErrors,[],'zero real Chromium console errors across all 16 chat+settings transitions');

 await evalJs(()=>window.__settingsCleanup?.());

 // 4. Wave 3 & 4 Tool Presentations (view_image, web_search) + Link station-glance + Hub library-preview
 // Uses the exact height/width-changing CSS that reproduced real Chromium RO loops BEFORE Wave 3/4.
 const toolCheck=await evalJs(async()=>{
  window.__roErrors.length=0;window.__allErrors.length=0;
  const {setupImageView}=await import('../../../Tool/base/official/view_image/presentation/desktop.mjs');
  const {setupSearchView}=await import('../../../Tool/base/official/web_search/presentation/desktop.mjs');
  const {createBriefLines}=await import('../../../Program/official/link/product/office/web/station-glance.mjs');
  const {mountLibraryPreview}=await import('../../../../../中枢/AIDEBUG/library-preview.mjs');
  const {positionMenu}=await import('./interaction.mjs');
  const {createThemeViewport}=await import('./theme-library-viewer.mjs');
  const {setupImageViewer}=await import('./image-viewer.mjs');
  const {setupComposerMention}=await import('./composer-mention.mjs');
  const style=document.createElement('style');
  style.textContent='.tool-probe{width:320px;border:1px solid #333;}.image-view{height:200px;}.image-view.compact{height:120px;}.search-pane{height:180px;}.search-pane.compact{height:110px;}.seat-brief{width:120px;overflow:hidden;white-space:nowrap;display:inline-block;}.seat-brief[data-scroll]{padding-right:24px;width:96px;}.hv-window-plane{width:100%;height:220px;position:relative;}';
  document.head.append(style);
  const make=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt)e.textContent=txt;return e;};
  const b1=make('div','tool-probe'),b2=make('div','tool-probe'),briefBox=make('div','seat-brief'),libHost=make('div');
  libHost.style.cssText='width:360px;height:260px;position:relative;';
  document.body.append(b1,b2,briefBox,libHost);
  const imgCtrl=setupImageView({load:async()=>({ok:false}),scopeOf:()=>null,doc:document,make,activityOutcome:()=>''});
  const searchCtrl=setupSearchView({doc:document,make,reduced:()=>true,motionAllowed:()=>false,activityOutcome:()=>''});
  const briefCtrl=createBriefLines();
  const libWin=mountLibraryPreview(document,'box.os-window');
  const libDom=mountLibraryPreview(document,'box.spatial-domain');
  libHost.append(libWin.view,libDom.view);
  const p1={node:make('div'),state:make('span'),body:b1},p2={node:make('div'),state:make('span'),body:b2};
  imgCtrl.fill(p1,[{id:'i1',state:'running',revision:1,title:'img'}],{},{});
  searchCtrl.fill(p2,[{id:'s1',state:'running',revision:1,title:'q'}],'scope1');
  briefCtrl.set(briefBox,'一段超过一百二十像素宽度的工位简报文字用于验证data-scroll属性与宽度变化无RO循环');
  for(const w of [260,300,250,320,240]){b1.style.width=w+'px';libHost.style.width=(w+60)+'px';await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));}
  for(const h of [150,190,140,180,130]){b2.style.height=h+'px';await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));}
  for(const w of [140,100,130,90,120]){briefBox.style.width=w+'px';await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));}
  await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,80)));
  const imageCompact=p1.view.view.classList.contains('compact');
  const searchCompact=p2.searchList.classList.contains('compact');
  const briefScroll=briefBox.hasAttribute('data-scroll');
  // Wave 5 real-Chromium check: theme-library-viewer preserves pan across 0x0 collapse + 0 RO errors,
  // and positionMenu clamps cleanly at narrow zoom.
  const tvHost=make('div');tvHost.style.cssText='position:fixed;left:0;top:0;width:320px;height:220px;overflow:hidden;';
  document.body.append(tvHost);
  const tv=createThemeViewport(tvHost);
  const tvNode=make('div');tvNode.style.cssText='width:400px;height:300px;';
  tv.replace(tvNode);tv.zoomIn();
  tvHost.dispatchEvent(new PointerEvent('pointerdown',{button:0,pointerId:1,clientX:160,clientY:110,bubbles:true}));
  tvHost.dispatchEvent(new PointerEvent('pointermove',{pointerId:1,clientX:210,clientY:140,bubbles:true}));
  tvHost.dispatchEvent(new PointerEvent('pointerup',{pointerId:1,bubbles:true}));
  const tvBefore=tvHost.firstElementChild.style.transform;
  tvHost.style.display='none';await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,40)));
  tvHost.style.display='block';await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,40)));
  const tvAfter=tvHost.firstElementChild.style.transform;
  tv.destroy();tvHost.remove();
  const popAnchor=make('button');popAnchor.style.cssText='position:fixed;right:4px;bottom:4px;width:40px;height:20px;';
  const popMenu=make('div');popMenu.style.cssText='width:240px;height:180px;';
  document.body.append(popAnchor,popMenu);
  positionMenu(popMenu,popAnchor,{align:'end'});
  const popRect={left:parseFloat(popMenu.style.left),top:parseFloat(popMenu.style.top),maxW:parseFloat(popMenu.style.maxWidth),maxH:parseFloat(popMenu.style.maxHeight),vw:innerWidth,vh:innerHeight};
  popAnchor.remove();popMenu.remove();
  // Wave 6 real-Chromium check: image-viewer wraps cleanly at narrow width & clamps 1:1 original zoom <= 1200%
  const tinyPng='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const iv=setupImageViewer({call:async()=>({data:tinyPng,width:4000,height:3000}),attachItems:()=>{},editImage:()=>{},reveal:()=>{},onError:()=>{}});
  await iv.show([{id:'1',name:'测试大图.png',image:{data:tinyPng,width:4000,height:3000}}],0);
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const ivFoot=iv.viewer.querySelector('.image-viewer-foot'),origBtn=document.getElementById('image-original');
  const ivFootOverflow=ivFoot.scrollWidth>ivFoot.clientWidth+1;
  const oRect=origBtn.getBoundingClientRect(),oTop=document.elementFromPoint(Math.min(innerWidth-1,Math.max(1,oRect.left+oRect.width/2)),Math.min(innerHeight-1,Math.max(1,oRect.top+oRect.height/2)));
  const origHit=!!(oTop&&(origBtn===oTop||origBtn.contains(oTop)));
  origBtn.click();
  const origZoomLabel=document.getElementById('image-zoom').textContent;
  iv.close();iv.viewer.remove();
  // Wave 7 real-Chromium check: composer-mention clamps cleanly inside narrow 390px viewport and cleans up on close
  const mWrap=make('div');mWrap.id='composer';mWrap.style.cssText='position:fixed;left:8px;right:8px;bottom:8px;height:40px;';
  const mInput=document.createElement('textarea');mInput.value='@';mWrap.append(mInput);document.body.append(mWrap);
  const mentionCtrl=setupComposerMention(mInput,{attachments:{values:()=>[{kind:'file',name:'超长附件名称-用于测试窄窗夹紧不越界.txt',sha256:'a1'}]},doc:document});
  mInput.focus();mInput.setSelectionRange(1,1);mInput.dispatchEvent(new Event('input',{bubbles:true}));
  const cmPop=document.querySelector('.cm-pop');
  const cmRect=cmPop?cmPop.getBoundingClientRect():null;
  const mentionInBounds=!!(cmRect&&cmRect.left>=0&&cmRect.right<=innerWidth+1&&cmRect.top>=0);
  mentionCtrl.close();mWrap.remove();
  imgCtrl.close(p1);searchCtrl.close(p2);briefCtrl.disconnect();libWin.cleanup();libDom.cleanup();
  b1.remove();b2.remove();briefBox.remove();libHost.remove();style.remove();
  return {imageCompact,searchCompact,briefScroll,tvBefore,tvAfter,popRect,imageViewer:{ivFootOverflow,origHit,origZoomLabel},mentionInBounds,roErrors:window.__roErrors.length,allErrors:[...window.__allErrors]};
 });
 assert.equal(toolCheck.imageCompact,true,'view_image applies compact state at narrow 240px width');
 assert.equal(toolCheck.searchCompact,true,'web_search applies compact state at compact 130px height');
 assert.equal(toolCheck.briefScroll,true,'station-glance applies data-scroll cleanly without RO loop');
 assert.equal(toolCheck.tvAfter,toolCheck.tvBefore,'theme-library-viewer preserves pan transform across display:none 0x0 hide/restore');
 assert.ok(toolCheck.popRect.left>=0&&toolCheck.popRect.top>=0&&toolCheck.popRect.top+Math.min(180,toolCheck.popRect.maxH)<=toolCheck.popRect.vh,'positionMenu keeps popup inside viewport');
 assert.equal(toolCheck.imageViewer.ivFootOverflow,false,'image-viewer footer wraps without horizontal clipping');
 assert.equal(toolCheck.imageViewer.origHit,true,'image-viewer original button remains hittable on narrow viewport');
 assert.equal(toolCheck.imageViewer.origZoomLabel,'1200%','image-viewer original zoom clamps at 1200% cap');
 assert.equal(toolCheck.mentionInBounds,true,'composer-mention popup stays inside narrow viewport');
 assert.equal(toolCheck.roErrors,0,'zero ResizeObserver errors across view_image, web_search, station-glance and library-preview after rAF fix');
 assert.deepEqual(toolCheck.allErrors,[]);
 assert.deepEqual(consoleErrors,[],'zero console errors across chat, settings, tool presentations, station-glance and library-preview');
 win.destroy();

 // 5. Wave 3 Browser Shell real-Chromium narrow/zoom/shrink probe (8 tabs)
 const bWin=new BrowserWindow({
  show:false,width:1070,height:610,useContentSize:true,
  webPreferences:{offscreen:true,preload:path.join(desktopRoot,'src','browser-shell-preload.cjs'),sandbox:true,contextIsolation:true,backgroundThrottling:false}
 });
 const bWc=bWin.webContents,browserConsoleErrors=[];
 bWc.on('console-message',e=>{if(e.level==='error'||/ResizeObserver/i.test(e.message))browserConsoleErrors.push({level:e.level,message:e.message,source:e.sourceId,line:e.lineNumber});});
 ipcMain.on('agent-browser:layout',()=>{});
 ipcMain.handle('ui:tip',()=>null);
 await bWin.loadFile(path.join(desktopRoot,'..','..','Program','official','browser','ui','browser-shell.html'),{query:{embedded:'1'}});
 const bTabs=Array.from({length:8},(_,i)=>({active:i===5,tab_id:'t'+i,group_id:'g',title:'标签页 '+i,url:'https://fixture.invalid/'+i}));
 bWc.send('agent-browser:state',{language:'zh-CN',url:'https://fixture.invalid/5',control:'user',mergedTitlebar:false,visible:true,embedded:true,tabs:bTabs,downloads:[],bookmarks:[],preferences:{},profiles:[]});
 await wait(120);
 const browserResults=[];
 for(const [label,w,h,z] of [['1070x610',1070,610,1],['390x640',390,640,1],['320x560',320,560,1],['390z125',390,640,1.25],['320z150',320,560,1.5],['160x28',160,28,1],['restore1070',1070,610,1]]){
  bWin.setContentSize(w,h);bWc.setZoomFactor(z);
  await wait(90);await raf2(bWc);
  const s=await bWc.executeJavaScript(`(()=>{
   const bar=document.getElementById('browser-tabs-bar'),stack=document.getElementById('tab-stack'),newTab=document.getElementById('new-tab'),active=document.querySelector('[aria-selected=true]');
   const hit=el=>{if(!el||el.hidden)return null;const r=el.getBoundingClientRect();const t=document.elementFromPoint(Math.min(innerWidth-1,Math.max(1,r.left+r.width/2)),Math.min(innerHeight-1,Math.max(1,r.top+r.height/2)));return {w:Math.round(r.width),h:Math.round(r.height),hit:!!(t&&(el===t||el.contains(t)))};};
   return {overflowX:bar.scrollWidth>bar.clientWidth+1,stackHidden:stack.hidden,hits:{stack:hit(stack),newTab:hit(newTab),active:hit(active)}};
  })()`);
  browserResults.push({label,...s});
  if(label!=='160x28'){
   assert.equal(s.overflowX,false,`browser tab bar must not overflow horizontally in ${label}`);
   assert.equal(s.hits.stack?.hit,true,`tab stack button hit in ${label}`);
   assert.equal(s.hits.newTab?.hit,true,`new tab button hit in ${label}`);
   assert.equal(s.hits.active?.hit,true,`active tab hit in ${label}`);
  }
 }
 assert.deepEqual(browserConsoleErrors,[],'zero console/RO errors across 7 browser-shell narrow/zoom/shrink transitions');
 bWin.destroy();

 // 6. Wave 8 real-Chromium narrow/short/collapse checks: os-window-shell caption, ask-user modal + keyboard + pending-supplements, chat-viewport 0x0 collapse
 const w8Win=new BrowserWindow({
  show:false,width:320,height:560,useContentSize:true,frame:false,
  webPreferences:{offscreen:true,backgroundThrottling:false,contextIsolation:false,nodeIntegration:false}
 });
 const w8Errors=[];
 w8Win.webContents.on('console-message',e=>{
  if(e.level==='error'||/ResizeObserver/i.test(e.message))w8Errors.push({level:e.level,message:e.message});
 });
 await w8Win.loadFile(path.join(uiRoot,'index.html'));
 w8Win.webContents.setZoomFactor(1.5);
 await wait(80);await raf2(w8Win.webContents);
 const wave8Narrow=await w8Win.webContents.executeJavaScript(`(async()=>{
  // 6a) os-window-shell narrow caption close button reachability at 320x560@1.5x (~215px)
  const shellLink=document.createElement('link');
  shellLink.rel='stylesheet';shellLink.href='../../../../../中枢/UI/os-window-shell.css';
  document.head.append(shellLink);
  await new Promise(r=>{shellLink.onload=r;shellLink.onerror=r;setTimeout(r,200);});
  const {floatingWindow}=await import('../../../../../中枢/UI/os-window-shell.mjs');
  const host=document.createElement('div');host.id='system-windows';host.style.cssText='position:fixed;inset:0;z-index:500;';
  document.body.append(host);
  const fw=floatingWindow({parent:host,label:'项目工作台与多智能体调试窗口',content:document.createElement('div'),icon:document.createElement('span'),area:()=>({width:host.clientWidth,height:host.clientHeight})});
  fw.project.textContent='aieyra-os';
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const fr=fw.frame.getBoundingClientRect(),closeBtn=fw.head.querySelector('[data-window-action=close]'),cr=closeBtn.getBoundingClientRect();
  const osCloseClipped=cr.right>fr.right+1||cr.right>innerWidth+1;
  const osCloseHit=document.elementFromPoint(cr.left+cr.width/2,cr.top+cr.height/2)===closeBtn;
  fw.destroy();host.remove();

  // 6b) #pending-supplements at 320x560@1.5x (215x375) stacks cleanly without crushing #input-dock
  const bar=document.getElementById('bottom-bar'),dock=document.getElementById('input-dock');
  const ps=document.createElement('section');ps.id='pending-supplements';ps.className='pending-supplements';ps.dataset.expanded='false';
  const tog=document.createElement('button');tog.className='supplement-toggle';tog.textContent='待送达 2 条';ps.append(tog);
  bar?.prepend(ps);
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const dockWidthWithSupplements=Math.round(dock.getBoundingClientRect().width);
  ps.remove();

  // 6c) chat-viewport 0x0 collapse preserves unread count
  const {createChatViewport}=await import('./chat-viewport.mjs');
  const {captureChatReading,restoreChatReading}=await import('./chat-reading.mjs');
  const sc=document.createElement('div');sc.style.cssText='position:fixed;left:0;top:0;width:200px;height:240px;overflow:auto;';
  for(let i=0;i<30;i++){const row=document.createElement('div');row.className='chat-entry';row.dataset.id='r-'+i;const t=document.createElement('div');t.className='chat-text';const p=document.createElement('p');p.style.cssText='height:40px;margin:8px 0;';p.textContent='P '+i;t.append(p);row.append(t);sc.append(row);}
  document.body.append(sc);sc.scrollTop=500;
  let unread=0;
  const vp=createChatViewport(sc,{following:()=>(sc.scrollHeight-sc.scrollTop-sc.clientHeight)<=32,remember:captureChatReading,restore:restoreChatReading,stop(){},liveRuns:new Map(),onUnread:n=>{unread=n;}});
  vp.pin();
  const liveRow=document.createElement('div');liveRow.className='chat-entry';liveRow.dataset.id='live-1';liveRow.dataset.runId='run-1';liveRow.dataset.work='true';liveRow.textContent='running';sc.append(liveRow);
  await new Promise(r=>setTimeout(r,30));
  const unreadBefore=unread;
  sc.style.display='none';sc.scrollTop=0;sc.dispatchEvent(new Event('scroll'));
  sc.style.display='block';vp.settle();
  const unreadAfter=unread;
  vp.close();sc.remove();

  // 6d) ask-user modal at 320x560@1.5x: header wraps without clipping, Escape on option & Tab trap work
  const {createDecisionPanel}=await import('./ask-user.mjs');
  const actions=[];
  const panel=createDecisionPanel(document.body,{modal:true,onAction:(k,v)=>actions.push({k,v})});
  panel.paint({
   key:'w8-k1',kind:'ask',index:0,count:3,question:'请选择目标部署策略（窄窗高缩放验证）',recommendation:'保持现有配置',
   options:[{id:'1',label:'方案一：增量发布',detail:'适合生产',recommended:true},{id:'2',label:'方案二：全量重建',detail:'耗时较长'}],
   selected:'1',draftText:'',busy:false,locked:false,retry:false,error:''
  });
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const card=panel.element.querySelector('.ask-modal-card'),head=panel.element.querySelector('.ask-head'),later=panel.element.querySelector('.ask-later-btn'),sendBtn=panel.element.querySelector('.ask-send-btn'),optBtn=panel.element.querySelector('.ask-option');
  const cardR=card.getBoundingClientRect(),laterR=later.getBoundingClientRect();
  const askHeadOverflow=head.scrollWidth>head.clientWidth+1;
  const askLaterClipped=laterR.right>cardR.right+1;
  const askLaterHit=document.elementFromPoint(laterR.left+laterR.width/2,laterR.top+laterR.height/2)===later;
  optBtn.focus();optBtn.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  const askEscapeOnOption=actions.some(a=>a.k==='later');
  sendBtn.focus();const tabEv=new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true});sendBtn.dispatchEvent(tabEv);
  const askTabTrapped=tabEv.defaultPrevented&&document.activeElement!==sendBtn&&card.contains(document.activeElement);
  return {osCloseClipped,osCloseHit,dockWidthWithSupplements,unreadBefore,unreadAfter,askHeadOverflow,askLaterClipped,askLaterHit,askEscapeOnOption,askTabTrapped};
 })()`);
 assert.equal(wave8Narrow.osCloseClipped,false,'os-window-shell close button must stay inside narrow 215px frame');
 assert.equal(wave8Narrow.osCloseHit,true,'os-window-shell close button must remain hittable on narrow viewport');
 assert.ok(wave8Narrow.dockWidthWithSupplements>=140,`#input-dock must not be crushed by #pending-supplements (got ${wave8Narrow.dockWidthWithSupplements}px)`);
 assert.equal(wave8Narrow.unreadBefore,1);
 assert.equal(wave8Narrow.unreadAfter,1,'chat-viewport 0x0 collapse scroll must preserve unread count');
 assert.equal(wave8Narrow.askHeadOverflow,false,'ask-user header must wrap without horizontal overflow at 320@1.5x');
 assert.equal(wave8Narrow.askLaterClipped,false,'ask-user later button must not clip past modal card at 320@1.5x');
 assert.equal(wave8Narrow.askLaterHit,true,'ask-user later button must remain hittable at 320@1.5x');
 assert.equal(wave8Narrow.askEscapeOnOption,true,'Escape on ask-user option button must defer modal');
 assert.equal(wave8Narrow.askTabTrapped,true,'Tab on last control must trap focus inside ask-user modal');

 // 6e) ask-user at short 320x240@1.5x (214x161 CSS px): send button stays inside card & hittable
 w8Win.setContentSize(320,240);
 await wait(80);await raf2(w8Win.webContents);
 const wave8Short=await w8Win.webContents.executeJavaScript(`(()=>{
  const card=document.querySelector('#ask-user .ask-modal-card'),sendBtn=document.querySelector('#ask-user .ask-send-btn');
  const cr=card.getBoundingClientRect(),sr=sendBtn.getBoundingClientRect();
  return {
   sendClipped:sr.bottom>cr.bottom+1||sr.bottom>innerHeight+1,
   sendHit:document.elementFromPoint(sr.left+sr.width/2,sr.top+sr.height/2)===sendBtn
  };
 })()`);
 assert.equal(wave8Short.sendClipped,false,'ask-user send button must not clip off short 320x240@1.5x modal');
 assert.equal(wave8Short.sendHit,true,'ask-user send button must remain hittable at 320x240@1.5x');
 assert.deepEqual(w8Errors,[],'zero console/RO errors across Wave 8 narrow/short/collapse checks');

 // 7. Wave 9. Use the same sibling of #stage as companion.mjs. A body-level
 // fixture misses caption occlusion and the pill's actual stacking context.
 const wc9=w8Win.webContents;
 const run9=(fn,...args)=>wc9.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
 let emulated=false;
 const resize9=async(w,h,zoom=1)=>{
  if(emulated){wc9.disableDeviceEmulation();emulated=false;}
  wc9.setZoomFactor(zoom);w8Win.setContentSize(w,h);
  for(let i=0;i<6;i++){
   await wait(30);await raf2(wc9);
   const [iw]=await run9(()=>[innerWidth,innerHeight]);
   if(w===160||Math.abs(iw-Math.round(w/zoom))<=8)break;
   wc9.setZoomFactor(zoom);
  }
  // Windows rounds very small frameless windows up. Keep the actual resize,
  // then explicitly exercise the exact 160x28 CSS viewport when that happens.
  const native=await run9(()=>[innerWidth,innerHeight]);
  if(w===160&&(native[0]!==w||native[1]!==h)){
   const size={width:w,height:h};
   wc9.enableDeviceEmulation({screenPosition:'desktop',screenSize:size,viewPosition:{x:0,y:0},viewSize:size,deviceScaleFactor:0,scale:1});
   emulated=true;
   await raf2(wc9);
  }
  return native;
 };
 await w8Win.loadFile(path.join(uiRoot,'index.html'));
 await resize9(320,560,1.5);
 await run9(async()=>{
  const {setupShellWorkspace}=await import('./shell-workspace.mjs');
  const {setupSubconscious}=await import('./subconscious.mjs');
  const {renderPlanPage}=await import('./plan-view.mjs');
  const {setupReportCircles}=await import('./reports.mjs');
  const $=id=>document.getElementById(id);
  Object.assign(document.body.dataset,{view:'home',desktopPage:'home',form:'chat',visible:'true'});
  $('status-anchor').dataset.ready='true';
  const stage=document.createElement('section');stage.id='shell-work-stage';$('stage').after(stage);
  const sw=setupShellWorkspace(stage,{},{doc:document});
  sw.setPreviewFixture({ptyMode:'floating',sessions:[{session_id:7,generation:1,tty:true,state:'running',description:'交互终端开发服务',preview_vt:'preview\r\n'}]});
  const sample=el=>{
   const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   return {x,y,w:r.width,h:r.height,top:r.top,hit:el.contains(document.elementFromPoint(x,y)),
    inside:r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};
  };
  const actions=[],diary={id:42,title:'《今日协作日记》',created:1,content:'窄窗阅读和滚动测试。'.repeat(50)};
  const sd=setupSubconscious({diary:async({action})=>{actions.push(action);return {diary};}},{notice:message=>console.error(message)});
  const openDiary=()=>{sw.close();sd.update({session_id:'test',subconscious:{diary}});$('diary-ball').click();};
  const panels=()=>{
   sd.close();
   const steps=Array.from({length:10},(_,i)=>({id:String(i),state:'pending',text:'步骤 '+i+' '+('file-name-'.repeat(6)),evidence:[]}));
   renderPlanPage($('plan-pop-content'),{objective:'计划回放',total:10,done:0,phases:[{steps}],completion:[]});
   const reports=setupReportCircles(h=>actions.push(h.key));
   const handle={kind:'report',task_id:'test',key:'open-report',title:'窄窗报告',format:'md'};
   document.dispatchEvent(new CustomEvent('workspace-report-handles-change',{detail:{scope:'test',task_id:'test',handles:[handle]}}));
   $('report-ball').click();
   // The report ball opens a document directly. The retained list is only a
   // layout fixture. Do not reinstate a list-opening action in the product.
   $('report-pop').innerHTML='<ol class="report-list"><li><button class="report-item"><span class="report-format">HTML</span><strong>窄窗回归检查完整报告</strong><small>已最小化</small></button></li></ol>';
   window.__w9.reports=reports;
  };
  window.__w9={sw,sample,actions,openDiary,panels};
 });
 const box9=selector=>run9(s=>window.__w9.sample(document.querySelector(s)),selector);
 const click9=async box=>{
  assert.ok(box.inside&&box.hit,'action must be visible and hit its own button or child');
  const z=wc9.getZoomFactor(),point={x:Math.round(box.x*z),y:Math.round(box.y*z)};
  wc9.sendInputEvent({type:'mouseMove',...point});
  for(const type of ['mouseDown','mouseUp'])wc9.sendInputEvent({type,...point,button:'left',clickCount:1});
  await raf2(wc9);
 };
 await wait(300);await raf2(wc9);
 const wave9Narrow=await run9(()=>{
  const {sample}=window.__w9,$=s=>document.querySelector(s);
  const stage=sample($('#shell-work-stage')),pane=sample($('.sw-pty'));
  return {viewport:[innerWidth,innerHeight],ptyInBounds:pane.inside,ptyWidth:pane.w,
   ptyStageFullInset:stage.inside&&stage.h>=innerHeight-1&&stage.w>=innerWidth-1,
   titleClear:pane.top>=$('#status-anchor').getBoundingClientRect().bottom&&sample($('.sw-pty .sw-title')).hit};
 });
 assert.ok(wave9Narrow.ptyInBounds&&wave9Narrow.ptyStageFullInset&&wave9Narrow.titleClear,JSON.stringify(wave9Narrow));
 const minBtn=await box9('.sw-pty [aria-label="收起为胶囊"]');
 await click9(minBtn);
 assert.equal(await run9(()=>window.__w9.sw.layout),'pty-pill');
 const nativeCollapsed=await resize9(160,28);
 const tinyPill=await box9('.sw-pty-pill');
 const collapsed=await run9(()=>[innerWidth,innerHeight]);
 assert.deepEqual(collapsed,[160,28]);
 assert.ok(tinyPill.inside&&tinyPill.hit,'collapsed pill must stay above the caption and inside the viewport');
 await resize9(320,560,1.5);
 await click9(await box9('.sw-pty-pill'));
 assert.equal(await run9(()=>window.__w9.sw.layout),'pty-float');
 assert.ok((await box9('.sw-pty')).inside);
 // A different pointer cannot commit a drag. Escape restores the original box
 // without persisting a transient window size.
 await resize9(818,610);
 const paneBefore=await box9('.sw-pty'),title=await box9('.sw-pty .sw-title');
 assert.ok(title.hit&&paneBefore.inside);
 const point={x:Math.round(title.x),y:Math.round(title.y)};
 wc9.sendInputEvent({type:'mouseDown',...point,button:'left',clickCount:1});
 wc9.sendInputEvent({type:'mouseMove',x:point.x-48,y:point.y+24,modifiers:['leftButtonDown']});
 await raf2(wc9);
 assert.ok((await box9('.sw-pty')).x<paneBefore.x-20,'drag must reposition the pane');
 const dragCancelled=await run9(()=>{
  const pane=document.querySelector('.sw-pty');
  window.dispatchEvent(new PointerEvent('pointerup',{pointerId:801}));
  const active=pane.dataset.dragging==='true';
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  return active&&!pane.dataset.dragging&&localStorage.getItem('aieyra.floatingPty.geom.v1')===null;
 });
 wc9.sendInputEvent({type:'mouseUp',...point,button:'left',clickCount:1});
 assert.ok(dragCancelled);
 assert.equal((await box9('.sw-pty')).x,paneBefore.x);
 await resize9(320,560,1.5);
 await run9(()=>window.__w9.openDiary());
 await wait(300);await raf2(wc9);
 const diaryBox=await box9('#diary-pop'),diaryTitle=await box9('#diary-pop-title'),diaryClose=await box9('#diary-pop-close');
 assert.ok(diaryBox.inside&&diaryBox.w>=180&&diaryTitle.w>=100,'diary should use narrow viewport width');
 assert.equal(await run9(()=>document.activeElement?.id),'diary-pop-close');
 assert.ok(await run9(()=>{
  const body=document.getElementById('diary-pop-body');body.scrollTop=body.scrollHeight;
  return body.scrollTop>0&&Math.abs(body.scrollHeight-body.clientHeight-body.scrollTop)<2;
 }),'diary body must scroll to its last line');
 await run9(()=>{document.body.dataset.form='work';});
 await resize9(160,28);
 const tinyDiary=await box9('#diary-pop'),tinyClose=await box9('#diary-pop-close');
 assert.ok(tinyDiary.inside&&tinyClose.inside&&tinyClose.hit,'work mode must not push diary above or below the collapsed viewport');
 await resize9(320,560,1.5);
 await click9(await box9('#diary-pop-close'));
 assert.equal(await run9(()=>document.getElementById('diary-pop').hidden),true);
 await run9(()=>window.__w9.panels());
 assert.deepEqual(await run9(()=>window.__w9.actions),['read','done','open-report']);
 const panelWidths={};
 for(const id of ['plan-pop','report-pop']){
  await run9(id=>{document.getElementById(id).hidden=false;},id);
  await wait(300);await raf2(wc9);
  const panel=await box9('#'+id);
  assert.ok(panel.inside&&panel.hit&&panel.w>=180,id+' must use the narrow viewport');
  assert.ok(await run9(id=>{const el=document.getElementById(id);return el.scrollWidth<=el.clientWidth+1;},id),id+' horizontal overflow');
  panelWidths[id]=panel.w;
  await resize9(160,28);
  assert.ok((await box9('#'+id)).inside,id+' must remain inside collapsed work mode');
  await run9(id=>{document.getElementById(id).hidden=true;},id);
  await resize9(320,560,1.5);
 }
 await run9(()=>{window.__w9.reports.close();delete window.__w9;});
 const wave9Shrink160={nativeCollapsed,collapsed,dragCancelled,pillInBounds:tinyPill.inside,pillHit:tinyPill.hit,diaryTopOk:tinyDiary.inside,
  ptyMinHit:minBtn.hit,diaryW:diaryBox.w,diaryTitleW:diaryTitle.w,diaryCloseHit:diaryClose.hit,
  planW:panelWidths['plan-pop'],reportFixtureW:panelWidths['report-pop']};
 assert.ok(diaryClose.hit,'initial diary close must also be hittable');

 // 8. Wave 10 real-Chromium narrow/short/zoom/restore checks:
 //    document-viewer body & close hit, image-crop & round confirm hit,
 //    exit-ask short confirm hit, profile-settings input operability & focus/selection restore.
 await resize9(320,560,1.5);
 const wave10=await run9(async()=>{
  const $=id=>document.getElementById(id);
  const sample=el=>{
   const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
   const t=x>=0&&x<innerWidth&&y>=0&&y<innerHeight?document.elementFromPoint(x,y):null;
   return {x,y,w:Math.round(r.width),h:Math.round(r.height),l:Math.round(r.left),r:Math.round(r.right),b:Math.round(r.bottom),
    hit:!!(t&&(el===t||el.contains(t))),
    inside:r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};
  };
  // 8a) #document-viewer mounted inside #view-surface/#view-content (real desktop-shell.mjs host) at 320x560@1.5x
  const vs=$('view-surface'),vc=$('view-content');
  const dv=$('document-viewer'),dHead=dv.querySelector('.document-header'),dTitle=$('document-title'),dContent=$('document-content');
  const prevD=$('previous-document'),nextD=$('next-document'),closeD=$('close-document');
  document.body.dataset.view='document-viewer';document.body.dataset.form='folded';vs.hidden=false;dv.classList.add('workspace-view');vc.append(dv);
  dv.hidden=false;prevD.hidden=false;nextD.hidden=false;
  dTitle.textContent='2026年深度架构分析与全链路稳定性验收报告（超长标题窄窗测试）';
  dContent.innerHTML='<p>'+'窄窗高缩放文档正文可读性与滚动测试内容。'.repeat(30)+'</p>';
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const dvCloseBox=sample(closeD),dvBodyW=Math.round(dContent.clientWidth);
  const dvHeadOverflow=dHead.scrollWidth>dHead.clientWidth+1;
  dContent.scrollTop=dContent.scrollHeight;
  const dvScrolled=dContent.scrollTop>0;
  window.__w10={sample,dvCloseClicked:false};
  closeD.addEventListener('click',()=>{window.__w10.dvCloseClicked=true;},{once:true});

  // 8b) dialog.image-crop & dialog.image-crop.round at 320x560@1.5x
  const checkCrop=async round=>{
   const dlg=document.createElement('dialog');
   dlg.className=round?'image-crop round':'image-crop';
   dlg.innerHTML='<h2>裁切图片</h2><div class="crop-body"><div class="crop-stage'+(round?' round':'')+'"><canvas width="320" height="320"></canvas></div>'+
    (round?'<div class="crop-previews"><figure class="crop-preview"><canvas width="64" height="64"></canvas><figcaption>头像</figcaption></figure></div>':'')+
    '</div><label class="slider-field"><span>缩放</span><output>100%</output><input type="range"></label><div class="crop-actions"><button type="button" class="quiet">取消</button><button type="button" class="crop-apply">使用这张图片</button></div>';
   document.body.append(dlg);dlg.showModal();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const dr=dlg.getBoundingClientRect(),apply=dlg.querySelector('.crop-apply'),ab=sample(apply);
   let applied=false;apply.addEventListener('click',()=>{applied=true;},{once:true});apply.click();
   const res={overflowX:dlg.scrollWidth>dlg.clientWidth+1||dr.width>innerWidth+1,overflowY:dr.height>innerHeight+1,applyInside:ab.inside,applyHit:ab.hit,applied};
   dlg.close();dlg.remove();return res;
  };
  const cropRect=await checkCrop(false);
  const cropRound=await checkCrop(true);

  return {vw:innerWidth,vh:innerHeight,dvHeadOverflow,dvBodyW,dvScrolled,dvCloseInside:dvCloseBox.inside,dvCloseHit:dvCloseBox.hit,dvCloseBox,cropRect,cropRound};
 });
 await click9(wave10.dvCloseBox);
 const dvCloseActivated=await run9(()=>{
  const dv=document.getElementById('document-viewer'),vs=document.getElementById('view-surface');
  dv.hidden=true;vs.hidden=true;document.body.dataset.view='home';
  return window.__w10.dvCloseClicked;
 });
 assert.equal(wave10.dvHeadOverflow,false,'document-viewer header must not overflow horizontally at 320x560@1.5x');
 assert.ok(wave10.dvBodyW>=160,`document-viewer body must retain usable width at 320x560@1.5x (got ${wave10.dvBodyW}px)`);
 assert.equal(wave10.dvScrolled,true,'document-viewer body must remain scrollable');
 assert.equal(wave10.dvCloseInside,true,'document-viewer close button must stay inside viewport');
 assert.equal(wave10.dvCloseHit,true,'document-viewer close button must be hittable at 320x560@1.5x');
 assert.equal(dvCloseActivated,true);
 for(const [name,r] of [['cropRect',wave10.cropRect],['cropRound',wave10.cropRound]]){
  assert.equal(r.overflowX,false,`${name} must not overflow horizontally at 320x560@1.5x`);
  assert.equal(r.overflowY,false,`${name} must not overflow vertically at 320x560@1.5x`);
  assert.equal(r.applyInside,true,`${name} confirm button must stay inside viewport`);
  assert.equal(r.applyHit,true,`${name} confirm button must be hittable`);
  assert.equal(r.applied,true,`${name} confirm button must be clickable`);
 }

 // 8c) dialog#exit-ask at short 320x240@1.5x (214x161 CSS px): confirm button inside & clickable
 await resize9(320,240,1.5);
 const exitShortBox=await run9(async()=>{
  const dlg=document.getElementById('exit-ask'),all=document.getElementById('exit-all');
  dlg.showModal();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const dr=dlg.getBoundingClientRect(),ab=window.__w10.sample(all);
  window.__w10.exitClicked=false;
  all.addEventListener('click',()=>{window.__w10.exitClicked=true;},{once:true});
  return {vh:innerHeight,overflowX:dlg.scrollWidth>dlg.clientWidth+1||dr.right>innerWidth+1,allBox:ab};
 });
 assert.equal(exitShortBox.overflowX,false,'exit-ask must not overflow horizontally at 320x240@1.5x');
 assert.ok(exitShortBox.allBox.inside&&exitShortBox.allBox.hit,'exit-ask confirm button must stay inside & hittable at 320x240@1.5x');
 await click9(exitShortBox.allBox);
 assert.equal(await run9(()=>{document.getElementById('exit-ask').close();return window.__w10.exitClicked;}),true,'exit-ask confirm click must trigger handler');

 // 8d) #profile-settings at 320x560@1.5x: input inside & operable, focus + selection survive 160x28 -> 1024x720 restore
 await resize9(320,560,1.5);
 const profileNarrow=await run9(async()=>{
  const onb=document.getElementById('onboarding'),prof=document.getElementById('profile-settings'),inp=document.getElementById('display-name');
  for(const s of onb.querySelectorAll('#settings-body > section'))s.hidden=s!==prof;
  onb.showModal();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const pr=prof.getBoundingClientRect(),ib=window.__w10.sample(inp);
  inp.value='AieyraUser';inp.focus({preventScroll:true});inp.setSelectionRange(2,6);
  return {overflowX:prof.scrollWidth>prof.clientWidth+2,scrollW:prof.scrollWidth,clientW:prof.clientWidth,
   inputW:ib.w,inputInside:ib.inside,inputHit:ib.hit,inputRightOk:ib.r<=Math.round(pr.right)+2};
 });
 assert.equal(profileNarrow.overflowX,false,`profile-settings must not overflow horizontally at 320x560@1.5x (${profileNarrow.scrollW}>${profileNarrow.clientW})`);
 assert.ok(profileNarrow.inputW>=100,`profile display-name input must stay usable width (got ${profileNarrow.inputW}px)`);
 assert.equal(profileNarrow.inputInside,true,'profile display-name input must stay inside viewport');
 assert.equal(profileNarrow.inputHit,true,'profile display-name input must be hittable');
 assert.equal(profileNarrow.inputRightOk,true,'profile display-name input must not exceed profile-settings right edge');

 await resize9(160,28,1.0);
 await resize9(1024,720,1.0);
 const profileRestored=await run9(()=>{
  const onb=document.getElementById('onboarding'),inp=document.getElementById('display-name'),avatar=document.getElementById('avatar-user');
  const activeId=document.activeElement?.id||'',val=inp.value,sel=[inp.selectionStart,inp.selectionEnd];
  const desktopAvatarW=Math.round(avatar.getBoundingClientRect().width);
  onb.close();delete window.__w10;
  return {activeId,val,sel,desktopAvatarW};
 });
 assert.equal(profileRestored.activeId,'display-name','focus must remain on display-name after 320@1.5x -> 160x28 -> 1024x720 restore');
 assert.equal(profileRestored.val,'AieyraUser');
 assert.deepEqual(profileRestored.sel,[2,6],'selection range must survive shrink/restore');
 assert.ok(profileRestored.desktopAvatarW>=100,`desktop profile avatar must retain normal 112px layout (got ${profileRestored.desktopAvatarW}px)`);

 // 9. Wave 11 real-Chromium narrow/short dialog checks:
 //    group-editor close & save, theme-viewer close/apply & arrow non-overlap,
 //    sd-name-dialog short confirm, ce-profile short name input & save + focus restore.
 const probeW11=async(w,h,z)=>{
  await resize9(w,h,z);
  return run9(async()=>{
   const sample=el=>{
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    const t=x>=0&&x<innerWidth&&y>=0&&y<innerHeight?document.elementFromPoint(x,y):null;
    return {w:Math.round(r.width),h:Math.round(r.height),hit:!!(t&&(el===t||el.contains(t))),
     inside:r.width>0&&r.height>0&&r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};
   };
   // 9a) group-editor
   const gDlg=document.createElement('dialog');gDlg.className='contact-editor group-editor';
   gDlg.innerHTML='<div class="ce-shell"><div class="ce-id"><div class="ce-face-wrap"><button type="button" class="ge-face ce-avatar"><span class="group-face"></span></button></div><div class="ce-idtext"><input class="ce-name" value="核心架构评审群"><span class="ge-count">3 位成员</span></div><button type="button" class="ce-close" aria-label="关闭">×</button></div><div class="ge-host-row"><span class="ce-label">主持</span><button type="button" class="ge-host">Eyra</button></div><div class="ge-members"><div class="ge-members-head"><input class="ge-search" placeholder="搜索成员"><span class="ge-members-badge">3 / 8</span></div><div class="ge-picks"></div></div><footer class="ce-foot"><span class="ge-foot-hint">已选 3 位成员</span><div class="ce-foot-actions"><button type="button" class="ce-secondary">取消</button><button type="button" class="ce-primary">保存群组</button></div></footer></div>';
   document.body.append(gDlg);gDlg.showModal();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const gDr=gDlg.getBoundingClientRect(),gClose=sample(gDlg.querySelector('.ce-close')),gSave=sample(gDlg.querySelector('.ce-primary'));
   const groupEditor={closeHit:gClose.hit&&gClose.inside,saveHit:gSave.hit&&gSave.inside,saveClipped:gDlg.querySelector('.ce-primary').getBoundingClientRect().right>gDr.right+1};
   gDlg.close();gDlg.remove();

   // 9b) theme-viewer
   const tDlg=document.createElement('dialog');tDlg.className='theme-viewer';
   tDlg.innerHTML='<div class="theme-large"><div class="theme-pan-content"></div></div><header><div><h2>清凉玻璃夜间主题预览超长名称</h2><span class="theme-author">by Aieyra</span></div><div class="theme-viewer-tools"><button type="button" class="theme-button ui-round-control">−</button><button type="button" class="theme-button">100%</button><button type="button" class="theme-button ui-round-control">+</button><button type="button" class="theme-button ui-round-control" aria-label="关闭">×</button></div></header><button type="button" class="theme-arrow theme-arrow-left">‹</button><button type="button" class="theme-arrow theme-arrow-right">›</button><footer><button type="button" class="theme-like"><span class="theme-heart">♡</span><span>12</span></button><button type="button" class="theme-button theme-primary">设为壁纸</button></footer>';
   document.body.append(tDlg);tDlg.showModal();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const tcEl=tDlg.querySelector('[aria-label="关闭"]'),taEl=tDlg.querySelector('.theme-primary'),trEl=tDlg.querySelector('.theme-arrow-right');
   const tcr=tcEl.getBoundingClientRect(),trr=trEl.getBoundingClientRect();
   const themeViewer={closeHit:sample(tcEl).hit&&sample(tcEl).inside,applyHit:sample(taEl).hit&&sample(taEl).inside,toolsOverlapArrow:!(tcr.bottom<trr.top||tcr.top>trr.bottom||tcr.right<trr.left||tcr.left>trr.right)};
   tDlg.close();tDlg.remove();

   // 9c) sd-name-dialog
   const rDlg=document.createElement('dialog');rDlg.className='sd-name-dialog';
   rDlg.innerHTML='<form class="sd-name-form"><div class="sd-name-head"><h3>重命名会话</h3><button type="button" class="sd-name-close" aria-label="关闭">×</button></div><input class="sd-name-input" value="Aieyra OS 布局优化"><div class="sd-name-actions"><button type="button" class="ce-secondary">取消</button><button type="submit" class="ce-primary">确定</button></div></form>';
   document.body.append(rDlg);rDlg.showModal();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const renameDialog={inpHit:sample(rDlg.querySelector('.sd-name-input')).hit,okHit:sample(rDlg.querySelector('.ce-primary')).hit&&sample(rDlg.querySelector('.ce-primary')).inside};
   rDlg.close();rDlg.remove();

   // 9d) contact-editor ce-profile
   const cDlg=document.createElement('dialog');cDlg.className='contact-editor ce-profile';
   cDlg.innerHTML='<div class="ce-shell"><div class="ce-top"><nav class="ce-pages" role="tablist"><button type="button" role="tab" aria-selected="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg><span>资料</span></button><button type="button" role="tab" aria-selected="false"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg><span>外观</span></button><button type="button" role="tab" aria-selected="false"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg><span>模型</span></button><button type="button" role="tab" aria-selected="false"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg><span>工具</span></button></nav><button type="button" class="ce-close" aria-label="关闭">×</button></div><div class="ce-page"><div class="ce-id"><div class="ce-face-wrap"><button type="button" class="ce-avatar"><span class="role-ring"></span></button></div><div class="ce-idtext"><input class="ce-name" value="林夏"><input class="ce-bio" value="架构顾问"></div></div></div><footer class="ce-foot"><button type="button" class="ce-delete">删除联系人</button><div class="ce-foot-actions"><button type="button" class="ce-secondary">取消</button><button type="button" class="ce-primary">保存</button></div></footer></div>';
   document.body.append(cDlg);cDlg.showModal();
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const contactEditor={closeHit:sample(cDlg.querySelector('.ce-close')).hit,nameHit:sample(cDlg.querySelector('.ce-name')).hit,saveHit:sample(cDlg.querySelector('.ce-primary')).hit&&sample(cDlg.querySelector('.ce-primary')).inside};
   cDlg.close();cDlg.remove();
   return {groupEditor,themeViewer,renameDialog,contactEditor};
  });
 };
 const w11Narrow=await probeW11(320,560,1.5);
 const w11Short=await probeW11(320,240,1.5);
 for(const [tag,r] of [['320x560@1.5x',w11Narrow],['320x240@1.5x',w11Short]]){
  assert.equal(r.groupEditor.closeHit,true,`group-editor close hittable in ${tag}`);
  assert.equal(r.groupEditor.saveHit,true,`group-editor save hittable in ${tag}`);
  assert.equal(r.groupEditor.saveClipped,false,`group-editor save not clipped in ${tag}`);
  assert.equal(r.themeViewer.closeHit,true,`theme-viewer close hittable in ${tag}`);
  assert.equal(r.themeViewer.applyHit,true,`theme-viewer apply hittable in ${tag}`);
  assert.equal(r.themeViewer.toolsOverlapArrow,false,`theme-viewer close must not overlap right arrow in ${tag}`);
  assert.equal(r.renameDialog.inpHit,true,`sd-name-dialog input hittable in ${tag}`);
  assert.equal(r.renameDialog.okHit,true,`sd-name-dialog confirm hittable in ${tag}`);
  assert.equal(r.contactEditor.closeHit,true,`ce-profile close hittable in ${tag}`);
  assert.equal(r.contactEditor.nameHit,true,`ce-profile name input hittable in ${tag}`);
  assert.equal(r.contactEditor.saveHit,true,`ce-profile save hittable in ${tag}`);
 }

 // 10. Wave 12 real-Chromium narrow/short & shrink/restore checks:
 //     model-picker, model-editor (long title + rename input), contact-confirm,
 //     task-confirm, program-draft-review, and detached conversation.html window.
 const w12Modals={};
 await resize9(1024,720,1.0);
 await run9(async()=>{
  document.body.classList.add('settings-extension');
  window.__w12Hit=el=>{
   if(!el)return {inside:false,hit:false,w:0,h:0,b:0};
   const r=el.getBoundingClientRect(),vw=innerWidth,vh=innerHeight;
   const inside=r.width>1&&r.height>1&&r.left>=-0.5&&r.top>=-0.5&&r.right<=vw+0.5&&r.bottom<=vh+0.5;
   const cx=Math.max(0,Math.min(vw-1,r.left+r.width/2)),cy=Math.max(0,Math.min(vh-1,r.top+r.height/2));
   const top=document.elementFromPoint(cx,cy);
   return {inside,hit:!!(inside&&top&&(top===el||el.contains(top))),w:Math.round(r.width),h:Math.round(r.height),r:Math.round(r.right),b:Math.round(r.bottom)};
  };
  const {openModelPicker}=await import('./model-ui.mjs');
  const onb=document.getElementById('onboarding');if(onb&&!onb.open)onb.showModal();
  window.__w12Picker=openModelPicker({
   title:'从 OpenAI 获取模型列表',
   sources:[{id:'s1',label:'OpenAI',models:[
    {id:'gpt-5.2-ultra-long',name:'GPT 5.2 Ultra Long Model Name Pro Preview',in_pool:true,free:false,kind:'chat'},
    {id:'gemini-3-pro',name:'Gemini 3 Pro Experimental',in_pool:false,free:true,kind:'chat'},
    {id:'claude-4-sonnet',name:'Claude 4 Sonnet Thinking',in_pool:false,free:false,kind:'chat'},
    {id:'imagen-4',name:'Imagen 4 Studio',in_pool:false,free:false,kind:'image'}
   ]}],
   ctx:{add:async()=>{},remove:async()=>{},test:async()=>({ok:true,reply:'Hi',elapsed_ms:80}),onSave:async()=>({ok:true})}
  });
  const s=document.querySelector('dialog.model-picker input[type=search]');
  s.value='gemini';s.focus();s.setSelectionRange(1,4);
 });
 for(const [tag,w,h,z] of [['desktop',1024,720,1.0],['narrow',320,560,1.5],['short',320,240,1.5]]){
  await resize9(w,h,z);
  w12Modals['picker_'+tag]=await run9(()=>{
   const d=document.querySelector('dialog.model-picker'),rows=d.querySelector('.picker-rows'),fr=d.querySelector('.picker-row');
   rows.scrollTop=0;rows.scrollTop=20;const scrolled=rows.scrollTop>0||rows.scrollHeight<=rows.clientHeight;rows.scrollTop=0;
   const dr=d.getBoundingClientRect();
   return {w:Math.round(dr.width),h:Math.round(dr.height),overflowX:d.scrollWidth>d.clientWidth+1,overflowY:d.scrollHeight>d.clientHeight+1,
    rowsH:Math.round(rows.getBoundingClientRect().height),rowsOverflowX:rows.scrollWidth>rows.clientWidth+1,scrolled,
    search:window.__w12Hit(d.querySelector('input[type=search]')),close:window.__w12Hit(d.querySelector('.picker-x')),
    save:window.__w12Hit(d.querySelector('.picker-save')),toggle:window.__w12Hit(fr?.querySelector('.picker-toggle')),test:window.__w12Hit(fr?.querySelector('.picker-test'))};
  });
 }
 await resize9(160,28,1.5);await resize9(1024,720,1.0);
 w12Modals.pickerRestore=await run9(()=>{
  const s=document.querySelector('dialog.model-picker input[type=search]');
  const res={activeIsSearch:document.activeElement===s,val:s.value,sel:[s.selectionStart,s.selectionEnd]};
  window.__w12Picker.close();delete window.__w12Picker;return res;
 });
 assert.ok(Math.abs(w12Modals.picker_desktop.w-720)<=2,`desktop model-picker width must remain ~720px (got ${w12Modals.picker_desktop.w})`);
 assert.ok(w12Modals.picker_narrow.w<=205,`model-picker narrow must run at real 320@1.5x viewport (got ${w12Modals.picker_narrow.w})`);
 for(const tag of ['narrow','short']){
  const r=w12Modals['picker_'+tag];
  assert.equal(r.overflowX,false,`model-picker must not overflow X in ${tag}`);
  assert.equal(r.overflowY,false,`model-picker must not overflow Y in ${tag}`);
  assert.equal(r.rowsOverflowX,false,`model-picker rows must not overflow X in ${tag}`);
  assert.equal(r.scrolled,true,`model-picker rows must remain scrollable in ${tag}`);
  assert.ok(r.search.hit&&r.search.w>=50,`model-picker search must stay hittable & >=50px wide in ${tag} (got ${r.search.w}px)`);
  assert.ok(r.close.hit&&r.close.w>=24,`model-picker close must stay hittable & >=24px in ${tag}`);
  assert.equal(r.save.hit,true,`model-picker save confirm must stay hittable in ${tag}`);
  assert.equal(r.toggle.hit,true,`model-picker row toggle must stay hittable in ${tag}`);
  assert.equal(r.test.hit,true,`model-picker row test must stay hittable in ${tag}`);
 }
 assert.equal(w12Modals.pickerRestore.activeIsSearch,true,'model-picker search focus must survive 160x28 restore');
 assert.deepEqual(w12Modals.pickerRestore.sel,[1,4],'model-picker search selection must survive 160x28 restore');

 // 10b. model-editor (long-title short check + rename input & focus restore)
 await run9(async()=>{
  const {openModelEditor}=await import('./model-editor.mjs');
  await openModelEditor({
   model:{id:'gpt-5.2',name:'GPT 5.2 Pro Max Ultra Long Title Display'},
   call:async()=>({version:1,editor:{provider:'OpenAI',url:'https://api.openai.com/v1/responses',context:128000,context_default:128000,context_limit:1000000,
    model:{id:'gpt-5.2',model:'gpt-5.2-pro',name:'GPT 5.2 Pro Max Ultra Long Title Display',kind:'chat',context_min:8192,thinking:{key:'reasoning_effort'},info:{reference:{default_effort:'medium'}}},
    controls:[{key:'reasoning_effort',type:'enum',values:['low','medium','high'],value:'medium'}],billing:{input_per_million:2.5,output_per_million:10}}})
  });
 });
 await resize9(320,240,1.5);
 w12Modals.editorLongShort=await run9(()=>{
  const d=document.querySelector('dialog.model-editor'),p=d.querySelector('.me-panel');
  p.scrollTop=0;p.scrollTop=24;const scrolled=p.scrollTop>0;p.scrollTop=0;
  return {panelH:Math.round(p.getBoundingClientRect().height),scrolled,close:window.__w12Hit(d.querySelector('.me-x')),
   cancel:window.__w12Hit(d.querySelector('.me-foot .text-button:not([hidden])')),save:window.__w12Hit(d.querySelector('button[type=submit]'))};
 });
 await resize9(1024,720,1.0);
 await run9(()=>{
  document.querySelector('dialog.model-editor .me-icon').click();
  const inp=document.querySelector('dialog.model-editor .me-title input');
  inp.value='CustomModel';inp.dispatchEvent(new Event('input',{bubbles:true}));inp.focus();inp.setSelectionRange(2,7);
 });
 await resize9(320,240,1.5);
 w12Modals.editorRenameShort=await run9(()=>{
  const d=document.querySelector('dialog.model-editor'),p=d.querySelector('.me-panel');
  return {panelH:Math.round(p.getBoundingClientRect().height),inp:window.__w12Hit(d.querySelector('.me-title input')),
   close:window.__w12Hit(d.querySelector('.me-x')),save:window.__w12Hit(d.querySelector('button[type=submit]'))};
 });
 await resize9(160,28,1.5);await resize9(1024,720,1.0);
 w12Modals.editorRestore=await run9(()=>{
  const d=document.querySelector('dialog.model-editor'),inp=d.querySelector('.me-title input');
  const res={desktopW:Math.round(d.getBoundingClientRect().width),activeIsInput:document.activeElement===inp,val:inp.value,sel:[inp.selectionStart,inp.selectionEnd]};
  d.close();d.remove();const onb=document.getElementById('onboarding');if(onb?.open)onb.close();return res;
 });
 assert.ok(w12Modals.editorLongShort.panelH>=60&&w12Modals.editorLongShort.scrolled,'model-editor panel must stay >=60px & scrollable at 320x240@1.5x');
 assert.equal(w12Modals.editorLongShort.close.hit,true,'model-editor close hittable in long-title short');
 assert.equal(w12Modals.editorLongShort.cancel.hit,true,'model-editor cancel hittable in long-title short');
 assert.equal(w12Modals.editorLongShort.save.hit,true,'model-editor save hittable in long-title short');
 assert.ok(w12Modals.editorRenameShort.panelH>=60&&w12Modals.editorRenameShort.inp.hit&&w12Modals.editorRenameShort.save.hit,'model-editor rename input & save must stay hittable at 320x240@1.5x');
 assert.ok(Math.abs(w12Modals.editorRestore.desktopW-440)<=2,`desktop model-editor width must remain ~440px (got ${w12Modals.editorRestore.desktopW})`);
 assert.equal(w12Modals.editorRestore.activeIsInput,true,'model-editor rename focus must survive 160x28 restore');
 assert.deepEqual(w12Modals.editorRestore.sel,[2,7],'model-editor rename selection must survive 160x28 restore');

 // 10c. contact-confirm, task-confirm, program-draft-review at 320x240@1.5x (plus desktop baseline check)
 await resize9(320,240,1.5);
 w12Modals.confirmsShort=await run9(async()=>{
  const {confirmDialog}=await import('../../../Program/contacts/contacts.mjs');
  const cp=confirmDialog({title:'删除智能体“测试助手”？',body:'将移除这名联系人的配置与本地会话列表项，不会删除你的工作区文件。确定要继续吗？',action:'删除',danger:true});
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const cd=document.querySelector('dialog.contact-confirm'),cdr=cd.getBoundingClientRect();
  const contactConfirm={inside:cdr.top>=0&&cdr.bottom<=innerHeight+0.5,bodyHit:window.__w12Hit(cd.querySelector('p')).hit,
   cancelHit:window.__w12Hit(cd.querySelector('.ce-secondary')).hit,confirmHit:window.__w12Hit(cd.querySelector('.ce-primary')).hit};
  cd.querySelector('.ce-primary').click();const contactConfirmed=await cp;
  contactConfirm.clickedConfirmed=contactConfirmed===true;

  const td=document.createElement('dialog');td.className='task-confirm';
  td.innerHTML='<form method="dialog"><h2>关闭终端？</h2><p>仍有正在运行的任务，关闭后将终止当前会话；也可以选择留在后台继续运行。</p><div class="task-options"><button type="submit" value="">取消</button><button type="submit" value="keep">留在后台</button><button type="submit" value="confirm">关闭终端</button></div></form>';
  document.body.append(td);td.showModal();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const tdr=td.getBoundingClientRect(),tBtns=[...td.querySelectorAll('.task-options button')];
  const taskConfirm={noOverflowY:td.scrollHeight<=td.clientHeight+1,
   cancelHit:window.__w12Hit(tBtns[0]).hit,keepHit:window.__w12Hit(tBtns[1]).hit,
   confirmHit:window.__w12Hit(tBtns[2]).hit,confirmInsideDialog:tBtns[2].getBoundingClientRect().bottom<=tdr.bottom+0.5};
  tBtns[2].click();taskConfirm.returnValue=td.returnValue;td.remove();

  const dr=document.createElement('dialog');dr.className='program-draft-review';
  dr.innerHTML='<header><h2>核对草稿</h2><p>只保留所选草稿。待发消息以最新已存记录为准，不会在此发送。</p></header><div class="program-review-copies"><section class="program-review-copy"><h3>本窗草稿</h3><div class="program-review-text">这是一段在本窗口编写的较长草稿内容，包含上下文与修改建议。</div></section><section class="program-review-copy"><h3>已存草稿</h3><div class="program-review-text">这是另一处已保存的草稿内容，需要用户确认保留哪一份。</div></section></div><footer class="program-review-actions"><button type="button" class="quiet">取消</button><button type="button" class="quiet">保留本窗草稿</button><button type="button" class="quiet">采用已存草稿</button></footer>';
  document.body.append(dr);dr.showModal();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const drr=dr.getBoundingClientRect(),copies=dr.querySelector('.program-review-copies'),dBtns=[...dr.querySelectorAll('.program-review-actions button')];
  copies.scrollTop=0;copies.scrollTop=24;const copiesScrolled=copies.scrollTop>0;copies.scrollTop=0;
  let picked='';dBtns[2].onclick=()=>{picked='saved';};dBtns[2].click();
  const draftReview={noOverflowY:dr.scrollHeight<=dr.clientHeight+1,copiesH:Math.round(copies.getBoundingClientRect().height),copiesScrolled,
   cancelHit:window.__w12Hit(dBtns[0]).hit,keepLocalHit:window.__w12Hit(dBtns[1]).hit,useSavedHit:window.__w12Hit(dBtns[2]).hit,
   useSavedInsideDialog:dBtns[2].getBoundingClientRect().bottom<=drr.bottom+0.5,picked};
  dr.close();dr.remove();delete window.__w12Hit;
  return {contactConfirm,taskConfirm,draftReview};
 });
 assert.equal(w12Modals.confirmsShort.contactConfirm.inside,true,'contact-confirm must fit inside 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.contactConfirm.confirmHit,true,'contact-confirm danger button must be hittable at 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.contactConfirm.clickedConfirmed,true,'contact-confirm real click must resolve true');
 assert.equal(w12Modals.confirmsShort.taskConfirm.noOverflowY,true,'task-confirm must not clip/overflow at 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.taskConfirm.confirmHit,true,'task-confirm confirm button must be hittable at 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.taskConfirm.confirmInsideDialog,true,'task-confirm confirm button must sit inside dialog');
 assert.equal(w12Modals.confirmsShort.taskConfirm.returnValue,'confirm','task-confirm real click must submit confirm');
 assert.equal(w12Modals.confirmsShort.draftReview.noOverflowY,true,'program-draft-review must not clip/overflow at 320x240@1.5x');
 assert.ok(w12Modals.confirmsShort.draftReview.copiesH>=40&&w12Modals.confirmsShort.draftReview.copiesScrolled,'program-draft-review copies must stay readable & scrollable at 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.draftReview.cancelHit,true,'program-draft-review cancel hittable at 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.draftReview.keepLocalHit,true,'program-draft-review keepLocal hittable at 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.draftReview.useSavedHit,true,'program-draft-review useSaved hittable at 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.draftReview.useSavedInsideDialog,true,'program-draft-review useSaved inside dialog at 320x240@1.5x');
 assert.equal(w12Modals.confirmsShort.draftReview.picked,'saved');

 // 10d. Detached conversation.html window (model popover clamping, body scroll, composer width, send hit, shrink/restore focus)
 const convWin=new BrowserWindow({show:false,width:1024,height:720,useContentSize:true,frame:false,
  webPreferences:{offscreen:true,backgroundThrottling:false,contextIsolation:false,nodeIntegration:false}});
 const convErrors=[];
 convWin.webContents.on('console-message',e=>{if(e.level==='error'||/ResizeObserver/i.test(e.message))convErrors.push(e.message);});
 const evalConv=(fn,...args)=>convWin.webContents.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
 const resizeConv=async(w,h,z)=>{convWin.setContentSize(w,h);convWin.webContents.setZoomFactor(z);await raf2(convWin.webContents);await wait(40);await raf2(convWin.webContents);};
 await convWin.loadFile(path.join(uiRoot,'conversation.html'));
 await evalConv(async()=>{
  const {mountComposer,composerLayout}=await import('./composer-surface.mjs');
  window.__cl=composerLayout;mountComposer();
  document.getElementById('conversation-model').textContent='Gemini 3 Pro Long Model Name';
  const pop=document.getElementById('conversation-models');
  for(let i=0;i<6;i++){const b=document.createElement('button');b.type='button';b.role='option';b.textContent='Model Option '+i+' Super Long Display Name';if(i===0)b.setAttribute('aria-selected','true');pop.append(b);}
  const msgs=document.getElementById('conversation-messages');
  for(let i=0;i<8;i++){const a=document.createElement('article');a.className='chat-entry '+(i%2?'eyra':'user');a.innerHTML='<div class="chat-main"><div class="chat-text">第 '+(i+1)+' 条对话正文内容，测试窄矮高缩放可读性与滚动。</div></div>';msgs.append(a);}
  const msg=document.getElementById('message');msg.value='独立窗口草稿测试';msg.focus();msg.setSelectionRange(2,6);composerLayout();
 });
 const w12Conv={};
 for(const [tag,w,h,z] of [['desktop',1024,720,1.0],['narrow',320,560,1.5],['short',320,240,1.5]]){
  await resizeConv(w,h,z);
  w12Conv[tag]=await evalConv(()=>{
   window.__cl();
   const hit=el=>{const r=el.getBoundingClientRect(),vw=innerWidth,vh=innerHeight;const inside=r.width>1&&r.height>1&&r.left>=-0.5&&r.top>=-0.5&&r.right<=vw+0.5&&r.bottom<=vh+0.5;
    const cx=Math.max(0,Math.min(vw-1,r.left+r.width/2)),cy=Math.max(0,Math.min(vh-1,r.top+r.height/2));const t=document.elementFromPoint(cx,cy);
    return {inside,hit:!!(inside&&t&&(t===el||el.contains(t))),w:Math.round(r.width),h:Math.round(r.height)};};
   const scroll=document.getElementById('conversation-scroll'),pop=document.getElementById('conversation-models');
   scroll.scrollTop=0;scroll.scrollTop=40;const scrolled=scroll.scrollTop>0;scroll.scrollTop=0;
   const res={barH:Math.round(document.getElementById('conversation-bar').getBoundingClientRect().height),
    scrollH:Math.round(scroll.getBoundingClientRect().height),scrolled,
    modelBtn:hit(document.getElementById('conversation-model')),msg:hit(document.getElementById('message')),send:hit(document.getElementById('send'))};
   pop.showPopover();const pr=pop.getBoundingClientRect();
   res.popover={clippedRight:pr.right>innerWidth+0.5,clippedBottom:pr.bottom>innerHeight+0.5,opt0:hit(pop.querySelector('button'))};
   pop.hidePopover();return res;
  });
 }
 await resizeConv(160,28,1.5);await resizeConv(1024,720,1.0);
 w12Conv.restore=await evalConv(()=>{const m=document.getElementById('message');return {activeIsMsg:document.activeElement===m,val:m.value,sel:[m.selectionStart,m.selectionEnd]};});
 assert.deepEqual(convErrors,[],'zero console/RO errors in conversation.html shrink checks');
 convWin.destroy();
 assert.equal(w12Conv.desktop.barH,48,'desktop conversation bar must stay 48px');
 assert.ok(w12Conv.desktop.msg.w>=600,'desktop conversation composer must stay wide');
 for(const tag of ['narrow','short']){
  const r=w12Conv[tag];
  assert.equal(r.scrolled,true,`conversation body must remain scrollable in ${tag}`);
  assert.ok(r.scrollH>=50,`conversation body height must stay >=50px in ${tag} (got ${r.scrollH}px)`);
  assert.ok(r.msg.hit&&r.msg.w>=90,`conversation input must stay hittable & >=90px wide in ${tag} (got ${r.msg.w}px)`);
  assert.equal(r.send.hit,true,`conversation send button must stay hittable in ${tag}`);
  assert.equal(r.popover.clippedRight,false,`conversation model popover must not clip right in ${tag}`);
  assert.equal(r.popover.clippedBottom,false,`conversation model popover must not clip bottom in ${tag}`);
  assert.equal(r.popover.opt0.hit,true,`conversation model popover option must be hittable in ${tag}`);
 }
 assert.equal(w12Conv.restore.activeIsMsg,true,'conversation input focus must survive 160x28 restore');
 assert.deepEqual(w12Conv.restore.sel,[2,6],'conversation input selection must survive 160x28 restore');

 assert.deepEqual(w8Errors,[],'zero console/RO errors across Wave 8 + Wave 9 + Wave 10 + Wave 11 + Wave 12 checks');
 w8Win.destroy();

 console.log(JSON.stringify({
  ok:true,
  versions:{electron:process.versions.electron,chrome:process.versions.chrome,node:process.versions.node,v8:process.versions.v8},
  counterexample:{
   roLoopCaught:detectorProof.caught,
   roErrorSources:detectorProof.sources,
   consoleCaught:detectorConsoleCount,
   consoleSources:detectorConsoleSources,
   outOfWindowAlertPreserved:true,
   fractionalZoom08AlertPreserved:true
  },
  beforeVsAfter:{
   shrink160x28:{beforeWouldThrow:shrinkComparison.beforeWouldThrow,afterThrew:shrinkComparison.afterThrew,afterVisibleFalseSent:shrinkComparison.afterCalls.length===1&&shrinkComparison.afterCalls[0].visible===false},
   chatTransitions:8,settingsTransitions:8,browserShellTransitions:7,
   toolPresentationsPostFixRoErrors:toolCheck.roErrors,
   postFixRoErrors:0,postFixConsoleErrors:0
  },
  chatReading:{firstScrollTop:chatFirst.scrollTop,restore1024ScrollTop:chatRestore1024.scrollTop,firstAnchorTop:chatFirst.anchorTop,restore1024AnchorTop:chatRestore1024.anchorTop,narrow390ScrollTop:chat390.scrollTop,restore390ScrollTop:chatRestore390.scrollTop},
  narrow320SettingsReveal:narrowSettingsTabReveal,
  settingsRestore:{scrollTop:setRestore1024.scrollTop,activeId:setRestore1024.activeId,sel:setRestore1024.sel},
  toolPresentations:toolCheck,
  browserShellTransitions:browserResults.length,
  wave8:{...wave8Narrow,shortSendClipped:wave8Short.sendClipped,shortSendHit:wave8Short.sendHit},
  wave9:{...wave9Narrow,...wave9Shrink160},
  wave10:{
   dvHeadOverflow:wave10.dvHeadOverflow,dvBodyW:wave10.dvBodyW,dvScrolled:wave10.dvScrolled,dvCloseHit:wave10.dvCloseHit,
   cropRect:wave10.cropRect,cropRound:wave10.cropRound,
   exitShortHit:exitShortBox.allBox.hit,
   profileNarrow,profileRestored
  },
  wave11:{narrow:w11Narrow,short:w11Short},
  wave12:{modals:w12Modals,conversation:w12Conv}
 },null,2));
}

app.whenReady().then(run).then(()=>{
 setTimeout(()=>{try{fs.rmSync(tmpProfile,{recursive:true,force:true});}catch{} app.exit(0);},50);
}).catch(err=>{
 console.error(err);
 try{fs.rmSync(tmpProfile,{recursive:true,force:true});}catch{}
 app.exit(1);
});
