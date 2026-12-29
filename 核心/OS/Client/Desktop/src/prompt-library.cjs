// <AI-CHAIN v1>
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: settings.main -> desktop.ipc | builtinRole | prompt_library
// Regions: createPromptLibrary; read; update; archive
// </AI-CHAIN>
'use strict';

const path=require('node:path'),fs=require('node:fs'),{createHash,randomUUID}=require('node:crypto');
const paths=require('./paths.cjs'),cfg=require('./config.cjs');
const {inspectJson,atomicWriteJson}=require('../host/json-storage.cjs');
const {PROMPT_LAYERS}=require('../ui/prompt-sections.mjs');
const sections=new Set(PROMPT_LAYERS.map(s=>s.id));
const roles=new Set(['eyra','cota','vaya','contact']);
const fields=new Set(['action','op','builtin','section','contact_id','prompt_directory','library_scope','id','version','name','text']);
const maxText=2<<20,maxBytes=16<<20,historyLimit=30,templateLimit=100;
const key=parts=>createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const textOK=s=>typeof s==='string'&&s.isWellFormed()&&Buffer.byteLength(s)<=maxText;
const nameOK=s=>typeof s==='string'&&s.length>0&&s.length<=48&&s.trim()===s&&s.isWellFormed()&&!/[\x00-\x1f\x7f]/.test(s);
const uuid=s=>typeof s==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(s);

function read(slot){
 const snap=inspectJson(slot.file,{maxBytes});
 if(snap.status==='missing')return {items:[],sha:null};
 const d=snap.value,ids=new Set();
 if(snap.status!=='valid'||d?.schema!==1||d.key!==slot.key||!Array.isArray(d.items)||
    d.items.length>(slot.templates?templateLimit:historyLimit)||
    !d.items.every(row=>{
     if(!row||!uuid(row.id)||ids.has(row.id)||!Number.isSafeInteger(row.at)||row.at<0||!textOK(row.text))return false;
     ids.add(row.id);
     const allowed=slot.templates?['id','version','at','name','text']:['id','at','text'];
     if(Object.keys(row).some(k=>!allowed.includes(k)))return false;
     return !slot.templates||uuid(row.version)&&nameOK(row.name)&&!!row.text.trim();
    }))throw Error('提示词库无法读取，原文件已保留');
 return {items:d.items,sha:snap.sha256};
}
function write(slot,items,expectedInputSha256){
 const doc={schema:1,key:slot.key,items};
 return atomicWriteJson(slot.file,doc,{space:0,maxBytes,expectedInputSha256}).outputSha256;
}
function update(slot,mutate,written){
 return cfg.withWriteLock(slot.file,undefined,()=>{
  const before=read(slot),items=mutate(before.items,before.sha);
  if(items===before.items)return items;
  const version=write(slot,items,before.sha);
  // A later failure in the same role/profile transaction must roll back this
  // revision too. Never overwrite a different writer's intervening changes.
  if(written)written.push({title:'提示词历史',restore:()=>cfg.withWriteLock(slot.file,undefined,()=>write(slot,before.items,version))});
  return items;
 });
}
function archive(slot,text,written){
 if(!textOK(text))throw Error('提示词历史内容无效');
 return update(slot,items=>{
  if(items[0]?.text===text)return items;
  const next=[{id:randomUUID(),at:Date.now(),text},...items.slice(0,historyLimit-1)];
  // Bound both count and encoded disk size, including JSON escaping.
  let remaining=maxBytes-256;
  for(let i=0;i<next.length;i++){
   remaining-=Buffer.byteLength(JSON.stringify(next[i]))+1;
   if(remaining<0)return next.slice(0,i);
  }
  return next;
 },written);
}
function changeTemplate(slot,p){
 return update(slot,items=>{
  const create=p.op==='put'&&p.id===undefined;
  const index=create?-1:items.findIndex(r=>r.id===p.id);
  if(create?p.version!==undefined:index<0||items[index].version!==p.version)throw Error('模板已变化，请重新打开模板列表');
  const rest=items.filter((_,i)=>i!==index);
  if(p.op==='delete')return rest;
  const name=typeof p.name==='string'?p.name.trim():'';
  if(!nameOK(name))throw Error('请填写不超过 48 个字符的模板名称');
  if(!textOK(p.text)||!p.text.trim())throw Error('请填写模板正文，最多 2 MiB');
  if(rest.some(r=>r.name===name))throw Error('本分区已有同名模板');
  if(rest.length>=templateLimit)throw Error('每个分区最多保留 100 个模板');
  const result=[{id:create?randomUUID():p.id,version:randomUUID(),at:Date.now(),name,text:p.text},...rest];
  if(Buffer.byteLength(JSON.stringify(result))>maxBytes-256)throw Error('本分区模板合计超过 16 MiB');
  return result;
 });
}

// The host supplies the account identity on every call. User text and contact
// identifiers are never path components, settings payloads or model inputs.
function createPromptLibrary(config,accountId,eyraRows){
 const base=path.join(paths.privatePath(config,'settings_revisions'),'prompt-library');
 const identity=paths.profile(config).id||path.resolve(config);
 const local=key([identity,'local']);
 function scope(expected){
  const user=accountId();
  const current=user==null||user===''?local:key([identity,'account',String(user)]);
  if(expected!==undefined&&expected!==current)throw Error('账号已切换，请重新打开提示词');
  return current;
 }
 function slot(owner,section,role,subject){
  const templates=role===undefined;
  const id=key(templates?[owner,section,'templates']:[owner,section,'history',role,subject]);
  return {file:path.join(base,id+'.json'),key:id,templates};
 }
 function subjectFor(p){
  if(!roles.has(p.builtin))throw Error('未知提示词角色');
  if(p.builtin!=='eyra'&&p.prompt_directory!=null)throw Error('提示词角色与目录不匹配');
  if(p.builtin==='contact'){
   const id=p.contact_id??'';
   if(typeof id!=='string'||(id&&!/^[a-zA-Z0-9_.:-]{1,128}$/.test(id)))throw Error('联系人编号无效');
   return id;
  }
  if(p.contact_id)throw Error('提示词角色与联系人不匹配');
  if(p.builtin!=='eyra')return '';
  const dir=paths.resolvePromptDir(cfg.load(config).settings.prompt_dir);
  if(p.prompt_directory!=null&&p.prompt_directory!==dir)throw Error('提示词目录已变化，请重新读取');
  return dir;
 }
 function legacy(row,dir){
  if(!row||row.previous===undefined)return [];
  const at=Math.trunc(fs.statSync(path.join(dir,'Eyra.sections.json')).mtimeMs);
  return [{id:randomUUID(),at,text:row.previous}];
 }
 function call(p){
  if(Object.keys(p).some(k=>!fields.has(k)))throw Error('提示词库参数无效');
  const owner=scope(p.library_scope);
  const result={ok:true,library_scope:owner};
  if(p.op==='scope')return result;
  if(!sections.has(p.section)||p.builtin==='eyra'&&p.section==='thinking')throw Error('未知提示词分区');
  const subject=subjectFor(p),templates=slot(owner,p.section);
  const history=p.builtin==='contact'&&!subject?null:slot(owner,p.section,p.builtin,subject);
  if(p.op==='record'){
   if(!history||p.builtin!=='contact'||!textOK(p.text)||Buffer.byteLength(p.text)>32768)throw Error('联系人提示词历史无效');
   result.templates=read(templates).items;
   result.history=archive(history,p.text);
  }else{
   if(!['list','put','delete'].includes(p.op))throw Error('提示词库操作无效');
   const saved=history&&read(history);
   result.history=saved?.items||[];
   if(owner===local&&p.builtin==='eyra'&&!saved.sha)result.history=legacy(eyraRows().find(r=>r.id===p.section),subject);
   result.templates=p.op==='list'?read(templates).items:changeTemplate(templates,p);
  }
  return result;
 }
 function prepare(p,rows,changes){
  const owner=scope(p.library_scope),subject=subjectFor(p),pending=[];
  for(const change of changes){
   const row=rows.find(r=>r.id===change.id);
   if(change.text===row.text)continue;
   // The old previous field is profile-wide. Seal each local section before
   // its first managed write so logout cannot expose a signed-in revision.
   if(p.builtin==='eyra'){
    const offline=slot(local,row.id,'eyra',subject);
    update(offline,(items,sha)=>sha?items:legacy(row,subject));
   }
   pending.push({target:slot(owner,row.id,p.builtin,subject),text:row.text});
  }
  return written=>{for(const item of pending)archive(item.target,item.text,written);};
 }
 return {scope,call,prepare};
}
module.exports={createPromptLibrary};
