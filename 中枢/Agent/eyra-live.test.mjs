import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {root} from '../AIDEBUG/project-sources.mjs';
import {verifyOrigin,inspectVersion,inspectWindow,newRequest,verifyReply,observedUsage,readyToSend} from './eyra-live.mjs';

const build={build_id:'a'.repeat(32),runtime_digest:'b'.repeat(64),source_digest:'c'.repeat(64),built_at:new Date().toISOString()};
const live={hostPid:31,corePid:33,core:{path:path.resolve(root,'Aieyra OS.exe')},root:path.join(root,'核心/OS'),startedAt:build.built_at,build,reload:{pending:0},handoff:'complete'};
const disk={state:'pass',build:{...build,runtime:build.runtime_digest}};
const dom={view:'home',expanded:true,witness:{surface:5,ready:true,foreground:true,composer:true,draft:false,request:true,reply:true}};
const surface={id:5,page:'index.html',handle:'23',visible:true};
const projected=inspectWindow(dom,[surface]), version=inspectVersion(live,disk,build.runtime_digest);
test('the daily Core, shell, running binary, host and root session must belong together',()=>{
  const args=[{client:{isLive:true},info:{mode:'os',isLive:true,pid:33,sessionId:'first'}},{info:{pid:31}},
    {isolated_sandbox:false,write_actions_enabled:false},live,{ready:true,session_id:'first',core_epoch:'e1'}];
  assert.equal(verifyOrigin(...args).desktopPid,31);
  const cold=args.slice();cold[3]={...live,handoff:'idle'};
  assert.equal(verifyOrigin(...cold).desktopPid,31);
  for(const handoff of [undefined,'preparing','committed','restoring','partial','blocked']){
    const sample=args.slice();sample[3]={...live,handoff};assert.throws(()=>verifyOrigin(...sample));
  }
  for(const [i,change] of [[0,{client:{isLive:false}}],[1,{info:{pid:32}}],[2,{isolated_sandbox:true}],[2,{write_actions_enabled:true}],
    [3,{corePid:99}],[3,{core:{path:'test.exe'}}],[3,{handoff:'preparing'}],[4,{session_id:'other'}],[4,{core_epoch:null}]]){
    const row=args.slice();row[i]={...row[i],...change};assert.throws(()=>verifyOrigin(...row));
  }
});
test('a running release can have stale sources or pending reloads',()=>{
  assert.equal(version.aligned,true);
  const mismatch=inspectVersion(live,disk,'different');
  assert.equal(mismatch.releaseMatches,true);
  assert.equal(mismatch.aligned,false);
  assert.equal(inspectVersion({...live,reload:{pending:1}},disk,disk.build.runtime).aligned,false);
  assert.equal(inspectVersion(live,{...disk,state:'blocked'},disk.build.runtime).aligned,false);
  assert.equal(inspectVersion(live,{...disk,build:{...disk.build,build_id:'d'.repeat(32)}},disk.build.runtime).aligned,false);
});
test('DOM alone or a different visible page cannot witness either message',()=>{
  assert.ok(projected.requestPainted&&projected.replyPainted);
  for(const [d,s] of [[{...dom,view:'code-module-view'},surface],[{...dom,expanded:false},surface],
    [{...dom,witness:null},surface],[{...dom,witness:{...dom.witness,foreground:false}},surface],
    ...[{visible:false},{id:4},{page:'tooltip.html'},{crashed:true},{loading:true}].map(v=>[dom,{...surface,...v}])]){
    const w=inspectWindow(d,[s]);
    assert.ok(!w.requestPainted&&!w.replyPainted);
    assert.throws(()=>readyToSend(version,w,{busy:false,requests:[]}));
  }
});
test('no automated send on a draft, pending turn or changed workspace',()=>{
  const idle={busy:false,requests:[]};
  readyToSend(version,projected,idle);
  assert.throws(()=>readyToSend(version,{...projected,draft:true},idle));
  assert.throws(()=>readyToSend({...version,aligned:false},projected,idle));
  assert.throws(()=>readyToSend(version,projected,{...idle,busy:true}));
  assert.throws(()=>readyToSend(version,projected,{...idle,requests:[{state:'queued'}]}));
});
test('never count a historical reply, concurrent question or notification as a new exchange',()=>{
  const old=new Set(['old']), rows=[{request_id:'old'}];
  assert.equal(newRequest(old,rows),undefined);
  assert.throws(()=>newRequest(old,[...rows,{request_id:'new'},{request_id:'second'}]));
  assert.throws(()=>newRequest(old,[...rows,{request_id:'link-note'}]));
  const row={request_id:'new',state:'completed',reply_id:'r',reply:'done'};
  assert.ok(verifyReply(newRequest(old,[...rows,row]),'new'));
  for(const patch of [{request_id:'other'},{state:'failed'},{reply_id:null},{reply:'   '},{error:'unavailable'}])
    assert.ok(!verifyReply({...row,...patch},'new'));
});
test('report measured window usage only, with no inferred provider hits',()=>{
  const first={input_tokens:123,cached_tokens:60,output_tokens:10,usage_reported:true};
  const u={...first,input_tokens:80,cached_tokens:40,timing:{queue_ms:0,text_ms:93,extra:'ignored'}};
  const timing=observedUsage(1,{total:2,turns:[first,u]}).timings;
  assert.deepEqual(timing,[{durationMs:null,queueMs:0,prepareMs:null,firstByteMs:null,firstTextMs:93}]);
  assert.equal(observedUsage(1,{total:2,turns:[first,u]}).cachedFraction,.5);
  for(const patch of [{usage_estimated:true},{cached_tokens:null},{usage_reported:false},{cached_tokens:81}]){
    assert.equal(observedUsage(0,{total:1,turns:[{...u,...patch}]}).cachedFraction,null);
  }
  assert.equal(observedUsage(0,{total:20,turns:[u]}).cachedFraction,null);
});

test('未挂载的样式不会阻断同版日用观察，真实重载或脚本缺口仍拦截',()=>{
 const css={kind:'styles',state:'reopen',fileCount:1,files:['simulator/theme.css'],failed:0,applied:0};
 const inspect=(change,pending=0)=>inspectVersion({...live,reload:{pending,latest:{...css,...change}}},disk,build.runtime_digest).aligned;
 assert.equal(inspect({}),true);
 assert.equal(inspect({},1),false);
 for(const patch of [{failed:1},{kind:'host'},{state:'waiting'},{fileCount:2},{files:['view.mjs']},{applied:1}])
  assert.equal(inspect(patch),false);
});
