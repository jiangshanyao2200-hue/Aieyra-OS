// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: test; fs; deferred; settle; picture; fixture
// Impact: python -B scripts/code-atlas.py show Client/Desktop/test/browser-lifecycle104.test.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{EventEmitter}=require('node:events');
const {pathToFileURL}=require('node:url');
const {createBrowserRuntime}=require('../../../Program/official/browser/service/browser-runtime.cjs');
const defaultSite='https://browser.test/';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const picture=name=>({isEmpty:()=>false,getSize:()=>({width:640,height:400}),toDataURL:()=>name});

// The production runtime owns the queue, tab map, profiles and capture dispatch.
// Only native Electron boundaries are replaced, so delayed promises can be
// released at deterministic cancellation and navigation boundaries.
function fixture(t){
 const storage=fs.mkdtempSync(path.join(os.tmpdir(),'browser-lifecycle104-'));
 const groups=[],views=[],ipcMain=new EventEmitter(),navigations=[],commandsAfterClose=[];let nextBlankGate=null;
 class Contents extends EventEmitter{
  constructor(){super();this.dead=false;this.location='about:blank';this.sent=[];this.mainFrame={url:''};this.zoom=1;
   this.navigationHistory={canGoBack:()=>false,canGoForward:()=>false};this.debugger=new EventEmitter();
   Object.assign(this.debugger,{isAttached:()=>true,attach(){},sendCommand:async(method,args)=>{
    if(this.dead){commandsAfterClose.push(method);throw Error('protocol after close');}
    if(method==='Page.getFrameTree')return {frameTree:{frame:{id:'frame',url:this.location}}};
    if(method==='Page.createIsolatedWorld')return {executionContextId:1};
    if(method==='Runtime.evaluate')return {result:{value:args.expression.includes('function observe(')?{elements:[],total:0,text:''}:null}};
    return {};
   }});
  }
  isDestroyed(){return this.dead;}
  close(){if(!this.dead){this.dead=true;this.emit('destroyed');}}
  send(name,value){if(this.dead)throw Error('native contents destroyed');this.sent.push({name,value});}
  setWindowOpenHandler(){} setZoomFactor(z){this.zoom=z;}getZoomFactor(){return this.zoom;}focus(){}
  getTitle(){return this.location;}getURL(){return this.location;}isLoadingMainFrame(){return !!this.loading;}
  async loadFile(){return undefined;}
  async loadURL(url){if(this.dead)throw Error('load after close');navigations.push(url);this.loading=true;this.emit('did-start-navigation',{},url,false,true);if(url==='about:blank'&&nextBlankGate){const gate=nextBlankGate;nextBlankGate=null;await gate.promise;}this.location=url;this.loading=false;this.emit('did-stop-loading');}
  async capturePage(){return picture(this.location);}
 }
 class View{
  constructor(options){this.webContents=new Contents();this.webContents.session=options?.webPreferences?.session;this.bounds={x:0,y:0,width:640,height:500};this.children=[];views.push(this);}
  setBackgroundColor(){}setVisible(v){this.visible=v;}setBounds(b){this.bounds={...b};}getBounds(){return {...this.bounds};}
  addChildView(v){this.children=this.children.filter(x=>x!==v);this.children.push(v);}removeChildView(v){this.children=this.children.filter(x=>x!==v);}
 }
 class Window extends EventEmitter{
  constructor(){super();this.webContents=new Contents();this.aieyraPresentation='interactive';}
  isDestroyed(){return false;}isVisible(){return true;}isFocused(){return false;}showInactive(){}
 }
 const cookieEvents=[],sessions=new Map();
 const browserSession=id=>{
  if(!sessions.has(id))sessions.set(id,Object.assign(new EventEmitter(),{getUserAgent:()=> 'Chrome/130.0',setUserAgent(){},setPermissionCheckHandler(){},setPermissionRequestHandler(){},async clearStorageData(options){cookieEvents.push([id,options]);},cookies:{async flushStore(){cookieEvents.push([id,'flush']);}}}));
  return sessions.get(id);
 };
 const sessionValue=browserSession('default-session');
 const runtime=createBrowserRuntime({storage,defaultSite,preloadDir:storage,interfaceConfig:{},atomicWriteJson:(p,v)=>fs.writeFileSync(p,JSON.stringify(v)),
  electron:{app:new EventEmitter(),WebContentsView:View,BrowserWindow:Window,ipcMain,session:{defaultSession:sessionValue,fromPath:p=>browserSession(path.basename(p))},shell:{},Menu:{}},
  presentation:{mode:()=> 'interactive',apply(){}},zoomService:{forConfig:()=>({attach(){},input(){}})},
  mount(){const win=new Window(),shell=new Contents(),container=new View();shell.mainFrame.url=pathToFileURL(require.resolve('../../../Program/official/browser/ui/browser-shell.html')).href+'?embedded=1';const group={win,shell,container,embedded:true,ready:Promise.resolve(),dispose(){shell.close();},visible:()=>true};groups.push(group);return group;}
 });
 t.after(async()=>{await runtime.close();fs.rmSync(storage,{recursive:true,force:true});});
 const dispatch=(group,name,value)=>ipcMain.emit(name,{sender:group.shell,senderFrame:group.shell.mainFrame},value);
 return {runtime,groups,views,navigations,storage,dispatch,commandsAfterClose,cookieEvents,holdNextBlank:gate=>{nextBlankGate=gate;},
  command:(g,a)=>dispatch(g,'agent-browser:command',a),
  overlay:(g,on=true)=>dispatch(g,'agent-browser:layout',{top:96,bottom:32,right:0,overlay:on}),
  page:()=>views.filter(v=>v.webContents.getURL().startsWith('http')).at(-1)?.webContents,
  images:g=>g.shell.sent.filter(x=>x.name==='agent-browser:backdrop').map(x=>x.value?.data??x.value)
 };
}

test('the browser uses its supplied site for first, new and replacement tabs in the same window',async t=>{
 const f=fixture(t),owner='program/browser';
 const first=await f.runtime.user(owner,{action:'open'});
 const group=f.groups[0],page=f.page();
 assert.equal(page.getURL(),defaultSite);
 f.command(group,{action:'new_tab'});
 await group.humanQueue;
 const second=group.active;
 assert.notEqual(second,first.tab_id);
 assert.equal(f.page().getURL(),defaultSite);
 f.command(group,{action:'close',tab_id:second});
 await group.humanQueue;
 assert.equal(group.active,first.tab_id);
 f.command(group,{action:'close',tab_id:first.tab_id});
 await group.humanQueue;
 assert.equal(f.groups.length,1);
 assert.equal(f.runtime.status().count,1);
 assert.equal(f.runtime.status().groups[0].id,group.id);
 assert.notEqual(group.active,first.tab_id);
 assert.equal(page.isDestroyed(),true);
 assert.equal(f.page().getURL(),defaultSite);
 const visible=()=>f.views.find(view=>view.webContents===f.page()).visible;
 f.dispatch(group,'agent-browser:layout',{top:52,bottom:0,right:0,overlay:false,page:true});
 assert.equal(visible(),false);
 f.dispatch(group,'agent-browser:layout',{top:52,bottom:0,right:0,overlay:false,page:false});
 assert.equal(visible(),true);
});

test('mounted browser starts flush and only genuine active-page input renews an open toolbar',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});
 const g=f.groups[0],page=f.page();
 assert.equal(g.barOpen,false);assert.equal(g.chromeHeight,0);
 const events=()=>g.shell.sent.filter(v=>v.name==='agent-browser:toolbarActivity');
 page.emit('before-mouse-event',{}, {type:'mouseWheel'});assert.equal(events().length,0);
 g.mergedTitlebar=true;f.dispatch(g,'agent-browser:layout',{barOpen:true,top:44,bottom:0});
 page.emit('before-mouse-event',{}, {type:'mouseWheel'});
 assert.equal(events().length,1);assert.equal(typeof events()[0].value,'number');
 f.command(g,{action:'new_tab'});await g.humanQueue;
 page.emit('before-mouse-event',{}, {type:'mouseWheel'});assert.equal(events().length,1);
});

test('a mounted shell overlays its live tab, restores stacking, and slides one viewport',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});
 const group=f.groups[0],view=f.views.find(v=>v.webContents===f.page());
 group.shellView={webContents:group.shell};group.mergedTitlebar=true;
 f.overlay(group);await settle();
 assert.equal(view.visible,true);assert.equal(f.images(group).length,0);
 assert.equal(group.container.children.at(-2),group.shellView);assert.equal(group.container.children.at(-1),group.guard);
 f.overlay(group,false);assert.equal(group.container.children.at(-2),view);
 const sizes=[];
 for(const top of [44,29,12,0,16,41,44]){
  f.dispatch(group,'agent-browser:layout',{top,bottom:0,barMoving:true,barOpen:top>0,overlay:false});
  assert.equal(view.bounds.y,top);sizes.push(view.bounds.height);
 }
 assert.deepEqual([...new Set(sizes)],[500]);
 f.dispatch(group,'agent-browser:layout',{top:44,bottom:0,barMoving:false,overlay:false});
 assert.equal(view.bounds.height,456);
});
test('page search drops retired replies, wrong tab commands and late results after stop',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});
 const group=f.groups[0],wc=f.page(),args=[];
 wc.findInPage=(q,options)=>args.push([q,options.findNext]);
 wc.stopFindInPage=()=>{};
 const find=(query,next=false,tab_id=group.active)=>f.command(group,{action:'find_in_page',tab_id,query,next});
 find('A');find('B',true);find('B',true);find('wrong',true,'unknown');
 assert.deepEqual(args,[['A',true],['B',true],['B',false]]);
 const result=requestId=>wc.emit('found-in-page',{}, {requestId,matches:4,activeMatchOrdinal:2});
 const latest=()=>group.shell.sent.filter(m=>m.name==='agent-browser:state').at(-1).value.find;
 result(1);assert.equal(latest().matches,0);result(3);assert.equal(latest().matches,4);
 f.command(group,{action:'stop_find',tab_id:group.active});result(3);assert.equal(latest(),null);
});

test('download history includes older active transfers and prevents cross-profile shell cancellation',async t=>{
 const f=fixture(t);
 await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});const page=f.page();
 await f.runtime.user('owner',{action:'open',profile:'other',new_instance:true,url:'http://local.test/b'});
 const items=Array.from({length:7},(_,i)=>Object.assign(new EventEmitter(),{
  getFilename:()=>i+'.txt',getURL:()=> 'http://local.test/file',setSavePath(){},
  getReceivedBytes:()=>0,getTotalBytes:()=>1,cancel(){this.cancelled=true;this.emit('done',{},'cancelled');}
 }));
 for(const item of items.slice(0,6))page.session.emit('will-download',{},item,page);
 const otherPage=f.page();otherPage.session.emit('will-download',{},items[6],otherPage);
 const history=group=>group.shell.sent.filter(row=>row.name==='agent-browser:state').at(-1).value.downloads;
 assert.equal(history(f.groups[0]).length,6);assert.equal(history(f.groups[1]).length,1);
 const first=history(f.groups[0])[0].download_id;
 f.command(f.groups[1],{action:'download_cancel',download_id:first});await f.groups[1].humanQueue;
 assert.equal(items[0].cancelled,undefined);
 f.command(f.groups[0],{action:'download_cancel',download_id:first});await f.groups[0].humanQueue;
 assert.equal(items[0].cancelled,true);assert.equal(history(f.groups[0])[0].state,'cancelled');
});

test('cookie settings stay with the active owned identity and exit clears only opted-in cookies',async t=>{
 const f=fixture(t),a=await f.runtime.user('owner',{action:'open',url:'http://local.test/a'}),b=await f.runtime.user('owner',{action:'open',profile:'other',new_instance:true,url:'http://local.test/b'});
 const set=(owner,tab,settings,clear)=>f.runtime.user(owner,{action:'settings',tab_id:tab.tab_id,settings,...clear&&{clear_cookies:true}});
 await assert.rejects(set('wrong-owner',a,{},true),/Unknown tab/);
 await set('owner',a,{},true);
 assert.deepEqual(f.cookieEvents,[['agent-default',{storages:['cookies']}],['agent-default','flush']]);
 await assert.rejects(set('owner',b,{cookie_policy:'clear_on_exit'}),/Cookie 自动保存/);
 await f.runtime.close();
 assert.deepEqual(f.cookieEvents.slice(2),[]);
});

for(const shutdown of ['runtime','group','source-tab'])test('queued human new_tab does not outlive '+shutdown,async t=>{
 const f=fixture(t),first=await f.runtime.user('owner',{action:'open',url:'http://local.test/a'}),g=f.groups[0];
 if(shutdown==='source-tab')await f.runtime.user('owner',{action:'open',url:'http://local.test/b'});
 const gate=deferred();g.controlReady=gate.promise;
 f.command(g,{action:'new_tab'});await settle();
 const active=g.active,count=f.views.length;
 if(shutdown==='runtime')f.runtime.close();else if(shutdown==='group')f.runtime.closeGroup(g.id);else{
  f.command(g,{action:'close',tab_id:active});
  // Native page closure is independent of the command queue.
  f.views.find(v=>v.webContents.getURL()==='http://local.test/b').webContents.close();
 }
 gate.resolve();await g.humanQueue;
 assert.equal(f.views.length,count,'a retired command must not allocate native views');
 assert.equal(f.runtime.status().count,shutdown==='source-tab'?1:0);
 assert.equal(g.humanPending,0);
 assert.equal(f.navigations.includes(defaultSite),false,'no late homepage request');
 if(shutdown==='group'){
  const reopened=await f.runtime.user('owner',{action:'open',url:'http://local.test/reopened'});
  assert.notEqual(reopened.tab_id,first.tab_id);assert.equal(f.runtime.status().count,1);
 }
});

test('queued profile creation does not persist or open a profile after close',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});const g=f.groups[0],gate=deferred();g.controlReady=gate.promise;
 f.command(g,{action:'profile_create',profile:'late-profile',label:'Late'});await settle();f.runtime.close();gate.resolve();await g.humanQueue;
 assert.equal(fs.existsSync(path.join(f.storage,'profiles','late-profile.json')),false);assert.equal(f.runtime.status().count,0);
});

test('close during new tab initialization cancels later native setup and homepage navigation',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});const g=f.groups[0],gate=deferred();f.holdNextBlank(gate);
 f.command(g,{action:'new_tab'});await settle();assert.equal(f.runtime.status().count,2,'new tab initialization is actually in progress');
 f.runtime.closeGroup(g.id);gate.resolve();await g.humanQueue;
 assert.equal(f.runtime.status().count,0);assert.deepEqual(f.commandsAfterClose,[]);assert.equal(f.navigations.includes(defaultSite),false);assert.equal(g.humanPending,0);
});

test('overlay replaces a completed A capture when switching to B',async t=>{
 const f=fixture(t),a=await f.runtime.user('owner',{action:'open',url:'http://local.test/a'}),b=await f.runtime.user('owner',{action:'open',url:'http://local.test/b'}),g=f.groups[0];
 await f.runtime.user('owner',{action:'activate',tab_id:a.tab_id});f.overlay(g);await settle();assert.equal(f.images(g).at(-1),'http://local.test/a');
 await f.runtime.user('owner',{action:'activate',tab_id:b.tab_id});await settle();assert.equal(g.panelOverlay,true);assert.equal(f.images(g).at(-1),'http://local.test/b');
});

test('a late capture cannot cross tabs, navigation, viewport or overlay lifetime',async t=>{
 const f=fixture(t),a=await f.runtime.user('owner',{action:'open',url:'http://local.test/a'}),pageA=f.page(),b=await f.runtime.user('owner',{action:'open',url:'http://local.test/b'}),g=f.groups[0];
 const gate=deferred();pageA.capturePage=()=>gate.promise;
 await f.runtime.user('owner',{action:'activate',tab_id:a.tab_id});f.overlay(g);await settle();
 await f.runtime.user('owner',{action:'activate',tab_id:b.tab_id});await settle();gate.resolve(picture('stale-A'));await settle();
 assert.equal(f.images(g).includes('stale-A'),false);assert.equal(f.images(g).at(-1),'http://local.test/b');
 const pageB=f.page(),oldNavigation=deferred();pageB.capturePage=()=>oldNavigation.promise;
 f.overlay(g,false);f.overlay(g);await settle();
 pageB.loading=true;pageB.emit('did-start-navigation',{},'http://local.test/c',false,true);pageB.location='http://local.test/c';await settle();
 assert.equal(f.images(g).at(-1),null,'navigation removes the previous page immediately');
 pageB.capturePage=async()=>picture('current-C');pageB.loading=false;pageB.emit('did-stop-loading');oldNavigation.resolve(picture('stale-B'));await settle();
 assert.equal(f.images(g).includes('stale-B'),false);assert.equal(f.images(g).at(-1),'current-C');
 const oldViewport=deferred();pageB.capturePage=()=>oldViewport.promise;g.container.setBounds({width:600,height:500});g.relayout();await settle();
 pageB.capturePage=async()=>picture('resized-C');g.container.setBounds({width:520,height:500});g.relayout();await settle();oldViewport.resolve(picture('stale-size'));await settle();
 assert.equal(f.images(g).includes('stale-size'),false);assert.equal(f.images(g).at(-1),'resized-C');
 const closedOverlay=deferred();pageB.capturePage=()=>closedOverlay.promise;f.overlay(g,false);f.overlay(g);await settle();f.overlay(g,false);closedOverlay.resolve(picture('closed-overlay'));await settle();
 assert.equal(f.images(g).includes('closed-overlay'),false);assert.equal(f.images(g).at(-1),null);
});

test('resize bursts keep only one native capture in flight and render the latest viewport',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});const g=f.groups[0],page=f.page(),gate=deferred();let calls=0;
 page.capturePage=()=>{calls++;return calls===1?gate.promise:Promise.resolve(picture('latest-size'));};f.overlay(g);await settle();
 for(let width=600;width>=500;width-=10){g.container.setBounds({width,height:500});g.relayout();await settle();}
 assert.equal(calls,1,'resize cannot fan out screenshot work');gate.resolve(picture('obsolete-size'));await settle();
 assert.equal(calls,2);assert.equal(f.images(g).includes('obsolete-size'),false);assert.equal(f.images(g).at(-1),'latest-size');
});

test('closing a group discards its in-flight native screenshot before a clean reopen',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});const g=f.groups[0],gate=deferred();f.page().capturePage=()=>gate.promise;
 f.overlay(g);await settle();f.runtime.closeGroup(g.id);
 await f.runtime.user('owner',{action:'open',url:'http://local.test/reopened'});const next=f.groups.at(-1);f.overlay(next);await settle();gate.resolve(picture('retired-group'));await settle();
 assert.equal(f.images(g).includes('retired-group'),false);assert.equal(f.images(next).at(-1),'http://local.test/reopened');assert.equal(f.runtime.status().count,1);
});

test('navigation invalidates old pixels before Chromium updates its loading flag',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});const g=f.groups[0],page=f.page();f.overlay(g);await settle();
 let captures=0;page.capturePage=async()=>{captures++;return picture(page.location);};
 page.emit('did-start-navigation',{},'http://local.test/b',false,true);await settle();
 assert.equal(captures,0,'old document must not be captured under a new navigation identity');assert.equal(f.images(g).at(-1),null);
 page.location='http://local.test/b';page.emit('did-stop-loading');await settle();assert.equal(f.images(g).at(-1),'http://local.test/b');
 page.emit('did-start-navigation',{},'http://local.test/b#section',true,true);page.location='http://local.test/b#section';page.emit('did-navigate-in-page',{},page.location,true);await settle();
 assert.equal(f.images(g).at(-1),'http://local.test/b#section');
});

test('native page survives until its own painted backdrop, and returns immediately on close',async t=>{
 const f=fixture(t);await f.runtime.user('owner',{action:'open',url:'http://local.test/a'});
 const g=f.groups[0],view=f.views.find(v=>v.webContents===f.page());
 f.overlay(g);await settle();const identity=g.backdropIdentity;
 assert(identity);assert.equal(view.visible,true);
 f.dispatch(g,'agent-browser:backdrop-painted','old');assert.equal(view.visible,true);
 f.dispatch(g,'agent-browser:backdrop-painted',identity);assert.equal(view.visible,false);
 f.overlay(g,false);assert.equal(view.visible,true);
 f.dispatch(g,'agent-browser:backdrop-painted',identity);assert.equal(view.visible,true);
});

test('browser instances separate owners and require an explicit instance when a login profile has several',async t=>{
 const f=fixture(t),a=await f.runtime.execute('os-a',{action:'open',url:'http://local.test/a'}),b=await f.runtime.execute('os-b',{action:'open',url:'http://local.test/b'});
 assert.equal(a.ok,true);assert.equal(b.ok,true);assert.notEqual(a.group_id,b.group_id);
 const second=await f.runtime.execute('os-a',{action:'open',url:'http://local.test/c',new_instance:true});assert.equal(second.ok,true);assert.notEqual(second.group_id,a.group_id);
 const denied=await f.runtime.execute('os-b',{action:'open',url:'http://local.test/denied',group_id:a.group_id});assert.equal(denied.ok,false);assert.match(denied.error,/Unknown browser instance/);
 const ambiguous=await f.runtime.execute('os-a',{action:'open',url:'http://local.test/ambiguous'});assert.equal(ambiguous.ok,false);assert.match(ambiguous.error,/choose group_id/);
 for(let i=0;i<12;i++)assert.equal((await f.runtime.execute('os-a',{action:'open',url:'http://local.test/tab'+i,group_id:a.group_id})).ok,true);
 const tabs=await f.runtime.execute('os-a',{action:'tabs'});assert.equal(tabs.tabs.length,14);assert(tabs.tabs.every(v=>v.group_id!==b.group_id));
 const scoped=await f.runtime.execute('os-a',{action:'tabs',group_id:second.group_id});assert.equal(scoped.tabs.length,1);
});

test('a blocked navigation serializes its instance while another instance can continue',async t=>{
 const f=fixture(t),a=await f.runtime.execute('os-a',{action:'open',url:'http://local.test/a'}),b=await f.runtime.execute('os-a',{action:'open',url:'http://local.test/b',new_instance:true});
 const page=f.views.find(v=>v.webContents.getURL()==='http://local.test/a').webContents,gate=deferred(),entered=deferred(),original=page.loadURL.bind(page);
 page.loadURL=async url=>{if(url==='http://local.test/blocked'){entered.resolve();await gate.promise;}return original(url);};
 const blocked=f.runtime.execute('os-a',{action:'navigate',tab_id:a.tab_id,url:'http://local.test/blocked'});await entered.promise;
 let sameDone=false;const same=f.runtime.execute('os-a',{action:'snapshot',tab_id:a.tab_id}).then(v=>{sameDone=true;return v;});
 try{const other=await f.runtime.execute('os-a',{action:'snapshot',tab_id:b.tab_id});assert.equal(other.ok,true);assert.equal(sameDone,false);}finally{gate.resolve();}
 assert.equal((await blocked).ok,true);assert.equal((await same).ok,true);
});

test('Navi releases the old workspace before the next task lists tabs, without exposing manual data',async t=>{
 const f=fixture(t),owner='program/browser',url='https://browser.test/ledger',s=f.runtime;
 const call=(task,action,args={})=>s.executeNavi(owner,{action,...args},undefined,task);
 const manual=await s.user(owner,{action:'open',url});
 const first=await call('A','open',{url});
 assert.equal(first.ok,true,first.error);
 assert.equal(first.tabs.some(t=>t.tab_id===manual.tab_id),false);
 assert.equal(f.groups.length,1);assert.equal(s.status().count,2);
 assert.equal(first.fingerprint,undefined);
 const tab_id=first.tab_id;
 const {revision}=await call('A','snapshot',{tab_id});
 const created=await call('A','source_read',{tab_id,revision});
 assert.equal(created.ok,true,created.error);
 assert.equal(created.allowed,false);assert.equal(created.id,undefined);
 const shell=f.groups.at(-1).shell;
 const current=()=>shell.sent.findLast(r=>r.name==='agent-browser:state').value.plugin;
 assert.ok(current().development.id);
 await call('A','tabs');assert.ok(current().development.id);
 await call('B','tabs');assert.equal(current(),null);
 assert.equal((await call('B','source_patch',{tab_id,revision,value:'{}'})).ok,false);
 const fresh=await call('B','snapshot',{tab_id});
 assert.equal((await call('B','source_read',{tab_id,revision:fresh.revision})).allowed,false);
});
test('Navi pauses only its workspace, checks the handoff target and rejects stale actions',async t=>{
 const f=fixture(t),owner='program/browser',url='https://browser.test/verify',service=f.runtime;
 const run=(action,fields={})=>service.executeNavi(owner,{action,...fields},undefined,'job');
 const original=await run('open',{url});
 const reused=await run('open',{url});
 assert(reused.reused,reused.error);assert.equal(reused.tab_id,original.tab_id);
 const {tab_id,revision}=await run('open',{url,disposition:'new_tab'});
 assert(!(await run('handoff',{tab_id:original.tab_id,reason:'login'})).ok);
 assert(!(await run('handoff',{tab_id,reason:'bogus'})).ok);
 assert((await run('handoff',{tab_id,reason:'verification'})).handed_over);
 const group=f.groups.at(-1);
 assert.equal(group.control,'human');assert(!group.inputTimer);
 const state=group.shell.sent.findLast(r=>r.name==='agent-browser:state').value;
 assert.equal(state.activity.owner,'human');
 assert.doesNotMatch(JSON.stringify(state.activity),/browser.test/);
 assert.match((await run('open',{url})).error,/human_control/);
 assert.match((await run('snapshot',{tab_id})).error,/human_control/);
 assert.notEqual((await service.executeNavi('second',{action:'open',url},undefined,'other')).ok,false);
 await service.resume(owner);
 assert.match((await run('click',{tab_id,revision,element_id:'0'})).error,/snapshot_required/);
 assert((await run('snapshot',{tab_id})).ok);
});
test('Navi binds pages and cancellation to its own partition, including the native owner',async t=>{
 const f=fixture(t),owner='program/browser',url='https://browser.test/form';
 const service=f.runtime,manual=await service.user(owner,{action:'open',url}),personal=f.page().session;
 const open={action:'open',url},first=await service.executeNavi(owner,open),assigned=f.page().session;
 assert.equal(first.ok,true,first.error);assert.match(first.profile,/^navi-[a-f0-9]{24}$/);
 assert.notEqual(assigned,personal);
 const next=await service.executeNavi(owner,open);assert.equal(f.page().session,assigned);
 const other=await service.executeNavi('parallel-conversation',open);
 assert.notEqual(f.page().session,assigned);assert.notEqual(other.profile,first.profile);
 assert.deepEqual((await service.executeNavi(owner,{action:'tabs'})).tabs.map(r=>r.tab_id),[first.tab_id,next.tab_id]);
 for(const attempt of [{...open,profile:'default'},{...open,group_id:manual.group_id},{action:'profiles'},{action:'snapshot',tab_id:manual.tab_id},{action:'navigate',tab_id:other.tab_id,url}]){
  assert.equal((await service.executeNavi(owner,attempt)).ok,false);
 }
 const abort=new AbortController();abort.abort();
 await assert.rejects(service.executeNavi(owner,open,abort.signal),/cancelled/);
 assert.equal((await service.execute(owner,{action:'tabs'})).tabs.length,3);
});

test('unscoped executeNavi without browserTask still enforces safeKey, mayLeave and sensitive-field guards',async t=>{
 const f=fixture(t),owner='program/browser',url='https://browser.test/form',service=f.runtime;
 const opened=await service.executeNavi(owner,{action:'open',url});
 assert.equal(opened.ok,true,opened.error);
 const tab_id=opened.tab_id,page=f.page();
 const evalCalls=[];
 const origSend=page.debugger.sendCommand.bind(page.debugger);
 page.debugger.sendCommand=async(method,args,sessionId)=>{
  if(method==='Runtime.evaluate'){
   evalCalls.push(args.expression);
   if(args.expression.includes('function mayLeave('))return {result:{value:false}};
   if(args.expression.includes('function keyTarget('))return {result:{value:true}};
   if(args.expression.includes('Sensitive field needs user control'))return {result:{value:{x:10,y:10,sensitive:true}}};
  }
  return origSend(method,args,sessionId);
 };

 const snap=await service.executeNavi(owner,{action:'snapshot',tab_id});
 assert.equal(snap.ok,true,snap.error);

 // 1) safeKey must block dangerous shortcuts even when browserTask is omitted.
 const badKey=await service.executeNavi(owner,{action:'key',tab_id,revision:snap.revision,key:'Control+s'});
 assert.equal(badKey.ok,false,'unscoped Navi must enforce safeKey');

 // 2) mayLeave must block navigating away from edited pages even when browserTask is omitted.
 const blockedNav=await service.executeNavi(owner,{action:'navigate',tab_id,url:'https://browser.test/away'});
 assert.equal(blockedNav.ok,false,'unscoped Navi must enforce mayLeave');
 assert.match(blockedNav.error,/Page has edits/);

 // 3) fill/click/select must receive navi:true so sensitive-field checks cannot be bypassed.
 evalCalls.length=0;
 await service.executeNavi(owner,{action:'fill',tab_id,revision:snap.revision,element_id:'0',value:'hunter2'});
 const fillExpr=evalCalls.find(expr=>expr.includes('Sensitive field needs user control'));
 assert.ok(fillExpr,'expected element action evaluation');
 assert.match(fillExpr,/"navi":true/,'unscoped Navi element action must pass navi:true');

 // Counterexample: non-Navi regular tab keeps navi:false and allows regular key dispatch.
 const regular=await service.execute('os-regular',{action:'open',url});
 assert.equal(regular.ok,true,regular.error);
 const regPage=f.views.find(v=>v.webContents!==page&&v.webContents.getURL()===url).webContents;
 const regEvals=[];
 const regOrig=regPage.debugger.sendCommand.bind(regPage.debugger);
 regPage.debugger.sendCommand=async(method,args,sessionId)=>{
  if(method==='Runtime.evaluate'){
   regEvals.push(args.expression);
   if(args.expression.includes('Sensitive field needs user control'))return {result:{value:{x:10,y:10,sensitive:false}}};
  }
  return regOrig(method,args,sessionId);
 };
 const regSnap=await service.execute('os-regular',{action:'snapshot',tab_id:regular.tab_id});
 assert.equal(regSnap.ok,true,regSnap.error);
 const regKey=await service.execute('os-regular',{action:'key',tab_id:regular.tab_id,revision:regSnap.revision,key:'Control+s'});
 assert.equal(regKey.ok,true,regKey.error);
 const regSnap2=await service.execute('os-regular',{action:'snapshot',tab_id:regular.tab_id});
 regEvals.length=0;
 await service.execute('os-regular',{action:'fill',tab_id:regular.tab_id,revision:regSnap2.revision,element_id:'0',value:'ok'});
 const regFillExpr=regEvals.find(expr=>expr.includes('Sensitive field needs user control'));
 assert.ok(regFillExpr);
 assert.match(regFillExpr,/"navi":false/,'non-Navi tab must remain navi:false');
});
