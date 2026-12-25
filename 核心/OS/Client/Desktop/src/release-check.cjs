'use strict';
// AI-CHAIN: settings.main -> desktop.ipc | Read the installed build receipt without touching the live session
const fs=require('node:fs'),crypto=require('node:crypto');
function localRelease({executable,build}={}){
 const running=build?.build_id||'';
 let current,job;
 async function check(){
  if(!executable||!running)return {state:'unknown'};
  const receipt=executable+'.build.json';
  const st=await fs.promises.lstat(receipt);
  if(!st.isFile()||st.size>128*1024)throw Error('构建记录格式异常');
  const before=await fs.promises.readFile(receipt,'utf8'),r=JSON.parse(before.replace(/^\uFEFF/,''));
  if(!/^[a-f0-9]{32}$/i.test(r.build?.build_id)||!/^[a-f0-9]{64}$/i.test(r.binarySHA))throw Error('构建记录不完整');
  const digest=crypto.createHash('sha256');
  for await(const chunk of fs.createReadStream(executable,{highWaterMark:256*1024}))digest.update(chunk);
  if(before!==await fs.promises.readFile(receipt,'utf8'))throw Error('文件正在更新，请重新核对');
  return {state:digest.digest('hex')!==r.binarySHA.toLowerCase()?'damaged':r.build.build_id===running?'current':'restart',
   installed:r.build.build_id,at:new Date().toISOString()};
 }
 return {status:()=>({running,builtAt:build?.built_at,...current}),
  async verify(){
   job??=check().catch(e=>({state:'unknown',reason:e.code?'未找到可读的本机构建记录':e.message})).finally(()=>{job=null;});
   current=await job;return current;
  }};
}
module.exports={localRelease};
