'use strict';
// Real Chromium surfaces on an isolated, hidden window with no runtime or network.
const {app,BrowserWindow,session}=require('electron');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),assert=require('node:assert/strict');
const {setTimeout:wait}=require('node:timers/promises');
const out=process.env.AIEYRA_TITLEBAR_OUTPUT||fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-titlebar-evidence-'));
const {MODULES}=require('../host/module-catalog.cjs');
const identities=require('../assets/programs/identity.json');
const root=path.resolve(__dirname,'../ui');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-titlebar-')));
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
const data=[];
function measure(){
 const box=el=>{
  if(!el||!el.checkVisibility())return null;
  const {x,y,width:w,height:h}=el.getBoundingClientRect(),style=getComputedStyle(el);
  const hit=document.elementFromPoint(x+w/2,y+h/2);
  return {x,y,w,h,ink:style.color,background:style.backgroundColor,ring:style.boxShadow,size:style.fontSize,weight:style.fontWeight,font:style.fontFamily,stroke:style.strokeWidth,region:style.webkitAppRegion||style.appRegion,hit:el.contains(hit),clip:el.scrollWidth>w+1,overflow:style.textOverflow};
 };
 const q=s=>document.querySelector(s),mark=q('.module-mark,#dock-code'),title=q('.module-brand strong,#route-title');
 return {width:innerWidth,visible:!document.hidden,bar:box(q('#status-anchor')),mark:box(mark),glyph:box(mark?.querySelector('svg')),title:box(title),text:title.textContent,window:document.title,spacer:box(q('.module-spacer')),controls:[...document.querySelectorAll('.window-controls button')].map(el=>({id:el.id,...box(el)})),status:box(q('#session-indicators')),brand:box(q('.module-brand'))};
}
async function run(){
 fs.mkdirSync(out,{recursive:true});
 session.defaultSession.webRequest.onBeforeRequest((d,done)=>done({cancel:/^https?:/.test(d.url)||/(entry|settings-window)\.mjs$/.test(d.url)}));
 const win=new BrowserWindow({show:false,width:1180,height:560,frame:false,webPreferences:{offscreen:true,backgroundThrottling:false}});
 const wc=win.webContents;
 const evaluate=(fn,...args)=>wc.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')');
 const capture=async label=>{
  await evaluate(async()=>{await document.fonts.ready;});
  await wait(130);
  const row=await evaluate(measure);data.push({label,...row});
  const zoom=wc.getZoomFactor();
  const shot=await wc.capturePage({x:0,y:0,width:Math.round(row.width*zoom),height:Math.ceil(row.bar.h*zoom)},{stayAwake:true});
  assert(!shot.isEmpty());fs.writeFileSync(path.join(out,label+'.png'),shot.toPNG());
  console.log(label,row.width,row.mark?.w,row.glyph?.w,row.title?.x,row.title?.w,row.controls.at(-1).x);
  return row;
 };
 await win.loadFile(path.join(root,'index.html'));
 await evaluate(async()=>{
  const {mountProgramIcon}=await import('./program-icons.mjs');
  const nav=document.querySelector('#desktop-dock'),code=document.querySelector('#dock-code'),title=document.querySelector('#route-title');
  nav.replaceChildren(code,title);mountProgramIcon(code,'code');code.setAttribute('aria-current','page');title.textContent='Code';
  document.body.dataset.land='ring';document.querySelector('#status-anchor').dataset.ready='true';
 });
 const reference=await capture('os');
 await win.loadFile(path.join(root,'settings-window.html'));
 await evaluate(async()=>{
  const {createModuleTitlebar}=await import('./module-titlebar.mjs');
  const {setupStatusIndicators}=await import('./session-status.mjs');
  const mark=document.querySelector('.module-mark');
  window.brand=createModuleTitlebar();
  window.clicked=0;mark.onclick=()=>window.clicked++;mark.setAttribute('aria-label','展开或折叠对话');
  window.brand.bindAction();
  document.getElementById('session-indicators').hidden=false;
  const status=setupStatusIndicators();
  status.update({scope:'test',title:'当前会话',model:'Example model',usage:{input_tokens:512},context:{}});
 });
 const update=value=>evaluate(value=>{
  if(value.kind)document.querySelector('#session-indicators').hidden=['contacts','conversation'].includes(value.kind);
  window.brand.update(value);
 },value);
 const checks=[];
 const check=(row,passive=false)=>{
  const center=b=>Math.abs(b.y+b.h/2-row.bar.h/2)<0.7;
  assert.equal(row.bar.h,48);
  assert.equal(row.bar.region,'drag');
  assert(row.mark&&row.glyph&&row.title&&row.title.w>0,'visible icon + title');
  assert(row.spacer.w>=24&&row.spacer.region==='drag','drag region');
  assert.equal(row.mark.region,passive?'drag':'no-drag');
  assert.equal(row.mark.hit,!passive);
  assert(row.title.x>=row.mark.x+row.mark.w);
  assert(row.spacer.x>=row.title.x+row.title.w-.2);
  assert(row.controls.length===4);
  for(const b of [row.mark,row.glyph,row.title,...row.controls])assert(center(b),'unaligned '+JSON.stringify(b));
  for(const b of row.controls)assert(b.hit&&b.region==='no-drag'&&b.x+b.w<=row.width,b.id+' clipped');
 };
 for(const id of new Set([...MODULES.filter(m=>m.detachable!==false).map(m=>m.id),'conversation','operations','servers','center','updates'])){
  const name=identities[id]?.name||'测试私聊';
  await update({kind:id,title:name,barHeight:48,chatTarget:null,session_scope:null});
  const row=await capture(id);
  const passive=id==='conversation'||id==='contacts';
  checks.push([row,passive]);
  const action=await evaluate(()=>{
   const mark=document.querySelector('.module-mark'),before=window.clicked;
   mark.click();
   return {id:mark.dataset.programIcon,active:!mark.disabled&&!!mark.ariaLabel,clicked:window.clicked>before};
  });
  assert.deepEqual(action,{id:passive?'contacts':id,active:!passive,clicked:!passive});
  if(id==='code'){
   for(const [key,fields] of [['mark',['x','w','h','ink','background','ring']],['title',['x','size','weight','font','ink']],['glyph',['stroke','w','h']]]){
    for(const field of fields)assert.equal(row[key][field],reference[key][field],key+'.'+field);
   }
   for(const button of row.controls.slice(1)){
    const osButton=reference.controls.find(c=>c.id===button.id);
    for(const key of ['x','w','h','ink'])assert.equal(button[key],osButton[key],button.id+'.'+key);
   }
   await evaluate(async()=>{
    const {setupDockAgents}=await import('./dock-agents.mjs');
    const mark=document.querySelector('.module-mark');
    window.faces=setupDockAgents({},{targets:{workspace:mark}});
    window.faces.program({contact:{program:'workspace',name:'Mira'},session:{state:'running'}});
   });
   await wait(350);
   const working=await capture('code-working');
   assert.equal(working.title.x,row.title.x);
   assert(await evaluate(()=>{
    const mark=document.querySelector('.module-mark'),face=mark.querySelector('.dock-agent');
    const a=mark.getBoundingClientRect(),b=face.getBoundingClientRect();
    window.faces.close();
    return b.width>0&&Math.abs((b.x+b.width/2)-(a.x+a.width/2))<.6&&Math.abs((b.y+b.height/2)-(a.y+a.height/2))<.6;
   }));
  }
 }
 await evaluate(()=>{
  document.querySelector('#module-bell').hidden=false;document.querySelector('#account-status').hidden=false;
 });
 const title='Aieyra 设计共创交流小组 · '+ '跨语言长名称演示 '.repeat(6);
 await update({kind:'contacts',title,chatTarget:{kind:'group'},session_scope:{kind:'group'}});
 for(const width of [900,680,520,420,360]){
  win.setContentSize(width,520);await wait(150);
  const row=await capture('group-'+width);
  assert.equal(row.text,title);assert(row.title.clip&&row.title.overflow==='ellipsis');checks.push([row,true]);
 }
 await update({kind:'contacts',chatTarget:null,session_scope:{kind:'growth'}});
 assert.equal(await evaluate(()=>document.querySelector('.module-mark').disabled),true);
 await update({session_scope:null,title:'Aieyra 联系人'});
 assert.equal(await evaluate(()=>document.querySelector('.module-mark').disabled),true);
 await update({kind:'code',title:'Aieyra 编程'});
 checks.push([await capture('code-narrow'),false]);
 await update({desk:true,barHeight:52});
 assert.equal(await evaluate(()=>document.querySelector('#module-dock').hidden),true);
 const changed=await capture('height');
 assert.equal(changed.bar.h,52);
 await update({desk:false,barHeight:48});
 assert.equal(await evaluate(()=>document.querySelector('#module-dock').hidden),false);
 win.setContentSize(900,520);wc.setZoomFactor(1.25);
 await wait(180);
 checks.push([await capture('code-zoom'),false]);
 // Boot the actual detached directory and private-chat titlebar module
 // with isolated window actions. It must never request a personal agent.
 wc.setZoomFactor(1);win.setContentSize(520,520);
 for(const kind of ['contacts','conversation']){
  await win.loadFile(path.join(root,'settings-window.html'));
  const calls=await evaluate(async kind=>{
   const calls=[],noop=()=>{},reply=async()=>({ok:true});
   window.aieyraExtension={
    describe:async()=>({kind,title:kind==='contacts'?'Aieyra 联系人':'私聊测试',barHeight:48}),
    onState:()=>noop,profile:reply,appearance:reply,
    systemMessage:()=>calls.push('error'),program:()=>calls.push('agent'),
    ...Object.fromEntries(['dock','minimizeWindow','toggleMaximize','closeWindow'].map(name=>[name,async()=>{calls.push(name);return {ok:true};}]))
   };
   await import('./settings-window.mjs?hidden-test');
   await new Promise(resolve=>setTimeout(resolve,80));
   const mark=document.querySelector('.module-mark');
   mark.focus();mark.click();
   if(document.activeElement===mark||!mark.disabled||!document.getElementById('session-indicators').hidden)calls.push('invalid-mark');
   for(const b of document.querySelectorAll('.window-controls button')){
    b.focus();if(!b.ariaLabel||document.activeElement!==b)calls.push('inaccessible');
    b.click();
   }
   return calls;
  },kind);
  assert.deepEqual(calls,['dock','minimizeWindow','toggleMaximize','closeWindow']);
  checks.push([await capture(kind+'-entry'),true]);
 }
 assert(!win.isVisible());
 fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify(data,null,2));
 for(const [row,passive] of checks)check(row,passive);
 console.log('PASS hidden OS and program shell titlebars, narrow layouts, hit testing, passive conversations and configurable inset');
 win.destroy();
}
app.whenReady().then(run).then(()=>app.exit(0),err=>{console.error(err);app.exit(1);});
