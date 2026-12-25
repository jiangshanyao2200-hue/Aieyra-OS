'use strict';
// AI-CHAIN: settings.main -> desktop.ipc | builtinRole 读写三段提示词及旧档快照
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {isUtf8}=require('node:buffer');
const cfg=require('./config.cjs');
const {promptSections}=require('../ui/prompt-sections.mjs');
const titles={self:'人格',work:'工作',boundary:'安全'};
const ids=Object.keys(titles),limit=2<<20,cap=16<<20;
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const clean=x=>x.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim().replace(/^(?:<!--[\s\S]*?-->\s*)+/,'').trim();
function check(text){
 if(typeof text!=='string'||Buffer.byteLength(text)>limit||!text.isWellFormed())throw Error('每区最多 2 MiB 有效 UTF-8 文本');
}
function library(dir,{protectDefaults,read,readDefault,agreement,write}){
 const file=path.join(dir,'Eyra.sections.json');
 function snapshot(legacy){
  protectDefaults();
  const inline=legacy();
  let raw,doc;
  try{
   const st=fs.lstatSync(file);
   if(!st.isFile()||st.isSymbolicLink()||st.size>cap)throw Error('提示词文件无效');
   raw=fs.readFileSync(file);
   if(raw.length>cap||!isUtf8(raw))throw Error('提示词编码无效');
   doc=JSON.parse(raw);
   if(doc?.schema!==1||!doc.sections)throw Error('提示词版本无法识别');
  }catch(e){if(e.code!=='ENOENT')throw e;}
  let original,parts,source;
  if(!doc){
   const old=agreement(inline);
   if(old.exists||inline.trim()){
    original=old.text;
    parts=promptSections(original);
    source='legacy';
   }
  }
  const rows=ids.map(id=>{
   const def=readDefault(id),initial=clean(def.text);
   const prior=doc?null:parts?parts.find(p=>p.id===id):read(id);
   const text=doc?doc.sections[id]?.text:parts?prior.text:clean(prior.text);
   check(text);
   const revision=doc?.sections[id]?.revision||'';
   const version=hash(JSON.stringify([dir,id,revision,text]));
   const row={id,title:titles[id],version,text,default_text:initial,defaultVersion:def.version,
    source:doc?'custom':source||prior.source,migration:!doc};
   if(doc?.sections[id]?.previous!==undefined){check(doc.sections[id].previous);row.previous=doc.sections[id].previous;}
   if(id==='self'&&parts)row.original=original;
   return row;
  });
  return {doc,raw,rows,original};
 }
 function save(changes,legacy){
  protectDefaults();
  return cfg.withWriteLock(file,undefined,()=>{
   const before=snapshot(legacy);
   const sections=Object.fromEntries(before.rows.map(row=>[row.id,before.doc?.sections[row.id]||{text:row.text}]));
   const seen=new Set();
   for(const change of changes){
    const row=before.rows.find(x=>x.id===change.id);
    if(!row||seen.has(row.id)||row.version!==change.version)throw Error('提示词已变化，请重新读取');
    seen.add(row.id);check(change.text);
    if(change.text!==row.text)sections[row.id]={text:change.text,previous:row.text,revision:crypto.randomUUID()};
   }
   const doc={schema:1,sections};
   // Keep the exact pre-migration source in the same durable commit. Old files stay untouched.
   doc.archive=before.doc?.archive??zlib.gzipSync(JSON.stringify({original:before.original,
    sections:before.rows.map(({id,text})=>({id,text}))})).toString('base64');
   const output=JSON.stringify(doc);
   if(Buffer.byteLength(output)>cap)throw Error('提示词及恢复点合计超过 16 MiB');
   write(file,output);
   return {rollback:()=>cfg.withWriteLock(file,hash(output),()=>{
    if(before.raw)write(file,before.raw);else fs.unlinkSync(file);
   })};
  });
 }
 return {read:legacy=>snapshot(legacy).rows,save};
}
module.exports={library};
