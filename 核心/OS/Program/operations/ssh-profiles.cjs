'use strict';
// AI-CHAIN: desktop.ipc -> operations.canvas | The native dialog owns the path.
// Read literal direct hosts only. Never use Include, ProxyCommand or a file's
// credentials. The user chooses a key independently in the trusted desktop.
const fs=require('node:fs/promises');
const path=require('node:path');
const {parseSSHConfig}=require('../os/servers/service.cjs');

async function chooseProfiles(pick){
 const selected=await pick({title:'选择项目 SSH 配置文件',properties:['openFile']});
 if(selected.canceled||!selected.filePaths?.length)return {ok:true,cancelled:true,items:[]};
 const file=selected.filePaths[0],max=256*1024;
 const unavailable={ok:false,error:'无法读取本机 SSH 配置，请选择有权限访问的普通 UTF-8 文件（256 KiB 以内）。'};
 if(!path.isAbsolute(file)||file.startsWith('\\\\'))return unavailable;
 try{
  const before=await fs.lstat(file);
  if(!before.isFile()||before.size>max||before.isSymbolicLink())return unavailable;
  const input=await fs.open(file,'r');
  let raw;
  try{
   const after=await input.stat();
   if(!after.isFile()||after.size>max||after.ino!==before.ino||after.dev!==before.dev)return unavailable;
   const buffer=Buffer.alloc(max+1),read=await input.read(buffer,0,max+1,0);
   if(read.bytesRead!==after.size||read.bytesRead>max)return unavailable;
   raw=new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,read.bytesRead));
  }finally{await input.close();}
  if(/-----BEGIN|\0|^\s*(?:include|match|proxyjump|proxycommand|localcommand|remotecommand)\b/im.test(raw))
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
