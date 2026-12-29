'use strict';
// The host injects SSH, credential storage and native file selection. The
// program owns its native page and SSH actions. Secrets stay on the trusted host.
const fs=require('node:fs');
const fsp=require('node:fs/promises');
const path=require('node:path');
const {createServers}=require('./service.cjs');
const MAX_AVATAR_BYTES=16*1024*1024;
const isUncOrDevicePath=p=>typeof p==='string'&&/^[\\/]{2}/.test(p);
function detectAvatarKind(bytes){
 if(bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])))return 'png';
 if(bytes.length>=12&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'jpeg';
 if(bytes.length>=12&&bytes.subarray(0,4).toString('latin1')==='RIFF'&&bytes.subarray(8,12).toString('latin1')==='WEBP')return 'webp';
 return '';
}
async function readAvatarFile(file){
 if(typeof file!=='string'||!file||file.includes('\0')||!path.isAbsolute(file)||isUncOrDevicePath(file))throw Error('请选择本机普通图片文件');
 const lstat=await fsp.lstat(file,{bigint:true});
 if(lstat.isSymbolicLink()||!lstat.isFile())throw Error('请选择普通图片文件');
 if(lstat.size>BigInt(MAX_AVATAR_BYTES))throw Error('图片太大，最多 16 MB');
 const handle=await fsp.open(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
 try{
  const fstat=await handle.stat({bigint:true});
  if(!fstat.isFile()||fstat.dev!==lstat.dev||fstat.ino!==lstat.ino)throw Error('请选择普通图片文件');
  if(fstat.size>BigInt(MAX_AVATAR_BYTES))throw Error('图片太大，最多 16 MB');
  const chunks=[];let total=0;const buf=Buffer.alloc(65536);
  while(true){
   const {bytesRead}=await handle.read(buf,0,buf.length,null);
   if(!bytesRead)break;
   total+=bytesRead;
   if(total>MAX_AVATAR_BYTES)throw Error('图片太大，最多 16 MB');
   chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
  }
  return Buffer.concat(chunks,total);
 }finally{await handle.close();}
}
function createServersProgram({pickImage,randomAvatar,...options}){
 const service=createServers(options);let closed=false,lifecycle=0;const imageEpoch=new Map();
 const invalidate=id=>{const value=(imageEpoch.get(id)||0)+1;imageEpoch.set(id,value);return value;};
 const suspend=()=>{lifecycle++;imageEpoch.clear();service.suspend();};
 return {...service,suspend,close(){if(closed)return;closed=true;suspend();service.close();},async user(p={},owner){
  if(closed)throw Error('服务器页面已关闭');
  const own=lifecycle;
  let ticket=null;
  if(['image_pick','image_data','image_clear','remove'].includes(p.action))ticket=invalidate(p.id);
  if(p.action==='image_random'){
   if(!randomAvatar)throw Error('头像库暂不可用');
   ticket=invalidate(p.id);await service.call({action:'list'}).then(r=>{if(!r.servers.some(s=>s.id===p.id))throw Error('服务器已移除');});
   const data=await randomAvatar();if(closed||lifecycle!==own||imageEpoch.get(p.id)!==ticket)throw Error('头像选择已变化，请重新操作');
   return service.call({action:'image_data',id:p.id,data},owner);
  }
  if(p.action==='image_pick'){
   const picked=await pickImage();
   if(closed||lifecycle!==own||imageEpoch.get(p.id)!==ticket)throw Error('头像选择已变化，请重新操作');
   if(picked.canceled||!picked.filePaths?.[0])return {ok:true,cancelled:true};
   const bytes=await readAvatarFile(picked.filePaths[0]);
   if(closed||lifecycle!==own||imageEpoch.get(p.id)!==ticket)throw Error('头像选择已变化，请重新操作');
   const kind=detectAvatarKind(bytes);
   if(!kind)throw Error('只支持 PNG、JPG 和 WebP');
   return {ok:true,source:'data:image/'+kind+';base64,'+bytes.toString('base64')};
  }
  const result=await service.call(p,owner);
  if(p.action==='remove')imageEpoch.delete(p.id);
  return result;
 }};
}
module.exports={createServersProgram};
