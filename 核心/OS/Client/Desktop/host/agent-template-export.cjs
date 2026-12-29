// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; MAX; ordinary; exportAgentTemplate
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/agent-template-export.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const MAX=2*1024*1024;
const RESERVED_WIN_SEG=/^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9]|lpt[0-9])$/i;
function isUncOrDevicePath(raw){
 if(typeof raw!=='string')return true;
 const trimmed=raw.trim();
 if(!trimmed||/[\x00-\x1f\x7f]/.test(raw)||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(trimmed)||/^[\\/]\?\?[\\/]/.test(trimmed))return true;
 return trimmed.split(/[\\/]+/).some(seg=>seg&&RESERVED_WIN_SEG.test(seg.split('.')[0].replace(/[ ]+$/,'')));
}
function ordinary(file){
 if(isUncOrDevicePath(file)||String(file).split(/[\\/]+/).some(seg=>seg==='..'))throw Error('导出路径不能为网络共享或设备路径');
 const resolved=path.resolve(file);
 if(isUncOrDevicePath(resolved))throw Error('导出路径不能为网络共享或设备路径');
 let deepest='';
 for(let p=resolved;;p=path.dirname(p)){
  let st;try{st=fs.lstatSync(p,{bigint:true});}catch(e){if(e.code!=='ENOENT')throw e;}
  if(st){
   if(st.isSymbolicLink()||st.isFile()&&st.nlink!==1n)throw Error('导出路径不能经过链接');
   if(!deepest)deepest=p;
  }
  if(path.dirname(p)===p)break;
 }
 if(deepest){
  const real=fs.realpathSync(deepest);
  const norm=v=>process.platform==='win32'?path.resolve(v).toLowerCase():path.resolve(v);
  if(norm(real)!==norm(deepest))throw Error('导出路径不能经过链接');
 }
}
async function exportAgentTemplate({core,dialog,parent,id}){
 const out=await core('workspace.agents',{action:'export',id});
 if(!out||typeof out.filename!=='string'||!/^[a-z0-9_.+-]+\.zip$/.test(out.filename)||out.filename.length>240||typeof out.archive!=='string'||out.archive.length>Math.ceil(MAX/3)*4)throw Error('公开模板回执无效');
 const bytes=Buffer.from(out.archive,'base64');
 if(bytes.length>MAX||bytes.toString('base64')!==out.archive||crypto.createHash('sha256').update(bytes).digest('hex')!==out.sha256)throw Error('公开模板校验失败');
 const picked=await dialog.showSaveDialog(parent,{title:'导出公开模板',defaultPath:out.filename,filters:[{name:'Agent 模板',extensions:['zip']}],properties:['showOverwriteConfirmation']});
 if(picked.canceled||!picked.filePath)return {ok:true,cancelled:true};
 ordinary(picked.filePath);
 const target=path.resolve(picked.filePath);
 const temp=path.join(path.dirname(target),'.agent-export-'+crypto.randomUUID()+'.tmp');let handle;
 try{
  handle=await fs.promises.open(temp,'wx',0o600);await handle.writeFile(bytes);await handle.sync();await handle.close();handle=null;
  ordinary(target);await fs.promises.rename(temp,target);
 }finally{if(handle)await handle.close().catch(()=>{});await fs.promises.rm(temp,{force:true}).catch(()=>{});}
 return {ok:true,package:out.package,sha256:out.sha256,filename:path.basename(target)};
}
module.exports={exportAgentTemplate};
