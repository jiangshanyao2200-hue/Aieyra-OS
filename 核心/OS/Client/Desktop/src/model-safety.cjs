'use strict';
// This path is only for direct settings requests. Adapter diagnostics go
// through the same Go transport as conversations and delegated work.
const {version,rules}=require('../../../Contracts/usage-policy.json');
if(version!=='aieyra-os-safety-v1'||!Array.isArray(rules)||rules.length<6||
   rules.some(x=>typeof x!=='string'||!x.trim())) throw Error('内置安全规则无效，无法发送请求');
const policy=rules.join('\n');
function invalid(){throw Error('模型请求无法附加内置安全规则，已停止发送');}
function prepend(text){
 if(typeof text!=='string') return invalid();
 return text===policy||text.startsWith(policy+'\n\n')?text:policy+(text?'\n\n'+text:'');
}
function blocks(items,google=false){
 if(!google&&typeof items==='string')return prepend(items);
 if(!Array.isArray(items))return invalid();
 const [first,...rest]=items;
 if((google||first?.type==='text')&&typeof first?.text==='string')return [{...first,text:prepend(first.text)},...rest];
 return [google?{text:policy}:{type:'text',text:policy},...items];
}
function protectModelBody(protocol,body){
 if(!body||typeof body!=='object'||Array.isArray(body))return invalid();
 switch(protocol){
  case 'responses':return {...body,instructions:prepend(body.instructions??'')};
  case 'chat_completions':{
   if(!Array.isArray(body.messages))return invalid();
   const [head,...rest]=body.messages;
   return {...body,messages:head?.role==='system'?[{...head,content:blocks(head.content??'')},...rest]:
     [{role:'system',content:policy},...body.messages]};
  }
  case 'anthropic_messages':return {...body,system:blocks(body.system??'')};
  case 'google_generate':{
   const sys=body.systemInstruction??{};
   if(typeof sys!=='object'||Array.isArray(sys)||Object.hasOwn(body,'system_instruction'))return invalid();
   return {...body,systemInstruction:{...sys,parts:blocks(sys.parts??[],true)}};
  }
  default:return invalid();
 }
}
module.exports={protectModelBody};
