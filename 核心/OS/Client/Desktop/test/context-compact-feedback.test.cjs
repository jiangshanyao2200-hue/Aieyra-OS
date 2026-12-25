'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../../../Program/os/app.mjs'),'utf8');
const start=source.indexOf('  let compactingContext='),end=source.indexOf('  const attachments=setupAttachments(',start);
assert(start>0&&end>start);

// Exercise the Home action with a virtual clock and the real per-window request guard.
function home(status,options={}){
 let now=0,reads=0,starts=0,refreshes=0;
 const notes=[];
 const ui={AbortSignal,closed:false,primaryDraftSession:'home',snapshot:{session_id:'home',root_id:'home'},
  switchingTask:false,readsPaused:false,readEpoch:0,taskView:{id:'home',epoch:1},Date:{now:()=>now},setTimeout(resolve,ms){now+=ms;options.onWait?.(ui);resolve();},
  check(r){if(r?.ok===false)throw Error(r.error);return r;},
  notice(text,error=false){notes.push({text,error});},
  async refreshSnapshot(){refreshes++;if(options.failRefresh)throw Error('snapshot error');},
  api:{async context({action}){
   if(action==='compact'){starts++;return options.start?.(ui)??{started:true,compaction:{request_id:'a'}};}
   assert.equal(action,'status');
   reads++;
   return options.response?.(reads)??{compaction:{request_id:'a',...await status(ui,reads)}};
  }}};
 const run=vm.runInNewContext(source.slice(start,end)+'\nrunCompact',ui);
 const signal=vm.runInNewContext('typeof signalCompact==="function"?signalCompact:()=>{}',ui);
 return {run,ui,notes,signal,counts:()=>[starts,reads,refreshes],last:()=>notes.at(-1)};
}
test('manual compact exits on its own skipped receipt, unlocks and coalesces double clicks',async()=>{
 const page=home((_,n)=>n===1?{state:'running'}:{state:'skipped',code:'NOT_SMALLER'});
 await Promise.all([page.run(),page.run()]);
 assert.deepEqual(page.counts(),[1,2,1]);
 assert.match(page.last().text,/未能缩短|没有变短|没有缩短/);
 assert.equal(page.last().error,false);
 await page.run();
 assert.deepEqual(page.counts(),[2,3,2]);
});
test('a different or missing request cannot supply the result of manual compact',async()=>{
 for(const request_id of ['b',undefined]){
  const page=home(()=>({state:'skipped',request_id,code:'NOT_SMALLER'}));
  await page.run();
  assert.deepEqual(page.counts(),[1,1,1]);
  assert.match(page.last().text,/切换/);
 }
 const missing=home(()=>({request_id:undefined,state:'completed'}),{start:()=>({started:true})});
 await missing.run();
 assert.equal(missing.counts()[1],0);
 assert.doesNotMatch(missing.last().text,/压缩完成/);
});
test('immediate and later skips preserve the correct message and leave no active poll',async()=>{
 const short=home(()=>{}, {start:()=>({skipped:true,reason:'已经精简'})});
 await short.run();
 assert.deepEqual(short.counts(),[1,0,1]);
 assert.deepEqual(short.last(),{text:'已经精简',error:false});
 const other=home(()=>({state:'skipped',code:'UNKNOWN'}));
 await other.run();
 assert.deepEqual(other.counts(),[1,1,1]);
 assert.match(other.last().text,/跳过/);
 assert.equal(other.last().error,false);
});
test('completed compaction reports only measured savings and a failed repaint cannot undo it',async()=>{
 for(const [compression,expected] of [[{before_tokens:93,after_tokens:56},/37/],[{before_tokens:1902,after_tokens:666},/1,?236/],[{before_tokens:200},null],[{before_tokens:7,after_tokens:19},null]]){
  const page=home(()=>({state:'completed',compression}),{failRefresh:true});
  await page.run();
  assert.deepEqual(page.counts(),[1,1,1]);
  assert.match(page.last().text,/压缩完成/);
  if(expected)assert.match(page.last().text,expected);
  else assert.doesNotMatch(page.last().text,/节省/);
  assert.equal(page.last().error,false);
 }
});
test('closing Home while starting, waiting or reading discards late notices and extra reads',async()=>{
 for(const when of ['start','wait','status','error']){
  const page=home(ui=>{ui.closed=true;if(when==='error')throw Error('late');return {state:'completed'};},
   {start(ui){if(when==='start')ui.closed=true;},onWait(ui){if(when==='wait')ui.closed=true;}});
  await page.run();
  assert.deepEqual(page.counts(),[1,['status','error'].includes(when)?1:0,0]);
  assert.equal(page.notes.length,1);
 }
});
test('manual failure, cancellation, interruption and background timeout remain distinct',async()=>{
 for(const state of ['failed','cancelled','interrupted','running']){
  const page=home(()=>({state,code:'example'}));
  await page.run();
  assert.equal(page.last().error,state!=='running');
  assert.match(page.last().text,state==='running'?/后台/:/example/);
  assert.equal(page.counts()[2],1);
 }
});

test('accepted compaction survives a rejected IPC read and an error envelope without resubmitting',async()=>{
 let retry;
 const page=home((ui,n)=>{
  if(n===1){retry=page.run();throw Error('lost read');}
  if(n===2)return {state:'running'};
  if(n===4)throw Error('offline');
  return {state:'completed'};
 },{response:n=>n===3?{ok:false,error:'busy'}:undefined});
 await page.run();
 await retry;
 assert.deepEqual(page.counts(),[1,5,1]);
 assert.match(page.last().text,/压缩完成/);
 assert.ok(page.notes.every(n=>!n.error));
});
test('lost status keeps the accepted ID across another click, terminal state releases it',async()=>{
 const page=home((_,n)=>n===4?{state:'skipped',code:'NOT_SMALLER'}:{state:'completed'},
  {response:n=>n<=3?(n===2?{}:{ok:false,error:'disconnected'}):undefined});
 await page.run();
 assert.deepEqual(page.counts(),[1,3,1]);
 assert.match(page.last().text,/再次点击/);
 assert.doesNotMatch(page.last().text,/失败|完成/);
 await page.run();
 assert.deepEqual(page.counts(),[1,4,2]);
 assert.match(page.last().text,/保留/);
 await page.run();
 assert.deepEqual(page.counts(),[2,5,3]);
});
test('a stale status following an outage cannot settle another task as successful',async()=>{
 const page=home((_,n)=>{
  if(n===1)throw Error('IPC');
  return {request_id:'b',state:'completed'};
 });
 await page.run();
 assert.deepEqual(page.counts(),[1,2,1]);
 assert.match(page.last().text,/切换/);
});
test('the background deadline limits traffic and the next click reads the same request',async()=>{
 let done=false;
 const page=home(()=>({state:done?'completed':'running'}));
 await page.run();
 const reads=page.counts()[1];
 assert.ok(reads>1&&reads<60);
 assert.match(page.last().text,/后台.*再次点击/);
 done=true;
 await page.run();
 assert.deepEqual(page.counts(),[1,reads+1,2]);
 assert.match(page.last().text,/压缩完成/);
});
test('a missing start receipt never retries a write or reports a model failure',async()=>{
 for(const start of [()=>{throw Error('no receipt');},()=>({ok:false,error:'model unavailable'})]){
  const page=home(()=>{}, {start});
  await page.run();
  assert.deepEqual(page.counts(),[1,0,1]);
  assert.match(page.last().text,/未能确认.*(no receipt|model unavailable)/);
  assert.doesNotMatch(page.last().text,/压缩上下文失败/);
 }
});
test('only a matching workspace event wakes a wait, and its payload cannot replace status',async()=>{
 let fire,cleared=0;
 const page=home(()=>({state:'skipped',code:'NOT_SMALLER'}));
 page.ui.setTimeout=resolve=>{fire=resolve;return 77;};
 page.ui.clearTimeout=id=>{assert.equal(id,77);cleared++;};
 const running=page.run();
 await new Promise(setImmediate);
 const event=(session_id,action)=>page.signal({kind:'context_changed',data:{session_id,action}},'home');
 event('other','compact');
 event('home','clean');
 assert.equal(cleared,0);
 event('home','compact');
 if(!cleared)fire();
 await running;
 assert.equal(cleared,1);
 assert.deepEqual(page.counts(),[1,1,1]);
 assert.match(page.last().text,/保留/);
});
test('a completion signal racing a read is coalesced and triggers one immediate follow-up',async()=>{
 let waits=0;
 const page=home((_,n)=>{
  if(n!==1)return {state:'completed'};
  for(let i=0;i<3;i++)page.signal({kind:'context_changed',data:{session_id:'home',action:'compact_failed'}},'home');
  return {state:'running'};
 },{onWait(){waits++;}});
 await page.run();
 assert.deepEqual(page.counts(),[1,2,1]);
 assert.equal(waits,1);
 assert.match(page.last().text,/压缩完成/);
});

test('a split task, an unpainted selection or a paused renderer cannot compact Home',async()=>{
 for(const state of [
  {snapshot:{session_id:'child',root_id:'child',navigation_root_id:'home'},taskView:{id:'child',epoch:1}},
  {snapshot:{session_id:'child',root_id:'child'},taskView:{id:'child',epoch:1}},
  {snapshot:null},{switchingTask:true},{taskView:{id:'child',epoch:2}},{readsPaused:true}
 ]){
  const page=home(()=>({state:'completed'}));
  Object.assign(page.ui,state);
  await page.run();
  assert.deepEqual(page.counts(),[0,0,0]);
 }
});
test('a changed view silences late status and returns to the same accepted request',async()=>{
 for(const change of [
  ui=>ui.taskView.epoch++,
  ui=>ui.readEpoch++,
  ui=>ui.snapshot.core_epoch='new-core',
  ui=>{ui.snapshot={session_id:'child',navigation_root_id:'home'};ui.taskView.id='child';}
 ]){
  const page=home((ui,n)=>{if(n===1)change(ui);return {state:'completed'};});
  await page.run();
  assert.deepEqual(page.counts(),[1,1,0]);
  assert.equal(page.notes.length,1);
  page.ui.snapshot={session_id:'home',root_id:'home'};
  page.ui.taskView.id='home';
  await page.run();
  assert.deepEqual(page.counts(),[1,2,1]);
  assert.match(page.last().text,/压缩完成/);
 }
});
test('a receipt received during navigation must remain queryable without a second write',async()=>{
 const page=home(()=>({state:'completed'}),{start(ui){ui.switchingTask=true;}});
 await page.run();
 assert.deepEqual(page.counts(),[1,0,0]);
 assert.equal(page.notes.length,1);
 page.ui.switchingTask=false;
 await page.run();
 assert.deepEqual(page.counts(),[1,1,1]);
 assert.match(page.last().text,/压缩完成/);
});


test('a stalled status releases the UI, never overlaps IPC, and cannot settle the next click',async()=>{
 let deadline,finish;
 const page=home((_,n)=>n===1?new Promise(resolve=>{finish=resolve;}):{state:'skipped',code:'NOT_SMALLER'});
 page.ui.AbortSignal={timeout(ms){assert.equal(ms,12000);return deadline={};}};
 const first=page.run();
 await new Promise(setImmediate);
 assert.equal(typeof deadline?.onabort,'function');
 deadline.onabort();
 await first;
 assert.equal(deadline.onabort,null);
 assert.match(page.last().text,/再次点击/);
 await page.run();
 assert.deepEqual(page.counts(),[1,1,1]);
 assert.match(page.last().text,/等待响应/);
 const count=page.notes.length;
 finish({state:'completed'});
 await new Promise(setImmediate);
 assert.equal(page.notes.length,count);
 await page.run();
 assert.deepEqual(page.counts(),[1,2,2]);
 assert.match(page.last().text,/保留/);
});

