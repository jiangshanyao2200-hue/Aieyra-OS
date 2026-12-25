'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createProgramServiceAuthority}=require('../host/program-service-authority.cjs');
const {startCommunityBridge}=require('../host/community.cjs');

test('server list returns a clear unavailable receipt after session checks when the package is absent',async t=>{
 const src=fs.readFileSync(require.resolve('../host/main.cjs'),'utf8');
 const start=src.indexOf("if(p.action==='_server'){");
 const end=src.indexOf("if(p.action==='_link'){",start);
 assert(start>=0&&end>start);
 const handler=Function('descriptor','authorizeProgramService','nativePrograms','servers',
  'return async p=>{'+src.slice(start,end)+'}');
 const authorize=createProgramServiceAuthority(async()=>[
  {program:'link',tools:['server'],program_session:{id:'lino',state:'running'}}]);
 const calls=[];
 const native={run:(name,fn)=>{calls.push(name);return fn();}};
 const route=servers=>handler({session_id:'os'},authorize,native,servers);
 let dispatch=route(null);
 const bridge=await startCommunityBridge({call:p=>dispatch(p),close(){}});
 t.after(()=>bridge.close());
 const send=async session_id=>(await fetch(bridge.url,{method:'POST',body:JSON.stringify({
  action:'_server',session_id,arguments:{action:'list'}})})).json();
 assert.match((await send('unknown')).error,/授权/);
 const unavailable=await send('lino');
 assert.equal(unavailable.ok,false);
 assert.equal(unavailable.code,'PROGRAM_UNAVAILABLE',unavailable.error);
 assert.match(unavailable.error,/服务器/);
 assert.deepEqual(calls,[]);
 dispatch=route({agent:args=>({ok:true,action:args.action,servers:[]})});
 assert.deepEqual(await send('lino'),{ok:true,action:'list',servers:[]});
 assert.deepEqual(calls,['servers']);
});
