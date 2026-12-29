'use strict';

const endpoints=Object.assign(Object.create(null),{openai:'chat_completions','openai-response':'responses',anthropic:'anthropic_messages',gemini:'google_generate'});
const prices=Object.assign(Object.create(null),{p:'input',c:'output',cr:'cache_read',cc:'cache_write',cc12h:'cache_write_12h'});
const number=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;

// New API also publishes arbitrary billing expressions. Only display numeric
// tiers when the whole expression matches one of its linear price schedules.
function tier(term){
 if(term.length>256)return null;
 const match=/^tier\("([^"]+)",\s*([^()]+)\)$/.exec(term.trim());
 if(!match)return null;
 const rate={};
 for(const part of match[2].split('+')){
  const term=/^([a-z][\da-z]*)\s*\*\s*(\d+(?:\.\d+)?)$/.exec(part.trim());
  if(!term)return null;
  const key=prices[term[1]];
  if(!key||Object.hasOwn(rate,key))return null;
  rate[key]=Number(term[2]);
 }
 return Object.keys(rate).length?rate:null;
}
function pricing(m){
 if(m.billing_mode==='tiered_expr'){
  const expression=String(m.billing_expr||'').trim();
  if(!expression||expression.length>512)return {unit:'dynamic'};
  const two=/^len\s*<=\s*(\d+)\s*\?\s*(tier\(.+?\))\s*:\s*(tier\(.+\))$/.exec(expression);
  const rates=two?[tier(two[2]),tier(two[3])]:[tier(expression)];
  return rates.every(Boolean)?{unit:'million_tokens',tiers:rates.map((r,i)=>({...r,...(two?i?{above:Number(two[1])}:{through:Number(two[1])}:{})}))}:{unit:'dynamic'};
 }
 if(m.quota_type===1&&number(m.model_price))return {unit:'request',per_request:m.model_price};
 if(m.quota_type!==0||!number(m.model_ratio))return null;
 const input=m.model_ratio*2,rate={input};
 for(const [key,factor] of Object.entries({output:m.completion_ratio,cache_read:m.cache_ratio,cache_write:m.create_cache_ratio}))if(number(factor))rate[key]=input*factor;
 return {unit:'million_tokens',tiers:[rate]};
}
function normalizeGateway(document){
 if(document?.success===false||!Array.isArray(document?.data)||document.data.length>5000)throw Error('Aieyra New API 目录不可用');
 return document.data.filter(m=>typeof m?.model_name==='string'&&m.model_name.trim()&&m.model_name.length<=200&&!/[\x00-\x1f\x7f]/.test(m.model_name)).map(m=>{
  const parameters={};
  for(const [key,value] of Object.entries({context:m.context_length??m.context_window,output:m.max_completion_tokens??m.max_output_tokens})){
   if(Number.isSafeInteger(value)&&value>0&&value<=10000000)parameters[key]=value;
  }
  if(typeof m.reasoning==='boolean')parameters.reasoning=m.reasoning;
  const levels=m.reasoning?.supported_efforts;
  if(Array.isArray(levels)&&levels.length)parameters.efforts=levels.filter(v=>typeof v==='string');
  if(parameters.efforts?.includes(m.reasoning?.default_effort))parameters.default_effort=m.reasoning.default_effort;
  if(typeof m.reasoning?.mandatory==='boolean')parameters.always_thinking=m.reasoning.mandatory;
  if(typeof m.tool_call==='boolean')parameters.tool_calls=m.tool_call;
  if(typeof m.vision==='boolean')parameters.vision=m.vision;
  const routes=(Array.isArray(m.supported_endpoint_types)?m.supported_endpoint_types:[]).flatMap(type=>{
   if(typeof type!=='string')return [];
   const endpointMeta=document.supported_endpoint&&Object.hasOwn(document.supported_endpoint,type)?document.supported_endpoint[type]:null;
   const path=endpointMeta?.path;
   const safePath=typeof path==='string'&&path.startsWith('/')&&path.length<=256&&!/[\s\x00-\x1f\x7f\\]/.test(path)&&!path.split('/').includes('..');
   return [{type,protocol:endpoints[type]||'',...(safePath&&{path})}];
  });
  if(routes.length)parameters.routes=routes;
  if(typeof m.description==='string'&&m.description.trim())parameters.description=m.description.slice(0,600);
  if(Array.isArray(m.enable_groups))parameters.groups=m.enable_groups.filter(s=>typeof s==='string');
  return {id:m.model_name,provider:'aieyra-gateway',parameters,pricing:pricing(m)};
 });
}
module.exports={normalizeGateway};
