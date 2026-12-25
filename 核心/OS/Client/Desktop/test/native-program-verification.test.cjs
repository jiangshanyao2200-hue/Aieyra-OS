'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

test('server host keeps the previous service until a new policy passes list readback',async t=>{
 const {createServersAdapter}=require('../host/servers-program.cjs');
 const errors=[];
 const adapter=createServersAdapter({releasePage(){},onReloadError:e=>errors.push(e)});
 t.after(()=>adapter.close());
 const policy='exports.createServersProgram=()=>({user:()=>({ok:true,servers:[]}),agentCall:()=>({ok:true,servers:[]}),close(){}})';
 const service='exports.createServers=()=>({call(){},agentCall:()=>({ok:true,servers:[]}),suspend(){},close(){}})';
 const load=(candidate,candidateDigest)=>adapter.acceptSource({
  'desktop.cjs':{registered:policy,digest:'first',candidate,candidateDigest},
  'service.cjs':{registered:service,digest:'service'}
 });
 await load();
 await load(policy.replaceAll('ok:true','ok:false'),'broken');
 assert.equal(errors.length,1);
 assert.equal(adapter.reloadState().activeDigest,'first');
 await load(policy,'second');
 assert.equal(adapter.reloadState().activeDigest,'second');
 assert.equal(adapter.reloadState().error,null);
});
