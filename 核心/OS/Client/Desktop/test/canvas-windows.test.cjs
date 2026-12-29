'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setImmediate:tick}=require('node:timers/promises');
const {createCanvasWindows}=require('../host/canvas-windows.cjs');
const {MODULES}=require('../host/module-catalog.cjs');
const {createModuleRuntime}=require('../host/module-runtime.cjs');
const {createHandlers}=require('../host/module-dock.cjs');
const {resolveEdition,toRuntimeManifest}=require('../host/edition.cjs');
const {programShellCall}=require('../host/program-agent-overlay.cjs');
const {resolveSurface}=require('../host/dock-surfaces.cjs');

test('the installed and staged catalogs expose both canvas modules without aliasing Workspace to Coding',()=>{
 const edition=resolveEdition('research');
 assert.deepEqual(require('../host/module-catalog.json'),edition.dockCatalog);
 assert.deepEqual(require('../host/edition.json'),JSON.parse(JSON.stringify(toRuntimeManifest(edition))));
 const actions=[];
 const dock=createHandlers({runtimeState:()=>({catalog:MODULES}),runtimeAction:p=>actions.push(p.module)});
 for(const id of ['code','workspace']){
  assert.equal(MODULES.find(m=>m.id===id)?.tab,'dock-'+id);
  dock.module_action({module:id,action:'detach'});
 }
 dock.module_action({module:'coding'});
 assert.deepEqual(actions,['code','workspace','code']);
});

function fixture(){
 const events=[],windows=new Map();
 function page(id){
  return {id,isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,
   getURL:()=>String(id),send:(channel,p)=>events.push({id,channel,p})};
 }
 const home=page(1);
 const owner={webContents:home,isVisible:()=>true,isMinimized:()=>false,isDestroyed:()=>false};
 const extensions={window:id=>windows.get(id),contents:id=>windows.get(id)?.webContents,ready:async()=>{}};
 let current='home',created=0,fail=false;
 const canvases=createCanvasWindows({extensions,window:()=>owner,home:()=>home,activePage:()=>current,navigate:id=>{current=id;}});
 const adapters=Object.fromEntries(MODULES.map(row=>[row.id,{state:()=>({})}]));
 for(const id of ['code','workspace']){
  adapters[id]=canvases.adapter(id,{
   state(){
    const win=windows.get(id);
    return {detached:win?.placement==='detached',visible:!!win?.visible,web_contents_id:win?.webContents.id};
   },
   open(){windows.get(id).visible=true;},
   detach(){
    if(fail)throw Error('cannot start');
    if(!windows.has(id))windows.set(id,{webContents:page(++created+1),isDestroyed:()=>false});
    Object.assign(windows.get(id),{placement:'detached',visible:true});current='home';
   },
   dock(){Object.assign(windows.get(id),{placement:'attached',visible:false});canvases.resume();},
  });
 }
 const runtime=createModuleRuntime({adapters,showMain(){},hideMain(){},shutdown(){}});
 const action=(module,action)=>runtime.action({module,action});
 const view=id=>resolveSurface(id,{modules:runtime.state().modules,extensions,win:owner,home});
 return {home,events,extensions,action,view,runtime,canvases,fail(){fail=true;}};
}
test('cold detached launch, duplicate open, OS hidden, return and redetach resolve the actual WebContents',async t=>{
 const f=fixture();t.after(()=>f.runtime.close());
 await Promise.all([f.action('code','detach'),f.action('code','detach'),f.action('workspace','detach')]);
 const code=f.view('code'),workspace=f.view('workspace');
 assert.notEqual(workspace.contents,code.contents);
 assert.equal(f.events.length,0,'no cold save request');
 await f.runtime.closeMain();
 await f.action('code','open');
 assert.equal(f.view('code').contents,code.contents);
 assert.deepEqual(f.runtime.independent(),['code','workspace']);
 await f.action('code','dock');
 assert.equal(f.runtime.mainOpen,true);
 assert.throws(()=>f.view('code'));
 await f.action('code','open');
 assert.equal(f.view('code').contents,f.home);
 assert.equal(f.view('workspace').contents,workspace.contents);
 await f.action('code','detach');
 assert.equal(f.view('code').contents,code.contents);
});
test('the previous workspace keeps the only writer until save, stale senders and draft replies are rejected',async t=>{
 const f=fixture();t.after(()=>f.runtime.close());
 f.canvases.authorize('workspace',f.home);
 const pending=f.action('workspace','detach');await tick();
 const request=f.events[0].p;
 assert.equal(request.program,'workspace');
 assert.equal(request.type,'prepare-drafts');
 assert.equal(f.extensions.contents('workspace'),undefined);
 assert.throws(()=>f.canvases.acknowledge({},request));
 f.canvases.acknowledge(f.home,{...request,ok:true});await pending;
 const other=f.view('workspace').contents;
 assert.throws(()=>f.canvases.acknowledge(f.home,{...request,ok:true}));
 assert.throws(()=>f.canvases.authorize('workspace',f.home));
 f.canvases.authorize('workspace',other);
 f.canvases.notifyOrder({job:{}});
 assert.equal(f.events.at(-1).id,other.id);
 await f.action('workspace','dock');
 assert.equal(f.events.at(-1).p.type,'resume-drafts');
 assert.throws(()=>f.canvases.authorize('workspace',other));
 f.canvases.authorize('workspace',f.home);
 f.canvases.notifyOrder({job:{}});
 assert.equal(f.events.at(-1).id,f.home.id);
});
test('a save failure or native window failure retains the original editor',async t=>{
 const f=fixture();t.after(()=>f.runtime.close());
 f.canvases.authorize('workspace',f.home);
 for(const ok of [false,true]){
  if(ok)f.fail();
  const pending=f.action('workspace','detach');await tick();
  f.canvases.acknowledge(f.home,{...f.events.at(-1).p,ok});
  await assert.rejects(pending,ok?/cannot start/:/尚未保存/);
  assert.equal(f.extensions.window('workspace'),undefined);
  f.canvases.authorize('workspace',f.home);
 }
 assert.equal(f.events.at(-1).p.type,'resume-drafts');
});
test('renderer handover flushes Iris and Mira separately and ignores stale resumes',async()=>{
 const {bindCanvasHandoff}=await import('../ui/canvas-handoff.mjs');
 const effects=[],api={workspaceOnPrepareClose:cb=>cb,canvasPrepared:p=>effects.push(p.ok)};
 const receive=bindCanvasHandoff(api,{workspace:{releaseEditor(){effects.push('release');},resumeEditor(){effects.push('resume');}},saveCode(){effects.push('saveCode');}});
 const p={program:'workspace',type:'prepare-drafts',id:'a'};
 await receive(p);
 await receive({...p,program:'code',id:'b'});
 await receive({...p,type:'resume-drafts',id:'old'});
 assert.deepEqual(effects,['release',true,'saveCode',true]);
 await receive({...p,type:'resume-drafts'});
 assert.equal(effects.at(-1),'resume');
});
test('the detached Code shell only resolves this project’s Mira and Aria and Iris has no second chat',async()=>{
 const record={kind:'code',placement:'detached',visible:true,projectId:'proj-a',window:{host:{isDestroyed:()=>false},webContents:{isDestroyed:()=>false,send:(channel,p)=>events.push({channel,p})}}};
 const calls=[],events=[];
 const invoke=async(method,p)=>{
  calls.push({method,p});
  if(p.action==='iris_usage')return {ok:true,value:{owner:{actor_id:'artist-default'},summary:{samples:1},context:null,models:[{}]}};
  return {ok:true,contact:{id:p.program+'-contact'},session:{id:p.program+'-'+p.project_id}};
 };
 const call=(method,args)=>programShellCall({record,invoke,args:{method,args}});
 const b=await call('conversation',{action:'program_open',program:'workspace',project_id:'proj-a'});
 assert.equal(b.session.id,'workspace-proj-a');
 assert(calls.some(c=>c.p.program==='executor'&&c.p.project_id==='proj-a'));
 await assert.rejects(call('conversation',{action:'snapshot',id:'workspace-proj-b'}),/不属于/);
 await assert.rejects(call('conversation',{action:'program_open',program:'workspace',project_id:'proj-b'}),/项目已切换/);
 record.kind='workspace';calls.length=0;
 await call('chat_toggle');assert.equal(events.at(-1).p.type,'toggle');
 const owner=await call('workspaceCanvas',{action:'iris_usage',projectId:'proj-a'});
 assert.deepEqual(owner.value,{owner:{actor_id:'artist-default'},summary:{samples:1},context:null});
 assert.equal(calls.length,1);
 assert.equal(calls[0].method,'workspaceCanvas');
 await assert.rejects(call('workspaceCanvas',{action:'models',projectId:'proj-a'}));
 await assert.rejects(call('workspaceCanvas',{action:'iris_usage',projectId:'proj-b'}));
 await assert.rejects(call('openIrisModels',{}));
 assert.equal(events.length,1);
});

test('detached Code resolves its first project during a read-only titlebar bind',async()=>{
 const record={kind:'code',placement:'detached',projectId:null,window:{host:{isDestroyed:()=>false}}};
 const requests=[];
 const invoke=async(method,p)=>{
  assert.equal(method,'conversation');
  requests.push(p);
  if(requests.length===1){record.projectId='proj-a';record.projectRevision=1;}
  return {ok:true,contact:{id:p.program},session:p.project_id?{id:p.project_id}:null};
 };
 const binding=await programShellCall({record,invoke,args:{method:'conversation',args:{action:'program',program:'workspace'}}});
 assert.equal(binding.session.id,'proj-a');
 assert.deepEqual(requests,[{action:'program',program:'workspace'},{action:'program',program:'workspace',project_id:'proj-a'}]);
});
test('Code titlebar rejects stale reads including A → B → A, closed and replaced windows',async()=>{
 for(const what of ['different','roundtrip','closed','replaced','docked','late','explicit','unavailable']){
  const record={kind:'code',placement:'detached',projectId:what==='late'?null:'a',projectRevision:0,window:{host:{isDestroyed:()=>false}}};
  let reads=0;
  const invoke=async(method,p)=>{
   reads++;
   if(what==='unavailable')return {ok:false,error:'程序未启用'};
   if(what==='different'||what==='explicit')record.projectId='b';
   if(what==='roundtrip')record.projectRevision+=2;
   if(what==='closed')record.window.host.isDestroyed=()=>true;
   if(what==='replaced')record.window.host={isDestroyed:()=>false};
   if(what==='docked')record.placement='attached';
   if(what==='late'){record.projectId=reads===1?'a':'b';record.projectRevision++;}
   return {ok:true,contact:{id:p.program},session:{id:'old'}};
  };
  const args={action:'program',program:'workspace',...(what==='explicit'?{project_id:'a'}:{})};
  await assert.rejects(programShellCall({record,invoke,args:{method:'conversation',args}}),what==='unavailable'?/未启用/:/已切换|已关闭|已放回/,what);
  assert.equal(reads,what==='late'?2:1,what);
 }
});
test('Code does not repeat program_open or switch projects for a delayed response',async()=>{
 const record={kind:'code',placement:'detached',projectId:'a',window:{host:{isDestroyed:()=>false}}};
 let writes=0;
 const invoke=async(method,p)=>{
  if(p.action==='program_open'){writes++;record.projectId='b';}
  return {ok:true,contact:{id:p.program},session:{id:'a'}};
 };
 await assert.rejects(programShellCall({record,invoke,args:{method:'conversation',args:{action:'program_open',program:'workspace',project_id:'a'}}}),/已切换/);
 assert.equal(writes,1);
});
