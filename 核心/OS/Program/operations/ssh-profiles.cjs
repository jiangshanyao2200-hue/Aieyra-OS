'use strict';
// AI-CHAIN: desktop.ipc -> operations.canvas | The native dialog owns the path.
// Read literal direct hosts only. Never use Include, ProxyCommand or a file's
// credentials. The user chooses a key independently in the trusted desktop.
const fs=require('node:fs/promises');
const {constants:fsConstants}=require('node:fs');
const path=require('node:path');
const {checkPath}=require('../../Contracts/storage/ownership.cjs');
const {parseSSHConfig}=require('../os/servers/service.cjs');

async function chooseProfiles(pick){
 const selected=await pick({title:'选择项目 SSH 配置文件',properties:['openFile']});
 if(selected.canceled||!selected.filePaths?.length)return {ok:true,cancelled:true,items:[]};
 const file=selected.filePaths[0],max=256*1024;
 const unavailable={ok:false,error:'无法读取本机 SSH 配置，请选择有权限访问的普通 UTF-8 文件（256 KiB 以内）。'};
 if(typeof file!=='string'||!file.trim()||/[\x00-\x1f\x7f]/.test(file)||!path.isAbsolute(file)||/^(?:[\\/]{2}|[\\/]\?\?(?:[\\/]|$))/.test(file)||file.replaceAll('\\','/').split('/').includes('..'))return unavailable;
 try{
  checkPath(file);
  const before=await fs.lstat(file,{bigint:true});
  if(!before.isFile()||before.nlink>1n||before.size>BigInt(max)||before.isSymbolicLink())return unavailable;
  const input=await fs.open(file,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0)|(fsConstants.O_NONBLOCK||0));
  let raw;
  try{
   const after=await input.stat({bigint:true});
   if(!after.isFile()||after.nlink>1n||after.size>BigInt(max)||after.ino!==before.ino||after.dev!==before.dev)return unavailable;
   const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,max+1));
   for(;;){
    const {bytesRead}=await input.read(buf,0,Math.min(buf.length,max+1-total),null);
    if(!bytesRead)break;
    total+=bytesRead;
    if(total>max)return unavailable;
    chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
   }
   if(BigInt(total)!==after.size)return unavailable;
   raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,total));
  }finally{await input.close();}
  if(/-----BEGIN|\0|^\s*(?:include|match|proxyjump|proxycommand|localcommand|remotecommand|knownhostscommand|permitlocalcommand)\b/im.test(raw))
   return {ok:false,error:'此文件含密钥、跳板或动态配置。请另选仅含直连主机的配置，或手动添加。'};
  const rows=parseSSHConfig(raw),items=[];
  for(const {alias,host,user,port,key_path} of rows){
   if(!/^[\p{L}\p{N}_.-]{1,60}$/u.test(alias)||!/^[a-zA-Z0-9_:.%-]{1,255}$/.test(host)||
     user&&!/^[\p{L}\p{N}_-]{1,80}$/u.test(user)||!Number.isInteger(port)||port<=0||port>65535)continue;
   items.push({alias,host,user,port,needsKey:!!key_path});
   if(items.length===100)break;
  }
  return {ok:true,items};
 }catch{return unavailable;}
}
module.exports={chooseProfiles};
