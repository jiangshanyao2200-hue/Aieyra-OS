import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import bridge from '../../核心/OS/Client/Desktop/host/center-bridge.cjs';
import {CoreClient,OS_ROOT} from '../Agent/shell-client.mjs';
import {ecosystemDoctor} from '../Agent/ecosystem.mjs';
import {readSystemErrorPage,systemErrorCounts,systemErrorRecords} from './system-error-records.mjs';

const items=[
 {read:false,category:'model',text:'private-body',title:'private-title',id:'private-id'},
 {read:true,category:'storage',text:null,error:'private-error'}
];
const page={items,next:'private-cursor'};
function temporaryProfile(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-core-alerts-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}

test('items is authoritative even when empty, records stays readable, and totals are not a page',()=>{
 assert.deepEqual(systemErrorRecords({items:[],records:items}),[]);
 assert.deepEqual(systemErrorCounts({items:[],records:items}),{count:0,unread:0,hasMore:false});
 assert.deepEqual(systemErrorRecords({records:items}),systemErrorRecords(page));
 assert.deepEqual(systemErrorCounts({count:3,unread:1}),null);
 assert.deepEqual(systemErrorCounts({items:[{read:'false'}]}),{count:1,unread:null,hasMore:false});
 assert.deepEqual(systemErrorRecords({items:[{read:false,category:'private-category'}]}),[{read:false,category:'other'}]);
});

test('one read returns only the public categories and counts, unavailable is distinct from empty',async()=>{
 const calls=[];
 const result=await readSystemErrorPage(async(...args)=>{calls.push(args);return page;});
 assert.deepEqual(calls,[['workspace.system_error_records',{limit:20}]]);
 assert.deepEqual(result,{counts:{count:2,unread:1,hasMore:true},
  records:[{read:false,category:'model'},{read:true,category:'storage'}]});
 for(const call of [undefined,async()=>{throw Error('private-error');},async()=>({ok:false,items})]){
  assert.deepEqual(await readSystemErrorPage(call),{records:[],counts:null});
 }
});

test('Nova doctor attributes a live unread Core notice without exposing its text or marking it read',async t=>{
 const dir=temporaryProfile(t),calls=[];
 const center=bridge.createCenterBridge({
  root:OS_ROOT,config:path.join(dir,'settings.json'),initial:{executable:path.join(dir,'unused.exe')},
  edition:{can:cap=>cap==='hub.rpc'},
  coreCall:async(action,args)=>{
   calls.push([action,args]);
   if(action==='workspace.conversation')return [{program:'center',program_session:{id:'probe',state:'running'}}];
   return page;
  },
 });
 t.after(()=>center.close());
 const reply=await center.call('_center',{tool:'center_doctor',args:{view:'alerts'}},'probe');
 assert.equal(reply.ok,true);
 assert.deepEqual(calls,[['workspace.conversation',{action:'programs'}],['workspace.system_error_records',{limit:20}]]);
 assert.ok(reply.data.by_node['api.models'].sources.includes('core_system_error'));
 assert.match(reply.data.summary,/在线未读系统报错 1 条/);
 assert.doesNotMatch(JSON.stringify(reply),/private-/);
});

test('ecosystem doctor reads the Core items envelope on an isolated profile',async t=>{
 const dir=temporaryProfile(t),api=path.join(dir,'matrix-api');
 fs.mkdirSync(api);
 const url='http://127.0.0.1:1/fixture';
 fs.writeFileSync(path.join(api,'mock.json'),JSON.stringify({url,token:'fixture'}));
 t.mock.method(CoreClient.prototype,'call',async function(action){
  assert.equal(this.url,url);
  assert.equal(this.isLive,false);
  if(action==='describe')return {actions:['workspace.system_error_records']};
  assert.equal(action,'workspace.system_error_records');
  return page;
 });
 const result=await ecosystemDoctor({profileDir:dir,gatewayStateFile:path.join(dir,'absent.json')});
 assert.deepEqual(result.live.coreErrorPage,{count:2,unread:1,hasMore:true});
 assert.ok(result.byNode['api.models'].sources.includes('core_system_error'));
 assert.doesNotMatch(JSON.stringify(result),/private-/);
});
