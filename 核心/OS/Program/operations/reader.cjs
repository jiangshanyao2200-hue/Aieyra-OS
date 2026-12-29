'use strict';
// AI-CHAIN: desktop.ipc -> operations.canvas | Project aggregates only | operations | operations.snapshot
const fs=require('node:fs/promises'),{constants:fsc}=require('node:fs'),path=require('node:path');
const {checkPath}=require('../../Contracts/storage/ownership.cjs');
const isUncOrDevicePath=p=>typeof p==='string'&&/^(?:[\\/]{2}|[\\/]\?\?(?:[\\/]|$))/.test(p);
const hasControlOrTraversal=p=>typeof p!=='string'||!p.trim()||/[\x00-\x1f\x7f]/.test(p)||isUncOrDevicePath(p)||p.replaceAll('\\','/').split('/').includes('..');
const samePath=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
const label=(value,limit=70)=>{
 if(typeof value!=='string'||!value||value.length>limit||!/^[a-zA-Z0-9+. /_-]+$/u.test(value))throw Error('数据名称不正确');
 return value;
};
const number=(v,max=1e14)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>max)throw Error('指标超出范围');return v};
const count=v=>{if(!Number.isSafeInteger(v))throw Error('无效的计数');return number(v)};
const names=a=>{if(!Array.isArray(a)||a.length>256)throw Error('目录过大');return a.map(x=>label(x,110))};
function project(data){
 if(data.name!=='New API'||!Array.isArray(data.groups)||data.groups.length>32||!data.groups.length)throw Error('项目格式不正确');
 const seen=new Set();
 const groups=data.groups.map(x=>{
  const name=label(x.name,50),kind=x.kind;
  if(seen.has(name)||!['token','image'].includes(kind))throw Error('分组标识不正确');
  seen.add(name);
  const missing=names(x.missing),drift=names(x.drift);
  if(count(x.matched)+missing.length+drift.length!==count(x.count)||!Array.isArray(x.buckets)||x.buckets.length!==8||x.buckets.map(count).reduce((a,b)=>a+b,0)!==count(x.requests))throw Error('指标未对齐');
  const failures=count(x.failures),lastFailure=count(x.lastFailure),e404=count(x.e404),e502=count(x.e502);
  if(e404+e502>failures||lastFailure>data.at||!!lastFailure!==!!failures)throw Error('异常计数不匹配');
  return {name,failures,lastFailure,e404,e502,rate:number(x.rate,1000),base:number(x.base),cost:x.cost==null?null:number(x.cost),kind,
   matched:x.matched,count:x.count,requests:x.requests,credits:number(x.credits),input:count(x.input),output:count(x.output),cache:count(x.cache),missing,drift,buckets:x.buckets.slice()};
 });
 if(data.at>Date.now()/1000+120||data.quoted>data.at+120)throw Error('快照时间不正确');
 return {name:'New API',groups,at:count(data.at),quoted:count(data.quoted),service:label(data.service,90),partial:!!data.partial,maxBonus:number(data.maxBonus,100)};
}
async function readPortfolio(dir){
 let h;
 try {
  if(hasControlOrTraversal(dir))throw Error('路径异常');
  checkPath(dir);
  const name=path.resolve(dir,'new-api.json');
  if(hasControlOrTraversal(name))throw Error('路径异常');
  checkPath(name);
  const lst=await fs.lstat(name,{bigint:true});
  if(!lst.isFile()||lst.isSymbolicLink()||lst.nlink>1n||lst.size>128n*1024n)throw Error('快照不可用');
  if(!samePath(await fs.realpath(name),name))throw Error('路径异常');
  h=await fs.open(name,fsc.O_RDONLY|(fsc.O_NOFOLLOW||0)|(fsc.O_NONBLOCK||0));
  const stats=await h.stat({bigint:true});
  if(!stats.isFile()||stats.nlink>1n||stats.dev!==lst.dev||stats.ino!==lst.ino||stats.size>128n*1024n)throw Error('快照不可用');
  const maxBytes=128*1024,chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
  for(;;){
   const {bytesRead}=await h.read(buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(!bytesRead)break;
   total+=bytesRead;
   if(total>maxBytes)throw Error('快照不可用');
   chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
  }
  if(BigInt(total)!==stats.size)throw Error('文件变化');
  return {ok:true,data:project(JSON.parse(Buffer.concat(chunks,total).toString('utf8')))};
 }catch(e){return {ok:false,error:e.code==='ENOENT'?'尚未导入本机运营数据':'快照格式异常，请重新采集'};}
 finally{if(h)await h.close().catch(()=>{});}
}
module.exports={readPortfolio,project};
