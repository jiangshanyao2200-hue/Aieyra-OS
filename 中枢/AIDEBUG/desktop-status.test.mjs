import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createDesktopHub} from './desktop-status.mjs';

test('model option failures reach the model node even in older reports, informational notices stay untouched',async t=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-ledger-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 const dir=path.join(profile,'Logs','reports','os');
 await fs.mkdir(path.join(dir,'documents'),{recursive:true});
 const hub=createDesktopHub({},{profile});
 for(const [id,fields] of [['old',{error_category:'other'}],['new',{error_category:'model',read:true}],['gone',{dismissed:true,error_category:'model'}],['info',{title:'系统信息'}]]){
  await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify({kind:'system',id,...fields}));
  await fs.writeFile(path.join(dir,'documents',id+'.md'),'GPT-6.3 Astra: reasoning_effort 参数不受支持或超出范围');
 }
 const {data}=await hub({action:'immune_ledger'});
 assert.deepEqual(data.byNode,{'api.models':2});
 assert.equal(data.unread,1);
 assert.equal(data.clusters.length,1);
 assert.equal(data.clusters[0].category,'model');
 const observer=createDesktopHub({},{profile,observer:true});
 for(const request of [
  {action:'doc_write',path:'INDEX.md',content:'fixture'},
  {action:'immune_dismiss',all:true},
  {action:'cultivation',request:{op:'snapshot',refresh:true}},
  ...['sync','status','verdict','nominate','limit','benchmark','recheck'].map(op=>({action:'cultivation',request:{op,confirmed:true}}))
 ])assert.equal((await observer(request)).code,'HUB_READ_ONLY');
 assert.equal((await observer({action:'immune_ledger'})).data.total,2);
 assert.equal((await hub({action:'immune_dismiss',all:true})).data.dismissed,2);
 assert.equal(JSON.parse(await fs.readFile(path.join(dir,'info.json'),'utf8')).dismissed,undefined);
});

test('the desktop ledger and live monitor agree on legacy account and model refusals',async t=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-notices-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 const dir=path.join(profile,'Logs','reports','os');
 await fs.mkdir(path.join(dir,'documents'),{recursive:true});
 for(const [id,text] of [['account','账号服务拒绝访问（403）'],['model','模型拒绝访问（403）']]){
  await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify({kind:'system',id,error_category:'model'}));
  await fs.writeFile(path.join(dir,'documents',id+'.md'),text);
 }
 const {data}=await createDesktopHub({},{profile,observer:true})({action:'immune_ledger'});
 assert.deepEqual(data.byNode,{'topbar.account':1,'api.models':1});
 assert.equal(data.clusters.find(c=>c.nodeId==='topbar.account').category,'account');
 const {inspectRuntimeLogs}=await import('./runtime-health.mjs');
 const logs=inspectRuntimeLogs(profile);
 assert.equal(logs.activeSystemErrors,2);
 assert.equal(logs.systemClusters.find(c=>c.nodeId==='topbar.account').category,'account');
 assert.equal(JSON.parse(await fs.readFile(path.join(dir,'account.json'),'utf8')).error_category,'model');
});
