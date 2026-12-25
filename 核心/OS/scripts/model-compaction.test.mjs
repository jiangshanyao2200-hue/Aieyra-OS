import test from 'node:test';
import assert from 'node:assert/strict';
import {compactLabel,parseCompact,compactHint,compactStep,officialWindow,windowHint} from '../Client/Desktop/ui/model-context.mjs';
import catalog from '../Client/Desktop/src/model-catalog.cjs';

const profile={
 provider:'custom',model:'local-fixture-only',kind:'chat',base_url:'https://example.invalid/v1',
 api_protocol:'chat_completions',context_window:50000,context_window_source:'provider_catalog',parameters:{max_tokens:8192}
};
test('Working target controls preserve a disabled selection and only produce accepted manual values',()=>{
 assert.equal(compactLabel(0),'关闭');
 assert.equal(compactLabel(0,true),'随窗口');
 assert.match(compactHint(0,false,0),/已关闭/);
 assert.match(compactHint(0,true,39760),/39,760/);
 for(const [raw,n] of [['0',0],['0K',0],['10k',10000],['128',128000],['.3M',null],['0.32M',320000],['1,000,000',1000000],['1.25M',1000000],['30,00',null],['',null],[null,null],['abc',null],['-1',null]]){
  assert.equal(parseCompact(raw),n,raw);
  if(n!=null)assert.equal(catalog.editManualContext(profile,n).compact_at_tokens,n);
 }
 assert.equal(compactStep(1000000,'ArrowUp'),1000000);
 assert.equal(compactStep(0,'ArrowRight'),10000);
 assert.equal(compactStep(23000,'PageDown'),13000);
 assert.equal(compactStep(70000,'Enter'),null);
});
test('Display uses the same window, output and maintenance limits as the local compaction planner',()=>{
 assert.deepEqual(catalog.compactBudget({...profile,compact_at_tokens:200000}),{window:50000,available:39760,follows:false,trigger:31808});
 assert.equal(catalog.compactBudget({...profile,compact_at_tokens:0}).trigger,0);
 assert.equal(catalog.compactBudget({...profile,compact_at_tokens:30000,context_override:30000}).trigger,15808);
 assert.deepEqual(catalog.compactBudget({...profile,compact_at_tokens:0,context_override:30000,compact_preset:'window'}),{window:30000,available:19760,follows:true,trigger:19760});
 assert.equal(catalog.compactBudget({...profile,compact_at_tokens:100000,context_override:90000}).window,50000);
 const unknown={...profile,context_window:8192,context_window_source:'conservative_client_budget',compact_at_tokens:320000};
 assert.equal(catalog.compactBudget(unknown).trigger,256000);
 assert.equal(officialWindow({...unknown,context_limit:null,info:{context_window:64000}}),null);
 assert.equal(officialWindow({...profile,context_limit:32000}),32000);
 assert.equal(windowHint(null),'');
 assert.match(windowHint(1048576),/1,048,576 tokens/);
});
