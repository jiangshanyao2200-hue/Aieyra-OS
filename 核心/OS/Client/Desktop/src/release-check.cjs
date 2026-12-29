'use strict';
// AI-CHAIN: settings.main -> desktop.ipc | Read the installed build receipt without touching the live session
const fs=require('node:fs'),crypto=require('node:crypto');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');

const MAX_RECEIPT_BYTES=128*1024;
const MAX_EXECUTABLE_BYTES=512*1024*1024;
const OPEN_FLAGS=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0);

async function readBoundedRegularUtf8(file,maxBytes){
 checkPath(file);
 const lst=await fs.promises.lstat(file,{bigint:true});
 if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n||lst.size>BigInt(maxBytes))throw Error('构建记录格式异常');
 const fh=await fs.promises.open(file,OPEN_FLAGS);
 try{
  const fst=await fh.stat({bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.size>BigInt(maxBytes))throw Error('构建记录格式异常');
  if(lst.ino&&fst.ino&&(lst.ino!==fst.ino||lst.dev!==fst.dev))throw Error('文件正在更新，请重新核对');
  const chunks=[];
  let total=0;
  const buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
  for(;;){
   const {bytesRead}=await fh.read(buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(bytesRead<=0)break;
   total+=bytesRead;
   if(total>maxBytes)throw Error('构建记录格式异常');
   chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
  }
  return Buffer.concat(chunks,total).toString('utf8');
 }finally{
  await fh.close().catch(()=>{});
 }
}

async function hashBoundedRegularFile(file,maxBytes){
 checkPath(file);
 const lst=await fs.promises.lstat(file,{bigint:true});
 if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n||lst.size>BigInt(maxBytes))throw Error('主程序文件状态异常');
 const fh=await fs.promises.open(file,OPEN_FLAGS);
 try{
  const fst=await fh.stat({bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.size>BigInt(maxBytes))throw Error('主程序文件状态异常');
  if(lst.ino&&fst.ino&&(lst.ino!==fst.ino||lst.dev!==fst.dev))throw Error('文件正在更新，请重新核对');
  const digest=crypto.createHash('sha256');
  const buf=Buffer.allocUnsafe(256*1024);
  let total=0;
  for(;;){
   const {bytesRead}=await fh.read(buf,0,buf.length,null);
   if(bytesRead<=0)break;
   total+=bytesRead;
   if(total>maxBytes)throw Error('主程序文件体积异常');
   digest.update(buf.subarray(0,bytesRead));
  }
  return digest.digest('hex');
 }finally{
  await fh.close().catch(()=>{});
 }
}

function localRelease({executable,build}={}){
 const running=build?.build_id||'';
 let current,job;
 async function check(){
  if(!executable||!running)return {state:'unknown'};
  const receipt=executable+'.build.json';
  const before=await readBoundedRegularUtf8(receipt,MAX_RECEIPT_BYTES);
  const r=JSON.parse(before.replace(/^\uFEFF/,''));
  if(!/^[a-f0-9]{32}$/i.test(r?.build?.build_id)||!/^[a-f0-9]{64}$/i.test(r?.binarySHA))throw Error('构建记录不完整');
  const sha=await hashBoundedRegularFile(executable,MAX_EXECUTABLE_BYTES);
  if(before!==await readBoundedRegularUtf8(receipt,MAX_RECEIPT_BYTES))throw Error('文件正在更新，请重新核对');
  return {state:sha!==r.binarySHA.toLowerCase()?'damaged':r.build.build_id.toLowerCase()===running.toLowerCase()?'current':'restart',
   installed:r.build.build_id,at:new Date().toISOString()};
 }
 return {status:()=>({running,builtAt:build?.built_at,...current}),
  async verify(){
   job??=check().catch(e=>({state:'unknown',reason:e.code?'未找到可读的本机构建记录':e.message})).finally(()=>{job=null;});
   current=await job;return current;
  }};
}
module.exports={localRelease};
