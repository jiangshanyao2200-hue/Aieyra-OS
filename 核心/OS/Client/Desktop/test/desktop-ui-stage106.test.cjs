'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');

function makeMiniDoc(){
 const make=tag=>{
  const node={
   tagName:String(tag||'div').toUpperCase(),
   nodeType:1,
   className:'',
   textContent:'',
   hidden:false,
   disabled:false,
   dataset:{},
   children:[],
   attributes:new Map(),
   style:{setProperty(){},removeProperty(){}},
   classList:{
    set:new Set(),
    add(...ks){ks.forEach(k=>this.set.add(k));},
    remove(...ks){ks.forEach(k=>this.set.delete(k));},
    toggle(k,v){if(v===undefined)v=!this.set.has(k);if(v)this.set.add(k);else this.set.delete(k);},
    contains(k){return this.set.has(k);},
   },
   setAttribute(k,v){this.attributes.set(k,String(v));},
   getAttribute(k){return this.attributes.get(k);},
   removeAttribute(k){this.attributes.delete(k);},
   append(...items){
    for(const item of items){
     if(item==null)continue;
     if(typeof item==='string')this.children.push({nodeType:3,data:item,textContent:item,parentNode:this});
     else{item.parentNode=this;this.children.push(item);}
    }
   },
   prepend(...items){
    for(const item of items.reverse()){
     if(item==null)continue;
     item.parentNode=this;this.children.unshift(item);
    }
   },
   replaceChildren(...items){this.children=[];this.append(...items);},
   remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}},
   querySelector(){return null;},
   querySelectorAll(){return [];},
   contains(){return false;},
   matches(){return false;},
   focus(){},
  };
  return node;
 };
 const doc={createElement:make,defaultView:{clearTimeout(){},setTimeout(){return 1;}}};
 return {doc,make};
}

test('Stage 106 P1-1: bindCanvasHandoff handles detached Code window without saveCode crashing',async()=>{
 const {bindCanvasHandoff}=await import('../ui/canvas-handoff.mjs');
 const calls=[];
 let err='';
 const receive=bindCanvasHandoff(
  {workspaceOnPrepareClose:cb=>cb,canvasPrepared:async p=>{calls.push(p);return {ok:true};}},
  {workspace:null,saveCode:null,onError:m=>{err=m;}}
 );
 await receive({type:'prepare-drafts',program:'code',id:'c1'});
 assert.equal(err,'');
 assert.deepEqual(calls,[{id:'c1',program:'code',ok:true}]);
});

test('Stage 106 P1-2: setupDraftReview detects {ok:false} response and blocks cancel while submitting',async t=>{
 const {setupDraftReview}=await import('../ui/program-agent-overlay.mjs');
 class Element extends EventTarget {
  constructor(tag){super();this.tag=tag;this.children=[];this.dataset={};this.textContent='';}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  setAttribute(k,v){this[k]=v;}
  showModal(){this.open=true;}
  close(){this.open=false;}
  focus(){}
  all(){return [this,...this.children.flatMap(x=>x.all())];}
 }
 const input=new Element('textarea'),body=new Element('body');
 const doc={body,createElement:tag=>new Element(tag),getElementById:id=>id==='message'?input:null};
 const value={program:'settings',task_id:'s',core_epoch:'e',edit_revision:1,input:true,expanded:true,configured:true,ready:true,
  draftConflict:{id:'c1',local:{text:'a'},saved:{text:'b'},blocked:'',busy:false}};
 let release;
 const review=setupDraftReview(doc,()=>value,()=>new Promise(r=>{release=r;}));
 body.append(review.entry);review.paint(value);
 t.after(()=>review.close());
 review.entry.onclick();
 const dialog=body.children.find(c=>c.tag==='dialog');
 const pick=body.all().find(n=>n.textContent==='保留本窗草稿');
 const pending=pick.onclick();
 // Esc cancel during in-flight submit must NOT dismiss the dialog.
 dialog.oncancel({preventDefault(){}});
 assert.equal(dialog.open,true);
 // Resolving with {ok:false} must keep dialog open with an alert instead of silently dismissing.
 release({ok:false,error:'conflict'});
 await pending;
 assert.equal(dialog.open,true);
 assert.ok(body.all().some(n=>n.role==='alert'&&n.textContent.includes('草稿选择未确认')));
});

test('Stage 106 P1-6/P1-7: homeWorkReaders handles non-JSON terminal receipt and OperationTerminalJournal backs off on errors',async()=>{
 const {homeWorkReaders}=await import('../ui/work-surface.mjs');
 const snap={session_id:'s1',core_epoch:'e1',roles:[{role:'matrix',id:'matrix',generation:2}],activity:{items:[]}};
 const readers=homeWorkReaders(
  {receipt:async()=>({ok:true,pending:false,output:'not-json-plain-text'}),terminalRead:async()=>{throw Error('should not call');}},
  ()=>snap
 );
 const nonPending=await readers.readTerminal({role:'matrix',call_id:'call-1',generation:2});
 assert.deepEqual(nonPending,{ok:true,no_process:true});

 const {OperationTranscript}=await import('../ui/operation-terminal.mjs');
 const journal=new OperationTranscript();
 journal.bind({core_epoch:1},{task_id:'t1',agent_id:'matrix',generation:1});
 journal.ingest({operations:[{call_id:'c1',member:'matrix',generation:1,tool:'read_file',state:'running',revision:1}]});
 let attempts=0;
 await journal.refreshReceipts(async()=>{attempts++;throw Error('transient');});
 assert.equal(attempts,1);
 // Immediate second poll must respect retryAt backoff instead of hammering IPC.
 await journal.refreshReceipts(async()=>{attempts++;throw Error('transient');});
 assert.equal(attempts,1);
});

test('Stage 106 P2-3: modelEndpoint rejects dot-segment models and post-substitution traversal',async()=>{
 const {modelEndpoint}=await import('../ui/model-endpoint.mjs');
 assert.throws(()=>modelEndpoint('https://api.example.com/v1','google_generate','..'),/路径/);
 assert.throws(()=>modelEndpoint('https://api.example.com/v1','google_generate','.'),/路径/);
 assert.throws(()=>modelEndpoint('https://api.example.com/v1','chat_completions','..','v1/{model}/chat'),/路径/);
 const ok=modelEndpoint('https://api.example.com/v1','google_generate','gemini-2.5-pro','',false);
 assert.ok(ok.endsWith('/models/gemini-2.5-pro:generateContent'));
});

test('Stage 106 P2-4: Tool presentation renderers tolerate null/primitive entries and enforce bounds',async()=>{
 const {renderToolValue}=await import('../../../Tool/presentation/value.mjs');
 const {renderPackageDigest}=await import('../../../Tool/presentation/desktop.mjs');
 const {createToolProjection}=await import('../../../Tool/presentation/projection.mjs');
 const {doc}=makeMiniDoc();
 const valNode=renderToolValue(doc,{ok:true,output:[null,42,{type:'text',text:'hello'}]});
 assert.ok(valNode.children.length>=3);

 const pkgId='mod:test.demo@'+'a'.repeat(64);
 const bigBlocks=Array.from({length:250},(_,i)=>i===0?null:{type:'text',text:'row-'+i});
 const digest=renderPackageDigest(doc,{state:'completed',preview:{package:pkgId,data:{output:bigBlocks}}});
 assert.ok(digest);

 for(const [kind,preview] of [
  ['toolbox',{tools:[null,'browser',{name:'ok'}]}],
  ['decision',{question:'pick',options:[null,'yes',{label:'no'}]}],
  ['project',{files:[null,'a.go',{path:'b.go'}]}],
  ['workflow',{steps:[null,'s1',{id:'s2',title:'step 2'}]}],
  ['agents',{agents:[null,{id:'a1',name:'helper'}]}],
  ['image',{images:[null,'a.png',{path:'b.png'}]}],
 ]){
  const proj=createToolProjection(doc,{kind});
  assert.doesNotThrow(()=>proj.update({id:'id-'+kind,state:'completed',preview}));
  proj.close();
 }
});

test('Stage 106 P2-6/P2-7/P2-8: Halo chunked read, history highlight cap & unsorted paintHistoryMarks',async()=>{
 const {createHaloStore}=require('../../../Halo/runtime/settings.cjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'halo-stage106-'));
 const cfg=path.join(dir,'config.json');
 const haloFile=path.join(dir,'halo.json');
 try{
  fs.writeFileSync(haloFile,JSON.stringify({schema:1,selection:null})+'\n');
  const store=createHaloStore(cfg);
  const res=store.read();
  assert.equal(res.ok,true);
  assert.equal(res.selection,null);
  fs.writeFileSync(haloFile,'x'.repeat(75000));
  const big=store.read();
  assert.equal(big.ok,false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}

 const {highlight}=await import('../ui/history-search.mjs');
 const {doc,make}=makeMiniDoc();
 const oldDoc=globalThis.document;
 globalThis.document=doc;
 try{
  const target=make('span');
  const repeated='needle '.repeat(500);
  highlight(target,repeated,'needle');
  const marks=target.children.filter(c=>c.tagName==='MARK');
  assert.ok(marks.length>0&&marks.length<=32,'highlight must cap mark nodes at 32');
 }finally{globalThis.document=oldDoc;}
});

test('Stage 106 P2-10: no project launcher or editor controls on the observer canvas',()=>{
 const fs=require('node:fs'),path=require('node:path');
 for(const name of ['code.mjs','map-inspection.mjs','code.css']){
  const source=fs.readFileSync(path.join(__dirname,'../../../Program/code',name),'utf8');
  assert.doesNotMatch(source,/setupProjectMenu|code-projects|code-chooser|code-read-source|code-review-proposal/);
 }
});
