import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';
import {setupRuntimeImmune} from '../../核心/OS/Client/Desktop/ui/runtime-immune.mjs';
import {createHealthMonitor} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {outcomeAge,routeResult,shellGeometry,observeUIOutcomes,observeReceipts} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import live from '../../核心/OS/Client/Desktop/host/live-diagnostics.cjs';
import {forAgent,situation} from './situation.mjs';
import {attachInsights,buildCoreStatusModel,hubMoments,recentActivity} from './insights.mjs';

function desktop(t){
 const doc=new EventTarget(),win=new EventTarget(),timers=new Map(),frames=new Map(),storage=new Map();
 let serial=0;
 win.document=doc;doc.defaultView=win;doc.body={dataset:{view:'code-module-view'}};doc.hidden=false;
 win.performance={now:()=>10};
 win.requestAnimationFrame=fn=>{frames.set(++serial,fn);return serial;};
 win.cancelAnimationFrame=id=>frames.delete(id);
 win.setTimeout=(fn,ms)=>{timers.set(++serial,{fn,ms});return serial;};
 win.clearTimeout=id=>timers.delete(id);
 win.localStorage={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
 win.MutationObserver=class {
  records=[];
  observe(target,options){if(options.attributeOldValue){this.target=target;target.observer=this;}}
  takeRecords(){return this.records.splice(0);}
  disconnect(){if(this.target)this.target.observer=null;}
 };
 function button(id){
  return {id,isConnected:true,open:false,closest(){return this;},getAttribute(){return String(this.open);},
   expand(open){this.observer?.records.push({oldValue:String(this.open)});this.open=open;}};
 }
 const usage=button('usage-anchor'),bell=button('system-bubble');
 const panel={dataset:{kind:'usage',usageOwner:'workspace'},hidden:true,hasAttribute:()=>true,matches:()=>!panel.hidden};
 const nodes={'document-viewer':panel,'system-popover':panel};
 doc.getElementById=id=>nodes[id];
 const app=setupRuntimeImmune({win});
 t.after(()=>app.close());
 const fire=(type,target,detail)=>doc.dispatchEvent(Object.defineProperty(
  Object.assign(new CustomEvent(type,{detail}),{button:0}),'target',{value:target}));
 const click=target=>{fire('pointerdown',target);fire('click',target);};
 function settle(){
  for(const [id,timer] of [...timers]){
   if(timer.ms>500)continue;
   timers.delete(id);timer.fn();
  }
 }
 const summary=()=>situation(app.baseline.snapshot());
 return {win,doc,app,timers,nodes,usage,bell,panel,fire,click,settle,summary,storage};
}

test('a fast wrong route is attributed to the original program even after the input timing was cancelled',t=>{
 const {app,doc,usage,click,settle,summary}=desktop(t);
 for(let i=0;i<10;i++)app.baseline.record('code.canvas','input',12);
 assert.equal(summary().state,'steady');
 click(usage);
 doc.body.dataset.view='home';
 doc.dispatchEvent(new Event('workspace-view-change'));
 settle();
 const s=summary();
 assert.equal(s.state,'alert');
 assert.equal(s.alerts,1);
 assert.equal(s.signals[0].status,'steady');
 assert.equal(s.outcomes[0].node,'code.canvas');
 assert.equal(s.outcomes[0].result,'route');
 assert.equal(hubMoments({},s)[0].left,'Code');
 assert.match(hubMoments({},s)[0].right,/统计.*页面/);
 assert.equal(buildCoreStatusModel({senseState:app.baseline.snapshot()}).priority.source,'outcome');
});

test('duplicate native toggles around a click remain visible even with a correct final expanded state',t=>{
 const {bell,fire,click,settle,summary,win,app}=desktop(t);
 bell.expand(true);
 fire('pointerdown',bell);
 bell.expand(false);
 fire('click',bell);
 bell.expand(true);bell.expand(false);
 settle();
 assert.equal(summary().outcomes[0].result,'flicker');
 // Two actual intents are independent. Repeating an attribute value is harmless.
 click(bell);bell.expand(true);bell.expand(true);
 click(bell);bell.expand(false);
 settle();
 const row=summary().outcomes[0];
 assert.equal(row.result,'ok');assert.equal(row.failed,'flicker');
 assert.equal(summary().alerts,0);
 assert.equal(buildCoreStatusModel({senseState:app.baseline.snapshot()}).events[0].current,false);
 app.close();
 const reopened=createHealthMonitor(win);
 assert.equal(reopened.snapshot().outcomes[0].failed,'flicker');
 reopened.close();
});

test('panel visibility, Escape and an intentional navigation do not turn animations into false alerts',t=>{
 const {doc,fire,click,usage,bell,panel,settle,summary}=desktop(t);
 click(usage);usage.expand(true);settle();
 assert.equal(summary().outcomes[0].result,'unchanged');
 panel.hidden=false;
 click(usage);usage.expand(false);panel.hidden=true;settle();
 assert.equal(summary().outcomes[0].result,'ok');
 click(bell);bell.expand(true);fire('keydown',bell);bell.expand(false);settle();
 assert.equal(summary().alerts,0);
 click(bell);bell.expand(true);fire('pointerdown',{});doc.body.dataset.view='home';settle();
 assert.equal(summary().alerts,0);
});

test('an unchanged route still catches a mismatched program and a panel left behind after close',t=>{
 const {usage,panel,click,settle,summary}=desktop(t);
 click(usage);usage.expand(true);panel.hidden=false;
 panel.dataset.usageOwner='home';settle();
 assert.equal(summary().outcomes[0].result,'owner');
 click(usage);usage.expand(false);settle();
 assert.equal(summary().outcomes[0].result,'residual');
 panel.dataset.usageOwner='workspace';
 click(usage);usage.expand(true);settle();
 assert.equal(summary().outcomes[0].result,'ok');
});

test('observations are bounded, deduplicated, isolated across windows and never record raw interaction details',t=>{
 const {win,doc,app,fire,timers,usage,click,settle,summary,storage}=desktop(t);
 assert.equal(setupRuntimeImmune({win}),app);
 let notifications=0;
 app.baseline.subscribe(kind=>{if(kind==='outcome')notifications++;});
 const drag=result=>fire('aieyra:ui-outcome',doc,{kind:'drag',view:'code-module-view',result,draft:'PRIVATE',x:1234});
 drag('PRIVATE');assert.equal(summary().outcomes.length,0);
 drag('stuck');assert.equal(notifications,1);
 drag('unknown');assert.equal(summary().state,'alert');
 for(let i=0;i<150;i++)drag('ok');
 assert.equal(summary().outcomes.length,1);
 assert.equal(summary().outcomes[0].failed,'stuck');
 assert(!JSON.stringify([...storage.values()]).includes('PRIVATE'));
 click(usage);doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));settle();
 assert.equal(timers.size,0);assert.equal(usage.observer,null);
 doc.hidden=false;click(usage);app.baseline.setEnabled(false);settle();drag('stuck');
 assert.equal(summary().outcomes.length,0);assert.equal(summary().state,'paused');
 app.baseline.setEnabled(true);click(usage);app.close();
 assert.equal(timers.size,0);assert.equal(usage.observer,null);
 const count=notifications;
 drag('stuck');assert.equal(notifications,count);
 const next=setupRuntimeImmune({win});assert.notEqual(next,app);next.close();
});

test('the read-only probe distinguishes expired, absent and indeterminate results and rejects injected data',async()=>{
 const now=Date.now(),recent={kind:'drag',node:'link.canvas',result:'stuck',at:now-50};
 const source={enabled:true,rows:[],outcomes:[{...recent,raw:'PRIVATE'}, {...recent,node:'PRIVATE'},
  {...recent,result:'PRIVATE'},{...recent,kind:'PRIVATE'},{...recent,node:'settings.main',at:now+2*outcomeAge}]};
 assert.equal(forAgent({...source,outcomes:[]},now).outcomes.length,0);
 assert.equal(forAgent({...source,outcomes:[{...recent,result:'unknown'}]},now).outcomes[0].status,'unknown');
 const old=forAgent(source,now+outcomeAge);
 assert.equal(old.alerts,0);assert.equal(old.outcomes[0].status,'stale');
 const restarted=forAgent({...source,outcomeSince:now},now);
 assert.equal(restarted.state,'stale');assert.equal(restarted.outcomes[0].failed,'stuck');
 const root=new URL('../../核心/OS/',import.meta.url);
 const wc={isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,
  getURL:()=>new URL('Client/Desktop/ui/index.html',root).href,
  executeJavaScript:code=>runInNewContext(code,{window:{[Symbol.for('aieyra.runtime.immune')]:{baseline:{snapshot:()=>source}}}})};
 const result=await live.observeSense(wc,fileURLToPath(root));
 assert.equal(result.outcomes.length,1);assert.equal(result.state,'alert');
 assert(!JSON.stringify(result).includes('PRIVATE'));
});

test('the sensing card shows the affected program inline and preserves the previous failure',t=>{
 const {doc,nodes,app,timers}=desktop(t);
 const el=tag=>Object.assign(new EventTarget(),{tag,ownerDocument:doc,children:[],dataset:{},isConnected:true,
  setAttribute(){},append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;}});
 doc.createElement=el;doc.createElementNS=(_,tag)=>el(tag);
 const root=el('div'),all=n=>[n,...n.children.flatMap(all)];
 const text=n=>all(n).map(c=>c.textContent).filter(Boolean).join(' ');
 const find=cl=>all(root).find(n=>n.className?.split(' ').includes(cl));
 let opened=0;
 nodes['dock-code']={checkVisibility:()=>true,click(){opened++;}};
 const controller=attachInsights({root,data:{},initial:'sense'});
 const checks=find('hq-outcomes'),lead=find('hq-sense-brief');
 assert.match(text(checks),/无信号/);
 assert(!all(lead).some(n=>n.tag==='button'));
 app.baseline.recordOutcome('code.canvas','drag','stuck');
 assert.match(text(lead),/Code.*拖不动.*实测于/);
 assert.equal(lead.dataset.tone,'bad');
 assert.equal(opened,0);
 assert(!all(lead).some(n=>n.tag==='button'));
 assert.match(text(find('hq-observed')),/工具回执 未观测/);
 assert.match(text(checks),/Code.*拖不动/);assert(!all(root).some(n=>['button','a','details','summary'].includes(n.tag)));
 app.baseline.recordOutcome('code.canvas','drag','ok');
 assert.notEqual(lead.dataset.tone,'bad');
 assert.match(text(checks),/窗口已移动.*拖不动/);
 assert.equal(all(root).filter(n=>n.dataset.domain).length,5);
 controller.close();
 assert.equal(timers.size,0);
});

test('only a stable, clipped shell surface counts, scroll regions and an absent window are unknown',()=>{
 const rect=(top=30,height=32)=>({isConnected:true,clientWidth:100,scrollWidth:100,
  getBoundingClientRect:()=>({top,height,width:100,left:10,right:110,bottom:top+height})});
 const bar=rect(),panel=rect(),icons=[rect(),rect(),rect()];
 bar.querySelectorAll=()=>icons;
 let overflowX='hidden';
 const doc={defaultView:{innerWidth:200,innerHeight:150,getComputedStyle:()=>({overflowX})},
  getElementById:()=>bar,querySelector:s=>s==='#system-popover'?panel:null};
 assert.deepEqual(shellGeometry(doc),{dock:'ok',layout:'ok'});
 panel.scrollWidth=165;icons[1]=rect(42);
 assert.deepEqual(shellGeometry(doc),{dock:'offset',layout:'clipped'});
 icons[1]=rect(22,48);overflowX='auto';
 assert.deepEqual(shellGeometry(doc),{dock:'size',layout:'ok'});
 panel.getBoundingClientRect=rect(140).getBoundingClientRect;
 assert.equal(shellGeometry(doc).layout,'outside');
 panel.hidden=true;assert.equal(shellGeometry(doc).layout,undefined);
 doc.hidden=true;assert.deepEqual(shellGeometry(doc),{});
});

test('a dock request needs the destination and its visible surface, switching away cancels the probe',()=>{
 const doc=new EventTarget(),win=new EventTarget(),timers=new Map(),seen=[];
 let serial=0,hidden=true;
 const box={isConnected:true,getBoundingClientRect:()=>({height:32,width:30})};
 const tab={...box,id:'dock-code',closest:s=>s==='#desktop-dock button'?tab:null};
 const surface={...box,checkVisibility:()=>!hidden};
 Object.assign(doc,{body:{dataset:{view:'home'}},defaultView:win,querySelector:()=>null,
  getElementById:id=>({'dock-code':tab,'code-module-view':surface})[id]});
 Object.assign(win,{document:doc,setTimeout(fn){timers.set(++serial,fn);return serial;},clearTimeout:id=>timers.delete(id)});
 const monitor={enabled:true,snapshot:()=>({outcomes:[]}),recordOutcome:(...r)=>seen.push(r),subscribe:()=>()=>{}};
 const fire=type=>doc.dispatchEvent(Object.defineProperty(new Event(type),'target',{value:tab}));
 const tick=()=>{const work=[...timers.values()];timers.clear();for(const cb of work)cb();};
 const close=observeUIOutcomes(win,monitor,body=>body.dataset.view==='home'?'os.home':'code.canvas');
 fire('click');tick();assert.equal(seen.length,0);tick();
 assert.deepEqual(seen.pop(),['code.canvas','navigation','wrong','os.home']);
 fire('click');doc.body.dataset.view='code-module-view';fire('workspace-view-change');tick();tick();
 assert.deepEqual(seen.pop(),['code.canvas','navigation','hidden','os.home']);
 doc.body.dataset.view='home';fire('click');tick();fire('pointerdown');tick();assert.equal(seen.length,0);
 fire('click');doc.body.dataset.view='code-module-view';fire('workspace-view-change');tick();hidden=false;tick();
 assert.deepEqual(seen.pop(),['code.canvas','navigation','ok','os.home']);
 close();assert.equal(timers.size,0);
});

test('program tool verdicts bind to a current session and generation, duplicate and old activity stays silent',()=>{
 const seen=[],monitor={enabled:true,recordOutcome:(...r)=>seen.push(r)},feed=observeReceipts(monitor);
 const receipt={call_id:'private',generation:7,started_at:Date.now()*1000,state:'running',tool:'secret operation',input:'private'};
 const detail={program:'iris',session:{id:'private',generation:7},snapshot:{agent:{id:'private'},activity:{items:[receipt]}}};
 feed(detail);assert.equal(seen.length,0);
 receipt.state='failed';feed(detail);feed(detail);
 assert.deepEqual(seen,[['workspace.canvas','tool','failed']]);
 receipt.state='completed';feed(detail);assert.equal(seen.at(-1)[2],'ok');
 receipt.generation=5;receipt.state='failed';feed(detail);
 receipt.generation=7;detail.snapshot.agent.id='other';feed(detail);
 detail.snapshot.agent.id='private';receipt.started_at-=60000000;feed(detail);
 assert.equal(seen.length,2);
 assert(!JSON.stringify(seen).includes('private'));
});
test('a current broken action outranks a more recent long frame in the agent, chip and log',()=>{
 const now=Date.now(),senseState={enabled:true,rows:[{node:'hub.map',kind:'input',last:280,status:'alert',at:now}],
  outcomes:[{node:'browser.surface',kind:'tool',result:'unconfirmed',at:now-1000}]};
 const report=forAgent(senseState,now);
 assert.match(report.next,/工具回执/);
 assert.equal(buildCoreStatusModel({senseState,now}).priority.source,'outcome');
 assert.equal(hubMoments({service:{state:'fail'}},report,now)[0].right,'工具结果待核对');
});

test('a visible destination without its program surface is a broken handoff; only an allowed source survives',t=>{
 const {app}=desktop(t),panel={isConnected:true,getBoundingClientRect:()=>({width:400,height:250}),querySelector:()=>null};
 const doc={body:{dataset:{view:'hub-view'}},getElementById:()=>panel};
 assert.equal(routeResult('hub.map','hub.map',doc),'empty');
 panel.querySelector=()=>({...panel,checkVisibility:()=>false});
 assert.equal(routeResult('hub.map','hub.map',doc),'empty');
 panel.querySelector=()=>panel;
 assert.equal(routeResult('hub.map','hub.map',doc),'ok');
 app.baseline.recordOutcome('hub.map','navigation','empty','workspace.canvas');
 const data=forAgent(app.baseline.snapshot());
 assert.equal(data.outcomes[0].from,'workspace.canvas');
 assert.equal(data.next,'工作区 → 中枢 · 页面已开，内容没显示');
 app.baseline.recordOutcome('hub.map','navigation','ok','PRIVATE');
 assert(!JSON.stringify(app.baseline.snapshot().outcomes).includes('PRIVATE'));
 assert.equal(app.baseline.snapshot().outcomes[0].from,undefined);
});
test('only comparable controls count, stacked buttons can change line and hidden peers do not vote',()=>{
 const rect=(x,y=10,w=32)=>({isConnected:true,getBoundingClientRect:()=>({left:x,right:x+w,top:y,bottom:y+32,height:32,width:w})});
 const peers=[rect(0),rect(40),rect(80)];
 let stacked=false;
 const group={...rect(0),querySelectorAll:()=>peers,classList:{contains:()=>false},hasAttribute:()=>stacked};
 const doc={defaultView:{innerWidth:300,innerHeight:200,getComputedStyle:el=>({borderTopLeftRadius:el.r||'4px'})},
  getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[group]};
 const observed=()=>shellGeometry(doc).controls;
 assert.equal(observed(),'ok');
 peers[2]=rect(58);assert.equal(observed(),'overlap');
 peers[2]=rect(80,13,45);assert.equal(observed(),'uneven');
 peers[2]=rect(80,50);assert.equal(observed(),'misaligned');
 stacked=true;assert.equal(observed(),'ok');
 peers[1].r='14px';assert.equal(observed(),'corners');
 peers[1].matches=()=>true;assert.equal(observed(),undefined);
 peers[1].matches=()=>false;peers[1].hidden=true;assert.equal(observed(),undefined);
});

test('recent activity keeps verified navigation and tools visible alongside timing and unresolved issues',()=>{
 const now=Date.now();
 const outcomes=[
  {node:'hub.map',kind:'navigation',from:'workspace.canvas',result:'ok',at:now-8},
  {node:'workspace.canvas',kind:'navigation',from:'hub.map',result:'ok',at:now-10},
  {node:'hub.map',kind:'layout',result:'ok',at:now-4},
  {node:'browser.surface',kind:'tool',result:'unconfirmed',at:now-5},
  {node:'hub.map',kind:'connection',result:'unknown',at:now-6},
  {node:'ui.entry',kind:'dock',result:'ok',at:now-outcomeAge-1}
 ];
 const rows=['input','switch','frame','busy'].map((kind,i)=>({node:'hub.map',kind,last:i?11:280,unit:'ms',at:now-i,status:i?'steady':'alert'}));
 const model=buildCoreStatusModel({senseState:{enabled:true,outcomes,rows},now}),feed=recentActivity(model);
 assert.equal(feed.filter(r=>r.source==='sense').length,2);
 assert.equal(feed.filter(r=>r.source==='action').length,3);
 assert(feed.some(r=>r.what==='工作区 → 中枢'&&r.label==='已核实'));
 assert(feed.some(r=>r.what.includes('面板未越界')));
 assert(feed.some(r=>r.what.includes('中枢连接')&&r.label==='待核对'));
 assert(feed.some(r=>r.source==='outcome'&&r.current&&r.tone==='alert'));
 assert(!feed.some(r=>r.what.includes('顶栏已对齐')));
 assert(feed.every((r,i)=>!i||feed[i-1].at>=r.at));
 assert.equal(model.events.filter(r=>r.source==='sense').length,4);
 assert.equal(recentActivity(buildCoreStatusModel({senseState:{enabled:false,outcomes,rows},now})).length,0);
});

test('cold hub navigation waits for real geometry after loading, without swallowing an empty map',()=>{
 for(const end of ['visible','blank','hidden','away','cancel','background','close','timeout']){
  const doc=new EventTarget(),win=new EventTarget(),timers=new Map(),seen=[];
  let serial=0,busy=true,visible=false,hidden=false,clock=0;
  const box={isConnected:true,getBoundingClientRect:()=>({height:32,width:30})};
  const tab={...box,id:'dock-hub',closest:s=>s==='#desktop-dock button'?tab:null};
  const rings=()=>visible?[{...box,hidden:true},box]:[];
  const surface={...box,checkVisibility:()=>!hidden,getAttribute:k=>k==='aria-busy'&&busy?'true':null,
   querySelector:()=>rings()[0]||null,querySelectorAll:rings};
  Object.assign(doc,{body:{dataset:{view:'home'}},defaultView:win,querySelector:()=>null,
   getElementById:id=>({'dock-hub':tab,'hub-view':surface})[id]});
  Object.assign(win,{document:doc,performance:{now:()=>clock},
   setTimeout(fn,delay){timers.set(++serial,{fn,delay});return serial;},clearTimeout:id=>timers.delete(id)});
  const monitor={enabled:true,snapshot:()=>({outcomes:[]}),recordOutcome:(...r)=>seen.push(r),subscribe:()=>()=>{}};
  const fire=type=>doc.dispatchEvent(Object.defineProperty(new Event(type),'target',{value:tab}));
  const tick=()=>{const work=[...timers.values()];timers.clear();for(const {fn,delay} of work){clock+=delay;fn();}};
  const close=observeUIOutcomes(win,monitor,body=>body.dataset.view==='home'?'os.home':'hub.map');
  fire('click');doc.body.dataset.view='hub-view';fire('workspace-view-change');
  tick();tick();
  assert.equal(seen.length,0,end+' reported a result before map settled');
  if(end==='cancel')fire('pointerdown');
  if(end==='away'){doc.body.dataset.view='home';fire('workspace-view-change');}
  if(end==='close')close();
  if(end==='background'){doc.hidden=true;fire('visibilitychange');}
  if(end!=='timeout'){
   busy=false;visible=end!=='blank';hidden=end==='hidden';
   fire('hub-map-settled');
  }
  tick();tick();tick();
  const result={visible:'ok',blank:'empty',hidden:'hidden',timeout:'empty'}[end];
  assert.deepEqual(seen,result?[['hub.map','navigation',result,'os.home']]:[],end);
  if(end!=='close')close();
  assert.equal(timers.size,0);
 }
});
