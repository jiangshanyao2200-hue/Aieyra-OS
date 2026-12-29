import test from 'node:test';
import assert from 'node:assert/strict';
import {createHealthMonitor,monitoredNode,viewNode} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {observeUIOutcomes,safeOutcomes} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {forAgent} from './situation.mjs';

// Pure observer fixture. No browser, real user interaction, profile or disk.
function fixture(t){
 const events=()=>{
  const listeners=new Map();
  return {
   addEventListener(name,fn){if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name).add(fn);},
   removeEventListener(name,fn){listeners.get(name)?.delete(fn);},
   emit(name,event={}){for(const fn of listeners.get(name)??[])fn(event);},
   count(name){return listeners.get(name)?.size??0;},
  };
 };
 const timers=new Map(),store=new Map();
 let serial=0;
 const win=Object.assign(events(),{
  innerWidth:800,innerHeight:600,
  setTimeout(fn){timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id),
  localStorage:{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)}
 });
 const box={isConnected:true,getBoundingClientRect:()=>({left:0,right:40,top:0,bottom:32,width:40,height:32})};
 const control=id=>({...box,id,open:false,getAttribute(){return String(this.open);},
  closest(query){return query==='#usage-anchor,#system-bubble'?this:null;}});
 const usage=control('usage-anchor'),bell=control('system-bubble');
 const tab={...box,id:'dock-code',closest(query){return query==='#desktop-dock button'?this:null;}};
 const panel={...box,dataset:{kind:'usage'},hidden:true,hasAttribute:()=>false};
 const nodes={'system-popover':panel,'document-viewer':panel,'dock-code':tab,'code-module-view':box,
  'desktop-dock':{...box,querySelectorAll:()=>[box,box,box]}};
 const doc=Object.assign(events(),{
  body:{dataset:{view:'home'}},hidden:false,visibilityState:'visible',focused:true,defaultView:win,
  hasFocus:()=>doc.focused,getElementById:id=>nodes[id],
  querySelector:selector=>selector==='#document-viewer[data-kind="usage"]'?panel:null
 });
 win.document=doc;
 const monitor=createHealthMonitor(win,{outcomeSince:Date.now()});
 const stop=observeUIOutcomes(win,monitor,viewNode);
 t.after(()=>{stop();monitor.close();assert.equal(win.count('blur'),0);assert.equal(timers.size,0);});
 const tick=()=>{const pending=[...timers.values()];timers.clear();for(const fn of pending)fn();};
 const click=(target,isTrusted)=>doc.emit('click',{target,isTrusted,button:0,origin:'foreground-input',text:'PRIVATE'});
 const row=kind=>monitor.snapshot().outcomes.find(r=>r.kind===kind);
 return {win,doc,store,monitor,usage,bell,tab,panel,nodes,click,row,tick};
}

test('foreground usage result reaches sense and persists, while automatic geometry has no input origin',t=>{
 const {win,doc,monitor,usage,panel,click,row,tick,store}=fixture(t);
 doc.emit('pointerdown',{target:usage,button:0,isTrusted:true});
 click(usage,true);
 usage.open=true;panel.hidden=false;
 tick();tick();
 const result=row('usage');
 assert.equal(result.result,'ok');
 assert.equal(result.origin,'foreground-input');
 assert.equal(row('dock').origin,undefined);
 assert.equal(row('layout').origin,undefined);
 assert.equal(forAgent(monitor.snapshot()).outcomes.find(r=>r.kind==='usage').origin,'foreground-input');
 const reopened=createHealthMonitor(win);
 assert.deepEqual(reopened.snapshot().outcomes.find(r=>r.kind==='usage'),result);
 reopened.close();
 assert.ok(!JSON.stringify([...store.values()]).includes('PRIVATE'));
});

test('trusted keyboard click can fail, later program click never inherits its origin or erases failure',t=>{
 const {win,monitor,bell,panel,click,row,tick}=fixture(t);
 click(bell,true);tick();
 const failure=row('bell');
 assert.equal(failure.origin,'foreground-input');
 assert.equal(failure.failed,'unchanged');
 click(bell,false);bell.open=true;panel.hidden=false;tick();
 assert.equal(row('bell').result,'ok');
 assert.equal(row('bell').failedAt,failure.at);
 assert.equal(row('bell').origin,undefined);
 click(bell,true);bell.open=false;panel.hidden=true;tick();
 assert.equal(row('bell').origin,'foreground-input');
 // Same verdict, same control, but the origin must change even on immediate flush.
 monitor.recordOutcome('os.home','bell','ok',undefined,'foreground-input');
 const reopened=createHealthMonitor(win);
 const latest=reopened.snapshot().outcomes.find(r=>r.kind==='bell');
 reopened.close();
 assert.equal(latest.origin,undefined);
 assert.equal(latest.failed,'unchanged');
 assert.equal(latest.failedAt,failure.at);
});

test('activation needs a trusted, focused, visible click and uninterrupted foreground sampling',t=>{
 const {doc,win,usage,panel,click,row,tick,nodes}=fixture(t);
 function sample(activate,change=()=>{}){
  activate();
  panel.hidden=usage.open;usage.open=!usage.open;
  change();tick();
  assert.equal(row('usage')?.origin,undefined);
  doc.focused=true;doc.visibilityState='visible';
 }
 sample(()=>click(usage,undefined));
 sample(()=>click(usage,1));
 sample(()=>{doc.focused=false;click(usage,true);},()=>{doc.focused=true;});
 sample(()=>click(usage,true),()=>{doc.focused=false;});
 sample(()=>click(usage,true),()=>{doc.visibilityState='hidden';});
 sample(()=>click(usage,true),()=>win.emit('blur'));
 sample(()=>{doc.emit('pointerdown',{target:usage,button:0,isTrusted:false});click(usage,true);});
 sample(()=>{doc.emit('pointerdown',{target:usage,button:0,isTrusted:true});click(usage,false);});
 delete nodes['document-viewer'];
 sample(()=>click(usage,true));
});

test('only the same foreground dock request can own its settled navigation outcome',t=>{
 const {doc,win,tab,click,row,tick}=fixture(t);
 function navigate(trust,interrupt=()=>{}){
  doc.body.dataset.view='home';click(tab,trust);
  doc.body.dataset.view='code-module-view';doc.emit('workspace-view-change');
  tick();interrupt();tick();
  doc.focused=true;
  assert.equal(row('navigation').from,'os.home');
  assert.equal(row('navigation').node,'code.canvas');
  assert.equal(row('navigation').result,'ok');
  return row('navigation').origin;
 }
 assert.equal(navigate(true),'foreground-input');
 assert.equal(navigate(false),undefined);
 assert.equal(navigate(true,()=>win.emit('blur')),undefined);
 assert.equal(navigate(true,()=>{doc.focused=false;}),undefined);
 assert.equal(navigate(true,()=>doc.emit('keydown',{key:'Tab'})),undefined);
 assert.equal(navigate(true),'foreground-input');
});

test('safeOutcomes accepts only the known origin for supported outcomes of the winning sample',()=>{
 const now=Date.now(),input={node:'os.home',kind:'usage',result:'ok',origin:'foreground-input',at:now};
 const single=item=>safeOutcomes([item],monitoredNode,now)[0];
 for(const kind of ['drag','dock','layout','controls','connection','tool']){
  assert.equal(single({...input,kind}).origin,undefined);
 }
 assert.equal(single({...input,result:'unknown'}).origin,undefined);
 assert.equal(single({...input,origin:'PRIVATE'}).origin,undefined);
 const newer={node:'os.home',kind:'usage',result:'ok',at:now};
 const earlier={...input,result:'unchanged',at:now-1};
 for(const rows of [[newer,earlier],[earlier,newer]]){
  assert.deepEqual(safeOutcomes(rows,monitoredNode,now),[{...newer,failed:'unchanged',failedAt:now-1}]);
 }
 assert.deepEqual(safeOutcomes([newer,input],monitoredNode,now),[newer]);
 assert.deepEqual(safeOutcomes([input,newer],monitoredNode,now),[input]);
});
