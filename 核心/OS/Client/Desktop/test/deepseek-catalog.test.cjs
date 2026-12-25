'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeCatalog}=require('../src/provider-settings.cjs');
const {supportsImages}=require('../src/image-capabilities.cjs');
const spec=require('../src/spec.cjs');

test('Flash 1214 keeps its existing model ID and one thinking mode across previews',()=>{
 const model=spec.lookupModel('deepseek-flash');
 assert.equal(model.version,'DeepSeek-V4.1-Flash-1214');
 assert.equal(model.vision,true);
 for(const alias of ['deepseek-v4-flash','deepseek-v4-flash-vision-exp']){
  assert.equal(spec.LEGACY_MODEL_ALIASES[alias],model.id);
 }
 const settings={model:model.id,adapter:'deepseek',thinking_type:'enabled',base_url:spec.DEFAULT_BASE_URL,max_tokens:0};
 for(const [effort,expected,budget] of [['none','none',8192],['minimal','low',65536],['xhigh','high',65536],['ultra','max',131072]]){
  const s={...settings,reasoning_effort:effort};
  const chat=spec.requestPreview({...s,api_protocol:'chat_completions'});
  const responses=spec.requestPreview({...s,api_protocol:'responses'});
  const messages=spec.requestPreview({...s,api_protocol:'anthropic_messages'});
  const enabled=expected!=='none';
  assert.equal(spec.effectiveMaxTokens(s),budget);
  assert.equal(chat.thinking.type,enabled?'enabled':'disabled');
  assert.equal(chat.reasoning_effort,enabled?expected:undefined);
  assert.equal(responses.reasoning.effort,expected);
  assert.equal(messages.thinking.type,chat.thinking.type);
  assert.equal(messages.output_config?.effort,chat.reasoning_effort);
 }
});

test('DeepSeek catalog keeps reviewed protocol metadata and narrows effort choices',()=>{
 const entry={
  id:'deepseek-flash',context_window:1048576,max_output_tokens:393216,
  input_modalities:['text','image','other'],output_modalities:['text'],
  effort:{supported_levels:['high','none','high','other','max'],default_level:'high'},
  api_capabilities:{anthropic_messages:{system_prompt_update:'in-history',tool_update:'addition-only',unreviewed:true}}
 };
 const [model]=normalizeCatalog('deepseek',{data:[entry]});
 assert.equal(model.available,true);
 assert.equal(model.context_window,1048576);
 assert.equal(model.output_limit,393216);
 assert.deepEqual(model.input_modalities,['text','image']);
 assert.deepEqual(model.output_modalities,['text']);
 assert.deepEqual(model.effort,{supported_levels:['high','max'],default_level:'high'});
 assert.deepEqual(model.parameter_specs.find(f=>f.key==='reasoning_effort').values,['none','high','max']);
 assert.deepEqual(model.api_capabilities,{anthropic_messages:{system_prompt_update:'in-history',tool_update:'addition-only'}});
 assert.equal(model.api_protocol,'responses');
});

test('A catalog claim alone never authorizes new tools or images',()=>{
 const models=normalizeCatalog('deepseek',{data:[{id:'deepseek-v4-pro',input_modalities:['image'],effort:{supported_levels:[],default_level:'unsupported'}},{id:'unknown-fixture',tool_calls:true}]});
 const pro=models.find(m=>m.id==='deepseek-v4-pro');
 assert.equal(supportsImages({...pro,adapter:'deepseek',model:pro.id}),false);
 assert.equal(models.find(m=>m.id==='unknown-fixture').available,false);
 assert.deepEqual(pro.parameter_specs.find(f=>f.key==='reasoning_effort').values,['none','low','high','max']);
 assert.equal(pro.effort,undefined);
});
