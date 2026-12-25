'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {supportsImages,features}=require('../src/image-capabilities.cjs');
const {modelEndpoint}=require('../src/provider-url.cjs');
const {identity,keyFor}=require('../src/runtime-credential.cjs');
const spec=require('../src/spec.cjs');
const {entry}=require('../src/model-setup.cjs');
const {changeProtocol}=require('../src/known-models.cjs');
const pool=require('../src/model-pool.cjs');
const base='https://api.deepseek.com';
const fixture=()=>({id:'profile-a',connection_id:'conn-1',provider:'deepseek',base_url:base,model:'deepseek-flash',api_protocol:'responses',adapter:'deepseek',tool_calls:true,context_window:128000,output_limit:8192,parameters:pool.parameters(spec.defaults())});
test('Protocol switch refreshes the selected route, preview and model menu',()=>{
 const p=fixture();
 assert.deepEqual(entry(p).protocol_choices,['responses','chat_completions','anthropic_messages']);
 for(const [wire,path] of [['responses','/responses'],['chat_completions','/chat/completions'],['anthropic_messages','/anthropic/v1/messages'],['responses','/responses']]){
  changeProtocol(p,wire);
  assert.equal(supportsImages(p),true);
  assert.equal(entry(p).vision,true);
  assert.equal(modelEndpoint(base,wire,p.model),base+path);
  assert.equal(!!features(p).tool_search,wire==='responses');
 }
 assert.equal(modelEndpoint('https://other.example/v1','anthropic_messages','unlisted'),'https://other.example/v1/messages');
 assert.equal(modelEndpoint(base,'anthropic_messages',p.model,'custom/messages'),base+'/custom/messages');
});
test('Model identity and credentials track both connection and selected profile',()=>{
 const p=fixture();
 const s={...p,active_profile:p.id,api_profiles:[p],api_key:'standard'};
 const before=identity(s);
 assert.equal(before,base+'|responses|deepseek-flash|scope:ec044e0af5bb4cb557d3cef20c00d18f');
 const env={AIEYRA_RUNTIME_PROFILE:p.id,AIEYRA_RUNTIME_PROVIDER_IDENTITY:before,AIEYRA_RUNTIME_API_KEY:'ephemeral'};
 assert.equal(keyFor(s,env),'ephemeral');
 p.connection_id='conn-2';
 assert.notEqual(identity(s),before);
 assert.equal(keyFor(s,env),'standard');
});
test('Tool and image capabilities follow verified routes, not model name or old flags',()=>{
 const p=fixture();
 for(const patch of [{enabled:false},{model:'deepseek-v4-pro'},{api_protocol:'google_generate'},{base_url:'https://example.test/v1'},{base_url:base+'.example.org'},{adapter:'openai'},{adapter_package:{id:'external'}},{endpoint_path:'different/path'}]){
  const alternate={...p,vision:true,...patch};
  assert.equal(supportsImages(alternate),false);
  assert.equal(entry(alternate).vision,false);
 }
 assert.equal(supportsImages({...p,adapter:'openai',api_protocol:'chat_completions',model:'mimo-v2.6-flash',base_url:'https://opencode.ai/zen/go/v1'}),true);
});
test('Messages preview respects the selected thinking mode',()=>{
 const s={...fixture(),api_protocol:'anthropic_messages',thinking_type:'enabled',reasoning_effort:'low'};
 const build=()=>require('../src/native-protocols.cjs').buildRequest(s,[{role:'user',content:'fixture'}],true);
 assert.deepEqual(build().output_config,{effort:'low'});
 s.thinking_type='disabled';
 assert.deepEqual(build().thinking,{type:'disabled'});
 assert.equal(build().output_config,undefined);
});
test('Google native endpoint normalization and thinkingConfig mirror Go backend',()=>{
 assert.equal(modelEndpoint('https://generativelanguage.googleapis.com','google_generate','google/gemini-3.1-pro','',true),'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-pro:streamGenerateContent?alt=sse');
 assert.equal(modelEndpoint('https://generativelanguage.googleapis.com/v1beta','google_generate','models/gemini-3-pro','',false),'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-pro:generateContent');
 assert.equal(modelEndpoint('https://relay.example/v1beta','google_generate','models/gemini-3-pro','',false),'https://relay.example/v1beta/models/gemini-3-pro:generateContent');
 const build=(opts)=>{
  const s={...fixture(),adapter:'openai',base_url:'https://generativelanguage.googleapis.com/v1beta',model:'gemini-3.1-pro',api_protocol:'google_generate',model_options:opts};
  return require('../src/native-protocols.cjs').buildRequest(s,[{role:'user',content:'fixture'}],true);
 };
 assert.deepEqual(build({reasoning_effort:'none'}).generationConfig.thinkingConfig,{thinkingBudget:0,includeThoughts:false});
 assert.deepEqual(build({reasoning_effort:'xhigh'}).generationConfig.thinkingConfig,{thinkingLevel:'HIGH',includeThoughts:true});
 assert.deepEqual(build({reasoning_enabled:false}).generationConfig.thinkingConfig,{thinkingBudget:0,includeThoughts:false});
});
