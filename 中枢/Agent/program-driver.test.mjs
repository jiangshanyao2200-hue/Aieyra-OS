import test from 'node:test';
import assert from 'node:assert/strict';
import {BrainGateway} from './brain-gateway.mjs';
import {assignmentInput,matchesReply,turnOwnsMarker,verifyReceipt} from './program-driver.mjs';
import {acceptsTool,peerTool,errorTimeline} from '../AIDEBUG/agent-test.mjs';
import {observationData,resultCount,observedResult} from '../AIDEBUG/agent-observation.mjs';
import {agentFacts,agentSummary} from '../AIDEBUG/agent-evidence.mjs';

test('one model can alternate owners without masking a change inside the same session',async t=>{
 let owner='session-a';
 const gateway=new BrainGateway({mode:'auto',auditScope:()=>owner,autoHandler:()=>({text:'ok'})});
 const state=await gateway.start();
 t.after(()=>gateway.stop());
 const send=async instructions=>{
  const response=await fetch(state.origin+'/v1/responses',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({model:'external-eyra-gpt',instructions,store:false,input:[{role:'user',content:'read'}]})});
  assert.equal(response.status,200);
  await response.json();
  return gateway.turns.at(-1);
 };
 const a=await send('owner one');
 owner='session-b';
 const b=await send('owner two');
 assert.equal(b.audit.cache.comparedToTurnId,null);
 owner='session-a';
 const c=await send('owner one');
 assert.equal(c.audit.cache.comparedToTurnId,a.id);
 assert.equal(c.audit.checks.systemPrefixStable,true);
 const different=await send('unexpected instruction change');
 assert.equal(different.audit.cache.comparedToTurnId,c.id);
 assert.equal(different.audit.checks.systemPrefixStable,false);
 assert.doesNotMatch(JSON.stringify(gateway.buildAuditSummary()),/session-[ab]/);
});

test('unmatched id, missing response and business failure cannot pass a tool check',()=>{
 const turn=tool=>({parsed:{lastToolResult:tool}});
 for(const tool of [null,{text:'{}'},{tool_call_id:'other',text:'ok'},{tool_call_id:'mine',text:''}]){
  assert.throws(()=>verifyReceipt(turn(tool),'mine'));
 }
 const data=verifyReceipt(turn({tool_call_id:'mine',text:'{"ok":true,"data":{"tabs":[]}}'}),'mine');
 assert.ok(acceptsTool('browser',{name:'browser',data}));
 for(const bad of [{...data,ok:false},{...data,state:'rejected'},{...data,error:'failure'},{ok:true},{data:{tabs:[],tool_ok:false}}]){
  assert.equal(acceptsTool('browser',{name:'browser',data:bad}),false);
 }
 assert.equal(acceptsTool('link',{name:'browser',data}),false);
});

test('each peer can choose an actual public operation only from its own list',()=>{
 assert.equal(peerTool('center','provider')[1].query,'core.provider');
 assert.equal(peerTool('link','roster')[1].action,'roster');
 for(const input of [['link','bridge'],['center','pulse'],['link','terminal'],['link','__proto__'],['other','pulse']]){
  assert.throws(()=>peerTool(...input));
 }
 const items=observationData({mode:'peers'},[{id:'center',choice:'bridge',sessionId:'private',after:{name:'../private'}}]);
 assert.equal(items.rows[0].frames.length,0);
 assert.doesNotMatch(JSON.stringify(items),/private/);
});

test('show only a verifiable result, keeping mail and private tool data out of playback',()=>{
 const id='link',count=resultCount(id,{stations:3}),row={id,count,toolOK:true,body:'private',reply:'private'};
 assert.equal(observedResult(row),'读到 3 个工位。');
 assert.equal(resultCount('browser',{data:{tabs:[]}}),0);
 assert.equal(resultCount('link',{total:'private'}),null);
 assert.equal(observedResult({...row,count:'private'}),'');
 assert.equal(observedResult({...row,toolOK:false}),'');
 assert.doesNotMatch(JSON.stringify(observationData({},[row])),/private/);
});

test('a renderer failure is locatable after teardown, without arguments, messages or paths',()=>{
 const entries=[{at:new Date(19).toISOString(),kind:'ipc.error',method:'workspaceCanvas',level:'Error',message:'private',args:'private'},
  {at:'invalid',kind:'ipc.error',level:'private body',method:'/private/file'}];
 const timeline=errorTimeline(entries,[{id:'link',startedAt:10},{id:'center',startedAt:20}]);
 assert.equal(timeline[0].method,'workspaceCanvas');
 assert.equal(timeline[0].during,'link');
 assert.equal(timeline[1].at,null);
 assert.doesNotMatch(JSON.stringify(timeline),/private/);
});

test('the last answer, generation, input marker and session must agree',()=>{
 const agent={id:'a',generation:7,state:'completed'};
 const messages=[{text:'turn-one task'},{text:'reply',state:'completed'}];
 const match=(a=agent,m=messages)=>matchesReply({agent:a,messages:m},'a',7,'turn-one','reply');
 assert.equal(match(),true);
 for(const changed of [{id:'b'},{generation:6},{state:'failed'}])assert.equal(match({...agent,...changed}),false);
 assert.equal(match(agent,[...messages,{text:'later',state:'completed'}]),false);
 assert.equal(match(agent,[messages.at(-1)]),false);
});

test('the observation window only receives current-build aggregates',()=>{
 const row={ok:true,confirmed:true,private:'do-not-display'};
 const summary=agentSummary({schema:'aieyra.agent-test/1',stable:true,build:'abc',passed:true,
  started:new Date().toISOString(),results:[row,row,{...row,toolOK:true}],coverage:{total:2},companions:[{id:'core'}]});
 assert.equal(summary.total,3);
 assert.equal(summary.completed,3);
 assert.doesNotMatch(JSON.stringify(summary),/do-not-display/);
 assert.deepEqual(agentFacts(summary,'older'),[]);
 assert.deepEqual(agentFacts({...summary,peers:3},'abc'),[]);
 assert.equal(agentFacts(summary,'abc')[0][1],'联测通过');
 assert.equal(agentFacts({...summary,passed:false},'abc')[0][1],'待复核');
 assert.equal(agentSummary({stable:false}),null);
 const incomplete=agentSummary({schema:'aieyra.agent-test/1',build:'abc',stable:true,started:summary.started,results:[]});
 assert.equal(incomplete.total,null);
 assert.equal(agentFacts(incomplete,'abc')[0][1],'联测未完成');
});

test('internal companions must receive a Core assignment for this exact task',()=>{
 const msg='probe-one 隔离回执';
 const envelope='[Core Link message from instance primary]\n[Eyra 程序委派；原因：联测]\n'+msg;
 const turn=text=>({parsed:{messages:[{role:'user',text}]}});
 assert.equal(turnOwnsMarker(turn(envelope),'probe-one','workstation',msg),true);
 assert.equal(turnOwnsMarker(turn(envelope),'probe-two','workstation',msg),false);
 assert.equal(turnOwnsMarker(turn(envelope),'probe-one','workstation'),false);
 assert.equal(assignmentInput(envelope,'executor',msg),false);
 for(const text of [msg,'prefix'+envelope,envelope+'!'])assert.equal(assignmentInput(text,'workstation',msg),false);
 const s={agent:{id:'v',state:'completed',generation:2},messages:[
  {from:'core_link',id:'delegated',text:envelope,generation:2},{from:'eyra',generation:2,state:'completed',text:'done'}]};
 assert.equal(matchesReply(s,'v',2,'probe-one','done','delegated'),false);
 assert.equal(matchesReply(s,'v',2,'probe-one','done','delegated','core_link'),true);
 assert.equal(matchesReply(s,'v',2,'probe-one','done','stale','core_link'),false);
});

test('only the exact completed gateway response can replace a transient situation before a new task',async t=>{
 const runtime='[Aieyra runtime context]\nsection: aieyra_situation\n{"version":1}';
 const user=content=>({role:'user',content}),answer=content=>({role:'assistant',content});
 let scope,reply;
 const gateway=new BrainGateway({mode:'auto',auditScope:()=>scope,autoHandler:()=>reply});
 const state=await gateway.start();
 t.after(()=>gateway.stop());
 async function send(input){
  const r=await fetch(state.origin+'/v1/responses',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({model:'external-eyra-gpt',input,store:false})});
  assert.equal(r.status,200);
  await r.json();
  return gateway.turns.at(-1).audit;
 }
 const ok={text:'exact committed text'},original=user('first'),next=user('second'),commit=answer(ok.text);
 const good=[original,commit,next,user(runtime)];
 for(const [i,[prior,items,expected]] of [
  [ok,good,true],
  [ok,[original,answer(ok.text+' '),next],false],
  [ok,[original,commit],false],
  [ok,[user('edited'),commit,next],false],
  [ok,[original,commit,user(runtime)],false],
  [ok,[original,commit,user('[Progress observation] pause')],false],
  [{...ok,finish_reason:'length'},good,false],
  [{...ok,reasoning:'private'},good,false],
  [{...ok,tool_calls:[{id:'c1',name:'inspect',arguments:{}}]},good,false],
 ].entries()){
  scope=i;reply=prior;
  await send([original,user(runtime)]);
  reply=ok;
  const report=await send(items);
  assert.equal(report.checks.historyPrefixStable,expected,'boundary '+i);
  assert.doesNotMatch(JSON.stringify(report),/exact committed text/);
 }
});
