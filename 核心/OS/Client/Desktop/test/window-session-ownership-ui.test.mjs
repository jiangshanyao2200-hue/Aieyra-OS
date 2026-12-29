import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

function makeNode(tag='div'){
 const classes=new Set(),attrs=new Map(),styles=new Map(),children=[];
 const node=Object.assign(new EventTarget(),{
  tagName:tag.toUpperCase(),nodeType:1,id:'',className:'',hidden:false,disabled:false,value:'',textContent:'',
  dataset:{},children,parentNode:null,parentElement:null,offsetWidth:80,offsetHeight:24,
  selectionStart:0,selectionEnd:0,selectionDirection:'none',
  classList:{
   add(...cs){for(const c of cs)classes.add(c);},
   remove(...cs){for(const c of cs)classes.delete(c);},
   toggle(c,force){const on=force===undefined?!classes.has(c):!!force;if(on)classes.add(c);else classes.delete(c);return on;},
   contains(c){return classes.has(c);},
  },
  style:{
   cssText:'',
   setProperty(k,v){styles.set(k,v);this[k]=v;},
   getPropertyValue(k){return styles.get(k)||'';},
   removeProperty(k){styles.delete(k);delete this[k];},
   *[Symbol.iterator](){yield* styles.keys();}
  },
  setAttribute(k,v){attrs.set(k,String(v));},
  getAttribute(k){return attrs.get(k)??null;},
  removeAttribute(k){attrs.delete(k);},
  hasAttribute(k){return attrs.has(k);},
  toggleAttribute(k,v){if(v)attrs.set(k,'');else attrs.delete(k);},
  append(...ns){for(const n of ns){n.parentNode=n.parentElement=node;children.push(n);}},
  prepend(...ns){for(const n of ns){n.parentNode=n.parentElement=node;children.unshift(n);}},
  remove(){node.parentNode=node.parentElement=null;},
  querySelector(sel){
   if(sel==='.esc-stop-text')return children[1]||null;
   if(sel==='.status-readout')return node._readout||(node._readout=makeNode('span'));
   return null;
  },
  querySelectorAll:()=>[],
  closest:()=>null,
  matches:()=>false,
  contains:n=>n===node,
  getBoundingClientRect:()=>({left:0,top:0,right:800,bottom:48,width:800,height:48}),
  focus(){},blur(){},click(){if(typeof node.onclick==='function')node.onclick();},
 });
 Object.defineProperty(node,'innerHTML',{
  get(){return '';},
  set(_v){
   const a=makeNode('span'),b=makeNode('span');
   children.length=0;children.push(a,b);
  }
 });
 return node;
}

test('bindEscStop ignores stale expectedKey from Gen 1 on Gen 2 and clears armed state on visibilitychange hide',async()=>{
 const {bindEscStop}=await import('../ui/esc-stop.mjs');
 let now=100,clicks=0,gen=2;
 const timers=new Map();let tid=0;
 const win=Object.assign(new EventTarget(),{
  performance:{now:()=>now},
  MutationObserver:class{observe(){} disconnect(){}},
  setTimeout:(fn,ms)=>{const id=++tid;timers.set(id,{fn,ms});return id;},
  clearTimeout:id=>timers.delete(id),
 });
 const body=makeNode('body');body.classList.add('reduce-motion');
 const stopButton=makeNode('button');stopButton.onclick=()=>{clicks++;};
 const doc=Object.assign(new EventTarget(),{
  defaultView:win,body,hidden:false,
  createElement:makeNode,
  getElementById:id=>id==='stop'?stopButton:null,
 });
 const esc=bindEscStop({doc,stop:stopButton,token:()=>`s1:${gen}`});
 try{
  // Arm Gen 2 once.
  assert.equal(esc.press('s1:2'),false);
  assert.equal(clicks,0);
  // Stale Esc from Gen 1 MUST NOT fire stop on Gen 2!
  assert.equal(esc.press('s1:1'),false);
  assert.equal(clicks,0);
  // Minimize / hide clears armed state!
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(esc.press('s1:2'),false);
  doc.hidden=false;
  // Next press on Gen 2 must re-arm (returns false), NOT immediately stop!
  assert.equal(esc.press('s1:2'),false);
  assert.equal(clicks,0);
  // Second press on live Gen 2 stops cleanly.
  assert.equal(esc.press('s1:2'),true);
  assert.equal(clicks,1);
 }finally{esc.close();}
});

test('setupFoldedSurface emits matrix generation and blocks stale Gen-1 stop & escape on Gen-2',async t=>{
 const {setupFoldedSurface}=await import('../ui/folded-surface.mjs');
 const oldInnerW=globalThis.innerWidth,oldInnerH=globalThis.innerHeight,oldGetCS=globalThis.getComputedStyle,oldMM=globalThis.matchMedia,oldDoc=globalThis.document;
 t.after(()=>{
  globalThis.innerWidth=oldInnerW;globalThis.innerHeight=oldInnerH;
  globalThis.getComputedStyle=oldGetCS;globalThis.matchMedia=oldMM;globalThis.document=oldDoc;
 });
 globalThis.innerWidth=1200;globalThis.innerHeight=800;
 globalThis.getComputedStyle=()=>({getPropertyValue:()=>'',fontFamily:'sans-serif',fontSize:'14px'});
 globalThis.matchMedia=()=>({matches:false});

 const body=makeNode('body'),docEl=makeNode('html'),msg=makeNode('textarea');
 const presence=makeNode('div'),avatar=makeNode('img'),glyph=makeNode('span');
 const win=Object.assign(new EventTarget(),{
  requestAnimationFrame:()=>1,cancelAnimationFrame(){},
 });
 const doc=Object.assign(new EventTarget(),{
  defaultView:win,body,documentElement:docEl,hidden:false,
  getElementById:id=>({message:msg,presence,'presence-avatar':avatar,'presence-glyph':glyph})[id]||null,
  querySelector:()=>null,
 });
 globalThis.document=doc;

 let onAction=null,sentPayloads=[],stops=[],escapes=[];
 let snap={session_id:'s1',core_epoch:'ep1',roles:[{role:'matrix',generation:2,state:'running'}]};
 const api={
  onFoldedAction:fn=>{onAction=fn;return ()=>{};},
  foldedSurface:async p=>{sentPayloads.push(p);return {ok:true,ready:true};},
 };
 const surf=setupFoldedSurface(api,{
  navigation:{current:'settings-view'},
  companion:{overlayState:{name:'Eyra',label:'',body:'',kind:'body',active:true},profile:{roles:{matrix:{ring:'pulse'}}},nativeBackground:false},
  snapshot:()=>snap,
  toggle(){},history(){},send(){},
  stop:g=>stops.push(g),
  escape:k=>escapes.push(k),
 },doc);
 t.after(()=>surf.close());

 surf.paint();
 assert.equal(sentPayloads.at(-1)?.content?.generation,2);

 // Stale Gen-1 stop & escape MUST be ignored when Gen-2 is active.
 for(const generation of [undefined,null,0,1,3,'2',2.5]){
  await onAction({action:'stop',task_id:'s1',core_epoch:'ep1',generation});
  await onAction({action:'escape',task_id:'s1',core_epoch:'ep1',generation});
 }
 assert.deepEqual(stops,[]);
 assert.deepEqual(escapes,[]);

 // Counterexample: matching Gen-2 stop & escape succeed with exact generation/token.
 await onAction({action:'stop',task_id:'s1',core_epoch:'ep1',generation:2});
 await onAction({action:'escape',task_id:'s1',core_epoch:'ep1',generation:2});
 assert.deepEqual(stops,[2]);
 assert.equal(escapes.length,1);
 snap={...snap,core_epoch:'ep2'};
 await onAction({action:'escape',task_id:'s1',core_epoch:'ep2',generation:2});
 assert.equal(escapes.length,2);
 assert.notEqual(escapes[0],escapes[1],'Esc must be armed again after a Core restart');
});

test('setupProgramAgentWindow ignores stale describe() after newer aieyraCanvasProject and accepts A->B->A revision bump',async t=>{
 const {setupProgramAgentWindow}=await import('../ui/program-agent-window.mjs');
 const oldDoc=globalThis.document,oldWin=globalThis.window,oldCE=globalThis.CustomEvent;
 t.after(()=>{globalThis.document=oldDoc;globalThis.window=oldWin;globalThis.CustomEvent=oldCE;});

 const doc=Object.assign(new EventTarget(),{
  body:makeNode('body'),
  getElementById(id){
   if(!this._els)this._els=new Map();
   if(!this._els.has(id)){const n=makeNode('div');n.ownerDocument=this;n.parentElement=makeNode('div');this._els.set(id,n);}
   return this._els.get(id);
  },
  querySelector:()=>makeNode('button'),
  createElement(tag){const n=makeNode(tag);n.ownerDocument=this;return n;},
  createElementNS(_ns,tag){const n=makeNode(tag);n.ownerDocument=this;return n;},
 });
 const events=[];
 doc.addEventListener('workspace-project-change',e=>events.push(e.detail));
 let pushProject=null;
 const win=Object.assign(new EventTarget(),{
  aieyraCanvasProject:fn=>{pushProject=fn;return ()=>{};},
  aieyraTips:{},
  ResizeObserver:class{observe(){} disconnect(){}},
  CustomEvent:globalThis.CustomEvent,
  getComputedStyle:()=>({getPropertyValue:()=>'',fontFamily:'sans-serif',fontSize:'14px'}),
  matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),
  clearTimeout(){},setTimeout:()=>1,
  requestAnimationFrame:()=>1,cancelAnimationFrame(){},
 });
 doc.defaultView=win;
 globalThis.document=doc;globalThis.window=win;

 const desc=deferred();
 const api={
  describe:()=>desc.promise,
  program:async()=>({ok:true,sessions:[],models:[]}),
  onProgramSidebar:()=>()=>{},
  onFoldedAction:()=>()=>{},
  onSettingsChanged:()=>()=>{},
  profile:async()=>({}),
 };
 const setupPromise=setupProgramAgentWindow(api,{kind:'workspace',projectId:null,projectRevision:0},()=>{},()=>({}));
 // Push B (rev 2) BEFORE describe() resolves with stale A (rev 1)!
 pushProject({id:'proj-b',revision:2});
 desc.resolve({ok:true,projectId:'proj-a',projectRevision:1});
 const close=await setupPromise;
 try{
  // Stale describe(proj-a, rev 1) MUST NOT overwrite proj-b (rev 2)!
  assert.deepEqual(events,[{projectId:'proj-b',projectRevision:2}]);
  // Older revision push ignored; A->B->A (proj-a, rev 3) accepted!
  pushProject({id:'proj-a',revision:1});
  pushProject({id:'proj-a',revision:0});
  pushProject({id:'proj-a'});
  assert.equal(events.length,1);
  pushProject({id:'proj-a',revision:3});
  assert.deepEqual(events.at(-1),{projectId:'proj-a',projectRevision:3});
 }finally{close();}
});

async function codeSurface(t,pending){
 const {setupProgramAgentSurface}=await import('../ui/program-agent-surface.mjs');
 const win=Object.assign(new EventTarget(),{devicePixelRatio:1});
 const doc=Object.assign(new EventTarget(),{
  defaultView:win,body:makeNode('body'),documentElement:makeNode('html'),hidden:false,
  getElementById:()=>null,querySelector:()=>null,
 });
 const globals={document:doc,innerWidth:1200,innerHeight:800,matchMedia:()=>({matches:false}),
  getComputedStyle:()=>({getPropertyValue:()=>'',fontFamily:'sans-serif',fontSize:'14px'})};
 const saved=Object.fromEntries(Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 Object.assign(globalThis,globals);
 t.after(()=>{for(const key of Object.keys(globals))if(saved[key])Object.defineProperty(globalThis,key,saved[key]);else delete globalThis[key];});
 const navigation={current:'code-module-view',projectId:'proj-a'};
 const contact={id:'mira',name:'Mira',program:'workspace',model_id:'model'};
 const frames=[],errors=[],calls=[],reports=[],snapshot={},peer={};
 doc.addEventListener('aieyra:program-agent',e=>reports.push(e.detail));
 let action;
 const api={
  onFoldedAction:fn=>{action=fn;return ()=>{};},
  foldedSurface:async p=>{if(p.content)frames.push(p.content);return {ok:true};},
  conversationAttachment:async()=>({ok:true}),
  async conversation(p){
   if(p.action==='program_open'){
    if(pending&&p.project_id==='proj-a')await pending;
    return {configured:true,contact,session:{id:'mira-'+p.project_id}};
   }
   if(p.action==='program'&&p.program==='executor')return {contact:{id:'aria',name:'Aria',program:'executor'},configured:!!peer.agent,session:peer.agent};
   if(p.action==='draft_shared_load')return {draft:{},revision:'v1'};
   if(p.action==='snapshot')return {core_epoch:'ep',agent:{id:p.id,generation:2,state:'running'},...(p.id===peer.agent?.id?peer:snapshot)};
   calls.push(p);return {ok:true};
  },
 };
 const surface=setupProgramAgentSurface(api,{navigation,onError:e=>errors.push(e)},doc);
 t.after(()=>surface.close());
 surface.connectStore({subscribe(fn){fn([contact]);return ()=>{};},avatar:()=>''});
 await new Promise(r=>setImmediate(r));
 return {calls,action,errors,frames,reports,surface,snapshot,peer,switchTo(projectId){
  navigation.projectId=projectId;
  doc.dispatchEvent(new CustomEvent('code-project-change',{detail:{projectId}}));
 }};
}

test('program work streams publish same-row edits to folded and open readers, skipping repeated or stale snapshots',async t=>{
 const {surface,snapshot,frames,errors}=await codeSurface(t);
 async function stream(revision,phase,text){
  snapshot.live={generation:2,body_id:'turn-2',revision,phase,[phase==='thinking'?'thought':'text']:text};
  await surface.refresh();
  assert.deepEqual(errors,[]);
 }
 await stream(1,'thinking','核对');
 assert.equal(frames.at(-1).compact_live.at(-1).text,'核对');
 await stream(2,'thinking','核对回执');
 assert.equal(frames.at(-1).compact_live.at(-1).text,'核对回执');
 surface.toggle();
 const lastBody=()=>frames.at(-1).messages.findLast(m=>m.work).work.journal.rows.at(-1).text;
 await stream(3,'body','收到 A');
 assert.equal(lastBody(),'收到 A');
 await stream(4,'body','收到 B');
 assert.equal(lastBody(),'收到 B');
 const count=frames.length;
 await stream(4,'body','收到 B');
 await stream(3,'body','收到 A');
 assert.equal(lastBody(),'收到 B');
 assert.equal(frames.length,count);
});

test('Code rechecks the delegated command result even if its transport already says completed',async t=>{
 const {summarizeToolTicker}=await import('../../../../../中枢/UI/chat-tool-stream.mjs');
 const {surface,peer,frames,errors}=await codeSurface(t);
 peer.agent={id:'aria-proj-a',generation:5,state:'running'};
 async function receipt(exit_code){
  peer.activity={items:[{id:'exec-7',tool:'exec_command',generation:5,state:'completed',preview:{result:{exit_code}}}]};
  await surface.refresh();
  assert.deepEqual(errors,[]);
  return summarizeToolTicker(frames.at(-1).compact_tools);
 }
 assert.equal((await receipt(0)).state,'done');
 const updated=await receipt(7);
 assert.equal(updated.member,peer.agent.id);
 assert.equal(updated.state,'failed');
 const count=frames.length;
 await receipt(7);
 assert.equal(frames.length,count);
});

test('Code stop, escape and compact require the displayed generation and project',async t=>{
 const {calls,errors,action,frames,surface}=await codeSurface(t);
 assert.deepEqual(errors,[]);
 const {task_id,core_epoch,project_id,generation}=frames.at(-1);
 const owner={task_id,core_epoch,project_id,generation};
 assert.equal(project_id,'proj-a');assert.equal(generation,2);
 surface.toggle();
 assert.equal(frames.at(-1).expanded,true);
 for(const actionName of ['stop','compact','escape']){
  for(const stale of [{generation:1},{generation:undefined},{generation:0},{generation:'2'},{project_id:undefined},{project_id:'proj-b'},{core_epoch:'old:program:1'}]){
   await action({...owner,...stale,action:actionName});
  }
 }
 assert.deepEqual(calls,[]);
 assert.equal(frames.at(-1).expanded,true);
 await action({...owner,action:'escape'});
 assert.equal(frames.at(-1).expanded,false);
 await action({...owner,action:'stop'});
 await action({...owner,action:'compact'});
 assert.deepEqual(calls.map(p=>[p.action,p.id,p.generation,p.project_id]),[
  ['cancel','mira-proj-a',2,'proj-a'],['compact','mira-proj-a',2,'proj-a'],
 ]);
 assert.deepEqual(errors,[]);
});

test('Code starts the next project without waiting for the previous binding',async t=>{
 const slow=deferred();
 const {switchTo,frames,errors}=await codeSurface(t,slow.promise);
 switchTo('proj-b');
 await new Promise(r=>setImmediate(r));
 const beforeRelease=frames.at(-1);
 slow.resolve();
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(errors,[]);
 assert.equal(beforeRelease.task_id,'mira-proj-b');
 assert.equal(frames.at(-1).task_id,'mira-proj-b');
});

test('Code rejects actions from the previous visit to A even if its session and generation match',async t=>{
 const {switchTo,frames,errors,action,reports,calls}=await codeSurface(t);
 const first=frames.at(-1);
 for(const project of ['proj-b','proj-a']){
  switchTo(project);
  await new Promise(r=>setImmediate(r));
  assert.equal(reports.at(-1).project_id,project);
 }
 const current=frames.at(-1);
 assert.equal(first.task_id,current.task_id);
 assert.equal(first.generation,current.generation);
 assert.notEqual(first.core_epoch,current.core_epoch);
 for(const kind of ['stop','compact'])await action({...first,action:kind});
 assert.deepEqual(calls,[]);
 await action({...current,action:'stop'});
 assert.deepEqual(calls,[{action:'cancel',id:current.task_id,project_id:'proj-a',generation:2}]);
 assert.deepEqual(errors,[]);
});

test('setupSessionStatus invalidates slow Code project-B read on code-project-change B->A',async t=>{
 const {setupSessionStatus}=await import('../ui/session-status.mjs');
 const doc=new EventTarget(),changes=[],notices=[];
 const element=()=>Object.assign(new EventTarget(),{
  ownerDocument:doc,dataset:{},classList:{add(){}},append(){},remove(){},setAttribute(){},removeAttribute(){},
 });
 const model=element(),code=element(),indicators=element();
 indicators.hidden=false;
 code.dataset.projectId='proj-b';
 doc.defaultView=Object.assign(new EventTarget(),{CustomEvent,clearTimeout});
 doc.body=element();
 doc.createElement=element;
 doc.getElementById=id=>({'session-indicators':indicators,'model-display':model,'code-module-view':code})[id];
 const navigation={current:'code-module-view',projectId:'proj-b',is(id){return this.current===id;}};
 const dProjB=deferred();
 const api={
  async conversation(p){
   if(p.action==='models')return {ok:true,models:[]};
   if(p.action==='program'&&p.project_id==='proj-b')return dProjB.promise;
   if(p.action==='program'&&p.project_id==='proj-a')return {configured:true,contact:{id:'mira',name:'Mira',model_id:'model-a'},session:{id:'mira-a',model_id:'model-a'}};
   if(p.action==='session_usage')return {sessions:[{id:p.id,title:'Mira',model_id:p.id==='mira-a'?'model-a':'model-b',roles:[]}]};
   return {ok:true};
  }
 };
 const status=setupSessionStatus(api,navigation,{doc,home:()=>({session_id:'home'}),changed:v=>changes.push(v),notice:e=>notices.push(e)});
 t.after(()=>status.close());
 status.start();
 // Switch B -> A while proj-b read is still pending!
 navigation.projectId='proj-a';code.dataset.projectId='proj-a';
 doc.dispatchEvent(new CustomEvent('code-project-change',{detail:{projectId:'proj-a'}}));
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 assert.equal(changes.at(-1)?.id,'mira-a');
 // Delayed proj-b response arrives -> MUST NOT overwrite proj-a topbar!
 dProjB.resolve({configured:true,contact:{id:'mira',name:'Mira',model_id:'model-b'},session:{id:'mira-b',model_id:'model-b'}});
 await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 assert.equal(changes.at(-1)?.id,'mira-a');
 assert.equal(changes.some(c=>c.id==='mira-b'),false);
 const postSwitch=changes.length;
 doc.dispatchEvent(new CustomEvent('aieyra:program-agent',{detail:{
  program:'workspace',project_id:'proj-b',configured:true,contact:{id:'mira'},session:{id:'mira-b'},
 }}));
 assert.equal(changes.length,postSwitch,'an inactive project must not replace the title bar');
 doc.dispatchEvent(new CustomEvent('aieyra:program-agent',{detail:{
  program:'workspace',project_id:'proj-a',configured:true,contact:{id:'mira'},session:{id:'mira-a'},
 }}));
 status.suspend();
 navigation.projectId='proj-b';code.dataset.projectId='proj-b';
 doc.dispatchEvent(new CustomEvent('code-project-change',{detail:{projectId:'proj-b'}}));
 const resumeIndex=changes.length;
 status.resume();
 await new Promise(r=>setImmediate(r));
 assert.equal(changes.at(-1)?.id,'mira-b');
 assert.equal(changes.slice(resumeIndex).some(c=>c.id==='mira-a'),false);
 assert.deepEqual(notices,[]);
});

test('source contracts: folded-overlay forwards generation/project/frame_revision, program-agent-surface fences files/stop/attachments, session-status handles code-project-change, program-agent-overlay guards resend, app.mjs guards stopMatrix',()=>{
 const foldedUi=fs.readFileSync(path.join(here,'../ui/folded-overlay.mjs'),'utf8');
 assert.match(foldedUi,/project_id:frame\.project_id,generation:frame\.generation,frame_revision:frame\.frame_revision/);
 assert.match(foldedUi,/api\.read\(\{\.\.\.p,action,task_id:frame\.task_id,core_epoch:frame\.core_epoch,project_id:frame\.project_id,frame_revision:frame\.frame_revision\}\)/);

 const surf=fs.readFileSync(path.join(here,'../ui/program-agent-surface.mjs'),'utf8');
 const activeIdx=surf.indexOf("if(!active())return;const own=revision");
 const filesIdx=surf.indexOf("if(p.action==='files'){");
 assert.ok(activeIdx>0&&filesIdx>activeIdx,'files action must run AFTER active() and core_epoch verification');
 assert.match(surf,/!Number\.isSafeInteger\(p\.generation\)\|\|p\.generation<=0\|\|p\.generation!==s\.generation\)return;/);
 assert.match(surf,/const own=revision;\s*r\.attaching=true;paint\(\);try\{const value=check\(await api\.conversationAttachment/);
 assert.match(surf,/const result=await api\.codeMap\(\{id:projectId,action\}\);\s*if\(closed\|\|paused\|\|own!==revision\|\|canvasId\(\)!==projectId\)return;/);

 const overlayUi=fs.readFileSync(path.join(here,'../ui/program-agent-overlay.mjs'),'utf8');
 assert.match(overlayUi,/project_id:frame\.project_id,generation:frame\.generation,frame_revision:frame\.frame_revision/);
 const submitIdx=overlayUi.indexOf("e.detail.submit=async()=>{");
 const preCheckIdx=overlayUi.indexOf("if(frame().task_id!==scope||frame().core_epoch!==epoch)throw Error('会话已切换，编辑内容已保留。');",submitIdx);
 const sendCallIdx=overlayUi.indexOf("const sent=await action('resend'",submitIdx);
 assert.ok(submitIdx>0&&preCheckIdx>submitIdx&&preCheckIdx<sendCallIdx,'message-resend must check session/epoch BEFORE calling action(resend)');

 const statusUi=fs.readFileSync(path.join(here,'../ui/session-status.mjs'),'utf8');
 assert.match(statusUi,/doc\.addEventListener\('code-project-change',codeProjectChanged\)/);
 assert.match(statusUi,/source\.project_id&&source\.project_id!==programSelection\(program\)\?\.project_id/);

 const appSrc=fs.readFileSync(path.join(here,'../../../Program/os/app.mjs'),'utf8');
 assert.match(appSrc,/async function stopMatrix\(expectedGeneration\)/);
 assert.match(appSrc,/expectedGeneration!==undefined&&\(!Number\.isSafeInteger\(expectedGeneration\)\|\|expectedGeneration<=0\|\|expectedGeneration!==liveGen\)\)return;/);
 assert.match(appSrc,/foldedEscape=expectedKey=>escStop\?\.press\(expectedKey\);/);
 assert.match(appSrc,/token:\(\)=>matrixStopKey\(snapshot\)/);
});
