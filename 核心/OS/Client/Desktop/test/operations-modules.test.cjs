'use strict';
// AI-CHAIN: operations.entry -> operations.canvas | Local fixtures, no platform, token store or SSH access.
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const {mappedRows,exchange,target}=require('../../../Program/operations/connector.cjs');
let parseSheet,metrics;
before(async()=>{
 ({parseSheet}=await import('../../../Program/operations/records.mjs'));
 ({metrics}=await import('../../../Program/operations/operations-data.mjs'));
});
test('imports quoted CSV, pasted tables and JSON without changing leading zeroes or embedded newlines',()=>{
 const d=parseSheet('\uFEFF店名,编号,备注\r\n"南,店",00027,"一行\n""二行"""\r\n');
 assert.deepEqual(d.rows,[['南,店','00027','一行\n"二行"']]);
 assert.deepEqual(parseSheet('门店\t订单\n甲\t\n').rows,[['甲','']]);
 assert.deepEqual(parseSheet('门店\t订单\n甲\t0\n乙\t12').rows,[['甲','0'],['乙','12']]);
 assert.deepEqual(parseSheet('[{"门店":"甲","库存":0},{"库存":null,"门店":"乙"}]').rows,[['甲','0'],['乙','']]);
 for(const s of ['a,a\n1,2','a,b\n1','a\n"a','id,token\n1,b','[{"id":9007199254740993}]','编号\n'+('a\n'.repeat(1001))])assert.throws(()=>parseSheet(s));
});
test('project-local metrics retain zero, count missing values, follow refresh and chart labels',()=>{
 const module=parseSheet('门店,订单\n南,0\n北,19\n西,\n东,5'),project={widgets:[{id:'shops',module}]};
 const w={kind:'metric',binding:{widget_id:'shops',field:'订单',label:'门店',reduce:'sum'}};
 const get=()=>metrics(w,project);
 assert.equal(get().value,24);assert.equal(get().skipped,1);assert.deepEqual(get().labels,['南','北','东']);
 w.binding.reduce='avg';assert.equal(get().value,8);
 w.binding.reduce='count';assert.equal(get().value,4);
 w.binding.reduce='last';module.rows[3][1]='0';assert.equal(get().value,0);
 assert.equal(metrics(w,{widgets:[]}).value,null);
});
test('feed maps only requested JSON fields and requires an exact HTTPS origin',()=>{
 const feed={keys:['product.name','qty'],path:'data.items'};
 assert.deepEqual(mappedRows({data:{items:[{product:{name:'a'},qty:0,secret:'x'}]}},feed),[['a','0']]);
 assert.throws(()=>mappedRows({data:{items:[{qty:0}]}},feed));
 assert.throws(()=>mappedRows({data:{items:[{qty:9007199254740993,product:{name:'x'}}]}},feed));
 assert.equal(target('https://example.invalid','/v1/store').href,'https://example.invalid/v1/store');
 for(const [host,path] of [['http://example.invalid','/x'],['https://example.invalid','//elsewhere'],['https://user@example.invalid','/'],['https://example.invalid','/../admin']])assert.throws(()=>target(host,path));
});
function harness(op,answer=1,timeout=false){
 const w={id:'block',pending:{id:'sync',row:0},title:'商品',module:{columns:['编号','数量'],rows:[['A','30']],actions:[{id:'sync',label:'同步',op}],feed:{name:'ERP',path:'data',keys:['sku','qty'],read:'/stocks',write:'/save'}}};
 const board={revision:2,projects:[{id:'p',name:'一店',widgets:[w]}]};
 const req={origin:'https://example.invalid',token:'only-once',revision:2,project_id:'p',widget_id:'block'};
 const sent=[],shown=[];
 const deps={
  canvas:async r=>{
   assert(!JSON.stringify(r).includes('only-once'));
   if(r.action!=='read'){
    if(r.revision!==board.revision)throw Error('stale');board.revision++;
    if(r.action==='resolve_action')delete w.pending;
    else if(r.action==='replace_rows')w.module.rows=r.rows;
    else assert.fail(r.action);
   }
   return {ok:true,board:structuredClone(board)};
  },
  confirm:async data=>{shown.push(data);return {response:answer};},
  send:async(url,method,token,body,receipt)=>{
   assert(!w.pending);assert.equal(token,'only-once');assert(receipt);
   sent.push({url:url.href,method,body});
   if(timeout)throw Error('only-once');
   return {status:200,text:'{"data":[{"sku":"B","qty":0,"unselected":"not returned"}]}'};
  }
 };
 return {call:()=>exchange(req,deps),sent,shown,w,board,req};
}
test('submission reconstructs dotted keys and rejects conflicting destinations before approval',async()=>{
 const h=harness('submit');
 h.w.module.feed.keys=['stock.sku','stock.qty'];
 assert((await h.call()).ok);
 assert.deepEqual(JSON.parse(h.sent[0].body),{stock:{sku:'A',qty:'30'}});
 for(const keys of [['a','a.b'],['a.b','a'],['a.__proto__','b']]){
  const bad=harness('submit');bad.w.module.feed.keys=keys;
  assert(!(await bad.call()).ok);assert.equal(bad.sent.length,0);assert.equal(bad.shown.length,0);assert(bad.w.pending);
 }
});
test('approval cancelled or stale prevents platform call',async()=>{
 for(const h of [harness('submit',0),harness('refresh',0)]){assert(!(await h.call()).ok);assert(!h.sent.length);assert(h.w.pending);}
 const h=harness('submit');h.board.revision++;assert(!(await h.call()).ok);assert(!h.sent.length);
});
test('read consumes a single intent and refreshes only mapped rows',async()=>{
 const h=harness('refresh');const ack=await h.call();assert(ack.ok);
 assert.deepEqual(h.w.module.rows,[['B','0']]);assert.equal(h.sent.length,1);assert.equal(h.sent[0].method,'GET');
 assert(!JSON.stringify([h.shown,ack]).includes('only-once'));
});
test('write shows exact JSON and uses one-shot confirmation even for concurrent requests',async()=>{
 const h=harness('submit');const results=await Promise.all([h.call(),h.call()]);
 assert.equal(results.filter(r=>r.ok).length,1);assert.equal(h.sent.length,1);assert.equal(h.sent[0].method,'POST');
 assert.deepEqual(JSON.parse(h.sent[0].body),{sku:'A',qty:'30'});assert(h.shown[0].detail.includes(h.sent[0].body));
 const t=harness('submit',1,true),ack=await t.call();assert(!ack.ok);assert(ack.receipt);assert(!JSON.stringify(ack).includes('only-once'));
 await t.call();assert.equal(t.sent.length,1);
});
