import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createDesktopHub,dataDir} from './desktop-status.mjs';
import {publishAgentSummary} from './agent-evidence.mjs';

test('observer projects only role and failed step from a local, same-build isolated replay',async t=>{
 const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'agent-growth-view-'));
 const prior=process.env.LOCALAPPDATA;
 process.env.LOCALAPPDATA=tmp;
 t.after(async()=>{
  if(prior===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=prior;
  await fs.rm(tmp,{recursive:true,force:true});
 });
 const root=path.join(dataDir(),'agent-tests');
 await fs.mkdir(root,{recursive:true});
 const build='a'.repeat(32);
 const read=(id,profile)=>createDesktopHub({build_id:id},{observer:true,profile})({
  action:'cultivation',request:{op:'snapshot',project:'os',view:'growth'},
 });
 const role={id:'iris',open:true,read:true,toolOK:true,response:true,confirmed:true,ok:true,ms:51};
 await publishAgentSummary(root,{schema:'aieyra.agent-test/1',build,stable:true,started:new Date().toISOString(),
  coverage:{total:2},companions:[],passed:false,
  results:[role,{...role,id:'browser',ok:false,toolOK:false,failed:'tool',sessionId:'private-1',callId:'private-2',error:'private-3'}]});
 const r=await read(build);
 assert.equal(r.ok,true);
 assert.equal(r.data.programs.state,'review');
 assert.equal(r.data.programs.stage,'核对工具回执');
 assert.equal(r.data.programs.items[1].name,'Navi');
 assert.doesNotMatch(JSON.stringify(r),/private-|sessionId|callId/);
 const older=await read('b'.repeat(32));
 assert.equal(older.data.programs.state,'other-build');
 assert.deepEqual(older.data.programs.items,[]);
 assert.equal((await read(build,path.join(tmp,'other-profile'))).data.programs,undefined);
});
