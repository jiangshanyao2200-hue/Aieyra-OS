// AI-CHAIN: desktop.settings -> core.provider | Desktop and Go share the same exact route matrix. | models | models.binding
import {createRequire} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {features,supportsImages,verifiedProtocols}=require('../Client/Desktop/src/image-capabilities.cjs');
const routes=require('../API/adapter/model-routes.json');
const p={adapter:'openai',base_url:'https://api.openai.com/v1',api_protocol:'responses',kind:'chat',model:'gpt-5.4'};

test('desktop base, wire, exact model and flags agree with the projection used by Go',()=>{
  let combinations=0,search=0;
  for(const r of routes.routes){
    if(!r.models)continue;
    for(const model of r.models){
      const q={...p,model,api_protocol:r.wire};
      assert.deepEqual(features(q),r.features,model);
      assert.equal(supportsImages(q),true);
      combinations++;
      if(r.features.tool_search)search++;
      for(const mask of [
        {kind:'image'},{enabled:false},{model:''},{model:model+'-not-registered'},
        {adapter:'deepseek'},{endpoint_path:'other'},{adapter_package:{id:'custom'}},
        {base_url:'https://api.openai.com.invalid/v1'},{base_url:'https://relay.invalid/v1'}
      ])assert.deepEqual(features({...q,...mask}),{},model);
    }
  }
  assert.equal(combinations,69);assert.equal(search,10);
  assert.deepEqual(verifiedProtocols(p),['responses','chat_completions']);
  assert.equal(features({...p,model:'gpt-5.4-mini'}).tool_search,true);
  assert.equal(features({...p,model:'gpt-5.4-nano'}).tool_search,undefined);
  assert.equal(features({...p,api_protocol:'chat_completions'}).tool_search,undefined);
  assert.equal(features({...p,base_url:p.base_url+'/responses'}).tool_search,true);
  assert.deepEqual(features({...p,base_url:'https://api.openai.com'}),{});
});
