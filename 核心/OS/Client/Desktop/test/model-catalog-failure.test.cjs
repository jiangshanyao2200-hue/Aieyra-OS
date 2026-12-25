'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createModelSetup}=require('../src/model-setup.cjs');

async function simulate(op,status,reason='private-response dummy-key previous-key'){
 const c={id:'sample',provider:'custom',api_key:'dummy-key',api_key_history:['previous-key']};
 let calls=0;
 const providers={select(){calls++;throw Object.assign(Error(reason),{status});}};
 const setup=createModelSetup({file:'unused-local-config',providers,version:()=>7,
  save(){assert.fail('unexpected write');},connection(){assert.fail('unexpected request');}});
 const res=await setup({op,connection_id:c.id,model:'text-sample',expected_version:7},'',{provider_connections:[c],api_profiles:[]});
 assert.equal(calls,1);
 assert.equal(res.ok,false);
 if(op==='test')assert.equal(res.model,'text-sample');
 assert.doesNotMatch(JSON.stringify(res),/dummy-key|previous-key/);
 return res.errors[0];
}

test('模型连接认证失败保留实际操作和状态码，不泄露服务端正文',async()=>{
 for(const [op,action] of [['catalog','获取模型列表'],['add','添加模型'],['test','测试模型']]){
  const message=await simulate(op,'401');
  assert.ok(message.startsWith(action+'失败'));
  assert.match(message,/认证未通过.*API Key.*HTTP 401/);
  assert.doesNotMatch(message,/private-response/);
 }
});
test('模型连接区分未授权、限流和服务不可用，异常状态不透传',async()=>{
 for(const [status,pattern] of [[403,/访问权限/],[429,/请求受限/],[503,/暂时不可用/],['401 private-status',/请求未通过/]]){
  const message=await simulate('catalog',status);
  assert.match(message,pattern);
  assert.doesNotMatch(message,/private-/);
 }
});
test('模型连接网络错误保留实际操作，普通错误遮住当前和历史凭据',async()=>{
 assert.match(await simulate('test',undefined,'fetch failed'),/测试模型失败.*网络/);
 assert.equal(await simulate('add',undefined,'连接错误 dummy-key previous-key'),'连接错误 [redacted] [redacted]');
});
