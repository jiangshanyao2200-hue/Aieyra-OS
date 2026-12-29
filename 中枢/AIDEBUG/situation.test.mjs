import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {homeSteps,situation,forAgent,withDelivery,chipNames,describeMoment,momentDeck,hubConnection} from './situation.mjs';
import {createChip,voiceLines} from './neural-chip.mjs';
import {createHealthMonitor,measures,viewNode} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {setupRuntimeImmune} from '../../核心/OS/Client/Desktop/ui/runtime-immune.mjs';
import dock from '../../核心/OS/Client/Desktop/host/module-dock.cjs';
import live from '../../核心/OS/Client/Desktop/host/live-diagnostics.cjs';

const series=(node,kind,at,status='steady',extra={})=>({node,kind,at,status,accepted:12,last:17,median:15,ceiling:25,...extra});
function memory(){
 const win=new EventTarget();let raw=null;
 win.localStorage={getItem:()=>raw,setItem:(_,v)=>{raw=v;}};
 return win;
}
test('each observed application maps to a registered node without using private window names',()=>{
 const ids=JSON.parse(readFileSync(new URL('network.json',import.meta.url))).nodes.map(n=>n.id);
 for(const name of Object.keys(chipNames))assert(ids.includes(name),name);
 const id=(view,systemProgram,desktopPage)=>viewNode({dataset:{view,systemProgram,desktopPage}});
 assert.equal(id('workspace-module-view'),'workspace.canvas');
 assert.equal(id('onboarding',null,'settings'),'settings.main');
 for(const [program,expected] of Object.entries({environment:'os.matrix',terminal:'os.matrix',servers:'os.servers',library:'os.matrix-library',unknown:'os.home'})){
  assert.equal(id('home',program),expected);
  assert.equal(id('hub-view',program),'hub.map');
 }
 assert.equal(id('PRIVATE'),'ui.entry');
});
test('one read-only signal per node, newest worst state first, only validated fields and real baselines',()=>{
 const now=1000000;
 const rows=[series('os.home','input',now-3,'alert',{label:'PRIVATE',key:'PRIVATE'}),
  series('os.home','heap',now),series('hub.map','frame',now-1,'steady',{recent:[9,10,11,12,14,15,16,17],ceiling:18}),
  series('os.servers','busy',now-900000,'alert'),series('settings.main','switch',now-5,'learning',{accepted:1}),
  series('os.home','input',now,'alert'),series('PRIVATE','input',now),series('os.home','PRIVATE',now),
  series('ui.entry','busy',now,'PRIVATE'),series('link.canvas','frame',now+1)];
 const input={enabled:true,rows,current:'PRIVATE'};
 const s=situation(input,now),a=forAgent(input,now);
 assert.equal(s.state,'alert');assert.equal(s.alerts,1);assert.equal(s.rising,1);assert.equal(s.signals.length,4);
 assert.equal(a.entries,3);assert.equal(a.trained,3);assert.equal(a.signals.length,3);
 assert.equal(a.signals[0].kind,'input');assert.equal(a.signals.at(-1).baseline,null);
 assert(!JSON.stringify(a).includes('PRIVATE'));assert(!JSON.stringify(a).includes('recent'));
 assert.deepEqual(a.signals.map(r=>r.node),['os.home','hub.map','settings.main']);
 assert.equal(forAgent(input,now+900010).state,'stale');
 assert.equal(forAgent(null).state,'unavailable');
 assert.equal(forAgent({...input,invalid:true}).state,'invalid');
 assert.equal(forAgent({...input,enabled:false},now).signals.length,0);
});
test('isolated measurements train only valid normal observations and stop cleanly',()=>{
 const win=memory(),m=createHealthMonitor(win),events=[];
 const remove=m.subscribe(e=>events.push(e));
 for(let i=0;i<8;i++)m.record('workspace.canvas','input',9+i%3);
 m.record('workspace.canvas','input',80);m.record('workspace.canvas','input',85);
 const state=situation(m.snapshot());
 assert.equal(state.signals[0].samples,8);assert.equal(state.state,'alert');
 assert.equal(state.trained,1);
 m.setEnabled(false);m.record('workspace.canvas','input',500);
 assert.equal(situation(m.snapshot()).state,'paused');
 m.reset();m.setEnabled(true);remove();
 m.record('hub.map','input',14);
 assert.equal(events.length,13);assert.deepEqual(events.slice(-3),['mode','reset','mode']);
 m.close();
 const copy=createHealthMonitor(win);assert.equal(copy.snapshot().rows.length,1);copy.close();
});
test('desktop sense route never accepts writes or opens a new or foreign renderer',async()=>{
 const handlers=dock.createHandlers({uiSense:()=>({ok:true})});
 assert(handlers.ui_sense().ok);assert.throws(()=>handlers.ui_sense({reset:true}),/只读/);
 let hits=0;
 const wc={isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,getURL:()=>import.meta.url,executeJavaScript:()=>{hits++;}};
 const result=await live.observeSense(wc,'.');
 assert.equal(hits,0);assert.equal(result.state,'unavailable');
});
test('a high-frequency input burst uses one pending timing and cannot cross a view change or pause',()=>{
 const win=memory(),doc=win.document=new EventTarget();doc.body={dataset:{view:'home'}};doc.hidden=false;
 let ts=0,id=0;const callbacks=new Map();
 win.performance={now:()=>ts};
 win.requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id;};
 win.cancelAnimationFrame=id=>callbacks.delete(id);
 const next=dt=>{ts+=dt;const batch=Array.from(callbacks.values());callbacks.clear();for(const cb of batch)cb(ts);};
 const app=setupRuntimeImmune({win});
 for(let i=0;i<500;i++)win.dispatchEvent(new Event('pointerdown'));
 assert.equal(callbacks.size,2);
 next(18);
 const row=app.baseline.snapshot().rows[0];assert.equal(row.kind,'input');assert.equal(row.n,1);assert.equal(row.last,18);
 next(1080);win.dispatchEvent(new Event('wheel'));doc.body.dataset.view='hub-view';doc.dispatchEvent(new Event('workspace-view-change'));
 next(17);next(17);
 assert.equal(app.baseline.snapshot().rows.find(r=>r.node==='hub.map').kind,'switch');
 win.dispatchEvent(new Event('keydown'));app.baseline.setEnabled(false);next(200);
 assert(!app.baseline.snapshot().rows.some(r=>r.kind==='input'&&r.node==='hub.map'));
 app.close();assert.equal(callbacks.size,0);
});

test('the chip stops after a finite rotation, follows reduced motion and releases timers',()=>{
 const win=memory(),m=createHealthMonitor(win);let n=0,animations=0,cancelled=0,reduced=false;
 win[Symbol.for('aieyra.runtime.immune')]={baseline:m};
 const work=new Map();
 win.setTimeout=(fn,ms)=>{work.set(++n,{fn,ms});return n;};
 win.clearTimeout=id=>work.delete(id);
 const el=()=>({dataset:{},style:{setProperty(){}},setAttribute(){},getAttribute(){},removeAttribute(){},getAnimations(){return [];},append(){},replaceChildren(){},animate(){animations++;return {cancel(){cancelled++;}};}});
 for(const id of ['os.home','hub.map','workspace.canvas'])m.record(id,'input',12);
 const chip=createChip({win,active:()=>true,reduced:()=>reduced}),group=el();
 chip.start();chip.mount(group,el);assert.equal(group.dataset.health,'learning');
 for(let t=0;t<3;t++){
  const [id,task]=[...work].find(([,v])=>v.ms===4600);work.delete(id);task.fn();
 }
 assert.equal(animations,5);assert.equal(work.size,1);
 assert([...work.values()][0].ms>890000);
 m.setEnabled(false);assert.equal(work.size,0);assert.equal(group.dataset.health,'paused');
 reduced=true;m.setEnabled(true);assert.equal(animations,5);assert.equal(work.size,1);
 assert.equal(cancelled,5);
 chip.hold(true);reduced=false;
 for(let i=0;i<100;i++)m.record('hub.map','frame',13);
 assert.equal(work.size,0);assert.equal(animations,5);
 m.setEnabled(false);assert.equal(group.dataset.health,'paused');
 m.setEnabled(true);chip.hold(false);assert(work.size>0);
 chip.hold(true);assert.equal(animations,cancelled);
 chip.stop();assert.equal(work.size,0);m.close();
});

test('each side stays within two everyday clauses, never quoting statistics, IDs or private raw values',()=>{
 for(const node of Object.keys(chipNames))for(const kind of Object.keys(measures)){
  for(const status of ['steady','learning','watch','alert']){
   const words=describeMoment({node,kind,status,value:16,label:'SECRET'});
   assert.equal(words.length,2);
   for(const phrase of words){
    assert(!/SECRET|[0-9]|基线|指标|ms|堆|P95/.test(phrase));
    for(const limit of [6,7,9,10]){
     const lines=voiceLines(phrase,limit);
     assert(lines.length<=2&&lines.every(l=>l.length<=limit),phrase);
     assert.equal(lines.join(''),phrase);
    }
   }
  }
 }
 assert.match(describeMoment(null,'paused').join(''),/暂停/);
});

test('on-screen voice follows the latest interaction while agent diagnostics preserve older warnings',()=>{
 const now=1000000;
 const rows=[series('os.home','busy',now-32000,'alert'),series('os.home','input',now-1),
  series('os.home','heap',now),series('hub.map','frame',now-37000,'watch'),series('settings.main','switch',now-7000)];
 const state={enabled:true,rows};
 const s=situation(state,now),deck=momentDeck(s.signals,now);
 assert.deepEqual(deck.map(r=>r.kind),['input','switch']);
 assert.equal(s.signals[0].kind,'busy');
 assert.equal(forAgent(state,now).signals[0].kind,'busy');
 assert.equal(momentDeck(situation(state,now+40000).signals,now+40000).length,1);
 assert.deepEqual(momentDeck(situation(state,now+910000).signals,now+910000),[]);
 rows[2].status='alert';
 assert.equal(momentDeck(situation(state,now).signals,now)[0].kind,'heap');
});

test('hub connectivity debounces misses and recovers only after the broken channel replies',()=>{
 const states=[],read=hubConnection(v=>states.push(v));
 read('status',true,100);read('revision',false,200);read('revision',true,300);
 assert.deepEqual(states,['ok']);
 read('revision',false,400);read('revision',false,500);
 read('status',true,600);read('revision',false,700);
 assert.deepEqual(states,['ok','unreachable']);
 read('revision',true,800);read('status',false,900);read('status',false,1000);
 read('revision',true,1200);read('status',true,1300);
 assert.deepEqual(states,['ok','unreachable','ok','unreachable','ok']);
});

test('explicit agent reads redact the project, give a real missing original priority and respect pause',async()=>{
 const job={id:'canvas-private',state:'completed',changed:20};
 let count=0;
 const read=async()=>{count++;return {projectId:'private',jobs:[job],delivery:{...job,stage:'original',path:'private'}};};
 const result=await withDelivery(forAgent({enabled:true,rows:[]}),read);
 assert.equal(result.state,'alert');assert.match(result.next,/原图/);
 assert(!JSON.stringify(result).includes('private'));
 await withDelivery(forAgent({enabled:false,rows:[]}),read);
 assert.equal(count,1);
 const missing=await withDelivery(forAgent({enabled:true,rows:[]}),async()=>{throw Error('private');});
 assert.equal(missing.delivery.title,'记录待核验');
 assert(!JSON.stringify(missing).includes('private'));
});

test('Home timing reads only fixed names from the current renderer on demand and drops incomplete or paused data',async()=>{
 const {runInNewContext}=await import('node:vm'),{fileURLToPath}=await import('node:url');
 const root=new URL('../../核心/OS/',import.meta.url);
 const start=Date.now()-3600,at=start+1160;
 const row=series('os.home','busy',at,'alert',{last:211});
 const source={enabled:true,rows:[row]},keys=[],times=homeSteps.map((_,i)=>start+1000+10*i);
 let duplicate=false;
 const performance={timeOrigin:start,getEntriesByName(name,type){
  keys.push([name,type]);
  const i=homeSteps.findIndex(x=>name==='aieyra:home-'+x);
  const entry={startTime:times[i]-start,detail:'PRIVATE'};
  return duplicate&&i===1?[entry,entry]:[entry];
 }};
 const window={performance,[Symbol.for('aieyra.runtime.immune')]:{baseline:{snapshot:()=>source}}};
 const wc={isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,
  getURL:()=>new URL('Client/Desktop/ui/index.html',root).href,
  executeJavaScript:script=>runInNewContext(script,{window})};
 const read=()=>live.observeSense(wc,fileURLToPath(root));
 const data=await read();
 assert.deepEqual(Array.from(data.signals[0].homeTimes),times);
 assert.deepEqual(keys,homeSteps.map(key=>['aieyra:home-'+key,'mark']));
 assert(!JSON.stringify(data).includes('PRIVATE'));
 duplicate=true;
 assert.equal((await read()).signals[0].homeTimes,undefined);
 window.performance=null;
 assert.equal((await read()).signals[0].value,211);
 window.performance=performance;keys.length=0;
 source.enabled=false;
 assert.equal((await read()).state,'paused');
 source.enabled=true;source.rows=[{...row,kind:'input'}];
 assert.equal((await read()).signals[0].homeTimes,undefined);
 assert.equal(keys.length,0);
});

test('Home timing rejects missing, backwards, invalid, stale or unrelated measurements',()=>{
 const now=Date.now(),at=now-900,homeTimes=homeSteps.map((_,i)=>at-100+i*10);
 const row=series('os.home','busy',at,'alert',{last:211});
 const read=(times,patch={},other={})=>forAgent({enabled:true,rows:[{...row,...patch}],homeTimes:times,...other},now).signals[0]?.homeTimes;
 assert.deepEqual(read(homeTimes),homeTimes);
 for(const bad of [[],homeTimes.slice(1),[...homeTimes,0],homeTimes.with(1,null),homeTimes.with(2,at-120),
    homeTimes.with(1,Infinity),homeTimes.with(4,'PRIVATE'),homeTimes.with(-1,now+1)])
  assert.equal(read(bad),undefined);
 for(const patch of [{node:'hub.map'},{kind:'frame'},{status:'stale'},{at:at+500},{at:at-100}])
  assert.equal(read(homeTimes,patch),undefined);
 assert.equal(read(homeTimes,{}, {outcomeSince:at-5}),undefined);
});

test('only complete fixed markers can prove a disjoint Home interval, with no extra renderer reads',async()=>{
 const {runInNewContext}=await import('node:vm'),{fileURLToPath}=await import('node:url');
 const root=new URL('../../核心/OS/',import.meta.url);
 const origin=Date.now()-5000,times=homeSteps.map((_,i)=>origin+1000+10*i);
 const row=series('os.home','busy',times.at(-1)+300,'alert',{last:242});
 const source={enabled:true,rows:[row],homeBounds:[1,2]};
 const calls=[];
 const window={performance:{timeOrigin:origin,getEntriesByName(name){
  const i=homeSteps.findIndex(k=>name==='aieyra:home-'+k);
  calls.push(i);
  return times[i]===null?[]:[{startTime:times[i]-origin,detail:'PRIVATE'}];
 }},[Symbol.for('aieyra.runtime.immune')]:{baseline:{snapshot:()=>source}}};
 let reads=0;
 const wc={isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,
  getURL:()=>new URL('Client/Desktop/ui/index.html',root).href,
  executeJavaScript:code=>{reads++;return runInNewContext(code,{window});}};
 const read=async()=>(await live.observeSense(wc,fileURLToPath(root))).signals[0];
 const after=await read();
 assert.equal(reads,1);
 assert.deepEqual(calls,homeSteps.map((_,i)=>i));
 assert.deepEqual(after.homeBounds,[times[0],times.at(-1)]);
 assert.equal(after.homeTimes,undefined);
 assert(!JSON.stringify(after).includes('PRIVATE'));
 row.at=times[0];
 assert.deepEqual((await read()).homeBounds,after.homeBounds);
 row.at+=1;
 const partial=await read();
 assert.equal(partial.homeBounds,undefined);
 assert.equal(partial.homeTimes.length,homeSteps.length);
 row.at=times.at(-1)+300;
 times[4]=null;
 const incomplete=await read();
 assert.equal(incomplete.homeBounds,undefined);
 assert.equal(incomplete.homeTimes,undefined);
 assert.equal(incomplete.value,242);
});

test('invalid Home timings cannot be compressed into an apparently valid pair',async()=>{
 const {homeOverlap}=await import('./situation.mjs');
 const now=Date.now(),times=homeSteps.map((_,i)=>now-5000+i*10);
 const row=series('os.home','busy',now-200,'alert',{last:242});
 const read=(homeTimes,patch={},data={})=>forAgent({enabled:true,rows:[{...row,...patch}],homeTimes,...data},now).signals[0];
 for(const bad of [null,[],times.slice(1),times.with(2,null),times.with(2,'PRIVATE'),times.with(3,times[1]),times.map(()=>times[0]),times.with(-1,now+1)]){
  const sig=read(bad,{}, {homeBounds:[times[0],times.at(-1)]});
  assert.equal(sig.homeBounds,undefined);
  assert.equal(sig.homeTimes,undefined);
  assert.deepEqual(homeOverlap(sig,0,now),[]);
 }
 for(const patch of [{node:'hub.map'},{kind:'frame'},{status:'stale'},{last:0},{last:0.5}])
  assert.equal(read(times,patch)?.homeBounds,undefined);
 assert.equal(read(times,{}, {outcomeSince:times[1]}).homeBounds,undefined);
 assert.equal(read(times,{}, {enabled:false}),undefined);
 assert.equal(read(times,{}, {invalid:true}),undefined);
});

test('only a current switch carries the bounded callback split into a read-only probe',()=>{
 const now=1750000000000;
 const row=series('hub.map','switch',now-16,'watch',{last:231.49});
 const timing={visit:'first',firstMs:12.49,secondMs:219};
 const probe=(switchTiming,extra={})=>forAgent({enabled:true,rows:[{...row,...extra,switchTiming}]},now).signals[0];
 assert.deepEqual(probe({...timing,secondMs:3,url:'private'}).switchTiming,timing);
 for(const value of [undefined,{...timing,visit:'cold'},{...timing,firstMs:-1},{...timing,firstMs:232},{...timing,firstMs:NaN}]){
  assert.equal(probe(value).switchTiming,undefined);
 }
 assert.equal(probe(timing,{kind:'busy'}).switchTiming,undefined);
 assert.equal(probe(timing,{at:now-900000}),undefined);
 assert.equal(probe(timing,{at:now+1}),undefined);
});

test('desktop probe forwards the two frame intervals in its existing read and drops them on monitor reload',async()=>{
 const {runInNewContext}=await import('node:vm'),{fileURLToPath}=await import('node:url');
 const root=new URL('../../核心/OS/',import.meta.url);
 const window=memory(),owner=Symbol.for('aieyra.runtime.immune');
 const baseline=createHealthMonitor(window);
 window[owner]={baseline};
 let reads=0;
 const wc={isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,
  getURL:()=>new URL('Client/Desktop/ui/index.html',root).href,
  executeJavaScript:code=>{reads++;return runInNewContext(code,{window});}};
 const read=async()=>(await live.observeSense(wc,fileURLToPath(root))).signals[0];
 baseline.record('os.home','switch',874.6,0,{visit:'return',firstMs:817.3});
 const first=await read();
 assert.equal(reads,1);
 assert.deepEqual(first.switchTiming,{visit:'return',firstMs:817.3,secondMs:57.3});
 assert.equal(first.value,874.6);
 baseline.close();
 window[owner]={baseline:createHealthMonitor(window)};
 const next=await read();
 assert.equal(reads,2);
 assert.equal(next.at,first.at);
 assert.equal(next.switchTiming,undefined);
 window[owner].baseline.close();
});

test('one headline per entry keeps concurrent alerts, watches and rising metrics without normal history',async()=>{
 const now=2000000,node='hub.map';
 const rows=[
  series(node,'switch',now-300,'alert',{last:227.4,ceiling:200}),
  series(node,'busy',now-3,'watch',{last:208,ceiling:173.46,session:'PRIVATE'}),
  series(node,'frame',now-2,'steady',{recent:[9,10,11,12,14,15,16,17],ceiling:18}),
  series(node,'input',now-40,'alert',{last:253,raw:'PRIVATE'}),
  series(node,'heap',now-1),series('os.home','switch',now-6,'watch'),
  series(node,'input',now-45,'watch'),series(node,'busy',now-900000,'alert')];
 const report=forAgent({enabled:true,rows},now);
 assert.deepEqual([report.entries,report.series,report.alerts,report.watches,report.rising],[2,6,2,2,1]);
 assert.deepEqual(report.signals.map(r=>r.kind),['input','switch']);
 assert.deepEqual(report.additionalSignals.map(r=>[r.kind,r.at]),[['switch',now-300],['busy',now-3],['frame',now-2]]);
 assert.equal(report.additionalSignals[2].rising,true);
 assert.doesNotMatch(JSON.stringify(report),/PRIVATE|recent|session/);
 const {agentSignals}=await import('./situation.mjs');
 assert.deepEqual(agentSignals(report,now).map(r=>[r.node,r.kind]),[
  [node,'input'],[node,'switch'],[node,'busy'],['os.home','switch'],[node,'frame']]);
 assert.equal(report.signals.length,2);
 assert.equal(report.additionalSignals.length,3);
});

test('a newer per-metric recovery and a stale or paused monitor retire only the applicable findings',()=>{
 const now=2000000,node='os.home',input=series(node,'input',now-1,'alert');
 const busy=series(node,'busy',now-500,'watch',{last:205});
 const read=(rows,extra={})=>forAgent({enabled:true,rows,...extra},now);
 assert.equal(read([input,busy]).additionalSignals?.length,1);
 for(const state of [read([input,busy,series(node,'busy',now)]),read([input,busy],{enabled:false}),
  read([input,busy],{invalid:true}),read([input,busy],{outcomeSince:now-100}),
  read([input,{...busy,at:now-900000}]),read([input,{...busy,at:now+1}])]){
  assert(!Object.hasOwn(state,'additionalSignals'));
 }
});

test('the desktop returns both timings from one read without sending raw samples or adding an entry',async()=>{
 const {runInNewContext}=await import('node:vm'),{fileURLToPath}=await import('node:url');
 const root=new URL('../../核心/OS/',import.meta.url),now=Date.now();
 const rows=[series('hub.map','busy',now-25,'alert',{last:333}),series('hub.map','switch',now-50,'watch',
  {last:220,switchTiming:{visit:'return',firstMs:20,private:'PRIVATE'},url:'PRIVATE'})];
 const window={[Symbol.for('aieyra.runtime.immune')]:{baseline:{snapshot:()=>({enabled:true,rows})}}};
 let reads=0;
 const wc={isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,
  getURL:()=>new URL('Client/Desktop/ui/index.html',root).href,
  executeJavaScript:code=>{reads++;return runInNewContext(code,{window});}};
 const sense=await live.observeSense(wc,fileURLToPath(root));
 assert.equal(reads,1);
 assert.equal(sense.entries,1);
 assert.equal(sense.signals.length,sense.entries);
 assert.equal(sense.signals[0].kind,'busy');
 assert.deepEqual(sense.additionalSignals?.[0].switchTiming,{visit:'return',firstMs:20,secondMs:200});
 assert.doesNotMatch(JSON.stringify(sense),/PRIVATE|recent/);
});

test('all registered metric pairs fit one bounded on-demand response, with a single headline per node',async()=>{
 const {agentSignals}=await import('./situation.mjs');
 const now=2000000,nodes=Object.keys(chipNames),kinds=Object.keys(measures);
 const rows=nodes.flatMap(node=>kinds.map((kind,i)=>series(node,kind,now-i,'alert',{last:400})));
 const report=forAgent({enabled:true,rows},now);
 const all=agentSignals(report,now);
 assert.equal(report.signals.length,nodes.length);
 assert.equal(report.entries,nodes.length);
 assert.equal(report.alerts,rows.length);
 assert.equal(all.length,rows.length);
 assert.equal(new Set(all.map(row=>row.node+'/'+row.kind)).size,rows.length);
 assert(all.length<=96);
 assert.deepEqual(all,situation({enabled:true,rows},now).signals);
});

test('clip a long task to the original two callback intervals, preserving fractional boundaries and excluding touching edges',async()=>{
 const {switchOverlap}=await import('./situation.mjs');
 const now=1798441206688,at=now-5000,since=at-3000;
 const sw={node:'hub.map',kind:'switch',unit:'ms',value:400.75,status:'alert',at,switchTiming:{visit:'return',firstMs:200.25}};
 const read=(end,duration=100,patch={})=>switchOverlap(sw,{node:'hub.map',kind:'busy',unit:'ms',at:at+end,
  status:'watch',value:duration,...patch},since,now);
 assert.deepEqual(read(-150),{busy:{at:at-150,beforeFirstMs:49.5,betweenMs:50.5}});
 assert.deepEqual(read(40),{busy:{at:at+40,beforeFirstMs:0,betweenMs:60}});
 assert.deepEqual(read(-350),{busy:{at:at-350,beforeFirstMs:50.75,betweenMs:0}});
 assert.deepEqual(read(100,900),{busy:{at:at+100,beforeFirstMs:200.25,betweenMs:200.5}});
 assert.equal(read(100),null);
 assert.equal(read(-401),null);
 for(const patch of [{node:'os.home'},{kind:'heap'},{status:'steady'},{stale:true},{unit:'s'},{value:220.2},{value:0},{value:4000}]){
  assert.equal(read(-5,200,patch),null);
 }
});

test('only validated Home markers can describe startup overlap and interval overlap is never summed',async()=>{
 const {switchOverlap}=await import('./situation.mjs');
 const at=1798441082480,since=at-2000;
 const sw={node:'os.home',kind:'switch',unit:'ms',value:500,at,status:'watch',switchTiming:{visit:'first',firstMs:250}};
 const row={node:'os.home',kind:'busy',unit:'ms',value:150,at:at-125,status:'alert'};
 const homeTimes=homeSteps.map((_,i)=>at-320+i*10);
 const read=patch=>switchOverlap(sw,{...row,...patch},since,at+500);
 const both=read({homeTimes});
 assert.deepEqual(both.home,{startAt:homeTimes[0],endAt:homeTimes.at(-1),beforeFirstMs:70,betweenMs:homeTimes.at(-1)-(at-250)});
 assert.deepEqual(both.busy,{at:row.at,beforeFirstMs:25,betweenMs:125});
 for(const patch of [{homeBounds:[at-320,at-150]},{homeBounds:[at-100,at-110]},{homeBounds:[since-1,at-450]},
  {homeTimes:homeTimes.with(1,'PRIVATE'),homeBounds:[at-460,at-390]},{homeTimes:homeTimes.with(-1,at+501)}]){
  assert.deepEqual(read(patch),{busy:both.busy});
 }
 assert.deepEqual(read({at:at+350,homeBounds:[at-500,at-250]}),{home:{startAt:at-500,endAt:at-250,beforeFirstMs:250,betweenMs:0}});
});

test('overlaps add up to the clipped interval even at zero, exact and fractional first callbacks',async()=>{
 const {switchOverlap}=await import('./situation.mjs');
 const at=1798441082480,since=at-2000;
 const sw={node:'os.home',kind:'switch',unit:'ms',value:400,at,status:'alert'};
 for(const firstMs of [0,0.01,16,200.5,399.99,400]){
  for(const end of [-470,-400,-399,-201,-200,-1,0,1,180,200,201]){
   const busy={node:sw.node,kind:'busy',unit:'ms',value:200,at:at+end,status:'watch'};
   const timing={visit:'first',firstMs,secondMs:12000};
   const pair=switchOverlap({...sw,switchTiming:timing},busy,since,at+220);
   const expected=Math.max(0,Math.min(end,0)-Math.max(end-200,-400));
   if(!expected){assert.equal(pair,null);continue;}
   const {beforeFirstMs,betweenMs}=pair.busy;
   assert.equal(Math.round((beforeFirstMs+betweenMs)*100),expected*100);
   assert(beforeFirstMs>=0&&beforeFirstMs<=firstMs);
   assert(betweenMs>=0&&betweenMs<=Math.round((400-firstMs)*100)/100);
  }
 }
});

test('a timed Home switch alone reads only fixed markers in one probe and drops missing or duplicate boundaries',async()=>{
 const {runInNewContext}=await import('node:vm'),{fileURLToPath}=await import('node:url');
 const root=new URL('../../核心/OS/',import.meta.url);
 const origin=Date.now()-5000,times=homeSteps.map((_,i)=>origin+1000+i*10);
 const sw=series('os.home','switch',origin+1300,'alert',{last:330,switchTiming:{visit:'first',firstMs:210}});
 const source={enabled:true,rows:[sw],outcomeSince:origin};
 const calls=[];let reads=0,mode='complete';
 const window={performance:{timeOrigin:origin,getEntriesByName(name,type){
  const i=homeSteps.findIndex(k=>name==='aieyra:home-'+k);
  calls.push([i,type]);
  const mark={startTime:times[i]-origin,detail:'PRIVATE'};
  if(i===5&&mode==='missing')return [];
  if(i===5&&mode==='duplicate')return [mark,mark];
  return [mark];
 }},[Symbol.for('aieyra.runtime.immune')]:{baseline:{snapshot:()=>source}}};
 const wc={isDestroyed:()=>false,isCrashed:()=>false,isLoadingMainFrame:()=>false,
  getURL:()=>new URL('Client/Desktop/ui/index.html',root).href,
  executeJavaScript:code=>{reads++;return runInNewContext(code,{window});}};
 const read=async()=>JSON.parse(JSON.stringify(await live.observeSense(wc,fileURLToPath(root))));
 const first=await read();
 assert.equal(reads,1);
 assert.deepEqual(calls,homeSteps.map((_,i)=>[i,'mark']));
 assert.deepEqual(first.signals[0].homeTimes,times);
 assert(!JSON.stringify(first).includes('PRIVATE'));
 for(mode of ['missing','duplicate']){
  const result=await read();
  assert.equal(result.signals[0].homeTimes,undefined);
  assert.equal(result.signals[0].value,330);
 }
 calls.length=0;
 for(const patch of [{status:'stale'},{status:'steady',last:16},{node:'hub.map'},{switchTiming:undefined}]){
  source.rows=[{...sw,...patch}];await read();
 }
 source.rows=[sw];source.enabled=false;await read();
 assert.equal(calls.length,0);
});

test('only an overlapping timed switch can carry validated fixed Home markers and one copy is enough',()=>{
 const now=2000000,homeTimes=homeSteps.map((_,i)=>now-1200+i*10);
 const sw=series('os.home','switch',now-990,'alert',{last:250,switchTiming:{visit:'first',firstMs:170}});
 const read=(rows,extra={})=>forAgent({enabled:true,rows,homeTimes,...extra},now);
 const first=read([sw]).signals[0];
 assert.deepEqual(first.homeTimes,homeTimes);
 first.homeTimes[0]=0;
 assert.equal(read([sw]).signals[0].homeTimes[0],now-1200);
 for(const patch of [{at:homeTimes[0]},{at:homeTimes.at(-1)+250},{node:'hub.map'},{switchTiming:undefined},
  {last:0},{switchTiming:{visit:'cold',firstMs:77}}]){
  assert.equal(read([{...sw,...patch}]).signals[0]?.homeTimes,undefined);
 }
 for(const invalid of [homeTimes.slice(1),homeTimes.with(1,null),homeTimes.with(-1,now+1),homeTimes.with(3,'PRIVATE')])
  assert.equal(read([sw],{homeTimes:invalid}).signals[0].homeTimes,undefined);
 assert.equal(read([sw],{outcomeSince:now-1100}).signals[0].homeTimes,undefined);
 const task=series('os.home','busy',homeTimes[7],'watch',{last:100});
 const both=read([task,sw]);
 assert.equal([ ...both.signals,...both.additionalSignals ].filter(r=>r.homeTimes).length,1);
 assert.deepEqual(both.additionalSignals[0].homeTimes,homeTimes);
 assert.deepEqual(read([{...task,last:12,status:'steady'},sw]).signals[0].homeTimes,homeTimes);
});

test('probe guidance distinguishes paused, invalid, unavailable, stale and waiting without touching monitor state',()=>{
 const now=2000000,old=series('os.home','switch',now-900000,'alert',{last:770});
 const report=forAgent({enabled:true,rows:[old]},now);
 assert.equal(report.state,'stale');
 assert.match(report.next,/同版新交互.*过期不能证明恢复/);
 const paused=forAgent({enabled:false,rows:[old]},now);
 assert.match(paused.next,/保留暂停设置/);
 assert.match(forAgent(null,now).next,/只读探针/);
 assert.match(forAgent({enabled:false,invalid:true},now).next,/记录格式/);
 assert.match(forAgent({enabled:true,rows:[]},now).next,/实际操作/);
 assert.notEqual(report.next,paused.next);
 assert.deepEqual(report.signals,[]);
 const win=memory(),monitor=createHealthMonitor(win);
 monitor.setEnabled(false);
 const saved=win.localStorage.getItem();
 assert.equal(forAgent(monitor.snapshot()).state,'paused');
 assert.equal(monitor.enabled,false);
 assert.equal(win.localStorage.getItem(),saved);
 monitor.close();
});

test('only bounded stale performance series receive a count, expired outcomes alone are not counted as metrics',async()=>{
 const {senseNotice}=await import('./situation.mjs');
 const data={state:'stale',stale:2,entries:0,series:0,reason:'PRIVATE',next:'PRIVATE'};
 assert.equal(senseNotice(data).expiredSeries,2);
 assert.match(senseNotice(data).summary,/2 组性能样本已过期/);
 for(const patch of [{stale:0},{stale:-1},{stale:1.5},{stale:'2'},{stale:90000},{series:1},{entries:1}]){
  const notice=senseNotice({...data,...patch});
  assert.equal(notice.expiredSeries,undefined);
  assert.doesNotMatch(JSON.stringify(notice),/PRIVATE|组性能样本/);
 }
 assert.equal(senseNotice({state:'PRIVATE'}),null);
 const now=2000000,outcome={node:'os.home',kind:'usage',result:'ok',at:now-900000};
 const old=forAgent({enabled:true,rows:[],outcomes:[outcome]},now);
 assert.equal(old.state,'stale');
 assert.equal(old.stale,0);
 assert.equal(senseNotice(old).expiredSeries,undefined);
 assert.match(senseNotice(old).summary,/操作回执/);
});
