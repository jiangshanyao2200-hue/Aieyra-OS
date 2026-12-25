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
