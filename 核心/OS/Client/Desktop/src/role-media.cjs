'use strict';
// AI-CHAIN: api.models -> desktop.ipc | Shared per-contact media selection for Settings and Sera | models | models.controls
const fs=require('node:fs'),path=require('node:path');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
const OPEN_NOFOLLOW_RDONLY=(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0)|(fs.constants?.O_NONBLOCK||0);
const MAX_CONTACT_BYTES=1024*1024;
function readOrdinaryContactJSON(full){
 const st=fs.lstatSync(full,{bigint:true});
 if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n||st.size<=0n||st.size>BigInt(MAX_CONTACT_BYTES))return null;
 const fd=fs.openSync(full,OPEN_NOFOLLOW_RDONLY);
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.size<=0n||fst.size>BigInt(MAX_CONTACT_BYTES)||(st.ino!==0n&&fst.ino!==0n&&(fst.dev!==st.dev||fst.ino!==st.ino)))return null;
  const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,Number(fst.size)+1));
  let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,MAX_CONTACT_BYTES+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>MAX_CONTACT_BYTES)return null;
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
 }finally{fs.closeSync(fd);}
}
const artist='artist-default',kinds=['image','video'];
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const validID=id=>typeof id==='string'&&(id===artist||/^[a-f\d]{32}$/.test(id));
const validChoice=c=>object(c)&&['follow','custom','off'].includes(c.mode)&&
 (c.mode==='custom'?Object.keys(c).length===2&&typeof c.profile_id==='string'&&c.profile_id.trim()===c.profile_id&&c.profile_id.length>0&&c.profile_id.length<=200:Object.keys(c).length===1);
function validate(table){
 if(table===undefined)return;
 if(!object(table))throw Error('role_media 必须为对象');
 for(const [id,overrides] of Object.entries(table)){
  if(!validID(id)||!object(overrides)||Object.entries(overrides).some(([k,v])=>!kinds.includes(k)||!validChoice(v)))throw Error('角色媒体配置无效');
 }
}
function contacts(file){
 const rows=[{id:'eyra',name:'Eyra',program:'eyra',inherits:false},{id:artist,name:'Iris · 画布绘图专家',program:artist,inherits:true}];
 if(!file)return rows;
 const dir=path.join(require('./paths.cjs').privatePath(file,'conversations'),'contacts');
 try{checkPath(dir);}catch{return rows;}
 let dirStat;
 try{dirStat=fs.lstatSync(dir,{bigint:true});}catch(e){if(e.code==='ENOENT')return rows;throw e;}
 if(dirStat.isSymbolicLink()||!dirStat.isDirectory())return rows;
 let files;
 try{files=fs.readdirSync(dir,{withFileTypes:true});}catch(e){if(e.code==='ENOENT')return rows;throw e;}
 for(const ent of files){
  if(ent.isSymbolicLink()||!ent.isFile()||!/^([a-f\d]{32})\.json$/.test(ent.name))continue;
  const id=ent.name.slice(0,-5);
  try{
   const c=readOrdinaryContactJSON(path.join(dir,ent.name));
   if(!c||typeof c!=='object'||Array.isArray(c)||c.deleted||c.builtin==='eyra'||(!c.program&&!c.name))continue;
   rows.push({id,name:String(c.name||c.program).slice(0,90),program:c.program||'',inherits:!c.defaults?.model_id});
  }catch{} // A damaged or concurrently removed contact cannot receive a write.
 }
 return rows;
}
function contact(file,id){
 const row=contacts(file).find(r=>r.id===id);
 if(!row)throw Error('角色不存在或已删除，请重新读取角色清单');
 return row;
}
function primary(s,kind){return kind==='image'?s.image_profiles?.[0]||'':s.video_profile||'';}
function selections(s,role){
 const values={};
 const row=s.role_media&&Object.hasOwn(s.role_media,role.id)?s.role_media[role.id]:null;
 for(const kind of kinds){
  const id=primary(s,kind);
  values[kind]=role.id==='eyra'?(id?{mode:'custom',profile_id:id}:{mode:'off'}):(row&&Object.hasOwn(row,kind)?row[kind]:null);
 }
 return values;
}
function describe(s,role){
 const own=selections(s,role),effective={};
 for(const kind of kinds){
  const choice=own[kind]||{mode:role.inherits?'follow':'off'};
  const id=choice.mode==='follow'?primary(s,kind):choice.profile_id||'';
  const m=s.api_profiles?.find(x=>x.id===id),c=m&&s.provider_connections?.find(x=>x.id===m.connection_id);
  const state=!id?'unconfigured':!m?'missing':m.enabled===false||c?.enabled===false?'disabled':'selected';
  effective[kind]={mode:choice.mode,source:choice.mode==='follow'?'eyra':role.id,implicit:!own[kind],profile_id:id,state};
 }
 return {...role,effective};
}
function merge(s,role,patch){
 if(!object(patch)||!Object.keys(patch).length)throw Error('请选择要修改的媒体连接');
 const out=selections(s,role);
 for(const [kind,value] of Object.entries(patch)){
  if(!kinds.includes(kind))throw Error('媒体类型只能是 image 或 video');
  if(role.id===artist&&kind==='video'&&value!==null)throw Error('画布绘图专家仅配置图片');
  if(value===null&&role.id!=='eyra'){out[kind]=null;continue;}
  if(!validChoice(value)||role.id==='eyra'&&value.mode==='follow')throw Error('请选择跟随 Eyra、自定义模型或未配置');
  if(value.mode==='custom'){
   const profile=s.api_profiles?.find(x=>x.id===value.profile_id&&x.enabled!==false);
   if(!profile||s.provider_connections?.some(x=>x.id===profile.connection_id&&x.enabled===false))throw Error('目标模型不存在或未启用');
  }
  out[kind]=value;
 }
 return out;
}
function assign(s,role,selection){
 if(role.id==='eyra'){
  s.image_profiles=selection.image?.profile_id?[selection.image.profile_id]:[];
  s.video_profile=selection.video?.profile_id||'';
  s.image_generation_enabled=!!s.image_profiles.length;
 }else{
  if(!validID(role.id))throw Error('角色标识无效');
  const own=Object.fromEntries(Object.entries(selection).filter(([,v])=>v!==null));
  const table={...s.role_media};
  if(Object.keys(own).length)table[role.id]=own;else delete table[role.id];
  validate(table);s.role_media=table;
 }
 return s;
}
module.exports={validate,contacts,contact,describe,selections,merge,assign};
