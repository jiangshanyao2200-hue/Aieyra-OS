'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

test('reported, unknown and direct service requests keep separate totals',async t=>{
 const {summarize}=require('../host/request-records.cjs');
 const summary=summarize([{reported:true,input:120,output:10,cached:30},{kind:'deepseek_search',serviceRequests:1},{}]);
 assert.equal(summary.requests,3);
 assert.equal(summary.samples,2);
 assert.equal(summary.unknown,1);
 assert.equal(summary.cached,30);
 assert.equal(summary.input,120);
 assert.equal(summary.directSearch,1);
});

test('48h uses exact elapsed hours and groups the whole selected ledger before the detail cap',async t=>{
 const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
 const {forWorkspace}=require('../host/request-records.cjs');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'os-usage-'));
 t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const dir=require('../../../Contracts/storage/paths.cjs').root(temp,'conversations');
 await fs.mkdir(dir,{recursive:true});
 const now=Date.parse('2026-12-01T00:15:00+08:00'),hour=3600000;
 t.mock.method(Date,'now',()=>now);
 const row=(time,id='own',cached=2)=>JSON.stringify({session:id,usage:{at:new Date(time).toISOString(),input_tokens:4,output_tokens:1,cached_tokens:cached,usage_reported:true}});
 const data=[row(now-48*hour-1),row(now-48*hour),row(now-47*hour,'other'),row(now,'own',null),row(now+1),...Array(1201).fill(row(now-hour))];
 await fs.writeFile(path.join(dir,'usage.jsonl'),data.join('\n'));
 const report=forWorkspace(temp,{session:'own',range:'48h',scope_only:true});
 assert.equal(report.range,'48h');
 assert.equal(report.since,now-48*hour);
 assert.equal(report.recent.length,1200);
 assert.equal(report.summary.samples,1203);
 assert.equal(report.hourly.reduce((n,r)=>n+r.requests,0),1203);
 assert.equal(report.hourly.at(-1).cached,null);
 assert.equal(report.summary.cached,2404);
});

test('request-records separates reported, estimated, unknown usage and outcomes without fabricating zero or success',async t=>{
 const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
 const {readLedger,summarize}=require('../host/request-records.cjs');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'os-usage-sem-'));
 t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const at='2026-12-26T09:00:00Z';
 const lines=[
  // 1) Reported success
  JSON.stringify({session:'s1',usage:{at,kind:'model',outcome:'succeeded',attempt:2,usage_reported:true,usage_status:'reported',input_tokens:500,output_tokens:80,cached_tokens:200,duration_ms:900,timing:{first_byte_ms:120,first_event_ms:180,text_ms:210}}}),
  // 2) Estimated partial stream drop
  JSON.stringify({session:'s1',usage:{at,kind:'model',outcome:'stream_error',error_category:'unexpected_eof',attempt:1,partial_output:true,usage_reported:false,usage_estimated:true,usage_status:'estimated',input_tokens:400,output_tokens:30,duration_ms:1200}}),
  // 3) Zero-output 503 retry with unknown usage
  JSON.stringify({session:'s1',usage:{at,kind:'model:retry:http_503',outcome:'retried',error_category:'http_503',http_status:503,attempt:1,usage_reported:false,usage_estimated:false,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:250}}),
  // 4) Cancelled before output
  JSON.stringify({session:'s1',usage:{at,kind:'model',outcome:'cancelled',error_category:'canceled',attempt:1,usage_reported:false,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:140}}),
  // 5) Malformed row claiming usage_reported:true while token counts are missing -> must stay unknown, never 0 reported
  JSON.stringify({session:'s1',usage:{at,kind:'model',outcome:'failed',error_category:'server_error',http_status:502,usage_reported:true,duration_ms:300}}),
  // 6) Legacy row without outcome field -> must stay unknown, never fabricated as succeeded
  JSON.stringify({session:'s1',usage:{at,kind:'model',usage_reported:true,input_tokens:100,output_tokens:20,duration_ms:400}}),
 ];
 await fs.writeFile(path.join(temp,'usage.jsonl'),lines.join('\n')+'\n');
 const rows=readLedger(temp,'s1');
 assert.equal(rows.length,6);
 assert.equal(rows[0].outcome,'succeeded');
 assert.equal(rows[0].attempt,2);
 assert.equal(rows[0].usage_status,'reported');
 assert.equal(rows[1].outcome,'stream_error');
 assert.equal(rows[1].error_category,'unexpected_eof');
 assert.equal(rows[1].partial_output,true);
 assert.equal(rows[1].usage_status,'estimated');
 assert.equal(rows[2].outcome,'retried');
 assert.equal(rows[2].http_status,503);
 assert.equal(rows[2].usage_status,'unknown');
 assert.equal(rows[3].outcome,'cancelled');
 assert.equal(rows[3].usage_status,'unknown');
 assert.equal(rows[4].outcome,'failed');
 assert.equal(rows[4].incompleteUsage,true);
 assert.equal(rows[4].usage_status,'unknown','missing token counts must stay unknown even if usage_reported=true');
 assert.equal(rows[5].outcome,'unknown','legacy row missing outcome must not be fabricated as succeeded');

 const s=summarize(rows);
 assert.equal(s.reported,2);
 assert.equal(s.estimated,1);
 assert.equal(s.unknown,3);
 assert.equal(s.reportedInput,600);
 assert.equal(s.reportedOutput,100);
 assert.equal(s.estimatedInput,400);
 assert.equal(s.estimatedOutput,30);
 assert.deepEqual(s.outcomes,{succeeded:1,retried:1,failed:1,cancelled:1,stream_error:1,unknown:1});
});

test('ledgerCache reuses parsed usage.jsonl across local() and scoped() calls instead of re-reading disk',async t=>{
 const fs=require('node:fs'),fsp=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
 const {local,scoped}=require('../host/request-records.cjs');
 const temp=await fsp.mkdtemp(path.join(os.tmpdir(),'os-usage-cache-'));
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const dir=require('../../../Contracts/storage/paths.cjs').root(temp,'conversations');
 await fsp.mkdir(dir,{recursive:true});
 const file=path.join(dir,'usage.jsonl');
 await fsp.writeFile(file,JSON.stringify({usage:{at:'2026-12-26T09:00:00Z',kind:'model',usage_reported:true,input_tokens:10,output_tokens:5}})+'\n');

 let reads=0;
 const origRead=fs.readFileSync,origOpen=fs.openSync;
 t.mock.method(fs,'readFileSync',(target,...args)=>{
  if(target===file)reads++;
  return origRead.call(fs,target,...args);
 });
 t.mock.method(fs,'openSync',(target,...args)=>{
  if(target===file)reads++;
  return origOpen.call(fs,target,...args);
 });
 const a=local(temp);
 const b=scoped(temp,{range:'all'});
 const c=local(temp);
 assert.equal(a.total,1);
 assert.equal(b.summary.requests,1);
 assert.equal(c.total,1);
 assert.equal(a.rows[0].session,'unattributed');
 assert.equal(b.recent[0].session,'unattributed');
 assert.equal(reads,1,'alternating local() and scoped() must hit ledgerCache instead of re-reading usage.jsonl');
});

test('request-records UI never renders unknown usage as 0M and separates reported/estimated/unknown and outcomes',async()=>{
 const path=require('node:path'),{pathToFileURL}=require('node:url');
 const ui=await import(pathToFileURL(path.resolve(__dirname,'../ui/request-records.mjs')).href);

 // 1) Zero-output 401 failure with unknown usage must NEVER render '0M'
 const failed=ui.requestRow({
  at:'2026-12-26T10:00:00Z',model:'gpt-test',role:'matrix',host:'api.example.com',
  outcome:'failed',error_category:'auth_error',http_status:401,usage_status:'unknown',
  reported:false,estimated:false,input:0,output:0,cached:null,duration_ms:150,
 },'local');
 assert.equal(failed.input,'未报告','unknown-usage 401 failure must not render 0M input');
 assert.equal(failed.output,'未报告','unknown-usage 401 failure must not render 0M output');
 assert.equal(failed.cache,'未报告');
 assert.equal(failed.usageStatus,'unknown');
 assert.equal(failed.outcome,'failed');
 assert.equal(failed.outcomeLabel,'失败');
 assert.equal(failed.httpStatus,401);
 assert.match(failed.title,/失败/);
 assert.match(failed.title,/401/);
 assert.match(failed.title,/未知/);

 // 2) Cancelled pre-output & zero-output 503 retry must also stay 未报告
 const cancelled=ui.requestRow({
  at:'2026-12-26T10:01:00Z',model:'gpt-test',role:'matrix',host:'api.example.com',
  outcome:'cancelled',error_category:'canceled',usage_status:'unknown',
  reported:false,estimated:false,input:0,output:0,cached:null,duration_ms:90,
 },'local');
 assert.equal(cancelled.input,'未报告');
 assert.equal(cancelled.output,'未报告');
 assert.equal(cancelled.outcomeLabel,'已取消');

 const retried=ui.requestRow({
  at:'2026-12-26T10:02:00Z',model:'gpt-test',role:'matrix',host:'api.example.com',
  outcome:'retried',error_category:'http_503',http_status:503,usage_status:'unknown',
  reported:false,estimated:false,input:0,output:0,cached:null,duration_ms:210,
 },'local');
 assert.equal(retried.input,'未报告');
 assert.equal(retried.output,'未报告');
 assert.equal(retried.outcomeLabel,'重传');

 // 3) Estimated mid-stream EOF drop keeps estimated tokens, stream_error outcome and TTFT
 const dropped=ui.requestRow({
  at:'2026-12-26T10:03:00Z',model:'gpt-test',role:'matrix',host:'api.example.com',
  outcome:'stream_error',error_category:'unexpected_eof',usage_status:'estimated',
  reported:false,estimated:true,input:400,output:30,cached:null,duration_ms:1200,
  timing:{first_byte_ms:180,first_event_ms:240},
 },'local');
 assert.notEqual(dropped.input,'未报告');
 assert.equal(dropped.estimated,true);
 assert.equal(dropped.usageStatus,'estimated');
 assert.equal(dropped.outcomeLabel,'断流');
 assert.equal(dropped.ttftMs,240);
 assert.match(dropped.title,/估算/);
 assert.match(dropped.title,/断流/);

 // 4) Reported success keeps real tokens & cache rate
 const ok=ui.requestRow({
  at:'2026-12-26T10:04:00Z',model:'gpt-test',role:'matrix',host:'api.example.com',
  outcome:'succeeded',usage_status:'reported',reported:true,estimated:false,
  input:50000,output:2000,cached:25000,duration_ms:800,
  timing:{first_byte_ms:110,first_event_ms:150,text_ms:190},
 },'local');
 assert.equal(ok.input,'0.05M');
 assert.equal(ok.output,'0.01M');
 assert.equal(ok.cache,'0.03M · 50%');
 assert.equal(ok.usageStatus,'reported');
 assert.equal(ok.outcome,'succeeded');
 assert.equal(ok.estimated,false);

 // 5) Summary head helper separates all-unknown (never 0M) vs mixed reported/estimated/unknown
 assert.equal(typeof ui.localSummaryHead,'function','request-records.mjs must export localSummaryHead');
 const unknownHead=ui.localSummaryHead({
  requests:3,reported:0,estimated:0,unknown:3,input:0,output:0,cacheRate:null,
  outcomes:{succeeded:0,retried:1,failed:1,cancelled:1,stream_error:0,unknown:0},
 },{days:3});
 assert.equal(unknownHead[1][1],'未报告','all-unknown summary must not show 0M input');
 assert.equal(unknownHead[2][1],'未报告','all-unknown summary must not show 0M output');
 assert.match(String(unknownHead[0][2]||''),/失败 1/);
 assert.match(String(unknownHead[0][2]||''),/取消 1/);
 assert.match(String(unknownHead[0][2]||''),/重传 1/);

 const mixedHead=ui.localSummaryHead({
  requests:6,reported:2,estimated:1,unknown:3,input:1000,output:130,
  reportedInput:600,reportedOutput:100,estimatedInput:400,estimatedOutput:30,
  cacheRate:50,cacheReported:2,cacheSamples:6,
  outcomes:{succeeded:1,retried:1,failed:1,cancelled:1,stream_error:1,unknown:1},
 },{days:3});
 assert.match(String(mixedHead[1][2]||''),/实报 2/);
 assert.match(String(mixedHead[1][2]||''),/估算 1/);
 assert.match(String(mixedHead[1][2]||''),/未知 3/);
});

test('request-records tracks recovery, partialOutputs and strict cross-session isolation from disk ledger to UI',async t=>{
 const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
 const {forWorkspace}=require('../host/request-records.cjs');
 const ui=await import(pathToFileURL(path.resolve(__dirname,'../ui/request-records.mjs')).href);
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'os-usage-iso-'));
 t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const dir=require('../../../Contracts/storage/paths.cjs').root(temp,'conversations');
 await fs.mkdir(dir,{recursive:true});
 const now=Date.parse('2026-12-26T12:00:00Z');
 const iso=ms=>new Date(now-ms).toISOString();
 t.mock.method(Date,'now',()=>now);

 const lines=[
  // Session A: retry + failed + partial_output estimated stream_error + 3 trailing reported successes -> recovered!
  JSON.stringify({session:'sess-A',usage:{at:iso(7000),kind:'model:retry:http_503',outcome:'retried',error_category:'http_503',http_status:503,attempt:1,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:210}}),
  JSON.stringify({session:'sess-A',usage:{at:iso(6000),kind:'model',outcome:'failed',error_category:'http_502',http_status:502,attempt:1,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:240}}),
  JSON.stringify({session:'sess-A',usage:{at:iso(5000),kind:'model',outcome:'stream_error',error_category:'unexpected_eof',attempt:1,partial_output:true,usage_estimated:true,usage_status:'estimated',input_tokens:600,output_tokens:45,duration_ms:820,timing:{first_byte_ms:160}}}),
  JSON.stringify({session:'sess-A',usage:{at:iso(4000),kind:'model',outcome:'succeeded',attempt:2,usage_reported:true,usage_status:'reported',input_tokens:1000,output_tokens:120,cached_tokens:500,duration_ms:910,timing:{first_byte_ms:140,first_event_ms:180}}}),
  JSON.stringify({session:'sess-A',usage:{at:iso(3000),kind:'model',outcome:'succeeded',attempt:1,usage_reported:true,usage_status:'reported',input_tokens:900,output_tokens:110,cached_tokens:450,duration_ms:860,timing:{first_byte_ms:130,first_event_ms:170}}}),
  JSON.stringify({session:'sess-A',usage:{at:iso(2000),kind:'model',outcome:'succeeded',attempt:1,usage_reported:true,usage_status:'reported',input_tokens:950,output_tokens:115,cached_tokens:475,duration_ms:880,timing:{first_byte_ms:135,first_event_ms:175}}}),
  // Session B (cross-session counterexample): 3 unrecovered 401 failures + partial_output! Must NEVER bleed into Session A!
  JSON.stringify({session:'sess-B',usage:{at:iso(1500),kind:'model',outcome:'failed',error_category:'auth_error',http_status:401,attempt:1,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:120}}),
  JSON.stringify({session:'sess-B',usage:{at:iso(1200),kind:'model',outcome:'stream_error',error_category:'connection_reset',attempt:1,partial_output:true,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:150}}),
  JSON.stringify({session:'sess-B',usage:{at:iso(1000),kind:'model',outcome:'failed',error_category:'auth_error',http_status:401,attempt:1,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:110}}),
 ];
 await fs.writeFile(path.join(dir,'usage.jsonl'),lines.join('\n')+'\n');

 const repA=forWorkspace(temp,{session:'sess-A',range:'48h',scope_only:true});
 assert.equal(repA.summary.samples,6,'Session A must exclude all 3 Session B rows');
 assert.equal(repA.summary.reported,3);
 assert.equal(repA.summary.estimated,1);
 assert.equal(repA.summary.unknown,2);
 assert.equal(repA.summary.partialOutputs,1,'Session A must count only its own 1 partial_output');
 assert.equal(repA.summary.recovery?.recovered,true,'Session A must detect recovery after 3 trailing successes');
 assert.equal(repA.summary.recovery?.recoveredRetries,1);

 const repB=forWorkspace(temp,{session:'sess-B',range:'48h',scope_only:true});
 assert.equal(repB.summary.samples,3);
 assert.equal(repB.summary.recovery?.recovered,false,'Session B ongoing failures must stay unrecovered');
 assert.equal(repB.summary.partialOutputs,1);

 // UI requestRow & localSummaryHead surface partial_output and recovered-after-failure cleanly
 const partialRow=ui.requestRow(repA.recent[2],'local');
 assert.equal(partialRow.partialOutput,true);
 assert.match(partialRow.title,/部分输出/);
 assert.match(partialRow.statusLabel,/估算.*部分输出|部分输出/);

 const headA=ui.localSummaryHead(repA.summary,{days:2});
 assert.match(String(headA[0][2]||''),/失败后已恢复/);
 assert.match(String(headA[0][2]||''),/部分输出 1/);
 assert.match(String(headA[1][2]||''),/实报 3/);
 assert.match(String(headA[1][2]||''),/估算 1/);
 assert.match(String(headA[1][2]||''),/未知 2/);
});

test('request-records treats half-missing/negative tokens as unknown, keeps 48h hourly clean of unknown/invalid rows, sorts mixed timezones chronologically and guards negative since',async t=>{
 const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
 const {readLedger,summarize,local,forWorkspace}=require('../host/request-records.cjs');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'os-usage-guard-'));
 t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const dir=require('../../../Contracts/storage/paths.cjs').root(temp,'conversations');
 await fs.mkdir(dir,{recursive:true});
 const now=Date.parse('2026-12-26T22:00:00Z');
 t.mock.method(Date,'now',()=>now);

 const lines=[
  // Earlier instant (17:00Z) encoded as +08:00 next calendar day, with negative output_tokens & negative duration_ms -> must stay unknown & sort first!
  JSON.stringify({session:'s1',usage:{at:'2026-12-27T01:00:00+08:00',kind:'model',outcome:'succeeded',usage_reported:true,input_tokens:200,output_tokens:-50,duration_ms:-20}}),
  // Valid reported row at 20:00Z
  JSON.stringify({session:'s1',usage:{at:'2026-12-26T20:00:00Z',kind:'model',outcome:'succeeded',usage_reported:true,input_tokens:100,output_tokens:20,cached_tokens:40,duration_ms:150}}),
  // Half-missing output_tokens with usage_reported:true -> must stay unknown (never reported 0)
  JSON.stringify({session:'s1',usage:{at:'2026-12-26T20:30:00Z',kind:'model',outcome:'succeeded',usage_reported:true,input_tokens:300,duration_ms:100}}),
  // Failed unknown row carrying bogus input_tokens -> must NOT enter 48h hourly chart
  JSON.stringify({session:'s1',usage:{at:'2026-12-26T21:00:00Z',kind:'model',outcome:'failed',usage_status:'unknown',input_tokens:999,output_tokens:0,duration_ms:50}}),
  // Invalid date row -> must never create NaN bucket in 48h hourly
  JSON.stringify({session:'s1',usage:{at:'not-a-date',kind:'model',outcome:'succeeded',usage_reported:true,input_tokens:50,output_tokens:10,duration_ms:10}}),
 ];
 await fs.writeFile(path.join(dir,'usage.jsonl'),lines.join('\n')+'\n');

 const rows=readLedger(dir,'s1');
 assert.equal(rows[0].usage_status,'unknown','negative output_tokens must force usage_status=unknown');
 assert.equal(rows[0].reported,false);
 assert.equal(rows[0].output,0,'negative output_tokens must clamp to 0');
 assert.equal(rows[0].duration_ms,0,'negative duration_ms must clamp to 0');
 assert.equal(rows[2].usage_status,'unknown','half-missing output_tokens must stay unknown');

 const sum=summarize(rows.slice(0,4));
 assert.equal(sum.reported,1);
 assert.equal(sum.unknown,3);
 assert.equal(sum.input,100);
 assert.equal(sum.output,20);
 assert.equal(sum.complete,false);

 // 48h report: chronological order puts 17:00Z (+08:00) BEFORE 20:00Z, and hourly only includes the 1 valid reported row (100 input).
 const rep=forWorkspace(temp,{session:'s1',range:'48h',scope_only:true});
 assert.equal(rep.recent[0].at,'2026-12-27T01:00:00+08:00','+08:00 01:00 (17:00Z) must sort before 20:00Z');
 assert.equal(rep.recent.at(-1).at,'2026-12-26T21:00:00Z');
 assert.equal(rep.hourly.length,1);
 assert.equal(rep.hourly[0].input,100,'unknown & malformed rows must never pollute 48h hourly chart');

 // local() descending sort puts 21:00Z first and +08:00 (17:00Z) after 20:00Z.
 const page=local(temp,{});
 const validAts=page.rows.map(r=>r.at).filter(a=>a!=='not-a-date');
 assert.deepEqual(validAts,['2026-12-26T21:00:00Z','2026-12-26T20:30:00Z','2026-12-26T20:00:00Z','2026-12-27T01:00:00+08:00']);

 // Negative params.since must fall back to current.started_at instead of widening run scope to epoch 0.
 const runRep=forWorkspace(temp,{session:'s1',range:'run',since:-1},[],{started_at:Date.parse('2026-12-26T20:15:00Z')});
 assert.equal(runRep.since,Date.parse('2026-12-26T20:15:00Z'));
 assert.equal(runRep.recent.length,2);
});

test('Iris receives only project rows, deduplicates image receipts across rotation and keeps the last chat context',async t=>{
 const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
 const {irisUsage,forWorkspace}=require('../host/request-records.cjs');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'os-iris-usage-'));
 t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const dir=require('../../../Contracts/storage/paths.cjs').root(temp,'conversations');
 await fs.mkdir(dir,{recursive:true});
 const start=Date.parse('2026-10-01T01:00:00Z');
 const row=(session,offset,fields)=>JSON.stringify({session,role:'Iris',usage:{at:new Date(start+offset).toISOString(),
  input_tokens:0,output_tokens:0,kind:'image_gen',source_id:'order-01',...fields}});
 const paid={model:'image-a',usage_reported:true,input_tokens:39,output_tokens:515,cached_tokens:39};
 await fs.writeFile(path.join(dir,'usage.old.jsonl'),[row('a',-1000,{...paid,source_id:'old'}),row('a',20,{}),row('b',20,paid)].join('\n'));
 await fs.writeFile(path.join(dir,'usage.jsonl'),[
  row('a',30,{kind:'iris_chat',model:'chat-a',input_tokens:100,output_tokens:8,usage_reported:true,cached_tokens:60,context_window:400,context_target:200}),
  row('a',40,paid),row('a',50,paid),row('a',70,{source_id:'order-02'}),row('b',80,{kind:'iris_chat',usage_reported:true,input_tokens:499})
 ].join('\n'));
 const {summary,context}=irisUsage(temp,'a',start);
 assert.deepEqual(summary.image,{samples:2,reported:1,estimated:0,unknown:1,input:39,output:515});
 assert.deepEqual([summary.samples,summary.input,summary.output,summary.cacheInput,summary.cacheRate],[3,139,523,100,60]);
 assert.deepEqual([context.tokens,context.target,context.model_window],[100,200,400]);
 const shown=forWorkspace(temp,{range:'run',session:'a',since:start,scope_only:true});
 assert.deepEqual(shown.summary,summary);
 assert.equal(shown.recent[0].at,new Date(start+20).toISOString());
 assert.equal(shown.recent[0].model,'image-a');
 assert.ok(!JSON.stringify(shown).includes('order-01'));
 assert.equal(irisUsage(temp,'b',start).summary.image.samples,1);
 assert.deepEqual(irisUsage(temp,'a',start+60).summary.image.samples,1);
 assert.equal(irisUsage(temp,'a',start+60).context,null);
 assert.throws(()=>irisUsage(temp,'*',start));
});
