// 从标准输入读取授权与操作。命令行参数、标准输出、错误日志均不回显接入凭证。
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const official=createRequire(import.meta.url)('../../../../../../Contracts/official-services.json');
const ALLOWED=new Set(['agenda','directory','peers','peer_send','discuss','feedback','claim','work','source','submit']);
const READS=new Set(['agenda','directory','peers','source']);
const MAX_RESPONSE_BYTES=4*1024*1024;
async function readBoundedJSON(response){
 let rawText;
 if(response?.body&&typeof response.body.getReader==='function'){
  const reader=response.body.getReader();
  const chunks=[];let total=0;
  try{
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    const buf=Buffer.from(value);
    total+=buf.length;
    if(total>MAX_RESPONSE_BYTES){await reader.cancel().catch(()=>{});throw Error('响应内容超过大小上限');}
    chunks.push(buf);
   }
  }finally{reader.releaseLock?.();}
  rawText=Buffer.concat(chunks,total).toString('utf8');
 }else{
  rawText=await response.text();
  if(Buffer.byteLength(rawText,'utf8')>MAX_RESPONSE_BYTES)throw Error('响应内容超过大小上限');
 }
 try{return JSON.parse(rawText);}
 catch{const err=Error('无法读取工位响应');err.responseParse=true;throw err;}
}
export async function growthAgent(binding,action,{fetchImpl=fetch}={}){
 const endpoint=official.updates+'/api/v1/growth/agent';
 if(!binding||typeof binding!=='object'||Array.isArray(binding)||!action||typeof action!=='object'||Array.isArray(action))throw Error('请使用 Eyra Link 当前授权');
 if(binding.endpoint!==endpoint||!Number.isSafeInteger(binding.issue)||binding.issue<0||!Number.isSafeInteger(binding.seat)||binding.seat<0||!/^[\w-]{43}$/.test(binding.token))throw Error('请使用 Eyra Link 当前授权');
 if(binding.issue===0?!['propose','resolve'].includes(action.action):!ALLOWED.has(action.action))throw Error('此操作不在授权范围');
 if(!READS.has(action.action)&&!/^[\w-]{16,80}$/.test(action.request))throw Error('请为此次写入指定唯一 request，重试沿用原编号');
 const response=await fetchImpl(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
   headers:{authorization:'Growth '+binding.token,'x-aieyra-os-client':'1','content-type':'application/json'},
   body:JSON.stringify({...action,seat:binding.seat,issue:binding.issue})});
 const data=await readBoundedJSON(response);
 if(!data||typeof data!=='object'||Array.isArray(data)||!response.ok||!data.ok)throw Error(String(data?.error||'工位暂不可用'));
 return data;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let content='',submitting=false,secretToken='';
 try{
  process.stdin.setEncoding('utf8');
  for await(const chunk of process.stdin){content+=chunk;if(content.length>262144)throw Error('请求内容过大');}
  const {binding,action,root,checkpoint}=JSON.parse(content);
  if(typeof binding?.token==='string'&&binding.token)secretToken=binding.token;
  const call=action=>growthAgent(binding,action);
  let data;
  if(action?.action==='checkpoint'||action?.action==='prepare'){
   const local=await import('./growth-delta.mjs');
   data=action.action==='checkpoint'?await local.checkpoint(root,call,action.task,{isolate:action.isolate===true}):await local.prepare(root,call,checkpoint);
  }else{
   submitting=action?.action==='submit';
   data=await call(action);
  }
  process.stdout.write(JSON.stringify(data)+'\n');
 }catch(e){
  const safeMsg=msg=>secretToken?String(msg).replaceAll(secretToken,'[REDACTED]'):String(msg);
  if(submitting&&(e?.responseParse||e instanceof SyntaxError||e instanceof TypeError||e?.name==='TimeoutError'||e?.name==='AbortError')){
   const reason=(e?.responseParse||e instanceof SyntaxError)?'无法读取回执':e.name==='TimeoutError'?'等待超时':e.name==='AbortError'?'请求中断':'请求未完成';
   console.error(reason+'，提交结果未确认。请先用 agenda 核对原任务的工位、change、digest 和 stage。若需重试，请沿用完整原单及字段顺序。旧回执只确认原稿，本机后续修改需另行核对。');
  }else console.error(e instanceof SyntaxError?'输入必须是包含 binding 与 action 的 JSON':safeMsg(e?.message||'工位请求未完成').slice(0,160));
  process.exitCode=1;
 }
}
