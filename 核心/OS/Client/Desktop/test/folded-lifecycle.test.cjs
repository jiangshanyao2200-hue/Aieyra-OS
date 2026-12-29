'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createFoldedOverlay}=require('../host/folded-overlay.cjs');
function harness(){
 const seen=[],handlers=new Map(),views=[];
 const win=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,isVisible:()=>true,isMinimized:()=>false,getContentSize:()=>[980,646],
  contentView:{children:[],addChildView(v){this.children.push(v);},removeChildView(v){this.children=this.children.filter(x=>x!==v);}},
  webContents:{getZoomFactor:()=>1,send:(...a)=>seen.push(a),isDestroyed:()=>false}
 });
 class View{
  constructor(){
   this.webContents=Object.assign(new EventEmitter(),{
    id:views.length+1,isDestroyed:()=>this.disposed,close:()=>{this.disposed=true;},setWindowOpenHandler(){},
    loadURL:()=>new Promise((resolve,reject)=>{this.cancel=reject;}),
    setZoomMode:mode=>{assert(!this.disposed);this.mode=mode;},setZoomFactor(){},
    send:(...a)=>{assert(!this.disposed);this.frames.push(a);}
   });
   this.frames=[];this.disposed=false;views.push(this);
  }
  setBackgroundColor(){}
  setVisible(value){assert(!this.disposed);this.visible=value;}
  setBounds(value){this.bounds=value;}
 }
 const ipcMain={handle:(k,fn)=>handlers.set(k,fn),removeHandler:k=>handlers.delete(k)};
 const open=(options={})=>{
  const overlay=createFoldedOverlay({win,electron:{ipcMain,WebContentsView:View},...options});
  overlay.surface({visible:true,bounds:{x:0,y:300,width:190,height:190},content:{program:'hub',layered:true}});
  return {overlay,view:views.at(-1)};
 };
 return {seen,handlers,open,win};
}
test('closing during load cannot deliver late callbacks to a replacement overlay',async()=>{
 const {open,seen,handlers,win}=harness();
 const old=open(),wc=old.view.webContents;
 const complete=wc.listeners('did-finish-load')[0];
 const gone=wc.listeners('render-process-gone')[0];
 old.overlay.close();
 const next=open();
 // A callback already queued by Chromium can outlive listener removal.
 assert.doesNotThrow(()=>complete());
 gone();old.view.cancel(new Error('navigation cancelled'));
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(wc.listenerCount('did-finish-load'),0);
 assert.equal(wc.listenerCount('render-process-gone'),0);
 assert.deepEqual(seen,[]);
 assert.equal(next.view.frames.length,0);
 assert.equal(next.view.mode,undefined);
 next.view.webContents.emit('did-finish-load');
 assert.equal(next.view.mode,'isolated');
 assert.equal(next.view.frames.filter(a=>a[0]==='folded:frame').length,1);
 assert.ok(handlers.size);
 next.overlay.close();next.overlay.close();
 assert.equal(handlers.size,0);
 assert.equal(win.contentView.children.length,0);
});
test('late load from a destroyed renderer is ignored even before owner teardown',()=>{
 const {open,seen}=harness(),{overlay,view}=open();
 view.webContents.close();
 view.webContents.emit('did-finish-load');
 assert.equal(view.mode,undefined);
 assert.deepEqual(seen,[]);overlay.close();
});
test('live renderer failure is reported and the replacement paints the frame',t=>{
 const {open,seen,win}=harness(),{overlay,view}=open();
 t.after(()=>overlay.close());
 view.webContents.emit('render-process-gone');
 assert.deepEqual(seen.at(-1),['workspace:foldedReady',{ready:false,reason:'unavailable'}]);
 assert.equal(view.disposed,true);
 assert.equal(win.contentView.children.length,0);
 view.webContents.emit('did-finish-load');
 assert.equal(view.frames.length,0);
 overlay.surface({visible:true,bounds:{x:0,y:300,width:190,height:190},content:{program:'hub',layered:true}});
 assert.equal(win.contentView.children.length,1);
 const next=win.contentView.children[0];
 assert.notEqual(next,view);
 next.webContents.emit('did-finish-load');
 assert.equal(next.frames.at(-1)[0],'folded:frame');
 assert.equal(next.frames.filter(frame=>frame[0]==='folded:frame').length,1);
});

test('native material uses only the active expanded agent, never the caller-supplied identity',async t=>{
 const {open,handlers}=harness(),requests=[];
 const {overlay,view}=open({onRead:()=>assert.fail('unexpected session read'),
  onChatMaterial:q=>{requests.push(q);return {ok:true,values:{}};}});
 t.after(()=>overlay.close());
 const wc=view.webContents;
 wc.mainFrame={url:require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../ui/folded-overlay.html')).href};
 const event={sender:wc,senderFrame:wc.mainFrame};
 const content={program:'workspace',task_id:'s',core_epoch:'one',layered:true,expanded:true};
 const update=patch=>overlay.surface({visible:true,bounds:{x:0,y:30,width:480,height:460},content:{...content,...patch}});
 update({});wc.emit('did-finish-load');
 const read=()=>handlers.get('folded:read')(event,{action:'chat_material',program:'center',key:'material:home',
   task_id:'s',core_epoch:'one',channel:'veil',value:0});
 assert.equal((await read()).ok,true);
 assert.equal(requests[0].key,'material:program:workspace');
 assert.equal(requests[0].value,0);
 for(const state of [{expanded:false},{sidebar:true},{history_open:true},{layer_closing:true},{program:'iris'},{task_id:'later'}]){
  update(state);assert.equal((await read()).ok,false);
 }
 assert.equal(requests.length,1);
});

test('draft choice reaches only the matching open program editor and never acts as a send',async t=>{
 const {open,handlers,seen}=harness(),{overlay,view}=open();
 t.after(()=>overlay.close());
 const wc=view.webContents;
 wc.mainFrame={url:require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../ui/folded-overlay.html')).href};
 const event={sender:wc,senderFrame:wc.mainFrame};
 const base={program:'workspace',task_id:'task',core_epoch:'ep',project_id:'proj-a',ready:true,
  configured:true,expanded:true,input:true,edit_revision:7,generation:0,draftConflict:{id:'first'}};
 const paint=async changes=>{
  overlay.surface({visible:true,bounds:{x:0,y:30,width:480,height:460},content:{...base,...changes}});
  if(!view.frames.length)wc.emit('did-finish-load');
  for(const [k,p] of view.frames.splice(0)){
   if(k==='folded:prepare')await handlers.get('folded:prepared')(event,{token:p.token});
   else view.frames.push([k,p]);
  }
  const frame=view.frames.findLast(([name])=>name==='folded:frame')[1];
  await handlers.get('folded:painted')(event,{revision:frame.frame_revision});
  return frame.frame_revision;
 };
 const packet=(id='first',choice='local')=>JSON.stringify({id,choice});
 const edit={action:'draft_resolve',task_id:'task',core_epoch:'ep',project_id:'proj-a',generation:0,
  text:packet(),edit_revision:7,frame_revision:await paint()};
 const attempt=change=>handlers.get('folded:action')(event,{...edit,...change});
 const received=()=>seen.filter(([name])=>name==='workspace:foldedAction').map(([,p])=>p);
 for(const change of [{edit_revision:8},{project_id:'proj-b'},{task_id:'different'},{frame_revision:undefined},
   {text:packet('other')},{text:'{'},{text:packet('first','send')},{text:'x'.repeat(161)}]){
  assert.equal((await attempt(change)).ok,false);
 }
 assert.deepEqual(received(),[]);
 assert.equal((await attempt()).ok,true);
 assert.equal(received()[0].action,'draft_resolve');
 assert.equal(received()[0].text,packet());
 for(const change of [{history_open:true},{decision:{key:'ask'}},{draftConflict:{id:'first',busy:true}},
   {draftConflict:{id:'first',blocked:'核对待发消息'}},{draftConflict:{id:'new'}},{attachmentPending:true},{sendBusy:true}]){
  const frame_revision=await paint(change);
  assert.equal((await attempt({frame_revision})).ok,false);
 }
 assert.equal(received().length,1);
 const frame_revision=await paint({draftConflict:{id:'second'}});
 assert.equal((await attempt({frame_revision,text:packet('second','saved')})).ok,true);
 assert.equal(received().length,2);
});

test('detached programs preserve draft conflict details only for their active session',async()=>{
 const {programShellCall}=require('../host/program-agent-overlay.cjs');
 const record={kind:'code',placement:'detached',visible:true,receiptLife:1,projectId:'proj-a',projectRevision:1,
  window:{host:{isDestroyed:()=>false,isMinimized:()=>false},webContents:{isDestroyed:()=>false}}};
 const conflict={ok:false,error:'不同草稿',conflict:true,revision:'v2',draft:{value:'已存稿',attachments:[],outbox:[]}};
 const save=(id,move=false)=>programShellCall({record,args:{method:'conversation',args:{action:'draft_shared_save',id,project_id:'proj-a'}},
  invoke:async(_,p)=>{
   if(p.action==='program')return {ok:true,contact:{id:'c-'+p.program},session:{id:p.program==='workspace'?'ws-a':'ex-a'}};
   assert.equal(p.id,'ws-a');
   if(move)record.projectRevision++;
   return structuredClone(conflict);
  }});
 assert.deepEqual(await save('ws-a'),conflict);
 await assert.rejects(save('unrelated'));
 await assert.rejects(save('ws-a',true),/编程项目已切换/);
});

