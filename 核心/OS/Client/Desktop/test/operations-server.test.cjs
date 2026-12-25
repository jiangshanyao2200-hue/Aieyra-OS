'use strict';
// AI-CHAIN: operations.entry -> operations.canvas | Synthetic configuration only.
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),os=require('node:os'),fs=require('node:fs/promises');
const {chooseProfiles}=require('../../../Program/operations/ssh-profiles.cjs');

test('picker imports direct SSH metadata only and never opens a referenced identity or executes directives',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'ops-host-')),file=path.join(root,'config');
 try{
  const read=async text=>{
   await fs.writeFile(file,text);
   return chooseProfiles(async()=>({filePaths:[file]}));
  };
  assert.deepEqual(await chooseProfiles(async()=>({canceled:true})),{ok:true,cancelled:true,items:[]});
  const v=await read('Host demo\n HostName example.invalid\n Port 2200\n User monitor\n IdentityFile ~/.ssh/unused');
  assert.deepEqual(v.items,[{alias:'demo',host:'example.invalid',user:'monitor',port:2200,needsKey:true}]);
  assert(!JSON.stringify(v).includes('unused'));
  for(const text of ['Include other','Host test\n ProxyCommand ignored','Host test\n ProxyJump ignored','-----BEGIN PRIVATE KEY-----','text'.repeat(70000)]){
   assert.equal((await read(text)).ok,false);
  }
 }finally{await fs.unlink(file).catch(()=>{});await fs.rmdir(root);}
});
test('server tool rendering distinguishes the request from actual sampling, hides raw data and skips prior generations',async()=>{
 const stream=await import('../../../../../中枢/UI/chat-tool-stream.mjs');
 const receipts=[{id:'prior',generation:1,tool:'operations_canvas',action:'read',state:'completed'},
  {id:'setup',generation:2,tool:'operations_canvas',action:'setup_server',state:'completed',preview:{pending:'attach',data:'private-demo'}},
  {id:'sample',generation:2,tool:'operations_canvas',action:'run_action',state:'completed',preview:{pending:'sample'}},
  {id:'read',generation:2,tool:'operations_canvas',action:'read',state:'failed'}];
 const ops=stream.programOperations({program:'operations',generation:2,receipts});
 assert.equal(ops.length,3);assert(!JSON.stringify(ops).includes('private-demo'));
 const {rows}=stream.projectBatch(ops);
 assert.deepEqual(rows.slice(0,2).map(x=>[x.kind,x.label,x.meta]),[['operations','关联服务器','已提交'],['operations','只读采样','已提交']]);
 assert.equal(rows[2].state,'failed');
});
test('an open snapshot becomes historical at five minutes without sampling',async()=>{
 const {updateSampleAge}=await import('../../../Program/operations/widgets.mjs');
 const flags=new Set(),at=Date.now();
 const node={textContent:'',dataset:{at:String(at),count:'3'},hasAttribute:k=>flags.has(k),toggleAttribute(k,b){if(b)flags.add(k);else flags.delete(k);}};
 updateSampleAge(node,at+299999);assert.match(node.textContent,/采样于 .*3 次/);
 updateSampleAge(node,at+300000);assert.match(node.textContent,/历史读数 .*3 次/);
 assert(flags.has('data-stale'));
 updateSampleAge(node,at+301000);assert.match(node.textContent,/历史读数/);
});
test('the tool guide is a data-free read receipt',async()=>{
 const stream=await import('../../../../../中枢/UI/chat-tool-stream.mjs');
 const ops=stream.programOperations({program:'operations',generation:1,receipts:[{id:'doc',generation:1,tool:'operations_canvas',action:'tool_guide',state:'completed',preview:{name:'private-target',data:'private-data'}}]});
 assert.equal(stream.projectBatch(ops).rows[0].label,'查阅工具说明');
 assert(!JSON.stringify(ops).includes('private-'));
});
test('the server sparkline scale stays between zero and one hundred percent',async()=>{
 const {chartGeometry}=await import('../../../Program/operations/operations-data.mjs');
 assert.deepEqual(chartGeometry([0,25,100],360,88,true).map(p=>p.y),[84,64,4]);
 assert.equal(chartGeometry([6,7,8],360,88,true)[2].y,77.6);
});
