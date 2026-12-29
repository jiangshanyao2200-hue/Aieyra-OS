'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {ensureOfficeCanvas}=require('../host/link-office-status.cjs');
const url='http://127.0.0.1:17936/';
function page(...steps){
  return {loads:0,getURL:()=>url+'#area',isDestroyed:()=>false,
    async loadURL(target){assert.equal(target,url);this.loads++;},
    async executeJavaScript(source){assert.match(source,/linkReady/);return steps.shift();}};
}
test('Link retries a failed module graph on first navigation only once',async()=>{
  const view=page({ready:false},{ready:true});
  await ensureOfficeCanvas(view,url,{fresh:true});
  assert.equal(view.loads,2);
  const broken=page({}, {}, {});
  await assert.rejects(ensureOfficeCanvas(broken,url,{fresh:true}),/Link/);
  assert.equal(broken.loads,2);
});
test('a hidden empty Link page is repaired in its original view',async()=>{
  const view=page({release:'a'},{ready:true});
  await ensureOfficeCanvas(view,url);assert.equal(view.loads,1);
});
test('reopening a live or temporarily offline Link document preserves input',async()=>{
  for(const state of [{ready:true},{runtime:'alive'}]){
    const view=page(state);await ensureOfficeCanvas(view,url);assert.equal(view.loads,0);
  }
});
test('a fresh office view recovers a transient navigation drop once',async()=>{
  const view=page({ready:true});
  view.loadURL=async()=>{if(++view.loads===1)throw Object.assign(Error('reset'),{code:'ERR_CONNECTION_RESET'});};
  await ensureOfficeCanvas(view,url,{fresh:true});
  assert.equal(view.loads,2);
});
test('no retries for cancellation, replacement, destruction or permanent errors',async()=>{
  for (const reason of ['ERR_ABORTED','ERR_ACCESS_DENIED','destroy','replace','ERR_CONNECTION_REFUSED']){
    const view=page();
    const error=Object.assign(Error(reason),{code:reason,errno:['destroy','replace'].includes(reason)?-102:undefined});
    view.loadURL=async()=>{view.loads++;throw error;};
    view.isDestroyed=()=>view.loads>0&&reason==='destroy';
    view.isLoadingMainFrame=()=>view.loads>0&&reason==='replace';
    await assert.rejects(ensureOfficeCanvas(view,url,{fresh:true}),e=>e===error);
    assert.equal(view.loads,reason==='ERR_CONNECTION_REFUSED'?2:1);
  }
});
test('public desk animation, caption, accessible name and detail follow the same lease',async()=>{
  const {publicDeskStatus}=await import('../../../Program/official/link/product/office/web/growth-office.mjs');
  const row={name:'山雀',online:true,working:true,activeOp:'reading',workingUntil:123,stage:'working',
    activeTaskTitle:'排版',progress:'第 2 页'};
  const a=publicDeskStatus(row,122);
  assert.deepEqual([a.live,a.expires,a.worker,a.phase],[true,123,'查看源码','查看源码']);
  assert.match(a.label,/第 2 页/);
  assert.equal(a.progress,row.progress);
  for(const [online,now,state] of [[true,123,'idle'],[false,122,'offline'],[null,122,'sync']]){
    const b=publicDeskStatus({...row,online,name:'墨羽'},now);
    assert.deepEqual([b.live,b.state,b.expires],[false,state,0]);assert.match(b.label,/^墨羽/);
    assert.equal(b.progress,'');
    assert.doesNotMatch([b.worker,b.phase,b.label].join(''),/山雀|查看源码|工作中|第 2 页|开发中/);
  }
  for(const badUntil of [null,undefined,0,-5,'9999999999999',NaN]){
    const c=publicDeskStatus({...row,workingUntil:badUntil,name:'青鸾'},122);
    assert.deepEqual([c.live,c.state,c.expires],[false,'idle',0]);
    assert.equal(c.progress,'');
  }
});
test('a recent bound channel keeps a stale native observation reachable without claiming work',async()=>{
  const {linkStatus}=await import('../../../Program/official/link/product/office/web/station-status.mjs');
  const now=Date.now(),stamp=new Date(now).toISOString();
  const runtime={session_state:'connected',bound:true,seat_id:'s',native_session_id:'sample',
    stale:false,runtime_reported_at:stamp,lease_until:(now+20000)/1000};
  const row={id:'s',connected:true,work_report_current:false,station_binding:{native_session_id:'sample'},
    presence:{source:'native_host',state:'stale',at:stamp},runtime};
  const state=patch=>linkStatus({...row,runtime:{...runtime,...patch}},true,now).state;
  assert.equal(state({}),'deferred');
  for(const patch of [{bound:false},{stale:true},{seat_id:'other'},{native_session_id:'other'},
    {lease_until:(now-1000)/1000},{runtime_reported_at:'2001-01-01T00:00:00Z'}])assert.equal(state(patch),'lost');
  assert.equal(state({session_state:'disconnected'}),'offline');
  assert.equal(state({session_state:'revoked'}),'revoked');
  assert.equal(linkStatus(row,false,now).state,'sync');
});
test('an inconclusive probe or a navigation already in flight preserves the reused view',async()=>{
  for(const transition of [true,false]){
    const view=page(transition?{}:null);
    view.isLoadingMainFrame=()=>transition;
    await ensureOfficeCanvas(view,url);
    assert.equal(view.loads,0);
  }
});

const {runWindow}=require('../../../Program/official/link/product/office/scripts/codex-window-host.cjs');
const threadId='current-native-window';
const recheck='a'.repeat(64),id='b'.repeat(64);
test('a pending recovery never blocks the next original window notification or signs it', {timeout:2000}, async()=>{
 const calls=[],events=[{recheck},{recheck},{id,recheck}];
 let release,probe,notified=0;
 await runWindow({
  threadId,keepListening:()=>events.length>0,
  async run(action,key,signal){
   calls.push(action);
   if(action==='listen'){
    if(events.length===1)assert.ok(probe&&!probe.aborted);
    return {thread:threadId,...events.shift()};
   }
   if(action==='recheck'){
    assert.equal(key,recheck);
    probe=signal;
    await new Promise(resolve=>{release=resolve;});
    return {result:'requested'};
   }
   assert.equal(key,id);
   release();
   return {result:action};
  },
  async sendMessageToThread(msg){
   notified++;
   assert.equal(msg.threadId,threadId);
   assert.ok(msg.prompt.includes(id)&&!msg.prompt.includes(recheck));
   return {threadId};
  }
 });
 assert.equal(notified,1);
 assert.equal(calls.filter(a=>a==='recheck').length,1);
 assert.deepEqual(calls.filter(a=>a!=='recheck'),['listen','listen','listen','accepted']);
});
test('a stopped listener cancels the one outstanding recovery', async()=>{
 let rounds=2,signal;
 await runWindow({threadId,keepListening:()=>rounds>0,sendMessageToThread:assert.fail,
  async run(action,key,abort){
   if(action==='listen'){rounds--;return {thread:threadId,recheck};}
   assert.equal(action,'recheck');
   signal=abort;
   await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));
  }
 });
 assert.ok(signal.aborted);
});
test('another window or malformed ticket cannot trigger recovery', async()=>{
 for(const event of [{thread:'other',recheck},{thread:threadId,recheck:'invalid'}]){
  const calls=[];
  await assert.rejects(runWindow({threadId,sendMessageToThread:assert.fail,
   run:async action=>{calls.push(action);return event;},
   keepListening:()=>!calls.length
  }),/window_(binding_changed|recheck_invalid)/);
  assert.deepEqual(calls,['listen']);
 }
});
