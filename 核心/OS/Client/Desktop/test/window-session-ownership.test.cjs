'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {pathToFileURL}=require('node:url');

const {createExtensions}=require('../host/extensions.cjs');
const {programShellCall}=require('../host/program-agent-overlay.cjs');
const {createFoldedOverlay}=require('../host/folded-overlay.cjs');

const DESKTOP=path.resolve(__dirname,'..');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

function makeExtensionsHarness({invoke,core,desk}={}){
 const sentToMain=[],sentToViews=[];
 const mainState={minimized:false,visible:true};
 const main=Object.assign(new EventEmitter(),{
  id:1,isDestroyed:()=>false,isMinimized:()=>mainState.minimized,isVisible:()=>mainState.visible,focus(){},
  getContentSize:()=>[1280,800],getBounds:()=>({x:0,y:0,width:1280,height:800}),
  contentView:{children:[],addChildView(v){this.children.push(v);},removeChildView(v){this.children=this.children.filter(x=>x!==v);}},
  webContents:{id:10,getZoomFactor:()=>1,isDestroyed:()=>false,isCrashed:()=>false,send:(c,v)=>sentToMain.push([c,v])}
 });
 const screen=Object.assign(new EventEmitter(),{getDisplayMatching:()=>({workArea:{x:0,y:0,width:1280,height:800}})});
 const handlers=new Map();
 const ipcMain=Object.assign(new EventEmitter(),{
  handle(ch,fn){handlers.set(ch,fn);},removeHandler(ch){handlers.delete(ch);}
 });
 let nextId=100;
 class WebContentsView{
  constructor(){
   const id=++nextId;
   this.frames=[];
   this.webContents=Object.assign(new EventEmitter(),{
    id,isDestroyed:()=>this.disposed,isCrashed:()=>false,
    getZoomFactor:()=>1,setZoomFactor(){},setZoomMode(){},
    setWindowOpenHandler(){},
    loadURL:()=>Promise.resolve(),
    focus(){},isFocused:()=>false,
    close(){this.disposed=true;},
    send:(c,v)=>{this.frames.push([c,v]);sentToViews.push(['view:'+id,c,v]);},
    mainFrame:{url:''},
   });
   this.disposed=false;this.visible=false;
  }
  setBackgroundColor(){}
  setBorderRadius(){}
  setVisible(v){this.visible=v;}
  setBounds(b){this.bounds=b;}
  getBounds(){return this.bounds||{x:0,y:0,width:200,height:200};}
 }
 class BrowserWindow extends EventEmitter{
  constructor(){
   super();
   this.id=++nextId;
   this.contentView={children:[],addChildView(v){this.children.push(v);},removeChildView(v){this.children=this.children.filter(x=>x!==v);}};
   this.webContents=Object.assign(new EventEmitter(),{
    id:++nextId,isDestroyed:()=>this._destroyed,isCrashed:()=>false,
    getZoomFactor:()=>1,setZoomFactor(){},setZoomMode(){},
    setWindowOpenHandler(){},loadURL:()=>Promise.resolve(),
    focus(){},isFocused:()=>false,
    send:(c,v)=>sentToViews.push(['host:'+this.id,c,v]),
    mainFrame:{url:''},
   });
   this._destroyed=false;this._minimized=false;this._visible=true;
  }
  isDestroyed(){return this._destroyed;}
  destroy(){this._destroyed=true;this.emit('closed');}
  isMinimized(){return this._minimized;}
  isMaximized(){return false;}
  isVisible(){return this._visible;}
  getBounds(){return {x:0,y:0,width:1000,height:700};}
  getNormalBounds(){return this.getBounds();}
  setBounds(){}
  getContentSize(){return [1000,700];}
  getContentBounds(){return {x:0,y:0,width:1000,height:700};}
  show(){this._visible=true;this.emit('show');}
  showInactive(){this._visible=true;this.emit('show');}
  hide(){this._visible=false;this.emit('hide');}
  focus(){}
  minimize(){this._minimized=true;this.emit('minimize');}
  restore(){this._minimized=false;this.emit('restore');}
  setIcon(){}
  setTitle(){}
  setAppDetails(){}
  loadURL(){return Promise.resolve();}
 }
 const ext=createExtensions({
  electron:{BrowserWindow,WebContentsView,screen,ipcMain,nativeImage:{createFromPath:()=>({isEmpty:()=>true}),createFromBuffer:()=>({isEmpty:()=>true})}},
  owner:()=>main,
  hub:{close(){},visible(){},subscribe(){},unsubscribe(){},counts:{},assertScope:(_k,a)=>a,frame:()=>({})},
  invoke:invoke||(()=>Promise.resolve({ok:true})),
  core:core||(()=>Promise.resolve({ok:true})),
  desk:desk||null,
 });
 const callIpc=(sender,method,args={})=>handlers.get('extension:invoke')({sender,senderFrame:sender.mainFrame},{method,args});
 return {ext,main,mainState,sentToMain,sentToViews,handlers,callIpc,WebContentsView};
}

test('extensions: delayed codeProject(A) cannot clobber B, delayed codeMap rejects across A->B->A, current codeMap succeeds',async t=>{
 const dA=deferred(),dB=deferred(),dStaleMap=deferred();
 let calls=0;
 const h=makeExtensionsHarness({
  invoke:async(method,args)=>{
   if(method==='codeProject'){
    calls++;
    if(calls===1)return dA.promise;
    if(calls===2)return dB.promise;
    return {ok:true,value:{id:args.id||'proj-a'}};
   }
   if(method==='codeMap'){
    if(args.cursor==='stale')return dStaleMap.promise;
    return {ok:true,value:{fresh:args.id}};
   }
   return {ok:true};
  }
 });
 t.after(()=>h.ext.close());
 h.ext.detach({key:'code'});
 const win=h.ext.window('code');
 const pageWc=win.webContents;
 pageWc.mainFrame.url=pathToFileURL(path.join(DESKTOP,'ui/index.html')).href+'?extension=code';
 const hostWc=win.host.webContents;
 hostWc.mainFrame.url=win.hostURL;

 // Out-of-order project switch: A starts first, B resolves first, delayed A resolves later.
 const pA=h.callIpc(pageWc,'codeProject',{action:'select',id:'proj-a',current:'proj-0'});
 const pB=h.callIpc(pageWc,'codeProject',{action:'select',id:'proj-b',current:'proj-a'});
 dB.resolve({ok:true,value:{id:'proj-b'}});
 assert.equal((await pB).ok,true);
 dA.resolve({ok:true,value:{id:'proj-a'}});
 const rA=await pA;
 assert.equal(rA.ok,false);
 assert.match(rA.error,/项目已切换/);
 const descB=await h.callIpc(hostWc,'describe',{});
 assert.equal(descB.projectId,'proj-b');
 assert.equal(descB.projectRevision,2);
 const pushed=h.sentToViews.filter(e=>e[1]==='extension:canvasProject').map(e=>e[2]);
 assert.deepEqual(pushed,[{id:'proj-b',revision:2}]);

 // Switch to first A, start slow codeMap, then switch A -> B -> A.
 assert.equal((await h.callIpc(pageWc,'codeProject',{action:'select',id:'proj-a',current:'proj-b'})).ok,true);
 const pStaleMap=h.callIpc(pageWc,'codeMap',{id:'proj-a',action:'board',cursor:'stale'});
 assert.equal((await h.callIpc(pageWc,'codeProject',{action:'select',id:'proj-b',current:'proj-a'})).ok,true);
 assert.equal((await h.callIpc(pageWc,'codeProject',{action:'select',id:'proj-a',current:'proj-b'})).ok,true);
 dStaleMap.resolve({ok:true,value:{staleFromFirstA:true}});
 const staleRes=await pStaleMap;
 assert.equal(staleRes.ok,false);
 assert.match(staleRes.error,/编程项目已切换/);

 // Counterexample: fresh codeMap on second A succeeds cleanly.
 const freshRes=await h.callIpc(pageWc,'codeMap',{id:'proj-a',action:'board',cursor:'fresh'});
 assert.equal(freshRes.ok,true);
 assert.equal(freshRes.value.fresh,'proj-a');
});

test('extensions: delayed present(conversation:A) and present(settings) skip after route switch including A->B->A',async t=>{
 const h=makeExtensionsHarness();
 t.after(()=>h.ext.close());
 const keyA=h.ext.registerConversation({id:'a'.repeat(32),title:'A'});
 const keyB=h.ext.registerConversation({id:'b'.repeat(32),title:'B'});
 h.ext.open({key:keyA,deferSurface:true});
 h.ext.open({key:keyB,deferSurface:true});
 const bounds={x:0,y:56,width:900,height:600};

 // A -> B
 h.ext.context({page:keyA});
 const authA1=deferred();
 const pA1=h.ext.present({key:keyA,visible:true,bounds},apply=>authA1.promise.then(apply));
 h.ext.context({page:keyB});
 assert.equal((await h.ext.present({key:keyB,visible:true,bounds},apply=>apply())).ok,true);
 authA1.resolve();
 assert.equal((await pA1).skipped,true);
 assert.equal(h.ext.window(keyA).isVisible(),false);
 assert.equal(h.ext.window(keyB).isVisible(),true);

 // A -> B -> A roundtrip still invalidates first A's pending authorization.
 h.ext.context({page:keyA});
 const authA2=deferred();
 const pA2=h.ext.present({key:keyA,visible:true,bounds},apply=>authA2.promise.then(apply));
 h.ext.context({page:keyB});
 h.ext.context({page:keyA});
 authA2.resolve();
 assert.equal((await pA2).skipped,true);
 assert.equal(h.ext.window(keyA).isVisible(),false);

 // Counterexample: current A authorization succeeds.
 assert.equal((await h.ext.present({key:keyA,visible:true,bounds},apply=>apply())).skipped,undefined);
 assert.equal(h.ext.window(keyA).isVisible(),true);

 // Settings open from home succeeds when uninterrupted, skips if route changed mid-authorization.
 h.ext.open({key:'settings',deferSurface:true});
 h.ext.context({page:'home'});
 const authSet=deferred();
 const pSet=h.ext.present({key:'settings',visible:true,bounds},apply=>authSet.promise.then(apply));
 h.ext.context({page:keyB});
 authSet.resolve();
 assert.equal((await pSet).skipped,true);
 assert.equal(h.ext.window('settings').isVisible(),false);
 h.ext.context({page:'home'});
 assert.equal((await h.ext.present({key:'settings',visible:true,bounds},apply=>apply())).skipped,undefined);
 assert.equal(h.ext.window('settings').isVisible(),true);
});

test('extensions: standalone conversation rejects generation-less cancel, reload clobber, and minimize->reopen stale reads',async t=>{
 const cancels=[],dCfg=deferred(),dSnap=deferred();
 const h=makeExtensionsHarness({
  invoke:async(method,args)=>{
   if(method==='conversation'&&args.action==='cancel'){cancels.push(args);return {ok:true};}
   if(method==='conversation'&&args.action==='configure')return dCfg.promise;
   if(method==='conversation'&&args.action==='snapshot')return dSnap.promise;
   return {ok:true};
  }
 });
 t.after(()=>h.ext.close());
 const idA='c'.repeat(32);
 const key=h.ext.registerConversation({id:idA,title:'Original'});
 h.ext.open({key});
 const win=h.ext.window(key),wc=win.webContents;
 wc.mainFrame.url=pathToFileURL(path.join(DESKTOP,'ui/conversation.html')).href+'?id='+idA;
 wc.emit('did-finish-load');

 // Reject missing / 0 / negative generation on cancel so Gen N+1 cannot be killed.
 for(const bad of [undefined,0,-1,1.5,'2']){
  const res=await h.callIpc(wc,'conversation',{action:'cancel',generation:bad});
  assert.equal(res.ok,false);
  assert.match(res.error,/代次/);
 }
 assert.equal(cancels.length,0);

 // Counterexample: positive integer generation succeeds.
 const goodCancel=await h.callIpc(wc,'conversation',{action:'cancel',generation:2});
 assert.equal(goodCancel.ok,true);
 assert.equal(cancels.length,1);
 assert.equal(cancels[0].generation,2);

 // Minimize & reopen while snapshot is in flight -> immediately fenced on owner minimize (no 24ms gap).
 const pSnap=h.callIpc(wc,'conversation',{action:'snapshot'});
 h.mainState.minimized=true;h.main.emit('minimize');
 h.mainState.minimized=false;h.main.emit('restore');
 h.ext.open({key});
 dSnap.resolve({ok:true,agent:{id:idA,generation:1}});
 const snapRes=await pSnap;
 assert.equal(snapRes.ok,false);
 assert.match(snapRes.error,/状态已切换/);

 // Reload during configure must not mutate record.title.
 const pCfg=h.callIpc(wc,'conversation',{action:'configure',title:'StaleTitle'});
 wc.emit('did-start-navigation',{},'about:blank',false,true);
 dCfg.resolve({ok:true,title:'StaleTitle'});
 const cfgRes=await pCfg;
 assert.equal(cfgRes.ok,false);
 assert.equal(h.ext.state().windows.find(w=>w.key===key)?.title,'Original');
});

test('extensions: dock/park lifecycle avoids minimize->restore visibility bounce and aborts dock after destroy',async t=>{
 const parked=new Set(),visEvents=[];
 const desk={
  active:()=>true,
  parked:k=>parked.has(k),
  take(k,_host,{hide}){parked.add(k);hide();},
  restore(k){parked.delete(k);},
  forget(k){parked.delete(k);},
  restoreAll(){parked.clear();}
 };
 const h=makeExtensionsHarness({desk});
 t.after(()=>h.ext.close());
 h.ext.detach({key:'code'});
 const win=h.ext.window('code');
 win.webContents.send=(c,v)=>{if(c==='extension:visibility')visEvents.push(v.visible);};
 visEvents.length=0;
 // OS minimize on desk-parkable detached window must not bounce visibility true during internal restore().
 win.host.emit('minimize');
 assert.equal(parked.has('code'),true);
 assert.deepEqual(visEvents,[false]);

 // finishDock on already-docked/destroyed record returns clean error without crashing.
 await h.ext.dock({key:'code'});
 assert.equal(h.ext.window('code').placement,'attached');
 const staleDock=await h.ext.dock({key:'code'});
 assert.equal(staleDock.ok,false);
});

test('programShellCall & integrated overlay bridge: reject A->B->A stale replies, minimize reads, wildcard cancel, and stale file drops',async t=>{
 // 1. workspaceCanvas(models) A -> B -> A
 {
  const rec={kind:'workspace',placement:'detached',visible:true,projectId:'proj-a',projectRevision:1,window:{host:{isDestroyed:()=>false},webContents:{isDestroyed:()=>false}}};
  const d=deferred();
  const pending=programShellCall({record:rec,args:{method:'workspaceCanvas',args:{action:'models',projectId:'proj-a'}},invoke:()=>d.promise});
  rec.projectId='proj-b';rec.projectRevision=2;
  rec.projectId='proj-a';rec.projectRevision=3;
  d.resolve({ok:true,value:{owner:{actor_id:'stale'}}});
  await assert.rejects(pending,/画布已切换/);
 }

 // 2. codeMap & conversation(snapshot/receipt) A -> B -> A and minimize/reopen
 {
  const rec={kind:'code',placement:'detached',visible:true,receiptLife:1,projectId:'proj-a',projectRevision:1,window:{host:{isDestroyed:()=>false,isMinimized:()=>false},webContents:{isDestroyed:()=>false}}};
  const dMap=deferred();
  const pMap=programShellCall({record:rec,args:{method:'codeMap',args:{id:'proj-a'}},invoke:()=>dMap.promise});
  rec.projectId='proj-b';rec.projectRevision=2;rec.projectId='proj-a';rec.projectRevision=3;
  dMap.resolve({ok:true,board:'stale-first-a'});
  await assert.rejects(pMap,/编程项目已切换/);

  const dSnap=deferred();
  const pSnap=programShellCall({record:rec,args:{method:'conversation',args:{action:'snapshot',id:'ws-a',project_id:'proj-a'}},invoke:async(_m,p)=>{
   if(p.action==='program')return {ok:true,contact:{id:'c-'+p.program},session:{id:p.program==='workspace'?'ws-a':'ex-a'}};
   return dSnap.promise;
  }});
  await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
  rec.projectId='proj-b';rec.projectRevision=4;rec.projectId='proj-a';rec.projectRevision=5;
  dSnap.resolve({ok:true,agent:{id:'ws-a',generation:1}});
  await assert.rejects(pSnap,/编程项目已切换/);

  // Minimize & reopen during receipt read bumps receiptLife -> must reject stale read.
  const dRec=deferred();
  const pRec=programShellCall({record:rec,args:{method:'conversation',args:{action:'receipt',id:'ws-a',project_id:'proj-a'}},invoke:async(_m,p)=>{
   if(p.action==='program')return {ok:true,contact:{id:'c-'+p.program},session:{id:p.program==='workspace'?'ws-a':'ex-a'}};
   return dRec.promise;
  }});
  await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
  rec.visible=false;rec.receiptLife++;
  rec.visible=true;rec.receiptLife++;
  dRec.resolve({ok:true,body:'stale-receipt'});
  await assert.rejects(pRec,/已隐藏、关闭或更新/);
 }

 // 3. Wildcard cancel (missing / 0 generation) rejected; valid cancel passes generation & project_id.
 {
  const sent=[];
  const rec={kind:'code',placement:'detached',visible:true,projectId:'proj-a',projectRevision:1,window:{host:{isDestroyed:()=>false},webContents:{isDestroyed:()=>false}}};
  const invoke=async(_m,p)=>{
   if(p.action==='program')return {ok:true,contact:{id:'c-'+p.program},session:{id:p.program==='workspace'?'ws-a':'ex-a'}};
   sent.push(p);return {ok:true};
  };
  await assert.rejects(programShellCall({record:rec,args:{method:'conversation',args:{action:'cancel',id:'ws-a',project_id:'proj-a'}},invoke}),/工作代次/);
  await assert.rejects(programShellCall({record:rec,args:{method:'conversation',args:{action:'cancel',id:'ws-a',project_id:'proj-a',generation:0}},invoke}),/工作代次/);
  assert.equal(sent.length,0);
  const ok=await programShellCall({record:rec,args:{method:'conversation',args:{action:'cancel',id:'ws-a',project_id:'proj-a',generation:3}},invoke});
  assert.equal(ok.ok,true);
  assert.equal(sent.length,1);
  assert.equal(sent[0].generation,3);
  assert.equal(sent[0].project_id,'proj-a');
 }

 // 4. Integrated detached programOverlay: in-flight folded:read(files) during A->B must NOT emit into B.
 {
  const hostEvents=[],handlers=new Map();
  const ipcMain={handle:(k,fn)=>handlers.set(k,fn),removeHandler:k=>handlers.delete(k)};
  let viewWc=null,viewInst=null;
  const overlayUrl=pathToFileURL(path.join(DESKTOP,'ui/folded-overlay.html')).href;
  class View{
   constructor(){
    this.frames=[];
    this.webContents=Object.assign(new EventEmitter(),{
     id:701,isDestroyed:()=>false,close(){},setWindowOpenHandler(){},setZoomMode(){},setZoomFactor(){},
     loadURL:()=>Promise.resolve(),send:(c,v)=>this.frames.push([c,v]),mainFrame:{url:overlayUrl}
    });
    viewWc=this.webContents;viewInst=this;
   }
   setBackgroundColor(){} setBorderRadius(){} setVisible(){} setBounds(){} getBounds(){return {x:0,y:0,width:240,height:240};}
  }
  const host=Object.assign(new EventEmitter(),{
   isDestroyed:()=>false,isVisible:()=>true,isMinimized:()=>false,getContentSize:()=>[1000,700],
   contentView:{children:[],addChildView(v){this.children.push(v);},removeChildView(v){this.children=this.children.filter(x=>x!==v);}},
   webContents:{getZoomFactor:()=>1,isDestroyed:()=>false,send:(c,v)=>hostEvents.push([c,v])}
  });
  const rec={kind:'code',placement:'detached',visible:true,receiptLife:1,projectId:'proj-a',projectRevision:1,window:{host,webContents:{isDestroyed:()=>false,send(){}}}};
  const dAttach=deferred();
  const invoke=async(method,p)=>{
   if(method==='conversation'&&p.action==='program')return {ok:true,configured:true,contact:{id:'c-mira'},session:{id:'ws-'+(p.project_id||'none')}};
   if(method==='conversationAttachment')return dAttach.promise;
   return {ok:true};
  };
  const electron={ipcMain,WebContentsView:View};
  const tmpDir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-own-'));
  const config=tmpDir;
  t.after(()=>{rec.programOverlay?.close();fs.rmSync(tmpDir,{recursive:true,force:true});});
  await programShellCall({
   record:rec,electron,config,invoke,
   args:{method:'foldedSurface',args:{visible:true,bounds:{x:10,y:10,width:240,height:240},content:{program:'workspace',project_id:'proj-a',task_id:'ws-proj-a',core_epoch:'ep1',generation:1,layered:true,active:true}}}
  });
  viewWc.emit('did-finish-load');
  const ev={sender:viewWc,senderFrame:viewWc.mainFrame};
  const f1=viewInst.frames.filter(f=>f[0]==='folded:frame').at(-1)[1];
  await handlers.get('folded:painted')(ev,{revision:f1.frame_revision});

  // Start file drop on proj-a; switch window to proj-b while staging is in flight.
  const pDrop=handlers.get('folded:read')(ev,{action:'files',task_id:'ws-proj-a',core_epoch:'ep1',project_id:'proj-a',frame_revision:f1.frame_revision,paths:['/tmp/a.txt']});
  await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
  rec.projectId='proj-b';rec.projectRevision=2;
  dAttach.resolve({ok:true,attachments:[{sha256:'a'.repeat(64)}],receipts:[]});
  await assert.rejects(pDrop,/编程项目已切换|程序页面已切换/);
  assert.deepEqual(hostEvents.filter(e=>e[0]==='extension:foldedAction'),[]);
 }
});

test('folded-overlay: blocks minimized/parked reads & actions, stale Gen-1/pre-minimize stop on Gen-2, cross-project actions, while allowing same-turn streaming actions',async t=>{
 const hostEvents=[],reads=[];
 const winState={minimized:false,visible:true};
 const win=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,isVisible:()=>winState.visible,isMinimized:()=>winState.minimized,
  getContentSize:()=>[1000,700],
  contentView:{children:[],addChildView(v){this.children.push(v);},removeChildView(v){this.children=this.children.filter(x=>x!==v);}},
  webContents:{getZoomFactor:()=>1,isDestroyed:()=>false,send:(c,v)=>hostEvents.push([c,v])}
 });
 const handlers=new Map();
 const ipcMain={handle:(k,fn)=>handlers.set(k,fn),removeHandler:k=>handlers.delete(k)};
 let viewWc=null,viewInst=null;
 const overlayUrl=pathToFileURL(path.join(DESKTOP,'ui/folded-overlay.html')).href;
 class View{
  constructor(){
   this.frames=[];
   this.webContents=Object.assign(new EventEmitter(),{
    id:801,isDestroyed:()=>false,close(){},setWindowOpenHandler(){},setZoomMode(){},setZoomFactor(){},
    loadURL:()=>Promise.resolve(),send:(c,v)=>this.frames.push([c,v]),mainFrame:{url:overlayUrl}
   });
   viewWc=this.webContents;viewInst=this;
  }
  setBackgroundColor(){} setBorderRadius(){} setVisible(){} setBounds(){} getBounds(){return {x:0,y:0,width:240,height:240};}
 }
 let pendingRead=null;
 const overlay=createFoldedOverlay({
  electron:{ipcMain,WebContentsView:View},win,
  onRead:async p=>{reads.push(p);if(pendingRead)return pendingRead.promise;return {ok:true,echo:p.action};},
 });
 t.after(()=>overlay.close());
 const paintAndAck=async content=>{
  overlay.surface({visible:true,bounds:{x:10,y:10,width:240,height:240},content});
  const prep=viewInst.frames.filter(f=>f[0]==='folded:prepare').at(-1);
  if(prep&&!prep._acked){prep._acked=true;await handlers.get('folded:prepared')({sender:viewWc,senderFrame:viewWc.mainFrame},{token:prep[1].token});}
  const f=viewInst.frames.filter(x=>x[0]==='folded:frame').at(-1)[1];
  await handlers.get('folded:painted')({sender:viewWc,senderFrame:viewWc.mainFrame},{revision:f.frame_revision});
  return f;
 };

 overlay.surface({visible:true,bounds:{x:10,y:10,width:240,height:240},content:{program:'workspace',project_id:'proj-a',task_id:'ws-a',core_epoch:'ep1',generation:1,layered:true,active:true}});
 viewWc.emit('did-finish-load');
 const ev={sender:viewWc,senderFrame:viewWc.mainFrame};
 const f1=viewInst.frames.filter(x=>x[0]==='folded:frame').at(-1)[1];
 await handlers.get('folded:painted')(ev,{revision:f1.frame_revision});

 // Streaming repaint within same session/project/generation: action carrying f1.frame_revision MUST still succeed!
 overlay.surface({visible:true,bounds:{x:10,y:10,width:240,height:240},content:{program:'workspace',project_id:'proj-a',task_id:'ws-a',core_epoch:'ep1',generation:1,layered:true,active:true,body:'streaming...'}});
 hostEvents.length=0;
 const liveStop=await handlers.get('folded:action')(ev,{action:'stop',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a',generation:1,frame_revision:f1.frame_revision});
 assert.equal(liveStop.ok,true);
 const liveFwd=hostEvents.filter(e=>e[0]==='workspace:foldedAction').at(-1)[1];
 assert.equal(liveFwd.generation,1);
 assert.equal(liveFwd.project_id,'proj-a');

 // In-flight folded:read cancelled when window minimizes before reply arrives.
 pendingRead=deferred();
 const pRead=handlers.get('folded:read')(ev,{action:'receipt',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a',frame_revision:f1.frame_revision});
 winState.minimized=true;win.emit('minimize');
 pendingRead.resolve({ok:true,secret:'stale-receipt'});
 pendingRead=null;
 assert.equal((await pRead).ok,false);

 // While minimized or parked (hidden), folded:read and folded:action are both blocked.
 assert.equal((await handlers.get('folded:read')(ev,{action:'retry_chat',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a'})).ok,false);
 assert.equal((await handlers.get('folded:action')(ev,{action:'stop',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a',generation:1})).ok,false);

 // Reopen window on Generation 2!
 winState.minimized=false;win.emit('restore');
 const f2=await paintAndAck({program:'workspace',project_id:'proj-a',task_id:'ws-a',core_epoch:'ep1',generation:2,layered:true,active:true});
 hostEvents.length=0;

 // Stale Gen-1 / pre-minimize stop MUST be rejected and NEVER cancel Gen 2!
 assert.equal((await handlers.get('folded:action')(ev,{action:'stop',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a',generation:1,frame_revision:f1.frame_revision})).ok,false);
 assert.equal((await handlers.get('folded:action')(ev,{action:'stop',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a',generation:1,frame_revision:f2.frame_revision})).ok,false);
 assert.equal((await handlers.get('folded:action')(ev,{action:'stop',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a',generation:2,frame_revision:f1.frame_revision})).ok,false);
 assert.equal(hostEvents.filter(e=>e[0]==='workspace:foldedAction').length,0);

 // Valid Gen-2 stop succeeds and preserves generation=2!
 const gen2Stop=await handlers.get('folded:action')(ev,{action:'stop',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a',generation:2,frame_revision:f2.frame_revision});
 assert.equal(gen2Stop.ok,true);
 assert.equal(hostEvents.filter(e=>e[0]==='workspace:foldedAction').at(-1)[1].generation,2);

 // Idle window rejects stop even without explicit generation.
 await paintAndAck({program:'workspace',project_id:'proj-a',task_id:'ws-a',core_epoch:'ep1',generation:2,layered:true,active:false});
 assert.equal((await handlers.get('folded:action')(ev,{action:'stop',task_id:'ws-a',core_epoch:'ep1',project_id:'proj-a'})).ok,false);

 // Cross-project switch with same unbound contact task_id rejects proj-a action and accepts proj-b.
 const empty={program:'workspace',project_id:'proj-a',task_id:'contact-mira',core_epoch:'ep1',generation:0,layered:true,active:false};
 const initial=await paintAndAck(empty);
 const start=(action,extra={})=>handlers.get('folded:action')(ev,{...empty,frame_revision:initial.frame_revision,action,...extra});
 for(const action of ['send','resend'])assert.equal((await start(action)).ok,true);
 for(const action of ['stop','compact','pair_stop'])assert.equal((await start(action)).ok,false);
 for(const extra of [{project_id:'proj-b'},{generation:1},{generation:-1},{frame_revision:undefined},{frame_revision:initial.frame_revision+1}]){
  assert.equal((await start('send',extra)).ok,false);
 }
 const fProjB=await paintAndAck({program:'workspace',project_id:'proj-b',task_id:'contact-mira',core_epoch:'ep1',generation:2,layered:true,active:true});
 assert.equal((await start('send')).ok,false);
 assert.equal((await handlers.get('folded:action')(ev,{action:'stop',task_id:'contact-mira',core_epoch:'ep1',project_id:'proj-a',generation:2,frame_revision:fProjB.frame_revision})).ok,false);
 assert.equal((await handlers.get('folded:action')(ev,{action:'stop',task_id:'contact-mira',core_epoch:'ep1',project_id:'proj-b',generation:2,frame_revision:fProjB.frame_revision})).ok,true);

 // Desk-parked hidden window (isVisible=false, isMinimized=false) blocks actions & reads.
 winState.visible=false;win.emit('hide');
 assert.equal((await handlers.get('folded:action')(ev,{action:'stop',task_id:'contact-mira',core_epoch:'ep1',project_id:'proj-b',generation:2,frame_revision:fProjB.frame_revision})).ok,false);
 assert.equal((await handlers.get('folded:read')(ev,{action:'receipt',task_id:'contact-mira',core_epoch:'ep1',project_id:'proj-b',frame_revision:fProjB.frame_revision})).ok,false);
});
