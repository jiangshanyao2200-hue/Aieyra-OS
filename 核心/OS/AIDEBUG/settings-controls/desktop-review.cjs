'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {BrowserWindow,webContents,screen}=require('electron');
const {evaluate,waitFor,configureModel}=require('../desktop-wire.cjs');
const {checkMaterial,checkTextBackdrop}=require('./topbar-material.cjs');
const {openApp,openSection,pointClick}=require('../program-navigation.cjs');

module.exports=async function({home,extensions,moduleRuntime,officialAccount,codingProgram,core,config,folder,report,save}){
 const owner=BrowserWindow.fromWebContents(home)||BrowserWindow.getAllWindows().find(w=>w.contentView.children.some(c=>c.webContents===home));
 const phase=name=>{report.phase=name;save();};
 const record=(control,result)=>{report.actions.push({control,result});save();};
 const wait=(wc,label,fn,arg)=>waitFor(label,()=>evaluate(wc,fn,arg),12000);
 async function openProgram(id,tab){
  await button(home,tab);await waitFor(id+' open',()=>extensions.contents(id),10000);
  await extensions.ready(id);return extensions.contents(id);
 }
 const button=(wc,id)=>evaluate(wc,id=>document.getElementById(id).click(),id);
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 async function shot(wc,name){const image=await wc.capturePage(undefined,{stayAwake:true});assert(!image.isEmpty());fs.writeFileSync(path.join(folder,name+'.png'),image.toPNG());}
 async function backdrop(wc,selector,name){
  const {image,before,after}=await checkTextBackdrop(wc,selector);
  record(name+' text backdrop',{before,after});fs.writeFileSync(path.join(folder,name+'.png'),image.toPNG());
 }
 const state={ok:true,signedIn:true,user:{id:'sample',name:'Eyra',group:'Official',quota:31726115000,usedQuota:26832845000,requestCount:123456789},verifiedAt:Date.now()};
 const status=officialAccount.status,refresh=officialAccount.refresh;
 try{
  phase('account');
  officialAccount.status=()=>state;officialAccount.refresh=async()=>state;
  home.send('workspace:accountChanged',state);
  owner.setMinimumSize(440,480);
  owner.show();owner.focus();home.focus();
  for(const width of [1180,460]){
   owner.setSize(width,750);
   await wait(home,'avatar',()=>document.getElementById('account-status')?.checkVisibility());
   let releaseRefresh;officialAccount.refresh=()=>new Promise(resolve=>{releaseRefresh=resolve;});
   await button(home,'account-status');
   await delay(230);
   const menuWindow=()=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/surface-menu.html')&&w.isVisible());
   assert(!menuWindow(),'a click alone opened the account card');
   const baseline=await evaluate(home,()=>document.getElementById('status-anchor').getBoundingClientRect().bottom);
   const origin=owner.getContentBounds(),zoom=home.getZoomFactor();
   const avatar=await evaluate(home,()=>{const r=document.getElementById('account-status').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
   // A separate Windows desktop has no physical pointing device. Supply its
   // cursor position while driving the real Electron mouse event/hover window.
   const getCursor=screen.getCursorScreenPoint,isFocused=owner.isFocused;
   screen.getCursorScreenPoint=()=>({x:origin.x+avatar.x*zoom,y:origin.y+avatar.y*zoom});
   owner.isFocused=()=>true;
   try{
   await evaluate(home,()=>document.getElementById('account-status').dispatchEvent(new PointerEvent('pointerenter',{pointerType:'mouse'})));
   const popup=await waitFor('account window',menuWindow,10000);
   const read=()=>evaluate(popup.webContents,()=>{
    const root=document.querySelector('.account-panel');
    if(!root||getComputedStyle(root).opacity!=='1')return null;
    return {buttons:root.querySelectorAll('button,footer,a').length,values:[...root.querySelectorAll('dd')].map(el=>{
     const range=document.createRange();range.selectNodeContents(el);
     const rect=range.getBoundingClientRect(),label=el.previousElementSibling.getBoundingClientRect();
     return {text:el.textContent,lines:range.getClientRects().length,inside:rect.right<=root.getBoundingClientRect().right&&rect.left>=label.right,font:getComputedStyle(el).fontSize};
    })};
   });
   const card=await waitFor('rendered balances',read,6000);
   assert.deepEqual(card.values.map(v=>v.text),['$63452.23','$53665.69','123,456,789']);
   assert.equal(card.buttons,0);assert(card.values.every(v=>v.lines===1&&v.inside));
   const top=popup.getBounds().y-origin.y;
   assert(Math.abs(top-baseline*zoom)<=1,'account card below the titlebar');
   if(report.part==='topbar')record('account material '+width,await checkMaterial(home,popup.webContents,'.account-panel',popup));
   if(report.part==='topbar')await backdrop(popup.webContents,'.account-panel','account-'+width);else await shot(popup.webContents,'account-'+width);
   record('account '+width,{...card,top,baseline,zoom,clickClosed:true});
   state.user.quota=6172839450617250;releaseRefresh(state);
   const refreshed=await waitFor('larger live balance',async()=>{const c=await read();return c?.values[0].text==='$12345678901.23'&&c;},4000);
   assert(refreshed.values.every(v=>v.lines===1&&v.inside));record('account refresh '+width,refreshed);
   state.user.quota=31726115000;
   await evaluate(popup.webContents,()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
   await waitFor('dismiss account',()=>!popup.isVisible(),4000);
   }finally{screen.getCursorScreenPoint=getCursor;owner.isFocused=isFocused;}
   const hoverIds=['model-display','usage-anchor'];
   if(report.part==='topbar'&&width===1180)hoverIds.push('dock-coding');
   for(const id of hoverIds){
    await evaluate(home,id=>document.getElementById(id).dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'})),id);
    const tip=await waitFor('topbar hover '+id,async()=>{
     const win=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/tooltip.html')&&w.isVisible()&&w.getOpacity()>.9);
     return win&&await evaluate(win.webContents,id=>{const n=document.getElementById('tip');return n.hasAttribute('data-topbar-tip')&&(id==='dock-coding'?n.classList.contains('program-preview'):id==='usage-anchor'?!!n.querySelector('dl'):!n.querySelector('dl'));},id)&&win;
    },6000);
    const top=tip.getBounds().y-origin.y;assert(Math.abs(top-baseline*zoom)<=1);
    if(report.part==='topbar')record(id+' material '+width,await checkMaterial(home,tip.webContents,'#tip',tip));
    const text=await evaluate(tip.webContents,()=>document.getElementById('tip').innerText);
    if(id==='dock-coding')assert.match(text,/点击在主窗口中查看/);
    record(id+' '+width,{top,baseline,zoom,text});
   }
   home.sendInputEvent({type:'mouseMove',x:20,y:110});
   if(report.part==='topbar'){
    if(width===1180)configureModel(config,18765,{models:['desk-chat','desk-code']});
    await button(home,'model-display');
    const models=await waitFor('session model dropdown',async()=>{
     const win=menuWindow();return win&&await evaluate(win.webContents,()=>!!document.querySelector('.ui-topbar-menu [role=menuitemradio],.ui-topbar-menu button'))&&win;
    },6000);
    const top=models.getBounds().y-origin.y;assert(Math.abs(top-baseline*zoom)<=1);
    record('model menu '+width,{top,baseline,zoom,material:await checkMaterial(home,models.webContents,'.ui-topbar-menu',models)});
    const labels=await evaluate(models.webContents,()=>[...document.querySelectorAll('[role=menuitemradio]')].map(e=>e.textContent));
    assert(labels.some(t=>t.includes('desk-chat'))&&labels.some(t=>t.includes('desk-code')),'missing selectable models '+labels.join(','));
    await backdrop(models.webContents,'.ui-topbar-menu','models-'+width);
    await evaluate(models.webContents,()=>[...document.querySelectorAll('[role=menuitemradio]')].at(-1).dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'})));
    const detail=await waitFor('native detail for model in list',async()=>{
     const win=models.getChildWindows().find(w=>w.isVisible()&&w.getOpacity()>.9);
     return win&&await evaluate(win.webContents,()=>{const n=document.querySelector('#tip[data-topbar-tip=menu].model-hover');return n&&getComputedStyle(n).opacity==='1'&&n.innerText.includes('desk-code');})&&win;
    },6000);
    const menuBounds=models.getBounds(),detailBounds=detail.getBounds(),edge=(r,k)=>r[k]+r[k==='x'?'width':'height'];
    record('model details '+width,{labels,menuBounds,detailBounds,material:await checkMaterial(home,detail.webContents,'#tip',detail)});
    assert(detailBounds.x>=edge(menuBounds,'x')||edge(detailBounds,'x')<=menuBounds.x||detailBounds.y>=edge(menuBounds,'y')||edge(detailBounds,'y')<=menuBounds.y,'detail hides model list '+JSON.stringify({menuBounds,detailBounds}));
    await backdrop(detail.webContents,'#tip','model-detail-'+width);
    await evaluate(models.webContents,()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
    await waitFor('dismiss session model dropdown',()=>!models.isVisible(),4000);
    await button(home,'dock-apps');
    const apps=await waitFor('application dropdown',async()=>{
     const win=menuWindow();return win&&await evaluate(win.webContents,()=>!!document.querySelector('.apps-panel .apps-open'))&&win;
    },6000);
    const appTop=apps.getBounds().y-origin.y;assert(Math.abs(appTop-baseline*zoom)<=1);
    record('app menu '+width,{top:appTop,baseline,zoom,material:await checkMaterial(home,apps.webContents,'.apps-panel',apps)});
    const rows=await evaluate(apps.webContents,()=>[...document.querySelectorAll('.apps-text small')].map(e=>({id:e.closest('.apps-open').id,text:e.innerText,fits:e.scrollWidth<=e.clientWidth})));
    record('apps copy '+width,{rows});
    assert.deepEqual(rows.filter(row=>row.id.startsWith('apps-open-module-')).map(row=>row.id.slice('apps-open-module-'.length)),['coding','browser','link','center','settings']);
    assert(rows.every(row=>row.fits&&row.text),'app descriptions should fit');
    await backdrop(apps.webContents,'.apps-panel','apps-'+width);
    if(width===460){
     for(const wc of [home,apps.webContents]){
      wc.debugger.attach('1.3');
      await wc.debugger.sendCommand('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-transparency',value:'reduce'}]});
     }
     try{
      const reduced=await waitFor('reduced transparency',async()=>{
       const m=await checkMaterial(home,apps.webContents,'.apps-panel',apps);return m.filter==='none'&&m;
      });record('reduced transparency',reduced);
     }finally{for(const wc of [home,apps.webContents])wc.debugger.detach();}
    }
    await evaluate(apps.webContents,()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
    await waitFor('dismiss apps',()=>!apps.isVisible(),4000);
   }
  }
 }finally{officialAccount.status=status;officialAccount.refresh=refresh;home.send('workspace:accountChanged',status());}
 if(report.part==='topbar'){
  await evaluate(home,()=>window.aieyra.systemMessage({text:'顶栏位置验收',kind:'perception'}));
  await wait(home,'bell',()=>document.getElementById('system-bubble')?.checkVisibility());
  await button(home,'system-bubble');
  const geometry=await wait(home,'opened system menu',()=>{const p=document.getElementById('system-popover');return p.checkVisibility()&&{menuTop:parseFloat(p.style.top),barBottom:document.getElementById('status-anchor').getBoundingClientRect().bottom};});
  assert(Math.abs(geometry.menuTop-geometry.barBottom)<=1);record('system menu',{...geometry,material:await checkMaterial(home,home,'#system-popover')});return;
 }
 owner.setSize(1180,750);await delay(200);
 phase('drawer');
 const drawer=await evaluate(home,async()=>{
  const button=document.getElementById('dock-sessions'),rail=document.getElementById('status-rail'),screen=document.getElementById('screen');
  const frames=n=>new Promise(resolve=>{function step(){if(--n<=0)resolve();else requestAnimationFrame(step);}requestAnimationFrame(step);});
  if(button.getAttribute('aria-expanded')==='true'){button.click();await frames(35);}
  const baseline=rail.getBoundingClientRect().right,screenLeft=screen.getBoundingClientRect().left;
  let offset=0,drift=0,travel=0;
  for(const count of [4,5,35,35]){
   button.click();
   for(let i=0;i<count||((count===35)&&document.body.classList.contains('workspace-sliding'));i++){
    await frames(1);offset=screen.getBoundingClientRect().left-screenLeft;
    drift=Math.max(drift,Math.abs(rail.getBoundingClientRect().right-baseline-offset));travel=Math.max(travel,offset);
   }
  }
  return {expanded:button.getAttribute('aria-expanded'),offset,travel,drift};
 });
 assert.equal(drawer.expanded,'false');assert(Math.abs(drawer.offset)<1&&drawer.travel>1&&drawer.drift<1,JSON.stringify(drawer));record('rapid drawer reversal',drawer);
 phase('home history');
 const portrait=wc=>evaluate(wc,()=>{
  const node=[...document.querySelectorAll('.chat-layer-avatar,#eyra-trigger,#chat-scroll .role-ring')].find(n=>n.checkVisibility());
  if(!node)return false;
  node.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,detail:2}));return true;
 });
 assert(await portrait(home));
 await wait(home,'home history',()=>document.querySelector('section#panel')?.checkVisibility()&&!document.querySelector('dialog[open]'));
 await shot(home,'home-history');await button(home,'close-panel');
 await wait(home,'home after history',()=>document.body.dataset.view==='home');record('Eyra history page and return',true);
 const http=require('node:http'),server=http.createServer(async(req,res)=>{
  for await(const chunk of req){}
  res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id:'history',object:'chat.completion',model:'wire-fixture',choices:[{index:0,message:{role:'assistant',content:'已收到历史测试。'},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:4}}));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 configureModel(config,server.address().port);
 phase('Coding');
 const service=codingProgram(),originalUser=service.user;
 let releaseDetails,readingTerminal=false;
 const gate=new Promise(resolve=>{releaseDetails=resolve;});
 service.user=async function(args){
  if(args.action==='terminal')readingTerminal=true;
  if(args.action==='terminal'||args.action==='avatar')await gate;
  return originalUser.call(this,args);
 };
 try{
 const coding=await openProgram('coding','dock-coding');
 await waitFor('first Coding terminal read',()=>readingTerminal,12000);
 const target=await wait(coding,'Cota portrait before terminal history loads',()=>{
  for(const ring of document.querySelectorAll('.chat-layer-avatar .role-ring,#chat-scroll .role-ring')){
   const rect=ring.getBoundingClientRect(),x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+rect.height/2);
   if(ring.dataset.role==='execution'&&ring.contains(document.elementFromPoint(x,y)))return {x,y};
  }
  return null;
 });
 assert.equal(await evaluate(coding,()=>!!document.querySelector('.project-start-actions,.project-tree,.project-view')),false);
 for(const clickCount of [1,2]){
  coding.sendInputEvent({type:'mouseDown',button:'left',clickCount,...target});
  coding.sendInputEvent({type:'mouseUp',button:'left',clickCount,...target});
  if(clickCount===1)await delay(90);
 }
 await wait(coding,'Cota history',()=>document.querySelector('.agent-history-page')?.checkVisibility()&&document.querySelector('.agent-history-page h2')?.textContent.includes('Cota'));
 record('Cota history opens while terminal and member avatar are pending',true);
 await shot(coding,'coding-history');await evaluate(coding,()=>document.querySelector('.agent-history-page button').click());record('Coding history and return',true);
 }finally{service.user=originalUser;releaseDetails();}
 phase('contacts');
 await openApp(home,'center');await extensions.ready('center');
 const contacts=home;
 if(await evaluate(home,()=>document.querySelector('#dock-sessions').getAttribute('aria-expanded')!=='true'))await pointClick(home,'#dock-sessions');
 await pointClick(home,'#sd-tab-people');
 await wait(contacts,'contact list',()=>document.querySelector('.sd-person-open')?.checkVisibility());
 const controls=await evaluate(contacts,()=>[...document.querySelectorAll('button')].filter(n=>n.checkVisibility()&&/新建群聊|新建联系人|创建联系人|创建群聊/.test(n.title+' '+n.textContent+' '+n.getAttribute('aria-label'))).length);
 assert.equal(controls,0);
 const rejected=await evaluate(home,()=>window.aieyra.conversation({action:'create'}));
 assert.equal(rejected.ok,false);assert.match(rejected.error,/联系人资料/);
 record('legacy direct session creation unavailable',true);
 await pointClick(home,'#dock-sessions');
 phase('settings agent');
 await openProgram('settings','api-bubble');
 const portal=await waitFor('settings portrait',async()=>{
  for(const wc of webContents.getAllWebContents().filter(w=>w.getURL().endsWith('/folded-overlay.html'))){
   if(await evaluate(wc,()=>document.body.dataset.programPage==='settings'&&document.body.dataset.portalPresented==='true'))return wc;
  }
 },12000);
 assert(await portrait(portal));
 const page=await wait(portal,'settings history',()=>{const el=document.querySelector('.agent-history-page');return el?.checkVisibility()&&{title:el.querySelector('h2')?.textContent,width:innerWidth,height:innerHeight};});
 assert(page.width>450&&page.height>350);await shot(portal,'settings-history');record('settings agent history from avatar',page);
 await evaluate(portal,()=>document.querySelector('.agent-history-page button').click());
 phase('private history');
  const model=require('../../Client/Desktop/src/config.cjs').load(config).settings.matrix_profile;
  const chat=p=>core('workspace.conversation',p);
  const person=await chat({action:'contact_create',request_id:'review-contact',name:'小岚',model_id:model});
  const id=person.sessions[0].id;
  const group=await chat({action:'group_create',request_id:'review-group',name:'工作组',members:[person.id],host_contact:person.id});assert(group.id);
  const sent=await chat({action:'send',id,request_id:'review-turn',message:'私聊记录核对'});assert.notEqual(sent?.ok,false);
  await waitFor('persisted reply',async()=>{const r=await chat({action:'history',id,page:1});return r.entries?.some(v=>v.text?.includes('已收到历史测试'));},20000);
  await evaluate(home,id=>window.aieyra.conversationOpen({id}),id);
  const key='conversation:'+id,privatePage=await waitFor('private chat',()=>extensions.contents(key));await extensions.ready(key);
  await wait(privatePage,'private composer',()=>document.querySelector('#message')&&!document.querySelector('#message').disabled);
  await evaluate(privatePage,()=>{const n=document.querySelector('#message');n.value='草稿保留';n.dispatchEvent(new Event('input',{bubbles:true}));});
  for(const detached of [false,true]){
   if(detached){await evaluate(home,id=>window.aieyra.conversationOpen({id,detached:true}),id);await waitFor('detached chat',()=>extensions.window(key)?.host);}
   await wait(privatePage,'existing private chat avatar',()=>[...document.querySelectorAll('#conversation-messages .chat-entry:not(.user) .role-ring,.chat-layer-avatar')].some(n=>n.checkVisibility()));
   await evaluate(privatePage,()=>[...document.querySelectorAll('#conversation-messages .chat-entry:not(.user) .role-ring,.chat-layer-avatar')].find(n=>n.checkVisibility()).dispatchEvent(new MouseEvent('dblclick',{bubbles:true,detail:2})));
   const result=await wait(privatePage,'archived message',()=>{const page=document.querySelector('.agent-history-page');return page?.checkVisibility()&&page.innerText.includes('私聊记录核对')&&page.innerText.includes('已收到历史测试')&&page.querySelector('h2').textContent;});
   assert(result.includes('小岚'));await evaluate(privatePage,()=>document.querySelector('.agent-history-page button').click());assert.equal(await evaluate(privatePage,()=>document.querySelector('#message').value),'草稿保留');record('private history '+(detached?'detached':'attached'),result);
  }
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
 phase('complete');
};
