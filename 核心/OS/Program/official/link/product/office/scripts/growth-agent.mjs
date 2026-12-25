// 从标准输入读取授权与操作。命令行参数、标准输出、错误日志均不回显接入凭证。
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const official=createRequire(import.meta.url)('../../../../../../Contracts/official-services.json');
const ALLOWED=new Set(['agenda','directory','peers','peer_send','discuss','feedback','claim','work','source','submit']);
const READS=new Set(['agenda','directory','peers','source']);
export async function growthAgent(binding,action,{fetchImpl=fetch}={}){
 const endpoint=official.updates+'/api/v1/growth/agent';
 if(binding?.endpoint!==endpoint||!Number.isSafeInteger(binding.issue)||!Number.isSafeInteger(binding.seat)||!/^[\w-]{43}$/.test(binding.token))throw Error('请使用 Eyra Link 当前授权');
 if(binding.issue===0?!['propose','resolve'].includes(action?.action):!ALLOWED.has(action?.action))throw Error('此操作不在授权范围');
 if(!READS.has(action.action)&&!/^[\w-]{16,80}$/.test(action.request))throw Error('请为此次写入指定唯一 request，重试沿用原编号');
 const response=await fetchImpl(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
   headers:{authorization:'Growth '+binding.token,'x-aieyra-os-client':'1','content-type':'application/json'},
   body:JSON.stringify({...action,seat:binding.seat,issue:binding.issue})});
 const data=await response.json();
 if(!response.ok||!data.ok)throw Error(data.error||'工位暂不可用');
 return data;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let content='',submitting=false;
 try{
  process.stdin.setEncoding('utf8');
  for await(const chunk of process.stdin){content+=chunk;if(content.length>262144)throw Error('请求内容过大');}
  const {binding,action,root,checkpoint}=JSON.parse(content);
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
  if(submitting&&(e instanceof SyntaxError||e instanceof TypeError||e?.name==='TimeoutError'||e?.name==='AbortError')){
   const reason=e instanceof SyntaxError?'无法读取回执':e.name==='TimeoutError'?'等待超时':e.name==='AbortError'?'请求中断':'请求未完成';
   console.error(reason+'，提交结果未确认。请先用 agenda 核对原任务的工位、change、digest 和 stage。若需重试，请沿用完整原单及字段顺序。旧回执只确认原稿，本机后续修改需另行核对。');
  }else console.error(e instanceof SyntaxError?'输入必须是包含 binding 与 action 的 JSON':String(e.message||'工位请求未完成').slice(0,160));
  process.exitCode=1;
 }
}
