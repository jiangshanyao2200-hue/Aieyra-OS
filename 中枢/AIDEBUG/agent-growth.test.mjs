import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';
import {agentSummary,agentFacts,agentGrowth,readAgentGrowth,publishAgentSummary} from './agent-evidence.mjs';
import {observationData} from './agent-observation.mjs';

const now=Date.now(),started=new Date(now-1000).toISOString(),build='a'.repeat(32);
const ok={id:'link',ms:23,open:true,read:true,confirmed:true,response:true,toolOK:true,ok:true,sessionId:'private-id'};
const report={schema:'aieyra.agent-test/1',build,stable:true,started,passed:true,coverage:{total:1},companions:[{id:'core'}],results:[ok,{...ok,id:'core'}]};
test('a same-build role cannot borrow another attempt or hide a missing receipt',()=>{
 const rows=[{...ok,confirmed:false,ok:false,failed:'confirmed'},report.results[1]];
 const brief=agentSummary({...report,passed:false,results:rows});
 const live=agentGrowth(brief,build);
 assert.equal(live.state,'review');
 assert.equal(live.items.length,2);
 assert.equal(live.items[0].name,'Lino');
 assert.equal(live.items[0].stage,'回到原会话');
 assert.equal(live.items[1].name,'Eyra');
 assert.equal(live.completed,1);
 assert.doesNotMatch(JSON.stringify(brief),/private-id/);
 for(const results of [[ok,ok],[{...ok,toolOK:false},report.results[1]]]){
  assert.notEqual(agentGrowth(agentSummary({...report,results}),build).state,'passed');
 }
});
test('different builds, invalid clocks and unusable summaries expose no old role results',()=>{
 const summary=agentSummary(report);
 assert.equal(agentGrowth(summary,'b'.repeat(32)).state,'other-build');
 for(const input of [null,{}, {...summary,started:'bad'},{...summary,started:new Date(now+86400000).toISOString()}]){
  const result=agentGrowth(input,build);
  assert.equal(result.state,'missing');
  assert.equal(result.items.length,0);
 }
 assert.equal(agentGrowth({...summary,started:new Date(now-2*86400000).toISOString()},build).state,'stale');
 assert.equal(agentGrowth(agentSummary({...report,passed:false,failed:'startup',coverage:undefined,results:[]}),build).stage,'启动隔离桌面');
});
test('the published file is bounded and never echoes session, failure or unknown extension text',async t=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'agent-projection-'));
 t.after(()=>fs.rm(root,{force:true,recursive:true}));
 const row={...ok,id:'secret-unknown',failed:'secret-reason',ok:false};
 await publishAgentSummary(root,{...report,passed:false,results:[ok,row]});
 const raw=await fs.readFile(path.join(root,'latest.json'),'utf8');
 assert.doesNotMatch(raw,/secret|private-id/);
 const r=await readAgentGrowth(root,build);
 assert.equal(r.state,'review');
 assert.ok(r.items.some(item=>item.name==='扩展程序'));
 await publishAgentSummary(root,report);
 assert.equal((await readAgentGrowth(root,build)).state,'passed');
 await fs.writeFile(path.join(root,'latest.json'),' '.repeat(20000));
 assert.equal((await readAgentGrowth(root,build)).state,'missing');
});


test('program card and growth agree on failed, repeated and expired receipts',()=>{
 const good=agentSummary(report);
 assert.equal(agentFacts(good,build)[0][1],'联测通过');
 for(const started of [new Date(now+3600000).toISOString(),new Date(now-86400001).toISOString()]){
  assert.deepEqual(agentFacts({...good,started},build),[]);
 }
 for(const edit of [{detail:{items:[good.detail.items[0],good.detail.items[0]]}},
   {tools:1},{detail:{items:[['link','pass',23],['core','tool',12]]}}]){
  const summary={...good,...edit};
  assert.notEqual(agentFacts(summary,build)[0]?.[1],'联测通过');
  assert.notEqual(agentGrowth(summary,build).state,'passed');
 }
 const bad=agentSummary({...report,results:[{...ok,failed:'pass'},report.results[1]]});
 assert.notEqual(agentGrowth(bad,build).state,'passed');
});

test('the observation page and growth identify failed proof even when tool execution succeeded',()=>{
 const invalid={...report,passed:false,elapsedMs:5,proof:{passed:false,gaps:[{id:'link',missing:['receipt','private-value']}]}};
 const summary=agentSummary(invalid);
 const view=observationData(invalid,invalid.results);
 assert.equal(view.rows[0].ok,false);
 assert.equal(view.rows[0].failed,'核对工具回执');
 assert.equal(view.rows[1].ok,true);
 assert.equal(summary.completed,1);
 assert.equal(agentGrowth(summary,build).stage,'核对工具回执');
 assert.doesNotMatch(JSON.stringify([view,summary]),/private-/);
});

test('the observed frame shows only facts already available at that step',()=>{
 const selection={name:'center-selection.png'};
 const role={...ok,id:'center',choice:'bridge',selected:true,firstMs:5,toolMs:12,peerAcknowledged:true,
  before:{name:'center-before.png'},working:{name:'center-working.png'},selection,after:{name:'center-after.png'}};
 const [before,working,chosen,after]=observationData({mode:'peers'},[role]).rows[0].frames;
 assert.doesNotMatch(before.facts.join(' '),/收到|签收|选择/);
 assert.match(working.facts.join(' '),/收到请求 5 ms/);
 assert.doesNotMatch(working.facts.join(' '),/签收|选择/);
 assert.match(chosen.facts.join(' '),/协议接入 12 ms/);
 assert.doesNotMatch(chosen.facts.join(' '),/签收/);
 assert.match(after.facts.join(' '),/双方已签收.*原对话已确认/);
 const [iris,navi]=observationData({},[{...ok,id:'iris',receipt:'canvas-commit'},{...ok,id:'browser',count:1}]).rows;
 assert.match(iris.task,/重命名/);
 assert.match(iris.result,/重命名/);
 assert.match(navi.task,/独立工作区/);
});

test('a center peer can inspect the selected frame and measured counts before replying',()=>{
 const role={id:'center',choice:'bridge',selected:true,selection:{name:'center-selection.png'},
  snapshot:{registered:10,total:10,system:0,journal:null,detail:'private-path'}};
 const view=r=>observationData({mode:'peers'},[r]).rows[0];
 const current=view(role);
 assert.equal(current.frames[0].file,'center-selection.png');
 assert.match(current.checkpoint,/10 \/ 10.*系统告警 0.*控制台错误 待核/);
 assert.doesNotMatch(JSON.stringify(current),/private-path/);
 for(const r of [{...role,selection:{name:'private.png'}},{...role,selected:false},{...role,id:'link'}]){
  assert.ok(!view(r).checkpoint);
  assert.doesNotMatch(JSON.stringify(view(r)),/private/);
 }
});
