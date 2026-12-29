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
 assert.throws(()=>ws.approve(d,ws.approvalRequest()),/stale_approval/);
 await assert.rejects(call('create',source+' '),/version_conflict/);
 assert.equal((await call('read',d)).source,source);
 await call('test',d);await assert.rejects(call('trial',d),/approval_required/);
 ws.approve(d,ws.approvalRequest());assert.equal((await call('trial',d)).activated,true);
 const next=(await call('create',program(origin,'1.1.0'))).draft.digest;
 await call('test',next);await assert.rejects(call('trial',next),/approval_required/);
 ws.approve(next,ws.approvalRequest());assert.equal((await call('trial',next,grid({end:20}))).activated,false);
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
 ws.approve(digest,ws.approvalRequest());assert.equal((await pending).approved,true);
 const info=await call('source_read');
 const waiting=call('source_wait',info.digest);
 ws.revoke();await assert.rejects(waiting,/revoked/);
});
test('a rejected cell or crashed adapter never activates the candidate',async()=>{
 const ws=createPluginWorkspace({task:'a',origin,documentId:1});
 const call=(op,value,visit)=>ws.execute('plugin_'+op,value,visit,()=>{});
 const {digest}= (await call('create',source)).draft;
 await call('test',digest);ws.approve(digest,ws.approvalRequest());
 await assert.rejects(call('trial',digest,()=>{throw Error('renderer lost');}),/renderer lost/);
 assert.equal(ws.status().active,null);
 const g=grid();
 await assert.rejects(call('trial',digest,async(_,step)=>{const data=await g.visit(step);if(data.rows)data.rows[0].cells[1]='1.03';return data;}),/integer_minor_units/);
 assert.equal(ws.status().active,null);
 await call('discard',digest);assert.equal(ws.status().draft,null);
});
test('an exact filter reads only declared columns and keeps coverage separate from matches',async()=>{
 const filtered=where=>JSON.stringify({...code,tools:[{...code.tools[0],where}]});
 for(const where of [null,[],{column:'secret',equals:'1'},{column:'月份',equals:1},
  {column:'月份',equals:''},{column:'月份',equals:'一月',selector:'*'},{column:'月份',regex:'.*'}])
  assert.throws(()=>compile(filtered(where),origin),/invalid_filter/);
 const where={column:'月份',equals:'一月'};
 const ws=createPluginWorkspace({task:'a',origin,documentId:1});
 const call=(op,value,g=grid())=>ws.execute('plugin_'+op,value,(_code,step)=>g.visit(step),()=>{});
 assert.equal((await call('status')).capabilities.partial_totals,false);
 const {digest}=(await call('create',JSON.stringify({...code,tools:[
  {...code.tools[0],where},{op:'count',column:null,groupBy:'月份',where},
  {...code.tools[0],where:{column:'月份',equals:'一.*'}}
 ]}))).draft;
 assert.equal((await call('test',digest)).test.filters_checked,3);
 ws.approve(digest,ws.approvalRequest());
 const partial=await call('trial',digest,grid({end:20}));
 assert.equal(partial.coverage,'partial');assert.equal(partial.activated,false);
 assert(partial.tools.every(t=>!t.results.length));
 const result=await call('trial',digest);
 assert.equal(result.rows_read,100);assert.equal(result.restored,true);
 assert.equal(result.tools[0].matched_rows,50);
 assert.deepEqual(result.tools[0].results,[{group:null,total:'1275'}]);
 assert.deepEqual(result.tools[1].results,[{group:'一月',total:'50'}]);
 assert.deepEqual(result.tools[2].results,[]);
 assert.equal(result.tools[2].matched_rows,0);
 assert.equal(ws.status().last.digest,digest);
});
test('a failed restore cannot activate a candidate, repeat trial preserves the prior distinct version',async()=>{
 const ws=createPluginWorkspace({task:'a',origin,documentId:1});
 const call=(op,value,g=grid())=>ws.execute('plugin_'+op,value,(_code,step)=>g.visit(step),()=>{});
 const prepare=async text=>{
  const {digest}=(await call('create',text)).draft;
  await call('test',digest);ws.approve(digest,ws.approvalRequest());return digest;
 };
 const first=await prepare(source);
 await call('trial',first);
 const nextSource=program(origin,'1.1.0'),next=await prepare(nextSource);
 for(const receipt of [{restored:false},{error:'restore_unconfirmed'},{}]){
  const g=grid();
  await assert.rejects(call('trial',next,{visit:step=>step.op==='restore'?receipt:g.visit(step)}),/restore_unconfirmed/);
  assert.equal(ws.status().active.digest,first);
 }
 await call('trial',next);
 await call('trial',await prepare(nextSource));
 assert.equal(ws.status().previous.digest,first);
 await call('rollback',next);
 assert.equal(ws.exportActive(first),source);
 await assert.rejects(call('run',next),/stale_candidate/);
});
test('overlapping viewports stay valid, nonmonotone IDs in one read are ambiguous',async()=>{
 const pages=segments=>{
  let i=0;
  return async ({op})=>{
   if(op==='restore')return {restored:true};
   if(op==='next'){i++;return {changed:true};}
   return {original:0,total:3,bottom:i===segments.length-1,range:String(i),
    rows:segments[i].map(id=>({id,cells:['一月',String(id)]}))};
  };
 };
 assert.equal((await collect(code,pages([[1,2],[2,3]]),()=>{})).tools[0].results[0].total,'6');
 for(const ids of [[1,1,2,3],[2,1,3]])await assert.rejects(collect(code,pages([ids]),()=>{}),/ambiguous_row_index/);
});
test('takeover in restore and restore timeout stop activation without another input',async()=>{
 for(const why of ['timeout','takeover']){
  const g=grid();let stale=false;
  const run=collect(code,async step=>{
   if(step.op==='restore')stale=true;
   return g.visit(step);
  },()=>{if(stale&&why==='takeover')throw Error(why);},()=>stale?15000:0);
  await assert.rejects(run,new RegExp(why));
  assert.equal(g.ops.filter(op=>op==='restore').length,1);
 }
});
test('an old menu cannot approve the same declaration in another draft or document',async()=>{
 const open=documentId=>createPluginWorkspace({task:'same',origin,documentId});
 async function prepare(ws){
  const call=(op,v)=>ws.execute('plugin_'+op,v,null,()=>{});
  const draft=await call('create',source),digest=draft.draft.digest;
  const tested=await call('test',digest);
  const request=ws.approvalRequest();
  assert.ok(request);
  assert(!JSON.stringify([draft,tested,await call('status'),await call('read',digest)]).includes(request));
  return {digest,request};
 }
 const ws=open(1),earlier=await prepare(ws),current=await prepare(ws);
 assert.equal(earlier.digest,current.digest);
 assert.throws(()=>ws.approve(earlier.digest,earlier.request),/stale_approval/);
 assert.throws(()=>ws.approve(current.digest),/stale_approval/);
 ws.approve(current.digest,current.request);ws.revoke();
 const next=open(2),pending=await prepare(next);
 assert.throws(()=>next.approve(current.digest,current.request),/stale_approval/);
 assert.equal(next.status().approved,false);
 next.approve(pending.digest,pending.request);
 assert.equal(next.status().approved,true);
});
