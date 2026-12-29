import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import ledger from '../../核心/OS/Client/Desktop/host/request-records.cjs';
import {requestBars,usageReport} from '../../核心/OS/Client/Desktop/ui/usage-view.mjs';
import {usageSummary} from '../../核心/OS/Client/Desktop/ui/status.mjs';

test('Cold starts, unreported cache and independent web requests have distinct denominators',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ds-receipt-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const data=[
  {input_tokens:6901,cached_tokens:0,output_tokens:285},
  {input_tokens:59240,cached_tokens:57472,output_tokens:0,server_tool_use:{tool_fetch:1,tool_search:2},safety_tokens:3,adapter:{base:'base.responses@1.0.0',enhancement:'deepseek.flash.responses@1.0.0',other:'omit'}},
  {input_tokens:48,output_tokens:0},
  {input_tokens:16,cached_tokens:1024,output_tokens:0},
  {kind:'deepseek_fetch',service_requests:1,usage_reported:false}
 ];
 fs.writeFileSync(path.join(dir,'usage.jsonl'),data.map(usage=>JSON.stringify({usage:{at:new Date().toISOString(),usage_reported:true,kind:'model',...usage}})).join('\n'));
 const rows=ledger.readLedger(dir,'test');
 const summary=ledger.summarize(rows);
 assert.equal(summary.input,66205);
 assert.equal(summary.cached,57472);
 assert.equal(summary.cacheInput,66141);
 assert.equal(summary.cacheRate,86.89);
 assert.equal(summary.directFetch,1);
 assert.equal(summary.serverTools.search,2);
 assert.equal(summary.serverTools.fetch,1);
 assert.equal(summary.safety,3);
 assert.equal(summary.samples,4);
 assert.equal(summary.cacheReported,2);
 assert.equal(rows[1].adapter.enhancement,'deepseek.flash.responses@1.0.0');
 assert.equal(rows[1].adapter.other,undefined);
 const {bars}=requestBars(rows);
 assert.equal(bars.length,4);
 assert.deepEqual(bars.map(x=>x.miss),[6901,1768,0,0]);
 assert.equal(usageReport({}, {range:'all',summary},'all').summary.cacheRate,86.89);
 assert.equal(usageSummary([{usage:{samples:4,cache_input_tokens:66141,cache_reported:2,cached_tokens:57472}}]).cacheRate,86.89);
});
