'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=()=>import('../../../../../中枢/UI/chat-tool-stream.mjs');
const call=(id,state,more={})=>({id,call_id:id,state,generation:9,tool:'browser',action:'scroll',member:'worker',...more});

test('late progress does not resurrect a completed tool in either view',async()=>{
 const {programOperations,summarizeToolTicker}=await api();
 for(const ranked of [true,false]){
  const last=call('one','done',ranked?{receipt_version:2}:{}),first=call('one','running',ranked?{receipt_version:1}:{});
  const data=[last,first];
  const shown=programOperations({receipts:data,program:'operations',generation:9});
  assert.equal(shown.length,1);
  assert.equal(shown[0].state,'done');
  assert.equal(summarizeToolTicker(data).state,'done');
  assert.equal(summarizeToolTicker(shown).state,'done');
 }
});

test('tool order uses activity time, generation and actor without losing a late failure',async()=>{
 const {programOperations,summarizeToolTicker}=await api();
 const rows=[call('new','running',{started_at:220}),call('older','running',{started_at:100}),
   call('ancient','failed',{started_at:330}),call('new','completed',{member:'another'}),call('new','completed',{generation:8})];
 const result=programOperations({receipts:rows,generation:9,program:'operations'});
 assert.equal(result.length,4);
 const ticker=summarizeToolTicker(result);
 assert.equal(ticker.id,'new');
 assert.equal(ticker.alerts,1);
 assert.notEqual(ticker.key,summarizeToolTicker(result.map(r=>({...r,member_name:'Iris'}))).key);
 const same=[call('one','failed',{receipt_version:3}),call('one','completed',{receipt_version:1})];
 assert.equal(summarizeToolTicker(same).state,'failed');
 assert.equal(summarizeToolTicker([call('end','completed',{updated_at:120}),call('first','completed',{updated_at:28})]).id,'end');
});

test('the active report list never resurrects a dismissed newer delivery or conflates colon keys',async()=>{
 const {latestDeliveredHandles}=await import('../ui/reports.mjs');
 const base={task_id:'a:b',delivery_key:'c',delivery_version:1,revision:1};
 const other={...base,task_id:'a',delivery_key:'b:c',delivery_version:2};
 const dismissed={...base,delivery_version:3,dismissed:true};
 assert.deepEqual(latestDeliveredHandles([base,dismissed,other]),[other]);
 assert.deepEqual(latestDeliveredHandles([base,base]),[base]);
 assert.deepEqual(latestDeliveredHandles([dismissed]),[]);
 assert.deepEqual(latestDeliveredHandles([base,{...base,revision:2,state:'closed'}]),[]);
});

test('same-size report and document-state changes invalidate the program snapshot',async()=>{
 const {surfaceMessagesDigest:messages,surfaceDocumentsDigest:docs}=await import('../ui/program-agent-surface.mjs');
 const msg={id:'a',text:'完成',report:{id:'b',delivery_key:'d1',delivery_version:1}};
 assert.notEqual(messages([msg]),messages([{...msg,report:{...msg.report,delivery_key:'d2'}}]));
 for(const key of ['read','dismissed','pinned'])assert.notEqual(docs([{id:'b'}]),docs([{id:'b',[key]:true}]));
});

test('both surfaces retain the safe operations target without accepting raw tool text',async()=>{
 const {programOperations,summarizeToolTicker,projectBatch}=await api();
 const item=call('c','running',{tool:'operations_canvas',action:'read_rows',member_name:'Orin',brief:'private words',preview:{widget_title:'周报',body:'private words'}});
 const ops=programOperations({program:'operations',generation:9,receipts:[item]});
 assert.doesNotMatch(JSON.stringify(ops),/private/);
 assert.equal(projectBatch(ops).rows[0].label,'读取区块记录 · 周报');
 assert.equal(summarizeToolTicker(ops).text,'Orin · 读取区块记录 · 周报');
 assert.doesNotMatch(summarizeToolTicker([item]).text,/private/);
});

test('report versions persist across late polls within a task, never sharing bodies across tasks',async()=>{
 const {latestDeliveredHandles,createReportHandle}=await import('../ui/reports.mjs');
 const versions=new Map();
 const report=(v,closed=false,task='a')=>createReportHandle({id:String(v).repeat(32),format:'md',delivery_key:'daily',delivery_version:v,dismissed:closed},task);
 const paint=(...items)=>latestDeliveredHandles(items,versions).map(h=>h.delivery_version);
 assert.deepEqual(paint(report(2,true),report(1)),[]);
 assert.deepEqual(paint(report(1)),[]);
 assert.deepEqual(paint(report(3)),[3]);
 assert.deepEqual(paint(report(1)),[]);
 assert.deepEqual(paint(report(1,false,'b')),[1]);
 assert.deepEqual(paint(),[]);
 assert.deepEqual([...versions.values()],[3,1]);
});

test('different publishers in the OS report list can use the same delivery key',async()=>{
 const {latestDeliveredHandles,createReportHandle}=await import('../ui/reports.mjs');
 const make=(id,author,v)=>createReportHandle({id:id.repeat(32),delivery_scope:author.repeat(32),format:'md',
   delivery_key:'daily',delivery_version:v},'primary');
 const data=[make('1','a',1),make('2','a',2),make('3','b',1)];
 assert.deepEqual(latestDeliveredHandles(data).map(h=>h.id[0]),['2','3']);
 const shared=latestDeliveredHandles(data.map(h=>h.id[0]==='2'?{...h,dismissed:true}:h));
 assert.deepEqual(shared.map(h=>h.id[0]),['3']);
});
