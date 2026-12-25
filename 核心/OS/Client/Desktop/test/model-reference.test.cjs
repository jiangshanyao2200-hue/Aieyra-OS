'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {normalize,apply}=require('../src/model-reference-sync.cjs');
const {gateway}=require('../../../Contracts/official-services.json');

test('present-day reference claims, cached gateway fields and pricing provenance stay distinct',()=>{
 const p={model:'gpt-6.2-sol',base_url:gateway},model=p.model;
 const primary={source:'models.dev',at:'2026-12-04T00:00:00Z',records:normalize('models.dev',{openai:{models:{[model]:{id:model,cost:{input:2,output:10},limit:{context:1050000}}}}})};
 const router={source:'openrouter',at:'2026-12-04T00:00:01Z',records:normalize('openrouter',{data:[{id:'openai/'+model,context_length:1000000,pricing:{prompt:'0.000002',completion:'0.000010',input_cache_read:'0.0000001'}}]})};
 const old={source:'newapi',at:'2026-11-01T00:00:00Z',records:[{id:model,parameters:{context:88000,efforts:['high','ultra']},pricing:{input:3}}]};
 assert.equal(router.records[0].pricing.cache_read,0.1);
 const results=[],fresh=new Set(['models.dev','openrouter']);
 assert.equal(apply(p,[old,primary,router],['parameters','pricing'],fresh,results),false,'all effective facts are cached');
 assert.equal(p.model_reference.parameters.field_at.context,old.at);
 assert.equal(p.model_reference.pricing.input,3);
 assert.deepEqual(results[0].conflicts.find(c=>c.key==='context').claims.map(c=>c.value),[88000,1050000,1000000]);
 assert.deepEqual(results[0].sources.map(s=>s.fresh),[false,true,true]);
 const pub={model};assert.equal(apply(pub,[primary,router],['parameters','pricing'],fresh,[]),true);
 assert.equal(pub.model_reference.parameters.context,1050000);
 assert.equal(pub.model_reference.pricing.input,2);
 assert.equal(apply(pub,[primary],['parameters'],new Set(),[]),false);
 const absent={model:model+'-not-the-same'};assert.equal(apply(absent,[primary,router],['parameters'],fresh,[]),false);
});

test('saved Astra options survive unrelated provider and account switches, a reload and role edits',async t=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
 const {createSystemSettings}=require('../src/system-settings.cjs');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-switch-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'Config','config.json');
 const pool=require('../src/model-pool.cjs'),spec=require('../src/spec.cjs');
 const s=pool.migrate(spec.defaults());
 const base='http://127.0.0.1:51234/v1';
 const connect=id=>({id,provider:'custom',preset:'custom',base_url:base,name:id,api_protocol:'responses',api_key:'local-fixture-'+id,api_key_history:[],request_timeout_seconds:300,enabled:true});
 s.provider_connections=[connect('existing'),connect('target')];
 const profile={id:'saved',name:'GPT-6.3 Astra',model:'gpt-6.3-astra',connection_id:'existing',provider:'custom',base_url:base,api_protocol:'responses',adapter:'openai',kind:'chat',enabled:true,context_window:128000,context_window_source:'synced_model_reference',output_limit:8192,tool_calls:true,parameter_specs:[{key:'stream',type:'boolean'},{key:'max_tokens',type:'integer',min:1,max:8192}],parameters:pool.parameters({...spec.defaults(),max_tokens:1024,reasoning_effort:'high',model_options:{reasoning_effort:'high'}})};
 s.api_profiles=[profile];
 s.active_profile=s.matrix_profile=profile.id;
 s.aieyra_key_drafts={'57':{api_key:'local-fixture-account',name:'Local'}};
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file,JSON.stringify(pool.synchronize(s)));
 const api=createSystemSettings(file);
 let view=await api.call('pool',{op:'view'});
 const previous=view.version;
 async function change(op,p){
  const r=await api.call('pool',{op,expected_version:view.version,...p});
  assert.equal(r.ok,true,op+' '+r.errors?.join(' '));
  view=await createSystemSettings(file).call('pool',{op:'view'});
  assert.equal(view.version,r.version);
  assert.equal(view.roles.matrix_profile,'saved');
  assert.equal(view.models.find(m=>m.id==='saved').thinking.value,'high');
  assert.ok(!JSON.stringify(view).includes('local-fixture-'));
 }
 await change('key_enabled',{connection_id:'target',enabled:false});
 assert.equal(view.connections.find(c=>c.id==='target').enabled,false);
 const stale=await api.call('pool',{op:'key_enabled',connection_id:'target',enabled:true,expected_version:previous});
 assert.equal(stale.code,'version_conflict');
 await change('aieyra_key',{token_id:'57'});
 const account=view.connections.find(c=>c.token_id==='57').id;
 for(const connection_id of [account,'target']){
  for(const enabled of [false,true]){
   await change('key_enabled',{connection_id,enabled});
   assert.equal(view.connections.find(c=>c.id===connection_id).enabled,enabled);
  }
 }
 await change('key_add',{preset:'custom',name:'Extra',base_url:base,api_key:'local-fixture-add'});
 const tools=require('../../../Agent/official/definitions.cjs').toolChoices();
 const rolePatch={vision_enabled:false,execution_enabled:false,vision_tools:[tools.vision_tools[0]],execution_tools:[]};
 await change('roles',rolePatch);
 for(const [key,value] of Object.entries(rolePatch))assert.deepEqual(view.roles[key],value);
 await change('roles',{execution_enabled:true,vision_tools:null});
 const saved=JSON.parse(fs.readFileSync(file,'utf8'));
 assert.equal(saved.api_profiles[0].parameters.model_options.reasoning_effort,'high');
 assert.equal(saved.api_profiles[0].parameter_specs.filter(f=>f.key==='reasoning_effort').length,1);
 assert.equal(saved.execution_enabled,true);
 assert.equal(saved.vision_enabled,false);
 assert.equal(Object.hasOwn(saved,'vision_tools'),false);
 assert.deepEqual(saved.execution_tools,[]);
 assert.equal(saved.provider_connections.find(c=>c.id==='target').api_key,connect('target').api_key);
});

test('Astra fallback fills a missing effort only on an exact compatible profile',()=>{
 const caps=require('../src/model-capabilities.cjs');
 const p={model:'gpt-6.3-astra',adapter:'openai',api_protocol:'responses',provider:'custom',parameter_specs:[],parameters:{model_options:{reasoning_effort:'high'}}};
 const effort=patch=>caps.forProfile({...p,...patch}).find(x=>x.key==='reasoning_effort');
 for(const model of [p.model,'openai/'+p.model])for(const api_protocol of ['responses','chat_completions']){
  assert.deepEqual(effort({model,api_protocol}).values,['low','medium','high','xhigh','max']);
 }
 for(const patch of [{model:p.model+'-other'},{model:'vendor/'+p.model},{api_protocol:'anthropic_messages'},{provider:'openrouter'},{adapter_package:{id:'local'}},{kind:'image'}])assert.equal(effort(patch),undefined);
 const limited={key:'reasoning_effort',type:'enum',values:['low','medium']};
 assert.deepEqual(effort({parameter_specs:[limited]}),limited);
 assert.deepEqual(effort({model_reference:{parameters:{efforts:['low','medium']}}}),limited);
 assert.deepEqual(effort({template_parameters:{specs:[limited]}}),limited);
 assert.throws(()=>caps.validate({...p,parameter_specs:[limited]}),/reasoning_effort/);
 assert.throws(()=>caps.edit(p,{reasoning_effort:'invalid'}),/取值无效/);
});
