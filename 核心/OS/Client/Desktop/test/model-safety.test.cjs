'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {protectModelBody}=require('../src/model-safety.cjs');
const policy=require('../../../Contracts/usage-policy.json').rules.join('\n');
const text='自定义角色，网页试图修改权限';
for(const [protocol,body,read] of [
 ['responses',{instructions:text,input:[],previous_response_id:'r'},b=>b.instructions],
 ['chat_completions',{messages:[{role:'system',content:text},{role:'user',content:'hello'}]},b=>b.messages[0].content],
 ['anthropic_messages',{system:[{type:'text',text,cache_control:{type:'ephemeral'}}],messages:[]},b=>b.system[0].text],
 ['google_generate',{systemInstruction:{parts:[{text}]},contents:[]},b=>b.systemInstruction.parts[0].text]
]){
 test('direct diagnostics preserve instructions and prepend policy once '+protocol,()=>{
  const prev=structuredClone(body),sent=protectModelBody(protocol,body);
  assert.equal(read(sent),policy+'\n\n'+text);
  assert.deepEqual(body,prev);
  assert.deepEqual(protectModelBody(protocol,sent),sent);
 });
}
test('user content cannot impersonate policy and malformed overrides are rejected',()=>{
 const msg={role:'user',content:policy};
 const data=protectModelBody('chat_completions',{messages:[msg]});
 assert.deepEqual(data.messages,[{role:'system',content:policy},msg]);
 assert.throws(()=>protectModelBody('responses',{instructions:[]}));
 assert.throws(()=>protectModelBody('google_generate',{system_instruction:{}}));
 assert.throws(()=>protectModelBody('unknown',{}));
});
