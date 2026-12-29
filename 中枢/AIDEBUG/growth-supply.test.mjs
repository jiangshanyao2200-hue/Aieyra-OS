import test from 'node:test';
import assert from 'node:assert/strict';
import {mountGrowth} from './growth.mjs';

const tick=()=>new Promise(r=>setImmediate(r));
const sample=()=>({ok:true,data:{
 schema:'aieyra.growth.flow/1',fleet:{total:8,active:1,pending:7},
 queue:{pending:33,awaitingActivation:20,accepted:3,held:0,reverted:1,rejected:0},
 tasks:{completed:40,linked:15,interrupted:2,blocked:1},
 sources:{metered:{input:1000,output:50,cached:900,cacheKnown:1,receipts:1},
 estimated:{input:20,output:10,receipts:1},claimed:{input:10000,output:5,receipts:2},unknown:{receipts:4}},
 nodes:[{node:'os.home',label:'首页',receipts:8,pending:33,accepted:3,unknown:4,claimed:10005}],
}});
function fixture(load,remote){
 const timers=new Map();
 let timer=0;
 const win={setTimeout(fn,ms){timers.set(++timer,fn);return timer;},clearTimeout(id){timers.delete(id);},
  addEventListener(){},requestAnimationFrame(){return 1;},cancelAnimationFrame(){}};
 function node(){
  return {isConnected:true,dataset:{},children:[],textContent:'',setAttribute(){},addEventListener(){},
   querySelector(){return null;},get childElementCount(){return this.children.length;},
   append(...els){this.children.push(...els);for(const el of els)el.parentElement=this;},
   replaceChildren(...els){this.children=[];for(const el of els)this.append(...(el.fragment?el.children.splice(0):[el]));}};
 }
 const doc={defaultView:win,createElement:node,createElementNS:node,createDocumentFragment:()=>Object.assign(node(),{fragment:true})};
 const container=node(),events=[];
 const api={async hub(req){
  if(req.action==='cultivation'){events.push(req.request);return load();}
  return remote?remote():{ok:true,seat:2,seq:1,issues:[],people:[]};
 }};
 const view=mountGrowth({api,page:{ownerDocument:doc},stage:node(),repaint(){}});
 const text=n=>n.hidden?'':[n.textContent,...n.children.map(text)].join(' ');
 return {view,doc,open:()=>view.mount(container,node()),text:()=>text(container),events,timers};
}
test('growth reads only the local summary on inspection and separates sources, cache and outcomes',async()=>{
 const f=fixture(sample);
 f.view.start();await tick();
 assert.equal(f.events.length,0);
 f.open();await tick();
 assert.deepEqual(f.events,[{op:'snapshot',project:'os',view:'growth'}]);
 const text=f.text();
 for(const item of ['Token 供养','1,050','缓存 900','10,005','用量未知','4 条','首页','已匹配候选 15','20 个候选'])assert.ok(text.includes(item),item);
 assert.doesNotMatch(text,/1,950|11,085/);
 f.view.stop();assert.equal(f.timers.size,0);
});
test('a late reply cannot repaint a closed panel or replace the next snapshot',async()=>{
 let resolve;
 const waiting=new Promise(r=>{resolve=r;});
 let reads=0;
 const f=fixture(()=>++reads===1?waiting:{ok:false});
 f.view.start();f.open();await tick();
 f.view.leave();f.open();await tick();
 resolve(sample());await tick();
 assert.equal(f.events.length,2);
 assert.match(f.text(),/暂时无法读取/);
 assert.doesNotMatch(f.text(),/10,005/);
 f.view.stop();
});
test('an old desktop reply cannot expose the selected supplier or invent zero use',async()=>{
 const f=fixture(()=>({ok:true,data:{selected:{agent:'private-agent'},sources:[],summary:[]}}));
 f.view.start();f.open();await tick();
 assert.match(f.text(),/暂时无法读取/);
 assert.doesNotMatch(f.text(),/private-agent|已验收/);
 f.view.stop();
});

test('old ledgers and removed nodes show gaps without fictitious task counts',async()=>{
 const response=sample();
 response.data.queue.unmappedPending=3;
 response.data.tasks={completed:null,linked:null,blocked:null,interrupted:null};
 const f=fixture(()=>response);
 f.view.start();f.open();await tick();
 assert.match(f.text(),/旧版账本/);
 assert.match(f.text(),/待核对节点的候选 3/);
 assert.doesNotMatch(f.text(),/任务完成 0|匹配候选 0|NaN/);
 f.view.stop();
});

test('program failures stay actionable and old builds cannot repaint their status',async()=>{
 for(const state of ['review','other-build','missing','stale','passed']){
  const result=sample();
  const ok=state==='passed';
  result.data.nodes=[];
  result.data.programs={state,total:1,completed:ok?1:0,items:[{name:'Lino',app:'Link',stage:ok?'已完成':'核对工具回执',passed:ok,ms:75}]};
  const f=fixture(()=>result);f.view.start();f.open();await tick();
  const text=f.text();
  assert.match(text,/程序联测/);
  if(state==='review')assert.match(text,/优先复查 Link · Lino · 核对工具回执/);
  else if(ok){
   assert.match(text,/同版完成 1 \/ 1/);
   assert.match(text,/程序往返记录/);assert.match(text,/Link · Lino/);
  }
  else assert.doesNotMatch(text,/Lino|工具回执|同版完成/);
  f.view.stop();
 }
});

test('growth keeps long node lists readable in one read-only document and preserves gaps',async()=>{
 const result=sample();
 const rows=Array.from({length:55},(_,i)=>({...result.data.nodes[0],node:'node.'+i,label:'节点-'+String(i).padStart(3,'0'),
  pending:i===54?null:i<41?1:0,accepted:i,estimated:i===54?0:null}));
 result.data.nodes=rows;
 const f=fixture(()=>result);f.view.start();f.open();await tick();
 const text=f.text();
 for(const item of ['AIDEBUG.cmd review list','待复核 · 41 个节点','暂无待复核 · 13 个节点','待核对数量 · 1 个节点','— 待复核','54 已验收','估算 0'])assert.ok(text.includes(item),item);
 assert.deepEqual(text.match(/节点-\d{3}/g),rows.map(row=>row.label));
 assert.equal(text.match(/节点供养明细/g)?.length,2);
 assert.doesNotMatch(text,/程序往返记录|NaN/);
 assert.deepEqual(f.events,[{op:'snapshot',project:'os',view:'growth'}]);
 f.view.stop();
});

test('role durations explain observer wait without inferring observers or omitting failed rows',async()=>{
 const result=sample();
 Object.assign(result.data,{nodes:[],queue:{pending:0,held:0},programs:{state:'review',items:[
  {name:'Nova',app:'中枢',stage:'已完成',passed:true,ms:43143},
  {name:'Lino',app:'Link',stage:'核对工具回执',passed:false,ms:-1}
 ]}});
 const f=fixture(()=>result);f.view.start();f.open();await tick();
 const text=f.text();
 assert.match(text,/观察席参与时.*等待回信/);
 assert.match(text,/程序往返记录.*Link · Lino.*中枢 · Nova.*43,143 ms/);
 assert.doesNotMatch(text,/节点供养明细|AIDEBUG.cmd|— ms|-1 ms/);
 f.view.stop();
});

test('missing network keeps aggregate counts and hides unsupported node claims',async()=>{
 const result=sample();
 Object.assign(result.data,{nodes:[],networkAvailable:false,next:{kind:'mapping'}});
 const f=fixture(()=>result);f.view.start();f.open();await tick();
 assert.match(f.text(),/节点图暂不可用/);
 assert.match(f.text(),/涉及节点\s+—/);
 assert.match(f.text(),/待复核\s+33/);
 assert.doesNotMatch(f.text(),/暂无供给记录|review list|优先复核/);
 f.view.stop();
});
for(const state of ['signedOut','disabled']){
 for(const fail of [false,true]){
  test('local supply stays fresh without remote polling: '+state+(fail?' retry':' refresh'),async t=>{
   let now=60000,remote=0,reads=0;
   t.mock.method(Date,'now',()=>now);
   const f=fixture(()=>{
    if(++reads===1&&fail)return {ok:false};
    const value=sample();value.data.sources.metered.input=1000*reads;return value;
   },()=>{remote++;return {ok:false,state};});
   t.after(()=>f.view.stop());
   const fire=async ms=>{
    now+=ms;
    for(const [id,fn] of [...f.timers]){f.timers.delete(id);fn();}
    await tick();
   };
   f.view.start();await tick();assert.equal(f.timers.size,0);
   f.open();await tick();
   assert.match(f.text(),fail?/暂时无法读取/:/1,050/);
   await fire(fail?4999:14999);assert.equal(reads,1);
   await fire(1);assert.equal(reads,2);assert.match(f.text(),/2,050/);
   assert.equal(remote,1);assert.equal(f.timers.size,1);
   f.doc.hidden=true;await fire(15000);assert.equal(reads,2);
   f.doc.hidden=false;f.view.leave();assert.equal(f.timers.size,0);
   f.open();await tick();assert.equal(reads,3);
   f.view.leave();assert.equal(f.timers.size,0);
   await fire(15000);assert.equal(reads,3);assert.equal(remote,1);
  });
 }
}

test('interruption summary identifies affected nodes even with pending reviews',async()=>{
 const value=sample();
 Object.assign(value.data.nodes[0],{interrupted:2,blocked:1});
 const f=fixture(()=>value);f.view.start();f.open();await tick();
 assert.match(f.text(),/首页 · 中断 2 · 受阻 1/);
 assert.match(f.text(),/20 个候选/);
 f.view.stop();
});
