import test from 'node:test';
import assert from 'node:assert/strict';
import {setupRuntimeImmune} from '../ui/runtime-immune.mjs';
import {setupReports} from '../ui/reports.mjs';

const failures=['HTTP 429','HTTP 502','write failed ENOSPC'];
const message=(cause,id)=>'任务未完成\n'+cause+'; request='+id+'; token=synthetic-'+id;

test('same headline keeps distinct asynchronous failures but drops repeat requests',t=>{
 const win=Object.assign(new EventTarget(),{
  document:Object.assign(new EventTarget(),{body:{dataset:{view:'home'}},hidden:true}),performance,
 });
 const alerts=[];
 const immune=setupRuntimeImmune({win,onAlert:info=>alerts.push(info)});
 t.after(()=>immune.close());
 for(const id of [1,2])for(const cause of failures){
  win.dispatchEvent(Object.assign(new Event('unhandledrejection'),{reason:new Error(message(cause,id))}));
 }
 assert.equal(alerts.length,3);
 assert.equal(immune.snapshot().errorCount,3);
 assert.deepEqual(alerts.map(a=>a.headline),failures.map(()=>'任务未完成'));
 alerts.forEach((a,i)=>assert.ok(a.detail.includes(failures[i])));
 assert.doesNotMatch(JSON.stringify(alerts),/synthetic-/);
});

function reportFixture(t){
 const node=()=>Object.assign(new EventTarget(),{
  hidden:true,dataset:{},style:{setProperty(){}},setAttribute(){},append(){},remove(){this.isConnected=false;},querySelector(){return null},
 });
 const ids=new Map(),writes=[];
 const doc=Object.assign(new EventTarget(),{
  createElement:node,getElementById(id){
   if(id==='system-slot'||id==='usage-anchor')return null;
   if(!ids.has(id))ids.set(id,node());
   return ids.get(id);
  },
 });
 globalThis.document=doc;
 globalThis.window=new EventTarget();
 const reports=setupReports({notice:async data=>{
  writes.push(data);
  return {document:{id:data.id,kind:'system',revision:1}};
 }},value=>value);
 t.after(()=>{reports.dispose();delete globalThis.window;delete globalThis.document;});
 reports.paint({session_id:'first'});
 return {reports,writes};
}

test('bell keeps HTTP status and storage failures from the detail line in a single task',t=>{
 const {reports,writes}=reportFixture(t);
 for(const id of [1,2])for(const cause of failures)reports.notice(message(cause,id),true);
 assert.equal(writes.length,3);
 writes.forEach((w,i)=>assert.ok(w.text.includes(failures[i])));
 assert.doesNotMatch(JSON.stringify(writes),/synthetic-/);
});

test('bell keeps direct HTTP status, coalesces changing counters and resets on task change',t=>{
 const {reports,writes}=reportFixture(t);
 for(const id of [429,502]){
  reports.notice('HTTP '+id,true);
  reports.notice('耗时 '+id+'ms\nline '+id,true);
 }
 assert.deepEqual(writes.map(w=>w.text),['HTTP 429','耗时 429ms\nline 429','HTTP 502']);
 reports.paint({session_id:'second'});
 reports.notice('HTTP 429',true);
 assert.equal(writes.at(-1).task_id,'second');
});

test('bell retains the five minute window and ignores IDs, timing, addresses and credentials',t=>{
 let now=1000000;
 t.mock.method(Date,'now',()=>now);
 const {reports,writes}=reportFixture(t);
 for(const id of [429,502]){
  reports.notice('任务未完成\nline '+id+' '+id+'ms http://'+id+'.invalid token="HTTP '+id+'"',true);
 }
 assert.equal(writes.length,1);
 assert.doesNotMatch(writes[0].text,/HTTP 429/);
 reports.notice('任务未完成\nHTTP/1.1 429',true);
 now+=299999;
 reports.notice('任务未完成\n状态码：429',true);
 assert.equal(writes.length,2);
 now++;
 reports.notice('任务未完成\nstatus_code=429',true);
 assert.equal(writes.length,3);
});
