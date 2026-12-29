import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as usageView from '../ui/usage-view.mjs';
import {usageReadouts} from '../ui/status.mjs';
import {usageRows} from '../ui/team.mjs';
const {USAGE_RANGES,usageQuery,usageReport,requestBars,usageTilesModel}=usageView;
import {setupUsageSurface,surfaceCovered} from '../ui/usage-surface.mjs';

test('all six ranges are pinned to the same owner, including empty programs',()=>{
 assert.deepEqual(USAGE_RANGES.map(r=>r.id),['run','today','48h','week','month','all']);
 const program={kind:'program',program:'workspace',id:'executor',session_id:'executor'};
 for(const {id:range} of USAGE_RANGES){
  const query={action:'requests_sessions',range,scope_only:true,exclude_uncached:false};
  assert.equal(usageQuery(program,range),null);
  assert.equal(usageQuery({...program,model_target:'*'},range),null);
  assert.equal(usageReport(program,{range,session:'',summary:{input:80}},range).ledger,null);
  assert.deepEqual(usageQuery({kind:'home',session_id:'task',link:{scope:'shared'}},range),{...query,session:'shared'});
  assert.deepEqual(usageQuery({kind:'group',id:'group'},range),{...query,session:'group'});
  assert.deepEqual(usageQuery({kind:'program',program:'iris',usage_scope:'artist'},range),{...query,session:'artist'});
  const code={...program,model_target:'code-session'};
  assert.deepEqual(usageQuery(code,range),{...query,session:'code-session'});
  const ledger={range,session:'code-session',summary:{input:10}};
  assert.equal(usageReport(code,ledger,range).summary.input,10);
  assert.equal(usageReport(code,{...ledger,session:'home'},range).ledger,null);
  assert.equal(usageReport(code,{...ledger,range:'stale'},range).ledger,null);
 }
});

test('usage yields native surfaces without navigation and restores the original focus and reader location',()=>{
 const doc=new EventTarget(),events=[];
 let modal=false,shown=false,focus=0;
 const editor={isConnected:true,focus(options){assert.equal(options.preventScroll,true);focus++;}};
 const parent={insertBefore(node,ref){assert.equal(ref,next);node.parentNode=this;}};
 const next={parentNode:parent};
 doc.body={dataset:{view:'code-module-view'},append(node){node.parentNode=this;}};
 doc.activeElement=editor;
 doc.defaultView={CustomEvent};
 doc.querySelector=()=>modal;
 doc.addEventListener('workspace-modal-change',e=>events.push(e.detail.open));
 const trigger={contains:t=>t===trigger,setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];}};
 const viewer={...trigger,id:'reader',ownerDocument:doc,parentNode:parent,nextSibling:next,dataset:{},hidden:true,
  contains:t=>t===viewer,showPopover(){shown=true;},hidePopover(){shown=false;}};
 const usage=setupUsageSurface(viewer,trigger,restore=>usage.hide(restore));
 const down=target=>doc.dispatchEvent(Object.defineProperty(new Event('pointerdown'),'target',{value:target}));
 const escape=()=>doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
 down(trigger);
 doc.activeElement=trigger;
 usage.show();
 assert.equal(trigger['aria-expanded'],'true');
 assert.equal(viewer.parentNode,doc.body);
 assert.equal(shown,true);
 assert.equal(surfaceCovered(doc),true);
 down(viewer);down(trigger);
 assert.equal(shown,true);
 usage.hide();
 assert.equal(focus,1);
 assert.equal(trigger['aria-expanded'],'false');
 assert.equal(viewer.parentNode,parent);
 assert.equal(viewer.hidden,true);
 assert.equal(viewer.popover,undefined);
 assert.equal(shown,false);
 assert.equal(surfaceCovered(doc),false);
 doc.activeElement=editor;
 usage.show();modal=true;escape();
 assert.equal(shown,true);
 modal=false;escape();
 assert.equal(focus,2);
 usage.show();down(editor);
 assert.equal(shown,false);
 usage.show();doc.dispatchEvent(new Event('workspace-view-before-change'));
 assert.equal(shown,false);
 assert.equal(focus,2);
 assert.deepEqual(doc.body.dataset,{view:'code-module-view'});
 assert.deepEqual(events,[true,false,true,false,true,false,true,false]);
 usage.dispose();
});

test('the 48-hour bars keep same-hour requests on separate dates and distinguish unknown cache',()=>{
 const a={at:new Date(2026,11,20,9,15).toISOString(),input:120,output:2,cached:0,reported:true,requests:7};
 const b={...a,at:new Date(2026,11,21,9,15).toISOString(),cached:30,requests:1};
 const {bars}=requestBars([a,b,{...b,cached:null}],'48h');
 assert.equal(bars.length,2);
 assert.notEqual(bars[0].label,bars[1].label);
 assert.equal(bars[0].requests,7);
 assert.equal(bars[0].miss,120);
 assert.equal(bars[1].cached,30);
 assert.equal(bars[1].unknown,120);
 assert.equal(bars[1].miss,90);
});

test('usageTilesModel never displays all-unknown consumption as 0M and separates reported/estimated/unknown',()=>{
 assert.equal(typeof usageTilesModel,'function','usage-view.mjs must export usageTilesModel');
 const allUnknown=usageTilesModel({
  samples:4,reported:0,estimated:0,unknown:4,input:0,output:0,reasoning:null,cacheRate:null,cacheReported:0,cacheSamples:4,cached:0,
 },{});
 assert.equal(allUnknown[0].value,'未报告','all-unknown input tile must not render 0M');
 assert.equal(allUnknown[1].value,'未报告','all-unknown output tile must not render 0M');
 assert.match(allUnknown[0].sub,/未知 4/);

 const mixed=usageTilesModel({
  samples:6,reported:2,estimated:1,unknown:3,input:50000,output:5000,reasoning:null,cacheRate:50,cacheReported:2,cacheSamples:6,cached:25000,
 },{});
 assert.equal(mixed[0].value,'0.05M');
 assert.match(mixed[0].sub,/实报 2/);
 assert.match(mixed[0].sub,/估算 1/);
 assert.match(mixed[0].sub,/未知 3/);

 const clean=usageTilesModel({
  samples:2,reported:2,estimated:0,unknown:0,input:10000,output:1000,reasoning:null,cacheRate:null,cacheReported:0,cacheSamples:2,cached:0,
 },{});
 assert.equal(clean[0].sub,'2 次请求');
});

test('usage-view end-to-end propagates reported/estimated/unknown/retry/recovered and partial_output/stale/cross-session counterexamples',()=>{
 const ledgerA={
  range:'48h',session:'sess-A',
  summary:{
   samples:6,reported:3,estimated:1,unknown:2,input:3450,output:390,
   cached:1425,cacheReported:3,cacheSamples:6,cacheInput:2850,cacheRate:50,cacheComplete:false,
   reasoning:null,reasoningComplete:false,complete:false,
   outcomes:{succeeded:3,retried:1,failed:1,cancelled:0,stream_error:1,unknown:0},
   partialOutputs:1,
   recovery:{recovered:true,trailingSucceeded:3,priorHardFaults:2,recoveredRetries:1},
   latestAt:'2026-12-26T11:59:58Z',
  },
  recent:[
   {at:'2026-12-26T11:59:53Z',role:'matrix',model:'gpt-5',kind:'model:retry:http_503',outcome:'retried',http_status:503,usage_status:'unknown',reported:false,estimated:false,input:0,output:0,cached:null,duration_ms:210},
   {at:'2026-12-26T11:59:55Z',role:'matrix',model:'gpt-5',kind:'model',outcome:'stream_error',partial_output:true,usage_status:'estimated',reported:false,estimated:true,input:600,output:45,cached:null,duration_ms:820},
   {at:'2026-12-26T11:59:58Z',role:'matrix',model:'gpt-5',kind:'model',outcome:'succeeded',attempt:2,usage_status:'reported',reported:true,estimated:false,input:1000,output:120,cached:500,duration_ms:910},
  ],
 };
 // 1) Correct session gets full sensing summary including outcomes, partialOutputs & recovery
 const repA=usageReport({kind:'conversation',id:'sess-A'},ledgerA,'48h');
 assert.equal(repA.summary.recovery?.recovered,true);
 assert.equal(repA.summary.partialOutputs,1);
 assert.equal(repA.summary.outcomes?.retried,1);
 const tilesA=usageTilesModel(repA.summary,{});
 assert.match(tilesA[0].sub,/实报 3/);
 assert.match(tilesA[0].sub,/估算 1/);
 assert.match(tilesA[0].sub,/未知 2/);
 assert.match(tilesA[0].sub,/重传 1/);
 assert.match(tilesA[0].sub,/部分输出 1/);
 assert.match(tilesA[0].sub,/失败后已恢复/);

 // 2) Cross-session counterexample: Session B MUST reject Session A ledger cleanly
 const repB=usageReport({kind:'conversation',id:'sess-B'},ledgerA,'48h');
 assert.equal(repB.ledger,null,'cross-session ledger must be rejected');
 assert.equal(repB.summary.samples,0);
 assert.equal(repB.summary.recovery,undefined);

 // 3) Stale counterexample surfaces 采样已过期 honestly and suppresses 失败后已恢复
 const staleTiles=usageTilesModel({...repA.summary,stale:true},{});
 assert.match(staleTiles[0].sub,/已过期/);
 assert.doesNotMatch(staleTiles[0].sub,/失败后已恢复/,'expired summary must never claim recovered');

 // 4) usageDetailRow preserves unknown-usage retries (never 0M) and marks partial_output stream_error explicitly
 assert.equal(typeof usageView.usageDetailRow,'function');
 const retryRow=usageView.usageDetailRow(ledgerA.recent[0],()=>'11:59:53');
 assert.equal(retryRow.input,'未报告','unknown retry detail row must never show 0M');
 assert.equal(retryRow.output,'未报告');
 assert.match(retryRow.status,/未知/);
 assert.match(retryRow.status,/重传/);

 const partialRow=usageView.usageDetailRow(ledgerA.recent[1],()=>'11:59:55');
 assert.match(partialRow.status,/估算/);
 assert.match(partialRow.status,/部分输出/);
 assert.equal(partialRow.cached,'未报告');

 const okRow=usageView.usageDetailRow(ledgerA.recent[2],()=>'11:59:58');
 assert.match(okRow.status,/实报/);
 assert.match(okRow.status,/成功/);
});

test('team.mjs usageRows never fabricates 0M for all-unknown role or greeting_usage, and status.mjs usageReadouts surfaces breakdown, outcomes, recovery and stale guard',()=>{
 // 1) team.mjs usageRows: all-unknown role and greeting_usage must show 未报告, never 0M!
 const rows=usageRows({
  roles:[
   {role:'matrix',state:'idle',model_id:'gpt-5',usage:{samples:2,reported:0,estimated:0,unknown:2,input_tokens:0,output_tokens:0}},
   {role:'project',state:'completed',model_id:'gpt-5',usage:{samples:1,reported:1,estimated:0,unknown:0,input_tokens:50000,output_tokens:2000,cached_tokens:25000,cached_known:true,cache_reported:1,cache_input_tokens:50000}},
  ],
  greeting_usage:{samples:1,reported:0,estimated:0,unknown:1,input_tokens:0,output_tokens:0},
 });
 const eyra=rows.find(r=>r.key==='matrix');
 const startup=rows.find(r=>r.key==='startup');
 const vaya=rows.find(r=>r.key==='project');
 assert.equal(eyra.input,'未报告','all-unknown matrix role must not render 0M');
 assert.equal(eyra.output,'未报告');
 assert.equal(startup.input,'未报告','all-unknown greeting_usage must not render 0M');
 assert.equal(startup.output,'未报告');
 assert.equal(vaya.input,'0.05M');

 // 2) status.mjs usageReadouts: mixed reported/estimated/unknown + retries/partial/recovery -> hover rows surface 口径 & 状态
 const mixed=usageReadouts({
  samples:6,reported:3,estimated:1,unknown:2,input:3450,output:390,cacheRate:50,
  outcomes:{succeeded:3,retried:1,failed:1,cancelled:0,stream_error:1,unknown:0},
  partialOutputs:1,
  recovery:{recovered:true,trailingSucceeded:3,priorHardFaults:2,recoveredRetries:1},
 },{});
 const basisRow=mixed.rows.find(r=>r.label==='用量口径');
 const stateRow=mixed.rows.find(r=>r.label==='请求状态');
 assert.ok(basisRow,'mixed reported/estimated/unknown must include 用量口径 row');
 assert.match(basisRow.value,/实报 3/);
 assert.match(basisRow.value,/估算 1/);
 assert.match(basisRow.value,/未知 2/);
 assert.ok(stateRow,'fault/retry/recovery must include 请求状态 row');
 assert.match(stateRow.value,/重传 1/);
 assert.match(stateRow.value,/部分输出 1/);
 assert.match(stateRow.value,/失败后已恢复/);

 // 3) Stale counterexample suppresses 失败后已恢复
 const stale=usageReadouts({
  samples:6,reported:3,estimated:1,unknown:2,input:3450,output:390,cacheRate:50,
  outcomes:{succeeded:3,retried:1,failed:1,cancelled:0,stream_error:1,unknown:0},
  partialOutputs:1,
  recovery:{recovered:true},
  stale:true,
 },{});
 const staleState=stale.rows.find(r=>r.label==='请求状态');
 assert.ok(staleState);
 assert.match(staleState.value,/采样已过期/);
 assert.doesNotMatch(staleState.value,/失败后已恢复/);

 // 4) Clean reported-only usage keeps lean 5 rows
 const clean=usageReadouts({samples:2,reported:2,estimated:0,unknown:0,input:10000,output:1000,cacheRate:50},{});
 assert.equal(clean.rows.length,5);
});

test('image usage is visible on every agent, with no invented cache miss or double-counted input',async()=>{
 const {usageSummary}=await import('../ui/status.mjs');
 const {usageReport,usageTilesModel,usageDetailRow}=await import('../ui/usage-view.mjs');
 const summary=usageSummary([{usage:{samples:3,reported:2,unknown:1,input_tokens:139,output_tokens:523,
  image_samples:2,image_input_tokens:39,image_output_tokens:515,image_reported:1,image_unknown:1,
  cached_tokens:60,cache_input_tokens:100,cache_reported:1}}]);
 const context={tokens:100,target:200,last_input:true};
 const readouts=usageReadouts(summary,context);
 assert.equal(readouts.items.find(r=>r.key==='image').value,'2 次');
 assert.equal(readouts.items.find(r=>r.key==='context').value,'50.00%');
 assert.equal(readouts.items.find(r=>r.key==='cache').value,'60%');
 const shown={kind:'program',usage_scope:'project',usageSummary:summary,context};
 for(const ledger of [null,{range:'run',session:'project',summary}]){
  const report=usageReport(shown,ledger),tiles=usageTilesModel(report.summary,context);
  assert.equal(report.summary.input,139);
  assert.match(tiles.find(v=>v.label==='生图请求').sub,/输入 39 · 输出 515 · 未报告 1/);
 }
 const detail=usageDetailRow({kind:'image_gen',model:'sketch',cached:0,input:39,output:515,reported:true});
 assert.deepEqual([detail.model,detail.cached,detail.output],['生图 · sketch','不适用','515']);
 assert.equal(usageDetailRow({kind:'image_gen'}).input,'未报告');
});
