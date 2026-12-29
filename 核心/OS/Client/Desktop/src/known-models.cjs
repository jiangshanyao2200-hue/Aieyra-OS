// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: bundled; lookup; upgrade
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/known-models.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// 精确官方型号优先；原厂事实不赋予第三方入口工具权限。
const bundled=()=>require('./resources.cjs').read('模型资料.json');
const catalog=require('./model-catalog.cjs');
const {protocols,addressProtocol}=require('./provider-url.cjs');

// A model ID can be served by many incompatible relays. Resolve the connection
// first. A per-model choice wins over that connection's default.
// Smart default protocol resolution:
// - Official OpenAI / Aieyra Gateway GPT routes -> 'responses'
// - Non-GPT models on generic custom relays (Qwen, DeepSeek, GLM, Llama, local, etc.)
//   default to 'chat_completions' so they avoid fragile proxy Responses translators.
function prefersResponses(connection,model){
 const id=String(model||'').trim().toLowerCase().replace(/^openai\//,'');
 try{if(new URL(String(connection?.base_url||'')).hostname.toLowerCase()==='api.openai.com')return true;}catch{}
 if(connection?.provider==='openai')return true;
 return /^(gpt-|o1\b|o1-|o3\b|o3-|o4\b|o4-|codex-)/.test(id);
}
function protocolFor(connection,model,row={},choice=''){
 const p={...connection,model};
 if(catalog.gatewayGPT(p))return 'responses';
 if(catalog.museKind(p)==='chat'){
  if(choice&&choice!=='chat_completions')throw Error('Muse 文本请使用 Chat Completions');
  return 'chat_completions';
 }
 const inferredDefault=connection.provider==='bailian'
  ?'chat_completions'
  :(connection.provider==='custom'&&!prefersResponses(connection,model)?'chat_completions':'responses');
 const selected=choice||connection.api_protocol||addressProtocol(connection.base_url)||row.api_protocol||inferredDefault;
 if(!protocols.includes(selected))throw Error('请选择支持的接口协议');
 return selected;
}
function changeProtocol(p,protocol){
 if(protocol===p.api_protocol)return;
 p.api_protocol=protocol;
 const caps=require('./model-capabilities.cjs');
 const specs=caps.specs(p.provider||'custom',{id:p.model,api_protocol:protocol,output_limit:p.output_limit,supported_parameters:p.supported_parameters});
 p.parameter_specs=specs;
 if(p.reference_base_specs)p.reference_base_specs=structuredClone(specs);
 p.parameter_specs=caps.forProfile(p);
 const options=p.parameters?.model_options||{};
 for(const [key,value] of Object.entries(options)){
  if(!p.parameter_specs.some(f=>f.key===key&&caps.checkValue(f,value)))delete options[key];
 }
 p.response_verified=false;
 p.tool_validation='not_tested';
 for(const key of ['verified_options','response_observation','parameter_probe','capability_identity','capability_updated_at','capability_source','capability_notice'])delete p[key];
}
function lookup(id){
 const original=String(id||'').replace(/:free$/,''),official=require('./model-catalog.cjs').nativeReference(original);
 const name=official?.id||original;
 if(official)return {
  id:name,reasoning:official.reasoning===true,reasoning_options:structuredClone(official.reasoning_options||[]),
  limit:{context:official.context_window,output:official.max_output,input:official.max_input},
  source:official.verification?.startsWith('official-')?'official_model_reference':'bundled_model_reference',
 };
 if(!/^(gpt-|gemini-|grok-)/.test(name))return null;
 const alias={'gemini-3.1-pro-preview':'gemini-3.1-pro','gemini-3-pro-preview':'gemini-3-pro','gemini-3-flash-preview':'gemini-3-flash'}[name]||name;
 return bundled().providers.opencode?.[alias]||null;
}
function upgrade(p,connection){
 if(!p.adapter_package && (!p.kind||p.kind==='chat')){
  if(catalog.provider(p)==='aieyra-gateway'){
   const routes=p.model_reference?.parameters?.routes?.filter(r=>protocols.includes(r.protocol))||[];
   const protocol=catalog.gatewayGPT(p)?'responses':catalog.museKind(p)==='chat'?'chat_completions':
    routes.find(r=>r.protocol===p.api_protocol)?.protocol||routes[0]?.protocol||p.api_protocol;
   changeProtocol(p,protocol);
   const route=routes.find(r=>r.protocol===protocol);
   if(route?.path){
    const path=protocol==='google_generate'?route.path.replace(/:generateContent$/,':{action}'):route.path;
    const {modelEndpoint}=require('./provider-url.cjs');
    modelEndpoint(p.base_url,protocol,p.model,path);
    p.endpoint_path=path;
   }else delete p.endpoint_path;
  }
  else if(connection&&connection.provider==='custom'&&catalog.provider(p)!=='aieyra-gateway'){
   p.catalog_protocol||=p.api_protocol;
   changeProtocol(p,protocolFor(connection,p.model,{api_protocol:p.catalog_protocol},p.protocol_override));
  }
 }
 require('./model-catalog.cjs').upgrade(p);
 if(p.provider==='bailian')return p;
 const m=lookup(p.model);if(!m||!['responses','chat_completions','google_generate'].includes(p.api_protocol))return p;
 p.reasoning=m.reasoning===true;
 if((p.context_window_source==='conservative_client_budget'||!p.context_window)&&m.limit?.context>0){p.context_window=m.limit.context;p.context_window_source=m.source||'bundled_model_reference';if(m.limit.output>0)p.output_limit=m.limit.output;}
 if(!p.output_limit)p.output_limit=m.limit.output;
 return p;
}
module.exports={lookup,upgrade,protocolFor,changeProtocol};
