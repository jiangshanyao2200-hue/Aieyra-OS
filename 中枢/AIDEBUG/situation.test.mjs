import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {situation,forAgent,withDelivery,chipNames,describeMoment,momentDeck,hubConnection} from './situation.mjs';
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
