// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: load; turn; harness
// Impact: python -B scripts/code-atlas.py show Client/Desktop/test/browser-ui-events.test.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const load=()=>import(pathToFileURL(path.join(__dirname,'../ui/browser.mjs')).href);
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function harness(t){
 const nodes=new Map();let writes=0,timers=0,cleared=0,interval;
 const doc=new EventTarget();
 function node(tag){
  const n=new EventTarget(),attrs=new Map();
  Object.assign(n,{tag,ownerDocument:doc,dataset:{},children:[],clientWidth:320,classList:{toggle(){}},
   before(child){this.previousElementSibling=child;},after(child){this.sibling=child;},remove(){this.removed=true;},
   append(...children){this.children.push(...children);},replaceChildren(...children){writes++;this.children=children;},
   setAttribute(k,v){writes++;attrs.set(k,String(v));},getAttribute:k=>attrs.get(k),toggleAttribute(k,on){if(on)attrs.set(k,'');else attrs.delete(k);}
  });
  Object.defineProperties(n,{firstChild:{get:()=>n.children[0]},lastChild:{get:()=>n.children.at(-1)}});
  for(const key of ['textContent','title','hidden','disabled']){let value;Object.defineProperty(n,key,{get:()=>value,set(v){writes++;value=v;}});}
  return n;
 }
 Object.assign(doc,{getElementById:id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);},createElement:node,
  createElementNS:(namespaceURI,tag)=>Object.assign(node(tag),{namespaceURI}),body:{classList:{contains:()=>false}},querySelector:()=>null});
 const globals={document:doc,window:new EventTarget(),MutationObserver:class{observe(){}disconnect(){}},ResizeObserver:class{observe(){}disconnect(){}},requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},setInterval:fn=>{timers++;interval=fn;return 7;},clearInterval:id=>{if(id===7)cleared++;}};
 for(const [key,value]of Object.entries(globals)){const prior=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});t.after(()=>prior?Object.defineProperty(globalThis,key,prior):delete globalThis[key]);}
 return {doc,nodes,get writes(){return writes;},get timers(){return timers;},get cleared(){return cleared;},tick:()=>interval?.()};
}
test('browser events replace polling, reject late initial reads, keep stable DOM and unsubscribe on close',async t=>{
 const {setupBrowser}=await load(),h=harness(t);let notify,resolve,stopped=0,reads=0;
 const api={browserUser:async()=>({}),browserSurface:async()=>({}),browserStatus:()=>{reads++;return new Promise(r=>resolve=r);},onBrowserChanged:fn=>{notify=fn;return ()=>stopped++;}};
 const ui=setupBrowser(api,{is:()=>false},h.doc);
 const current={count:2,selected:'live',groups:[{id:'live',owner:'program/browser',profile:'default',count:2,detached:true}]};notify(current);
 assert.equal(h.timers,0);assert.equal(h.nodes.get('browser-detached').hidden,false);const stable=h.writes;
 notify(structuredClone(current));assert.equal(h.writes,stable,'duplicate state must retain existing nodes');
 resolve({count:0,groups:[]});await turn();assert.equal(h.writes,stable,'initial response cannot replace a newer event');assert.equal(reads,1);
 notify({...current,groups:[{...current.groups[0],detached:false}]});assert.equal(h.nodes.get('browser-empty').hidden,true,'docking becomes visible from events');
 ui.close();const closed=h.writes;notify({count:0,groups:[]});assert.equal(h.writes,closed);assert.equal(stopped,1);
});
test('legacy hosts retain polling and a response after close cannot paint',async t=>{
 const {setupBrowser}=await load(),h=harness(t);let resolve,reads=0;
 const ui=setupBrowser({browserUser:async()=>({}),browserSurface:async()=>({}),browserStatus:()=>{reads++;return new Promise(r=>resolve=r);}},{is:()=>false},h.doc);
 assert.equal(h.timers,1);h.tick();assert.equal(reads,1,'in-flight reads coalesce');ui.close();const closed=h.writes;
 resolve({count:3,groups:[]});await turn();assert.equal(h.writes,closed);assert.equal(h.cleared,1);
});

test('the browser dock stays stable and the address shortcut targets the selected content view',async t=>{
 const {setupBrowser}=await load(),h=harness(t),commands=[];let notify;
 const navState={id:'live',active:'a',url:'about:blank',tabs:[{id:'a',title:'首页'},{id:'b',title:'书单'}],back:false,forward:false,loading:false};
 const row={id:'live',owner:'program/browser',profile:'default',count:2,navigation:navState};
 const ui=setupBrowser({browserStatus:async()=>({groups:[]}),browserUser:async cmd=>{commands.push(cmd);return {};},browserSurface:async()=>({}),
  onBrowserChanged:fn=>{notify=fn;}},{is:()=>true},h.doc);
 try{
  notify({selected:'live',groups:[row]});
  const dock=h.nodes.get('browser-bubble');
  assert.equal(dock.title,'浏览器 · 2 个标签');
  assert.equal(dock.getAttribute('aria-current'),'page');
  const stable=h.writes;
  notify({selected:'live',groups:[structuredClone(row)]});
  assert.equal(h.writes,stable);
  notify({selected:'live',groups:[{...row,navigation:{...navState,active:'b'}}]});
  assert.equal(h.nodes.get('browser-bubble'),dock);
  const keyboard=new Event('keydown',{cancelable:true});Object.assign(keyboard,{key:'l',ctrlKey:true});
  h.doc.dispatchEvent(keyboard);
  assert(keyboard.defaultPrevented);
  assert.deepEqual(commands,[{group_id:'live',task_id:undefined,action:'titlebar',gesture:'address'}]);
 }finally{ui.close();}
});

test('native browser navigation never presents another OS conversation instance',async t=>{
 const {setupBrowser}=await load(),h=harness(t);let notify;
 const ui=setupBrowser({browserUser:async()=>({}),browserSurface:async()=>({}),browserStatus:async()=>({groups:[]}),onBrowserChanged:fn=>{notify=fn;}},{is:()=>false},h.doc);
 try{
  notify({selected:'other',count:5,groups:[{id:'other',owner:'os-other',profile:'default',count:4},{id:'native',owner:'program/browser',profile:'default',count:1}]});
  const rows=h.nodes.get('browser-groups').children;assert.equal(rows.length,1);assert.equal(rows[0].dataset.group,'native');assert.equal(h.nodes.get('browser-bubble').title,'浏览器 · 1 个标签');
 }finally{ui.close();}
});

test('the browser shows only the explicitly authorized artifact and regular browser groups',async t=>{
 const {setupBrowser}=await load(),h=harness(t);let notify;
 const ui=setupBrowser({browserUser:async()=>({}),browserSurface:async()=>({}),browserStatus:async()=>({groups:[]}),onBrowserChanged:fn=>{notify=fn;}},{is:()=>false},h.doc);
 try{
  const artifact={id:'artifact',owner:'task-a',profile:'artifact-example',count:1};
  const other={id:'other',owner:'task-b',profile:'artifact-other',count:2};
  notify({selected:'artifact',artifact_group_id:'artifact',groups:[artifact,other]});
  assert.equal(h.nodes.get('browser-empty').hidden,true);
  assert.deepEqual(h.nodes.get('browser-groups').children.map(node=>node.dataset.group),['artifact']);
  notify({selected:'other',groups:[other]});
 assert.equal(h.nodes.get('browser-empty').hidden,true);
  assert.deepEqual(h.nodes.get('browser-groups').children,[]);
 }finally{ui.close();}
});

test('entering an empty browser opens the default instance once',async t=>{
 const {setupBrowser}=await load(),h=harness(t),opened=[];
 let visible=false,state={groups:[]};
 globalThis.getComputedStyle=()=>({getPropertyValue:()=>'',fontFamily:'system-ui',fontSize:'14px'});
 t.after(()=>delete globalThis.getComputedStyle);
 h.doc.getElementById('browser-surface').getBoundingClientRect=()=>({x:0,y:0,width:640,height:480});
 const ui=setupBrowser({
  browserStatus:async()=>state,browserSurface:async()=>({}),onBrowserChanged:()=>{},
  browserUser:async request=>{
   opened.push(request.action);
   state={selected:'native',groups:[{id:'native',owner:'program/browser',profile:'default',count:1}]};
   return state;
  },
 },{is:()=>visible,open:()=>{visible=true;}},h.doc);
 try{
  await turn();
  assert.deepEqual(opened,[]);
  h.nodes.get('browser-bubble').onclick();
  h.doc.dispatchEvent(new Event('workspace-view-change'));
  await turn();
  h.doc.dispatchEvent(new Event('workspace-view-change'));
  assert.deepEqual(opened,['open']);
  assert.equal(h.nodes.get('browser-empty').hidden,true);
 }finally{ui.close();}
});

test('a session retains the browser ring but not page shortcuts or a stale next selection',async t=>{
 const {setupBrowser}=await load(),h=harness(t);let notify;
 const navigation={is:()=>false,dockView:'browser-view'};
 const ui=setupBrowser({browserStatus:async()=>({groups:[]}),browserUser:async()=>({}),browserSurface:async()=>({}),onBrowserChanged:fn=>{notify=fn;}},navigation,h.doc);
 const state={selected:'live',groups:[{id:'live',owner:'program/browser',profile:'default',count:1}]};
 const current=()=>h.nodes.get('browser-bubble').getAttribute('aria-current');
 notify(state);assert.equal(current(),'page');
 const key=new Event('keydown',{cancelable:true});Object.assign(key,{key:'l',ctrlKey:true});
 h.doc.dispatchEvent(key);assert.equal(key.defaultPrevented,false);
 navigation.dockView='settings-view';notify(structuredClone(state));assert.equal(current(),'false');
 ui.close();
});

test('a failed initial browser status can be retried without creating duplicate windows or duplicating notices',async t=>{
 const {setupBrowser}=await load(),h=harness(t),reports=[];
 let notify,fail=true,opens=0,here=true;
 window.aieyra={systemMessage:async x=>{reports.push(x.text);}};
 const failure={ok:false,error:'读取失败 https://example.invalid/private?token=fixture'};
 const ui=setupBrowser({
  browserStatus:async()=>fail?failure:{ok:true,groups:[]},
  onBrowserChanged:fn=>{notify=fn;},
  browserSurface:async()=>({ok:true}),
  browserUser:async()=>{opens++;return {ok:false,error:'Browser profile store is in use by another Aieyra host'};}
 },{is:()=>here},h.doc);
 try{
  await turn();notify(failure);
  assert.equal(h.nodes.get('browser-retry').hidden,false);
  assert.match(h.nodes.get('browser-error').textContent,/读取失败/);
  assert.equal(reports.length,1);
  assert.doesNotMatch(reports[0],/fixture|private/);
  fail=false;
  await h.nodes.get('browser-retry').onclick();await turn();
  assert.equal(opens,1);
  assert.match(h.nodes.get('browser-error').textContent,/另一个窗口/);
  notify({groups:[{id:'loaded',owner:'program/browser',count:1}]});
  assert.equal(h.nodes.get('browser-error').textContent,'');
  notify({groups:[]});await turn();
  assert.equal(opens,1,'closing the last instance reopened the browser');
  here=false;notify({groups:[]});here=true;notify({groups:[]});await turn();
  assert.equal(opens,2);
 }finally{ui.close();}
});
