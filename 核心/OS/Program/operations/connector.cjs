'use strict';
// AI-CHAIN: desktop.ipc -> operations.canvas | The host consumes one approved intent. No endpoint, response body or secret is sent to the agent.
const https=require('node:https');
const {randomUUID}=require('node:crypto');

function mappedRows(data,feed){
 const select=(object,path)=>path.split('.').reduce((v,k)=>v&&typeof v==='object'&&Object.hasOwn(v,k)?v[k]:undefined,object);
 const rows=feed.path?select(data,feed.path):data;
 if(!Array.isArray(rows)||rows.length>1000)throw Error('接口应返回最多 1000 条记录。请检查列表路径或先分页汇总。');
 return rows.map((record,i)=>feed.keys.map(k=>{
  const v=select(record,k);
  if(v===undefined||typeof v==='object'&&v!==null||typeof v==='number'&&(!Number.isFinite(v)||Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error('第 '+(i+1)+' 行无法读取 '+k+'，请检查字段映射或将长编号作为字符串传输。');
  return v==null?'':String(v);
 }));
}
function mappedBody(keys,row){
 // Use the same dotted paths for reads and writes. Competing destinations
 // must fail before a confirmation can be consumed.
 const out=Object.create(null);
 for(const [i,path] of keys.entries()){
  const parts=path.split('.');
  let obj=out;
  for(const [pos,k] of parts.entries()){
   if(!k||['__proto__','prototype','constructor'].includes(k))throw Error('请检查提交字段。');
   const exists=Object.hasOwn(obj,k);
   if(pos===parts.length-1){
    if(exists||typeof row[i]!=='string')throw Error('请检查提交字段与数据。');
    obj[k]=row[i];
   }else{
    if(exists&&typeof obj[k]!=='object')throw Error('请检查提交字段，路径存在冲突。');
    obj=obj[k]??=Object.create(null);
   }
  }
 }
 return JSON.stringify(out);
}
function target(origin,endpoint){
 let url;
 try{url=new URL(origin);}catch{throw Error('请输入完整的 HTTPS 平台地址');}
 if(url.protocol!=='https:'||url.username||url.password||url.hash||url.search||url.pathname!=='/'||
  !/^\/[\w./~-]{0,239}$/.test(endpoint)||endpoint.includes('//')||endpoint.includes('..'))throw Error('主机只需填写 HTTPS 域名与端口，接口请使用相对路径。');
 const address=new URL(endpoint,url);
 if(address.origin!==url.origin)throw Error('接口与目标平台不符');
 return address;
}
function transport(url,method,token,body,receipt){
 return new Promise((resolve,reject)=>{
  const headers={Accept:'application/json','Accept-Encoding':'identity'};
  if(token)headers.Authorization='Bearer '+token;
  if(body){headers['Content-Type']='application/json';headers['Idempotency-Key']=receipt;}
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  const req=https.request(url,{method,headers,signal:controller.signal,agent:false,rejectUnauthorized:true},res=>{
   const bytes=[];let size=0;
   res.on('data',chunk=>{size+=chunk.length;if(size>1024*1024){controller.abort();return;}bytes.push(chunk);});
   res.on('error',reject);
   res.on('end',()=>{if(res.complete&&size<=1024*1024)resolve({status:res.statusCode,text:Buffer.concat(bytes).toString('utf8')});else reject(Error('响应不完整'));});
  });
  req.on('error',reject);req.on('close',()=>clearTimeout(timeout));req.end(body||undefined);
 });
}
async function exchange(req,{canvas,confirm,send=transport}){
 let consumed=false,method,receipt;
 try{
  const {project_id,widget_id,revision}=req;
  const {board}=await canvas({action:'read'});
  const project=board?.projects.find(p=>p.id===project_id),w=project?.widgets.find(w=>w.id===widget_id);
  const pending=w?.pending,m=w?.module,feed=m?.feed,act=m?.actions?.find(a=>a.id===pending?.id);
  if(!pending||!act||!feed||!['refresh','submit'].includes(act.op)||board.revision!==revision)throw Error('请求与当前区块不一致，请重新打开确认。');
  const write=act.op==='submit';
  method=write?'POST':'GET';
  const url=target(req.origin,write?feed.write:feed.read);
  const token=req.token||'';
  if(typeof token!=='string'||token.length>4096||/[^\x21-\x7e]/.test(token))throw Error('请检查本次令牌，勿带空格或换行。');
  const row=m.rows?.[pending.row];
  if(write&&!row)throw Error('待提交行已不存在');
  const body=write?mappedBody(feed.keys,row):'';
  if(write&&Buffer.byteLength(body)>3800)throw Error('单行过长，无法完整显示确认内容，请减少字段。');
  const decision=await confirm({type:write?'warning':'question',buttons:['取消',write?'确认提交':'读取并更新'],cancelId:0,defaultId:0,
   title:'运营 · '+feed.name,message:project.name+' / '+w.title+' · '+act.label,
   detail:method+' '+url.href+'\n\n'+(write?body:'用接口返回的 '+feed.keys.join('、')+' 替换本区块数据。可切回上一版。')+(token?'\n本次使用 Bearer 令牌。':'')});
  if(decision?.response!==1)return {ok:false,cancelled:true,error:'已取消，没有请求平台。'};
  // Commit the consumed revision BEFORE I/O. A stale dialog or double click
  // cannot repeat a remote write, including after a timeout.
  receipt=randomUUID();
  const after=await canvas({action:'resolve_action',project_id,widget_id,revision,action_id:act.id});
  if(!after?.ok||after.board?.revision!==revision+1)throw Error('画布已更新，未发送请求');
  consumed=true;
  const response=await send(url,method,token,body,receipt);
  if(response.status<200||response.status>=300)return {ok:false,consumed,receipt,error:'平台返回 HTTP '+response.status+'，未自动重试。'+(write?'请在平台核对记录。':'原数据已保留。')};
  if(write)return {ok:true,consumed,receipt,message:'平台返回 HTTP '+response.status+'。请核对业务结果。'};
  let data;
  try{data=JSON.parse(response.text);}catch{throw Error('平台未返回有效 JSON');}
  const rows=mappedRows(data,feed);
  const result=await canvas({action:'replace_rows',project_id,widget_id,revision:revision+1,rows});
  if(!result?.ok)throw Error('读取期间数据发生变动，未覆盖画布');
  return {ok:true,consumed,receipt,message:'已更新 '+rows.length+' 条记录'};
 }catch(e){
  const generic=consumed&&method==='POST'?'提交结果未知，请按回执核对平台，不要重复提交。':'请求未完成，保留原数据。请检查网络、映射与画布版本。';
  return {ok:false,consumed,receipt,error:!consumed&&/^(请求与|请输入|主机只|接口与|请检查|待提交|单行|画布已)/.test(e.message)?e.message:
   consumed&&method==='GET'&&/^(第 \d+ 行无法读取|接口应返回|平台未返回)/.test(e.message)?e.message:generic};
 }
}
module.exports={exchange,mappedRows,target};
