'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {compile,createPluginWorkspace,collect}=require('../../../Program/official/browser/service/browser-plugins.cjs');
const {program}=require('../../../AIDEBUG/settings-controls/navi-page.cjs');
const origin='https://fixture.invalid',source=program(origin),code=JSON.parse(source);
function grid({total=100,stable=true,onRead=()=>{},end=100}={}){
 let start=0;
 const ops=[];
 async function visit({op}){
  ops.push(op);
  if(op==='restore')return {restored:true};
  if(op==='next'){start+=20;return {changed:true};}
  const rows=Array.from({length:20},(_,i)=>({id:stable?start+i+1:null,cells:[start+i<50?'一月':'二月',String(start+i+1)]}));
  onRead(start);return {range:String(start),rows,total,original:13,bottom:start+20>=end};
 }
 return {visit,ops};
}
test('only declared table scopes and reductions compile, never a file, script, origin wildcard or unknown field',()=>{
 assert.match(compile(source,origin).digest,/^[a-f0-9]{64}$/);
 for(const patch of [{origin:'*'},{origin:'https://other.invalid'},{entry:'../script.js'},{script:'alert(1)'},{version:'dev'},{maxRows:501},{id:'navi.../'},{columns:['金额','金额']},{tools:[{op:'sum_minor',column:'secret',groupBy:null}]}])
  assert.throws(()=>compile(JSON.stringify({...code,...patch}),origin),/navi_plugin/);
});
test('100 recycled row IDs, exact minor units and two monthly groups, original scroll restored',async()=>{
 const {visit,ops}=grid();
 const r=await collect(code,visit,()=>{});
 assert.deepEqual([r.coverage,r.rows_read,r.total_reported,r.steps],['complete',100,100,5]);
 assert.deepEqual(r.tools[0].results,[{group:null,total:'5050'}]);assert.deepEqual(r.tools[1].results.map(r=>r.total),['1275','3775']);
 assert.deepEqual(r.missing_ranges,[]);assert.equal(ops.at(-1),'restore');
});
test('unknown total, missing IDs, a partial first screen and budgets never claim completion',async()=>{
 for(const [options,reason,rows] of [[{stable:false},'no_stable_row_id',0],[{total:null},'unknown_total',100],[{end:20},'missing_rows',20]]){
  const r=await collect(code,grid(options).visit,()=>{});
  assert.deepEqual([r.coverage,r.reason,r.rows_read],['partial',reason,rows]);
  if(rows===20)assert.deepEqual(r.missing_ranges,[[21,100]]);
  if(options.total===null)assert.equal(r.missing_ranges,null);
 }
 const limited=await collect({...code,maxRows:39},grid().visit,()=>{});
 assert.deepEqual(limited.missing_ranges,[[40,100]]);
});
test('human takeover, cancellation and deadline on round three stop all writes including restore',async()=>{
 for(const why of ['human_control','cancelled','timeout']){
  let stopped=false;
  const g=grid({onRead:i=>{if(i===40)stopped=true;}});
  await assert.rejects(collect(code,g.visit,()=>{if(stopped&&why!=='timeout')throw Error(why);},()=>stopped?15000:0),new RegExp(why));
  assert.deepEqual(g.ops,['read','next','read','next','read']);
 }
});
test('draft, test, shell approval, two versions, rollback, read-only retry, revocation and expiry',async()=>{
 let clock=5;
 const ws=createPluginWorkspace({task:'a',origin,documentId:1,now:()=>clock});
 const call=(op,v,g=grid())=>ws.execute('plugin_'+op,v,(_code,step)=>g.visit(step),()=>{});
 for(const params of [['b',origin,1],['a',origin,2],['a','https://other.invalid',1]])assert.equal(ws.matches(...params),false);
 const draft=await call('create',source),d=draft.draft.digest;
 assert.throws(()=>ws.approve(d),/stale_approval/);
 await assert.rejects(call('create',source+' '),/version_conflict/);
 assert.equal((await call('read',d)).source,source);
 await call('test',d);await assert.rejects(call('trial',d),/approval_required/);
 ws.approve(d);assert.equal((await call('trial',d)).activated,true);
 const next=(await call('create',program(origin,'1.1.0'))).draft.digest;
 await call('test',next);await assert.rejects(call('trial',next),/approval_required/);
 ws.approve(next);assert.equal((await call('trial',next,grid({end:20}))).activated,false);
 assert.equal(ws.status().active.digest,d);assert.equal((await call('trial',next)).tools.length,3);
 await assert.rejects(call('rollback',d),/stale_active/);await call('rollback',next);
 assert.equal((await call('run',d)).tools.length,2);
 ws.revoke();await assert.rejects(call('run',d),/revoked/);await assert.rejects(call('rollback',d),/revoked/);
 clock+=900000;assert.equal(ws.matches('a',origin,1),false);
});
test('wait is bound to the current draft, requires shell consent and stops on revocation',async()=>{
 const ws=createPluginWorkspace({task:'a',origin,documentId:1});
 const call=(op,v)=>ws.execute(op,v,null,()=>{});
 const {digest}=(await call('plugin_create',source)).draft;
 await assert.rejects(call('plugin_wait',digest),/stale_candidate/);
 await call('plugin_test',digest);
 await assert.rejects(call('plugin_wait','0'.repeat(64)),/stale_candidate/);
 const pending=call('plugin_wait',digest);
 await assert.rejects(call('plugin_trial',digest),/busy/);
 ws.approve(digest);assert.equal((await pending).approved,true);
 const info=await call('source_read');
 const waiting=call('source_wait',info.digest);
 ws.revoke();await assert.rejects(waiting,/revoked/);
});
test('a rejected cell or crashed adapter never activates the candidate',async()=>{
 const ws=createPluginWorkspace({task:'a',origin,documentId:1});
 const call=(op,value,visit)=>ws.execute('plugin_'+op,value,visit,()=>{});
 const {digest}= (await call('create',source)).draft;
 await call('test',digest);ws.approve(digest);
 await assert.rejects(call('trial',digest,()=>{throw Error('renderer lost');}),/renderer lost/);
 assert.equal(ws.status().active,null);
 const g=grid();
 await assert.rejects(call('trial',digest,async(_,step)=>{const data=await g.visit(step);if(data.rows)data.rows[0].cells[1]='1.03';return data;}),/integer_minor_units/);
 assert.equal(ws.status().active,null);
 await call('discard',digest);assert.equal(ws.status().draft,null);
});
