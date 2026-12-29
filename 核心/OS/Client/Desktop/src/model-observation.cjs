// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: observeUsage; observe
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/model-observation.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// 只描述供应商实际返回的公开通道；密文和签名只计数，不伪称可读思考。
function asObj(v){return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}
function nonNegInt(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0?Math.trunc(v):null;}
function str(v){return typeof v==='string'?v:'';}
function extractChatText(content){
 if(typeof content==='string')return content;
 if(Array.isArray(content))return content.map(p=>p&&typeof p==='object'&&(p.type==='text'||p.type==='output_text'||!p.type)?str(p.text):'').join('');
 return '';
}
function observeUsage(protocol,reply){
 const r=asObj(reply);
 const google=protocol==='google_generate',chat=protocol==='chat_completions';
 const u=asObj(google?(r.usageMetadata||r.usage):(r.usage||r.usageMetadata));
 const primary=asObj(chat?u.prompt_tokens_details:u.input_tokens_details),secondary=asObj(chat?u.input_tokens_details:u.prompt_tokens_details);
 const detail=asObj(chat?u.completion_tokens_details:u.output_tokens_details),fallback=asObj(chat?u.output_tokens_details:u.completion_tokens_details);
 const input=chat?u.prompt_tokens??u.input_tokens:u.input_tokens??u.prompt_tokens;
 const output=chat?u.completion_tokens??u.output_tokens:u.output_tokens??u.completion_tokens;
 const cache=primary.cached_tokens??secondary.cached_tokens??u.cache_read_input_tokens??u.prompt_cache_hit_tokens;
 const reasoning=detail.reasoning_tokens??detail.thinking_tokens??fallback.reasoning_tokens??fallback.thinking_tokens;
 return {
  input_tokens:nonNegInt(google?u.promptTokenCount??input:input??u.promptTokenCount),
  output_tokens:nonNegInt(google?u.candidatesTokenCount??output:output??u.candidatesTokenCount),
  cache_read_tokens:nonNegInt(google?u.cachedContentTokenCount??cache:cache??u.cachedContentTokenCount),
  reasoning_tokens:nonNegInt(google?u.thoughtsTokenCount??reasoning:reasoning??u.thoughtsTokenCount),
 };
}
function observe(protocol,reply){
 const r=asObj(reply);
 let text='',thought='',summary='',encrypted=0,signatures=0,tools=0,completed=false;
 if(protocol==='responses'){
  completed=r.status==='completed';
  for(const item of Array.isArray(r.output)?r.output:[]){
   if(!item||typeof item!=='object')continue;
   if(item.type==='function_call')tools++;
   if(typeof item.encrypted_content==='string'&&item.encrypted_content)encrypted++;
   for(const p of Array.isArray(item.content)?item.content:[]){if(!p||typeof p!=='object')continue;if(p.type==='output_text')text+=str(p.text);if(p.type==='reasoning_text')thought+=str(p.text);}
   for(const p of Array.isArray(item.summary)?item.summary:[]){if(p&&typeof p==='object'&&p.type==='summary_text')summary+=str(p.text);}
  }
 }else if(protocol==='anthropic_messages'){
  completed=['end_turn','tool_use'].includes(r.stop_reason);
  for(const p of Array.isArray(r.content)?r.content:[]){if(!p||typeof p!=='object')continue;if(p.type==='text')text+=str(p.text);if(p.type==='thinking')thought+=str(p.thinking);if(p.type==='redacted_thinking')encrypted++;if(p.signature)signatures++;if(p.type==='tool_use')tools++;}
 }else if(protocol==='google_generate'){
  const first=Array.isArray(r.candidates)?asObj(r.candidates[0]):{};
  completed=first.finishReason==='STOP';
  for(const p of Array.isArray(first.content?.parts)?first.content.parts:[]){if(!p||typeof p!=='object')continue;if(p.thought)thought+=str(p.text);else text+=str(p.text);if(p.thoughtSignature)signatures++;if(p.functionCall)tools++;}
 }else{
  const c=Array.isArray(r.choices)?asObj(r.choices[0]):{};
  const msg=asObj(c.message);
  completed=['stop','tool_calls'].includes(c.finish_reason);text=extractChatText(msg.content);thought=str(msg.reasoning_content)||str(msg.reasoning);tools=Array.isArray(msg.tool_calls)?msg.tool_calls.length:0;
  for(const d of Array.isArray(msg.reasoning_details)?msg.reasoning_details:[]){if(!d||typeof d!=='object')continue;if(d.type==='reasoning.summary')summary+=str(d.summary);else if(d.type==='reasoning.text')thought+=str(d.text);else if(d.type==='reasoning.encrypted')encrypted++;}
 }
 const observed={completed,reply_chars:text.length,thought_chars:thought.length,summary_chars:summary.length,encrypted_items:encrypted,signature_items:signatures,tool_calls:tools,...observeUsage(protocol,r)};
 observed.visibility=observed.thought_chars?'text':observed.summary_chars?'summary':encrypted?'encrypted_only':observed.reasoning_tokens>0?'usage_only':'not_observed';
 return observed;
}
module.exports={observe,observeUsage};
